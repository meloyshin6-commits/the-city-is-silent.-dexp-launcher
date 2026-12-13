/* VΛRS native renderer: reuse the project's local glTF rigs, bake a bounded
   library of skinned poses once, then submit indexed GPU geometry in the world
   depth and shadow passes. No independent scene or duplicate simulation. */
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const names=['soldier','zombie-walker','zombie-worker','zombie-woman'];
const loader=new GLTFLoader(),models=new Map(),status=names.map(name=>({name,loaded:false,error:null,poses:0}));
const sampleCache=new WeakMap();
function pixels(tex){
 if(!tex?.image)return null;if(sampleCache.has(tex))return sampleCache.get(tex);
 try{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(tex.image,0,0,256,256);const data=x.getImageData(0,0,256,256).data;sampleCache.set(tex,data);return data;}catch{return null;}
}
function colors(o,count){
 const g=o.geometry,uv=g.getAttribute('uv'),vertex=g.getAttribute('color'),out=new Float32Array(count*3),mats=Array.isArray(o.material)?o.material:[o.material];
 const groups=g.groups.length?g.groups:[{start:0,count:g.index?g.index.count:count,materialIndex:0}],assigned=new Uint8Array(count);
 for(const group of groups){const mat=mats[group.materialIndex]||mats[0],data=pixels(mat?.map),col=mat?.color||new T.Color(.65,.65,.65);
  for(let i=group.start;i<Math.min(group.start+group.count,g.index?g.index.count:count);i++){const v=g.index?g.index.getX(i):i;if(assigned[v])continue;assigned[v]=1;
   let a=1,b=1,c=1;if(data&&uv){const u=uv.getX(v),w=uv.getY(v),x=Math.min(255,Math.floor((u-Math.floor(u))*256)),y=Math.min(255,Math.floor((mat.map.flipY?1-(w-Math.floor(w)):w-Math.floor(w))*256)),k=(y*256+x)*4;a=data[k]/255;b=data[k+1]/255;c=data[k+2]/255;}
   out[v*3]=Math.min(1,Math.max(0,a*col.r*(vertex?vertex.getX(v):1)));out[v*3+1]=Math.min(1,Math.max(0,b*col.g*(vertex?vertex.getY(v):1)));out[v*3+2]=Math.min(1,Math.max(0,c*col.b*(vertex?vertex.getZ(v):1)));
  }
 }
 return out;
}
// Retain the original UV-mapped albedo at fragment resolution, rather than
// baking one texture sample into each vertex. One atlas and UV buffer per rig.
function textureAtlas(parts){
 const textures=[null];for(const {o} of parts)for(const mat of Array.isArray(o.material)?o.material:[o.material])if(mat?.map?.image&&!textures.includes(mat.map))textures.push(mat.map);
 if(textures.length===1||textures.length>16)return null;
 const cols=Math.ceil(Math.sqrt(textures.length)),tile=cols<=2?1024:512,side=cols*tile,pad=8,canvas=document.createElement('canvas');canvas.width=canvas.height=side;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side);
 for(let i=1;i<textures.length;i++){
  const im=textures[i].image,x=i%cols*tile,y=Math.floor(i/cols)*tile,n=tile-pad*2;
  try{ctx.drawImage(im,x+pad,y+pad,n,n);ctx.drawImage(canvas,x+pad,y+pad,1,n,x,y+pad,pad,n);ctx.drawImage(canvas,x+tile-pad-1,y+pad,1,n,x+tile-pad,y+pad,pad,n);ctx.drawImage(canvas,x,y+pad,tile,1,x,y,tile,pad);ctx.drawImage(canvas,x,y+tile-pad-1,tile,1,x,y+tile-pad,tile,pad);}catch{return null;}
 }
 const uv=new Float32Array(parts.reduce((n,p)=>n+p.count,0)*2),v=new T.Vector2();let offset=0;
 for(const part of parts){const {o,count}=part,g=o.geometry,src=g.getAttribute('uv'),vc=g.getAttribute('color'),mats=Array.isArray(o.material)?o.material:[o.material],groups=g.groups.length?g.groups:[{start:0,count:g.index?g.index.count:count,materialIndex:0}],assigned=new Uint8Array(count),col=part.col.slice();
  for(const group of groups){const mat=mats[group.materialIndex]||mats[0],map=mat?.map,idx=src?textures.indexOf(map):-1,t=Math.max(0,idx),base=mat?.color||new T.Color(.65,.65,.65);
   if(map?.matrixAutoUpdate)map.updateMatrix();
   for(let j=group.start;j<Math.min(group.start+group.count,g.index?g.index.count:count);j++){const k=g.index?g.index.getX(j):j;if(assigned[k])continue;assigned[k]=1;
    v.set(src?src.getX(k):.5,src?src.getY(k):.5);if(t&&map)map.transformUv(v);
    const u=Math.min(1,Math.max(0,v.x)),vv=Math.min(1,Math.max(0,v.y));
    uv[(offset+k)*2]=(t%cols*tile+pad+.5+u*(tile-pad*2-1))/side;uv[(offset+k)*2+1]=(Math.floor(t/cols)*tile+pad+.5+vv*(tile-pad*2-1))/side;
    if(t){col[k*3]=base.r*(vc?vc.getX(k):1);col[k*3+1]=base.g*(vc?vc.getY(k):1);col[k*3+2]=base.b*(vc?vc.getZ(k):1);}
   }
  }
  part.atlasCol=col;offset+=count;
 }
 return {canvas,uv,maps:textures.length-1};
}
function extract(root,parts,scale,minY,atlas){
 root.updateMatrixWorld(true);const v=new T.Vector3(),verts=[],indices=[];let offset=0;
 for(const part of parts){const {o,count}=part,col=atlas?part.atlasCol:part.col,g=o.geometry,p=new Float32Array(count*3);
  if(o.isSkinnedMesh)o.skeleton.update();
  for(let i=0;i<count;i++){o.getVertexPosition(i,v);v.applyMatrix4(o.matrixWorld);p.set([v.z*scale,v.x*scale,(v.y-minY)*scale],i*3);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));if(g.index)geo.setIndex(g.index);geo.computeVertexNormals();const normal=geo.getAttribute('normal');
  for(let i=0;i<count;i++)verts.push(p[i*3],p[i*3+1],p[i*3+2],normal.getX(i),normal.getY(i),normal.getZ(i),col[i*3],col[i*3+1],col[i*3+2],6);
  if(g.index)for(let i=0;i<g.index.count;i++)indices.push(offset+g.index.getX(i));else for(let i=0;i<count;i++)indices.push(offset+i);
  offset+=count;geo.dispose();
 }
 if(!offset||!indices.length)throw Error('Empty rig geometry');if(!verts.every(Number.isFinite))throw Error('Non-finite baked vertex attributes');
 // A clip may carry vertical root offsets. Anchor the supporting foot
 // independently per pose, keeping relative lift of the swinging leg.
 let ground=Infinity;
 for(let i=2;i<verts.length;i+=10)ground=Math.min(ground,verts[i]);
 for(let i=2;i<verts.length;i+=10)verts[i]-=ground;
 return {v:new Float32Array(verts),indices:offset<=65536?new Uint16Array(indices):new Uint32Array(indices),atlas};
}
async function load(name,entry){
 try{
  const data=await loader.loadAsync(new URL('reborn-preview/assets/'+name+'.glb',document.baseURI).href),root=data.scene;
  root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root,true),height=box.max.y-box.min.y;if(!(height>.01))throw Error('Invalid rig dimensions');
  const parts=[];root.traverse(o=>{if(o.isMesh&&o.geometry?.getAttribute('position')){const count=o.geometry.getAttribute('position').count;parts.push({o,count,col:colors(o,count)});}});
  if(!parts.some(p=>p.o.isSkinnedMesh)||!data.animations.length)throw Error('Missing skeleton or animation');
  const count=parts.reduce((n,p)=>n+p.count,0);if(count>65000)throw Error('Rig exceeds mobile vertex budget: '+count);
  const atlas=textureAtlas(parts);entry.textureMaps=atlas?.maps||0;entry.atlasSize=atlas?.canvas.width||0;
  const mixer=new T.AnimationMixer(root),find=k=>data.animations.find(c=>c.name.toLowerCase()===k)||data.animations.find(c=>c.name.toLowerCase().includes(k)),idle=find('idle')||data.animations[0],walk=find('walk')||find('run')||idle,attack=find('attack'),run=find('run'),fall=find('death');
  const pose=(clip,t)=>{mixer.stopAllAction();const a=mixer.clipAction(clip);a.reset().play();mixer.setTime(Math.max(0,Math.min(clip.duration*.99,t*clip.duration)));return extract(root,parts,(name==='zombie-woman'?24:26)/height,box.min.y,atlas);};
  const cycle=clip=>Array.from({length:6},(_,i)=>pose(clip,i/6));
  const poses={idle:[pose(idle,.12)],walk:cycle(walk)};
  if(name==='soldier'&&run)poses.run=cycle(run);
  if(attack)poses.attack=[.18,.40,.69].map(t=>pose(attack,t));
  if(fall)poses.fall=[.18,.38,.65,.94].map(t=>pose(fall,t));
  models.set(name,poses);entry.loaded=true;entry.poses=Object.values(poses).flat().length;
  entry.vertices=count;entry.clips=Object.keys(poses);mixer.stopAllAction();
  root.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const mat of Array.isArray(o.material)?o.material:[o.material]){mat?.map?.dispose();mat?.dispose();}}});
 }catch(e){entry.error=String(e);}
}
export const ready=(async()=>{for(let i=0;i<names.length;i++){await load(names[i],status[i]);}})();
export function getStatus(){return status.map(e=>({...e}));}
export function select(e){
 const seed=Math.abs(e.visualSeed??e.residentId??Math.round(e.x*31+e.y*17)),name=e.kind==='player'||e.kind==='ally'||e.type==='armored'?'soldier':names[1+seed%3];
 if(e.stumble>0&&e.kind==='infected'&&name==='soldier')return null;
 if(e.injury==='oneArm'||e.injury==='oneLeg'||e.injury==='crawl')return null;
 const p=models.get(name);if(!p)return null;
 const weight=Math.min(1,Math.max(0,e.gait||e.motion||0));
 // A live stumble plays the collapse forward, rests, then reverses
 // during recovery. Its duration is owned by the existing simulation.
 if(e.stumble>0&&p.fall){
  const t=Math.max(0,Math.min(1,(1.35-e.stumble)/.31,e.stumble/.51));
  const f=t*t*(3-2*t)*4,i=Math.floor(f);
  return {first:i?p.fall[i-1]:p.idle[0],second:p.fall[Math.min(3,i)],blend:f-i};
 }
 const attacking=!!p.attack&&(!!e.melee||e.attack>0);
 const walking=weight>.01,key=attacking?'attack':walking?(e.running&&p.run?'run':'walk'):'idle';
 const raw=attacking?Math.max(0,Math.min(2,(e.melee?.elapsed||0)*7)):walking?(((e.walk||0)*3/Math.PI%6)+6)%6:0;
 const phase=Math.floor(raw),next=attacking?Math.min(2,phase+1):walking?(phase+1)%6:0;
 if(walking&&!attacking&&weight<1)return {first:p[key][phase],second:p[key][next],blend:raw-phase,idle:p.idle[0],idleBlend:1-weight*weight*(3-2*weight)};
 return {first:p[key][phase],second:p[key][next],blend:raw-phase};
}

