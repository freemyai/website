import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmail, tokenHash, newToken, beijingDay, addDays, nextPeriod, digestWorks, renderDigest, quotaAllows, validSenderDomain } from '../src/newsletter-core.mjs';
import { signupSection } from '../src/newsletter-ui.mjs';
import { resendClient } from '../api/_newsletter-resend.mjs';
import { readOnlyPreflight } from '../api/newsletter-health.mjs';

test('valid email normalization does not simplify plus aliases or accept header injection',()=>{
  assert.equal(normalizeEmail('  Alice+art@Example.COM  '),'alice+art@example.com');
  for(const x of ['a@b','a@b.com\r\nBCC:x@y.com','a@localhost','a..b@example.com','a@example..com','a@-example.com','é@example.com','a'.repeat(65)+'@example.com']) assert.equal(normalizeEmail(x),null,x);
});

test('confirmation hashes are one way and raw tokens are high-entropy URL-safe',()=>{
  const a=newToken(),b=newToken();assert.notEqual(a,b);assert.match(a,/^[A-Za-z0-9_-]{43}$/);
  assert.match(tokenHash(a),/^[a-f0-9]{64}$/);assert.notEqual(tokenHash(a),a);assert.notEqual(tokenHash(a),tokenHash(b));
  assert.equal(tokenHash('abc'),null);
});

test('three Beijing calendar days are evaluated from a persistent cursor, not UTC month day',()=>{
  assert.equal(beijingDay(new Date('2026-12-03T16:01:00Z')),'2026-12-04');
  assert.equal(addDays('2026-12-30',3),'2027-01-02');
  assert.equal(nextPeriod('2026-12-04','2026-12-06'),null);
  assert.deepEqual(nextPeriod('2026-12-04','2026-12-07'),{start:'2026-12-04',end:'2026-12-07'});
});

const work=(id,added,other={})=>({id,slug:id,added_at:added,editorial:{status:'published'},verification:{availability:'available'},ai_provenance:{status:'author_claimed',usage:'coding',evidence_url:'https://example.com/creator'},creator:{name:'Art & Co'},media:{poster:{src:'/media/'+id+'-960.webp'}},locales:{en:{title:'Art <'+id+'>',summary:'A & B'},zh:{title:'作品 '+id,summary:'创作'}},...other});
test('render digest only from recent, available AI creations and use safe localized links',()=>{
  const all=[work('old','2026-12-03'),work('in','2026-12-04'),work('new','2026-12-06'),work('future','2026-12-07'),work('dead','2026-12-06',{verification:{availability:'unavailable'}}),work('nonai','2026-12-05',{ai_provenance:{status:'unknown'}})];
  const selected=digestWorks(all,{start:'2026-12-04',end:'2026-12-07'});
  assert.deepEqual(selected.map(w=>w.id),['new','in']);
  const en=renderDigest('en',selected,{start:'2026-12-04',end:'2026-12-07'}),zh=renderDigest('zh',selected,{start:'2026-12-04',end:'2026-12-07'});
  assert.match(en.html,/Art &lt;new&gt;/);assert.match(en.html,/Art &amp; Co/);
  assert.match(en.html,/https:\/\/freemy.ai\/en\/works\/new\//);
  assert.match(zh.html,/https:\/\/freemy.ai\/works\/new\//);
  assert.match(zh.html,/作品 new/);assert.match(en.html,/\{\{\{RESEND_UNSUBSCRIBE_URL\}\}\}/);
  assert.ok(!en.html.includes('Art <new>'));assert.equal(renderDigest('en',[],{start:'2026-12-04',end:'2026-12-07'}),null);
});

const usage={emails:{daily:{used:10,limit:100},monthly:{used:120,limit:3000}},contacts:{used:10,limit:1000}};
test('quota checks fail closed on cap, invalid provider usage, or unsupported sender',()=>{
  assert.equal(quotaAllows(usage,'confirmation'),true);
  assert.equal(quotaAllows({...usage,emails:{...usage.emails,daily:{used:80,limit:100}}},'confirmation'),false);
  assert.equal(quotaAllows({...usage,contacts:{used:900,limit:1000}},'contact'),false);
  assert.equal(quotaAllows({contacts:{used:5}},'confirmation'),false);
  assert.equal(quotaAllows({...usage,contacts:{used:-1,limit:1000}},'contact'),false);
  assert.equal(validSenderDomain('freemy.ai'),true);assert.equal(validSenderDomain('news.freemy.ai'),true);assert.equal(validSenderDomain('freemy.ai.attacker.example'),false);
});

test('signup is initially hidden, localized and uses a POST with explicit consent',()=>{
  for(const lang of ['en','zh']){
    const html=signupSection(lang);
    assert.match(html,/<section[^>]*id="newsletter"[^>]*hidden/);
    assert.match(html,/method="post"/);assert.match(html,/name="email"[^>]*type="email"|type="email"[^>]*name="email"/);
    assert.match(html,/privacy\//);assert.match(html,lang==='zh'?/每三天/:/every three days/i);
  }
});

test('provider client uses only official host, never repeats an ambiguous draft/send, and respects quota contract',async()=>{
  const seen=[];
  const p=resendClient({key:'test-only-key',domain:'freemy.ai',paceMs:0,fetchImpl:async(url,init)=>{
    seen.push({url:String(url),method:init.method,body:init.body?JSON.parse(init.body):null});
    if(String(url).endsWith('/usage'))return Response.json(usage);
    if(String(url).endsWith('/broadcasts'))return Response.json({id:'22222222-2222-4222-8222-222222222222'});
    if(String(url).endsWith('/send'))throw Error('transport failure');
    throw Error('unexpected call');
  }});
  assert.equal((await p.usage()).contacts.limit,1000);
  const id=await p.createDraft({lang:'en',segment:'11111111-1111-4111-8111-111111111111',name:'Freemy 2026-12-04 en',subject:'New works',html:'{{{RESEND_UNSUBSCRIBE_URL}}}',text:'Unsubscribe'});
  await assert.rejects(p.sendDraft(id));
  assert.equal(seen.filter(r=>r.url.endsWith('/send')).length,1);
  assert.equal(seen[1].body.send,false);assert.equal(seen[1].body.segment_id,'11111111-1111-4111-8111-111111111111');
  assert.ok(seen.every(r=>r.url.startsWith('https://api.resend.com/')));
});
test('production never exposes provider diagnostics; preview does only bounded read-only checks',async()=>{
  let calls=0;
  const dependencies={db:async()=>{calls++;return true;},provider:{verifiedDomain:async()=>{calls++;return true;},usage:async()=>{calls++;return usage;},segments:async()=>{calls++;return [];}},domain:'freemy.ai'};
  assert.equal(await readOnlyPreflight('production',dependencies),null);assert.equal(calls,0);
  const result=await readOnlyPreflight('preview',dependencies);
  assert.deepEqual(result,{database:true,verifiedSender:true,quota:true,segmentsReadable:true,domain:'freemy.ai'});
  assert.equal(calls,4);
});
