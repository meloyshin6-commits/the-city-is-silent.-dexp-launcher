// Use a clean guest context, never a real profile or mapQA.
const assert=require('node:assert/strict');
module.exports=async function normalStart(browser,url,out){
 const page=await browser.newPage({viewport:{width:932,height:430},isMobile:true,hasTouch:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.setDefaultTimeout(90000);
 const tap=selector=>page.locator(selector).first().click();
 try{
  await page.goto(url);
  await tap('.gm-intro button');
  await page.locator('[data-name-input]').fill('Expedition');
  await tap('[data-name-submit]');
  assert.equal(await page.evaluate(()=>typeof window.VarsDistrictQA),'undefined');
  await page.locator('[data-play]').first().waitFor({state:'visible'});
  await page.screenshot({path:out+'/ordinary-menu.png'});
  await tap('[data-play]');
  assert.equal(await page.locator('.gm-sector-card').count(),10);
  await tap('.gm-sector-card');
  await tap('.gm-map-description button');
  await page.getByRole('button',{name:'Вылететь'}).click();
  await tap('[data-cine-skip]');
  const map=page.locator('.gm-minimap');
  await map.waitFor({state:'visible'});
  await tap('.gm-minimap');
  assert.equal(await map.getAttribute('aria-expanded'),'true');
  await tap('.gm-minimap');
  assert.equal(await map.getAttribute('aria-expanded'),'false');
  await tap('.gm-pause-button');
  await page.locator('.gm-pause-overlay').waitFor({state:'visible'});
  await page.screenshot({path:out+'/ordinary-pause.png'});
  await page.getByRole('button',{name:/Продолжить/i}).first().click();
  await page.locator('.gm-pause-overlay').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
};
