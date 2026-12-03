import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmail, tokenHash, newToken, beijingDay, addDays, nextPeriod, digestWorks, renderDigest, quotaAllows, validSenderDomain } from '../src/newsletter-core.mjs';
import { signupSection } from '../src/newsletter-ui.mjs';
import { resendClient } from '../api/_newsletter-resend.mjs';
import { readOnlyPreflight } from '../api/newsletter-health.mjs';
import { home, privacy } from '../src/pages.mjs';
import { loadCatalog } from '../src/validate.mjs';
import { buildPageManifest } from '../src/page-manifest.mjs';
import { buildSeo } from '../src/seo.mjs';
import { newsletterRoute, parseFormBody } from '../api/newsletter.mjs';
import { newsletterReport } from '../api/newsletter-digest.mjs';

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
test('a previously unsubscribed contact with unrelated segment is not globally re-enabled',async()=>{
  const own='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',foreign='33333333-3333-4333-8333-333333333333',id='44444444-4444-4444-8444-444444444444';
  const methods=[];
  const p=resendClient({key:'test-only',domain:'freemy.ai',paceMs:0,fetchImpl:async(url,init)=>{
    methods.push(init.method);
    if(String(url).includes('/contacts/a%40b.com'))return Response.json({id,unsubscribed:true,email:'a@b.com'});
    if(String(url).includes('/segments?'))return Response.json({data:[{id:foreign}],has_more:false});
    return Response.json({id});
  }});
  await assert.rejects(p.activate('a@b.com','en',{en:own,zh:other}));
  assert.deepEqual(methods,['GET','GET']);
});
test('uncertain activation is reconciled without silently re-enabling an unsubscribed contact',async()=>{
  const en='11111111-1111-4111-8111-111111111111',zh='22222222-2222-4222-8222-222222222222',id='44444444-4444-4444-8444-444444444444';
  const calls=[];
  const p=resendClient({key:'test-only',domain:'freemy.ai',paceMs:0,fetchImpl:async(url,init)=>{
    calls.push(init.method);if(String(url).endsWith('/contacts/a%40b.com'))return Response.json({id,unsubscribed:true,email:'a@b.com'});
    if(String(url).includes('/segments?'))return Response.json({data:[{id:en}],has_more:false});
    return Response.json({id});
  }});
  assert.deepEqual(await p.reconcileActivation({email:'a@b.com',pending_lang:'en'},{en,zh}),{state:'cleared'});
  assert.deepEqual(calls,['GET','GET','DELETE']);
});
test('production never exposes provider diagnostics; preview does only bounded read-only checks',async()=>{
  let calls=0;
  const dependencies={db:async()=>{calls++;return true;},provider:{verifiedDomain:async()=>{calls++;return true;},usage:async()=>{calls++;return usage;},segments:async()=>{calls++;return [];}},domain:'freemy.ai'};
  assert.equal(await readOnlyPreflight('production',dependencies),null);assert.equal(calls,0);
  const result=await readOnlyPreflight('preview',dependencies);
  assert.deepEqual(result,{database:true,verifiedSender:true,quota:true,segmentsReadable:true,domain:'freemy.ai'});
  assert.equal(calls,4);
});
test('newsletter follows actual artwork and privacy disclosure on both rendered pages',()=>{
  const c=loadCatalog(),manifest=buildPageManifest(c);
  for(const lang of ['en','zh']){
    const getSeo=kind=>buildSeo(manifest.find(p=>p.kind===kind&&p.locale===lang),manifest,c);
    const h=home(lang,c,getSeo('home'));
    assert.ok(h.indexOf('id="newsletter"')>h.indexOf('id="gallery-grid"'));
    assert.ok(h.indexOf('id="newsletter"')>h.indexOf('class="creator-links"'));
    assert.match(h,/newsletter-section" id="newsletter" hidden/);
    const p=privacy(lang,getSeo('privacy'));assert.match(p,/Resend/);assert.match(p,/Neon/);
  }
});
test('only form-encoded small bodies are accepted; arrays and ambiguous fields are rejected',()=>{
  assert.deepEqual(parseFormBody('email=a%40b.com&website=','application/x-www-form-urlencoded',30),{email:'a@b.com',website:''});
  assert.equal(parseFormBody('email=a%40b.com&email=x%40y.com','application/x-www-form-urlencoded',30),null);
  assert.equal(parseFormBody({email:['a','b']},'application/x-www-form-urlencoded',10),null);
  assert.equal(parseFormBody('email=a%40b.com','application/json',30),null);
  assert.equal(parseFormBody('email=a%40b.com','application/x-www-form-urlencoded',5000),null);
});
test('confirmation GET renders manual action only and preview cannot invoke a subscription',async()=>{
  let calls=0;const service={ready:async()=>true,subscribe:async()=>{calls++;return 'accepted';},confirm:async()=>{calls++;return 'confirmed';}};
  const route={op:'confirm',method:'GET',lang:'en',enabled:true,service};
  const result=await newsletterRoute(route);
  assert.equal(result.code,200);assert.match(result.html,/method="post"/);assert.match(result.html,/newsletter-confirm\.mjs/);
  assert.ok(!result.html.includes('analytics'));assert.equal(calls,0);
  assert.equal((await newsletterRoute({...route,op:'subscribe',enabled:false,method:'POST',body:{email:'a@b.com'},origin:'https://freemy.ai'})).code,503);
  assert.equal((await newsletterRoute({...route,method:'POST',origin:'https://evil.test',body:{token:'a'.repeat(43)}})).code,403);
  assert.equal(calls,0);
  assert.equal((await newsletterRoute({...route,method:'POST',origin:'https://freemy.ai',body:{token:'a'.repeat(43)}})).code,200);
  assert.equal(calls,1);
});
test('protected mail report contains only aggregate counts and delivery state',async()=>{
  const db={config:async()=>({ready:true,next_start:'2026-12-04',dispatching:false,en:'1',zh:'2'}),summary:async()=>({counts:{pending:0,confirmed_en:1,confirmed_zh:0,unresolved:0},latestMail:'private-id'})};
  const provider={members:async segment=>segment==='1'?[{email:'private@example.com',id:'hidden-id',unsubscribed:false}]:[],emailDelivery:async()=> 'delivered'};
  const r=await newsletterReport(db,provider);assert.equal(r.providerActiveEn,1);assert.equal(r.latestConfirmationDelivery,'delivered');assert.equal(r.providerActiveZh,0);
  assert.ok(!JSON.stringify(r).includes('private'));assert.ok(!JSON.stringify(r).includes('hidden-id'));
});
