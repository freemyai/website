import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadCatalog } from '../src/validate.mjs';
import { homeSelections } from '../src/curation.mjs';

const browser=await chromium.launch({executablePath:process.env.FREEMY_BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const base='http://127.0.0.1:4177',c=loadCatalog();
const output=process.env.FREEMY_QA_DIR;
if(output)fs.mkdirSync(output,{recursive:true});
try{
  for(const lang of ['en','zh'])for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:width===390,isMobile:width===390});
    const home=lang==='zh'?'/zh/':'/', explore=lang==='zh'?'/explore/':'/en/explore/';
    await page.goto(base+home,{waitUntil:'networkidle'});
    const selected=homeSelections(c);
    assert.equal(await page.locator('.creation-card').count(),selected.editor.length+selected.recent.length+selected.popular.length);
    assert.equal(await page.locator('img[fetchpriority="high"]').count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'home horizontal overflow');
    assert.ok(await page.locator('.creation-card').first().locator('.preview-link img').evaluate(i=>i.complete&&i.naturalWidth>0),'home first media loads');
    if(output)await page.screenshot({path:path.join(output,`growth-home-${lang}-${width}.png`)});
    await page.locator('.creation-card [data-preview]').first().click();
    assert.ok(await page.locator('#preview-dialog').evaluate(d=>d.open));
    await page.locator('.dialog-close').click();
    await page.locator('#gallery-search').fill('Norsk');
    await page.locator('#home-search button').click();
    await page.waitForURL(`**${explore}?q=Norsk`);
    assert.equal(await page.locator('.creation-card:visible').count(),1);
    await page.goto(base+explore,{waitUntil:'networkidle'});
    assert.equal(await page.locator('.creation-card').count(),c.gallery.length);
    assert.equal(await page.locator('.creation-card:visible').count(),24);
    await page.locator('[data-more-button]').click();
    assert.equal(await page.locator('.creation-card:visible').count(),48);
    assert.equal(new URL(page.url()).searchParams.get('shown'),'48');
    await page.reload({waitUntil:'networkidle'});
    assert.equal(await page.locator('.creation-card:visible').count(),48);
    await page.locator('#gallery-search').fill('Norsk');
    assert.equal(await page.locator('.creation-card:visible').count(),1,'search reaches beyond initially visible results');
    await page.locator('#gallery-search').fill('');
    await page.locator('#filter-mobile-verified').check();
    const verified=c.gallery.filter(w=>w.device_support?.mobile==='tested_supported');
    const visible=page.locator('.creation-card:visible');
    assert.equal(await visible.count(),Math.min(24,verified.length));
    for(let shown=24;shown<verified.length;shown+=24){
      await page.locator('[data-more-button]').click();
      assert.equal(await visible.count(),Math.min(shown+24,verified.length));
    }
    assert.ok(await page.locator('[data-more-button]').isHidden());
    const ids=await visible.evaluateAll(cards=>cards.map(card=>JSON.parse(card.dataset.work).id));
    assert.deepEqual(ids.sort(),verified.map(work=>work.id).sort());
    assert.equal(new URL(page.url()).searchParams.get('mobile'),'1');
    if(output)await page.screenshot({path:path.join(output,`growth-mobile-filter-${lang}-${width}.png`)});
    await page.close();
  }
  const page=await browser.newPage({javaScriptEnabled:false});
  await page.goto(base+'/en/explore/');assert.equal(await page.locator('.creation-card:visible').count(),c.gallery.length);
  await page.close();
  console.log('Growth browser checks passed (2 locales, phone and desktop, actual preview/filter/pagination/no-JS links).');
}finally{await browser.close();}
