'use strict';
const assert=require('node:assert/strict'),{angle,voicePool}=require('./runtime-effects.js');
for(const hz of [30,60,120]){
 let a=0;for(let i=0;i<hz;i++)a=angle(a,1,1/hz,12);
 assert.ok(Math.abs(a-(1-Math.exp(-12)))<1e-10);
}
assert.ok(angle(Math.PI-.1,-Math.PI+.1,.1,12)>Math.PI-.1);
assert.equal(angle(undefined,1,.1,12),1);assert.equal(angle(1,2,0,12),1);
let sources=[],connected=0;
function node(){return {connect(){connected++;},disconnect(){},gain:{value:0},pan:{value:0},playbackRate:{value:1}};}
const ctx={destination:{},createGain:node,createStereoPanner:node,createBufferSource(){const s={...node(),start(){},stop(){this.onended?.();}};sources.push(s);return s;}};
const pool=voicePool(4);for(let i=0;i<4;i++)assert.equal(pool.play(ctx,{},'growl',.2,0,1),true);
assert.equal(pool.play(ctx,{},'step',.2,0,1),false);assert.equal(pool.play(ctx,{},'rifle',.5,0,1),true);assert.equal(pool.stats().active,4);
sources.at(-1).onended();assert.equal(pool.stats().active,3);pool.stopAll();assert.equal(pool.stats().active,0);assert.equal(pool.stats().peak,4);assert.equal(pool.stats().dropped,2);assert.ok(connected>0);
console.log('Animation timing and audio priority/cap/cleanup verified');
