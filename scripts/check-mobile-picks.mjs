// Read-only interaction audit of public, non-sensitive creative/learning demos.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { loadCatalog } from '../src/validate.mjs';

const output=process.argv[2];
if(!output)throw new Error('Usage: node scripts/check-mobile-picks.mjs <evidence-directory>');
fs.mkdirSync(output,{recursive:true});
const catalog=loadCatalog(), viewport={width:390,height:844};
const browser=await chromium.launch({executablePath:process.env.FREEMY_BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const cases={
  'norsk-flashcards':async p=>{
    const before=await p.locator('#card').innerText();
    await p.locator('#card').tap();
    await p.locator('#bYes').tap();
    await p.waitForFunction(before=>document.querySelector('#card').innerText!==before,before);
    const after=await p.locator('#card').innerText();
    if(!/Today 1\s*\/\s*20/.test(await p.locator('body').innerText()))throw new Error('Progress did not increase');
    return {before:before.slice(0,180),after:after.slice(0,180),observation:'Tapped flashcard and Knew it; daily progress advanced from 0/20 to 1/20.'};
  },
  'moon-phases-explorer':async p=>{
    const slider=p.locator('#moon-slider'),before=await slider.inputValue();
    await slider.scrollIntoViewIfNeeded();const box=await slider.boundingBox();
    await p.touchscreen.tap(box.x+box.width*.7,box.y+box.height/2);
    const after=await slider.inputValue();
    if(before===after||!/Phases found: [2-8] \/ 8/.test(await p.locator('body').innerText()))throw new Error('Touch did not change recorded phase');
    return {before,after,observation:'Tapped lunar-position slider; angle and discovered phase count changed.'};
  },
  'nakaya-snow-crystals':async p=>{
    const before=await p.locator('body').innerText();
    await p.getByRole('button',{name:'Hexagonal plate',exact:true}).tap();
    await p.waitForFunction(()=>document.body.innerText.includes('hexagonal plate'));
    const after=await p.locator('body').innerText();
    if(!before.includes('stellar dendrite')||!after.includes('hexagonal plate'))throw new Error('Weather selection did not change');
    return {before:before.slice(0,220),after:after.slice(0,220),observation:'Tapped Hexagonal plate; the crystal weather preset changed from stellar dendrite to hexagonal plate.'};
  },
  'weave-patterner':async p=>{
    await p.getByRole('button',{name:'3D cloth',exact:true}).tap();
    const button=p.getByRole('button',{name:/show back/i});await button.waitFor({timeout:8000});
    const before=await button.innerText();await button.tap();
    const front=p.getByRole('button',{name:/show front/i});await front.waitFor({timeout:8000});
    return {before,after:await front.innerText(),observation:'Opened the 3D cloth view and tapped the back/front rotation control; the displayed control changed to Show front.'};
  },
  'lantern-sums':async p=>{
    const start=p.getByRole('button',{name:'Start',exact:true});await start.tap();
    await start.waitFor({state:'hidden',timeout:8000});
    const before=await p.locator('body').innerText();
    // Starting a game alone is not sufficient evidence that the core puzzle is touch playable.
    return {before,observation:'Start opens the game, but the core number-selection interaction was not verified.',status:'unknown'};
  }
};
const results=[];
try{
  for(const [id,interaction] of Object.entries(cases)){
    const work=catalog.gallery.find(w=>w.id===id);
    if(!work){console.log(`${id}: skipped — not in the active gallery`);continue;}
    const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const result={work_id:id,original_url:work.demo_url,checked_at:new Date().toISOString(),method:'Chromium mobile touch emulation (390×844 CSS px; not physical hardware)',viewport,browser:browser.version(),status:'unknown'};
    try{
      const response=await page.goto(work.demo_url,{waitUntil:'domcontentloaded',timeout:25000});
      result.http_status=response.status();result.final_url=page.url();
      const size=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
      if(!response.ok()||size.scrollWidth>size.width+2||size.width!==390)throw new Error(`Rendered viewport not suitable: ${JSON.stringify(size)} HTTP ${response.status()}`);
      await page.screenshot({path:path.join(output,`${id}-before.png`),timeout:10000});
      const interactionResult=await interaction(page);
      Object.assign(result,interactionResult);
      await page.screenshot({path:path.join(output,`${id}-after.png`),timeout:10000});
      result.status=interactionResult.status||'tested_supported';
    }catch(error){result.status='unknown';result.observation=String(error.message).split('\n')[0];}
    results.push(result);console.log(`${id}: ${result.status} — ${result.observation}`);
    await page.close();
  }
}finally{await browser.close();fs.writeFileSync(path.join(output,'mobile-results.json'),JSON.stringify(results,null,2)+'\n');}
