/* Optional Rapier simulation for visual death impulses only. Existing geometry owns walls. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.VarsCorpsePhysics=api;})(globalThis,function(){
'use strict';
const strength={pistol:32,smg:42,rifle:60,shotgun:115,grenade:150};
function impulse(kind,source,target){
 const dx=target.x-source.x,dy=target.y-source.y,d=Math.hypot(dx,dy);if(!Number.isFinite(d)||d<.001)return null;
 const v=(strength[kind]||0)*(target.boss?.2:target.elite?.55:1)*(kind==='grenade'?Math.max(.15,1-d/55):kind==='shotgun'?Math.max(.22,1-d/180):1);
 return {x:dx/d*v,y:dy/d*v};
}
function create(R){
 const world=new R.World({x:0,y:0}),bodies=new Map();let steps=0,impacts=0,created=0;
 world.timestep=1/60;let acc=0;
 function remove(o){const b=bodies.get(o);if(b){world.removeRigidBody(b);bodies.delete(o);}}
 function reset(){for(const o of [...bodies.keys()])remove(o);acc=0;}
 function tick(list,room,dt,clear){
  for(const o of [...bodies.keys()])if(!list.includes(o)||o.roomId!==room)remove(o);
  for(const o of list){if(o.roomId!==room||!o.deathImpulse||o.physicsStarted)continue;o.physicsStarted=true;
   const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x/32,o.y/32).setLinearDamping(7).setCcdEnabled(true));
   world.createCollider(R.ColliderDesc.ball(4/32).setSensor(true),b);b.setLinvel({x:o.deathImpulse.x/32,y:o.deathImpulse.y/32},true);bodies.set(o,b);created++;
  }
  if(!bodies.size){acc=0;return;}
  acc+=Math.min(.1,Math.max(0,dt));while(acc>=1/60-1e-9){acc-=1/60;world.step();steps++;
   for(const [o,b] of bodies){const p=b.translation(),next={x:p.x*32,y:p.y*32};if(!Number.isFinite(next.x)||!Number.isFinite(next.y)||!clear(o,next)){b.setTranslation({x:o.x/32,y:o.y/32},true);b.setLinvel({x:0,y:0},true);impacts++;remove(o);continue;}o.x=next.x;o.y=next.y;const v=b.linvel();if(Math.hypot(v.x,v.y)<.04||o.fall>1.2)remove(o);}
  }
 }
 return {tick,reset,stats:()=>({created,steps,impacts,active:bodies.size}),free(){reset();world.free();}};
}
let status='disabled',reason='',instance=null;
if(typeof document!=='undefined'&&new URLSearchParams(location.search).get('physics')==='rapier'){
 status='loading';const url=new URL('rapier.mjs',document.currentScript.src).href;
 import(url).then(async m=>{const R=m.default||m;await R.init();instance=create(R);status='ready';}).catch(e=>{status='fallback';reason=String(e?.message||e);});
}
return Object.freeze({impulse,create,tick(...args){if(!instance)return;try{instance.tick(...args);}catch(e){status='fallback';reason=String(e?.message||e);try{instance.free();}catch{}instance=null;}},reset(){instance?.reset();},stats:()=>({status,reason,...instance?.stats()})});
});
