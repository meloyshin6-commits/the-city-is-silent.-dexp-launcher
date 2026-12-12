'use strict';
const assert=require('node:assert/strict'),R=require('@dimforge/rapier2d-compat'),{create,impulse}=require('./corpse-physics.js');
(async()=>{await R.init();const physics=create(R);const p={x:0,y:0},e={x:20,y:0};assert.ok(impulse('shotgun',p,e).x>impulse('pistol',p,e).x);assert.ok(impulse('shotgun',p,{...e,boss:true}).x<impulse('pistol',p,e).x);assert.ok(impulse('grenade',p,e).x>impulse('grenade',p,{x:50,y:0}).x);
const corpse={...e,roomId:null,fall:0,deathImpulse:impulse('shotgun',p,e)};for(let i=0;i<90;i++){corpse.fall+=1/60;physics.tick([corpse],null,1/60,(a,b)=>b.x<=25);assert.ok(corpse.x<=25);}
assert.ok(corpse.x>20);assert.equal(physics.stats().impacts,1);assert.equal(physics.stats().active,0);
const other={x:20,y:0,roomId:4,fall:0,deathImpulse:{x:50,y:0}};physics.tick([other],null,1/60,()=>true);assert.equal(other.x,20);physics.tick([other],4,1/60,()=>true);assert.ok(other.x>20);physics.reset();assert.equal(physics.stats().active,0);physics.free();console.log('Rapier impulse, collision boundary and room isolation passed');})().catch(e=>{console.error(e);process.exitCode=1;});
