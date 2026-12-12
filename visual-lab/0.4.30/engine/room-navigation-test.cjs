'use strict';
const assert=require('node:assert/strict'),{create}=require('./room-navigation.js');
const p=(x,y)=>({x,y});
const wall={x:-12,y:-30,w:24,h:60};
const n=create([wall]);const route=n.route(p(-60,0),p(60,0));assert.ok(route&&route.length>1);let last=p(-60,0);for(const q of route){assert.ok(n.clear(last,q));last=q;}assert.deepEqual(last,p(60,0));assert.equal(n.clear(p(-60,0),p(60,0)),false);
assert.deepEqual(n.route(p(-60,45),p(60,45)),[p(60,45)]);
assert.equal(n.route(p(0,0),p(60,0)),null);
assert.equal(create([{x:-8,y:-70,w:16,h:150}]).route(p(-60,0),p(60,0)),null);
let checks=0;const plans=[
[[-111,-59,37,48],[72,-59,38,48],[-108,19,32,28],[76,20,29,25]],
[[-112,-60,51,29],[79,-60,29,49],[-111,22,33,38],[70,33,36,22]],
[[-111,-58,42,37],[73,-58,39,37],[-109,24,28,30],[81,29,26,27]],
[[-111,-60,38,45],[75,-60,35,45],[-110,20,40,38],[77,25,32,29]]
];
for(const plan of plans)for(const mirror of [false,true])for(const extra of [false,true]){
 const items=plan.map(([x,y,w,h])=>({x:mirror?-x-w:x,y,w,h}));if(extra)items.push({x:mirror?35:-56,y:-6,w:21,h:15});
 const nav=create(items);const points=[];for(let y=-55;y<=65;y+=15)for(let x=-95;x<=95;x+=19)if(nav.open(p(x,y)))points.push(p(x,y));
 for(const a of points)for(const b of [p(0,49),p(0,-45),p(0,0)]){const path=nav.route(a,b);assert.ok(path,'Room path unexpectedly disconnected');let prev=a;for(const q of path){assert.ok(nav.clear(prev,q));prev=q;}assert.deepEqual(prev,b);checks++;}
}
console.log('Indoor navigation routes checked:',checks);

let pursuitChecks=0;
for(const [a,b] of [[p(-60,0),p(60,0)],[p(60,0),p(-60,0)],[p(-60,45),p(60,45)]]){
 const agent={...a};for(let i=0;i<600;i++){const before={...agent};n.pursue(agent,b,1/30);assert.ok(n.open(agent));assert.ok(n.clear(before,agent));assert.ok(Math.hypot(agent.x-before.x,agent.y-before.y)<=38/30+1e-7);pursuitChecks++;}assert.ok(Math.hypot(agent.x-b.x,agent.y-b.y)<=13.001);
}
const blocked=create([{x:-8,y:-70,w:16,h:150}]),agent=p(-60,0);for(let i=0;i<120;i++){blocked.pursue(agent,p(60,0),1/30);assert.deepEqual(agent,p(-60,0));}
console.log('Indoor pursuit steps checked:',pursuitChecks);
