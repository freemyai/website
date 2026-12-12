// Regenerate the two checked-in Freemy Mixtape illustrations from the same canvas as the app.
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const browser=await chromium.launch({executablePath:process.env.FREEMY_BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',route=>{
   const f=new URL(route.request().url()).pathname;
   if(f==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><canvas></canvas>'});
   if(!/^\/(tape-[a-z]+|vendor\/qrcode-generator-2\.0\.4)\.mjs$/.test(f))return route.abort();
   return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('assets'+f)});
  });
  await page.goto('http://localhost/');
  const [jpg,webp]=await page.evaluate(async()=>{
   const {socialCover}=await import('/tape-poster.mjs'),{paint}=await import('/tape-art.mjs');
   const canvas=document.querySelector('canvas');socialCover(canvas);
   const jpg=canvas.toDataURL('image/jpeg',.94);
   canvas.width=432;canvas.height=271;paint(canvas,0,'Just for you');
   return [jpg,canvas.toDataURL('image/webp',.92)];
  });
  for(const [path,data] of [['og/mixtape.jpg',jpg],['mixtape.webp',webp]])fs.writeFileSync('assets/'+path,Buffer.from(data.split(',')[1],'base64'));
}finally{await browser.close()}
