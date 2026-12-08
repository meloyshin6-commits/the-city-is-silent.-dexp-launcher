import fs from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const shard=Number(process.env.CAMPAIGN_SHARD||0);
const base='http://127.0.0.1:8765/';
const html=fs.readFileSync('reborn-clean/index.html','utf8');
const adapter=`
window.__runCampaignTest=()=>{
  const check=(v,m)=>{if(!v)throw Error('Level '+level+': '+m)};
  const phases=[],visited=new Set();
  const advance=(dt=.05)=>{check(running,'simulation stopped unexpectedly: '+phase);tick(dt);updateFallen(dt);if(!visited.has(phase)){visited.add(phase);phases.push(phase)}};
  const killAll=()=>{const before=fieldXP;for(const e of [...enemies])hurtEnemy(e,e.hp+1);refreshRaidProgress();if(fieldXP>before){check($('gameRank').textContent.includes('добыто +'),'pending experience not visible');check(profile.xp===oldXp,'pending experience credited early')}check(fallen.length<=2,'visual actor limit exceeded');check(fallen.every(f=>!enemies.includes(f.actor)),'defeated actor remains in combat');};
  const clearPoint=pos=>{check(!blocked(pos.x,pos.z),'blocked objective '+pos.x+','+pos.z);player.root.position.copy(pos);advance()};
  const oldCoins=profile.coins,oldXp=profile.xp;
  running=true;beginFlight('landing');for(let i=0;i<65;i++)advance();
  check(phase==='supplies','landing did not end');
  check(exterior.visible,'exterior hidden after landing');
  check(courtyards.length>=2,'not enough accessible side courts');
  for(const court of courtyards){
    const z=Math.round((court.minZ+court.maxZ)/2),x=court.side*18;
    check(!blocked(x,z),'court not walkable');
    const path=route(new T.Vector3(0,0,z),new T.Vector3(x,0,z));
    check(path.length>0&&path[path.length-1].distanceTo(new T.Vector3(x,0,z))<.1,'AI cannot reach courtyard');
    check(path.every(p=>!blocked(p.x,p.z)),'AI crossed a solid boundary');
    check(blocked(court.side*20,z),'outer courtyard wall not enforced');
  }
  check(blocked(0,53),'operation boundary missing');

  clearPoint(supplies.position);check(phase==='fight','supplies did not start objective');
  let loops=0;
  while(phase==='fight'&&loops++<100){
    killAll();
    if(taskKind==='loot'&&roomLoot<2){
      const doors=roomDoors.filter(d=>!d.looted&&!blocked(d.x,d.z));
      check(doors.length>0,'no reachable building');
      clearPoint(new T.Vector3(doors[0].x,0,doors[0].z));
      roomCooldown=0;advance();check(room,'automatic building entry failed');check(!exterior.visible,'exterior rendered through interior');
      killAll();clearPoint(room.cache.position);check(room.door.looted,'cache not acquired');
      player.root.position.set(80,0,4.6);roomCooldown=0;advance();check(!room,'automatic building exit failed');check(exterior.visible,'exterior not restored after leaving building');
      for(let j=0;j<20;j++)advance();check(!room,'building re-entered without leaving doorway');
    }else if(objectives.length){
      for(const g of [...objectives])if(objectives.includes(g))clearPoint(g.position);
    }
    for(let i=0;i<25&&phase==='fight';i++)advance();
  }
  check(phase==='gate','objective stalled: '+taskKind+' kills='+kills+' samples='+samples+' rooms='+roomLoot+' wave='+wave);
  clearPoint(safePosition(0,gateZ+5));check(gateActive,'gate did not activate');
  for(let i=0;i<20&&phase==='gate';i++){killAll();advance()}
  check(phase==='evac'&&gateOpen&&bossDefeated,'gate or boss stalled');
  if(ally){check(ally.following,'rescue not registered');ally.root.position.copy(evac.position)}
  if(sideAlly?.following)sideAlly.root.position.copy(evac.position);
  clearPoint(evac.position);check(flightMode==='departure','evac did not start');
  for(let i=0;i<70&&running;i++)advance();
  check(!running,'extraction did not finish');check(fallen.length===0,'defeated actors not cleared after mission');
  if(cfg.boss){check(!!cinematic,'chapter story missing');let steps=0;while(cinematic&&steps++<30){const b=[...$('extraPanel').querySelectorAll('button')].find(x=>x.textContent==='Далее');check(b,'story next missing');b.click()}check(!cinematic,'chapter story stalled');check(profile.films.includes(level/10),'chapter story not saved')}
  const saved=JSON.parse(localStorage.getItem(saveKey));
  check(saved.cleared.includes(level),'completion not saved');
  check(saved.unlocked===Math.min(100,level+1),'next mission not unlocked');
  check(saved.coins>oldCoins&&saved.xp>oldXp,'rewards missing');
  check(Number($('menuCoins').textContent)===saved.coins,'menu coins not refreshed');
  check(Number($('menuXP').textContent)===saved.xp,'menu experience not refreshed');
  check(Number($('menuCrystals').textContent)===saved.crystals,'menu crystals not refreshed');
  const rank=rankInfo();check($('menuRankLabel').textContent.includes('Ур. '+rank.level+' / 150'),'menu rank not refreshed');check($('menuRankBar').value===Math.min(rank.next,rank.left)||rank.level===150,'menu progress bar not refreshed');
  check(saved.records[level+':'+difficulty.name],'record missing');
  return {level,task:taskKind,phases,kills,rooms:roomLoot,unlocked:saved.unlocked};
};
renderer.setAnimationLoop=()=>{};
`;
assert(html.includes('let last=performance.now();renderer.setAnimationLoop'));
const instrumented=html.replace('let last=performance.now();renderer.setAnimationLoop',adapter+'\nlet last=performance.now();renderer.setAnimationLoop');
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:480,height:300},deviceScaleFactor:1});
await context.addInitScript(()=>{const n=Number(new URLSearchParams(location.search).get('level'));localStorage.setItem('vars-reborn-clean-v1',JSON.stringify({unlocked:n,films:[0],settings:{graphics:'low'},music:false,sfx:false}));});
await context.route('**/index.html?*',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:instrumented}));
let passed=0;
try{
  for(let level=shard*10+1;level<=Math.min(100,shard*10+10);level++){
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try{
      await page.goto(base+'index.html?level='+level,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>typeof window.__runCampaignTest==='function',{}, {timeout:90000});
      const result=await page.evaluate(()=>window.__runCampaignTest());
      assert.equal(result.level,level);assert.deepEqual(errors,[]);
      console.log(JSON.stringify(result));passed++;
    }catch(e){console.error('Failed level '+level,await page.locator('#error').textContent().catch(()=>''),errors,e);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
console.log('Simulated mission transitions, combat outcomes and saves: '+passed+'/10. This is not human playtesting or a visual check.');
