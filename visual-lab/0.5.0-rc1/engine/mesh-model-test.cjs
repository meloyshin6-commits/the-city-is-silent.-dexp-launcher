const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'world-mesh.js'),'utf8');
const root={};new Function('globalThis',src.replace(/Object\.defineProperty\(root,'VarsWorldMesh'[^\n]*\);/,"root.modelTest={mesh,vehicle,prop,tree,roomItem,fallenHuman};"))(root);
const M=root.modelTest;
const report={};function verify(m,label){assert.ok(m.v.length&&m.v.length%30===0&&m.v.every(Number.isFinite),label);for(let i=0;i<m.v.length;i+=10)assert.ok(Math.abs(Math.hypot(...m.v.slice(i+3,i+6))-1)<1e-5,label);report[label]=m.v.length/30;}
for(const kind of ['','ambulance','military'])for(const [w,h] of [[48,22],[22,48]]){const m=M.mesh();M.vehicle(m,100,100,w,h,'#87918a',kind);verify(m,(kind||'sedan')+'-'+w);for(let i=0;i<m.v.length;i+=10)assert.ok(m.v[i]>=99.99&&m.v[i]<=100+w+.01&&m.v[i+1]>=99.99&&m.v[i+1]<=100+h+.01&&m.v[i+2]>=-.01,'vehicle footprint');}
for(const kind of ['fence','sandbagStack','blockade'])for(const [w,h] of [[55,8],[8,55]]){const m=M.mesh();M.prop(m,[0,0,w,h,'#777777','prop:'+kind]);verify(m,kind+'-'+w);}
for(const seed of [1,2,3,100]){const m=M.mesh();M.tree(m,0,0,seed);verify(m,'tree-'+seed);}for(const kind of ['bed','sofa','crate','toolbox']){const m=M.mesh();M.roomItem(m,{x:10,y:20,w:24,h:13,kind});verify(m,kind);}const body=M.mesh();M.fallenHuman(body,{x:40,y:20,angle:.7});verify(body,'fallen');console.log(JSON.stringify(report));
