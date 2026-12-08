'use strict';
window.RebornArt=function(canvas,quality){
const B=window.BABYLON,V=(x=0,y=0,z=0)=>new B.Vector3(x,y,z),C=hex=>B.Color3.FromHexString(hex),hi=quality==='high'||quality==='ultra',ultra=quality==='ultra';const engine=new B.Engine(canvas,true,{stencil:false,preserveDrawingBuffer:false,adaptToDeviceRatio:false});engine.setHardwareScalingLevel(1); // Explicit DPR-aware drawing buffer in resize().
const scene=new B.Scene(engine);scene.clearColor=new B.Color4(.13,.19,.20,1);scene.skipPointerMovePicking=true;const camera=new B.FreeCamera('tactical',V(8,14,-16),scene);camera.mode=B.Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=80;scene.activeCamera=camera;
const sky=new B.HemisphericLight('sky',V(0,1,0),scene);sky.intensity=.72;sky.diffuse=C('#d4dce0');sky.groundColor=C('#777a75');const sun=new B.DirectionalLight('late sunlight',V(-.65,-1,.40),scene);sun.position=V(16,24,-15);sun.intensity=.95;sun.diffuse=C('#f1e9dc');sun.shadowMinZ=1;sun.shadowMaxZ=75;let shadow=null;
if(quality!=='low'){shadow=new B.ShadowGenerator(ultra?2048:1024,sun);shadow.bias=.0007;shadow.normalBias=.025;if(engine.webGLVersion>=2)shadow.usePercentageCloserFiltering=true;else shadow.usePoissonSampling=true;shadow.darkness=.32;}
let pipeline=null;if(hi&&engine.webGLVersion>=2&&B.DefaultRenderingPipeline){try{pipeline=new B.DefaultRenderingPipeline('smooth',true,scene,[camera]);pipeline.fxaaEnabled=true;pipeline.samples=ultra?Math.max(1,Math.min(4,engine.getCaps().maxMSAASamples||1)):1;pipeline.bloomEnabled=false;scene.imageProcessingConfiguration.contrast=1.02;scene.imageProcessingConfiguration.exposure=1;scene.imageProcessingConfiguration.toneMappingEnabled=false;}catch(e){if(pipeline)try{pipeline.dispose()}catch{}pipeline=null}}
const mats=new Map(),groups=new Map(),walls=[],colliders=[];function mat(name,color,shine=.06,em=null){const m=new B.StandardMaterial(name,scene);m.diffuseColor=C(color);m.specularColor=new B.Color3(shine,shine,shine);m.specularPower=64;if(em)m.emissiveColor=C(em);mats.set(name,m);return m}
function pattern(name,base,kind){const m=mat(name,'#ffffff');const size=ultra?2048:hi?1024:quality==='normal'?512:256,t=new B.DynamicTexture(name+' texture',{width:size,height:size},scene,true),g=t.getContext();g.scale(size/256,size/256);g.fillStyle=base;g.fillRect(0,0,256,256);
if(kind==='brick'){g.fillStyle='#8b8070';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=16)for(let x=-32;x<256;x+=48){let xx=x+((y/16)%2?24:0),v=(x*7+y*13)%31;g.fillStyle='hsl(19, 27%, '+(46+v/6)+'%)';g.fillRect(xx+1,y+1,46,14);g.fillStyle='#d7bfa43c';g.fillRect(xx+1,y+1,46,1.2);g.fillStyle='#503c3133';g.fillRect(xx+1,y+14,46,.8);}}
else if(kind==='pavers'){for(let y=0;y<256;y+=32)for(let x=0;x<256;x+=32){g.fillStyle=(x+y)%64?'#9c9b8e':'#929589';g.fillRect(x+1,y+1,30,30);g.fillStyle='#c6c1aa66';g.fillRect(x+1,y+1,30,1);}}
else if(kind==='wood'){for(let x=0;x<256;x+=32){g.fillStyle=x%64?'#9a805c':'#8f7452';g.fillRect(x+1,0,31,256);g.fillStyle='#5e4b352d';g.fillRect(x+4,0,.8,256);g.fillRect(x+19,0,.8,256);}}
else if(kind==='road'){g.strokeStyle='#272e2e88';g.lineWidth=.7;for(const [x,y] of [[28,43],[178,126],[75,208]]){g.beginPath();g.moveTo(x,y);g.lineTo(x+15,y+10);g.lineTo(x+31,y+6);g.lineTo(x+43,y+16);g.stroke()} }
t.update();t.updateSamplingMode(B.Texture.TRILINEAR_SAMPLINGMODE);t.anisotropicFilteringLevel=hi?16:4;m.diffuseTexture=t;return m}
const M={brick:pattern('brick','#a07c62','brick'),plaster:mat('plaster','#a7a18f'),concrete:pattern('pavement','#858a80','pavers'),stone:mat('stone','#b8b6a7'),asphalt:pattern('road','#414a4c','road'),wood:pattern('wood','#8a755a','wood'),metal:mat('metal','#536164',.20),black:mat('rubber','#252b2e'),glass:mat('glass','#5a7983',.35),glint:mat('glass reflection','#a0bcc2',.22),warm:mat('lit glass','#d8b780',.13,'#9c7135'),gold:mat('brass','#b99a62',.14),white:mat('marking','#ddd6bd'),red:mat('red','#943e35'),green:mat('olive','#62734b'),leaf:mat('leaf','#70824e'),leaf2:mat('leaf2','#4d6246'),soil:mat('soil','#6b604b'),coat:mat('jacket','#72816b'),vest:mat('vest','#4f5b4c'),skin:mat('skin','#c0a07e'),hair:mat('hair','#4e4035'),pants:mat('trousers','#4a5353'),zskin:mat('infected skin','#93a18b'),zcoat:mat('infected cloth','#7e7771'),zcoat2:mat('infected blue','#586f7a'),zcoat3:mat('infected heavy','#655c51'),flash:mat('flash','#fff1c1',0,'#ffc971'),dark:mat('dark','#313b3b'),friend:mat('friend','#ae8a66')};
M.glass.backFaceCulling=false;M.glass.diffuseColor=C('#414d53');M.glass.specularColor.set(.12,.12,.12);M.asphalt.diffuseTexture.uScale=3;M.asphalt.diffuseTexture.vScale=10;M.concrete.diffuseTexture.uScale=2;M.concrete.diffuseTexture.vScale=6;M.brick.diffuseTexture.uScale=2;M.brick.diffuseTexture.vScale=1.5;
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
const assetJobs=[],assetCache=new Map();canvas.dataset.importedCharacters='0';canvas.dataset.requestedCharacters='0';canvas.dataset.failedCharacters='0';canvas.dataset.modelError='';let disposed=false,assetCount=0,adaptive=1;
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
for(let i=0;i<3;i++){box('roof machinery',x+(i-1)*1.1,h+.34,z+d*.21,.72,.50,.74,M.metal);box('vent cap',x+(i-1)*1.1,h+.61,z+d*.21,.78,.06,.8,M.stone)}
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
 const paint=mat('vehicle enamel '+z,color,.32);paint.specularPower=36;paint.specularColor.set(.075,.075,.075);const trim=M.dark;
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
 // Keep this build independent from unverified remote meshes.
 for(const m of r.getChildMeshes()){m.computeWorldMatrix(true);m.setParent(null);m.computeWorldMatrix(true);batch(m,m.material)}r.dispose();obstacle(x,z,1.85,3.65)
}
function tree(x,z,seed){cyl('trunk',x,.94,z,.16,1.88,M.wood);for(let i=0;i<7;i++){const a=i*2.4;ell('tree canopy',x+Math.cos(a)*.56,1.9+(i%3)*.32,z+Math.sin(a)*.56,1.25,1.0,1.25,i%2?M.leaf:M.leaf2,null,true)}obstacle(x,z,.22,.22)}
function lamp(x,z){cyl('lamp',x,1.53,z,.105,3.06,M.metal);box('lamp arm',x+.29,3.02,z,.65,.065,.07,M.metal);box('housing',x+.6,2.98,z,.30,.13,.29,M.metal);box('light diffuser',x+.6,2.90,z,.25,.035,.24,M.warm);box('base',x,.12,z,.29,.24,.29,M.stone)}
function bench(x,z){for(let i=0;i<4;i++)box('bench slat',x,.47,z-.47+i*.31,.44,.065,.27,M.wood);for(let i=0;i<3;i++)box('back slat',x-.24,.61+i*.12,z,.06,.095,1.23,M.wood);for(const zz of [z-.48,z+.48]){box('leg',x,.22,zz,.09,.44,.08,M.metal);box('back support',x-.26,.59,zz,.08,.66,.08,M.metal)}obstacle(x,z,.52,1.25)}
function crate(x,z){const r=new B.TransformNode('supplies',scene);r.position.set(x,0,z);box('supply body',0,.29,0,.74,.58,.62,M.wood,r,false);for(const a of [-.27,.27])box('reinforced brace',a,.29,.325,.11,.59,.05,M.metal,r,false);box('lid',0,.61,0,.79,.075,.66,M.wood,r,false);box('latch',0,.48,.34,.13,.16,.06,M.gold,r,false);return r}
function sceneCity(){const ground=B.MeshBuilder.CreateGround('city foundation',{width:30,height:62},scene);ground.position.z=19;ground.position.y=-.045;ground.material=M.concrete;ground.receiveShadows=true;const road=B.MeshBuilder.CreateGround('road surface',{width:7.8,height:59},scene);road.position.z=19;road.position.y=.005;road.material=M.asphalt;road.receiveShadows=true;
for(const s of [-1,1]){box('sidewalk',s*4.73,.065,19,1.64,.13,59,M.concrete);box('curb',s*3.92,.10,19,.15,.20,59,M.stone);for(let z=-7;z<48;z+=1.2)box('curb joint',s*3.92,.205,z,.15,.008,.018,M.dark);}
for(let z=-8;z<47;z+=4)box('faded lane',0,.018,z,.09,.008,1.55,M.white);for(let x=-3.15;x<3.3;x+=.64)box('crosswalk',x,.024,4,.37,.008,2.1,M.white);
building(-8.4,1.0,5.9,9.4,4.9,-1);building(-8.4,12.0,5.9,9.6,5.6,-1);building(-8.4,24,5.9,9.7,4.5,-1);building(-8.4,36,5.9,9.8,5.8,-1);
building(8.9,17,6.2,8.6,2.6,1);building(8.9,36,6.2,9,3.4,1);
// A roofless room, actually traversable via the doorway. Interior walls are physical obstacles.
box('room floor',7.3,.035,3.5,4.4,.07,5.6,M.wood);box('far wall',9.5,1.10,3.5,.18,2.2,5.6,M.brick);obstacle(9.5,3.5,.18,5.6);for(const zz of [.78,6.22]){box('end wall',7.3,.72,zz,4.4,1.44,.18,M.plaster);obstacle(7.3,zz,4.4,.18)}for(const zz of [1.6,5.4]){box('low cutaway',5.18,.44,zz,.18,.88,1.66,M.brick);obstacle(5.18,zz,.18,1.66)}box('sofa',8.37,.38,4.7,1.68,.72,.83,M.vest);box('sofa back',8.37,.80,5.03,1.68,.65,.20,M.vest);obstacle(8.37,4.7,1.68,.83);box('table',7.5,.62,3.15,1.0,.10,.68,M.wood);for(const x of [7.10,7.9])for(const z of [2.90,3.4])box('table leg',x,.29,z,.065,.58,.065,M.metal);obstacle(7.5,3.15,1,.68);box('cabinet',8.98,.94,1.65,.72,1.88,.62,M.wood);obstacle(8.98,1.65,.72,.62);
car(-2.85,8.2,'#9f5c48');car(2.85,13.8,'#a3a79b');car(-2.8,24,'#637d80');car(2.75,32.5,'#b4a789');for(const z of [3,11,22,33]){lamp(-4.55,z);if(z>5)tree(4.95,z+3,z)}bench(-4.9,4.7);bench(-4.85,16.9);for(const [x,z] of [[-4.8,9.2],[4.8,20],[-4.8,28]]){box('planter',x,.26,z,.78,.52,1.13,M.stone);box('soil',x,.53,z,.68,.035,1.03,M.soil);for(let i=0;i<5;i++)ell('shrub',x+(i%2-.5)*.30,.73,z-.39+i*.19,.42,.43,.42,i%2?M.leaf:M.leaf2,null,true);obstacle(x,z,.78,1.13)}
for(const [x,z] of [[-1.5,17],[1.8,27]]){box('concrete barrier',x,.39,z,1.5,.78,.53,M.stone);for(let j=0;j<3;j++)box('barrier paint',x-.5+j*.5,.41,z-.271,.22,.55,.012,M.red);obstacle(x,z,1.5,.53)}for(const [x,z] of [[3.65,5],[-3.55,14],[3.65,24]]){cyl('bollard',x,.42,z,.15,.84,M.metal);cyl('reflector',x,.72,z,.16,.07,M.gold);obstacle(x,z,.16,.16)}for(const [x,z] of [[-4.9,7],[4.72,11],[-4.8,20],[4.75,29],[-4.9,35]]){box('curbside dumpster',x,.49,z,.78,.9,1.05,M.green);box('dumpster lid',x,.99,z,.86,.12,1.12,M.dark);for(const zz of [-.4,.4])box('dumpster reinforcement',x,.50,z+zz,.81,.73,.065,M.metal);obstacle(x,z,.78,1.05)}for(let z=2;z<38;z+=6){const x=z%4?-3.1:3.1;box('drain',x,.021,z,.27,.012,.43,M.dark);for(let j=0;j<5;j++)box('drain slat',x,.03,z-.16+j*.08,.26,.012,.025,M.metal)}
for(const list of groups.values()){let merged=null;if(list.length>1)try{merged=B.Mesh.MergeMeshes(list,false,true,undefined,false,false)}catch{}const use=merged?[merged]:list;if(merged)for(const a of list)a.dispose();for(const a of use){a.receiveShadows=true;a.freezeWorldMatrix();if(shadow&&a.material!==M.asphalt&&a.material!==M.concrete)shadow.addShadowCaster(a)}}groups.clear();}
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
  for(const m of meshes){m.isPickable=false;m.receiveShadows=true;m.alwaysSelectAsActiveMesh=true;if(shadow&&ultra)shadow.addShadowCaster(m)}
  idle.start(true);actor.rig={entry,idle,walk,run,current:idle,anchor};
  for(const m of fallback){if(shadow)shadow.removeShadowCaster(m);m.setEnabled(false)}
  canvas.dataset.importedCharacters=String(Number(canvas.dataset.importedCharacters||0)+1);
 }catch(e){if(entry){for(const g of entry.animationGroups)g.dispose();for(const k of entry.skeletons)k.dispose()}if(anchor)anchor.dispose(false);if(!disposed&&!actor.r.isDisposed()){canvas.dataset.failedCharacters=String(Number(canvas.dataset.failedCharacters)+1);canvas.dataset.modelError=String(e.message||e);console.warn('Zombie model fallback',id,e.message||e)}}
}
function body(name,kind,weapon){const r=new B.TransformNode(name,scene),hero=kind==='hero',ally=kind==='ally',heavy=kind==='heavy',runner=kind==='runner',coat=hero?M.coat:ally?M.friend:heavy?M.zcoat3:runner?M.zcoat2:M.zcoat,skin=hero||ally?M.skin:M.zskin;
const pelvis=ell('pelvis',0,.82,0,.39,.29,.29,M.pants,r);ell('torso',0,1.15,0,.42,.60,.25,coat,r);ell('chest',0,1.29,.025,.46,.30,.28,coat,r);ell('neck',0,1.47,.015,.14,.21,.14,skin,r);ell('head',0,1.67,.025,.245,.32,.25,skin,r);ell('jaw',0,1.57,.06,.18,.15,.18,skin,r);ell('nose',0,1.65,.15,.047,.07,.05,skin,r);for(const s of [-1,1]){ell('ear',s*.125,1.64,.026,.035,.065,.04,skin,r);ell('eye',s*.048,1.67,.143,.024,.012,.012,M.dark,r)}
if(hero){ell('helmet',0,1.76,.015,.29,.20,.30,M.vest,r);box('helmet brim',0,1.72,.125,.28,.035,.13,M.vest,r,false);ell('backpack',0,1.10,-.22,.38,.46,.25,M.vest,r);ell('vest',0,1.15,.15,.43,.43,.16,M.vest,r);for(let j=0;j<3;j++)box('vest pocket',-.13+j*.13,1.06,.25,.11,.16,.07,M.coat,r,false);for(const side of [-1,1]){box('shoulder webbing',side*.15,1.34,.15,.075,.23,.11,M.black,r,false);box('vest strap',side*.18,1.15,.24,.055,.30,.045,M.black,r,false)}box('belt',0,.87,.012,.44,.09,.33,M.black,r,false);box('buckle',0,.87,.19,.095,.055,.025,M.metal,r,false)}else ell('hair',0,1.78,-.005,.25,.13,.25,M.hair,r);
let legs=[],arms=[];for(const s of [-1,1]){const hip=new B.TransformNode('hip',scene);hip.parent=r;hip.position.set(s*.115,.78,0);ell('thigh',0,-.15,0,.17,.40,.16,M.pants,hip);const knee=new B.TransformNode('knee',scene);knee.parent=hip;knee.position.set(0,-.32,0);ell('shin',0,-.15,0,.135,.36,.135,M.pants,knee);ell('boot',0,-.31,.057,.16,.15,.27,M.black,knee);legs.push({hip,knee});const shoulder=new B.TransformNode('shoulder',scene);shoulder.parent=r;shoulder.position.set(s*.26,1.36,0);ell('shoulder',0,-.05,0,.18,.21,.18,coat,shoulder);ell('upper arm',0,-.16,0,.15,.34,.145,coat,shoulder);const elbow=new B.TransformNode('elbow',scene);elbow.parent=shoulder;elbow.position.set(0,-.30,0);ell('forearm',0,-.12,0,.125,.25,.13,skin,elbow);ell('hand',0,-.25,.01,.10,.14,.11,skin,elbow);const hand=new B.TransformNode('weapon grip socket',scene);hand.parent=elbow;hand.position.set(0,-.25,.01);arms.push({shoulder,elbow,hand});}
let gun=null,flash=null,muzzle=null;if(hero){gun=new B.TransformNode('gun',scene);gun.parent=r;const long=weapon.type!=='Пистолет',len=long?.65:.28;gun.metadata={grip:V(0,-.082,-len*.19)};gun.position.set(.13,1.27,.49);box('receiver',0,.025,.03,.105,.11,len,M.metal,gun,false);box('slide rail',0,.087,.03,.096,.025,len*.8,M.dark,gun,false);box('grip',0,-.082,-len*.19,.085,.16,.095,M.black,gun,false);box('barrel',0,.032,len*.58,.05,.05,len*.40,M.dark,gun,false);if(long){box('stock',0,.01,-len*.65,.105,.14,.26,M.wood,gun,false);box('magazine',0,-.09,.08,.08,.19,.13,M.black,gun,false);}box('sight',0,.105,len*.32,.045,.036,.05,M.dark,gun,false);muzzle=new B.TransformNode('muzzle',scene);muzzle.parent=gun;muzzle.position.set(0,.035,len*.78);flash=ell('flash',0,0,.04,.20,.15,.25,M.flash,muzzle);flash.setEnabled(false)}
if(heavy)r.scaling.set(1.28,1.18,1.28);if(runner)r.scaling.set(.88,1.04,.9);for(const m of r.getChildMeshes())if(shadow)shadow.addShadowCaster(m);const actor={r,legs,arms,gun,muzzle,flash,phase:0,kind};if(quality!=='low'&&!hero&&!ally){canvas.dataset.requestedCharacters=String(Number(canvas.dataset.requestedCharacters)+1);attachZombie(actor)}return actor}
function pose(a,dt,moving,angle,recoil=0){a.r.rotation.y=angle;if(a.rig){const g=moving?(a.kind==='runner'?(a.rig.run||a.rig.walk):a.rig.walk):a.rig.idle;if(g!==a.rig.current){a.rig.current.stop();g.start(true);a.rig.current=g}return;}a.phase+=moving?dt*(a.kind==='runner'?12:9):0;for(let i=0;i<2;i++){const l=a.legs[i],swing=moving?Math.sin(a.phase+i*Math.PI)*.55:0;l.hip.rotation.x+=(swing-l.hip.rotation.x)*Math.min(1,dt*15);l.knee.rotation.x=Math.max(0,-swing)*.62;if(a.gun){a.arms[i].shoulder.rotation.x=-1.24;a.arms[i].shoulder.rotation.z=i===0?.22:-.18;a.arms[i].elbow.rotation.x=-.26;}else{a.arms[i].shoulder.rotation.x=a.kind==='ally'?-.20-swing*.6:-.60-swing*.35;a.arms[i].elbow.rotation.x=-.27;}}if(a.gun){a.r.computeWorldMatrix(true);const hand=a.arms[1].hand;hand.computeWorldMatrix(true);const inverse=a.r.getWorldMatrix().clone().invert();const grip=B.Vector3.TransformCoordinates(hand.getAbsolutePosition(),inverse);a.gun.position.copyFrom(grip.subtract(a.gun.metadata.grip));a.flash.setEnabled(recoil>.72)}}
function remove(a){if(shadow)for(const m of a.r.getChildMeshes())shadow.removeShadowCaster(m);if(a.rig){for(const g of a.rig.entry.animationGroups)g.dispose();for(const k of a.rig.entry.skeletons)k.dispose()}a.r.dispose(false)}
function marker(x,z,color='#d5c28f'){const m=mat('mark'+x+':'+z,color,.03,color);const r=B.MeshBuilder.CreateTorus('mission marker',{diameter:1.24,thickness:.04,tessellation:44},scene);r.material=m;r.position.set(x,.045,z);return r}
function resize(){const w=canvas.clientWidth||800,h=canvas.clientHeight||400,dpr=Math.max(1,window.devicePixelRatio||1),maxScale=hi?3:quality==='normal'?1.5:1,pixelBudget=ultra?6500000:hi?4200000:quality==='normal'?1300000:650000,scale=Math.min(dpr,maxScale,Math.sqrt(pixelBudget/(w*h)))*adaptive,limit=engine.getCaps().maxTextureSize||4096;engine.setSize(Math.max(1,Math.min(limit,Math.round(w*scale))),Math.max(1,Math.min(limit,Math.round(h*scale))));const aspect=w/h,span=quality==='low'?5.8:4.6;camera.orthoTop=span;camera.orthoBottom=-span;camera.orthoLeft=-span*aspect;camera.orthoRight=span*aspect}
function follow(p,dt=1){const target=V(p.x,0,p.z+1.0),dest=target.add(V(8,13,-15));camera.position=B.Vector3.Lerp(camera.position,dest,Math.min(1,dt*9));camera.setTarget(camera.position.subtract(V(8,13,-15)))}
resize();return {B,V,engine,scene,camera,colliders,M,body,pose,remove,crate,marker,resize,follow,dispose(){disposed=true;clearTimeout(assetsTimer);scene.dispose();engine.dispose()}};};