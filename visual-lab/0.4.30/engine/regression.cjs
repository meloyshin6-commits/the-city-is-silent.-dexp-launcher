'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(base,p),'utf8');
const context=vm.createContext({console});
vm.runInContext(read('engine/vendor.js'),context);
vm.runInContext(read('engine/world.js'),context);
vm.runInContext(read('engine/campaign-districts.js'),context);
vm.runInContext(read('engine/selftest.js'),context);
const html=read('index.html');
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);if(i<0||j<0)throw Error('Missing '+a);return html.slice(i,j);};
const body="let playing=false,game=null;const supply={x:0,y:345};"+cut("const crate =","const defaultControls=")+cut("function openAt(","function move(person")+ `
let samples=0,rays=0,issues=[],misses=0,oldDifferences=0;
for(let level=1;level<=100;level++){
 const ids=configureMap(level);if(!spatialWorld)throw Error('No spatial index');
 const idx=spatialWorld,rects=[...houseTiles.flat().map(b=>[b.x,b.y-(b.i>=6?b.z*.56:0),b.x+b.w,b.y+b.h]),...carTiles.flat().map(b=>[b[0],b[1],b[0]+b[2],b[1]+b[3]]),...(wideMission()?[...missionTrees.map(([x,y])=>[x-6,y-5,x+6,y+5]),...missionLamps.map(([x,y])=>[x-4,y-4,x+4,y+4])]:[])];
 const brute=(x,y,r)=>rects.some(b=>x>b[0]-r&&x<b[2]+r&&y>b[1]-r&&y<b[3]+r);
 for(let i=0;i<2400;i++){const k=hash((level*2400+i)*997+15),x=22+(k%Math.max(1,Math.floor(exit.x+110))),y=56+((k>>>12)%Math.max(1,Math.floor(worldBottom()-57))),r=[0,4,8,15,32][i%5];if(idx.blocked(x,y,r)!==brute(x,y,r))misses++;const a=openAt(x,y,r);spatialWorld=null;const b=openAt(x,y,r);spatialWorld=idx;if(a!==b)oldDifferences++;samples++;}
 for(let i=0;i<150;i++){const k=hash((level*150+i)*997+15),a={x:k%exit.x,y:55+((k>>>12)%Math.max(1,Math.floor(worldBottom()-55)))},b={x:a.x+((k>>>8)%600)-300,y:a.y+((k>>>20)%200)-100},r=i%9;const expected=rects.some(q=>globalThis.VarsWorld.segmentRect(a,b,{minX:q[0],minY:q[1],maxX:q[2],maxY:q[3]},r)!==null);if(idx.segmentBlocked(a,b,r)!==expected)misses++;rays++;}
 const targets=[wideMission()?authoredMap.start:{x:105,y:300},crate,survivor,supply,exit,...houses.filter(b=>ids.has(b.id)).map(b=>b.door)];if(targets.some(p=>!openAt(p.x,p.y,8)))issues.push(level);
}
return {samples,rays,misses,oldDifferences,blockedTargetLevels:issues};`;
const result=vm.runInContext('(function(){'+body+'})()',context);
console.log(JSON.stringify(result));if(result.misses||result.oldDifferences||result.blockedTargetLevels.length)process.exitCode=1;
