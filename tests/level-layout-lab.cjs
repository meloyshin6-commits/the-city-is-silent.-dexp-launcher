const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const s=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
function extract(a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j);}
for(const m of s.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new Function(m[1]);
const setup=extract('  const crate =','  const defaultControls=')+extract('  function openAt(','  function move(person')+extract('  function safeTaskPoint(','  function useConsumable(');
const run=new Function('assert',`let eventMode=false,NH=29,playing=false,game=null;const supply={x:0,y:345};`+setup+`
const results=[];
for(let level=1;level<=100;level++){
  playing=false;const loot=configureMap(level);
  playing=true;game={missionLevel:level,gate:{x:exit.x-160,open:false}};
  const step=8,w=Math.ceil((exit.x+140)/step),h=Math.ceil(mapHeight/step),seen=new Uint8Array(w*h),q=new Int32Array(w*h);let n=0,k=0;
  function enqueue(x,y){if(x<0||y<0||x>=w||y>=h)return;const i=y*w+x;if(!seen[i]&&openAt(x*step,y*step,8)){seen[i]=1;q[n++]=i;}}
  function flood(){while(k<n){const i=q[k++],x=i%w,y=Math.floor(i/w);enqueue(x+1,y);enqueue(x-1,y);enqueue(x,y+1);enqueue(x,y-1);}}
  function near(p,tol=20){for(let y=Math.round(p.y/step)-4;y<=Math.round(p.y/step)+4;y++)for(let x=Math.round(p.x/step)-4;x<=Math.round(p.x/step)+4;x++)if(x>=0&&x<w&&y>=0&&y<h&&seen[y*w+x]&&Math.hypot(x*step-p.x,y*step-p.y)<=tol)return true;return false;}
  enqueue(13,38);flood();const failures=[];
  if(!near(crate))failures.push('crate');
  if(!near(survivor,28))failures.push('target');
  if(!near(supply,28))failures.push('supply');
  if(!near({x:game.gate.x-25,y:290},25))failures.push('gate');
  if(near(exit,25))failures.push('gate leak');
  if([...loot].some(id=>!near(houses.find(b=>b.id===id).door,20)))failures.push('door');
  const kind=LEVELS[level-1].task.kind;
  if(kind==='loot'&&!loot.size)failures.push('no loot');
  const targets=['relay','cargo'].includes(kind)?[safeTaskPoint(survivor.x),safeTaskPoint(Math.min(exit.x-500,survivor.x+560))]:['intel','clear','samples'].includes(kind)?[safeTaskPoint(survivor.x)]:[];
  if(targets.some(p=>!near(p,28)))failures.push('task point');
  game.gate.open=true;k=0;flood();
  if(!near(exit,25))failures.push('exit');
  results.push({level,failures});
}return results;`);
const results=run(assert),failed=results.filter(r=>r.failures.length);
console.log(JSON.stringify({checked:results.length,passed:results.length-failed.length,failed},null,2));if(failed.length)process.exitCode=1;