// Exact bottom of the interpolated mesh. A vertex higher at both endpoints
// cannot be the supporting point. Cache only the non-dominated pairs.
const supports=new WeakMap();
const tripleSupports=new WeakMap();
function tripleGround(first,second,idle,blend,idleBlend){
 if(!tripleSupports.has(first))tripleSupports.set(first,new WeakMap());const bySecond=tripleSupports.get(first);if(!bySecond.has(second))bySecond.set(second,new WeakMap());const byIdle=bySecond.get(second);let candidates=byIdle.get(idle);
 if(!candidates){let upper=Infinity;for(let i=2;i<first.v.length;i+=10)upper=Math.min(upper,Math.max(first.v[i],second.v[i],idle.v[i]));candidates=[];for(let i=2;i<first.v.length;i+=10){const a=first.v[i],b=second.v[i],c=idle.v[i];if(Math.min(a,b,c)<=upper+1e-5)candidates.push(a,b,c);}byIdle.set(idle,candidates);}
 let z=Infinity;for(let i=0;i<candidates.length;i+=3)z=Math.min(z,(candidates[i]*(1-blend)+candidates[i+1]*blend)*(1-idleBlend)+candidates[i+2]*idleBlend);return z;
}
export function groundOffset({first,second,blend,idle,idleBlend=0}){
 if(idle&&idleBlend>0)return tripleGround(first,second,idle,blend,idleBlend);
 if(!blend||first===second)return 0;
 if(!supports.has(first))supports.set(first,new WeakMap());
 const cache=supports.get(first);
 let pairs=cache.get(second);
 if(!pairs){
  pairs=[];
  outer:for(let i=2;i<first.v.length;i+=10){
   const a=first.v[i],b=second.v[i];
   for(let j=0;j<pairs.length;j+=2)if(pairs[j]<=a&&pairs[j+1]<=b)continue outer;
   for(let j=pairs.length-2;j>=0;j-=2)if(pairs[j]>=a&&pairs[j+1]>=b)pairs.splice(j,2);
   pairs.push(a,b);
  }
  cache.set(second,pairs);
 }
 let z=Infinity;
 for(let j=0;j<pairs.length;j+=2)z=Math.min(z,pairs[j]*(1-blend)+pairs[j+1]*blend);
 return z;
}
