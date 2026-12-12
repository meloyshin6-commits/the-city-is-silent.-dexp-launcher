/* VΛRS Engine: reusable projected mesh art. Original assets, no external dependencies.
   World XY stays authoritative; Z is render-only. Each mesh is cached by the caller. */
(function(root){
  'use strict';
  const version='mesh-art-r1';
  const palettes={
    steel:{base:'#65757a',rust:'#866448',shadow:'#26383e'},
    brick:{base:'#806c59',rust:'#614a3d',shadow:'#443c36'},
    zinc:{base:'#92958a',rust:'#82664e',shadow:'#445256'},
    concrete:{base:'#88877a',rust:'#786b59',shadow:'#4c514e'},
    olive:{base:'#71795c',rust:'#88774e',shadow:'#35463b'},
    red:{base:'#85574a',rust:'#997651',shadow:'#473b38'}
  };
  const hash=n=>{n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0;};
  const mix=(hex,f)=>{const n=parseInt(hex.slice(1),16);return 'rgb('+[n>>16&255,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f)))).join(',')+')';};
  const project=(x,y,z)=>[x+z*.2,y-z*.56];
  function path(g,pts){g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);g.closePath();}
  function face(g,vertices,mat,seed,detail=''){
    const p=vertices.map(v=>project(...v)),a=vertices[0],b=vertices[1],c=vertices[2];
    const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)||1;
    const light=.60+.40*Math.max(0,(-n[0]*.35-n[1]*.45+n[2]*.82)/len);
    const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    if(x1-x0<.1||y1-y0<.1)return;
    g.save();path(g,p);g.clip();
    const grad=g.createLinearGradient(x0,y0,x1,y1);grad.addColorStop(0,mix(mat.base,light*1.15));grad.addColorStop(.48,mix(mat.base,light));grad.addColorStop(1,mix(mat.base,light*.77));g.fillStyle=grad;g.fillRect(x0,y0,x1-x0,y1-y0);
    if(detail==='roof'){
      for(let x=x0+4;x<x1;x+=5){g.fillStyle='#12242b42';g.fillRect(x,y0,.9,y1-y0);g.fillStyle='#d6c8a72b';g.fillRect(x+1,y0,.6,y1-y0);}
      for(let i=0;i<Math.min(32,Math.ceil((x1-x0)*(y1-y0)/350));i++){const k=hash(seed+i*199),x=x0+(k%1000)/1000*(x1-x0),y=y0+((k>>>10)%1000)/1000*(y1-y0),r=3+k%12;const rg=g.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,mat.rust+'70');rg.addColorStop(1,mat.rust+'00');g.fillStyle=rg;g.fillRect(x-r,y-r,r*2,r*2);}
    }else if(detail==='brick'){
      for(let y=y0+3;y<y1;y+=3.2){g.fillStyle='#252b2b5c';g.fillRect(x0,y,x1-x0,.55);for(let x=x0+(Math.floor(y/3.2)%2)*3.5;x<x1;x+=7){g.fillRect(x,y,.45,3.2);}}
    }
    g.restore();path(g,p);g.strokeStyle='#15232865';g.lineWidth=.65;g.stroke();
  }
  function cuboid(g,x,y,w,h,z0,z1,m,seed,detail=''){
    const a=[x,y,z1],b=[x+w,y,z1],c=[x+w,y+h,z1],d=[x,y+h,z1];
    face(g,[[x,y,z0],a,d,[x,y+h,z0]],m,seed,'');
    face(g,[[x,y+h,z0],d,c,[x+w,y+h,z0]],m,seed,'');
    face(g,[a,b,c,d],m,seed,detail);
  }
  function garage(g,b,x){
    const {y,w,h,z,id}=b,seed=hash(id*371),kind=b.style===1?3:id%3,wall=kind===1?palettes.brick:palettes.concrete,roof=[palettes.steel,palettes.zinc,palettes.red,palettes.zinc][kind];
    const e=z*.72, ridge=z, mid=y+h*.46, a=[x,y,e],bb=[x+w,y,e],c=[x+w,y+h,e],d=[x,y+h,e],r=[x,mid,ridge],rr=[x+w,mid,ridge];
    g.save();g.fillStyle='#0a141e36';path(g,[[x,y],[x+w,y],[x+w+z*.7,y+z*.4],[x+w+z*.7,y+h+z*.4],[x+z*.7,y+h+z*.4],[x,y+h]]);g.fill();
    face(g,[[x,y,0],a,r,d,[x,y+h,0]],wall,seed,'brick');
    face(g,[[x,y+h,0],d,c,[x+w,y+h,0]],wall,seed+1,'brick');
    const n=Math.max(1,Math.floor((w-8)/(kind===3?58:35))),step=(w-8)/n,doorZ=e*.82;
    for(let i=0;i<n;i++){const xx=x+4+i*step,ww=step-4,k=hash(seed+i*73),m=[palettes.steel,palettes.olive,palettes.red,palettes.zinc][k%4],p0=project(xx,y+h,0),p1=project(xx+ww,y+h,doorZ);
      face(g,[[xx,y+h,.8],[xx,y+h,doorZ],[xx+ww,y+h,doorZ],[xx+ww,y+h,.8]],m,k,'');
      g.save();const corners=[[xx,y+h,.8],[xx,y+h,doorZ],[xx+ww,y+h,doorZ],[xx+ww,y+h,.8]].map(v=>project(...v));path(g,corners);g.clip();const x0=p0[0],x1=p1[0],y0=p1[1],y1=p0[1];
      for(let yy=y0+2;yy<y1;yy+=2.8){g.fillStyle='#15282d70';g.fillRect(x0,yy,x1-x0,.55);g.fillStyle='#d9d6bb32';g.fillRect(x0,yy+.65,x1-x0,.5);}
      const grad=g.createLinearGradient(0,y0,0,y1);grad.addColorStop(0,'#07171ed0');grad.addColorStop(.28,'#07171e00');grad.addColorStop(1,'#07171e80');g.fillStyle=grad;g.fillRect(x0,y0,x1-x0,y1-y0);
      g.fillStyle='#c1b38c';g.fillRect(x0+ww*.52,y1-4,2.5,1.2);g.restore();
    }
    face(g,[a,bb,rr,r],roof,seed+2,'roof');face(g,[r,rr,c,d],roof,seed+3,'roof');
    const p=project(...r),q=project(...rr);g.strokeStyle='#d5c6a88c';g.lineWidth=1.3;g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke();
    if(kind===3){for(let i=0;i<3;i++){const xx=x+w*(.2+i*.25),yy=y+h*.19;cuboid(g,xx,yy,Math.min(w*.12,15),10,e+(ridge-e)*.4,Math.min(z+8,e+13),palettes.steel,seed+i);}}
    g.restore();
  }
  root.VarsMeshArt=Object.freeze({version,project,garage,palettes});
})(globalThis);
