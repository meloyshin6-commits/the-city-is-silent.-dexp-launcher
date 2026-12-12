/* VΛRDEN Studio: map geometry kernel. No procedural map generation. */
(function(g){
'use strict';
const SAT=g.SAT,RBush=g.RBush;
if(!SAT||!RBush)throw Error('Local geometry dependencies missing');
const EPS=1e-7;
const finite=(v,label)=>{if(!Number.isFinite(v))throw Error('Invalid '+label);return v;};
const bounds=pts=>({minX:Math.min(...pts.map(p=>p.x)),minY:Math.min(...pts.map(p=>p.y)),maxX:Math.max(...pts.map(p=>p.x)),maxY:Math.max(...pts.map(p=>p.y))});
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const vec=p=>new SAT.Vector(p.x,p.y);
const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
function convex(pts){
 if(pts.length<3)throw Error('Polygon needs at least 3 points');
 let sign=0;for(let i=0;i<pts.length;i++){const c=cross(pts[i],pts[(i+1)%pts.length],pts[(i+2)%pts.length]);if(Math.abs(c)<EPS)continue;if(sign&&Math.sign(c)!==sign)throw Error('Concave polygon: split into convex shapes');sign=Math.sign(c);}
 if(!sign)throw Error('Degenerate polygon');
 return sign<0?[...pts].reverse():pts;
}
function contains(p,pts){for(let i=0;i<pts.length;i++)if(cross(pts[i],pts[(i+1)%pts.length],p)<-EPS)return false;return true;}
function segmentRect(a,b,o,r=0){
 let lo=0,hi=1;for(const [v,d,min,max] of [[a.x,b.x-a.x,o.minX-r,o.maxX+r],[a.y,b.y-a.y,o.minY-r,o.maxY+r]]){if(Math.abs(d)<EPS){if(v<min||v>max)return null;continue;}const u=(min-v)/d,w=(max-v)/d;lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));if(lo>hi)return null;}return hi>EPS&&lo<=1?lo:null;
}
function segmentEdge(a,b,c,d){
 const x=b.x-a.x,y=b.y-a.y,u=d.x-c.x,v=d.y-c.y,den=x*v-y*u;
 if(Math.abs(den)<EPS)return null;const t=((c.x-a.x)*v-(c.y-a.y)*u)/den,k=((c.x-a.x)*y-(c.y-a.y)*x)/den;return t>=0&&t<=1&&k>=0&&k<=1?t:null;
}
function pointSegSq(p,a,b){const x=b.x-a.x,y=b.y-a.y,d=x*x+y*y,t=d?Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/d)):0;return (p.x-a.x-t*x)**2+(p.y-a.y-t*y)**2;}
class WorldIndex{
 constructor(items=[]){this.tree=new RBush();this.items=[];this.load(items);}
 load(items){
  this.items=items.map((v,i)=>{
   let pts=v.points?convex(v.points.map(p=>({x:finite(p.x,'x'),y:finite(p.y,'y')}))):rect(finite(v.x,'x'),finite(v.y,'y'),finite(v.w,'width'),finite(v.h,'height'));
   if(!v.points&&(v.w<=0||v.h<=0))throw Error('Non-positive rectangle');
   const box=bounds(pts);return {...v,...box,id:v.id??i,points:pts,legacy:!v.points&&v.legacy===true,shape:new SAT.Polygon(new SAT.Vector(),pts.map(vec))};
  });this.tree.clear();this.tree.load(this.items);return this;
 }
 query(minX,minY,maxX,maxY){return this.tree.search({minX,minY,maxX,maxY});}
 blocked(x,y,r=0){
  for(const o of this.query(x-r,y-r,x+r,y+r)){
   if(o.solid===false)continue;
   if(o.legacy){if(x>o.minX-r&&x<o.maxX+r&&y>o.minY-r&&y<o.maxY+r)return true;}
   else if(r===0?contains({x,y},o.points):SAT.testCirclePolygon(new SAT.Circle(new SAT.Vector(x,y),r),o.shape))return true;
  }return false;
 }
 segmentBlocked(a,b,r=0){
  for(const o of this.query(Math.min(a.x,b.x)-r,Math.min(a.y,b.y)-r,Math.max(a.x,b.x)+r,Math.max(a.y,b.y)+r)){
   if(o.solid===false)continue;
   if(o.legacy){if(segmentRect(a,b,o,r)!==null)return true;continue;}
   if(contains(a,o.points)||contains(b,o.points))return true;
   for(let i=0;i<o.points.length;i++){const c=o.points[i],d=o.points[(i+1)%o.points.length];if(segmentEdge(a,b,c,d)!==null)return true;if(r>0&&Math.min(pointSegSq(a,c,d),pointSegSq(b,c,d),pointSegSq(c,a,b),pointSegSq(d,a,b))<=r*r)return true;}
  }return false;
 }
 visible(a,b){
  for(const o of this.query(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y))){
   if(o.opaque===false)continue;
   if(contains(a,o.points)||contains(b,o.points))return false;
   for(let i=0;i<o.points.length;i++)if(segmentEdge(a,b,o.points[i],o.points[(i+1)%o.points.length])!==null)return false;
  }return true;
 }
 visibility(origin,radius=200){
  finite(radius,'radius');if(radius<=0)throw Error('Invalid radius');
  const candidates=this.query(origin.x-radius,origin.y-radius,origin.x+radius,origin.y+radius).filter(o=>o.opaque!==false),edges=[],angles=[];
  for(let i=0;i<64;i++)angles.push(i*Math.PI/32);
  for(const o of candidates)for(let i=0;i<o.points.length;i++){const p=o.points[i];edges.push([p,o.points[(i+1)%o.points.length]]);const a=Math.atan2(p.y-origin.y,p.x-origin.x);angles.push(a-.0001,a,a+.0001);}
  return angles.map(a=>{a=(a+Math.PI*4)%(Math.PI*2);const b={x:origin.x+Math.cos(a)*radius,y:origin.y+Math.sin(a)*radius};let t=1;for(const [c,d] of edges){const u=segmentEdge(origin,b,c,d);if(u!==null&&u<t)t=u;}return {a,x:origin.x+(b.x-origin.x)*t,y:origin.y+(b.y-origin.y)*t};}).sort((a,b)=>a.a-b.a);
 }
}
const props=o=>Object.fromEntries((o.properties||[]).map(p=>[p.name,p.value]));
function loadTiled(map){
 if(map.orientation!=='orthogonal'||map.infinite)throw Error('Use a finite orthogonal Tiled map');
 const width=finite(map.width*map.tilewidth,'map width'),height=finite(map.height*map.tileheight,'map height');if(width<=0||height<=0)throw Error('Invalid map bounds');
 const solids=[],decor=[],markers=[],floors=[];
 function walk(layers,ox=0,oy=0,role=''){
  for(const l of layers||[]){const x=ox+(l.offsetx||0),y=oy+(l.offsety||0),kind=props(l).role||l.name||role;
   if(l.type==='group'){walk(l.layers,x,y,kind);continue;}
   if(l.type!=='objectgroup')continue;
   for(const o of l.objects||[]){
    const p=props(o),type=p.role||kind,origin={x:finite(o.x,'object x')+x,y:finite(o.y,'object y')+y};
    if(o.point){markers.push({id:o.id,name:o.name||'',type:p.kind||o.class||o.type||type,...origin,properties:p});continue;}
    if(o.gid||o.polyline||o.text||o.ellipse)throw Error('Unsupported geometry object '+o.id+'; use polygons/rectangles/points');
    let points=o.polygon||rect(0,0,finite(o.width,'object width'),finite(o.height,'object height'));
    const a=(o.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    points=convex(points.map(v=>({x:origin.x+v.x*c-v.y*s,y:origin.y+v.x*s+v.y*c})));
    const item={id:o.id,name:o.name||'',type,points,solid:type==='collision'||p.solid===true,opaque:type==='occluders'||p.opaque===true||type==='collision'&&p.opaque!==false,properties:p};
    if(item.solid||item.opaque)solids.push(item);
    if(type==='floor')floors.push(item);else if(type!=='collision'&&type!=='occluders')decor.push(item);
   }
  }
 }
 walk(map.layers);
 const index=new WorldIndex(solids);
 return {width,height,index,markers,floors,decor,openAt(x,y,r=0){return x>=r&&x<=width-r&&y>=r&&y<=height-r&&!index.blocked(x,y,r);}};
}
function fromLegacy(houseTiles,carTiles){
 const list=[];for(const tile of houseTiles)for(const b of tile||[]){const y=b.y-(b.i>=6?b.z*.56:0);list.push({x:b.x,y,w:b.w,h:b.y+b.h-y,legacy:true});}
 for(const tile of carTiles)for(const b of tile||[])list.push({x:b[0],y:b[1],w:b[2],h:b[3],legacy:true});
 return new WorldIndex(list);
}
g.VarsWorld=Object.freeze({version:'1.0.0-test',WorldIndex,loadTiled,fromLegacy,segmentRect});
})(globalThis);
