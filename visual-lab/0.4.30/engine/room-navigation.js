/* Room navigation: deterministic, radius-aware visibility graph for rectangular furniture. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.VarsRoomNavigation=api;})(globalThis,function(){
'use strict';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function create(items,bounds={minX:-115,maxX:115,minY:-70,maxY:80},radius=5){
 const obstacles=items.map(o=>({minX:o.x-radius,maxX:o.x+o.w+radius,minY:o.y-radius,maxY:o.y+o.h+radius}));
 const inBounds=p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=bounds.minX+radius&&p.x<=bounds.maxX-radius&&p.y>=bounds.minY+radius&&p.y<=bounds.maxY-radius;
 const open=p=>inBounds(p)&&!obstacles.some(o=>p.x>=o.minX&&p.x<=o.maxX&&p.y>=o.minY&&p.y<=o.maxY);
 function intersects(a,b,o){
   let lo=0,hi=1;
   for(const [v,d,min,max] of [[a.x,b.x-a.x,o.minX,o.maxX],[a.y,b.y-a.y,o.minY,o.maxY]]){
    if(Math.abs(d)<1e-9){if(v<min||v>max)return false;continue;}
    let p=(min-v)/d,q=(max-v)/d;if(p>q)[p,q]=[q,p];lo=Math.max(lo,p);hi=Math.min(hi,q);if(lo>hi)return false;
   }return true;
 }
 const clear=(a,b)=>open(a)&&open(b)&&!obstacles.some(o=>intersects(a,b,o));
 const nodes=[];const gap=.5;
 for(const o of obstacles)for(const x of [o.minX-gap,o.maxX+gap])for(const y of [o.minY-gap,o.maxY+gap]){const p={x,y};if(open(p))nodes.push(p);}
 const links=nodes.map((p,i)=>nodes.flatMap((q,j)=>i!==j&&clear(p,q)?[[j,dist(p,q)]]:[]));
 function route(start,goal){
  if(!open(start)||!open(goal))return null;
  if(clear(start,goal))return [{x:goal.x,y:goal.y}];
  const n=nodes.length,target=n,weights=new Float64Array(n+1).fill(Infinity),previous=new Int32Array(n+1).fill(-2),seen=new Uint8Array(n+1);
  for(let i=0;i<n;i++)if(clear(start,nodes[i])){weights[i]=dist(start,nodes[i]);previous[i]=-1;}
  for(let pass=0;pass<=n;pass++){
    let u=-1,best=Infinity;for(let i=0;i<=n;i++)if(!seen[i]&&weights[i]<best){u=i;best=weights[i];}
    if(u<0)return null;
    if(u===target){const out=[{x:goal.x,y:goal.y}];for(let k=previous[u];k>=0;k=previous[k])out.push({...nodes[k]});return out.reverse();}
    seen[u]=1;
    const relax=(v,w)=>{if(!seen[v]&&best+w<weights[v]){weights[v]=best+w;previous[v]=u;}};
    for(const [v,w] of links[u])relax(v,w);
    if(clear(nodes[u],goal))relax(target,dist(nodes[u],goal));
  }return null;
 }
 return Object.freeze({open,clear,route});
}
return Object.freeze({create});
});
