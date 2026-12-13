/* VΛRS Engine: reusable projected mesh art. Original assets, no external dependencies.
   World XY stays authoritative; Z is render-only. Each mesh is cached by the caller. */
(function(root){
  'use strict';
  const version='mesh-art-r3';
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
    }else if(detail==='membrane'||detail==='gravel'||detail==='concreteRoof'){
      const cell=detail==='concreteRoof'?38:detail==='membrane'?27:52;
      for(let x=x0+cell;x<x1;x+=cell){g.fillStyle='#18252a46';g.fillRect(x,y0,1.1,y1-y0);g.fillStyle='#c6c4ae24';g.fillRect(x+1.1,y0,.6,y1-y0);}
      if(detail!=='membrane')for(let y=y0+cell;y<y1;y+=cell){g.fillStyle='#1a262a36';g.fillRect(x0,y,x1-x0,1);}
      const count=Math.min(65,Math.ceil((x1-x0)*(y1-y0)/250));
      for(let i=0;i<count;i++){const k=hash(seed+i*227),x=x0+(k%1000)/1000*(x1-x0),y=y0+((k>>>10)%1000)/1000*(y1-y0);
        if(i%7===0){g.fillStyle=detail==='membrane'?'#25303394':'#5b534354';g.fillRect(x,y,8+k%17,4+(k>>>8)%10);}
        else{g.fillStyle=i%3?'#30363240':'#c1b69a39';g.fillRect(x,y,1+k%3,.8+(k>>>8)%2);}
      }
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
  function building(g,b,x){
    const {y,w,h,z,id,style}=b,seed=hash(id*371),zone=b.zone||1,name=b.name||'';
    const institutional=zone===4||/Поликлиника|Аптека|Медпункт|Школа|Больниц/i.test(name),industrial=zone===3||zone===6||zone===7,commercial=zone===5||style===3;
    const roofDetail=style===0?(zone===8?'gravel':'membrane'):institutional?'concreteRoof':industrial&&style!==3?'roof':commercial?'membrane':style===2?'roof':'concreteRoof';
    const wall=institutional?{base:'#a1a79c',rust:'#827562',shadow:'#465550'}:zone===9?palettes.olive:style===0?[palettes.brick,{base:'#98917e',rust:'#796f5d',shadow:'#484b45'},{base:'#7e8b86',rust:'#726452',shadow:'#3d514e'}][seed%3]:commercial?{base:'#82918c',rust:'#746758',shadow:'#465550'}:palettes.concrete;
    const roof=roofDetail==='roof'?zone===6?palettes.red:palettes.steel:roofDetail==='membrane'?{base:commercial?'#686e6a':'#555c59',rust:'#81745d',shadow:'#303d3e'}:roofDetail==='gravel'?{base:'#858074',rust:'#73684f',shadow:'#43443d'}:palettes.concrete;
    g.save();face(g,[[x,y,0],[x,y,z],[x,y+h,z],[x,y+h,0]],wall,seed,'brick');face(g,[[x,y+h,0],[x,y+h,z],[x+w,y+h,z],[x+w,y+h,0]],wall,seed+1,'brick');face(g,[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],roof,seed+2,roofDetail);
    const rowCount=style===0?Math.max(2,Math.floor(z/24)):style===3?Math.max(1,Math.floor(z/25)):1,n=Math.max(1,Math.floor((w-12)/(style===0?24:style===3?31:43))),step=(w-12)/n;
    for(let j=0;j<rowCount;j++)for(let i=0;i<n;i++){
      const xx=x+6+i*step+step*.18,ww=step*.62,zz=style===0||style===3?(j+.25)*z/rowCount:2,hh=style===0||style===3?z/rowCount*.50:z*.55;
      const glass=style===0||style===3,k=hash(seed+i*71+j*313),mat=glass?{base:k%7===0?'#9a8b65':'#354b51',rust:'#5b6866',shadow:'#1c272a'}:palettes.steel;
      face(g,[[xx,y+h+.15,zz],[xx,y+h+.15,zz+hh],[xx+ww,y+h+.15,zz+hh],[xx+ww,y+h+.15,zz]],mat,k);
      const p=project(xx,y+h+.3,zz),q=project(xx+ww,y+h+.3,zz);g.strokeStyle='#9c9e8b';g.lineWidth=.7;g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke();
      if(glass&&k%6===0){const a=project(xx,y+h+.4,zz+hh),c=project(xx+ww,y+h+.4,zz);g.strokeStyle='#b3c2bc77';g.lineWidth=.65;g.beginPath();g.moveTo(...a);g.lineTo((a[0]+c[0])*.5+2,(a[1]+c[1])*.5);g.lineTo(...c);g.stroke();}
      if(glass&&k%13===0){const a=project(xx-2,y+h+.6,zz+hh),c=project(xx+ww+2,y+h+.6,zz);g.fillStyle='#302b2455';g.fillRect(a[0]-2,a[1]-1,Math.max(3,c[0]-a[0]+4),Math.max(3,c[1]-a[1]+2));}
    }
    if(roofDetail!=='roof'&&w>50&&h>35){const corners=[[x+2,y+2],[x+w-2,y+2],[x+w-2,y+h-2],[x+2,y+h-2]];
      for(let i=0;i<4;i++){const a=corners[i],c=corners[(i+1)%4];face(g,[[...a,z],[...a,z+3],[...c,z+3],[...c,z]],wall,seed+i);}
    }
    if(style===0||style===3){for(const f of [.24,.72])cuboid(g,x+w*f-5,y+h*.28,Math.min(15,w*.15),Math.min(12,h*.2),z,z+6,palettes.concrete,seed+Math.round(f*100));}
    else{for(let i=0;i<Math.max(1,Math.floor(w/90));i++)cuboid(g,x+12+i*75,y+h*.3,20,12,z,z+5,palettes.steel,seed+i);}
    if(b.enterable){const dx=Math.max(x+3,Math.min(x+w-13,x+(b.door.x-b.x)-5));face(g,[[dx,y+h+.5,0],[dx,y+h+.5,Math.min(16,z*.8)],[dx+10,y+h+.5,Math.min(16,z*.8)],[dx+10,y+h+.5,0]],{base:'#283237',rust:'#6d6454',shadow:'#172024'},seed);}
    g.restore();return true;
  }
  function tube(g,x,y,z0,z1,rx,ry,m,seed,inner=0){
    const N=16,rings=[z0,z1].map(z=>Array.from({length:N},(_,i)=>[x+Math.cos(i*Math.PI*2/N)*rx,y+Math.sin(i*Math.PI*2/N)*ry,z]));
    for(let i=0;i<N;i++){const j=(i+1)%N;if(Math.sin((i+.5)*Math.PI*2/N)>=0||Math.cos((i+.5)*Math.PI*2/N)<-.5)face(g,[rings[0][i],rings[1][i],rings[1][j],rings[0][j]],m,seed+i);}
    if(inner>0){for(let i=0;i<N;i++){const j=(i+1)%N,a=rings[1][i],b=rings[1][j],p=[x+(a[0]-x)*inner,y+(a[1]-y)*inner,z1],q=[x+(b[0]-x)*inner,y+(b[1]-y)*inner,z1];face(g,[a,b,q,p],m,seed+i);}}
    else face(g,rings[1],m,seed);
  }
  function workshop(g,o){
    const {x,y,w,h,k}=o,seed=hash(x*77+y*39),metal=palettes.steel,dark={base:'#37464a',rust:'#665846',shadow:'#18242a'},rubber={base:'#34383a',rust:'#514b41',shadow:'#171d20'};
    if(!['tires','tireMachine','compressor','engine','toolbox','workbench'].includes(k))return false;
    g.save();
    if(k==='tires'){for(let i=0;i<3;i++)tube(g,x+w*.5,y+h*.58,i*3,(i+1)*3,w*.43,h*.38,rubber,seed+i,.48);}
    else if(k==='tireMachine'){cuboid(g,x+2,y+3,w-4,h-6,0,8,palettes.red,seed);tube(g,x+w*.5,y+h*.51,8,10,w*.33,h*.31,metal,seed+3,.36);cuboid(g,x+w-7,y+2,4,h*.46,0,19,metal,seed+4);cuboid(g,x+w*.45,y+3,w*.43,4,17,20,dark,seed+5);}
    else if(k==='compressor'){cuboid(g,x+3,y+h*.35,w-6,h*.54,0,7,palettes.red,seed);tube(g,x+w*.52,y+h*.57,4,10,w*.4,h*.29,palettes.red,seed);cuboid(g,x+w*.34,y+3,w*.39,h*.34,9,15,dark,seed+4);tube(g,x+w*.68,y+h*.18,15,16,2.4,2.4,palettes.zinc,seed+5);}
    else if(k==='engine'){cuboid(g,x+3,y+4,w-6,h-8,0,5,dark,seed);cuboid(g,x+5,y+6,w-10,h-12,5,12,metal,seed+1);for(let i=0;i<4;i++)tube(g,x+7+i*(w-14)/3,y+h*.48,12,15,2,3,dark,seed+i,.55);}
    else if(k==='toolbox'){cuboid(g,x,y,w,h,0,13,palettes.red,seed);for(let i=1;i<=4;i++){const p=project(x+w*.2,y+h,i*2.4),q=project(x+w*.8,y+h,i*2.4);g.strokeStyle='#b5b0a0';g.lineWidth=.9;g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke();}}
    else{for(const xx of [x+2,x+w-5])cuboid(g,xx,y+2,3,h-4,0,9,dark,seed);cuboid(g,x,y,w,h,9,12,{base:'#8b7658',rust:'#73543a',shadow:'#493d31'},seed);cuboid(g,x+3,y+3,8,7,12,16,metal,seed+1);for(let i=0;i<3;i++)cuboid(g,x+w*.42+i*4,y+h*.43,2,5,12,13,palettes.zinc,seed+i);}
    g.restore();return true;
  }
  root.VarsMeshArt=Object.freeze({version,project,garage,building,workshop,palettes});
})(globalThis);
