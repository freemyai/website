import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { newsletterRoute } from '../api/newsletter.mjs';

let origin, requests=0, observedOrigin, observedBody;
const token='a'.repeat(43);
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,origin);
  if(url.pathname==='/assets/newsletter-confirm.mjs'){
    res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync(new URL('../assets/newsletter-confirm.mjs',import.meta.url)));
  }
  if(url.pathname==='/assets/style.css'){res.setHeader('Content-Type','text/css');return res.end('');}
  if(url.pathname==='/api/newsletter'&&req.method==='POST'){
    requests++;observedOrigin=req.headers.origin;let data='';for await(const chunk of req)data+=chunk;observedBody=new URLSearchParams(data).get('token');
    res.statusCode=observedOrigin===origin?200:403;res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({message:observedOrigin===origin?'Confirmed QA (no email sent)':'Wrong origin'}));
  }
  if(req.method==='GET'&&url.pathname==='/api/newsletter'){
    const result=await newsletterRoute({op:'confirm',method:'GET',lang:'en',enabled:true});
    res.setHeader('Content-Type','text/html');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; form-action 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
    return res.end(result.html);
  }
  res.statusCode=404;res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.FREEMY_EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
  const page=await browser.newPage();
  await page.goto(origin+'/api/newsletter?op=confirm&lang=en#'+token);
  await page.locator('#newsletter-confirm button:not([disabled])').waitFor();
  assert.equal(requests,0,'link GET never confirms');assert.ok(!page.url().includes('#'));
  await page.locator('#newsletter-confirm button').click();
  await page.waitForFunction(()=>document.body.textContent.includes('Confirmed QA')||document.body.textContent.includes('Wrong origin'),{},{timeout:5000});
  assert.equal(observedOrigin,origin,'explicit browser click forwards same-origin Origin even with no-referrer');
  assert.equal(observedBody,token);assert.equal(requests,1);
  console.log('Browser confirmation passed: one explicit same-origin POST, no email sent.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
