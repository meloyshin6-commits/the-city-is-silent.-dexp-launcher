/* Experimental graphics migration: weather only, legacy renderer remains authoritative. */
(() => {
  'use strict';
  const enabled = new URLSearchParams(location.search).get('renderer') === 'pixi';
  let status = enabled ? 'loading' : 'disabled', frames = 0, reason = '', app = null, drops = [], w = 0, h = 0;
  const stats = () => ({enabled,status,frames,reason,version:globalThis.PIXI?.VERSION ?? null});
  function fail(error) {
    status = 'fallback'; reason = String(error?.message || error);
    try { app?.destroy({removeView:true},{children:true}); } catch {}
    app = null; drops = [];
  }
  async function init() {
    try {
      if (!globalThis.PIXI) await new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = new URL('pixi.min.js', document.currentScript?.src || new URL('visual-lab/0.4.30/engine/pixi-effects.js', document.baseURI)).href;
        script.onload = resolve; script.onerror = () => reject(new Error('Local PixiJS bundle unavailable'));
        document.head.appendChild(script);
      });
      const P = globalThis.PIXI;
      if (P.VERSION !== '8.16.0') throw new Error('Unexpected PixiJS version');
      app = new P.Application();
      await app.init({width:1,height:1,preference:'webgl',autoStart:false,sharedTicker:false,backgroundAlpha:0,antialias:true,preserveDrawingBuffer:true,resolution:1});
      app.stop();
      if (!(app.renderer instanceof P.WebGLRenderer)) throw new Error('WebGL unavailable');
      app.canvas.addEventListener('webglcontextlost', () => fail('WebGL context lost'), {once:true});
      for (let i=0;i<42;i++) {
        const s = new P.Sprite(P.Texture.WHITE);
        s.anchor.set(0,.5); s.width = Math.hypot(4,10); s.height = .65; s.rotation = Math.atan2(10,-4);
        app.stage.addChild(s); drops.push(s);
      }
      status = 'ready';
    } catch(e) { fail(e); }
  }
  function rain(ctx,width,height,time,night) {
    if (status !== 'ready' || !width || !height) return false;
    try {
      const nw = Math.ceil(width), nh = Math.ceil(height);
      if (nw !== w || nh !== h) { app.renderer.resize(nw,nh); w=nw; h=nh; }
      for (let i=0;i<drops.length;i++) {
        const s=drops[i]; s.position.set((i*173+time*132)%width,(i*109+time*260)%height);
        s.tint=0xa6bbc7; s.alpha=night?42/255:25/255;
      }
      app.render();
      ctx.drawImage(app.canvas,0,0,width,height);
      frames++; return true;
    } catch(e) { fail(e); return false; }
  }
  globalThis.VarsPixiEffects = Object.freeze({rain,stats});
  if(enabled) void init();
})();
