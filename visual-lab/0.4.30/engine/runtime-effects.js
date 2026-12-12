/* Lightweight animation and bounded sound scheduling; no external runtime dependency. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.VarsRuntimeEffects=api;})(globalThis,function(){
'use strict';
function angle(current,target,dt,rate){if(!Number.isFinite(target))return Number.isFinite(current)?current:0;if(!Number.isFinite(current))return target;const d=target-current;return current+Math.atan2(Math.sin(d),Math.cos(d))*(-Math.expm1(-Math.max(0,rate)*Math.max(0,dt)));}
function voicePool(limit=16){
 const voices=new Set();let dropped=0,played=0,peak=0;
 const priority=name=>['pistol','smg','shotgun','rifle','reload'].includes(name)?3:['rotor','boss','elite'].includes(name)?2:1;
 function play(ctx,buffer,name,volume,pan,rate){
  const rank=priority(name);
  if(voices.size>=limit){let victim=null;for(const v of voices)if(v.rank<rank&&(!victim||v.rank<victim.rank))victim=v;if(!victim){dropped++;return false;}victim.end(true);dropped++;}
  const nodes=[];let source,entry;
  function cleanup(stop){if(entry&&!voices.delete(entry))return;if(stop&&source)try{source.stop();}catch{}for(const n of nodes)try{n.disconnect();}catch{}}
  try{source=ctx.createBufferSource();nodes.push(source);const g=ctx.createGain();nodes.push(g);source.buffer=buffer;source.playbackRate.value=rate;g.gain.value=Math.max(0,volume);source.connect(g);
   if(ctx.createStereoPanner){const p=ctx.createStereoPanner();nodes.push(p);p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);p.connect(ctx.destination);}else g.connect(ctx.destination);
   entry={rank,end:cleanup};voices.add(entry);source.onended=()=>cleanup(false);source.start();played++;peak=Math.max(peak,voices.size);return true;
  }catch{cleanup(true);return false;}
 }
 return Object.freeze({play,stopAll:()=>{for(const v of [...voices])v.end(true);},stats:()=>({active:voices.size,limit,peak,played,dropped})});
}
return Object.freeze({angle,voicePool});
});
