/* VΛRDEN Engine: native world-space mesh renderer candidate.
   World XY is ground, Z is height. Camera rotates geometry before rasterization.
   No Canvas sprite deformation, no dependencies, no external assets. */
(function(root){
'use strict';
const VERSION='world-mesh-r32', YAW=28*Math.PI/180, ELEV=49*Math.PI/180;
const C=Math.cos(YAW),S=Math.sin(YAW),E=Math.sin(ELEV),F=Math.cos(ELEV);
const colorCache=new Map();
function rgb(s){if(Array.isArray(s))return s;if(colorCache.has(s))return colorCache.get(s);const v=parseInt(String(s||'#72746b').slice(1,7),16),a=Number.isFinite(v)?[(v>>16&255)/255,(v>>8&255)/255,(v&255)/255]:[.45,.45,.4];colorCache.set(s,a);return a;}
function mesh(){return {v:[],minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};}
function tri(m,a,b,c,col){const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);if(l<.00001)return;const k=rgb(col);for(const p of [a,b,c]){m.v.push(...p,n[0]/l,n[1]/l,n[2]/l,...k,m.material||0);m.minX=Math.min(m.minX,p[0]);m.maxX=Math.max(m.maxX,p[0]);m.minY=Math.min(m.minY,p[1]);m.maxY=Math.max(m.maxY,p[1]);}}
function indexedGeometry(data){
 const src=new Float32Array(data),map=new Map(),unique=[],indices=new Uint32Array(src.length/10);
 for(let i=0;i<src.length;i+=10){const k=src.subarray(i,i+10).join(',');let j=map.get(k);if(j===undefined){j=unique.length/10;map.set(k,j);for(let p=0;p<10;p++)unique.push(src[i+p]);}indices[i/10]=j;}
 const index=unique.length/10<=65536?new Uint16Array(indices):indices;
 if(unique.length*4+index.byteLength>=src.byteLength*.94)return {vertices:src,index:null};
 return {vertices:new Float32Array(unique),index};
}
function material(m,id,fn){const old=m.material;m.material=id;try{return fn();}finally{m.material=old;}}
function quad(m,a,b,c,d,col){tri(m,a,b,c,col);tri(m,a,c,d,col);}
function box(m,x,y,w,h,z,H,col,roof=col){if(!(w>0&&h>0&&H>0))return;const a=[x,y,z],b=[x+w,y,z],c=[x+w,y+h,z],d=[x,y+h,z],A=[x,y,z+H],B=[x+w,y,z+H],C=[x+w,y+h,z+H],D=[x,y+h,z+H];quad(m,a,b,B,A,col);quad(m,b,c,C,B,col);quad(m,c,d,D,C,col);quad(m,d,a,A,D,col);quad(m,A,B,C,D,roof);}
function floor(m,x,y,w,h,z,c){if(w>0&&h>0)quad(m,[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],c);}
function strip(m,a,b,w,z,col){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(!l)return;const x=-dy/l*w/2,y=dx/l*w/2;quad(m,[a[0]-x,a[1]-y,z],[b[0]-x,b[1]-y,z],[b[0]+x,b[1]+y,z],[a[0]+x,a[1]+y,z],col);}
function cylinder(m,x,y,r,z,h,col,N=10,rt=r){for(let i=0;i<N;i++){const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,p=[x+Math.cos(a)*r,y+Math.sin(a)*r,z],q=[x+Math.cos(b)*r,y+Math.sin(b)*r,z],P=[x+Math.cos(a)*rt,y+Math.sin(a)*rt,z+h],Q=[x+Math.cos(b)*rt,y+Math.sin(b)*rt,z+h];quad(m,p,q,Q,P,col);tri(m,[x,y,z+h],P,Q,col);}}
function beam(m,a,b,w,col){const d=b.map((x,i)=>x-a[i]),l=Math.hypot(...d);if(l<.01)return;const n=d.map(x=>x/l),ref=Math.abs(n[2])>.9?[1,0,0]:[0,0,1],u=[n[1]*ref[2]-n[2]*ref[1],n[2]*ref[0]-n[0]*ref[2],n[0]*ref[1]-n[1]*ref[0]],ul=Math.hypot(...u);for(let i=0;i<3;i++)u[i]*=w/2/ul;const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>p.map((x,k)=>x+i*u[k]+j*v[k])),A=ring(a),B=ring(b);for(let i=0;i<4;i++)quad(m,A[i],A[(i+1)%4],B[(i+1)%4],B[i],col);quad(m,...B,col);}
function disc(m,x,y,r,z,col,N=16){for(let i=0;i<N;i++){const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N;tri(m,[x,y,z],[x+r*Math.cos(a),y+r*Math.sin(a),z],[x+r*Math.cos(b),y+r*Math.sin(b),z],col);}}
function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],q=dx*dx+dy*dy,t=q?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/q)):0;return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t);}
function hash(x){x=Math.imul(x^(x>>>16),0x45d9f3b);return (x^(x>>>16))>>>0;}
function camera(x,y,w,h,zoom){return {x,y,w,h,k:zoom,project(X,Y,Z=0){const u=C*(X-x)+S*(Y-y),v=-S*(X-x)+C*(Y-y);return {x:w*.5+u*zoom,y:h*.53+(v*E-Z*F)*zoom,depth:v*F+Z*E};}};}
function inverse(x,y){return {x:C*x-S*y/E,y:S*x+C*y/E};}
function bounds(cam){const out=[];for(const sx of [-cam.w*.5,cam.w*.5])for(const sy of [-cam.h*.53,cam.h*.47]){const v=inverse(sx/cam.k,sy/cam.k);out.push([cam.x+v.x,cam.y+v.y]);}return {left:Math.min(...out.map(p=>p[0]))-180,right:Math.max(...out.map(p=>p[0]))+180,top:Math.min(...out.map(p=>p[1]))-180,bottom:Math.max(...out.map(p=>p[1]))+180};}
// Ray toward the orthographic camera; fade only volumes that hide the player.
function occludesPoint(b,p){
 const dx=-S*F,dy=C*F,dz=E,H=structureHeight(b)+18;
 let lo=0,hi=Infinity;
 for(const [q,d,min,max] of [[p.x,dx,b.x,b.x+b.w],[p.y,dy,b.y,b.y+b.h],[p.z??12,dz,0,H]]){
  if(Math.abs(d)<1e-8){if(q<min||q>max)return false;continue;}
  const t1=(min-q)/d,t2=(max-q)/d;
  lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  if(hi<lo)return false;
 }
 return hi>0.05&&lo<=hi;
}
function structureHeight(b){if(b.zone===2)return 31;if(b.zone===3){if(/Литейный|Цех сборки/.test(b.name))return 106;if(/Котельная|Механический|Погрузочный|Логистический/.test(b.name))return 84;if(/Склад|Ангар/.test(b.name))return 57;}if(b.style===0)return b.z>=24?104:76;if(b.style===3)return Math.max(28,b.z*1.9);return Math.max(29,Math.min(72,b.z*2));}
const districts=[
 {wall:'#b7a38c',roof:'#747a78',ground:'#77796a',paving:'#aaa89b',glass:'#3b525e'},
 {wall:'#a58b72',roof:'#626d70',ground:'#79766d',paving:'#919088',glass:'#35494f'},
 {wall:'#8e8077',roof:'#646e72',ground:'#706f68',paving:'#93928b',glass:'#32474e'},
 {wall:'#c0c4b7',roof:'#768a89',ground:'#7a8474',paving:'#b3b7aa',glass:'#375962'},
 {wall:'#b6a28a',roof:'#867d71',ground:'#8a8070',paving:'#a9a293',glass:'#3d555c'},
 {wall:'#8b9a9b',roof:'#617b84',ground:'#717b7a',paving:'#909c98',glass:'#365864'},
 {wall:'#9a8777',roof:'#776e65',ground:'#797267',paving:'#a19a8c',glass:'#425359'},
 {wall:'#a4afb0',roof:'#788184',ground:'#778575',paving:'#adb0a6',glass:'#3e555e'},
 {wall:'#a1a78b',roof:'#747d69',ground:'#777f6d',paving:'#a7ab94',glass:'#3c5258'},
 {wall:'#939b91',roof:'#68766e',ground:'#767d73',paving:'#9da79c',glass:'#3d5358'}
];
const districtStyle=n=>districts[Math.max(0,Math.min(9,(n||1)-1))];
// Distinct building typologies; facade and roof geometry stay on the authored footprint.
function buildingProfile(b){
 const name=String(b.name||''),seed=hash(b.id*167+31);
 if(b.zone===2)return /Автосервис|Шиномонтаж/.test(name)?'workshop':'garage';
 if(b.zone===3||b.zone===6||b.zone===7)return /Администра|Контора|контора|проходная/i.test(name)?'office':b.w>150&&b.h>65?'shed':'warehouse';
 if(b.zone===4)return 'hospital';
 if(b.zone===5||/магазин|Пекарня|павильон|Столовая/i.test(name))return 'retail';
 if(b.zone>=9)return 'secure';
 if(b.style===0&&b.w>100)return seed%2?'apartment':'terrace';
 return 'house';
}
function building(m,b){
 const {x,y,w,h}=b,z=structureHeight(b),profile=buildingProfile(b),industrial=['shed','garage','workshop','warehouse'].includes(profile),style=districtStyle(b.zone),seed=hash(b.id*197+17),wall=profile==='apartment'?['#b8ad9a','#a99d8f','#a9b0a6','#b1a08c'][seed%4]:profile==='terrace'?['#aab3ac','#c4b3a0','#a8a69a'][seed%3]:profile==='hospital'?'#bdc5bf':profile==='retail'?['#c1b6a1','#afa398','#a1b0a9'][seed%3]:style.wall,roof=style.roof;
 material(m,industrial||['hospital','terrace','secure','office'].includes(profile)?3:2,()=>box(m,x,y,w,h,0,z,wall,roof));
 const base=2.6;box(m,x-.6,y-.6,w+1.2,h+1.2,0,base,'#626660');
 const glass=style.glass,rim='#b3b6ae';
 const rows=industrial?1:Math.max(1,Math.floor(z/26)),damage=hash(b.id*131+57)%5;
 for(const side of [0,1,2,3]){
  const len=side%2?h:w,N=Math.max(1,Math.floor(len/(industrial?38:26))),step=len/N;
  for(let j=0;j<rows;j++)for(let i=0;i<N;i++){
   const u=(i+.5)*step,ww=Math.min(step*(profile==='hospital'||profile==='retail'?.78:.59),industrial?23:18),zz=rows>1?j*z/rows+7:z*.23,hh=rows>1?z/rows*.48:z*.48;
   if(side===0&&b.enterable&&Math.abs(x+u-b.door.x)<ww*.5+8&&j===0)continue;
   let layer=.16;
   const p=(t,H)=>side===0?[x+t,y+h+layer,H]:side===1?[x+w+layer,y+t,H]:side===2?[x+t,y-layer,H]:[x-layer,y+t,H];
   const panel=(u0,u1,z0,z1,c)=>{const pts=[p(u0,z0),p(u1,z0),p(u1,z1),p(u0,z1)];quad(m,...(side===0||side===3?pts.reverse():pts),c);layer+=.18;};
   panel(u-ww*.5-1,u+ww*.5+1,zz-1,zz+hh+1,rim);
   const k=hash(b.id*19+i*13+j*31+side*179),broken=k%11<2&&damage>1;
   material(m,broken?0:4,()=>panel(u-ww*.5,u+ww*.5,zz,zz+hh,broken?'#242b2a':k%9===0?'#8a8264':glass));
   if(broken){const left=u-ww*.5,right=u+ww*.5;
    panel(left,left+ww*.16,zz,zz+hh*.63,'#536568');panel(right-ww*.20,right,zz+hh*.34,zz+hh,'#56666a');
    if(k%2===0){panel(left,right,zz+hh*.12,zz+hh*.27,'#756653');panel(left,right,zz+hh*.65,zz+hh*.80,'#8a7660');}
   }
   panel(u-.6,u+.6,zz,zz+hh,'#777d76');
   if(industrial)panel(u-ww*.5,u+ww*.5,zz+hh*.45,zz+hh*.45+.7,'#737b77');
  }
 }
 if(b.enterable){const dx=b.door.x;quad(m,[dx-7,y+h+.25,0],[dx+7,y+h+.25,0],[dx+7,y+h+.25,23],[dx-7,y+h+.25,23],'#283334');box(m,dx-9,y+h+.5,2,2,0,25,'#676c62');box(m,dx+7,y+h+.5,2,2,0,25,'#676c62');box(m,dx-9,y+h+.5,18,4,23,2,'#858678');}
 if(profile==='house'&&w>24&&h>22){
  const ridge=z+Math.min(17,h*.24);
  material(m,3,()=>{quad(m,[x,y,z],[x+w,y,z],[x+w,y+h*.5,ridge],[x,y+h*.5,ridge],'#716b60');quad(m,[x,y+h*.5,ridge],[x+w,y+h*.5,ridge],[x+w,y+h,z],[x,y+h,z],'#807367');tri(m,[x,y,z],[x,y+h,z],[x,y+h*.5,ridge],wall);tri(m,[x+w,y+h,z],[x+w,y,z],[x+w,y+h*.5,ridge],wall);});
  for(let t=6;t<w-4;t+=8){beam(m,[x+t,y,z+.25],[x+t,y+h*.5,ridge+.25],.45,'#8e8071');beam(m,[x+t,y+h*.5,ridge+.25],[x+t,y+h,z+.25],.45,'#8e8071');}
  box(m,x+w*.23,y+h*.36,5,5,ridge-3,8,'#8f8473');
 }else if(industrial){
  const ridge=z+Math.min(16,h*.11);quad(m,[x,y,z],[x+w,y,z],[x+w,y+h*.5,ridge],[x,y+h*.5,ridge],roof);quad(m,[x,y+h*.5,ridge],[x+w,y+h*.5,ridge],[x+w,y+h,z],[x,y+h,z],'#65777b');
  tri(m,[x,y,z],[x,y+h,z],[x,y+h*.5,ridge],wall);tri(m,[x+w,y+h,z],[x+w,y,z],[x+w,y+h*.5,ridge],wall);
  for(let u=16;u<w-12;u+=29){beam(m,[x+u,y,z+.25],[x+u,y+h*.5,ridge+.25],.65,'#a0a69a');beam(m,[x+u,y+h*.5,ridge+.25],[x+u,y+h,z+.25],.65,'#a0a69a');}
  if(profile==='shed'){
   // Long factory halls use repeated roof monitors instead of a single featureless slab.
   for(let u=12;u<w-25;u+=38){const yy=y+h*.42,ww=Math.min(24,w-u-4);box(m,x+u,yy,ww,h*.16,ridge-1,5,'#788681','#b2b5a4');for(let t=3;t<ww-1;t+=5)box(m,x+u+t,yy+h*.16-.1,3,.6,ridge,3.3,'#475c61');}
  }
  if(b.zone===3&&/Котельная|Литейный/.test(b.name)){for(const f of [.22,.70]){cylinder(m,x+w*f,y+h*.23,6,z+7,39,'#77736a',12,5);cylinder(m,x+w*f,y+h*.23,6.4,z+44,2,'#484e4b');}}
 }else{
  for(const [xx,yy,ww,hh] of [[x,y,w,2],[x,y+h-2,w,2],[x,y,2,h],[x+w-2,y,2,h]])box(m,xx,yy,ww,hh,z,3,'#97978a');
  for(const f of [.25,.68]){const xx=x+w*f,yy=y+h*.27;box(m,xx,yy,12,9,z,5,'#838c85','#a0a295');for(let j=1;j<8;j+=2)box(m,xx+2,yy+j,8,.6,z+5,.4,'#485652');}
  if(w>55&&h>35){const a=x+w*.15,b0=y+h*.59;box(m,a,b0,Math.min(20,w*.25),Math.min(16,h*.30),z,9,'#82847a','#a19e90');box(m,a-1,b0-1,Math.min(22,w*.25+2),Math.min(18,h*.30+2),z+9,1.5,'#666f6a');}
  for(let i=0;i<Math.min(7,Math.floor(w/30));i++){const k=hash(b.id*31+i*71),xx=x+6+k%Math.max(1,Math.floor(w-19)),yy=y+6+(k>>>9)%Math.max(1,Math.floor(h-17));floor(m,xx,yy,Math.min(10+k%7,x+w-3-xx),Math.min(7+k%5,y+h-3-yy),z+.025,k%2?'#696a62':'#5f6765');}
  if(b.zone===1||b.zone===8){for(const f of [.35,.65]){const xx=x+w*f,yy=y+h*.76;box(m,xx,yy,5,5,z,7,'#82867e');box(m,xx-.8,yy-.8,6.6,6.6,z+7,1,'#575f5d');}}
 }
 if(['terrace','apartment','hospital','retail','secure','office'].includes(profile)){
  // Stepped, inhabitable-looking upper volumes contained entirely above the
  // base footprint; they do not create inaccessible ground-level extensions.
  const inset=Math.min(9,w*.10,h*.10),tall=profile==='apartment'||profile==='terrace',extra=tall?Math.min(16,z*.21):profile==='hospital'?12:7;
  const ww=tall?w*.56:w*.68,hh=tall?h*.66:h*.52,xx=seed%2?x+inset:x+w-ww-inset,yy=y+(h-hh)*.5;
  if(ww>20&&hh>15){
   material(m,3,()=>box(m,xx,yy,ww,hh,z,extra,wall,roof));
   for(let t=6;t<ww-5;t+=15){box(m,xx+t,yy+hh,.8+Math.min(8,ww*.13),.6,z+extra*.24,extra*.48,'#465d62');box(m,xx+t,yy-.6,.8+Math.min(8,ww*.13),.6,z+extra*.24,extra*.48,'#465d62');}
   box(m,xx,yy+hh-1,ww,1,z+extra,1.4,'#a3a79e');box(m,xx,yy,ww,1,z+extra,1.4,'#a3a79e');
  }
  if(profile==='hospital'||profile==='office'){const p=x+w*.18;for(let t=4;t<h-4;t+=14)box(m,x+w-.5,y+t,1,8,8,Math.max(6,z-15),'#a8b6ae');}
 }
 if(b.style===0&&b.id%3===0){const ax=x+w*.62,ay=y+h*.3;beam(m,[ax,ay,z],[ax,ay,z+20],1.2,'#535e5d');beam(m,[ax-7,ay,z+17],[ax+7,ay,z+17],.8,'#909c94');}
}
// Architectural profiles: entrance bays, structural columns and floor bands, rather than enlarged windows.
function architectureDetail(m,b){
 const {x,y,w,h}=b,H=structureHeight(b),profile=buildingProfile(b),seed=hash(b.id*233+53),wall=districtStyle(b.zone).wall;
 // Detail stays within the existing building silhouette or above walkable headroom.
 if(['apartment','terrace'].includes(profile)){
  const rows=Math.max(2,Math.floor(H/25)),step=w/Math.max(2,Math.floor(w/31));
  for(let j=1;j<rows;j++)for(let i=0;i<Math.floor(w/step);i++){
   const u=x+(i+.5)*step,zz=j*H/rows+4,k=hash(seed+i*43+j*97);
   if(k%3===0){box(m,u-4,y+h+.7,8,2.5,zz,5,'#727c75');box(m,u-3.5,y+h+3.25,7,.28,zz+1,3,'#53615f');for(let t=0;t<4;t++)box(m,u-3+t*2,y+h+3.6,.45,.35,zz+1,3,'#a1aaa0');}
   else if(k%3===1){box(m,u-6,y+h+.5,12,1.4,zz+6,.7,'#a6a392');}
  }
  for(const f of [.16,.83]){const u=x+w*f;beam(m,[u,y+h+.9,5],[u,y+h+.9,H-3],.9,'#777e73');}
 }
 if(profile==='house'&&w>32&&h>24){
  const u=x+w*.18,zz=H*.42;box(m,u-1,y+h+.6,w*.12,.8,zz,7,'#68716b');
  const roofZ=H+Math.min(17,h*.24);beam(m,[x+w*.79,y+h*.5,roofZ],[x+w*.79,y+h*.5,roofZ+9],.65,'#666d68');beam(m,[x+w*.79-3,y+h*.5,roofZ+7],[x+w*.79+3,y+h*.5,roofZ+7],.5,'#7c837a');
 }
 if(['warehouse','shed','workshop','garage'].includes(profile)){
  for(let u=12;u<w-12;u+=Math.max(24,w/5)){
   const z=H*.60;box(m,x+u,y+h+.4,3,.7,z,Math.min(8,H*.2),'#797d73');
   if(seed%3===0)box(m,x+u-3,y+h+1.2,9,1.6,z+2,2.4,'#667671');
  }
  if(w>90&&h>45&&seed%2){const px=x+w*.72,py=y+h*.45;const z=H+Math.min(16,h*.11)+1;cylinder(m,px,py,4,z,7,'#77847d',12,3.1);cylinder(m,px,py,4.3,z+7,.9,'#a1a599',12);}
 }
 if(profile==='hospital'||profile==='office'||profile==='secure'||profile==='retail'){
  const n=Math.max(1,Math.min(4,Math.floor(w/35)));
  for(let i=0;i<n;i++){const u=x+(i+.5)*w/n,zz=Math.min(H-7,Math.max(17,H*.30));
   if(Math.abs(u-b.door.x)<12)continue;box(m,u-4,y+h+.35,8,.7,zz,4,'#939d91');for(let j=0;j<4;j++)box(m,u-3+j*1.7,y+h+1.15,.35,.3,zz+.5,3,'#4b5d59');}
  if(profile==='retail'){const zz=Math.min(H-3,24);for(let i=0;i<5;i++){const u=x+3+i*(w-6)/5,ww=(w-6)/5;box(m,u,y+h+.8,ww,.9,zz,1.1,i%2?'#9e9783':'#7f7567');}}
  if(profile==='secure'){for(const f of [.21,.77]){const u=x+w*f;box(m,u-1,y+h+.65,2,.7,H*.45,4,'#424c47');box(m,u-2,y+h+1.3,4,1,H*.45+2,1.4,'#7d8071');}}
 }
 // Non-structural weathered repairs, varied by facade and seed.
 for(let i=0;i<Math.min(5,Math.floor(w/20));i++){const k=hash(seed+i*313),u=x+5+(k%Math.max(1,Math.floor(w-13))),z=4+(k>>>7)%Math.max(1,Math.floor(Math.min(12,H-5)));quad(m,[u,y+h+.08,z],[u+4,y+h+.08,z+.3],[u+4.5,y+h+.08,z+3],[u+.5,y+h+.08,z+4],k%2?'#8c897a':'#a09b88');}
}
function facadeDetails(m,b){
 const {x,y,w,h}=b,H=structureHeight(b),industrial=[2,3,6,7].includes(b.zone),name=String(b.name||'');
 const band=(z,c)=>{box(m,x,y+h,w,1.2,z,2.1,c);box(m,x+w,y,1.2,h,z,2.1,c);};
 if(b.zone===4||/Амбулатория|Аптека|Больниц/.test(name)){
  band(H*.18,'#718e88');band(H-3,'#c3c9be');
  const u=x+w*.5,zz=H*.68;box(m,u-6,y+h+1,12,.6,zz,4,'#b55750');box(m,u-2,y+h+1,4,.6,zz-4,12,'#b55750');
  for(let f=.18;f<.9;f+=.27){const xx=x+w*f;box(m,xx-3,y+h-1,6,2,0,H,'#b5bdb4');}
 }else if(b.zone===5||/магазин|павильон|Пекарня|Столовая/i.test(name)){
  const z=Math.min(23,H*.67);box(m,x+2,y+h,w-4,1.1,z,5,'#8d6251');
  for(let f=10;f<w-8;f+=23){box(m,x+f,y+h+.6,13,.8,5,12,'#38545d');box(m,x+f+6,y+h+1.5,1,.5,5,12,'#a8a39b');}
 }else if(b.zone===9||b.zone===10){band(6,'#697467');band(H-3,'#858f7f');
  for(let u=8;u<w-7;u+=27){box(m,x+u,y+h,2,1.5,0,H,'#747d70');if(hash(b.id+u)%3===0)box(m,x+u+4,y+h+1.4,11,1,10,7,'#5b6460');}
 }
 if(industrial){
  const step=w/Math.max(2,Math.ceil(w/48));
  for(let u=0;u<=w+.1;u+=step)box(m,x+u-1.6,y+h-.1,3.2,2,0,H,'#85877d');
  if(b.zone===2||/склад|цех|ангар|терминал|автосервис/i.test(b.name)){
   const d=b.door.x,gw=Math.min(32,w*.26),gh=Math.min(H*.73,29);
   const front=y+h+2.1;
   quad(m,[d-gw/2,front,0],[d+gw/2,front,0],[d+gw/2,front,gh],[d-gw/2,front,gh],'#485454');
   for(let zz=2;zz<gh;zz+=3)quad(m,[d-gw/2,front+.08,zz],[d+gw/2,front+.08,zz],[d+gw/2,front+.08,zz+.6],[d-gw/2,front+.08,zz+.6],'#69706b');
   box(m,d-gw/2-1.4,front,1.5,1.2,0,gh+1,'#909187');box(m,d+gw/2,front,1.5,1.2,0,gh+1,'#909187');
   if(b.enterable){quad(m,[d-6,front+.2,0],[d+6,front+.2,0],[d+6,front+.2,23],[d-6,front+.2,23],'#273434');}
  }
 }else if(b.style===0){
  const rows=Math.max(2,Math.floor(H/28));
  for(let i=1;i<rows;i++){const z=i*H/rows;box(m,x-.2,y+h,w+.4,.8,z,1.3,'#9a9485');box(m,x+w,y,.8,h,z,1.3,'#9a9485');}
  for(let i=0;i<Math.floor(w/57);i++){const u=x+27+i*57;if(Math.abs(u-b.door.x)<22)continue;for(let j=1;j<rows;j++){const z=j*H/rows+5;box(m,u-10,y+h,20,6,z,1.8,'#8b8578');box(m,u-10,y+h+5,20,1,z+1.8,5,'#737b75');}}
 }else if(b.enterable){box(m,b.door.x-12,y+h,24,7,24,2.5,'#858b7c');}
}
// Shared native vehicles: profiled bodywork and radial wheels, not block wheels.
function vehicle(m,x,y,w,h,col,kind='',damage=0){
 const vertical=h>w*1.3,L=vertical?h:w,W=vertical?w:h,q=mesh(),van=kind==='ambulance',truck=kind==='military',body=Math.min(8,W*.34),top=body+Math.min(van?12:truck?9:6.8,W*(van?.65:truck?.45:.32));
 const dent=(u,v,z)=>{if(!damage)return [u*L,v*W,z];const amount=Math.min(3,damage),front=Math.max(0,(u-.69)/.31),side=Math.max(0,(v-.6)/.4),fall=front*amount*1.25+side*front*amount*.85;return [u*L-front*amount*1.4,v*W-side*front*amount*.7,Math.max(.7,z-fall)];};
 const P=dent,sections=van||truck?[[.015,.32,.89],[.075,.46,1],[.26,.49,1],[.76,.49,1],[.91,.46,.94],[.985,.33,.68]]:[[.015,.32,.66],[.08,.45,.85],[.22,.49,1],[.73,.49,1],[.91,.45,.82],[.985,.30,.64]];
 const rings=sections.map(([u,t,k])=>[[.5-t*.82,2],[.5-t,body*.46],[.5-t*.91,body*k],[.5-t*.66,body*k+.4],[.5+t*.66,body*k+.4],[.5+t*.91,body*k],[.5+t,body*.46],[.5+t*.82,2]].map(([v,z])=>P(u,v,z)));
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<8;j++){const n=(j+1)%8;material(q,j===7?0:5,()=>quad(q,rings[i][j],rings[i+1][j],rings[i+1][n],rings[i][n],j===7?'#333c3b':col));}
 for(let j=1;j<7;j++){tri(q,rings[0][0],rings[0][j],rings[0][j+1],col);tri(q,rings.at(-1)[0],rings.at(-1)[j+1],rings.at(-1)[j],col);}
 const cabin=van?[[.20,.13],[.85,.13],[.85,.87],[.20,.87],[.29,.17],[.82,.17],[.82,.83],[.29,.83]]:truck?[[.45,.12],[.84,.12],[.84,.88],[.45,.88],[.54,.19],[.77,.19],[.77,.81],[.54,.81]]:[[.24,.13],[.75,.13],[.75,.87],[.24,.87],[.36,.23],[.64,.23],[.64,.77],[.36,.77]];
 const c=cabin.map(([u,v],i)=>P(u,v,i<4?body:top));
 material(q,van?5:4,()=>quad(q,c[0],c[1],c[5],c[4],van?col:'#324950'));material(q,damage>=2?0:4,()=>quad(q,c[1],c[2],c[6],c[5],damage>=2?'#293332':'#415b61'));material(q,van?5:4,()=>quad(q,c[2],c[3],c[7],c[6],van?col:'#40575b'));material(q,4,()=>quad(q,c[3],c[0],c[4],c[7],'#61777b'));quad(q,c[4],c[5],c[6],c[7],col);
 for(const [i,j] of [[0,4],[1,5],[2,6],[3,7],[4,5],[5,6],[6,7],[7,4]])beam(q,c[i],c[j],.55,col);
 for(const v of [.08,.92]){beam(q,P(.34,v,body*.48),P(.72,v,body*.48),.28,'#56605e');beam(q,P(.53,v,body*.46),P(.53,v,body*.92),.32,'#414948');box(q,L*.57,W*v-.35,L*.055,.7,body*.78,.4,'#6c7675');}
 for(const u of [.035,.94]){box(q,u*L,W*.24,L*.025,W*.52,2.4,1.25,'#4a5351');for(const v of [.17,.72])box(q,u*L,v*W,L*.025,W*.11,body*.62,1.2,u<.1?'#994b42':'#d5cdb7');}
 const radius=Math.min(W*.22,L*.095,4.6),cz=radius,thick=Math.min(W*.16,2.8),N=14;
 for(const u of [.20,.80])for(const side of [-1,1]){
  const cx=u*L,outer=side<0?.15:W-.15,inner=outer-side*thick,mid=(outer+inner)*.5;
  const ring=(yy,rr)=>Array.from({length:N},(_,i)=>{const a=2*Math.PI*i/N;return [cx+rr*Math.cos(a),yy,cz+rr*Math.sin(a)];});
  const a=ring(inner,radius*.83),b=ring(mid,radius),d=ring(outer,radius*.85),hub=ring(outer,radius*.47);
  for(let j=0;j<N;j++){const n=(j+1)%N;quad(q,a[j],a[n],b[n],b[j],'#242a2b');quad(q,b[j],b[n],d[n],d[j],'#242a2b');quad(q,d[j],d[n],hub[n],hub[j],'#303736');tri(q,[cx,outer,cz],hub[j],hub[n],'#6c7675');}
 }
 if(van){for(const v of [.105,.895])box(q,L*.29,W*v-.12,L*.45,.24,body+2,1.5,'#a65c54');for(const v of [.32,.61])box(q,L*.62,W*v,L*.07,W*.08,top,.85,'#73949b');}
 if(truck){box(q,L*.09,W*.13,L*.32,W*.74,body,Math.min(6,W*.24),'#656c54');for(let j=0;j<4;j++)box(q,L*(.1+j*.075),W*.16,L*.035,W*.68,body+Math.min(6,W*.24),.4,'#7d826a');}
 if(damage){for(let j=0;j<damage*4;j++){const k=hash(j*31+Math.round(x+y)),u=.66+k%26/100,v=.22+((k>>>8)%55)/100,zz=body+.6;const p=P(u,v,zz),r=P(Math.min(.98,u+.045),v+.045,zz+.15);beam(q,p,r,.3,'#84786a');}if(damage>=2){for(let j=0;j<5;j++){const u=.72+j*.045,v=.19+j%2*.4;const p=P(u,v,body+.2);disc(q,p[0],p[1],1+j%2,p[2],'#333c37',6);}}if(damage===3){const a=P(.75,.12,body),b=P(.89,.1,body-1);beam(q,a,b,1.2,'#6d6253');}}
 for(let i=0;i<q.v.length;i+=10){const a=q.v[i],b=q.v[i+1],nx=q.v[i+3],ny=q.v[i+4];m.v.push(vertical?x+w-b:x+a,vertical?y+a:y+b,q.v[i+2],vertical?-ny:nx,vertical?nx:ny,q.v[i+5],...q.v.slice(i+6,i+10));}m.minX=Math.min(m.minX,x-1);m.maxX=Math.max(m.maxX,x+w+1);m.minY=Math.min(m.minY,y-1);m.maxY=Math.max(m.maxY,y+h+1);
}
const isFieldVehicle=a=>!a[5]||['ambulance','military'].includes(String(a[5]).replace('prop:',''));
const breakableKinds=new Set(['palletStack','cargoPallet','bicycle','shoppingCart','toolCart','scrap','medicalCrate','bench','ropeCoil']);
const sceneryKey=a=>a.slice(0,4).map(v=>Math.round(v*100)/100).join(':')+':'+(a[5]||'');
function rubbleModel(m,e){const {x,y,w,h,seed}=e;for(let j=0;j<9;j++){const k=hash(seed+j*97),xx=x+(k%100)*w/100,yy=y+((k>>>8)%100)*h/100,L=Math.min(w*.25,2+k%6),D=Math.min(h*.3,1+(k>>>17)%3),z=.4+(k>>>21)%3,a=(k%628)/100,dx=Math.cos(a),dy=Math.sin(a);const p=[xx-dx*L/2,yy-dy*L/2,z],q=[xx+dx*L/2,yy+dy*L/2,z*.7];beam(m,p,q,D,['#827760','#626c63','#a29982'][k%3]);}}
function prop(m,a,damage=0){const [x,y,w,h,col,kind='']=a,k=kind.replace('prop:','');
 if(!kind||['ambulance','military'].includes(k)){vehicle(m,x,y,w,h,k==='ambulance'?'#b4b8a9':col,k,damage);return;}
 if(k==='utilityPole'||k.startsWith('sign')){const cx=x+w/2,cy=y+h/2,H=k==='utilityPole'?55:28;cylinder(m,cx,cy,1.6,0,H,'#82877f',8);if(k==='utilityPole')beam(m,[cx-7,cy,H-3],[cx+7,cy,H-3],1.4,'#656c64');else box(m,cx-5,cy-1,10,2,H-5,8,'#bcb6a1');return;}
 if(k==='fence'){
 const horiz=w>=h,L=Math.max(w,h),N=Math.max(1,Math.ceil(L/22)),P=(t,z)=>[horiz?x+t:x+w*.5,horiz?y+h*.5:y+t,z];
 for(let i=0;i<=N;i++){const p=P(L*i/N,0);cylinder(m,p[0],p[1],1.05,0,21,'#858f84',8);}
 beam(m,P(0,19),P(L,19),1.05,'#858d80');beam(m,P(0,3),P(L,3),.7,'#737e75');
 for(let t=0;t<L;t+=7){const u=Math.min(L,t+7);beam(m,P(t,3),P(u,19),.25,'#737e75');beam(m,P(t,19),P(u,3),.25,'#737e75');}return;
 }
 if(k==='crane'){box(m,x,y,w,h,0,6,'#747268');const cx=x+w*.5,cy=y+h*.5;beam(m,[cx,cy,6],[cx,cy,65],6,'#b3a16e');beam(m,[cx,cy,65],[cx+36,cy,65],5,'#b3a16e');beam(m,[cx+36,cy,65],[cx+36,cy,28],.7,'#343f40');return;}
 if(k==='tireStack'||k==='ropeCoil'){for(let j=0;j<3;j++)cylinder(m,x+w*.5,y+h*.5,Math.min(w,h)*.46,j*3,3,k==='ropeCoil'?'#a3997b':'#333a39',12);return;}
 if(k==='drumRack'){for(let i=0;i<3;i++)cylinder(m,x+w*(i+.5)/3,y+h*.5,Math.min(w/6,h*.4),0,11,['#7d6150','#687b76','#966157'][i],10);return;}
 if(k==='pipeRack'||k==='railParts'){for(const f of [.15,.85])box(m,x+w*f,y,3,h,0,4,'#7b6c59');for(let i=0;i<4;i++)beam(m,[x,y+h*(i+.5)/4,6],[x+w,y+h*(i+.5)/4,6],3,'#88918d');return;}
 if(k==='bench'){for(const f of [.15,.85])box(m,x+w*f,y,2,h,0,7,'#5f6a66');box(m,x,y,w,h,7,2,'#887762');box(m,x,y,w,2,9,6,'#887762');return;}
 if(k==='planter'){box(m,x,y,w,h,0,5,'#757361','#514c3d');for(let i=0;i<4;i++)cylinder(m,x+w*(i+.5)/4,y+h*.5,3,5,5,'#646d46',7,1);return;}
 if(k==='medicalTent'||k==='marketStall'){
  const H=k==='medicalTent'?16:18,peak=H+6,roof=k==='medicalTent'?'#b6bcb0':'#9b7964';
  for(const u of [0,w-1])for(const v of [0,h-1])box(m,x+u,y+v,1,1,0,H,'#818d84');
  if(k==='medicalTent')box(m,x+1,y+1,w-2,h-2,0,H-1,'#a5afa3');
  else{box(m,x+1,y+h*.55,w-2,h*.44,0,7,'#8a8070');for(let j=0;j<4;j++)box(m,x+3+j*w*.2,y+h*.64,w*.15,h*.20,7,2,['#807a58','#a58d68','#737d60'][j%3]);}
  quad(m,[x,y,H],[x+w,y,H],[x+w,y+h*.5,peak],[x,y+h*.5,peak],roof);quad(m,[x,y+h*.5,peak],[x+w,y+h*.5,peak],[x+w,y+h,H],[x,y+h,H],roof);return;
 }
 if(k==='dumpster'){box(m,x+.6,y+.6,w-1.2,h-1.2,1,10,'#4f6d60');box(m,x,y,w,h,11,1.8,'#394d46');for(let j=3;j<w-2;j+=5)box(m,x+j,y+h-.1,.8,.6,3,7,'#769083');return;}
 if(k==='palletStack'||k==='cargoPallet'){for(let j=0;j<3;j++){const z=j*3;for(let u=0;u<w;u+=4)box(m,x+u,y,Math.min(2.5,w-u),h,z,1.2,'#907656');}return;}
 if(k==='bicycle'||k==='shoppingCart'){const H=k==='bicycle'?6:8;for(const f of [.16,.82]){const xx=x+w*f,yy=y+h*.5;for(let j=0;j<12;j++){const a=j*Math.PI/6,b=(j+1)*Math.PI/6;beam(m,[xx+2.6*Math.cos(a),yy,3+2.6*Math.sin(a)],[xx+2.6*Math.cos(b),yy,3+2.6*Math.sin(b)],.65,'#303c3e');}}beam(m,[x+w*.15,y+h*.5,3],[x+w*.55,y+h*.5,H],.9,'#788e8c');beam(m,[x+w*.55,y+h*.5,H],[x+w*.82,y+h*.5,3],.9,'#788e8c');if(k==='shoppingCart')box(m,x+w*.2,y,w*.65,h,4,4,'#85918c');return;}
 if(k==='stretcher'){for(const f of [.15,.85])box(m,x+w*f,y+h*.2,1.6,h*.6,0,6,'#687c78');box(m,x,y,w,h,6,1.7,'#adb5ae');box(m,x+1,y+1,w-2,h-2,7.7,1,'#8a9d95');return;}
 if(k==='toolCart'){box(m,x,y,w,h,2,8,'#95634d');for(let j=4;j<10;j+=2)box(m,x+2,y+h,w-4,.6,j,.6,'#a0aaa1');return;}
 if(k==='scrap'){for(let j=0;j<5;j++){const k0=hash(Math.round(x*13+y*17+j*31));const u=x+k0%Math.max(1,Math.floor(w*.65)),v=y+(k0>>>8)%Math.max(1,Math.floor(h*.65));box(m,u,v,Math.min(5,x+w-u),Math.min(4,y+h-v),0,2+k0%5,['#736b5c','#767c75','#8c725d'][j%3]);}return;}
 if(k==='container'||k==='wagon'){box(m,x,y,w,h,0,k==='container'?19:22,'#7d6551','#8b7964');for(let i=5;i<w-3;i+=6)box(m,x+i,y+h,1,.8,1,16,'#9b8871');return;}
 if(k==='sandbagStack'||kind==='blockade'||k==='blockade'){
 const horiz=w>=h,L=Math.max(w,h),D=Math.min(w,h),N=Math.max(1,Math.ceil(L/8)),step=L/N,P=(u,v,z)=>[x+(horiz?u:v),y+(horiz?v:u),z];
 for(let row=0;row<2;row++)for(let i=0;i<N;i++){const center=(i+.5)*step,r=Math.min(D*.40,step*.31,2.1),half=Math.max(.15,step*.40-r*.45),z=r+row*r*1.45;capsule(m,P(center-half,D*.5,z),P(center+half,D*.5,z),r,r*.92,['#8a8069','#958a72','#78745f'][(i+row)%3],8);}return;
 }
 const H=k==='dumpster'?12:k==='stretcher'?7:9;box(m,x,y,w,h,0,H,k==='medicalCrate'?'#abb0a1':k==='dumpster'?'#5c6d62':k==='toolCart'?'#875a4b':'#8b816c','#a09984');
}
function ellipsoid(m,x,y,z,rx,ry,rz,col,k){const P=(a,b)=>[x+rx*Math.cos(a)*Math.sin(b),y+ry*Math.sin(a)*Math.sin(b),z+rz*Math.cos(b)];for(let i=0;i<10;i++)for(let j=0;j<6;j++){const a=i*Math.PI/5,b=(i+1)*Math.PI/5,c=j*Math.PI/6,d=(j+1)*Math.PI/6;const base=rgb(col),f=.96+(hash(k+i*47+j*13)%9)/100;quad(m,P(a,d),P(b,d),P(b,c),P(a,c),base.map(v=>v*f));}}
function tree(m,x,y,k){const leaf=(...args)=>material(m,7,()=>ellipsoid(m,...args));const z=28+k%19,species=k%9;if(species===0||species===1){cylinder(m,x,y,2.0,0,z+9,'#746858',10,.35);for(let i=0;i<6;i++){const H=z*.32+i*z*.14,r=(13-i*1.65)*(species===0?1:.78);material(m,7,()=>cylinder(m,x,y,r,H,12,['#475c49','#52654c','#627050'][i%3],11,r*.12));}return;}if(species===2){cylinder(m,x,y,2.1,0,z,'#a39c86',10,.55);for(let i=0;i<5;i++){const a=i*2.399+k%6,xx=x+Math.cos(a)*8,yy=y+Math.sin(a)*8;beam(m,[x,y,z*.5],[xx,yy,z*.9+i%3*3],.8,'#a49b85');leaf(xx,yy,z*.92+i%3*4,6,5,10,'#6c7951',k+i*23);}return;}cylinder(m,x,y,2.3,0,z,'#776858',11,.62);
 // irregular branch hierarchy rather than equal-size spherical crowns
 for(let i=0;i<5;i++){const a=i*2.399+k%628/100,r=6+hash(k+i*19)%9,xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r;capsule(m,[x,y,z*.48],[xx,yy,z*.82],.9,.42,'#665b4e',6);}
 const palettes=[['#65704c','#747a50','#586747','#858057'],['#566b58','#68795a','#4b604d','#77836a'],['#78724a','#8d8056','#646c47','#a18c62']];const palette=palettes[k%palettes.length];
 for(let i=0;i<8;i++){const a=i*2.399,r=5+hash(k+i)%10,xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r,hh=z-3+hash(k+i*31)%12;beam(m,[x,y,z*.47],[xx,yy,hh],1.05,'#655a4a');leaf(xx,yy,hh,7+hash(k+i*71)%6,7+hash(k+i*23)%5,6+hash(k+i*9)%5,palette[i%4],k+i*81);}
 leaf(x,y,z+9,10,9,9,palette[k%4],k+123);for(let i=0;i<5;i++){const a=i*2.4+k%6,xx=x+Math.cos(a)*(9+k%4),yy=y+Math.sin(a)*(9+k%5);leaf(xx,yy,z+2+hash(k+i)%12,5+hash(k+i*11)%4,4+hash(k+i*17)%4,4+hash(k+i*37)%5,palette[(k+i)%4],k+i*71);}
}
// Anatomical fallback for limb injuries and devices still loading skeletal assets.
// Rounded tapered limb volumes, independent joints and a low crawling silhouette.
function capsule(m,a,b,ra,rb,col,N=9){
 const d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d);if(len<.01)return;const n=d.map(x=>x/len),ref=Math.abs(n[2])>.9?[1,0,0]:[0,0,1],u=[n[1]*ref[2]-n[2]*ref[1],n[2]*ref[0]-n[0]*ref[2],n[0]*ref[1]-n[1]*ref[0]],ul=Math.hypot(...u);for(let i=0;i<3;i++)u[i]/=ul;const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
 const rings=[[-ra*.45,ra*.55],[0,ra],[len*.45,(ra+rb)*.53],[len,rb],[len+rb*.4,rb*.55]].map(([t,r])=>Array.from({length:N},(_,i)=>{const a0=i*Math.PI*2/N;return a.map((x,j)=>x+n[j]*t+r*(u[j]*Math.cos(a0)+v[j]*Math.sin(a0)));}));
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<N;i++)quad(m,rings[j][i],rings[j][(i+1)%N],rings[j+1][(i+1)%N],rings[j+1][i],col);
 for(let i=0;i<N;i++){tri(m,a,rings[0][(i+1)%N],rings[0][i],col);tri(m,b,rings[4][i],rings[4][(i+1)%N],col);}
}
function human(m,e,type){
 const x=e.x,y=e.y,a=e.angle||0,walk=e.walk||0,g=e.gait||e.motion||0,dx=Math.cos(a),dy=Math.sin(a),sx=-dy,sy=dx,seed=e.visualSeed||hash(x*31+y*17),infected=type==='infected',injury=e.injury||'normal',bad=e.injurySide||1,crawl=injury==='crawl'||injury==='oneLeg',size=e.boss?1.24:e.type==='brute'?1.13:1,cloth=infected?['#80766a','#706f63','#74645c','#747d79'][seed%4]:'#667b73',pants=infected?'#53574f':'#384744',skin=infected?'#a39482':'#b29c86',p=(u,v,z)=>[x+size*(u*dx+v*sx),y+size*(u*dy+v*sy),size*z];
 const joint=(u,v,z,rx,ry,rz,c)=>{const q=p(u,v,z);ellipsoid(m,q[0],q[1],q[2],rx*size,ry*size,rz*size,c,seed+Math.round(z*19));};
 const limb=(A,B,r1,r2,c)=>capsule(m,p(...A),p(...B),r1*size,r2*size,c);
 if(crawl){
  limb([-3,0,3],[5,0,5],2.6,3,cloth);joint(7,0,5.7,2.1,2,2.1,skin);
  for(const side of [-1,1]){const step=Math.sin(walk+side*1.57)*g*2;if(!(injury==='oneLeg'&&side===bad)){limb([-3,side*1.5,3],[-7,side*2,2],1.6,1.25,pants);limb([-7,side*2,2],[-11,side*2.5,1],1.25,.9,pants);}limb([4,side*2.5,5],[7+step,side*4,2],1.35,1,cloth);limb([7+step,side*4,2],[10+step,side*2.8,1],1,.65,skin);}
  return;
 }
 const lean=infected?1.8:0,attack=e.melee?Math.min(1,(e.melee.elapsed||0)/Math.max(.1,e.melee.windup||.35)):0;
 for(const side of [-1,1]){const step=Math.sin(walk+side*Math.PI*.5)*g*(injury==='limp'&&side===bad?1.3:3.2);limb([0,side*1.65,11],[step*.55,side*1.7,6],1.8,1.25,pants);limb([step*.55,side*1.7,6],[step,side*1.7,1.8],1.25,.88,pants);limb([step-.5,side*1.7,1.1],[step+1.8,side*1.7,1.1],1.0,.85,'#353c39');}
 limb([0,0,11],[lean,0,18],2.45,3.0,cloth);joint(lean,0,17,1.85,3.05,2.5,cloth);limb([lean,0,18],[lean+.6,0,21],1.1,1.2,skin);joint(lean+.6,0,22.1,1.95,1.85,2.35,skin);
 if(type==='player'||e.type==='armored'){joint(lean+.5,0,22.9,2.2,2.05,1.8,'#53625b');limb([-.9,0,12.5],[-.8,0,17.4],2.55,2.8,'#46534e');}
 for(const side of [-1,1]){if(injury==='oneArm'&&side===bad){limb([lean,side*2.7,17.8],[lean+.8,side*3.5,15.6],1.3,.8,cloth);continue;}const reach=infected?2+attack*4:4,el=[lean+reach*.55,side*3.6,15],hand=[lean+reach,side*(infected?2.8:1.5),15.8+attack*2];limb([lean,side*2.75,17.5],el,1.35,1.05,cloth);limb(el,hand,1.05,.72,skin);joint(...hand,.7,.7,.8,skin);}
 if(type==='player'&&!e.kit){limb([4,0,15.8],[10,0,15.8],.9,.55,'#2a3436');}
}
// Site plans share the authored roads and collision footprints. Only walkable ground art
// is added in free lots; solid scenery comes from the simulation's existing obstacle list.
// Ground-level evidence of evacuation and abandonment. Nothing here creates
// invisible obstacles; raised clutter is restricted to existing physical props.
function abandonment(s,chunk){
 const map=s.map,segments=map.roads.flatMap(r=>r.pts.slice(1).map((b,i)=>({a:r.pts[i],b,w:r.w,road:r})));
 const obstacles=(x,y,r)=>s.houses.some(b=>x>b.x-r&&x<b.x+b.w+r&&y>b.y-r&&y<b.y+b.h+r)||s.props.some(b=>x>b[0]-r&&x<b[0]+b[2]+r&&y>b[1]-r&&y<b[1]+b[3]+r)||s.water&&x>s.water.x-r&&x<s.water.x+s.water.w+r&&y>s.water.y-r&&y<s.water.y+s.water.h+r;
 let details=0,scenes=0,roadWear=0;
 function fleck(m,x,y,z,k){const a=k%628/100,l=2+k%5,w=.8+(k>>>7)%3,dx=Math.cos(a),dy=Math.sin(a);quad(m,[x-dx*l-dy*w,y-dy*l+dx*w,z],[x+dx*l-dy*w,y+dy*l+dx*w,z],[x+dx*l+dy*w,y+dy*l-dx*w,z],[x-dx*l+dy*w,y-dy*l-dx*w,z],['#aaa292','#706d61','#4d514d','#8b7d66','#626861'][k%5]);}
 // Story locations concentrate debris around a plausible source, not uniform random speckles.
 for(const [x,y,kind] of map.stories||[]){
  if(obstacles(x,y,5))continue;scenes++;const m=chunk(x,y),k=hash(x*19+y*31);
  for(let i=0;i<20;i++){const n=hash(k+i*313),a=n%628/100,r=5+(n>>>9)%30,xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r;if(obstacles(xx,yy,3))continue;fleck(m,xx,yy,.01,n);details++;}
  if(kind==='checkpoint'||kind==='evacuation'||kind==='medical'){
   const n=hash(k+83),a=n%628/100,dx=Math.cos(a),dy=Math.sin(a);
   for(let i=0;i<3;i++){const xx=x+dx*i*4,yy=y+dy*i*4;disc(m,xx,yy,3+(n+i)%4,.014,'#624b43',8);}
  }
 }
 for(const seg of segments){const {a,b,w}=seg,dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<70)continue;
  const ux=dx/l,uy=dy/l;
  for(let t=35;t<l-28;t+=56){const k=hash(Math.round(a[0]+ux*t)*71+Math.round(a[1]+uy*t)*41),side=k%2?1:-1,o=(w*.19+(k%9))*side,x=a[0]+ux*t-uy*o,y=a[1]+uy*t+ux*o;
   if(obstacles(x,y,4))continue;const m=chunk(x,y);
   if(k%11===0&&w>48){const r0=3+k%3;disc(m,x,y,r0,-.08,'#555b58',12);disc(m,x,y,r0*.79,-.075,'#424b48',12);for(let j=0;j<3;j++)strip(m,[x-r0*.62,y-r0*.35+j*r0*.35],[x+r0*.62,y-r0*.35+j*r0*.35],.38,-.07,'#727970');roadWear++;}
   if(k%3===0){const len=9+k%18;strip(m,[x-ux*len,y-uy*len],[x+ux*len,y+uy*len],1.3,-.095,'#303a3b');strip(m,[x+uy*3,y-ux*3],[x+ux*len*.6+uy*3,y+uy*len*.6-ux*3],.8,-.094,'#626660');roadWear++;}
   if(k%7===0){const p=[x,y];for(let j=0;j<5;j++){const n=hash(k+j*97),xx=p[0]+ux*(3+n%8)+uy*((n>>>9)%9-4),yy=p[1]+uy*(3+n%8)-ux*((n>>>9)%9-4);strip(m,p,[xx,yy],.65,-.09,'#242d30');p[0]=xx;p[1]=yy;}roadWear++;}
   if(k%4===0){const xx=a[0]+ux*t-uy*(w/2+9)*side,yy=a[1]+uy*t+ux*(w/2+9)*side;if(!obstacles(xx,yy,3)){for(let j=0;j<4;j++){const n=hash(k+j*131);fleck(m,xx+ux*j*4,yy+uy*j*4,-.075,n);details++;}}}
  }
 }
 return {details,scenes,roadWear};
}
function sitePlans(s,chunk){
 const map=s.map,roads=map.roads,edge=(x,y)=>Math.min(...(map.roadIndex?.get(Math.floor(x/1100))||roads).flatMap(r=>r.pts.slice(1).map((p,i)=>segmentDistance(x,y,r.pts[i],p)-r.w/2)));
 const free=(x,y,r)=>edge(x,y)>r+18&&!s.houses.some(b=>x>b.x-r&&x<b.x+b.w+r&&y>b.y-r&&y<b.y+b.h+r)&&!s.props.some(b=>x>b[0]-r&&x<b[0]+b[2]+r&&y>b[1]-r&&y<b[1]+b[3]+r)&&(!s.water||x+r<s.water.x||x-r>s.water.x+s.water.w||y+r<s.water.y||y-r>s.water.y+s.water.h);
 const zones=map.zones.map(z=>({zone:z.level,plots:0,approaches:0,stalls:0}));
 for(const z of map.zones){const count=zones[z.level-1],industrial=[2,3,6,7].includes(z.level),green=[1,4,8,9].includes(z.level);
  for(const b of s.houses.filter(b=>b.zone===z.level)){
   const x=b.door.x,y=b.y+b.h;
   if(b.enterable){let d=4;while(d<90&&free(x,y+d,7))d+=4;
    // The initial approach is already guaranteed by the doorway and its collision corridor.
    let end=12;for(let t=12;t<100;t+=4){const yy=y+t;if(s.houses.some(q=>q!==b&&x>q.x-9&&x<q.x+q.w+9&&yy>q.y-3&&yy<q.y+q.h+3)||s.props.some(q=>x>q[0]-9&&x<q[0]+q[2]+9&&yy>q[1]-3&&yy<q[1]+q[3]+3)||edge(x,yy)<8)break;end=t;}
    floor(chunk(x,y),x-9,y,18,end,-.32,industrial?'#969084':'#a29a88');count.approaches++;
   }
   for(let x=b.x+10;x+22<b.x+b.w-8;x+=26){const y=b.y+b.h+28;if(Math.abs(x+11-b.door.x)<28||!free(x+11,y+17,21))continue;const m=chunk(x,y);floor(m,x,y,22,34,-.3,'#777871');for(const xx of [x,x+22])floor(m,xx,y,1,34,-.22,'#bcb29a');floor(m,x,y,22,1,-.22,'#bcb29a');count.stalls++;}
  }
  for(let x=z.left+42;x<z.right-42;x+=78)for(let y=z.top+90;y<z.bottom-48;y+=76){
   const k=hash(x*19+y*37+z.level*101),cx=x+k%25-12,cy=y+(k>>>8)%23-11,r=12+k%13;
   if(!free(cx,cy,r+3))continue;
   const m=chunk(cx,cy),col=green?['#656b4f','#747557','#77715a'][k%3]:industrial?'#66625a':'#79745f';
   const ring=Array.from({length:9},(_,i)=>{const a=i*2*Math.PI/9,rr=r*(.72+hash(k+i*71)%25/100);return [cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.75,-.56];});
   for(let i=0;i<ring.length;i++)tri(m,[cx,cy,-.56],ring[i],ring[(i+1)%ring.length],col);
   if(green)for(let j=0;j<5;j++){const n=hash(k+j*71),xx=cx+n%19-9,yy=cy+(n>>>8)%15-7;for(let q=0;q<3;q++)tri(m,[xx-1+q,yy,0],[xx+1+q,yy,0],[xx+q+.8,yy+.5,2+n%3],'#7d8055');}
   count.plots++;
  }
 }
 for(const a of s.dressing||[])for(const [x,y,k] of a.small){const m=chunk(x,y),n=(k>>>0)%4;if(n===0){floor(m,x,y,5,3,-.03,'#b2aa94');}else if(n===1){box(m,x,y,4,3,0,1.1,'#8b806c');}else if(n===2){cylinder(m,x,y,1.4,0,2.4,'#8c9084',6);}else{beam(m,[x-2,y,0],[x+3,y+3,1],.8,'#737a73');}}
 return zones;
}
function boundaryArt(s,chunk){
 const W=s.map.end+140,H=s.map.height,side=560;
 // Visible outside world: the boundary is not the edge of the rendered plane.
 for(let x=-side;x<W+side;x+=side){floor(chunk(x,-side),x,-side,side,side,-1.1,'#66685a');floor(chunk(x,H+side/2),x,H,side,side,-1.1,'#66685a');}
 for(let y=0;y<H;y+=side){floor(chunk(-side,y),-side,y,side,Math.min(side,H-y),-1.1,'#66685a');floor(chunk(W+side/2,y),W,y,side,Math.min(side,H-y),-1.1,'#66685a');}
 for(let x=-side;x<W+side;x+=side){strip(chunk(x,-112),[x,-112],[x+side,-112],58,-.2,'#40494b');strip(chunk(x,H+112),[x,H+112],[x+side,H+112],58,-.2,'#40494b');}
 for(let y=-side;y<H+side;y+=side){strip(chunk(-112,y),[-112,y],[-112,y+side],58,-.2,'#40494b');strip(chunk(W+112,y),[W+112,y],[W+112,y+side],58,-.2,'#40494b');}
 // Low-complexity city continues beyond the playable perimeter. No new collision or traversable routes.
 for(let x=36;x<W-60;x+=148){for(const sideY of [-1,1]){const k=hash(Math.round(x*71)+sideY*191),y=sideY<0?-300:H+205,xx=x+(k%31)-15,w=42+k%53,h=38+(k>>>8)%57,z=25+(k>>>15)%65,m=chunk(xx,y),color=['#92958a','#837f72','#879395','#aaa391'][k%4];if(s.water&&x>=s.water.x-100&&x<=s.water.x+s.water.w+100&&sideY<0)continue;material(m,3,()=>box(m,xx,y,w,h,0,z,color,'#6c756e'));for(let i=1;i<Math.floor(w/15);i++)for(let j=1;j<Math.floor(z/17);j++){const u=xx+i*15;box(m,u,y+h+.1,6,.3,j*16,6,'#435356');}if(k%3===0)box(m,xx+w*.58,y+h*.28,w*.20,h*.28,z,7,'#757e76');if(k%4===0)tree(m,xx+w+16,y+h*.55,k);}}
 for(const [a,b] of [[[19,55],[W,55]],[[19,H],[W,H]],[[19,55],[19,H]],[[W,55],[W,H]]]){
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L;
  for(let t=0;t<L;t+=32){const x=a[0]+dx*t,y=a[1]+dy*t,m=chunk(x,y);if(s.water&&x>=s.water.x&&x<=s.water.x+s.water.w&&y>=s.water.y&&y<=s.water.y+s.water.h)continue;const u=Math.min(32,L-t),xx=x+dx*u,yy=y+dy*u;cylinder(m,x,y,1.25,0,19,'#858b80',6);for(const z of [3,17])beam(m,[x,y,z],[xx,yy,z],.9,'#757e74');for(let j=4;j<u;j+=7)beam(m,[x+dx*j,y+dy*j,3],[x+dx*Math.min(u,j+5),y+dy*Math.min(u,j+5),17],.45,'#727c73');}
 }
}
function roomItem(m,o){
 const {x,y,w,h}=o,k=o.kind||'',H=o.height||9;
 if(k==='medicalCabinet'||k==='locker'||k==='fridge'){const z=k==='fridge'?22:20;box(m,x,y,w,h,0,z,k==='medicalCabinet'?'#b7bdb0':k==='fridge'?'#a5aaa1':'#68766d');for(const f of [.48,.97])box(m,x+w*f,y+h-.15,.45,.5,3,z-5,'#485751');for(const f of [.24,.74])box(m,x+w*f,y+h+.2,.5,.6,z*.53,2.5,'#b7b9ab');if(k==='medicalCabinet')for(const v of [7,13])material(m,4,()=>box(m,x+.5,y+h+.15,w-.9,.4,v,4,'#657d79'));return;}
 if(k==='counter'||k==='radioDesk'){box(m,x,y,w,h,0,8,'#7c7f73');box(m,x,y,w,h,8,1.8,'#b0a18a');if(k==='radioDesk'){box(m,x+w*.12,y+h*.12,w*.33,h*.45,10,3,'#424e4d');for(let i=0;i<4;i++)box(m,x+w*.17+i*w*.05,y+h*.56,.5,.4,11,.7,'#a6b9a3');beam(m,[x+w*.42,y+h*.24,13],[x+w*.42,y+h*.24,18],.35,'#727e76');}return;}
 if(k==='engine'||k==='tireMachine'){box(m,x+w*.1,y+h*.1,w*.8,h*.8,0,3,'#525d59');if(k==='engine'){box(m,x+w*.16,y+h*.22,w*.63,h*.53,3,8,'#6d7b76');for(let j=0;j<4;j++)cylinder(m,x+w*(.27+j*.13),y+h*.5,Math.min(w,h)*.08,11,2,'#9b9f93',8);beam(m,[x+w*.15,y+h*.2,8],[x+w*.86,y+h*.2,8],1.5,'#b9aa8d');}else{cylinder(m,x+w*.5,y+h*.5,Math.min(w,h)*.34,3,3,'#777e76',12);box(m,x+w*.7,y+h*.62,w*.16,h*.15,3,16,'#768178');beam(m,[x+w*.78,y+h*.7,19],[x+w*.43,y+h*.5,19],1.4,'#858d85');}return;}
 if(k==='pallet'){for(let j=0;j<3;j++)for(let u=0;u<w;u+=4)box(m,x+u,y,Math.min(2.4,w-u),h,j*2.2,1,'#8d7759');return;}
 if(k==='partition'||k==='wall'){box(m,x,y,w,h,0,18,'#8f9286');return;}
 if(k==='boiler'||k==='furnace'||k==='compressor'){box(m,x,y,w,h,0,4,'#555f5e');cylinder(m,x+w*.5,y+h*.5,Math.min(w,h)*.38,4,Math.min(25,Math.max(13,H)),'#7a8179',12);beam(m,[x+w*.5,y+h*.5,18],[x+w*.5,y+h*.5,31],3,'#636c69');return;}
 if(k==='shelf'||k==='cabinet'){for(const f of [0,.94])box(m,x+w*f,y,Math.max(1,w*.06),h,0,20,'#656d67');for(const z of [1,8,15,20])box(m,x,y,w,h,z,1.1,'#969081');for(let i=0;i<3;i++)box(m,x+w*(i+.1)/3,y+h*.15,w*.23,h*.55,8,5,'#8d816b');return;}
 if(k==='bed'){for(const u of [.12,.88])for(const v of [.15,.85])cylinder(m,x+w*u,y+h*v,.8,0,4,'#626c66',8);box(m,x+.4,y+.4,w-.8,h-.8,3,1.3,'#7b8076');box(m,x+1,y+1,w-2,h-2,4.3,2.8,'#b8b5a2');ellipsoid(m,x+w*.20,y+h*.5,7.3,w*.15,h*.35,1.6,'#d0cbb8',29);box(m,x+w*.38,y+1,w*.60,h-2,7.1,.7,'#767e72');for(let j=0;j<3;j++)beam(m,[x+w*.42,y+h*(.25+j*.22),7.9],[x+w*.91,y+h*(.26+j*.22),7.9],.22,'#858c7e');return;}
 if(k==='garageCar'){vehicle(m,x,y,w,h,'#687d83');return;}
 if(k==='sofa'){box(m,x+.5,y+.5,w-1,h-1,0,4,'#585d56');const count=Math.max(1,Math.min(3,Math.floor(w/7))),step=w/count;for(let i=0;i<count;i++){const cx=x+(i+.5)*step;ellipsoid(m,cx,y+h*.55,6,step*.46,h*.40,2.6,'#8b897a',i+13);ellipsoid(m,cx,y+h*.16,10,step*.47,h*.14,4.6,'#77796c',i+31);}for(const f of [.10,.90])ellipsoid(m,x+w*f,y+h*.55,8,w*.095,h*.40,3.2,'#77796c',7);return;}
 if(k==='tires'){for(let i=0;i<3;i++)cylinder(m,x+w/2,y+h/2,Math.min(w,h)*.38,i*3,3,'#393f3f',12);return;}
 if(k==='toolbox'||k==='crate'){const z=Math.min(9,H);box(m,x,y,w,h,0,z,k==='toolbox'?'#64736e':'#827762');if(k==='toolbox'){box(m,x+w*.25,y+h*.42,w*.5,h*.16,z,.7,'#3d4947');for(const f of [.23,.77])box(m,x+w*f,y+h,.8,.35,z*.55,z*.32,'#a0a69b');}else{for(let u=3;u<w-2;u+=6)box(m,x+u,y+h,.7,.5,0,z,'#a39a83');for(const v of [.13,.82])box(m,x+w*v,y,w*.08,h,z,.45,'#a39a83');}return;}
 if(['table','desk','workbench','lathe','press'].includes(k)){for(const u of [.05,.9])for(const v of [.05,.9])box(m,x+w*u,y+h*v,2,2,0,9,'#626b66');box(m,x,y,w,h,9,2,'#918675');if(['lathe','press'].includes(k)){box(m,x+w*.1,y+h*.1,w*.8,h*.75,11,5,'#6e7c78');cylinder(m,x+w*.65,y+h*.5,Math.min(w,h)*.19,16,7,'#9b9b8a',10);}return;}
 box(m,x,y,w,h,0,Math.min(21,Math.max(5,H)),'#787e73','#a29d87');
}
function ship(m,x,y,L,W,i,shore){
 const ring=[[0,.5],[.12,.06],[.77,.02],[.95,.12],[1,.5],[.95,.88],[.77,.98],[.12,.94]],P=([u,v],z,scale=1)=>[x+L*(.5+(u-.5)*scale),y+W*(.5+(v-.5)*scale),z];
 for(let j=0;j<ring.length;j++){const a=ring[j],b=ring[(j+1)%ring.length];quad(m,P(a,.2,.86),P(b,.2,.86),P(b,8),P(a,8),'#4d6265');tri(m,[x+L*.5,y+W*.5,8],P(a,8),P(b,8),'#939385');beam(m,P(a,8.7),P(b,8.7),.6,'#a4ada0');}
 for(let j=0;j<3;j++){const xx=x+L*(.18+j*.17),ww=L*.145;box(m,xx,y+3,ww,W-6,8,8,['#946b55','#617981','#a18c69'][(j+i)%3]);for(let u=3;u<ww-2;u+=4)box(m,xx+u,y+W-3,.6,.35,8.5,7,'#8b8b79');}
 const xx=x+L*.76;box(m,xx,y+3,L*.13,W-6,8,14,'#b1b1a2');box(m,xx-1,y+2,L*.14,W-4,22,1.3,'#d0cbb6');for(let j=0;j<3;j++)box(m,xx+2+j*L*.035,y+W-3,.025*L,.3,17,3.1,'#304e57');cylinder(m,x+L*.85,y+W*.5,1.4,23,7,'#87928c',8);beam(m,[x+L*.81,y+W*.5,28],[x+L*.89,y+W*.5,28],.6,'#939e94');
 for(const f of [.12,.89]){const a=[x+L*f,y+W*.92,8],b=[x+L*f+5,shore+4,3];beam(m,a,b,.6,'#948570');}
}
function fallenHuman(m,e){
 const a=e.settleAngle??e.angle??0,x=e.x,y=e.y,settle=e.fall==null?1:Math.min(1,e.fall/.38),pitch=(1-settle)*(1-settle)*1.25,seed=e.visualSeed||hash(x*31+y*17),p=(u,v,z)=>{const k=u*Math.cos(pitch)+z*Math.sin(pitch),H=z*Math.cos(pitch)-u*Math.sin(pitch);return [x+k*Math.cos(a)-v*Math.sin(a),y+k*Math.sin(a)+v*Math.cos(a),Math.max(.2,H+Math.sin(pitch)*10)];};
 const cloth=['#585e53','#676258','#586667','#716b60'][seed%4];capsule(m,p(-4,0,2.4),p(4,0,2.2),2.5,2.2,cloth,9);
 for(const t of [-1,1]){capsule(m,p(4,t*1.7,1.8),p(8,t*2.1,1.35),1.3,.95,'#444d49',8);capsule(m,p(8,t*2.1,1.35),p(11,t*2.6,1.1),.95,.7,'#444d49',8);capsule(m,p(-3,t*2,2),p(-5,t*3.4,1.5),1.1,.8,'#77776a',8);capsule(m,p(-5,t*3.4,1.5),p(-7,t*4,1),.8,.6,'#77776a',8);}
 const q=p(-7,0,0);ellipsoid(m,q[0],q[1],Math.max(1.9,q[2]+1.9),2.1,1.8,1.6,'#a39583',19);if(!e.recovering&&settle>.8)for(let i=0;i<3;i++){const a0=p(-1+i*3,2,0);disc(m,a0[0],a0[1],2+i,.015,'#654a41',9);}
}
// Native small world objects use the same depth buffer as characters and buildings.
// Accessories derive from the player's existing game-art data, never change item stats.
function helicopterModel(m,e,clock=0){
 const a=Math.max(0,Math.min(1,e.alt||0)),ease=a*a*(3-2*a),x=e.x+(e.out?155:-155)*ease,y=e.y+22*ease,z=12+110*ease;
 const c='#65766a',dark='#414d49',glass='#445d65',P=(u,v,h)=>[x+u,y+v,z+h];
 const rings=[[-43,4,4],[-35,9,9],[-19,14,13],[7,15,14],[26,11,11],[39,4,5]].map(([u,ry,rz])=>Array.from({length:10},(_,i)=>{const t=i*Math.PI/5;return P(u,Math.cos(t)*ry,Math.sin(t)*rz+9);}));
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<10;i++)quad(m,rings[j][i],rings[j][(i+1)%10],rings[j+1][(i+1)%10],rings[j+1][i],c);
 for(let i=0;i<10;i++){tri(m,P(-43,0,9),rings[0][i],rings[0][(i+1)%10],dark);tri(m,P(39,0,9),rings[5][(i+1)%10],rings[5][i],c);}
 for(const side of [-1,1]){
  material(m,4,()=>quad(m,P(13,side*13,9),P(28,side*10,9),P(25,side*9,18),P(12,side*11,20),glass));
  for(let i=0;i<3;i++)material(m,4,()=>quad(m,P(-23+i*11,side*14.4,9),P(-15+i*11,side*14.4,9),P(-15+i*11,side*13.2,16),P(-23+i*11,side*13.2,16),glass));
  for(const u of [-23,21])beam(m,P(u,side*10,0),P(u,side*18,-9),2.2,dark);
  beam(m,P(-33,side*18,-9),P(30,side*18,-9),2.6,dark);
 }
 beam(m,P(-34,0,14),P(-84,0,24),5,c);quad(m,P(-76,-1,23),P(-91,-1,23),P(-87,-1,42),P(-78,-1,39),c);quad(m,P(-76,1,23),P(-91,1,23),P(-87,1,42),P(-78,1,39),c);
 cylinder(m,x-6,y,4,z+22,6,dark,10);for(let i=0;i<4;i++){const t=clock*26+i*Math.PI/2,dx=Math.cos(t),dy=Math.sin(t);quad(m,P(-6+dx*5-dy*1.8,dy*5+dx*1.8,29),P(-6+dx*56-dy*2.5,dy*56+dx*2.5,29),P(-6+dx*57+dy*2,dy*57-dx*2,29),P(-6+dx*5+dy*1.8,dy*5-dx*1.8,29),'#9aa39a');}
 for(let i=0;i<3;i++){const t=clock*44+i*2.094;beam(m,P(-84,2,31),P(-84+Math.cos(t)*12,2,31+Math.sin(t)*12),1.6,dark);}
 ellipsoid(m,x+19,y-15,z+9,1.4,.8,1,'#c16e57',2);ellipsoid(m,x+19,y+15,z+9,1.4,.8,1,'#86b29a',3);
}
function companionModel(m,e,clock){
 const a=e.angle||0,dx=Math.cos(a),dy=Math.sin(a),x=e.x,y=e.y,c=e.color||'#788777',P=(u,v,z)=>[x+u*dx-v*dy,y+u*dy+v*dx,z];
 const limb=(A,B,r,t,col)=>capsule(m,P(...A),P(...B),r,t,col,7),joint=(u,v,z,rx,ry,rz,col)=>{const q=P(u,v,z);ellipsoid(m,...q,rx,ry,rz,col,13);};
 if(e.kind==='Мини-зомби'){const k={...e,kind:'infected',visualSeed:7,injury:'normal'},q=mesh();human(q,k,'infected');for(let i=0;i<q.v.length;i+=10){q.v[i]=x+(q.v[i]-x)*.47;q.v[i+1]=y+(q.v[i+1]-y)*.47;q.v[i+2]*=.47;}for(let j=0;j<q.v.length;j++)m.v.push(q.v[j]);m.minX=Math.min(m.minX,x-7);m.maxX=Math.max(m.maxX,x+7);m.minY=Math.min(m.minY,y-7);m.maxY=Math.max(m.maxY,y+7);return;}
 if(['Собака','Овчарка','Крыса-мародёр'].includes(e.kind)){
  const rat=e.kind==='Крыса-мародёр',k=rat?.49:1,q=mesh(),J=(u,v,z,rx,ry,rz,col)=>{const p=P(u*k,v*k,z*k);ellipsoid(q,...p,rx*k,ry*k,rz*k,col,31);},L=(A,B,r,t,col)=>capsule(q,P(...A.map(n=>n*k)),P(...B.map(n=>n*k)),r*k,t*k,col,7);
  L([-4,0,5],[4,0,5],2.3,2.2,c);J(5.6,0,7,2,1.6,2.2,c);J(7,0,6.4,1.55,1,1,'#9c896d');
  for(const v of [-1,1]){const t=(e.gait||0)*Math.sin((e.walk||0)+v*1.57);for(const u of [-3,3])L([u,v*1.4,4.8],[u+t*(u<0?-1:1),v*1.7,.7],.7,.46,'#6c6554');tri(q,P(4.6*k,v*1.1*k,7.5*k),P(5.5*k,v*.8*k,10*k),P(6.1*k,v*1.4*k,7.6*k),'#655e4e');}
  L([-4,0,5],[-8,Math.sin(clock*7),7],.6,.26,c);for(let i=0;i<q.v.length;i++)m.v.push(q.v[i]);m.minX=Math.min(m.minX,q.minX);m.maxX=Math.max(m.maxX,q.maxX);m.minY=Math.min(m.minY,q.minY);m.maxY=Math.max(m.maxY,q.maxY);return;
 }
 const z=24+Math.sin(clock*4)*1.5;
 if(e.kind==='Ворон-разведчик'){joint(0,0,z,2.5,1.5,1.1,'#4b5559');joint(2.2,0,z+.6,1.05,.85,.9,'#454f54');const beat=Math.sin(clock*7)*3;for(const side of [-1,1]){tri(m,P(1,side*.6,z),P(-2,side*7,z+beat),P(-4,side*3,z-.4),'#59676c');tri(m,P(-2,side*7,z+beat),P(-5,side*6,z+beat*.7),P(-4,side*3,z-.4),'#4e5a60');}return;}
 joint(0,0,z,3,2.8,1.1,c);joint(1,0,z-.8,1.1,1,.7,e.kind==='Мед-бот'?'#9dd3ae':'#b1d4d1');
 for(const u of [-4,4])for(const v of [-4,4]){beam(m,P(0,0,z),P(u,v,z),.7,'#66736e');const p=P(u,v,z+.45);cylinder(m,p[0],p[1],.75,p[2],.7,'#4c5c58',8);const ang=clock*28+(u+v),r=2.8;beam(m,[p[0]-Math.cos(ang)*r,p[1]-Math.sin(ang)*r,p[2]+.7],[p[0]+Math.cos(ang)*r,p[1]+Math.sin(ang)*r,p[2]+.7],.4,'#a7b5ae');}
}
function impactModel(m,e){
 const t=Math.max(0,e.age||0),k=e.seed||1,blast=e.kind==='blast',hit=e.kind==='hit',n=blast?16:hit?5:8;
 for(let i=0;i<n;i++){const z0=hash(k+i*317),angle=(z0%628)/100,v=blast?22+z0%38:8+z0%18,u=t*v,x=e.x+Math.cos(angle)*u,y=e.y+Math.sin(angle)*u,z=Math.max(.2,(blast?11:hit?14:8)+(blast?24:12)*t-48*t*t),sz=blast?1.3:hit?.55:.7,c=hit?'#78534a':blast?'#8d8370':'#c2b69b';tri(m,[x-sz,y,z],[x+sz,y,z+.25],[x,y+sz,z+sz],c);}
 if(blast&&t<.16){const r=5+t*58;for(let i=0;i<8;i++){const a=i*Math.PI/4;beam(m,[e.x,e.y,1],[e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,4],1.1,'#efd09a');}}
}
function actorKit(m,e){
 const kit=e.kit;if(!kit)return;const a=e.angle||0,dx=Math.cos(a),dy=Math.sin(a),g=kit.gear||{},colors=kit.colors||['#657871','#45524e','#7b887d'],r=e.recoil||0,rel=kit.reload||0,origin=(kit.kind==='Пистолет'?4.9:4.6)-r*.5-rel*.6;
 const q=mesh(),P=(u,v,z)=>[u,v,z],scale=.68;
 // Extrude the existing stylized weapon silhouettes in small, bounded game-space meshes.
 for(const [color,points] of kit.parts||[]){if(points.length<3)continue;const A=points.map(([x,y])=>P(origin+x*scale,y*.54,15.15-rel*2)),B=A.map(([x,y,z])=>[x,y,z+.72]);for(let i=1;i<A.length-1;i++)tri(q,B[0],B[i],B[i+1],color);for(let i=0;i<A.length;i++){const n=(i+1)%A.length;quad(q,A[i],A[n],B[n],B[i],color);}}
 const c=colors[1],dark='#39443f';
 if(g.pack){box(q,-4.2,-2.3,2.5,4.6,11,7,c);ellipsoid(q,-3.4,0,15,1.7,2.6,3.9,c,31);for(const y of [-1.4,1.4])beam(q,[-4,y,12],[-4,y,18],.45,dark);}
 if(g.vest){for(const y of [-1.35,1.35])box(q,1.25,y-.7,1.4,1.4,12.8,4.7,c);beam(q,[1.8,-2.4,12.8],[1.8,2.4,12.8],.6,dark);}
 if(g.rig)for(const y of [-1.6,0,1.6])box(q,2.0,y-.65,1.1,1.3,12,2.7,dark);
 if(g.helmet)ellipsoid(q,0,0,23,2.45,2.45,1.8,colors[2],23);
 if(g.lamp)box(q,1.6,-2.1,1.2,.75,16,.8,'#b6ba9b');if(g.gloves)for(const v of [-1.35,1.35])ellipsoid(q,4.2-r*.4,v,15.6-rel*1.8,.77,.65,.68,dark,7);if(g.boots)for(const v of [-1.65,1.65]){const stride=Math.sin((e.walk||0)+v*.95)*(e.gait||0)*2.4;ellipsoid(q,stride+.25,v,1.1,1.7,.9,.75,dark,13);}
 for(let i=0;i<q.v.length;i+=10){const x=q.v[i],y=q.v[i+1],nx=q.v[i+3],ny=q.v[i+4];m.v.push(e.x+x*dx-y*dy,e.y+x*dy+y*dx,q.v[i+2],nx*dx-ny*dy,nx*dy+ny*dx,q.v[i+5],...q.v.slice(i+6,i+10));}
 m.minX=Math.min(m.minX,e.x-15);m.maxX=Math.max(m.maxX,e.x+15);m.minY=Math.min(m.minY,e.y-15);m.maxY=Math.max(m.maxY,e.y+15);
}
function lootModel(m,t){
 const {x,y}=t,k=t.kind||'supply';if(k==='sample'){cylinder(m,x,y,1.4,0,3.8,'#b9bcb0',8);cylinder(m,x,y,1.5,3.8,.7,'#766656',8);box(m,x-1.2,y-1.2,2.4,2.4,1.1,1.1,'#7d6254');return;}if(k==='relay'){box(m,x-4,y-3,8,6,0,6,'#697a70');box(m,x-3,y+3,6,.5,2,2,'#a4b8a0');beam(m,[x+2,y,6],[x+2,y,13],.4,'#717a72');return;}if(k==='shelfLoot'){const z=t.z||9;box(m,x-2,y-1.5,4,3,z,1.3,'#b0a28b');box(m,x-1.5,y-.3,3,.6,z+1.3,.2,'#d2c6a8');return;}
 if(k==='cash'){box(m,x-3,y-2,6,4,0,1.2,'#a4a77b');box(m,x-1,y-2.1,2,4.2,1.2,.25,'#c8be95');return;}
 if(k==='med'){box(m,x-5,y-3.5,10,7,0,4,'#b1b9ac');box(m,x-2.5,y-.6,5,1.2,4,.2,'#a55b51');box(m,x-.6,y-2.5,1.2,5,4,.2,'#a55b51');return;}
 if(k==='intel'){box(m,x-4,y-3,8,6,0,.7,'#b0a184');for(let i=0;i<3;i++)box(m,x-2.5,y-1.8+i*1.6,5,.3,.7,.1,'#777365');return;}
 if(k==='rare'){box(m,x-4.5,y-3,9,6,0,4,'#655f4d');box(m,x-4.7,y-3.2,9.4,6.4,4,.8,'#9c8d66');return;}
 const c=k==='ammo'?'#66715c':'#827561';box(m,x-5,y-3.5,10,7,0,4,c);for(const f of [-3,3])box(m,x+f-.4,y-3.6,.8,7.2,4,.4,'#a49a80');
}
function utilitySpan(m,span){
 const {a,b,broken}=span;if(!a||!b)return;const len=Math.hypot(b.x-a.x,b.y-a.y);if(!(len>1))return;
 const nx=-(b.y-a.y)/len,ny=(b.x-a.x)/len,sag=Math.min(20,len*.065);
 for(const off of [-4,0,4]){
  const point=(t,extra=0)=>[a.x+(b.x-a.x)*t+nx*off,a.y+(b.y-a.y)*t+ny*off,(a.h||55)*(1-t)+(b.h||55)*t-4-4*sag*t*(1-t)-extra];
  const intervals=broken&&off===0?[[0,.34],[.76,1]]:[[0,1]];
  for(const [lo,hi] of intervals){const N=Math.max(2,Math.ceil((hi-lo)*len/26));let prev=null;for(let i=0;i<=N;i++){const t=lo+(hi-lo)*i/N,extra=broken&&off===0?18*(hi<1?((t-lo)/(hi-lo))**2:((hi-t)/(hi-lo))**2):0,p=point(t,extra);if(prev)beam(m,prev,p,.33,'#394340');prev=p;}}
 }
}
function gateGeometry(m,g){
 const {x,top,bottom,lo,hi,open}=g;
 for(const [a,b] of [[lo,top],[bottom,hi]])for(let y=a;y<b;y+=18){const h=Math.min(18,b-y);box(m,x-4,y,8,h,0,18,'#676e66');box(m,x-4.5,y,9,1,0,20,'#8b9185');}
 for(const y of [top,bottom])box(m,x-7,y-4,14,8,0,27,'#85877b');
 if(!open){box(m,x-6,top,12,bottom-top,0,22,'#626d67');for(let y=top+4;y<bottom;y+=12)box(m,x-6.5,y,13,2,1,20,'#9e987b');}
}
function create(glCanvas,labelCanvas){
 const gl=glCanvas.getContext('webgl2',{alpha:false,depth:true,antialias:true,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL2 unavailable');
 function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const vs=shader(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 in vec3 p;in vec3 n;in vec3 c;in float materialId;in vec3 pNext;in vec3 nNext;in vec3 pIdle;in vec3 nIdle;in vec2 actorUV;out vec2 rigUV;uniform float idleBlend;uniform float poseBlend;uniform float actorScale;uniform float groundOffset;uniform float clock;uniform float wind;uniform vec3 actorTint;uniform vec4 actorTransform;uniform vec2 focus;uniform vec2 viewport;uniform float zoom;
 out vec3 normal;out vec3 col;out vec3 world;out float dist;flat out int surface;
 void main(){vec2 R=actorTransform.zw;vec3 vpos=mix(mix(p,pNext,poseBlend),pIdle,idleBlend)*actorScale;vpos.z-=groundOffset;if(materialId>6.5&&materialId<7.5){float sway=sin(clock*1.85+p.x*.039+p.y*.031)*min(1.,p.z/35.)*wind;vpos.xy+=vec2(sway,.38*sway);}vec3 vn=normalize(mix(mix(n,nNext,poseBlend),nIdle,idleBlend));vec3 wp=vec3(vec2(dot(vpos.xy,vec2(R.x,-R.y)),dot(vpos.xy,vec2(R.y,R.x)))+actorTransform.xy,vpos.z);vec3 wn=vec3(vec2(dot(vn.xy,vec2(R.x,-R.y)),dot(vn.xy,vec2(R.y,R.x))),vn.z);vec2 d=wp.xy-focus;float u=dot(d,vec2(${C},${S}));float v=dot(d,vec2(${-S},${C}));gl_Position=vec4(u*zoom*2.0/viewport.x,(-v*${E}+wp.z*${F})*zoom*2.0/viewport.y-0.06,-(v*${F}+wp.z*${E})/2400.0,1.0);normal=wn;rigUV=actorUV;col=c*actorTint;world=wp;dist=length(d);surface=int(materialId+.5);}`);
 const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec2 rigUV;uniform sampler2D actorAlbedo;uniform float actorTextured;in vec3 normal;in vec3 col;in vec3 world;in float dist;flat in int surface;out vec4 outColor;
 uniform sampler2D shadowMap;uniform vec2 focus;uniform vec4 waterRect;uniform float clock;uniform float opacity;uniform vec3 ambientTint;uniform float daylight;uniform float fogAmount;uniform float wetness;uniform vec3 lamps[8];uniform vec4 lampPower[8];uniform vec4 torch;uniform vec2 torchDir;uniform vec3 sunDirection;uniform sampler2D asphaltTex;uniform sampler2D brickTex;uniform sampler2D concreteTex;uniform sampler2D asphaltNormal;uniform sampler2D brickNormal;uniform sampler2D concreteNormal;
 vec3 lightSpace(vec3 p){vec3 d=vec3(p.xy-focus,p.z);vec3 L=normalize(sunDirection);vec3 R=normalize(cross(vec3(0.,0.,1.),L));vec3 U=cross(L,R);return vec3(dot(d,R)/1050.,dot(d,U)/1050.,-dot(d,L)/1800.)*.5+.5;}
 float shadow(vec3 N){vec3 q=lightSpace(world);if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;float sum=0.;float bias=.00065+.0010*(1.-max(0.,dot(N,normalize(sunDirection))));for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float d=texture(shadowMap,q.xy+vec2(float(i),float(j))/1024.).r;sum+=q.z-bias<=d?1.:0.;}return sum/9.;}
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
 vec3 mappedNormal(vec3 n,vec2 uv,vec3 map){
  vec3 p1=dFdx(world),p2=dFdy(world);vec2 t1=dFdx(uv),t2=dFdy(uv);
  float det=t1.x*t2.y-t1.y*t2.x;if(abs(det)<.0000001)return n;
  vec3 T=normalize((p1*t2.y-p2*t1.y)/det);T=normalize(T-n*dot(T,n));
  vec3 B=normalize((p2*t1.x-p1*t2.x)/det);B=normalize(B-n*dot(B,n));
  return normalize(n+T*(map.x*2.-1.)*.55+B*(map.y*2.-1.)*.55);
 }
 void main(){vec3 N=normalize(normal);vec3 geomN=N;vec2 uvN=abs(N.z)>.6?world.xy:(abs(N.x)>abs(N.y)?world.yz:world.xz);
 if(surface==1)N=mappedNormal(N,world.xy/72.,texture(asphaltNormal,world.xy/72.).rgb);
 else if(surface==2)N=mappedNormal(N,uvN/48.,texture(brickNormal,uvN/48.).rgb);
 else if(surface==3)N=mappedNormal(N,uvN/60.,texture(concreteNormal,uvN/60.).rgb);
 float sky=.5+.5*geomN.z;float shadowValue=shadow(geomN);float direct=shadowValue*max(0.,dot(N,normalize(sunDirection)));float light=.19+.25*daylight*sky+.66*daylight*direct;vec2 uv=abs(N.z)>.6?world.xy:vec2(world.x+world.y,world.z);float grain=0.;float wear=(noise2(uv*.035)-.5)*.035+(noise2(uv*.12)-.5)*.008;vec3 albedo=col;if(surface==6&&actorTextured>.5)albedo*=texture(actorAlbedo,rigUV).rgb;vec2 wallUV=uvN;if(surface==1)albedo*=mix(vec3(.64),texture(asphaltTex,world.xy/72.).rgb*1.65,.72);else if(surface==2)albedo*=mix(vec3(.72),texture(brickTex,wallUV/48.).rgb*1.65,abs(N.z)>.6?.20:.76);else if(surface==3)albedo*=mix(vec3(.72),texture(concreteTex,wallUV/60.).rgb*1.65,.70);float damp=surface==6?wetness*(.13+.12*(1.-smoothstep(1.,12.,world.z))):surface==2||surface==3?wetness*.11:0.;albedo*=1.-damp;float baseDirt=surface==2||surface==3?(1.-smoothstep(0.,16.,world.z))*(.07+.07*noise2(uvN*.045)):0.;albedo*=1.-baseDirt;vec3 rgb=albedo*light*ambientTint+grain+wear;vec3 sun=normalize(sunDirection);vec3 eye=normalize(vec3(${S}*${F},-${C}*${F},${E}));vec3 halfV=normalize(sun+eye);float rough=surface==7?.94:surface==1?mix(.89,.30,wetness):surface==2?.87:surface==3?mix(.76,.52,wetness):surface==4?.20:surface==5?.36:surface==6?mix(.86,.48,wetness):.65;float fresnel=pow(1.-max(0.,dot(N,eye)),5.);float spec=pow(max(0.,dot(N,halfV)),mix(112.,5.,rough))*mix(.21,.018,rough)*shadowValue*daylight;rgb+=vec3(1.,.92,.79)*spec;if(surface==4||surface==5){vec3 reflectedSky=mix(vec3(.19,.23,.24),vec3(.42,.54,.63),smoothstep(-.25,.8,reflect(-eye,N).z));rgb=mix(rgb,reflectedSky*ambientTint*(.38+.62*daylight),surface==4?.21+.35*fresnel:.07+.18*fresnel);} if(surface==1){float puddle=smoothstep(.48,.73,noise2(world.xy*.028)*.75+noise2(world.xy*.11)*.25)*wetness;vec2 cell=world.xy*.066;float drop=noise2(floor(cell)*3.71);vec2 center=.25+.5*vec2(drop,fract(drop*53.7));float age=fract(clock*1.3+drop*9.);float rings=(1.-smoothstep(.01,.041,abs(length(fract(cell)-center)-age*.24)))*(1.-age);vec3 reflection=mix(vec3(.16,.21,.23),vec3(.37,.46,.50),fresnel);rgb*=1.-.27*wetness;rgb=mix(rgb,reflection*ambientTint*(.40+.60*daylight),puddle*.45*max(0.,N.z));rgb+=vec3(.045,.055,.06)*puddle*(.5+.5*rings)*pow(max(0.,N.z),8.);} for(int i=0;i<8;i++){vec3 L=lamps[i]-world;float d=length(L);if(d<115.){float pool=pow(1.-d/115.,2.);rgb+=albedo*lampPower[i].rgb*max(0.,dot(N,normalize(L)))*pool*lampPower[i].a;}}vec3 TL=vec3(torch.xy,18.)-world;float td=length(TL);if(torch.w>0.&&td<torch.z){vec2 heading=normalize(world.xy-torch.xy+vec2(.00001));float cone=smoothstep(.56,.88,dot(heading,torchDir));rgb+=albedo*vec3(.89,.94,.88)*max(.17,dot(N,normalize(TL)))*pow(1.-td/torch.z,1.55)*cone*torch.w;}if(world.z>0.035&&world.z<.075&&world.x>=waterRect.x&&world.x<=waterRect.x+waterRect.z&&world.y>=waterRect.y&&world.y<=waterRect.y+waterRect.w){float wave=sin(world.x*.073+world.y*.23+clock*1.2+noise2(world.xy*.04)*4.);float small=sin(world.x*.32-world.y*.49-clock*.8);float glint=pow(max(0.,wave*.7+small*.3),6.);float shore=smoothstep(0.,38.,waterRect.y+waterRect.w-world.y);rgb=mix(vec3(.20,.32,.33),vec3(.13,.23,.29),shore)+vec3(.19,.22,.20)*glint;}
 float localMist=.68+.32*noise2(world.xy*.009+vec2(clock*.018,clock*.006));if(surface==7){float transmission=max(0.,dot(-N,sun))*daylight*.14;rgb+=albedo*vec3(.94,1.02,.76)*transmission;}
 float haze=(1.-exp(-max(0.,dist-90.)*fogAmount*.00165))*localMist*(.65+.35*exp(-max(0.,world.z)*.022));rgb=mix(rgb,vec3(.37,.42,.44)*ambientTint*(.55+.45*daylight),haze);outColor=vec4(clamp(rgb,0.0,1.0),opacity);}`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const loc=['p','n','c','materialId'].map(n=>gl.getAttribLocation(program,n)),uniform=Object.fromEntries(['focus','viewport','zoom','shadowMap','waterRect','clock','wind','sunDirection','opacity','actorTransform','poseBlend','idleBlend','groundOffset','actorScale','actorTint','ambientTint','daylight','fogAmount','wetness','lamps[0]','lampPower[0]','torch','torchDir','asphaltTex','brickTex','concreteTex','asphaltNormal','brickNormal','concreteNormal','actorAlbedo','actorTextured'].map(n=>[n,gl.getUniformLocation(program,n)]));
 const sv=shader(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;in vec3 p;in vec3 pNext;in vec3 pIdle;uniform float idleBlend;in float materialId;uniform float clock;uniform float wind;uniform vec3 sunDirection;uniform float poseBlend;uniform float actorScale;uniform float groundOffset;uniform vec4 actorTransform;uniform vec2 focus;
 void main(){vec3 vpos=mix(mix(p,pNext,poseBlend),pIdle,idleBlend)*actorScale;vpos.z-=groundOffset;if(materialId>6.5&&materialId<7.5){float sway=sin(clock*1.85+p.x*.039+p.y*.031)*min(1.,p.z/35.)*wind;vpos.xy+=vec2(sway,.38*sway);}vec2 rotation=actorTransform.zw;vec2 w=vec2(dot(vpos.xy,vec2(rotation.x,-rotation.y)),dot(vpos.xy,vec2(rotation.y,rotation.x)))+actorTransform.xy;vec3 d=vec3(w-focus,vpos.z);vec3 L=normalize(sunDirection);vec3 R=normalize(cross(vec3(0.,0.,1.),L));vec3 U=cross(L,R);gl_Position=vec4(dot(d,R)/1050.,dot(d,U)/1050.,-dot(d,L)/1800.,1.);}`);
 const sf=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;void main(){}`),sp=gl.createProgram();gl.attachShader(sp,sv);gl.attachShader(sp,sf);gl.linkProgram(sp);if(!gl.getProgramParameter(sp,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(sp));gl.deleteShader(sv);gl.deleteShader(sf);
 const shadowMaterial=gl.getAttribLocation(sp,'materialId'),shadowClock=gl.getUniformLocation(sp,'clock'),shadowWind=gl.getUniformLocation(sp,'wind'),shadowSun=gl.getUniformLocation(sp,'sunDirection');
 const nextLoc=gl.getAttribLocation(program,'pNext'),nextNormalLoc=gl.getAttribLocation(program,'nNext'),snext=gl.getAttribLocation(sp,'pNext'),sblend=gl.getUniformLocation(sp,'poseBlend'),sscale=gl.getUniformLocation(sp,'actorScale'),sground=gl.getUniformLocation(sp,'groundOffset');
 const actorUVLoc=gl.getAttribLocation(program,'actorUV');
 const idlePos=gl.getAttribLocation(program,'pIdle'),idleNorm=gl.getAttribLocation(program,'nIdle'),shadowIdlePos=gl.getAttribLocation(sp,'pIdle'),shadowIdleBlend=gl.getUniformLocation(sp,'idleBlend');
 const sloc=gl.getAttribLocation(sp,'p'),sfocus=gl.getUniformLocation(sp,'focus'),stransform=gl.getUniformLocation(sp,'actorTransform'),shadowTexture=gl.createTexture(),shadowFbo=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,shadowTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1024,1024,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowTexture,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('shadow framebuffer incomplete');gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 // Reuse existing CC0 photographs, with bounded GPU memory and mipmaps.
 const materials=['asphalt_02','brick_wall_001','concrete_wall_008'].map((name,i)=>{
  const texture=gl.createTexture(),entry={name,texture,loaded:false,error:false};
  gl.activeTexture(gl.TEXTURE1+i);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([155,155,155,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
  const img=new Image();
  img.onload=()=>{try{if(gl.isContextLost())return;const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,512,512);gl.activeTexture(gl.TEXTURE1+i);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);gl.generateMipmap(gl.TEXTURE_2D);entry.loaded=true;}catch(e){entry.error=true;}};
  img.onerror=()=>{entry.error=true;};
  img.src=new URL('3d-reborn/assets/surfaces/'+name+'_diff.jpg',document.baseURI).href;
  const normalTexture=gl.createTexture();entry.normalTexture=normalTexture;entry.normalLoaded=false;entry.normalError=false;
  gl.activeTexture(gl.TEXTURE4+i);gl.bindTexture(gl.TEXTURE_2D,normalTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,255,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
  const normalImage=new Image();
  normalImage.onload=()=>{try{if(gl.isContextLost())return;const c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(normalImage,0,0,512,512);gl.activeTexture(gl.TEXTURE4+i);gl.bindTexture(gl.TEXTURE_2D,normalTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);entry.normalLoaded=true;}catch(e){entry.normalError=true;}};
  normalImage.onerror=()=>{entry.normalError=true;};
  normalImage.src=new URL('3d-reborn/assets/surfaces/'+name+'_nor.jpg',document.baseURI).href;
  return entry;
 });
 // Camera-space color and depth, then a bounded full-screen atmosphere pass.
 const sceneFbo=gl.createFramebuffer(),sceneColor=gl.createTexture(),sceneDepth=gl.createTexture(),postVao=gl.createVertexArray();
 let targetW=0,targetH=0;
 function target(w,h){
  if(w===targetW&&h===targetH)return;targetW=w;targetH=h;
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,sceneColor);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,sceneDepth);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sceneColor,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sceneDepth,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Scene framebuffer incomplete');gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 const pv=shader(gl.VERTEX_SHADER,`#version 300 es
 out vec2 uv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`);
 const pf=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in vec2 uv;out vec4 frag;uniform sampler2D image;uniform sampler2D depthImage;uniform vec2 pixel;uniform float time;uniform float rain;uniform float fog;uniform float quality;
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){vec3 c=texture(image,uv).rgb;vec3 nw=texture(image,uv+pixel*vec2(-1,1)).rgb,ne=texture(image,uv+pixel*vec2(1,1)).rgb,sw=texture(image,uv+pixel*vec2(-1,-1)).rgb,se=texture(image,uv+pixel*vec2(1,-1)).rgb;
 float lo=min(lum(c),min(min(lum(nw),lum(ne)),min(lum(sw),lum(se)))),hi=max(lum(c),max(max(lum(nw),lum(ne)),max(lum(sw),lum(se))));
 if(hi-lo>max(.045,hi*.13)){vec2 dir=vec2(-(lum(nw)+lum(ne)-lum(sw)-lum(se)),lum(nw)+lum(sw)-lum(ne)-lum(se));float reduce=max((lum(nw)+lum(ne)+lum(sw)+lum(se))*.03125,.0078);dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),vec2(-5),vec2(5))*pixel;vec3 aa=.5*(texture(image,uv-dir/6.).rgb+texture(image,uv+dir/6.).rgb);c=mix(c,aa,.82);}
 float d=texture(depthImage,uv).r,ao=0.;vec3 bloom=vec3(0);
  for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 dir=vec2(cos(a),sin(a));float n=texture(depthImage,uv+dir*pixel*(3.+quality*3.)).r;float delta=d-n;ao+=smoothstep(.0008,.0035,delta)*(1.-smoothstep(.009,.022,delta));vec3 b=texture(image,uv+dir*pixel*5.).rgb;bloom+=max(b-vec3(.69),vec3(0));}
  c*=1.-ao*.034;c+=bloom*.035;
  float mist=noise(uv*vec2(6.,3.)+vec2(time*.026,-time*.009));c=mix(c,vec3(.43,.48,.50),fog*.045*mist);
  vec2 v=uv-.5;float vignette=smoothstep(.21,.72,length(v*vec2(1.,.79)));c*=1.-.15*vignette;
  if(rain>.01){vec2 p=vec2(uv.x*180.+uv.y*28.,uv.y*23.+time*8.);float id=floor(p.x);float drop=hash(vec2(id,floor(p.y)));float streak=(1.-smoothstep(.018,.07,abs(fract(p.x)-.5)))*smoothstep(.65,.95,fract(p.y))*step(.83,drop);c+=streak*rain*vec3(.095,.11,.12);}
  // Moderate highlight roll-off and local contrast; no fake sharpening noise.
  c=c/(1.+.12*c);c=pow(max(c,vec3(0)),vec3(.94));frag=vec4(clamp(c,0.,1.),1.);
 }`);
 const post=gl.createProgram();gl.attachShader(post,pv);gl.attachShader(post,pf);gl.linkProgram(post);if(!gl.getProgramParameter(post,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(post));gl.deleteShader(pv);gl.deleteShader(pf);
 const pu=Object.fromEntries(['image','depthImage','pixel','time','rain','fog','quality'].map(n=>[n,gl.getUniformLocation(post,n)]));
 function composite(w,h,s){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(post);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,sceneColor);gl.uniform1i(pu.image,7);gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,sceneDepth);gl.uniform1i(pu.depthImage,8);gl.uniform2f(pu.pixel,1/w,1/h);gl.uniform1f(pu.time,s.clock||0);gl.uniform1f(pu.rain,s.weather==='rain'&&!s.room?1:0);gl.uniform1f(pu.fog,s.room?0:Math.min(1,weatherState?.fog||0));gl.uniform1f(pu.quality,s.quality==='low'?.25:s.quality==='high'?1:.65);gl.bindVertexArray(postVao);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);}

 const staticMeshes=[],buildingMeshes=[],breakableMeshes=new Map(),vehicleMeshes=new Map(),actorBuffers=new Map(),actorAtlases=new Map(),fadeState=new Map(),roomBuffers=new Map();let frameClock=null,weatherState=null;let actorAssets=null,actorLoadError=null;import('./actor-assets.js?v=7').then(v=>{actorAssets=v;}).catch(e=>{actorLoadError=String(e);});const dyn=gl.createBuffer();let scene=null,stats={},siteStats=[],roadJoins=0,environmentStats={};let lost=false;
 glCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});
 function upload(m){const b=gl.createBuffer(),g=indexedGeometry(m.v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,g.vertices,gl.STATIC_DRAW);let index=null;if(g.index){index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.index,gl.STATIC_DRAW);}return {buffer:b,index,indexType:g.index instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,count:m.v.length/10,bytes:g.vertices.byteLength+(g.index?.byteLength||0),originalBytes:m.v.length*4,minX:m.minX,maxX:m.maxX,minY:m.minY,maxY:m.maxY};}
 function freeMesh(b){if(!b)return;gl.deleteBuffer(b.buffer);if(b.index)gl.deleteBuffer(b.index);}
 function clear(){for(const b of [...staticMeshes,...buildingMeshes,...breakableMeshes.values(),...Array.from(vehicleMeshes.values(),v=>v.mesh),...roomBuffers.values()])freeMesh(b);staticMeshes.length=buildingMeshes.length=0;roomBuffers.clear();breakableMeshes.clear();vehicleMeshes.clear();fadeState.clear();frameClock=null;weatherState=null;scene=null;}
 function prepare(s){clear();scene=s.map;roadJoins=0;
  const chunks=new Map(),chunk=(x,y)=>{const k=Math.floor(x/512)+':'+Math.floor(y/512);if(!chunks.has(k))chunks.set(k,mesh());return chunks.get(k);};
  for(let x=0;x<s.map.end+140;x+=512)for(let y=0;y<s.map.height;y+=512){const z=s.map.zones.find(q=>x+256>=q.left&&x+256<=q.right&&y+256>=q.top&&y+256<=q.bottom),col=districtStyle(z?.level).ground;floor(chunk(x,y),x,y,Math.min(512,s.map.end+140-x),Math.min(512,s.map.height-y),-1,col);}
  for(const [x,y,w,h,col] of s.map.surfaces){{const p=s.map.zones.find(z=>x+w/2>=z.left&&x+w/2<=z.right&&y+h/2>=z.top&&y+h/2<=z.bottom);material(chunk(x+w/2,y+h/2),col==='#52634c'?0:3,()=>floor(chunk(x+w/2,y+h/2),x,y,w,h,-.8,col==='#52634c'?'#677c51':districtStyle(p?.level).paving));}}
  // Street-union geometry. Avoid drawing lane stripes or curbs through the
  // intersection of two carriageways. Local lanes use a narrower sidewalk.
  const segments=s.map.roads.flatMap(r=>r.pts.slice(1).map((b,i)=>({r,a:r.pts[i],b})));
  const otherRoad=(r,x,y,pad)=>segments.some(o=>o.r!==r&&x>=Math.min(o.a[0],o.b[0])-o.r.w/2-pad&&x<=Math.max(o.a[0],o.b[0])+o.r.w/2+pad&&y>=Math.min(o.a[1],o.b[1])-o.r.w/2-pad&&y<=Math.max(o.a[1],o.b[1])+o.r.w/2+pad&&segmentDistance(x,y,o.a,o.b)<o.r.w/2+pad);
  let crossings=0,curbs=0;
  for(const {r,a,b} of segments){
   const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(!l)continue;
   const ux=dx/l,uy=dy/l,walk=r.w<45?7:14,N=Math.ceil(l/220);
   for(let j=0;j<N;j++){const p=[a[0]+dx*j/N,a[1]+dy*j/N],q=[a[0]+dx*(j+1)/N,a[1]+dy*(j+1)/N],m=chunk((p[0]+q[0])/2,(p[1]+q[1])/2);material(m,3,()=>strip(m,p,q,r.w+walk*2,-.4,'#999184'));material(m,1,()=>strip(m,p,q,r.w,-.2,'#39454b'));}
   for(let t=18;t<l-12;t+=20){const x=a[0]+ux*t,y=a[1]+uy*t;
    if(r.w>=60&&Math.floor(t/20)%2===0&&!otherRoad(r,x,y,18))strip(chunk(x,y),[x,y],[x+ux*13,y+uy*13],1.2,-.10,'#aaa58f');
    for(const side of [-1,1]){const nx=-uy*side,ny=ux*side,o=r.w/2+1.3,xx=x+nx*o,yy=y+ny*o;if(otherRoad(r,xx,yy,15)||otherRoad(r,xx+ux*16,yy+uy*16,12))continue;const m=chunk(xx,yy);strip(m,[xx,yy],[xx+ux*18,yy+uy*18],1.9,.16,'#a7a698');quad(m,[xx-nx*.9,yy-ny*.9,-.20],[xx+ux*18-nx*.9,yy+uy*18-ny*.9,-.20],[xx+ux*18-nx*.9,yy+uy*18-ny*.9,.16],[xx-nx*.9,yy-ny*.9,.16],'#75796f');if(r.w>=45&&Math.floor(t/20)%3===0){const off=r.w/2+walk*.63,px=x+nx*off,py=y+ny*off;if(!otherRoad(r,px,py,5))strip(m,[px-nx*walk*.27,py-ny*walk*.27],[px+nx*walk*.27,py+ny*walk*.27],.5,-.35,'#6c7067');}curbs++;}
   }
  }
  // Crosswalks at orthogonal street junctions, only on the minor street approach.
  const seenJunction=new Set();
  for(const A of segments)for(const B of segments){if(A.r===B.r||A.r.w>=B.r.w||B.r.w-A.r.w<12)continue;
   const dx=A.b[0]-A.a[0],dy=A.b[1]-A.a[1],ex=B.b[0]-B.a[0],ey=B.b[1]-B.a[1],la=Math.hypot(dx,dy),lb=Math.hypot(ex,ey),den=dx*ey-dy*ex;if(!la||!lb||Math.abs(den)<la*lb*.9)continue;
   const ax=B.a[0]-A.a[0],ay=B.a[1]-A.a[1],t=(ax*ey-ay*ex)/den,u=(ax*dy-ay*dx)/den;if(t<-.001||t>1.001||u<-.001||u>1.001)continue;
   const x=A.a[0]+dx*t,y=A.a[1]+dy*t,ux=dx/la,uy=dy/la,key=Math.round(x/12)+':'+Math.round(y/12);if(seenJunction.has(key))continue;seenJunction.add(key);
   for(const side of [-1,1]){const offset=B.r.w/2+8,available=(side<0?t:1-t)*la;if(available<offset+10)continue;const cx=x+ux*side*offset,cy=y+uy*side*offset;if(otherRoad(A.r,cx,cy,0))continue;
    for(let v=-A.r.w/2+5;v<A.r.w/2-3;v+=6){const px=cx-uy*v,py=cy+ux*v;strip(chunk(px,py),[px-ux*4,py-uy*4],[px+ux*4,py+uy*4],3.3,-.075,'#b4ad96');}crossings++;
   }
  }
  // Fill geometric wedges between road strips at bends, at matching surface heights.
  for(const r of s.map.roads)for(let i=1;i<r.pts.length-1;i++){
   const [x,y]=r.pts[i],m=chunk(x,y);
   material(m,3,()=>disc(m,x,y,(r.w+(r.w<45?14:28))*.5,-.4,'#999184',32));
   material(m,1,()=>disc(m,x,y,r.w*.5,-.2,'#39454b',32));roadJoins++;
  }
  const profiles={};for(const b of s.houses){const m=mesh(),profile=buildingProfile(b);profiles[profile]=(profiles[profile]||0)+1;building(m,b);facadeDetails(m,b);architectureDetail(m,b);buildingMeshes.push({...upload(m),id:b.id,footprint:b});}
  for(const a of s.props){if(String(a[5]).includes('utilityPole'))continue;if(isFieldVehicle(a)){const m=mesh(),key=sceneryKey(a),stage=s.vehicleDamage?.get(key)?.stage||0;prop(m,a,stage);if(m.v.length)vehicleMeshes.set(key,{source:a,stage,mesh:upload(m)});}else if(breakableKinds.has(String(a[5]||'').replace('prop:',''))){const m=mesh();prop(m,a);if(m.v.length)breakableMeshes.set(sceneryKey(a),upload(m));}else prop(chunk(a[0]+a[2]/2,a[1]+a[3]/2),a);}for(const p of s.utilityPoles||[]){const m=chunk(p.x,p.y),H=p.h||55;cylinder(m,p.x,p.y,1.65,0,H,'#777a71',8,.85);beam(m,[p.x-7,p.y,H-3],[p.x+7,p.y,H-3],1.4,'#646b63');for(const u of [-4,0,4])cylinder(m,p.x+u,p.y,.7,H-3,1.8,'#a7aca0',6);}
  for(const [x,y] of s.trees)tree(chunk(x,y),x,y,hash(x*31+y));for(const span of s.utilitySpans||[])utilitySpan(chunk((span.a.x+span.b.x)/2,(span.a.y+span.b.y)/2),span);
  for(const [x,y,nx,ny] of s.lamps){const m=chunk(x,y);cylinder(m,x,y,1.5,0,43,'#7b8780',8);beam(m,[x,y,42],[x+nx*12,y+ny*12,46],1.7,'#78817b');box(m,x+nx*12-3,y+ny*12-2,6,4,45,2,'#e1c28a');}
  if(s.water){const {x,y,w,h}=s.water,shore=y+h;floor(chunk(x+w/2,y+h/2),x,y,w,h,.05,'#415f6d');box(chunk(x+w/2,shore),x,shore,w,9,0,2,'#8d8e80');for(let i=0;i<3;i++){const L=[184,222,154][i],W=[23,27,21][i],xx=x+125+i*(w-300)/3,yy=shore-W-22,m=chunk(xx+L/2,yy);ship(m,xx,yy,L,W,i,shore);}
 for(let xx=x+12;xx<x+w-10;xx+=42){const m=chunk(xx,shore);cylinder(m,xx,shore+4,2,0,4,'#4f5a58',8);box(m,xx-2,shore-1,4,3,0,1.2,'#77796a');}}
  for(const [x,y,angle] of s.ambientBodies||[])fallenHuman(chunk(x,y),{x,y,angle});
  siteStats=sitePlans(s,chunk);environmentStats=abandonment(s,chunk);environmentStats.ambientBodies=(s.ambientBodies||[]).length;environmentStats.architectureProfiles=profiles;environmentStats.trees=s.trees.length;environmentStats.crosswalks=crossings;environmentStats.curbs=curbs;
  let groundCover=0;
  const edge=(x,y)=>Math.min(...(s.map.roadIndex?.get(Math.floor(x/1100))||s.map.roads).flatMap(r=>r.pts.slice(1).map((p,i)=>segmentDistance(x,y,r.pts[i],p)-r.w/2)));
  const free=(x,y)=>edge(x,y)>28&&!s.houses.some(b=>x>b.x-12&&x<b.x+b.w+12&&y>b.y-12&&y<b.y+b.h+12)&&!s.props.some(b=>x>b[0]-8&&x<b[0]+b[2]+8&&y>b[1]-8&&y<b[1]+b[3]+8)&&!s.map.surfaces.some(([a,b,w,h,c])=>c!=='#52634c'&&x>a&&x<a+w&&y>b&&y<b+h)&&(!s.water||x<s.water.x||x>s.water.x+s.water.w||y<s.water.y||y>s.water.y+s.water.h);
  for(let x=65;x<s.map.end+75;x+=82)for(let y=95;y<s.map.height-80;y+=76){const k=hash(x*31+y*71),xx=x+k%29-14,yy=y+(k>>>8)%29-14;if(!free(xx,yy)||k%5===0)continue;const m=chunk(xx,yy),col=['#596649','#697453','#788063','#66694f'][k%4],rad=6+k%13;for(let j=0;j<7;j++){const n=hash(k+j*71),a=j*2.399,r=rad*(n%100)/100,u=xx+Math.cos(a)*r,v=yy+Math.sin(a)*r;if(!free(u,v))continue;const H=1.6+n%4;tri(m,[u-1,v,0],[u+1,v,0],[u+.6,v+.8,H],col);tri(m,[u,v-1,0],[u,v+1,0],[u+.8,v+.5,H*.85],col);groundCover++;}}
  environmentStats.groundCover=groundCover;environmentStats.utilitySpans=(s.utilitySpans||[]).length;boundaryArt(s,chunk);
  for(const m of chunks.values())if(m.v.length)staticMeshes.push(upload(m));
 }
 function actorTexture(atlas){if(!atlas)return null;if(actorAtlases.has(atlas))return actorAtlases.get(atlas);const texture=gl.createTexture(),uv=gl.createBuffer();gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas.canvas);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);gl.bindBuffer(gl.ARRAY_BUFFER,uv);gl.bufferData(gl.ARRAY_BUFFER,atlas.uv,gl.STATIC_DRAW);const b={texture,uv};actorAtlases.set(atlas,b);return b;}
 function actorBuffer(pose){if(actorBuffers.has(pose))return actorBuffers.get(pose);const buffer=gl.createBuffer(),index=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,pose.v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,pose.indices,gl.STATIC_DRAW);const b={buffer,index,indexType:pose.indices instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,count:pose.indices.length,atlas:actorTexture(pose.atlas)};actorBuffers.set(pose,b);return b;}
 function transform(loc,b){const t=b.transform||[0,0,1,0];gl.uniform4f(loc,...t);}
 function submit(b){if(b.index){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.index);gl.drawElements(gl.TRIANGLES,b.count,b.indexType||gl.UNSIGNED_INT,0);}else gl.drawArrays(gl.TRIANGLES,0,b.count);}
 function poseAttributes(b,pos,norm,blendLoc,scaleLoc,groundLoc,ipos,inorm,iblend){
 gl.uniform1f(iblend,b.idleBlend||0);
 if(b.idle&&b.idleBlend>0){gl.bindBuffer(gl.ARRAY_BUFFER,b.idle.buffer);gl.enableVertexAttribArray(ipos);gl.vertexAttribPointer(ipos,3,gl.FLOAT,false,40,0);if(inorm!==null){gl.enableVertexAttribArray(inorm);gl.vertexAttribPointer(inorm,3,gl.FLOAT,false,40,12);}}
 else{gl.disableVertexAttribArray(ipos);gl.vertexAttrib3f(ipos,0,0,0);if(inorm!==null){gl.disableVertexAttribArray(inorm);gl.vertexAttrib3f(inorm,0,0,1);}}
 gl.uniform1f(groundLoc,b.groundOffset||0);
 gl.uniform1f(blendLoc,b.blend||0);gl.uniform1f(scaleLoc,b.actorScale||1);
 if(b.next&&b.blend>0){gl.bindBuffer(gl.ARRAY_BUFFER,b.next.buffer);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,40,0);if(norm!==null){gl.enableVertexAttribArray(norm);gl.vertexAttribPointer(norm,3,gl.FLOAT,false,40,12);}}
 else{gl.disableVertexAttribArray(pos);gl.vertexAttrib3f(pos,0,0,0);if(norm!==null){gl.disableVertexAttribArray(norm);gl.vertexAttrib3f(norm,0,0,1);}}
 }
 function drawBuffer(b){gl.uniform1i(uniform.actorAlbedo,9);gl.uniform1f(uniform.actorTextured,b.atlas?1:0);gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,b.atlas?.texture||materials[0].texture);if(b.atlas){gl.bindBuffer(gl.ARRAY_BUFFER,b.atlas.uv);gl.enableVertexAttribArray(actorUVLoc);gl.vertexAttribPointer(actorUVLoc,2,gl.FLOAT,false,8,0);}else{gl.disableVertexAttribArray(actorUVLoc);gl.vertexAttrib2f(actorUVLoc,0,0);}transform(uniform.actorTransform,b);gl.uniform3fv(uniform.actorTint,b.tint||[1,1,1]);gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);loc.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,i*12);});poseAttributes(b,nextLoc,nextNormalLoc,uniform.poseBlend,uniform.actorScale,uniform.groundOffset,idlePos,idleNorm,uniform.idleBlend);submit(b);}
 function render(s,w,h,ratio){if(lost)throw Error('WebGL context lost');if(scene!==s.map)prepare(s);const k=Math.min(s.quality==='low'?1:s.quality==='high'?1.5:1.25,ratio),W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));if(glCanvas.width!==W||glCanvas.height!==H){glCanvas.width=W;glCanvas.height=H;labelCanvas.width=W;labelCanvas.height=H;}target(W,H);const cam=camera(s.focus.x,s.focus.y,w,h,s.zoom),b=bounds(cam),visible=m=>m.maxX>=b.left&&m.minX<=b.right&&m.maxY>=b.top&&m.minY<=b.bottom;
  gl.viewport(0,0,W,H);gl.clearColor(.19,.23,.24,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.useProgram(program);gl.uniform2f(uniform.focus,cam.x,cam.y);gl.uniform2f(uniform.viewport,w,h);gl.uniform1f(uniform.zoom,s.zoom);const wr=s.water||{x:0,y:0,w:0,h:0};gl.uniform4f(uniform.waterRect,wr.x,wr.y,wr.w,wr.h);gl.uniform1f(uniform.clock,s.clock||0);const night=s.weather==='night'||s.timeOfDay==='night',dusk=['evening','dusk','sunset'].includes(s.timeOfDay),morning=s.timeOfDay==='morning',lightTarget=night?.34:dusk?.76:morning?.88:s.weather==='fog'?.80:1,tintTarget=night?[.72,.84,1.13]:dusk?[1.05,.99,.89]:morning?[1.04,1.02,.95]:[.98,1.,1.02],fogTarget=s.weather==='fog'?.95:night?.34:s.weather==='rain'?.50:.15,wetTarget=s.weather==='rain'?1:0,time=s.clock||0,delta=weatherState?Math.max(0,Math.min(.15,time-weatherState.time)):0;
  if(!weatherState)weatherState={time,light:lightTarget,tint:tintTarget.slice(),fog:fogTarget,wet:wetTarget,sun:night?[.45,-.42,.78]:dusk?[-.84,-.34,.43]:morning?[.78,-.32,.55]:[-.55,-.38,.74]};
  const blend=Math.min(1,delta*.65);weatherState.light+=(lightTarget-weatherState.light)*blend;weatherState.fog+=(fogTarget-weatherState.fog)*blend;weatherState.tint=weatherState.tint.map((x,i)=>x+(tintTarget[i]-x)*blend);weatherState.wet+=(wetTarget-weatherState.wet)*Math.min(1,delta*(wetTarget?.45:.065));weatherState.time=time;const sunTarget=night?[.45,-.42,.78]:dusk?[-.84,-.34,.43]:morning?[.78,-.32,.55]:[-.55,-.38,.74];weatherState.sun=weatherState.sun.map((v,i)=>v+(sunTarget[i]-v)*blend);const wind=weatherState.wet>.5?1.6:s.weather==='fog'?.55:1.0;gl.uniform3fv(uniform.sunDirection,weatherState.sun);gl.uniform1f(uniform.wind,wind);
  const daylight=s.room?.id!=null?.62:weatherState.light;gl.uniform1f(uniform.daylight,daylight);gl.uniform3fv(uniform.ambientTint,s.room?[.93,.97,.94]:weatherState.tint);gl.uniform1f(uniform.fogAmount,s.room?0:weatherState.fog);gl.uniform1f(uniform.wetness,s.room?0:weatherState.wet);
  const nearLamps=s.room?[.22,.75].flatMap(u=>[.24,.72].map(v=>[s.room.b.x+s.room.b.w*u,s.room.b.y+s.room.b.h*v,24])):s.lamps.filter(([x,y])=>Math.hypot(x-cam.x,y-cam.y)<600).sort((a,b)=>Math.hypot(a[0]-cam.x,a[1]-cam.y)-Math.hypot(b[0]-cam.x,b[1]-cam.y)).slice(0,7).map(([x,y,nx,ny])=>[x+nx*12,y+ny*12,45]);
  const powers=nearLamps.map((p,i)=>s.room?[.83,.92,.86,1.25]:[1,.74,.43,(1-daylight)*3.7*(.93+.07*Math.sin(time*1.7+i*3.9))]);const kitActor=s.actors.find(e=>e.kind==='player'),kit=kitActor?.kit;const flash=s.shots?.at(-1);if(flash&&(flash.ttl??0)>.085){nearLamps.push([flash.x,flash.y,16]);powers.push([1,.79,.43,Math.min(3.5,(flash.ttl-.085)*80)]);}
  while(nearLamps.length<8){nearLamps.push([1e6,1e6,0]);powers.push([0,0,0,0]);}gl.uniform3fv(uniform['lamps[0]'],nearLamps.flat());gl.uniform4fv(uniform['lampPower[0]'],powers.flat());gl.uniform4f(uniform.torch,kitActor?.x||0,kitActor?.y||0,kit?.gear?.lamp?110+kit.gear.lamp*15:75,kitActor?(s.room||daylight<.70?kit?.gear?.lamp?1.8:.60:0):0);gl.uniform2f(uniform.torchDir,Math.cos(kitActor?.angle||0),Math.sin(kitActor?.angle||0));
  const batches=[...staticMeshes,...buildingMeshes].filter(m=>!(s.room&&m.id===s.room.id)&&visible(m));for(const [key,m] of breakableMeshes)if(!s.brokenScenery?.has(key)&&visible(m))batches.push(m);for(const [key,v] of vehicleMeshes){if(!visible(v.mesh))continue;const stage=s.vehicleDamage?.get(key)?.stage||0;if(stage!==v.stage){const m=mesh();prop(m,v.source,stage);freeMesh(v.mesh);v.mesh=upload(m);v.stage=stage;}batches.push(v.mesh);}
  const player=s.actors.find(e=>e.kind==='player');
  const now=Number.isFinite(s.clock)?s.clock:0,dt=frameClock===null?1:Math.max(0,Math.min(.12,now-frameClock));frameClock=now;
  const faded=[];for(const m of batches){if(!m.footprint)continue;const blocked=!!player&&[5,13,22].some(z=>occludesPoint(m.footprint,{x:player.x,y:player.y,z})),old=fadeState.get(m.id)??1,target=blocked?.16:1,alpha=old+(target-old)*Math.min(1,dt*12);if(alpha<.995){fadeState.set(m.id,alpha);faded.push(m);}else fadeState.delete(m.id);}
  const roomExterior=s.room&&s.room.roofAlpha>.005?buildingMeshes.find(m=>m.id===s.room.id):null;
  const fadedSet=new Set(faded);
  let calls=0,vertices=0;const d=mesh();for(const v of s.brokenScenery?.values()||[])if(v.x+v.w>b.left&&v.x<b.right&&v.y+v.h>b.top&&v.y<b.bottom)rubbleModel(d,v);
  if(s.room){let cached=roomBuffers.get(s.room.id);if(!cached){const rm=mesh();root.VarsInteriorArt.build(rm,s.room,{floor,box,beam,cylinder,material,hash,roomItem});cached=upload(rm);roomBuffers.set(s.room.id,cached);if(roomBuffers.size>3){const key=roomBuffers.keys().next().value;freeMesh(roomBuffers.get(key));roomBuffers.delete(key);}}batches.push(cached);}
  let nativeActors=0,fallbackActors=0;
  for(const e of s.actors)if(e.x>b.left&&e.x<b.right&&e.y>b.top&&e.y<b.bottom){
   const pose=actorAssets?.select(e);
   if(e.stumble>0&&!pose){
    const t=Math.min(1,(1.35-e.stumble)/.31,e.stumble/.51);
    fallenHuman(d,{...e,angle:(e.angle||0)+Math.PI,fall:.38*Math.max(0,t),recovering:true});continue;
   }
   if(pose){const a=e.angle||0,scale=e.boss?1.24:e.type==='brute'?1.13:1,seed=(e.visualSeed||0)%7,flash=Math.min(1,(e.flash||0)*4),tint=e.kind==='infected'?[.86+seed*.021+flash*.19,.87+seed*.012,.84+seed*.013]:e.kind==='ally'?[.91,.96,.91]:[1,1,1];batches.push({...actorBuffer(pose.first),next:pose.blend>0?actorBuffer(pose.second):null,blend:pose.blend,idle:pose.idle?actorBuffer(pose.idle):null,idleBlend:pose.idleBlend||0,groundOffset:actorAssets.groundOffset(pose)*scale,actorScale:scale,tint,transform:[e.x,e.y,Math.cos(a),Math.sin(a)]});nativeActors++;}
   else{human(d,e,e.kind);fallbackActors++;}if(e.kind==='player')actorKit(d,e);
  }
  for(const e of s.companions||[])if(e.x>b.left&&e.x<b.right&&e.y>b.top&&e.y<b.bottom)companionModel(d,e,s.clock||0);for(const t of s.helperShots||[])beam(d,[t.x,t.y,t.z||25],[t.xx,t.yy,12],.35,'#9bc7cd');
  for(const e of s.fallen||[])if(e.x>b.left&&e.x<b.right&&e.y>b.top&&e.y<b.bottom)fallenHuman(d,e);
  if(s.gate&&s.gate.x>b.left&&s.gate.x<b.right)gateGeometry(d,s.gate);if(s.helicopter){helicopterModel(d,s.helicopter,s.clock);if(s.helicopter.alt<.45){const e=s.helicopter,k=Math.max(0,1-e.alt/.45);for(let j=0;j<18;j++){const a=j*2.399+(s.clock||0)*.4,r=24+((j*13+(s.clock||0)*31)%45),x=e.x+Math.cos(a)*r,y=e.y+Math.sin(a)*r;const q=2+k*(j%3);tri(d,[x-q,y,1],[x+q,y,1],[x,y+q,1+k*2],'#928d7e');}}}for(const e of s.effects||[])if(e.x>b.left&&e.x<b.right&&e.y>b.top&&e.y<b.bottom)impactModel(d,e);
  for(const t of s.markers)if(t.x>b.left-15&&t.x<b.right+15&&t.y>b.top-15&&t.y<b.bottom+15&&t.kind!=='gate'&&t.kind!=='signal'&&t.kind!=='event'&&t.kind!=='hint')lootModel(d,t);for(const t of s.secrets||[])if(t.x>b.left&&t.x<b.right&&t.y>b.top&&t.y<b.bottom)lootModel(d,t);
  for(const t of s.shots){const dx=t.xx-t.x,dy=t.yy-t.y,q=Math.hypot(dx,dy);if(q<.01)continue;const z=t.z??15,age=1-Math.max(0,Math.min(1,(t.ttl??.1)/(t.duration??.13))),tip=Math.min(1,age*3+.25),tail=Math.max(0,tip-Math.min(.45,65/q));beam(d,[t.x+dx*tail,t.y+dy*tail,z],[t.x+dx*tip,t.y+dy*tip,z],.40,'#ead19a');if(age<.45)beam(d,[t.x,t.y,z],[t.x+dx/q*3,t.y+dy/q*3,z],1.15,'#ffdf9e');}
  if(d.v.length){gl.bindBuffer(gl.ARRAY_BUFFER,dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d.v),gl.DYNAMIC_DRAW);batches.push({buffer:dyn,count:d.v.length/10});}
  // The same geometry writes light-space depth, then camera-space depth.
  gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.viewport(0,0,1024,1024);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(sp);gl.uniform2f(sfocus,cam.x,cam.y);gl.uniform3fv(shadowSun,weatherState.sun);gl.uniform1f(shadowWind,wind);gl.uniform1f(shadowClock,s.clock||0);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.0,1.0);
  for(const m of batches){gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);gl.enableVertexAttribArray(sloc);gl.vertexAttribPointer(sloc,3,gl.FLOAT,false,40,0);gl.enableVertexAttribArray(shadowMaterial);gl.vertexAttribPointer(shadowMaterial,1,gl.FLOAT,false,40,36);transform(stransform,m);poseAttributes(m,snext,null,sblend,sscale,sground,shadowIdlePos,null,shadowIdleBlend);submit(m);}
  gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,sceneFbo);gl.viewport(0,0,W,H);gl.clearColor(.19,.23,.24,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shadowTexture);gl.uniform1i(uniform.shadowMap,0);materials.forEach((entry,i)=>{gl.activeTexture(gl.TEXTURE1+i);gl.bindTexture(gl.TEXTURE_2D,entry.texture);gl.uniform1i(uniform[['asphaltTex','brickTex','concreteTex'][i]],i+1);gl.activeTexture(gl.TEXTURE4+i);gl.bindTexture(gl.TEXTURE_2D,entry.normalTexture);gl.uniform1i(uniform[['asphaltNormal','brickNormal','concreteNormal'][i]],i+4);});
  gl.uniform1f(uniform.opacity,1);
  for(const m of batches){if(fadedSet.has(m))continue;drawBuffer(m);calls++;vertices+=m.count;}
  if(faded.length||roomExterior){
   faded.sort((a,b)=>cam.project((a.minX+a.maxX)/2,(a.minY+a.maxY)/2).depth-cam.project((b.minX+b.maxX)/2,(b.minY+b.maxY)/2).depth);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.depthMask(false);
   for(const m of faded){gl.uniform1f(uniform.opacity,fadeState.get(m.id)??.16);drawBuffer(m);calls++;vertices+=m.count;}
   if(roomExterior){gl.uniform1f(uniform.opacity,s.room.roofAlpha);drawBuffer(roomExterior);calls++;vertices+=roomExterior.count;}
   gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(uniform.opacity,1);
  }
  composite(W,H,s);
  const g=labelCanvas.getContext('2d');g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h);g.font='600 11px system-ui';g.textAlign='center';
  for(const e of s.actors){if(e.kind!=='infected'||!Number.isFinite(e.life)||e.x<b.left||e.x>b.right||e.y<b.top||e.y>b.bottom)continue;if(batches.some(m=>m.footprint&&!fadedSet.has(m)&&occludesPoint(m.footprint,{x:e.x,y:e.y,z:24})))continue;const p=cam.project(e.x,e.y,30);if(p.x<0||p.x>w||p.y<0||p.y>h)continue;const bw=e.boss?44:23;g.fillStyle='#151b1e';g.fillRect(p.x-bw/2,p.y-5,bw,3);g.fillStyle=e.boss?'#bd6552':'#bba05f';g.fillRect(p.x-bw/2,p.y-5,bw*Math.max(0,Math.min(1,e.life/Math.max(1,e.maxLife||e.life))),3);if(e.hitLabelTime>0){g.fillStyle=e.hitColor||'#f1dfc3';g.fillText(e.hitLabel||'',p.x,p.y-10);}}
  for(const t of s.markers){if(!t.label)continue;const p=cam.project(t.x,t.y,18);if(p.x<0||p.x>w||p.y<0||p.y>h)continue;g.fillStyle='#17272bdc';const tw=Math.max(52,g.measureText(t.label).width+12);g.fillRect(p.x-tw/2,p.y-15,tw,15);g.fillStyle='#e4c98e';g.fillText(t.label,p.x,p.y-4);}
  const staticBuffers=[...staticMeshes,...buildingMeshes,...breakableMeshes.values(),...Array.from(vehicleMeshes.values(),v=>v.mesh),...roomBuffers.values()];stats={version:VERSION,drawCalls:calls,vertices,staticBytes:staticBuffers.reduce((n,b)=>n+b.bytes,0),unindexedBytes:staticBuffers.reduce((n,b)=>n+b.originalBytes,0),staticMeshes:staticMeshes.length,buildings:buildingMeshes.length,depth:gl.getContextAttributes().depth,shadowMap:1024,siteStats,roadJoins,environmentStats,nativeActors,fallbackActors,actorAtlases:actorAtlases.size,actorModels:actorAssets?.getStatus()||[],actorLoadError,roomCache:roomBuffers.size,helicopter:!!s.helicopter,impactEffects:(s.effects||[]).length,companions:(s.companions||[]).length,wetness:weatherState?.wet||0,breakableProps:breakableMeshes.size,brokenProps:s.brokenScenery?.size||0,damagedVehicles:Array.from(s.vehicleDamage?.values()||[]).filter(v=>v.stage>0).length,visibleSecrets:(s.secrets||[]).filter(t=>t.x>b.left&&t.x<b.right&&t.y>b.top&&t.y<b.bottom).length,postProcessing:{active:true,width:W,height:H,depthAO:true,edgeAA:true,grain:false,poseInterpolation:true},materials:materials.map(({name,loaded,error,normalLoaded,normalError})=>({name,loaded,error,normalLoaded,normalError})),occludedBuildings:faded.map(m=>m.id),glError:gl.getError(),yaw:YAW*180/Math.PI,elevation:ELEV*180/Math.PI};
  return stats;
 }
 return {render,invalidate:clear,stats:()=>stats,dispose(){clear();gl.deleteBuffer(dyn);for(const b of actorBuffers.values()){gl.deleteBuffer(b.buffer);gl.deleteBuffer(b.index);}actorBuffers.clear();for(const b of actorAtlases.values()){gl.deleteTexture(b.texture);gl.deleteBuffer(b.uv);}actorAtlases.clear();gl.deleteProgram(program);gl.deleteProgram(sp);gl.deleteFramebuffer(shadowFbo);gl.deleteTexture(shadowTexture);for(const entry of materials){gl.deleteTexture(entry.texture);gl.deleteTexture(entry.normalTexture);}gl.deleteFramebuffer(sceneFbo);gl.deleteTexture(sceneColor);gl.deleteTexture(sceneDepth);gl.deleteProgram(post);gl.deleteVertexArray(postVao);}};
}
Object.defineProperty(root,'VarsWorldMesh',{value:Object.freeze({version:VERSION,create,camera,inverse,bounds,structureHeight,occludesPoint}),configurable:false});
})(globalThis);
