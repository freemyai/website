import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.FREEMY_BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const base='http://127.0.0.1:4177';
const output=process.env.FREEMY_QA_DIR;
if(output)fs.mkdirSync(output,{recursive:true});
async function tab(width){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true,timezoneId:'Asia/Shanghai'});
  page.setDefaultTimeout(8500);
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window._saved=text}}));
  return page;
}
async function snap(page,key){
  if(output)await page.screenshot({path:path.join(output,key+'.png')});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),key+' overflow');
}
const errors=[];
try{
  const home=await tab(390);

  await home.goto(base+'/zh/?freemy_analytics=off');
  await home.locator('.tape-invite').click();await home.waitForURL('**/zh/mixtape/');
  await home.locator('.mix-slot').first().waitFor();assert.equal(await home.locator('.mix-slot').count(),3);
  await home.locator('[data-skin="1"]').click();await home.locator('#shuffle').click();
  await home.locator('.mix-slot').first().click();await home.locator('#pick-grid button').first().click();
  const names=await home.locator('.mix-slot b').allTextContents();
  assert.equal(new Set(names).size,3);
  await home.locator('#recipient').fill('小夏 ✨');
  await home.locator('#dedication').fill('留给你下班后的十分钟。祝你有个闪闪发光的周末！🌙');
  await home.locator('form .mix-primary').click();
  await home.locator('#copy-tape').click();
  const link=await home.evaluate(()=>window._saved);
  assert.ok(link.startsWith('https://freemy.ai/zh/mixtape/#t1.'));
  const [file]=await Promise.all([home.waitForEvent('download'),home.locator('#save-card').click()]);
  assert.equal(await file.failure(),null);
  assert.equal(file.suggestedFilename(),'freemy-mixtape.png');
  if(output)await file.saveAs(path.join(output,'poster.png'));
  await home.locator('#try-gift').click();await home.locator('.mix-reveal').last().click();
  assert.equal(await home.locator('.mix-info a').textContent(),names[2]+' ↗');
  await home.locator('#reply').click();assert.ok(await home.locator('#copy-tape').isVisible());
  await home.locator('#edit-gift').click();
  await home.locator('#dedication').fill('晚安'.repeat(36));
  await home.locator('input[value=now]').check();await home.locator('form .mix-primary').click();await home.locator('#copy-tape').click();
  const fast=await home.evaluate(()=>window._saved);
  assert.ok(fast.includes('#t2.'));
  await home.close();
  const guest=await tab(390);
  const go=async url=>{await guest.goto(url.replace('https://freemy.ai',base).replace('/#','/?freemy_analytics=off#'));await guest.locator('#listen').waitFor()};
  await guest.clock.setFixedTime(new Date('2026-12-12T15:55:00Z'));
  await go(link);
  await snap(guest,'gift');
  assert.equal(await guest.locator('#tape-message').textContent(),'留给你下班后的十分钟。祝你有个闪闪发光的周末！🌙');
  assert.equal(await guest.locator('.mix-reveal:disabled').count(),2);
  await guest.locator('#mix-player button').click();await guest.locator('#bookmark').click();
  assert.equal(await guest.locator('.mix-info a').textContent(),names[0]+' ↗');
  await snap(guest,'gift-first');
  await guest.reload();await guest.locator('#listen').waitFor();
  assert.equal(await guest.locator('.mix-reveal:disabled').count(),2);
  await guest.clock.setFixedTime(new Date('2026-12-12T16:05:00Z'));await guest.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert.equal(await guest.locator('.mix-reveal:disabled').count(),1);
  await guest.locator('.mix-reveal').nth(1).click();
  assert.equal(await guest.locator('.mix-info a').textContent(),names[1]+' ↗');
  await guest.locator('[data-language-switch="en"]').click();
  await guest.waitForURL(url=>url.pathname==='/mixtape/'&&url.hash===new URL(link).hash);
  await guest.locator('#listen').waitFor();
  assert.equal(await guest.locator('.mix-reveal:disabled').count(),1);
  await guest.clock.setFixedTime(new Date('2026-12-13T16:05:00Z'));await guest.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert.equal(await guest.locator('.mix-reveal:disabled').count(),0);
  await guest.locator('.mix-reveal').last().click();await guest.locator('#reply').click();
  assert.equal(await guest.locator('#recipient').inputValue(),'');
  assert.equal(await guest.locator('#dedication').inputValue(),'');
  await guest.locator('#last-tape').click();await guest.locator('#listen').waitFor();
  await guest.locator('#bookmark').click();
  await go(fast);await guest.waitForFunction(()=>document.querySelectorAll('.mix-reveal:disabled').length===0);
  assert.equal(await guest.locator('#tape-message').textContent(),'晚安'.repeat(36));
  const pick=await guest.locator('[data-mix]').evaluate(el=>JSON.parse(el.dataset.pool)[1]);
  await guest.goto(base+'/zh/mixtape/?freemy_analytics=off#pick-'+pick.id);
  await guest.locator('.mix-slot b').first().waitFor();
  assert.equal(await guest.locator('.mix-slot b').first().textContent(),pick.title);
  await guest.goto(base+'/mixtape/?freemy_analytics=off#t1.incomplete');await guest.locator('#mix-status').filter({hasText:'incomplete'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Gift link, poster, preview, local save, return tape, EN/ZH, both release modes, 2 midnights, detail seed, invalid link passed');
}finally{await browser.close()}
