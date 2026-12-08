'use strict';
window.RebornArt=function(canvas,quality){
const B=window.BABYLON,V=(x=0,y=0,z=0)=>new B.Vector3(x,y,z),C=hex=>B.Color3.FromHexString(hex),hi=quality==='high'||quality==='ultra',ultra=quality==='ultra';const engine=new B.Engine(canvas,true,{stencil:false,preserveDrawingBuffer:false,adaptToDeviceRatio:false});engine.setHardwareScalingLevel(1); // Explicit DPR-aware drawing buffer in resize().
const scene=new B.Scene(engine);scene.clearColor=new B.Color4(.115,.145,.151,1);scene.fogMode=B.Scene.FOGMODE_LINEAR;scene.fogColor=new B.Color3(.23,.27,.27);scene.fogStart=38;scene.fogEnd=78;scene.skipPointerMovePicking=true;const camera=new B.FreeCamera('tactical',V(8,14,-16),scene);camera.mode=B.Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=80;scene.activeCamera=camera;
const sky=new B.HemisphericLight('sky',V(0,1,0),scene);sky.intensity=.40;sky.diffuse=C('#c6d0d5');sky.groundColor=C('#6c6b60');const sun=new B.DirectionalLight('late sunlight',V(-.85,-1,.60),scene);sun.position=V(16,24,-15);sun.intensity=1.16;sun.diffuse=C('#e8d9c0');sun.shadowMinZ=1;sun.shadowMaxZ=75;let shadow=null;
if(quality!=='low'){shadow=new B.ShadowGenerator(ultra?4096:hi?2048:1024,sun);shadow.bias=.0007;shadow.normalBias=.025;if(engine.webGLVersion>=2)shadow.usePercentageCloserFiltering=true;else shadow.usePoissonSampling=true;shadow.darkness=.12;}
let pipeline=null;if(hi&&engine.webGLVersion>=2&&B.DefaultRenderingPipeline){try{pipeline=new B.DefaultRenderingPipeline('smooth',true,scene,[camera]);pipeline.fxaaEnabled=false;pipeline.samples=Math.max(1,Math.min(4,engine.getCaps().maxMSAASamples||1));pipeline.bloomEnabled=false;scene.imageProcessingConfiguration.contrast=1.19;scene.imageProcessingConfiguration.exposure=1;scene.imageProcessingConfiguration.toneMappingEnabled=false;}catch(e){if(pipeline)try{pipeline.dispose()}catch{}pipeline=null}}
const mats=new Map(),groups=new Map(),walls=[],colliders=[];let interiorRoof=null;function mat(name,color,shine=.06,em=null){const m=new B.StandardMaterial(name,scene);m.diffuseColor=C(color);m.specularColor=new B.Color3(shine,shine,shine);m.specularPower=64;if(em)m.emissiveColor=C(em);mats.set(name,m);return m}
function pattern(name,base,kind){const m=mat(name,'#ffffff');const size=quality==='low'?256:hi?1024:512,t=new B.DynamicTexture(name+' texture',{width:size,height:size},scene,true),g=t.getContext();g.scale(size/256,size/256);g.fillStyle=base;g.fillRect(0,0,256,256);
if(kind==='brick'){g.fillStyle='#8b8070';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=16)for(let x=-32;x<256;x+=48){let xx=x+((y/16)%2?24:0),v=(x*7+y*13)%31;g.fillStyle='hsl(19, 27%, '+(46+v/6)+'%)';g.fillRect(xx+1,y+1,46,14);g.fillStyle='#d7bfa43c';g.fillRect(xx+1,y+1,46,1.2);g.fillStyle='#503c3133';g.fillRect(xx+1,y+14,46,.8);}}
else if(kind==='pavers'){for(let y=0;y<256;y+=32)for(let x=0;x<256;x+=32){g.fillStyle=(x+y)%64?'#9c9b8e':'#929589';g.fillRect(x+1,y+1,30,30);g.fillStyle='#c6c1aa66';g.fillRect(x+1,y+1,30,1);}}
else if(kind==='wood'){for(let x=0;x<256;x+=32){g.fillStyle=x%64?'#9a805c':'#8f7452';g.fillRect(x+1,0,31,256);g.fillStyle='#5e4b352d';g.fillRect(x+4,0,.8,256);g.fillRect(x+19,0,.8,256);}}
else if(kind==='road'){g.strokeStyle='#272e2e88';g.lineWidth=.7;for(const [x,y] of [[28,43],[178,126],[75,208]]){g.beginPath();g.moveTo(x,y);g.lineTo(x+15,y+10);g.lineTo(x+31,y+6);g.lineTo(x+43,y+16);g.stroke()} }
// Fine mineral grain, worn mortar and broad dirt patches are baked into the material.
let seed=kind.split('').reduce((a,b)=>a+b.charCodeAt(0),17);const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
for(let i=0;i<11000;i++){const x=rand()*256,y=rand()*256,r=.15+rand()*1.1;g.fillStyle=rand()>.5?'rgba(215,205,180,0.10)':'rgba(25,22,18,0.12)';g.fillRect(x,y,r,r)}
for(let i=0;i<45;i++){const x=rand()*256,y=rand()*256,r=5+rand()*22,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(45,38,25,0.16)');gr.addColorStop(1,'rgba(45,38,25,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)}
if(kind==='road'||kind==='brick'||kind==='pavers'||kind==='wood'){
const pixels=g.getImageData(0,0,size,size).data,normal=new B.DynamicTexture(name+' relief',{width:size,height:size},scene,true),ng=normal.getContext(),out=ng.createImageData(size,size),dst=out.data,strength=kind==='brick'?3.5:kind==='road'?1.4:2.0;
const l=(x,y)=>{let k=4*((((y+size)%size)*size)+((x+size)%size));return (pixels[k]*.299+pixels[k+1]*.587+pixels[k+2]*.114)/255};
for(let y=0;y<size;y++)for(let x=0;x<size;x++){const k=(y*size+x)*4,dx=(l(x-1,y)-l(x+1,y))*strength,dy=(l(x,y-1)-l(x,y+1))*strength,z=1/Math.hypot(dx,dy,1);dst[k]=128+127*dx*z;dst[k+1]=128+127*dy*z;dst[k+2]=128+127*z;dst[k+3]=255}
ng.putImageData(out,0,0);normal.update();normal.level=kind==='brick'?.62:.35;m.bumpTexture=normal;
}
t.update();t.updateSamplingMode(B.Texture.TRILINEAR_SAMPLINGMODE);t.anisotropicFilteringLevel=hi?16:4;m.diffuseTexture=t;return m}
const M={brick:pattern('brick','#a07c62','brick'),plaster:mat('plaster','#a7a18f'),concrete:pattern('pavement','#858a80','pavers'),stone:mat('stone','#b8b6a7'),asphalt:pattern('road','#414a4c','road'),wood:pattern('wood','#8a755a','wood'),metal:mat('metal','#536164',.20),black:mat('rubber','#252b2e'),glass:mat('glass','#5a7983',.35),glint:mat('glass reflection','#a0bcc2',.22),warm:mat('lit glass','#d8b780',.13,'#9c7135'),gold:mat('brass','#b99a62',.14),white:mat('marking','#ddd6bd'),red:mat('red','#943e35'),green:mat('olive','#62734b'),leaf:mat('leaf','#70824e'),leaf2:mat('leaf2','#4d6246'),soil:mat('soil','#6b604b'),coat:mat('jacket','#72816b'),vest:mat('vest','#4f5b4c'),skin:mat('skin','#c0a07e'),hair:mat('hair','#4e4035'),pants:mat('trousers','#4a5353'),zskin:mat('infected skin','#93a18b'),zcoat:mat('infected cloth','#7e7771'),zcoat2:mat('infected blue','#586f7a'),zcoat3:mat('infected heavy','#655c51'),flash:mat('flash','#fff1c1',0,'#ffc971'),dark:mat('dark','#313b3b'),friend:mat('friend','#ae8a66')};
// Textured skin and woven fabrics break up the toy-like flat colours.
function actorSurface(m,base,cloth){const t=new B.DynamicTexture(m.name+' surface',{width:hi?512:256,height:hi?512:256},scene,true),g=t.getContext();g.scale((hi?512:256)/128,(hi?512:256)/128);g.fillStyle=base;g.fillRect(0,0,128,128);let s=173;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};for(let i=0;i<7000;i++){const x=rnd()*128,y=rnd()*128;g.fillStyle=i%2?'rgba(30,24,20,.14)':'rgba(237,218,182,.09)';g.fillRect(x,y,cloth?.55:1.1,cloth?.45:.9)}if(cloth){for(let i=0;i<14;i++){const y=i*9+3;g.strokeStyle='rgba(15,17,16,.13)';g.lineWidth=.7;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(40,y+4,75,y-5,128,y+1);g.stroke()}}else{for(let i=0;i<12;i++){const x=rnd()*128,y=rnd()*128,r=7+rnd()*14,a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,'rgba(69,39,36,.19)');a.addColorStop(1,'rgba(69,39,36,0)');g.fillStyle=a;g.fillRect(x-r,y-r,2*r,2*r)}}t.update();t.anisotropicFilteringLevel=Math.min(engine.getCaps().maxAnisotropy||4,16);m.diffuseTexture=t;m.diffuseColor=B.Color3.White();m.specularColor.set(cloth?.018:.045,cloth?.018:.045,cloth?.018:.045);m.specularPower=cloth?24:40}
for(const [m,b,cloth] of [[M.coat,'#626a55',true],[M.vest,'#454a3a',true],[M.pants,'#414744',true],[M.zcoat,'#77716b',true],[M.zcoat2,'#58636a',true],[M.zcoat3,'#625b54',true],[M.friend,'#8c7c67',true],[M.skin,'#b69275',false],[M.zskin,'#9b998b',false]])actorSurface(m,b,cloth);
M.glass.backFaceCulling=false;M.glass.diffuseColor=C('#414d53');M.glass.specularColor.set(.23,.23,.23);M.glass.specularPower=96;M.asphalt.diffuseTexture.uScale=3;M.asphalt.diffuseTexture.vScale=10;M.concrete.diffuseTexture.uScale=2;M.concrete.diffuseTexture.vScale=6;M.brick.diffuseTexture.uScale=2;M.brick.diffuseTexture.vScale=1.5;for(const m of [M.asphalt,M.concrete,M.brick,M.wood])if(m.bumpTexture){m.bumpTexture.uScale=m.diffuseTexture.uScale;m.bumpTexture.vScale=m.diffuseTexture.vScale;}
// Photographic CC0 surface maps are shipped with this game; no third-party fetch at runtime.
// Physically based architectural surfaces; retain the local fallback maps.
for(const key of ['brick','asphalt','concrete','wood']){
 const old=M[key],m=new B.PBRMaterial(old.name+' PBR',scene);
 m.albedoColor=old.diffuseColor.clone();m.albedoTexture=old.diffuseTexture;m.bumpTexture=old.bumpTexture;
 m.metallic=0;m.roughness=key==='asphalt'?.91:.84;m.environmentIntensity=.55;
 M[key]=m;old.dispose(false,false);
}
canvas.dataset.photoMaps='0';
function photoSurface(m,id,u,v,tint,depth){
 const load=(suffix,normal)=>{let texture;texture=new B.Texture('assets/surfaces/'+id+'_'+suffix+'.jpg',scene,false,true,B.Texture.TRILINEAR_SAMPLINGMODE,()=>{
 if(scene.isDisposed)return;
 const prev=normal?m.bumpTexture:m.albedoTexture;
 texture.uScale=u;texture.vScale=v;texture.anisotropicFilteringLevel=Math.min(engine.getCaps().maxAnisotropy||4,hi?16:8);
 if(normal){texture.level=depth;m.bumpTexture=texture;}else{m.albedoTexture=texture;m.albedoColor=C(tint);}
 if(prev&&prev!==texture)prev.dispose();canvas.dataset.photoMaps=String(Number(canvas.dataset.photoMaps||0)+1);
 },()=>{if(texture)texture.dispose()});
 };
 load('diff',false);if(quality!=='low')load('nor',true);
}
photoSurface(M.brick,'brick_wall_001',4,2.4,'#b7aea5',.82);
photoSurface(M.asphalt,'asphalt_02',3,17,'#999b98',.68);
photoSurface(M.concrete,'concrete_wall_008',2,12,'#c0bbb2',.55);
photoSurface(M.wood,'weathered_plank_siding',2,2,'#b4a08c',.4);
function decalMat(name,paint){const m=mat(name,'#ffffff',0);const t=new B.DynamicTexture(name,{width:128,height:128},scene,true);const g=t.getContext();g.clearRect(0,0,128,128);paint(g);t.hasAlpha=true;t.update();m.diffuseTexture=t;m.useAlphaFromDiffuseTexture=true;m.disableLighting=true;m.emissiveColor=B.Color3.Black();m.backFaceCulling=false;m.disableDepthWrite=true;return m}
const dirt=decalMat('ground dirt',g=>{const a=g.createRadialGradient(64,64,2,64,64,63);a.addColorStop(0,'rgba(29,24,19,.56)');a.addColorStop(.5,'rgba(40,33,26,.28)');a.addColorStop(1,'rgba(40,33,26,0)');g.fillStyle=a;g.fillRect(0,0,128,128)});
const lightPool=decalMat('lamplight on pavement',g=>{const a=g.createRadialGradient(64,64,0,64,64,63);a.addColorStop(0,'rgba(255,218,143,.24)');a.addColorStop(.45,'rgba(255,203,110,.13)');a.addColorStop(1,'rgba(255,192,90,0)');g.fillStyle=a;g.fillRect(0,0,128,128)});
const wornMark=decalMat('worn road paint',g=>{g.fillStyle='rgba(212,208,184,.83)';g.fillRect(2,2,124,124);g.globalCompositeOperation='destination-out';let r=331;const rand=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296};for(let i=0;i<320;i++){g.fillStyle='rgba(0,0,0,'+(.35+rand()*.65)+')';g.fillRect(rand()*128,rand()*128,1+rand()*11,1+rand()*5)}g.globalCompositeOperation='source-over'});
const stainMark=decalMat('old street stains',g=>{let r=941;const rand=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296};for(let i=0;i<70;i++){const a=rand()*6.283,d=rand()*47,sz=1+rand()*6;g.fillStyle='rgba(55,30,26,'+(.12+rand()*.3)+')';g.beginPath();g.ellipse(64+Math.cos(a)*d,64+Math.sin(a)*d,sz,sz*.6,a,0,Math.PI*2);g.fill()}});
const hazard=decalMat('quarantine warning poster',g=>{g.fillStyle='#b0a18a';g.fillRect(8,8,112,112);g.fillStyle='#443d35';g.fillRect(8,8,112,24);g.font='bold 14px sans-serif';g.textAlign='center';g.fillStyle='#e7d5b6';g.fillText('КАРАНТИН',64,25);g.strokeStyle='#7d342c';g.lineWidth=7;g.beginPath();g.moveTo(32,47);g.lineTo(96,102);g.moveTo(96,47);g.lineTo(32,102);g.stroke();g.strokeRect(12,12,104,104);});
function floorDecal(n,x,z,w,d,m,y=.016){const a=B.MeshBuilder.CreateGround(n,{width:w,height:d},scene);a.position.set(x,y,z);a.material=m;a.isPickable=false;return a}
function batch(m,material){let k=material.name+':'+Math.floor(m.position.z/10);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
function box(n,x,y,z,w,h,d,m,parent=null,stat=true,rot=0){const a=B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},scene);if(parent)a.parent=parent;a.position.set(x,y,z);a.rotation.y=rot;a.material=m;a.isPickable=false;if(stat)batch(a,m);return a}
function ell(n,x,y,z,w,h,d,m,parent=null,stat=false){const a=B.MeshBuilder.CreateSphere(n,{diameter:1,segments:ultra?32:hi?24:12},scene);if(parent)a.parent=parent;a.position.set(x,y,z);a.scaling.set(w,h,d);a.material=m;a.isPickable=false;if(stat)batch(a,m);return a}
function cyl(n,x,y,z,d,h,m,parent=null,stat=true,rot=0){const a=B.MeshBuilder.CreateCylinder(n,{diameter:d,height:h,tessellation:ultra?48:hi?32:16},scene);if(parent)a.parent=parent;a.position.set(x,y,z);a.rotation.z=rot;a.material=m;a.isPickable=false;if(stat)batch(a,m);return a}
function beam(n,a,b,d,m,parent=null,stat=true){const v=b.subtract(a),p=a.add(b).scale(.5),mesh=cyl(n,p.x,p.y,p.z,d,v.length(),m,parent,stat);mesh.rotationQuaternion=B.Quaternion.FromUnitVectorsToRef(V(0,1,0),v.normalize(),new B.Quaternion());return mesh}
function rail(x,z,len){for(let i=0;i<=Math.round(len/.42);i++)box('railing',x,.62,z-len/2+i*len/Math.round(len/.42),.045,.88,.045,M.metal);box('top rail',x,1.07,z,.07,.07,len,M.metal)}
function obstacle(x,z,w,d){const c={x,z,w,d};colliders.push(c);return c}
// CC0 source models by Mint. Keep the original scene as a fail-safe if the network or loader fails.
const assetURLs={
 walker:'https://vinish-models.pages.dev/zombies/zombie-walker.glb',
 runner:'https://vinish-models.pages.dev/zombies/zombie-runner.glb',
 brute:'https://vinish-models.pages.dev/zombies/zombie-brute.glb',
 sedan:'https://cdn.mint.gg/owned-artifacts/61f3a802c94811d04cd7a7548ac2844b9dfd1295d7a730948969ab45f2c46d7c',
 wreck:'https://cdn.mint.gg/owned-artifacts/ccd7dad016082e3c0026b83d0fa11b84df7f064097ec9625b14e9ecc0731714c',
 apartment:'https://cdn.mint.gg/owned-artifacts/d1b19a8dd6a5f195434d0a3c5d798fb1897fddd9d500f81b932036d592d23539'
};
const assetJobs=[],assetCache=new Map();canvas.dataset.importedCharacters='0';canvas.dataset.requestedCharacters='0';canvas.dataset.failedCharacters='0';canvas.dataset.modelError='';canvas.dataset.localCharacters='0';canvas.dataset.gripError='';let disposed=false,assetCount=0,adaptive=1;
function loadGLTFPlugin(){
 if(B.SceneLoader.IsPluginForExtensionAvailable('.glb'))return Promise.resolve();
 if(window.rebornGLTFPlugin)return window.rebornGLTFPlugin;
 window.rebornGLTFPlugin=new Promise((resolve,reject)=>{
  const urls=['https://cdn.jsdelivr.net/npm/babylonjs-loaders@8.0.0/babylonjs.loaders.min.js','https://unpkg.com/babylonjs-loaders@8.0.0/babylonjs.loaders.min.js'];
  function next(){if(!urls.length){reject(new Error('GLB loader unavailable'));return}const script=document.createElement('script');script.src=urls.shift();let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);if(ok&&B.SceneLoader.IsPluginForExtensionAvailable('.glb'))resolve();else{script.remove();next()}};const timer=setTimeout(()=>finish(false),10000);script.onload=()=>finish(true);script.onerror=()=>finish(false);document.head.append(script)}
  next();
 }).catch(e=>{window.rebornGLTFPlugin=null;throw e});
 return window.rebornGLTFPlugin;
}
function sourceAsset(id){
 if(!assetCache.has(id))assetCache.set(id,(async()=>{
  await loadGLTFPlugin();if(disposed)throw Error('scene closed');
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),16000);
  let bytes;try{const response=await fetch(assetURLs[id],{signal:controller.signal,cache:'force-cache',mode:'cors'});if(!response.ok)throw Error('GLB HTTP '+response.status);bytes=await response.arrayBuffer()}finally{clearTimeout(timeout)}
  if(disposed)throw Error('scene closed');
  if(bytes.byteLength<12||new DataView(bytes).getUint32(0,true)!==0x46546c67)throw Error('invalid GLB');
  const file=new File([bytes],id+'.glb',{type:'model/gltf-binary'});
  return B.SceneLoader.LoadAssetContainerAsync('',file,scene,undefined,'.glb');
 })());
 return assetCache.get(id);
}
function queueAsset(id,x,z,w,h,d,angle,fallback,collision,streetEdge){
 // Separate candidate meshes from the batching pass so they can be removed individually.
 const set=new Set(fallback);
 for(const list of groups.values())for(let i=list.length-1;i>=0;i--)if(set.has(list[i]))list.splice(i,1);
 const byMaterial=new Map();for(const mesh of fallback){const k=mesh.material; if(!byMaterial.has(k))byMaterial.set(k,[]);byMaterial.get(k).push(mesh)}fallback=[];for(const list of byMaterial.values()){let merged=null;if(list.length>1)try{merged=B.Mesh.MergeMeshes(list,true,true,undefined,false,false)}catch{}for(const mesh of merged?[merged]:list){mesh.receiveShadows=true;mesh.freezeWorldMatrix();if(shadow)shadow.addShadowCaster(mesh);fallback.push(mesh)}}
 assetJobs.push(async()=>{
  let anchor=null;
  try{
   const asset=await sourceAsset(id);if(disposed)return;
   anchor=new B.TransformNode('imported '+id+' '+z,scene);
   const content=new B.TransformNode('normalized '+id,scene);content.parent=anchor;
   const entry=asset.instantiateModelsToScene(n=>id+' '+z+' '+n,false,{doNotInstantiate:false});
   for(const node of entry.rootNodes)node.parent=content;
   const meshes=content.getChildMeshes().filter(m=>m.getTotalVertices()>0);
   if(!meshes.length)throw Error('empty asset');
   let lo=V(Infinity,Infinity,Infinity),up=V(-Infinity,-Infinity,-Infinity);
   for(const mesh of meshes){mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;lo=B.Vector3.Minimize(lo,b.minimumWorld);up=B.Vector3.Maximize(up,b.maximumWorld)}
   const size=up.subtract(lo),scale=Math.min(w/size.x,h/size.y,d/size.z);
   if(!Number.isFinite(scale)||scale<=0)throw Error('invalid bounds');
   content.scaling.setAll(scale);content.position.set(-(lo.x+up.x)*scale/2,-lo.y*scale,-(lo.z+up.z)*scale/2);
   anchor.position.set(streetEdge?streetEdge-size.x*scale/2:x,0,z);anchor.rotation.y=angle;
   for(const mesh of meshes){mesh.isPickable=false;mesh.receiveShadows=true;mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix();if(shadow&&ultra)shadow.addShadowCaster(mesh)}
   for(const mesh of fallback){if(shadow)shadow.removeShadowCaster(mesh);mesh.dispose(false,false)}
   // Preserve the existing collision envelope throughout the operation.
   assetCount++;
   canvas.dataset.importedAssets=String(assetCount);
  }catch(e){if(anchor)anchor.dispose(false);if(!disposed)console.warn('Reborn asset fallback:',id,e.message||e)}
 });
}
let adaptFrames=0,adaptStart=0,adaptLast=0;
scene.onAfterRenderObservable.add(()=>{
 const now=performance.now();
 if(!adaptStart||now-adaptLast>400){adaptStart=now;adaptFrames=0}
 adaptLast=now;adaptFrames++;
 if(now-adaptStart<2500)return;
 const fps=adaptFrames*1000/(now-adaptStart),target=quality==='low'?30:60,old=adaptive;
 if(fps<target*.77&&!hi)adaptive=Math.max(quality==='low'?.8:.80,adaptive*.94);
 else if(fps>target*.95)adaptive=Math.min(1,adaptive+.045);
 adaptFrames=0;adaptStart=now;
 if(Math.abs(old-adaptive)>.005)resize();
});
function building(x,z,w,d,h,side){const face=x-side*(w/2+.03);box('foundation',x,.15,z,w+.12,.3,d+.12,M.stone);box('facade',x,h/2,z,w,h,d,(Math.round(z)%3===0?M.plaster:M.brick));box('cornice',x,h-.10,z,w+.30,.23,d+.3,M.stone);box('roof',x,h+.06,z,w+.12,.18,d+.12,M.dark);for(const e of [-1,1]){box('roof parapet long',x+e*(w/2-.11),h+.30,z,.20,.45,d,M.stone);box('roof parapet end',x,h+.30,z+e*(d/2-.10),w,.45,.20,M.stone)}
for(const zz of [z-d/2+.12,z+d/2-.12]){box('pilaster',face-side*.07,h/2,zz,.21,h,.23,M.plaster);box('drainpipe',face-side*.14,h/2,zz+.20,.08,h,.08,M.metal)}
for(let floor=1.25;floor<h-.45;floor+=1.8){box('floor band',face-side*.12,floor+.74,z,.26,.14,d,M.stone);for(let zz=z-d/2+1;zz<z+d/2-.7;zz+=1.65){if(floor<1.4&&Math.abs(zz-z)<.8)continue;const lit=(Math.round(zz*11+floor*7)%5===0),gm=lit?M.warm:M.glass;box('window recess',face-side*.035,floor,zz,.10,1.18,1.08,M.dark);box('window glazing',face-side*.093,floor,zz,.05,.99,.91,gm);if(Math.round(zz*11+floor*3)%6===0){for(let q=0;q<3;q++)box('boarded window',face-side*.17,floor-.30+q*.30,zz,.08,.22,1.07,M.wood);}for(const o of [-.47,.47])box('window upright',face-side*.12,floor,zz+o,.075,1.08,.05,M.stone);box('cross mullion',face-side*.13,floor+.07,zz,.075,.05,.92,M.stone);box('vertical mullion',face-side*.13,floor,zz,.075,.99,.045,M.stone);box('lintel',face-side*.13,floor+.61,zz,.23,.14,1.14,M.stone);box('sill',face-side*.22,floor-.61,zz,.45,.13,1.2,M.stone);
if(hi&&!lit&&Math.round(zz*5+floor)%4===0){box('glass reflection',face-side*.155,floor+.25,zz-.17,.012,.31,.26,M.glint);}if(floor>2.5&&Math.round(zz*7)%3===0){box('balcony slab',face-side*.47,floor-.63,zz,.94,.12,1.48,M.stone);for(let i=0;i<5;i++)box('balcony railing',face-side*.91,floor-.21,zz-.65+i*.32,.035,.76,.035,M.metal);box('balcony top',face-side*.91,floor+.19,zz,.055,.055,1.45,M.metal);}}}
box('doorframe',face-side*.10,1.04,z,.14,2.08,1.25,M.stone);box('door',face-side*.19,1.00,z,.12,1.91,.99,M.wood);box('door upper panel',face-side*.263,1.36,z,.025,.69,.78,M.dark);box('door handle',face-side*.28,1,z+.34,.07,.05,.10,M.gold);box('canopy',face-side*.47,2.21,z,.98,.12,1.65,M.stone);for(let i=0;i<2;i++)box('step',face-side*(.23+i*.20),.10-i*.03,z,.6,.20-i*.06,1.5,M.stone);box('wall lamp',face-side*.27,2.37,z-.91,.20,.25,.18,M.warm);
for(let f=1.25;f<h-.45;f+=1.8){const zz=z+d*.28;box('air conditioner',face-side*.37,f-.48,zz,.42,.37,.68,M.stone);for(let j=0;j<5;j++)box('vent grille',face-side*.60,f-.61+j*.06,zz,.018,.025,.54,M.dark);}floorDecal('wall grime',face-side*.48,z,1.55,d,dirt,.145);for(let i=0;i<3;i++){box('roof machinery',x+(i-1)*1.1,h+.34,z+d*.21,.72,.50,.74,M.metal);box('vent cap',x+(i-1)*1.1,h+.61,z+d*.21,.78,.06,.8,M.stone)}
// Ivy climbs along the facade, with irregular flattened leaves rather than spherical bushes.
if(hi){for(let v=0;v<3;v++){const zz=z-d*.35+v*d*.33;for(let k=0;k<25;k++){const yy=.38+k*(h-.5)/25,dr=Math.sin(k*.69+v*3)*.24;const a=box('ivy leaf',face-side*.32,yy,zz+dr,.045,.12+(k%3)*.035,.13+(k%4)*.025,k%3?M.leaf2:M.leaf);a.rotation.x=Math.sin(k*2.1)*.9;}}}
obstacle(x,z,w,d);

}
// Continuous bevelled vehicle surfaces with separately modeled glazing, trim and wheels.
function shell(name,rings,material,parent){
 const positions=[],indices=[],normals=[],uvs=[],n=rings[0].length;
 for(let j=0;j<rings.length;j++)for(let i=0;i<n;i++){positions.push(...rings[j][i]);uvs.push(i/n,j/Math.max(1,rings.length-1))}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n,a=j*n+i,b=j*n+k,c=(j+1)*n+i,d=(j+1)*n+k;indices.push(a,b,c,b,d,c)}
 for(let i=1;i<n-1;i++){indices.push(0,i+1,i);const q=(rings.length-1)*n;indices.push(q,q+i,q+i+1)}
 B.VertexData.ComputeNormals(positions,indices,normals);if(normals[1]+normals[4]>0){for(let i=0;i<indices.length;i+=3){const tmp=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=tmp}B.VertexData.ComputeNormals(positions,indices,normals)}const data=new B.VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.uvs=uvs;
 const mesh=new B.Mesh(name,scene);data.applyToMesh(mesh);mesh.material=material;mesh.parent=parent;mesh.isPickable=false;return mesh;
}
function quad(name,points,material,parent){
 const p=points.flat(),indices=[0,1,2,0,2,3],normals=[];
 B.VertexData.ComputeNormals(p,[0,1,2,0,2,3],normals);
 const data=new B.VertexData();data.positions=p;data.indices=indices;data.normals=normals;data.uvs=[0,0,1,0,1,1,0,1];const mesh=new B.Mesh(name,scene);data.applyToMesh(mesh);mesh.material=material;mesh.parent=parent;mesh.isPickable=false;return mesh;
}
function car(x,z,color,angle=0){
 const r=new B.TransformNode('vehicle',scene);r.position.set(x,0,z);r.rotation.y=angle;
 const paint=mat('vehicle enamel '+z,color,.32);paint.specularPower=72;paint.specularColor.set(.16,.16,.16);const trim=M.dark;
 const rust=new B.DynamicTexture('weathered enamel '+z,{width:256,height:256},scene,true),ctx=rust.getContext();ctx.fillStyle=color;ctx.fillRect(0,0,256,256);let s=(Math.round(z*100)+12345)>>>0;const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};for(let i=0;i<340;i++){const x=rand()*256,y=rand()*256,r=1+rand()*9,g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%3?'rgba(86,43,23,.43)':'rgba(26,26,23,.30)');g.addColorStop(1,'rgba(70,45,23,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}rust.update();paint.diffuseTexture=rust;paint.diffuseColor=B.Color3.White();
 const add=(n,a,b,c,w,h,d,m)=>box(n,a,b,c,w,h,d,m,r,false);
 const ring=(zz,w,top,bottom)=>{const b=Math.min(.12,(top-bottom)*.32);return [[-w*.82,bottom,zz],[w*.82,bottom,zz],[w,bottom+b,zz],[w,top-b,zz],[w*.86,top,zz],[-w*.86,top,zz],[-w,top-b,zz],[-w,bottom+b,zz]]};
 shell('pressed steel body',[[ -1.76,.64,.76,.42],[-1.55,.86,.88,.36],[-.95,.89,.93,.36],[.65,.89,.94,.36],[1.33,.85,.85,.37],[1.68,.72,.76,.43]].map(v=>ring(...v)),paint,r);
 // Cabin belt line and roof, glass panels lean inward, not spherical.
 const lf=[-.72,.92,.67],rf=[.72,.92,.67],lb=[-.72,.92,-1.08],rb=[.72,.92,-1.08],ltf=[-.56,1.43,.30],rtf=[.56,1.43,.30],ltb=[-.56,1.43,-.64],rtb=[.56,1.43,-.64];
 quad('front windshield',[lf,rf,rtf,ltf],M.glass,r);quad('rear windshield',[rb,lb,ltb,rtb],M.glass,r);
 quad('left side glazing',[lb,lf,ltf,ltb],M.glass,r);quad('right side glazing',[rf,rb,rtb,rtf],M.glass,r);
 shell('steel roof',[ring(-.71,.56,1.46,1.40),ring(.37,.56,1.46,1.40)],paint,r);
 for(const [i,j] of [[lf,ltf],[rf,rtf],[lb,ltb],[rb,rtb]])beam('window pillar',V(...i),V(...j),.075,paint,r,false);
 add('front bumper',0,.47,1.68,1.48,.16,.14,trim);add('rear bumper',0,.47,-1.72,1.48,.16,.14,trim);
 add('radiator grille',0,.66,1.696,.78,.20,.035,M.black);
 for(let i=0;i<4;i++)add('grille chrome',0,.586+i*.04,1.718,.72,.012,.018,M.metal);
 add('number plate',0,.43,-1.80,.33,.115,.02,M.white);
 for(const side of [-1,1]){
  add('headlight',side*.56,.73,1.64,.30,.16,.13,M.glint);add('rear light',side*.56,.73,-1.73,.28,.14,.065,M.red);
  add('rocker trim',side*.866,.46,-.05,.035,.10,2.03,trim);
  add('door seam',side*.896,.70,-.19,.013,.35,.013,M.dark);
  add('door handle',side*.895,.84,-.40,.035,.035,.19,M.metal);
  add('center window pillar',side*.654,1.17,-.18,.065,.46,.065,paint);
  add('mirror housing',side*.83,1.04,.64,.22,.13,.17,paint);
  for(const zz of [-1.09,1.09]){
   cyl('tire',side*.82,.33,zz,.67,.25,M.black,r,false,Math.PI/2);
   cyl('alloy wheel',side*.955,.33,zz,.42,.035,M.metal,r,false,Math.PI/2);
   cyl('hub',side*.978,.33,zz,.13,.038,M.dark,r,false,Math.PI/2);
   for(let i=0;i<5;i++){const t=i*Math.PI*2/5;const sp=add('wheel spoke',side*.977,.33+Math.cos(t)*.12,zz+Math.sin(t)*.12,.026,.16,.035,M.stone);sp.rotation.x=t}
  }
 }
 // Panel gaps, wipers and road grime provide scale cues without remote assets.
  for(const side of [-1,1]){
   add('hood panel gap',side*.63,.866,1.05,.012,.014,.85,M.dark);
   add('trunk panel gap',side*.59,.897,-1.34,.012,.013,.43,M.dark);
   add('lower door grime',side*.873,.51,-.08,.014,.036,1.76,M.soil);
   add('rear reflector',side*.62,.47,-1.793,.13,.04,.018,M.red);
   beam('windscreen wiper',V(side*.48,.96,.65),V(side*.13,1.13,.51),.019,M.black,r,false);
  }
  add('exhaust',.48,.35,-1.78,.11,.08,.15,M.metal);
// Keep this build independent from unverified remote meshes.
 for(const m of r.getChildMeshes()){m.computeWorldMatrix(true);m.setParent(null);m.computeWorldMatrix(true);batch(m,m.material)}r.dispose();floorDecal('vehicle contact',x,z,2.6,4.2,dirt,.014);obstacle(x,z,1.85,3.65)
}
function tree(x,z,seed){cyl('trunk',x,1.1,z,.17,2.2,M.wood);for(let i=0;i<9;i++){const a=i*2.399,dx=Math.cos(a),dz=Math.sin(a);beam('branch',V(x,1.1+(i%3)*.25,z),V(x+dx*.85,2.1+(i%4)*.24,z+dz*.85),.045,M.wood);for(let j=0;j<10;j++){const b=j*2.399+i*.7,r=.18+(j%5)*.10;const m=box('leaf cluster',x+dx*.65+Math.cos(b)*r,2.2+(i%4)*.20+Math.sin(b)*.27,z+dz*.65+Math.sin(b)*r,.30+(j%3)*.09,.035,.22+(j%4)*.05,j%3?M.leaf:M.leaf2);m.rotation.set(Math.sin(b)*1.3,b,Math.cos(b)*.9)}}floorDecal('tree contact',x,z,2.1,2.1,dirt);obstacle(x,z,.22,.22)}
function lamp(x,z){cyl('lamp',x,1.53,z,.105,3.06,M.metal);box('lamp arm',x+.29,3.02,z,.65,.065,.07,M.metal);box('housing',x+.6,2.98,z,.30,.13,.29,M.metal);box('light diffuser',x+.6,2.90,z,.25,.035,.24,M.warm);box('base',x,.12,z,.29,.24,.29,M.stone);floorDecal('street light pool',x+.6,z,4.1,4.1,lightPool,.028)}
function bench(x,z){for(let i=0;i<4;i++)box('bench slat',x,.47,z-.47+i*.31,.44,.065,.27,M.wood);for(let i=0;i<3;i++)box('back slat',x-.24,.61+i*.12,z,.06,.095,1.23,M.wood);for(const zz of [z-.48,z+.48]){box('leg',x,.22,zz,.09,.44,.08,M.metal);box('back support',x-.26,.59,zz,.08,.66,.08,M.metal)}obstacle(x,z,.52,1.25)}
function crate(x,z){const r=new B.TransformNode('supplies',scene);r.position.set(x,0,z);box('supply body',0,.29,0,.74,.58,.62,M.wood,r,false);for(const a of [-.27,.27])box('reinforced brace',a,.29,.325,.11,.59,.05,M.metal,r,false);box('lid',0,.61,0,.79,.075,.66,M.wood,r,false);box('latch',0,.48,.34,.13,.16,.06,M.gold,r,false);return r}
function streetDetails(){for(const [x,z,w,d] of [[-.8,5.9,1.7,1.15],[1.6,11.3,1.3,1.0],[-.65,18,1.45,1.2],[1,27.5,1.6,1.3]])floorDecal('old stains',x,z,w,d,stainMark,.023);for(const [x,z,side] of [[-5.39,1.7,-1],[-5.39,13.3,-1],[5.75,18.5,1]]){const p=B.MeshBuilder.CreatePlane('quarantine poster',{width:.65,height:.65},scene);p.position.set(x,1.4,z);p.rotation.y=side*Math.PI/2;p.material=hazard;p.isPickable=false;}if(hi){for(const [x,z] of [[-4.25,2.1],[-4.15,10.8]]){const light=new B.PointLight('warm street practical',V(x,2.45,z),scene);light.diffuse=C('#f1c891');light.intensity=.48;light.range=4.8;light.radius=.2;}}for(let i=0;i<180;i++){const z=-2+(i*7.123)%42,x=(i%2?-1:1)*(3.12+(i*1.317)%1.65),a=box('fallen leaf',x,.026,z,.04+(i%4)*.014,.009,.065,i%3?M.soil:M.gold);a.rotation.y=i*2.39}
for(const z of [2.3,15.7,26.9,35.2]){cyl('manhole',.9,.025,z,.65,.022,M.dark);for(let i=-2;i<=2;i++)box('manhole ribs',.9+i*.095,.04,z,.025,.006,.45,M.metal)}
for(const [x,z] of [[-4.75,2.4],[-4.8,13.4],[4.75,7.4]]){for(let i=0;i<3;i++){const bag=ell('refuse bag',x+.15*Math.sin(i*2),.19,z+i*.21,.29,.37,.29,M.black,null,true);bag.rotation.z=.18*i}}
}
function sceneCity(){const ground=B.MeshBuilder.CreateGround('city foundation',{width:30,height:62},scene);ground.position.z=19;ground.position.y=-.045;ground.material=M.concrete;ground.receiveShadows=true;const road=B.MeshBuilder.CreateGround('road surface',{width:7.8,height:59},scene);road.position.z=19;road.position.y=.005;road.material=M.asphalt;road.receiveShadows=true;
for(const s of [-1,1]){box('sidewalk',s*4.73,.065,19,1.64,.13,59,M.concrete);box('curb',s*3.92,.10,19,.15,.20,59,M.stone);for(let z=-7;z<48;z+=1.2)box('curb joint',s*3.92,.205,z,.15,.008,.018,M.dark);}
for(let z=-8;z<47;z+=4)floorDecal('faded lane',0,z,.11,1.55,wornMark,.019);for(let x=-3.15;x<3.3;x+=.64)floorDecal('worn crosswalk',x,4,.37,2.1,wornMark,.021);
building(-8.4,1.0,5.9,9.4,4.9,-1);building(-8.4,12.0,5.9,9.6,5.6,-1);building(-8.4,24,5.9,9.7,4.5,-1);building(-8.4,36,5.9,9.8,5.8,-1);
building(8.9,17,6.2,8.6,2.6,1);building(8.9,36,6.2,9,3.4,1);
// Enclosed room: complete roof and facade remain visible outdoors; only the room shell is hidden while the player is inside.
box('room floor',7.3,.035,3.5,4.4,.07,5.6,M.wood);box('far wall base',9.5,.48,3.5,.18,.96,5.6,M.brick);obstacle(9.5,3.5,.18,5.6);for(const zz of [.78,6.22]){box('end wall base',7.3,.48,zz,4.4,.96,.18,M.plaster);obstacle(7.3,zz,4.4,.18)}for(const zz of [1.6,5.4]){box('low cutaway',5.18,.44,zz,.18,.88,1.66,M.brick);obstacle(5.18,zz,.18,1.66)}box('sofa',8.37,.38,4.7,1.68,.72,.83,M.vest);box('sofa back',8.37,.80,5.03,1.68,.65,.20,M.vest);obstacle(8.37,4.7,1.68,.83);box('table',7.5,.62,3.15,1.0,.10,.68,M.wood);for(const x of [7.10,7.9])for(const z of [2.90,3.4])box('table leg',x,.29,z,.065,.58,.065,M.metal);obstacle(7.5,3.15,1,.68);box('cabinet',8.98,.94,1.65,.72,1.88,.62,M.wood);obstacle(8.98,1.65,.72,.62);
box('fridge',8.91,.88,5.72,.65,1.76,.66,M.stone);box('fridge seam',8.57,1.20,5.72,.025,.018,.59,M.dark);box('fridge handles',8.54,1.35,5.50,.06,.20,.045,M.metal);obstacle(8.91,5.72,.65,.66);
for(const zz of [2.35,4.55]){box('room window',9.39,1.45,zz,.035,.86,.96,M.glass);for(const off of [-.48,.48])box('window frame',9.34,1.45,zz+off,.08,.91,.05,M.wood);box('window divider',9.34,1.45,zz,.08,.04,.96,M.wood);}
cyl('table lantern base',7.4,.73,3.20,.13,.12,M.dark,null,true);cyl('table lantern glass',7.4,.84,3.20,.10,.12,M.warm,null,true);cyl('lantern cap',7.4,.91,3.20,.15,.04,M.dark);
floorDecal('room warm light',7.45,3.2,3.3,3.0,lightPool,.073);
interiorRoof=new B.TransformNode('complete exterior roof and upper facade',scene);
const cover=(n,x,y,z,w,h,d,m)=>{const a=box(n,x,y,z,w,h,d,m,interiorRoof,false);a.receiveShadows=true;if(shadow)shadow.addShadowCaster(a);return a};
cover('flat weathered roof',7.3,2.83,3.5,4.64,.24,5.88,M.dark);cover('far wall upper',9.5,1.83,3.5,.18,1.74,5.6,M.brick);for(const z of [.78,6.22])cover('end wall upper',7.3,1.83,z,4.4,1.74,.18,M.plaster);
for(const x of [5.08,9.52])cover('roof edge',x,3.04,3.5,.16,.28,5.88,M.stone);
for(const z of [.62,6.38])cover('roof edge',7.3,3.04,z,4.5,.28,.16,M.stone);
for(const z of [1.6,5.4])cover('street facing full wall',5.18,1.79,z,.18,1.84,1.66,M.brick);
cover('door lintel',5.18,2.49,3.5,.18,.42,2.16,M.brick);
cover('roof vent',8.4,3.11,4.95,.64,.32,.60,M.metal);cover('vent cap',8.4,3.29,4.95,.78,.07,.72,M.dark);
for(let i=0;i<5;i++)cover('roof drainage seam',5.4+i*.82,2.96,3.5,.016,.014,5.36,M.metal);

car(-2.85,-1.4,'#84513e');car(2.85,8.2,'#aaa295');car(-2.8,24,'#637d80');car(2.75,32.5,'#b4a789');for(const z of [3,11,22,33]){lamp(-4.55,z);if(z>5)tree(4.95,z+3,z)}bench(-4.9,4.7);bench(-4.85,16.9);for(const [x,z] of [[-4.8,9.2],[4.8,20],[-4.8,28]]){box('planter',x,.26,z,.78,.52,1.13,M.stone);box('soil',x,.53,z,.68,.035,1.03,M.soil);for(let i=0;i<5;i++)ell('shrub',x+(i%2-.5)*.30,.73,z-.39+i*.19,.42,.43,.42,i%2?M.leaf:M.leaf2,null,true);obstacle(x,z,.78,1.13)}
for(const [x,z] of [[-1.5,17],[1.8,27]]){box('concrete barrier',x,.39,z,1.5,.78,.53,M.stone);for(let j=0;j<3;j++)box('barrier paint',x-.5+j*.5,.41,z-.271,.22,.55,.012,M.red);obstacle(x,z,1.5,.53)}for(const [x,z] of [[3.65,5],[-3.55,14],[3.65,24]]){cyl('bollard',x,.42,z,.15,.84,M.metal);cyl('reflector',x,.72,z,.16,.07,M.gold);obstacle(x,z,.16,.16)}for(const [x,z] of [[-4.9,7],[4.72,11],[-4.8,20],[4.75,29],[-4.9,35]]){box('curbside dumpster',x,.49,z,.78,.9,1.05,M.green);box('dumpster lid',x,.99,z,.86,.12,1.12,M.dark);for(const zz of [-.4,.4])box('dumpster reinforcement',x,.50,z+zz,.81,.73,.065,M.metal);obstacle(x,z,.78,1.05)}for(let z=2;z<38;z+=6){const x=z%4?-3.1:3.1;box('drain',x,.021,z,.27,.012,.43,M.dark);for(let j=0;j<5;j++)box('drain slat',x,.03,z-.16+j*.08,.26,.012,.025,M.metal)}
streetDetails();for(const list of groups.values()){let merged=null;if(list.length>1)try{merged=B.Mesh.MergeMeshes(list,false,true,undefined,false,false)}catch{}const use=merged?[merged]:list;if(merged)for(const a of list)a.dispose();for(const a of use){a.receiveShadows=true;a.freezeWorldMatrix();if(shadow&&a.material!==M.asphalt&&a.material!==M.concrete)shadow.addShadowCaster(a)}}groups.clear();}
sceneCity();canvas.dataset.importedAssets='0';const assetsTimer=setTimeout(async()=>{for(const job of assetJobs){if(disposed)break;await job()}},1500);
// Character assets: Zombie Walker / Runner / Brute by vinish.dev, CC BY 4.0.
async function attachZombie(actor){
 const id=actor.kind==='heavy'?'brute':actor.kind==='runner'?'runner':'walker';let entry=null,anchor=null;
 try{
  const asset=await sourceAsset(id);if(disposed||actor.r.isDisposed())return;
  anchor=new B.TransformNode('rig '+id,scene);const inner=new B.TransformNode('rig scale',scene);inner.parent=anchor;
  entry=asset.instantiateModelsToScene(n=>actor.r.uniqueId+' '+n,false,{doNotInstantiate:true});
  for(const root of entry.rootNodes)root.parent=inner;
  for(const clip of entry.animationGroups)clip.stop();
  const meshes=inner.getChildMeshes().filter(m=>m.getTotalVertices()>0);if(!meshes.length)throw Error('empty character');
  let lo=V(Infinity,Infinity,Infinity),up=V(-Infinity,-Infinity,-Infinity);
  for(const m of meshes){m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox;lo=B.Vector3.Minimize(lo,b.minimumWorld);up=B.Vector3.Maximize(up,b.maximumWorld)}
  const h=up.y-lo.y;if(!Number.isFinite(h)||h<.1)throw Error('bad character height');
  const scale=1.8/h;inner.scaling.setAll(scale);inner.position.set(-(lo.x+up.x)*scale/2,-lo.y*scale,-(lo.z+up.z)*scale/2);
  const getClip=kind=>entry.animationGroups.find(g=>g.name.toLowerCase().endsWith(kind)||g.name.toLowerCase().includes(kind));
  const idle=getClip('idle'),walk=getClip('walk'),run=getClip('run');if(!idle||!walk)throw Error('no locomotion clips');
  const fallback=actor.r.getChildMeshes();anchor.parent=actor.r;
  for(const m of meshes){m.isPickable=false;m.receiveShadows=true;m.alwaysSelectAsActiveMesh=true;if(shadow&&hi)shadow.addShadowCaster(m)}
  idle.start(true);actor.rig={entry,idle,walk,run,current:idle,anchor};
  for(const m of fallback){if(shadow)shadow.removeShadowCaster(m);m.setEnabled(false)}
  canvas.dataset.importedCharacters=String(Number(canvas.dataset.importedCharacters||0)+1);
 }catch(e){if(entry){for(const g of entry.animationGroups)g.dispose();for(const k of entry.skeletons)k.dispose()}if(anchor)anchor.dispose(false);if(!disposed&&!actor.r.isDisposed()){canvas.dataset.failedCharacters=String(Number(canvas.dataset.failedCharacters)+1);canvas.dataset.modelError=String(e.message||e);console.warn('Zombie model fallback',id,e.message||e)}}
}
// Local articulated character geometry. No network or spherical placeholder required.
function tailored(name,rings,material,parent){
 const positions=[],indices=[],normals=[],uvs=[],n=hi?28:20;
 for(let j=0;j<rings.length;j++){const [y,w,d,z=0]=rings[j];const points=Array.from({length:n},(_,i)=>{const a=-Math.PI*3/4+i*Math.PI*2/n;const s=Math.sin(a),k=Math.cos(a);return [Math.sign(k)*Math.pow(Math.abs(k),.84),Math.sign(s)*Math.pow(Math.abs(s),.84)]});
 for(let i=0;i<n;i++){positions.push(points[i][0]*w/2,y,z+points[i][1]*d/2);uvs.push(i/n,j/Math.max(1,rings.length-1))}}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n,a=j*n+i,b=j*n+k,c=a+n,d=b+n;indices.push(a,b,c,b,d,c)}
 for(let i=1;i<n-1;i++){indices.push(0,i+1,i);const q=(rings.length-1)*n;indices.push(q,q+i,q+i+1)}
 B.VertexData.ComputeNormals(positions,indices,normals);
 if(normals[0]*positions[0]+normals[2]*(positions[2]-(rings[0][3]||0))<0){for(let i=0;i<indices.length;i+=3){const t=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=t}B.VertexData.ComputeNormals(positions,indices,normals)}
 const data=new B.VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.uvs=uvs;const m=new B.Mesh(name,scene);data.applyToMesh(m);m.material=material;m.parent=parent;m.isPickable=false;return m;
}
function body(name,kind,weapon){
 const r=new B.TransformNode(name,scene),hero=kind==='hero',ally=kind==='ally',heavy=kind==='heavy',runner=kind==='runner',coat=hero?M.coat:ally?M.friend:heavy?M.zcoat3:runner?M.zcoat2:M.zcoat,skin=hero||ally?M.skin:M.zskin;
 const torso=new B.TransformNode('torso rig',scene);torso.parent=r;if(!hero&&!ally)torso.rotation.x=runner?.14:.07;
 tailored('trouser waist',[[.76,.31,.23],[.84,.36,.25],[.91,.32,.24]],M.pants,r);
 tailored('fitted jacket',[[.80,.31,.22],[.89,.33,.24],[1.01,.30,.23],[1.12,.34,.25],[1.22,.39,.27],[1.30,.43,.26],[1.36,.41,.24],[1.40,.31,.21],[1.44,.21,.16]],coat,torso);
 tailored('neck',[[1.40,.12,.12],[1.53,.13,.13]],skin,torso);
 tailored('head anatomy',[[1.50,.105,.13,.025],[1.54,.15,.18,.022],[1.59,.185,.205,.015],[1.65,.205,.22],[1.71,.20,.215],[1.76,.17,.18],[1.79,.10,.115]],skin,torso);
 tailored('nose bridge',[[1.609,.040,.040,.112],[1.632,.053,.067,.124],[1.666,.030,.045,.113],[1.690,.025,.028,.104]],skin,torso);
 for(const side of [-1,1]){box('ear',side*.117,1.642,0,.029,.064,.05,skin,torso,false);box('eye socket',side*.047,1.67,.108,.041,.020,.016,M.dark,torso,false);box('brow',side*.047,1.69,.111,.055,.012,.012,skin,torso,false)}
 box('mouth',0,1.567,.112,.063,.009,.006,M.dark,torso,false);
if(!hero&&!ally){const stain=mat('clothing dirt '+name+' '+r.uniqueId,'#53443c',0);for(let i=0;i<6;i++){const x=-.11+(i*17%23)*.01,y=.98+(i*11%35)*.01;const patch=box('worn fabric',x,y,.136,.034+(i%3)*.012,.042+(i%2)*.04,.004,stain,torso,false);patch.rotation.z=i*.49;}}

 if(hero){
 tailored('tactical helmet',[[1.69,.255,.25],[1.76,.28,.28],[1.83,.23,.24],[1.86,.12,.15]],M.vest,torso);box('helmet brim',0,1.70,.13,.25,.026,.10,M.vest,torso,false);
 box('field pack',0,1.13,-.19,.32,.41,.17,M.vest,torso,false);box('plate carrier',0,1.14,.135,.34,.39,.11,M.vest,torso,false);
 for(const side of [-1,1]){box('shoulder strap',side*.135,1.33,.14,.06,.19,.065,M.black,torso,false);box('side webbing',side*.15,1.12,.19,.05,.27,.025,M.black,torso,false)}
 for(let j=0;j<3;j++)box('utility pouch',-.105+j*.105,1.06,.205,.09,.15,.06,M.coat,torso,false);
 box('belt',0,.89,0,.35,.065,.26,M.black,r,false);
box('belt buckle',0,.89,.147,.071,.043,.024,M.metal,r,false);
for(const side of [-1,1]){box('backpack strap buckle',side*.135,1.24,.205,.045,.065,.028,M.metal,torso,false);box('backpack side pocket',side*.17,1.09,-.18,.08,.20,.13,M.coat,torso,false);box('vest lower seam',side*.085,.96,.192,.14,.018,.015,M.black,torso,false);}
for(let i=0;i<4;i++)box('backpack webbing',0,1.01+i*.075,-.286,.27,.015,.017,M.black,torso,false);
 }else{tailored('hair cap',[[1.72,.23,.22],[1.79,.20,.20],[1.81,.12,.13]],M.hair,torso);if(!ally){box('torn shirt seam',-.095,1.10,.132,.045,.26,.014,M.dark,torso,false);box('weathered shirt patch',.09,1.22,.138,.095,.09,.014,M.pants,torso,false)}}
 let legs=[],arms=[];
 for(const side of [-1,1]){
 const hip=new B.TransformNode('hip',scene);hip.parent=r;hip.position.set(side*.105,.79,0);
 tailored('trouser thigh',[[-.355,.128,.13],[-.30,.142,.15],[-.23,.16,.17],[-.13,.18,.18],[-.05,.185,.18],[.07,.18,.18]],M.pants,hip);
 const knee=new B.TransformNode('knee',scene);knee.parent=hip;knee.position.set(0,-.33,0);
 tailored('lower trouser',[[-.31,.105,.12],[-.22,.116,.13],[-.13,.145,.16],[-.04,.135,.145],[.055,.14,.15]],M.pants,knee);
 tailored('boot',[[-.455,.145,.26,.052],[-.40,.15,.27,.055],[-.32,.13,.18,.02],[-.25,.115,.125]],M.black,knee);
 legs.push({hip,knee});
 const shoulder=new B.TransformNode('shoulder',scene);shoulder.parent=torso;shoulder.position.set(side*.225,1.36,0);
 tailored('sleeve',[[-.33,.105,.11],[-.25,.13,.13],[-.16,.145,.15],[-.055,.17,.17],[.035,.16,.15],[.075,.12,.12]],coat,shoulder);
 const elbow=new B.TransformNode('elbow',scene);elbow.parent=shoulder;elbow.position.set(0,-.30,0);
 tailored('forearm',[[-.255,.072,.078],[-.20,.085,.095],[-.11,.112,.12],[-.025,.115,.12],[.045,.115,.115]],hero?coat:skin,elbow);
 const hand=new B.TransformNode('wrist grip joint',scene);hand.parent=elbow;hand.position.set(0,-.255,.012);
 if(hero&&side===1){
 // Palm and fingers surround the grip; the weapon shares this exact coordinate system.
 box('gloved palm',.043,0,0,.045,.103,.095,M.black,hand,false);
 for(let i=0;i<3;i++)box('curled glove finger',-.015,-.033+i*.028,.040,.079,.025,.025,M.black,hand,false);
 box('glove thumb',.020,.045,-.025,.040,.029,.065,M.black,hand,false);
 }else tailored('hand',[[-.08,.072,.045],[-.015,.09,.055],[.04,.075,.055]],hero?M.black:skin,hand);
 arms.push({shoulder,elbow,hand});
 }
 let gun=null,flash=null,muzzle=null;
 if(hero){gun=new B.TransformNode('gun',scene);gun.parent=arms[1].hand;const long=weapon.type!=='Пистолет',len=long?.65:.28;
 const grip=V(0,-.082,-len*.19);gun.metadata={grip};gun.position.copyFrom(grip.scale(-1));
 box('receiver',0,.025,.03,.105,.11,len,M.metal,gun,false);box('slide rail',0,.087,.03,.096,.025,len*.8,M.dark,gun,false);box('grip',0,-.082,-len*.19,.062,.116,.073,M.dark,gun,false);box('barrel',0,.032,len*.58,.05,.05,len*.40,M.dark,gun,false);
 if(long){box('stock',0,.01,-len*.65,.105,.14,.26,M.wood,gun,false);box('magazine',0,-.09,.08,.08,.19,.13,M.black,gun,false)}
 box('sight',0,.105,len*.32,.045,.036,.05,M.dark,gun,false);muzzle=new B.TransformNode('muzzle',scene);muzzle.parent=gun;muzzle.position.set(0,.035,len*.78);flash=ell('flash',0,0,.04,.20,.15,.25,M.flash,muzzle);flash.setEnabled(false);
 }
 if(heavy)r.scaling.set(1.22,1.13,1.20);if(runner)r.scaling.set(.90,1.03,.92);
 for(const m of r.getChildMeshes())if(shadow)shadow.addShadowCaster(m);
 const contact=floorDecal('character contact shadow',0,0,.68,.56,dirt,.028);contact.parent=r;const actor={r,torso,legs,arms,gun,muzzle,flash,phase:0,kind};if(!hero&&!ally)canvas.dataset.localCharacters=String(Number(canvas.dataset.localCharacters||0)+1);
 pose(actor,0,false,0,0);if(!hero&&!ally){canvas.dataset.requestedCharacters=String(Number(canvas.dataset.requestedCharacters||0)+1);void attachZombie(actor);}return actor;
}
function pose(a,dt,moving,angle,recoil=0){
 a.r.rotation.y=angle;if(a.rig){const next=moving?(a.kind==='runner'&&a.rig.run?a.rig.run:a.rig.walk):a.rig.idle;if(next!==a.rig.current){a.rig.current.stop();next.start(true);a.rig.current=next;}return;}a.phase+=moving?dt*(a.kind==='runner'?12:a.kind==='heavy'?6.5:9):0;if(!a.gun&&a.kind!=='ally'){a.torso.rotation.z=(moving?Math.sin(a.phase*.5)*.085:0);a.torso.rotation.x=(a.kind==='runner'?.20:a.kind==='heavy'?.12:.09)+(moving?Math.cos(a.phase*2)*.035:0);}
 for(let i=0;i<2;i++){const l=a.legs[i],swing=moving?Math.sin(a.phase+i*Math.PI)*.55:0;l.hip.rotation.x+=(swing-l.hip.rotation.x)*Math.min(1,dt*15);l.knee.rotation.x=Math.max(0,-swing)*.62;
 const arm=a.arms[i];
 if(a.gun){arm.shoulder.rotation.x=-1.35;arm.shoulder.rotation.z=i===0?-.40:.24;arm.elbow.rotation.x=i===0?-.40:-.22;
 if(i===1){const q1=B.Quaternion.RotationYawPitchRoll(arm.shoulder.rotation.y,arm.shoulder.rotation.x,arm.shoulder.rotation.z),q2=B.Quaternion.RotationYawPitchRoll(arm.elbow.rotation.y,arm.elbow.rotation.x,arm.elbow.rotation.z);arm.hand.rotationQuaternion=q1.multiply(q2).conjugate()}}
 else{arm.shoulder.rotation.x=a.kind==='ally'?-.20-swing*.6:-.89-swing*.62+(i===0?.16:-.16);arm.elbow.rotation.x=a.kind==='ally'?-.32:-.50+Math.sin(a.phase+i)*.17;arm.shoulder.rotation.z=a.kind==='ally'?0:(i===0?-.12:.12);}
 }
 if(a.gun){
 a.gun.computeWorldMatrix(true);a.torso.computeWorldMatrix(true);
 const left=a.arms[0],long=a.gun.metadata.grip.z<-.08,goal=B.Vector3.TransformCoordinates(V(long?-.052:-.04,long?-.015:-.067,long?.22:-.035),a.gun.getWorldMatrix());
 const target=B.Vector3.TransformCoordinates(goal,a.torso.getWorldMatrix().clone().invert()),start=left.shoulder.position.clone(),delta=target.subtract(start),distance=Math.max(.06,Math.min(.544,delta.length())),dir=delta.normalize(),l1=.30,l2=.255,along=(l1*l1-l2*l2+distance*distance)/(2*distance);
 let bend=V(-.55,-1,-.08);bend=bend.subtract(dir.scale(B.Vector3.Dot(bend,dir))).normalize();const elbow=start.add(dir.scale(along)).add(bend.scale(Math.sqrt(Math.max(0,l1*l1-along*along))));
 const upper=elbow.subtract(start).normalize(),lower=start.add(dir.scale(distance)).subtract(elbow).normalize();
 const qUpper=new B.Quaternion();B.Quaternion.FromUnitVectorsToRef(V(0,-1,0),upper,qUpper);left.shoulder.rotationQuaternion=qUpper;
 const inverse=qUpper.conjugate(),rot=new B.Matrix();inverse.toRotationMatrix(rot);const localLower=B.Vector3.TransformNormal(lower,rot);
 const qLower=new B.Quaternion();B.Quaternion.FromUnitVectorsToRef(V(0,-1,0),localLower.normalize(),qLower);left.elbow.rotationQuaternion=qLower;
 a.flash.setEnabled(recoil>.72);const socket=a.arms[1].hand;socket.computeWorldMatrix(true);a.gun.computeWorldMatrix(true);const p=B.Vector3.TransformCoordinates(a.gun.metadata.grip,a.gun.getWorldMatrix());canvas.dataset.gripError=String(B.Vector3.Distance(p,socket.getAbsolutePosition()));}
}
function remove(a){if(shadow)for(const m of a.r.getChildMeshes())shadow.removeShadowCaster(m);if(a.rig){for(const g of a.rig.entry.animationGroups)g.dispose();for(const k of a.rig.entry.skeletons)k.dispose()}a.r.dispose(false)}
function marker(x,z,color='#d5c28f'){const m=mat('mark'+x+':'+z,color,.03,color);const r=B.MeshBuilder.CreateTorus('mission marker',{diameter:1.24,thickness:.04,tessellation:44},scene);r.material=m;r.position.set(x,.045,z);return r}
function resize(){const w=canvas.clientWidth||800,h=canvas.clientHeight||400,dpr=Math.max(1,window.devicePixelRatio||1),maxScale=hi?4:quality==='normal'?2:1,pixelBudget=ultra?10000000:hi?7000000:quality==='normal'?2500000:650000,scale=Math.min(dpr,maxScale,Math.sqrt(pixelBudget/(w*h)))*adaptive,limit=engine.getCaps().maxTextureSize||4096;engine.setSize(Math.max(1,Math.min(limit,Math.round(w*scale))),Math.max(1,Math.min(limit,Math.round(h*scale))));const aspect=w/h,span=quality==='low'?6.1:5.65;camera.orthoTop=span;camera.orthoBottom=-span;camera.orthoLeft=-span*aspect;camera.orthoRight=span*aspect}
function follow(p,dt=1){if(interiorRoof)interiorRoof.setEnabled(!(p.x>5.18&&p.x<9.5&&p.z>.78&&p.z<6.22));const target=V(p.x,0,p.z+2.0),dest=target.add(V(8,13,-15));camera.position=B.Vector3.Lerp(camera.position,dest,Math.min(1,dt*9));camera.setTarget(camera.position.subtract(V(8,13,-15)))}
resize();return {B,V,engine,scene,camera,colliders,M,body,pose,remove,crate,marker,resize,follow,dispose(){disposed=true;clearTimeout(assetsTimer);scene.dispose();engine.dispose()}};};