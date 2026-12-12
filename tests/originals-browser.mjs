import {chromium} from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const base=process.env.FREEMY_QA_URL||'http://127.0.0.1:4177';
const output=process.env.FREEMY_QA_DIR;
if(output)fs.mkdirSync(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.FREEMY_BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
async function tab(width){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true,timezoneId:'Asia/Shanghai'});
  page.setDefaultTimeout(15000);
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window._saved=text}}));
  return page;
}
try{
  const host='https://freemy.ai',errors=[];
  const original=await tab(390),friend=await tab(390);
  for(const page of [original,friend])page.on('pageerror',e=>errors.push(e.message));
  async function visit(page,item){
   const u=new URL(item,host);
   assert.equal(u.origin,host);
   await page.goto(base+u.pathname+'?freemy_analytics=off'+u.hash,{waitUntil:'domcontentloaded',timeout:30000});
  }
  const click=(p,selector)=>p.locator(selector).first().click();
  async function copyLink(p){
   await p.evaluate(()=>window._saved='');
   await click(p,'.o-share button');
   await p.waitForFunction(()=>window._saved);
   return p.evaluate(()=>window._saved);
  }
  const mobileFit=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const today='2026-12-12';
  await original.clock.setFixedTime(new Date(today+'T08:00:00Z'));
  await friend.clock.setFixedTime(new Date(today+'T08:00:00Z'));
  await visit(original,'/zh/');
  await click(original,'.tape-nav');
  await original.locator('.o-item').first().waitFor();
  assert.equal(await original.locator('.o-item').count(),5);
  await click(original,'.o-item.o-daily');
  await original.locator('.o-month button').first().waitFor();
  assert.equal(await original.locator('.o-month button:disabled').count(),19);
  await click(original,'.o-reveal button');
  const work=await original.locator('.o-title').textContent();
  const dayLink=await copyLink(original);assert.ok(dayLink.includes('#d1.'+today+'.'));
  await visit(friend,dayLink);await click(friend,'.o-reveal button');
  assert.equal(await friend.locator('.o-title').textContent(),work);
  await friend.reload();await friend.locator('.stamped').waitFor();
  await click(friend,'.o-month button');await friend.locator('.o-work').waitFor();
  assert.equal(await friend.locator('.stamped').count(),2);
  await friend.clock.setFixedTime(new Date('2026-12-12T16:01:00Z'));
  await friend.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert.equal(await friend.locator('.o-month button:disabled').count(),18);
  await click(original,'.o-reveal .o-text');
  await original.locator('.post-edit select').waitFor();
  assert.equal(await original.locator('.post-edit select').inputValue(),dayLink.split('.').pop());
  console.log('shared calendar and stamp persistence, date change and pre-selected card passed');
  await visit(original,'/zh/capsule/');
  await click(original,'.o-field:first-child .o-chip:last-child');await click(original,'.o-panel > .o-button');
  const picks=async p=>p.locator('.o-work .o-title').allTextContents();
  const names=await picks(original);assert.equal(new Set(names).size,3);
  const boxLink=await copyLink(original);assert.ok(boxLink.includes('#b1.learn.5.'));
  await visit(friend,boxLink);await friend.locator('.o-title').first().waitFor();
  assert.deepEqual(await picks(friend),names);await mobileFit(friend);
  await click(friend,'.o-results > a');
  await friend.locator('.mix-slot').first().waitFor();
  assert.deepEqual(await friend.locator('.mix-slot b').allTextContents(),names.map(n=>n.replace(/ ↗$/,'')));
  await click(original,'.o-panel > .o-button');assert.ok((await picks(original)).every(n=>!names.includes(n)));
  console.log('capsule draw, share, no overlap redraw and exact mixtape passed');
  async function play(p,miss){
   await click(p,'.d-screen button');
   await p.locator('.d-tile').first().waitFor();
   const arrows=await p.locator('.d-tile').allTextContents();
   const odd=arrows.findIndex(a=>arrows.filter(x=>x===a).length===1);assert.ok(odd>=0);
   if(miss)await p.locator('.d-tile').nth((odd+1)%16).click();
   await p.locator('.d-tile').nth(odd).click();
   assert.equal(await p.locator('.d-result').textContent(),miss?'75 / 100':'100 / 100');
   await click(p,'.d-screen button');
   const pattern=await p.locator('.d-pattern b').allTextContents();assert.equal(pattern.length,5);
   await click(p,'.d-screen button');
   for(const key of pattern)await p.locator('.d-pad button').filter({hasText:key}).click();
   assert.equal(await p.locator('.d-result').textContent(),'100 / 100');
   await click(p,'.d-screen button');
   const target=await p.locator('.d-target').evaluate(el=>el.style.left);
   await click(p,'.d-screen button');await p.waitForTimeout(350);await click(p,'.d-screen button');
   await click(p,'.d-screen button');await mobileFit(p);
   return {arrows,pattern,target};
  }
  await visit(original,'/zh/duel/');const a=await play(original,false);
  const invite=await copyLink(original);assert.match(invite,/#v1\.[a-f\d]{8}\.\d+$/);
  await visit(friend,invite);assert.deepEqual(await play(friend,true),a);
  const scores=await copyLink(friend);assert.ok(scores.startsWith(invite+'.'));
  await visit(original,scores);await original.locator('.d-result').waitFor();
  assert.equal(await original.locator('.d-result').textContent(),scores.split('.').slice(-2).join(' : '));
  await click(original,'.d-screen .o-text');await original.locator('.d-screen .o-button').waitFor();
  console.log('paired duel, all rounds, identical questions, score exchange, rematch passed');
  await visit(original,'/zh/cards/');
  const form=original.locator('.post-edit');
  await form.locator('.o-chip').nth(1).click();
  await form.locator('input').first().fill('灵感收藏家');
  await form.locator('input').nth(1).fill('Freemy');
  await form.locator('textarea').fill('谢谢你把喜欢的作品分享给我。今天送你一座可以亲手打理的小庭院。');
  await form.locator('select').selectOption('karesansui');
  await form.locator('input[type=date]').fill('2026-12-12');
  await form.locator('.o-button').click();
  const greeting=await copyLink(original);
  const [file]=await Promise.all([original.waitForEvent('download'),click(original,'.post-send > .o-button:not(.o-light)')]);
  assert.equal(await file.failure(),null);
  if(output){
   await file.saveAs(path.join(output,'postcard.png'));
   fs.writeFileSync(path.join(output,'greeting.txt'),greeting);
  }
  await click(original,'.post-poll button');
  assert.ok(await original.locator('.post-poll').isHidden());
  await visit(friend,greeting);
  await click(friend,'[data-language-switch="en"]');
  await friend.waitForURL(u=>u.pathname==='/cards/'&&u.hash===new URL(greeting).hash);
  await click(friend,'.post-envelope button');
  await friend.locator('.post-front canvas').waitFor();
  assert.match(await friend.locator('canvas').first().getAttribute('aria-label'),/灵感收藏家/);
  await click(friend,'.post-flip');
  assert.match(await friend.locator('.post-back').innerText(),/小庭院/);
  await click(friend,'.post-flip');
  assert.equal(await friend.locator('.o-work [data-track-work]').getAttribute('data-track-work'),'karesansui');
  await mobileFit(friend);await click(friend,'.post-send > button');
  assert.equal(await friend.locator('.post-edit input').first().inputValue(),'');
  assert.equal(await friend.locator('.post-edit textarea').inputValue(),'');
  await click(original,'.post-send .o-text');
  assert.equal(await form.locator('input').first().inputValue(),'灵感收藏家');
  console.log('greeting, PNG poster, language switch, correct attached work, blank reply and editing passed');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
