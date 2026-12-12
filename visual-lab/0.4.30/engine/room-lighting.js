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
root.VarsRoomLighting=Object.freeze({draw,stats:()=>({builds,draws,cachedThemes:cache.size})});
})(globalThis);
