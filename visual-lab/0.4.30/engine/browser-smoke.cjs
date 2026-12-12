'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../../..'),engine=process.argv[2]||'chromium',pixi=process.argv[3]==='pixi';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.zip':'application/zip','.mp3':'audio/mpeg','.mp4':'video/mp4','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');const f=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+path.sep))throw Error('bad path');const data=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
(async()=>{let browser;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;browser=await ({chromium,webkit}[engine]).launch({headless:true,...(pixi&&engine==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});const dir=path.resolve('engine-smoke-'+engine+(pixi?'-pixi':''));await fs.mkdir(dir,{recursive:true});
const report=[];for(const level of (pixi?[1,11,21,31,41,51,61,71,81,91]:[1,11,21,31,41,51,61,71,81,91])){
 const context=await browser.newContext({viewport:{width:932,height:430},deviceScaleFactor:2,hasTouch:true,isMobile:true,locale:'ru-RU'});const page=await context.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('data:')||r.request().url().startsWith('blob:')?r.continue():r.abort());
 await page.addInitScript(()=>{localStorage.setItem('vars-preview-040-intro-seen','1');localStorage.setItem('vars-city-campaign-test-0430',JSON.stringify({nickname:'Engine QA',nicknameChosen:true,language:'ru',graphics:'normal',music:false,sfx:false,vibration:false}));});
 try{await page.goto(origin+'/visual-lab/0.4.30/index.html'+(pixi?'?renderer=pixi':''),{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof window.VarsEngineDiagnostics==='function',{timeout:10000});
 await page.getByRole('button',{name:'Режим разработчика',exact:true}).first().click({timeout:10000});
 await page.getByLabel('Выбрать тестовый уровень').selectOption(String(level));await page.getByRole('button',{name:'Запустить выбранный уровень',exact:true}).click();
 await page.waitForFunction(n=>{const d=window.VarsEngineDiagnostics?.();return d?.playing&&d.level===n&&d.renderedFrames>=40;},level,{timeout:20000});
 if(pixi)await page.waitForFunction(()=>{const p=window.VarsEngineDiagnostics()?.pixi;return p?.status==='ready'&&p.frames>=30;},null,{timeout:20000});
 const d=await page.evaluate(()=>window.VarsEngineDiagnostics());if(pixi){assert.equal(d.pixi.version,'8.16.0');assert.ok(d.pixi.frames>=30);}else assert.equal(d.pixi.status,'disabled');assert.equal(d.version,'1.0.0-test');assert.ok(d.geometryCount>0);assert.ok(d.canvasWidth>0&&d.canvasHeight>0);assert.deepEqual(errors,[]);await page.screenshot({path:path.join(dir,'level-'+level+'.png')});report.push({level,...d,errors});console.log(JSON.stringify(report.at(-1)));}catch(e){console.error('LEVEL',level,errors);await page.screenshot({path:path.join(dir,'failure-'+level+'.png')}).catch(()=>{});throw e;}finally{await context.close();}
 }
 await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));}finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
