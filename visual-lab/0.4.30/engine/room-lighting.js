/* Cached, independent Canvas2D room light layers. No map or collision changes. */
(function(root){'use strict';
const cache=new Map(),LIMIT=8;
let builds=0,draws=0;
function paint(c,t,layer){
 c.save();c.beginPath();c.rect(-125,-80,250,165);c.clip();
 if(layer==='ambient'){const g=c.createRadialGradient(0,-29,18,0,-29,154);g.addColorStop(0,'#101a2000');g.addColorStop(.55,'#101a2018');g.addColorStop(1,'#080e185f');c.fillStyle=g;c.fillRect(-125,-80,250,165);}
 else if(layer==='lamp'){const g=c.createRadialGradient(0,-42,5,0,-42,87);g.addColorStop(0,t.pool+'32');g.addColorStop(.42,t.pool+'13');g.addColorStop(1,t.pool+'00');c.fillStyle=g;c.fillRect(-94,-80,188,128);}
 else{const g=c.createLinearGradient(0,-80,0,-20);g.addColorStop(0,t.light+'28');g.addColorStop(1,t.light+'00');c.fillStyle=g;c.beginPath();c.moveTo(-19,-80);c.lineTo(19,-80);c.lineTo(55,-20);c.lineTo(-55,-20);c.closePath();c.fill();}
 c.restore();
}
function get(t){const key=t.pool+':'+t.light;if(cache.has(key))return cache.get(key);
 const q=2, layers=['ambient','lamp','beam'].map(kind=>{const c=document.createElement('canvas');c.width=250*q;c.height=165*q;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas2D unavailable');ctx.setTransform(q,0,0,q,125*q,80*q);paint(ctx,t,kind);return c;});
 cache.set(key,layers);builds++;while(cache.size>LIMIT)cache.delete(cache.keys().next().value);return layers;
}
function draw(ctx,t,flicker){let layers;try{layers=get(t);}catch{return false;}
 ctx.save();try{ctx.drawImage(layers[0],-125,-80,250,165);ctx.globalAlpha=flicker;ctx.drawImage(layers[1],-125,-80,250,165);ctx.globalAlpha=1;ctx.drawImage(layers[2],-125,-80,250,165);draws++;}finally{ctx.restore();}return true;
}
// Cache street lamp glow at a fixed world-space resolution, retaining gradient falloffs.
let streetSprite=null,streetBuilds=0,streetDraws=0;
function streetLamp(ctx,sx,sy,gy,scale){
 if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(sx)||!Number.isFinite(sy)||!Number.isFinite(gy))return false;
 try{
  if(!streetSprite){const q=3,c=document.createElement('canvas');c.width=84*q;c.height=84*q;const p=c.getContext('2d');if(!p)return false;p.setTransform(q,0,0,q,42*q,42*q);
   const g=p.createRadialGradient(0,0,0,0,0,42);g.addColorStop(0,'#e9ad5b42');g.addColorStop(.4,'#c38b3b22');g.addColorStop(1,'#c38b3b00');p.fillStyle=g;p.fillRect(-42,-42,84,84);
   const bulb=document.createElement('canvas');bulb.width=24*q;bulb.height=24*q;const x=bulb.getContext('2d');if(!x)return false;x.setTransform(q,0,0,q,12*q,12*q);const h=x.createRadialGradient(0,0,0,0,0,12);h.addColorStop(0,'#ffe7b5b0');h.addColorStop(.25,'#ffbd665a');h.addColorStop(1,'#ffbd6600');x.fillStyle=h;x.fillRect(-12,-12,24,24);streetSprite={pool:c,bulb};streetBuilds++;
  }
  ctx.drawImage(streetSprite.bulb,sx-12*scale,sy-12*scale,24*scale,24*scale);ctx.drawImage(streetSprite.pool,sx-42*scale,gy-42*.34*scale,84*scale,84*.34*scale);streetDraws++;return true;
 }catch{return false;}
}
root.VarsRoomLighting=Object.freeze({draw,streetLamp,stats:()=>({builds,draws,cachedThemes:cache.size,streetBuilds,streetDraws})});
})(globalThis);
