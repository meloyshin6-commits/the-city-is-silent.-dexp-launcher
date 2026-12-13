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
function extract(root,parts,scale,minY){
 root.updateMatrixWorld(true);const v=new T.Vector3(),verts=[],indices=[];let offset=0;
 for(const {o,col,count} of parts){const g=o.geometry,p=new Float32Array(count*3);
  if(o.isSkinnedMesh)o.skeleton.update();
  for(let i=0;i<count;i++){o.getVertexPosition(i,v);v.applyMatrix4(o.matrixWorld);p.set([v.z*scale,v.x*scale,(v.y-minY)*scale],i*3);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));if(g.index)geo.setIndex(g.index);geo.computeVertexNormals();const normal=geo.getAttribute('normal');
  for(let i=0;i<count;i++)verts.push(p[i*3],p[i*3+1],p[i*3+2],normal.getX(i),normal.getY(i),normal.getZ(i),col[i*3],col[i*3+1],col[i*3+2],6);
  if(g.index)for(let i=0;i<g.index.count;i++)indices.push(offset+g.index.getX(i));else for(let i=0;i<count;i++)indices.push(offset+i);
  offset+=count;geo.dispose();
 }
 if(!offset||!indices.length)throw Error('Empty rig geometry');if(!verts.every(Number.isFinite))throw Error('Non-finite baked vertex attributes');
 return {v:new Float32Array(verts),indices:new Uint32Array(indices)};
}
async function load(name,entry){
 try{
  const data=await loader.loadAsync(new URL('reborn-preview/assets/'+name+'.glb',document.baseURI).href),root=data.scene;
  root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root,true),height=box.max.y-box.min.y;if(!(height>.01))throw Error('Invalid rig dimensions');
  const parts=[];root.traverse(o=>{if(o.isMesh&&o.geometry?.getAttribute('position')){const count=o.geometry.getAttribute('position').count;parts.push({o,count,col:colors(o,count)});}});
  if(!parts.some(p=>p.o.isSkinnedMesh)||!data.animations.length)throw Error('Missing skeleton or animation');
  const count=parts.reduce((n,p)=>n+p.count,0);if(count>65000)throw Error('Rig exceeds mobile vertex budget: '+count);
  const mixer=new T.AnimationMixer(root),find=k=>data.animations.find(c=>c.name.toLowerCase()===k)||data.animations.find(c=>c.name.toLowerCase().includes(k)),idle=find('idle')||data.animations[0],walk=find('walk')||find('run')||idle,attack=find('attack')||idle;
  const pose=(clip,t)=>{mixer.stopAllAction();const a=mixer.clipAction(clip);a.reset().play();mixer.setTime(Math.max(0,Math.min(clip.duration*.99,t*clip.duration)));return extract(root,parts,(name==='zombie-woman'?24:26)/height,box.min.y);};
  const poses={idle:[pose(idle,.12)],walk:[0,1/6,2/6,3/6,4/6,5/6].map(t=>pose(walk,t)),attack:[pose(attack,.18),pose(attack,.40),pose(attack,.69)]};
  models.set(name,poses);entry.loaded=true;entry.poses=10;entry.vertices=count;entry.clips=[idle.name,walk.name,attack.name];mixer.stopAllAction();
  root.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const mat of Array.isArray(o.material)?o.material:[o.material]){mat?.map?.dispose();mat?.dispose();}}});
 }catch(e){entry.error=String(e);}
}
export const ready=(async()=>{for(let i=0;i<names.length;i++){await load(names[i],status[i]);}})();
export function getStatus(){return status.map(e=>({...e}));}
export function select(e){
 const seed=Math.abs(e.visualSeed??e.residentId??Math.round(e.x*31+e.y*17)),name=e.kind==='player'||e.kind==='ally'||e.type==='armored'?'soldier':names[1+seed%3];
 if(e.injury==='oneArm'||e.injury==='oneLeg'||e.injury==='crawl')return null;
 const p=models.get(name);if(!p)return null;
 const attacking=!!e.melee||e.attack>0,walking=(e.gait||e.motion||0)>.12,key=attacking?'attack':walking?'walk':'idle';
 const raw=attacking?Math.max(0,Math.min(2,(e.melee?.elapsed||0)*7)):walking?(((e.walk||0)*3/Math.PI%6)+6)%6:0;
 const phase=Math.floor(raw),next=attacking?Math.min(2,phase+1):walking?(phase+1)%6:0;
 return {first:p[key][phase],second:p[key][next],blend:raw-phase};
}
