// Test-only interior assets. Coordinates come from the same fixtures as navigation.
(function(root){
'use strict';
const finishes={
 pharmacy:['#96aaa2','#477976','#bcc9be'],medical:['#96aaa2','#477976','#bcc9be'],
 apartment:['#896c50','#806151','#cbb895'],office:['#767872','#536374','#c6beb0'],
 industrial:['#616663','#42615a','#a8a699'],storage:['#817967','#715848','#bcb29b'],
 garage:['#575c59','#46575c','#a59d89']
};
const aliases={medicalCabinet:'cabinet',fridge:'cabinet',counter:'desk',radioDesk:'desk',locker:'cabinet',pallet:'crate'};
function canvas(ctx,o){
 const {x,y,w,h,k}=o;
 if(!aliases[k])return;
 ctx.save();ctx.translate(x+2,y-5);ctx.fillStyle='#293433';
 if(k==='pallet'){
  for(let j=1;j<5;j++)ctx.fillRect(0,h*j/5,w,.9);
 }else if(k==='radioDesk'||k==='counter'){
  ctx.fillRect(3,3,w*.48,h*.5);ctx.fillStyle='#acbca4';ctx.fillRect(5,5,w*.27,3);
  ctx.fillStyle='#524f40';for(let j=1;j<4;j++)ctx.fillRect(w*.65,j*h*.19,w*.2,1);
 }else{
  ctx.fillRect(w*.5,0,1,h);ctx.fillRect(w*.32,h*.55,w*.34,1.5);
  if(k==='medicalCabinet'){ctx.fillStyle='#ab5043';ctx.fillRect(4,7,10,3);ctx.fillRect(7,4,3,9);}
  if(k==='locker')for(let i=0;i<3;i++)ctx.fillRect(3,3+i*2,w*.3,1);
 }
 ctx.restore();
}
// Floor-mounted machine tools. All supporting feet stay in the authored footprint.
function machine(m,o,{box,beam,cylinder,floor}){
 const {x,y,w,h,kind}=o,iron='#3f544e',edge='#798f82',steel='#adb5a8',dark='#313936';
 const block=(u,v,a,b,z,H,c)=>box(m,x+w*u,y+h*v,w*a,h*b,z,H,c);
 const shaft=(a,b,r,c)=>beam(m,[x+w*a[0],y+h*a[1],a[2]],[x+w*b[0],y+h*b[1],b[2]],r,c);
 block(.01,.04,.98,.92,.28,.8,dark);
 for(const u of [.05,.69]){
  block(u,.12,.26,.74,1,9,iron);
  block(u+.03,.86,.20,.02,2,6,edge);
  for(let i=0;i<4;i++)block(u+.07,.89,.12,.01,3+i,.32,dark);
 }
 block(.025,.09,.95,.82,10,1.4,edge);
 if(kind==='lathe'){
  for(const v of [.31,.66])shaft([.08,v,12],[.93,v,12],1.4,steel);
  block(.04,.14,.21,.64,11,10,iron);
  block(.76,.26,.16,.46,12,7,edge);
  shaft([.22,.5,17],[.79,.5,17],2,steel);
  shaft([.25,.5,17],[.32,.5,17],5,dark);
  block(.52,.17,.14,.65,12,2.2,iron);
  cylinder(m,x+w*.59,y+h*.68,1.8,14,3,steel,10);
  for(const v of [.08,.91])shaft([.03,v,11],[.96,v,11],.8,dark);
 }else{
  for(const u of [.12,.88])for(const v of [.19,.78])cylinder(m,x+w*u,y+h*v,1.4,11,19,steel,10);
  block(.04,.08,.92,.83,28,4,iron);
  cylinder(m,x+w*.5,y+h*.5,Math.min(w,h)*.16,19,15,edge,14);
  block(.23,.22,.54,.56,17,2,dark);
  for(let i=0;i<6;i++)block(.24+i*.09,.78,.045,.025,17,2,'#cf9d43');
 }
}
function build(m,room,api){
 const {floor,box,beam,cylinder,material,hash,roomItem}=api;
 const {b,items,theme}=room,{x,y,w,h}=b,seed=hash(b.id*109);
 const [base,band,plaster]=finishes[theme]||finishes.garage;
 const factory=theme==='industrial',home=theme==='apartment',medical=theme==='pharmacy'||theme==='medical';
 const H=factory?33:21;
 material(m,3,()=>floor(m,x,y,w,h,.1,base));
 const pitch=home?6:factory?32:13;
 for(let j=1;j*pitch<h;j++){
  const v=y+j*pitch;
  floor(m,x,v,w,.34,.16,home?'#584836':'#59625f');
  if(home)for(let u=x+5+hash(seed+j)%35;u<x+w;u+=42)floor(m,u,v,.38,Math.min(pitch,h-j*pitch),.17,'#544839');
 }
 if(!home)for(let u=pitch;u<w;u+=pitch)floor(m,x+u,y,.36,h,.17,'#5f6762');
 // Section cut at the entrance. Keep the outer sill and rear window bays.
 for(const [u,v,W,D] of [[x,y,w,2],[x,y,2,h],[x+w-2,y,2,h]]){
  box(m,u,v,W,D,0,H*.42,band);box(m,u,v,W,D,H*.42,H*.58,plaster);
  box(m,u-.2,v-.2,W+.4,D+.4,H,.5,'#74786d');
 }
 const gap=Math.min(w*.30,Math.max(3,19*room.sx)),mid=b.door.x;
 box(m,x,y+h-2,mid-gap-x,2,0,4,band);box(m,mid+gap,y+h-2,x+w-mid-gap,2,0,4,band);
 floor(m,mid-gap,y+h-3,gap*2,3,.25,'#aca892');
 const bays=Math.max(1,Math.floor(w/(factory?34:49))),step=(w-6)/bays;
 for(let i=0;i<bays;i++){
  const u=x+3+i*step,l=step*.66,a=u+step*.17;
  material(m,4,()=>box(m,a,y+2,l,.45,H*.48,H*.43,'#69828a'));
  box(m,a-1,y+2,l+2,2,H*.46,.8,'#ccc9b7');
  for(const f of [0,.5,1])box(m,a+l*f,y+2.5,.6,.6,H*.48,H*.43,'#424c49');
  box(m,a,y+2.5,l,.6,H*.72,.55,'#46504f');
  if(factory){
   box(m,u,y+2,2,2,0,H,'#655c4d');
   beam(m,[u,y+3,H*.65],[u+step*.33,y+3,H],1,'#625947');
  }
 }
 if(factory){
  // Truss travels along the back bay, leaving the playable aisle visible.
  const rail=y+h*.175,span=(w-6)/Math.max(4,Math.floor(w/16));
  for(const z of [35,41])beam(m,[x+3,rail,z],[x+w-3,rail,z],1.5,'#9b7042');
  for(let i=0;i<Math.round((w-6)/span);i++){
   const u=x+3+i*span;
   beam(m,[u,rail,i%2?41:35],[u+span,rail,i%2?35:41],.85,'#8a683f');
  }
  for(const u of [x+2,x+w-2])box(m,u-1,rail-1,2,2,0,41,'#5e6259');
  const hook=x+w*(.25+(seed%40)/100);
  box(m,hook-5,rail-3,10,6,33,5,'#aa793e');
  for(const u of [hook-1,hook+1])beam(m,[u,rail,33],[hook,rail,23],.38,'#343a39');
  beam(m,[hook,rail,23],[hook+1.7,rail,24],.7,'#4e5553');
  for(const z of [20,24])beam(m,[x+2,y+4,z],[x+w-2,y+4,z],1.35,'#946045');
  for(const d of [-1,1])for(let i=0;i<8;i++)floor(m,x+w/2+d*w*.16,y+h*(.12+i*.1),1.3,h*.062,.24,'#c19b4f');
 }
 for(const o of items){
  const {x:u,y:v,w:a,h:d,kind:k}=o;
  if(k==='partition'){
   box(m,u,v,a,d,0,7,band);box(m,u,v,a,d,7,10,plaster);box(m,u,v,a,d,17,1,'#69685e');
   box(m,u<x+w/2?u+a-1:u,v,1,d,0,18,'#64584a');continue;
  }
  if(k==='press'||k==='lathe'){machine(m,o,api);continue;}
  roomItem(m,o);
  if(k==='shelf'||k==='cabinet'){
   for(const z of [2.2,16.2])for(let j=0;j<5;j++){
    const n=hash(seed+Math.round(u*31+v)+j*23+z*17);if(n%5===0)continue;
    const c=medical?['#ccd2c2','#74a399','#ba8361']:['#ad956c','#748077','#9c765b'];
    box(m,u+a*(.09+.16*j),v+d*.58,a*.13,d*.33,z,1.4+n%3,c[n%3]);
   }
  }else if(k==='desk'||k==='counter'||k==='table'){
   const top=k==='counter'?9.81:11.01;
   box(m,u+a*.14,v+d*.35,a*.25,d*.38,top,.32,'#d3c9ac');
   cylinder(m,u+a*.79,v+d*.64,Math.min(1.3,a*.08),top,2.3,'#9a7864',9);
   if(medical||k==='counter'){box(m,u+a*.52,v+d*.14,a*.28,d*.25,top,2,'#475552');box(m,u+a*.52,v+d*.16,a*.28,1,top+2,3,'#778783');}

  }
 }
}
root.VarsInteriorArt={aliases,canvas,build};
})(globalThis);
