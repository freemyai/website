import test from 'node:test';
import assert from 'node:assert/strict';
import { subscribeRequest, confirmRequest, rateBuckets, requestOriginAllowed, runDigest } from '../api/_newsletter-flow.mjs';
import { authorizeCron, tokenHash } from '../src/newsletter-core.mjs';
const secret='s'.repeat(43), stamp=new Date('2026-12-03T08:00:00Z');
const conf={ready:true,en:'en-segment',zh:'zh-segment',next_start:'2026-12-04',dispatching:false};
const usage={emails:{daily:{used:0,limit:100},monthly:{used:0,limit:3000}},contacts:{used:1,limit:1000}};

test('requests are same-origin and cron rejects missing or wrong secrets',()=>{
  assert.equal(requestOriginAllowed('https://freemy.ai'),true);
  for(const x of [null,'https://freemy.ai.evil.test','https://www.freemy.ai','null'])assert.equal(requestOriginAllowed(x),false);
  assert.equal(authorizeCron('Bearer '+secret,secret),true);
  assert.equal(authorizeCron('Bearer undefined',undefined),false);
  assert.equal(authorizeCron('Bearer '+secret+'x',secret),false);
});

test('rate limits are keyed, bounded, and contain no raw email or IP',()=>{
  const rs=rateBuckets(secret,'1.2.3.4','alice@example.com',stamp,'subscribe');
  assert.ok(rs.some(x=>x.limit===60));assert.ok(rs.some(x=>x.limit===1800));
  assert.ok(rs.every(x=>!x.key.includes('1.2.3.4')&&!x.key.includes('alice@example.com')&&x.expires instanceof Date));
  assert.notDeepEqual(rs,rateBuckets(secret,'5.6.7.8','alice@example.com',stamp,'subscribe'));
});

test('subscription does not activate anyone, and confirmed token is single-use',async()=>{
  let record, mailed, active=0;
  const db={
    config:async()=>conf,reserveRates:async()=>true,
    acquireProvider:async()=>true,releaseProvider:async()=>{},pendingActivations:async()=>[],
    reserveToken:async(email,lang,hash)=>{if(record)return false;record={email,pending_lang:lang,hash};return true;},
    markConfirmationSent:async(email,hash,id)=>{assert.equal(email,'alice@example.com');assert.equal(hash,record.hash);assert.equal(id,'mail-id');record.mail=id;},
    claimToken:async(hash,activation)=>{if(record?.hash!==hash)return null;record.hash=null;return {...record,activation};},
    finishActivation:async(email,activation,lang,contact)=>{assert.equal(email,'alice@example.com');assert.equal(lang,'zh');assert.equal(contact,'contact1');active++;}
  };
  const provider={verifiedDomain:async()=>true,confirm:async(email,lang,token,hash)=>{assert.equal(email,'alice@example.com');assert.equal(tokenHash(token),hash);mailed=token;return 'mail-id';},activate:async(email,lang,cfg)=>{assert.equal(email,'alice@example.com');assert.equal(lang,'zh');assert.equal(cfg.zh,'zh-segment');return 'contact1';}};
  const req={db,provider,email:'Alice@Example.com',lang:'zh',ip:'1.2.3.4',secret,now:stamp};
  assert.equal(await subscribeRequest(req),'accepted');assert.equal(active,0);assert.ok(mailed);assert.equal(record.mail,'mail-id');
  assert.equal(await subscribeRequest(req),'accepted');assert.equal(active,0);
  assert.equal(await confirmRequest({...req,token:'invalid'}),'invalid');assert.equal(active,0);
  assert.equal(await confirmRequest({...req,token:mailed}),'confirmed');assert.equal(active,1);
  assert.equal(await confirmRequest({...req,token:mailed}),'invalid');assert.equal(active,1);
});

test('no outbound email when rate limit fails or a honeypot is filled',async()=>{
  let sends=0;
  const db={config:async()=>conf,reserveRates:async()=>false,reserveToken:async()=>{throw Error('should not reserve');}};
  const provider={confirm:async()=>{sends++;}};
  const req={db,provider,email:'a@b.com',lang:'en',ip:'unknown',secret,now:stamp};
  assert.equal(await subscribeRequest(req),'accepted');assert.equal(await subscribeRequest({...req,trap:'bot'}),'accepted');assert.equal(sends,0);
});
test('provider-write lease prevents concurrent confirmation sends and preserves the token during dispatch',async()=>{
  let mail=0,claims=0;
  const db={config:async()=>conf,reserveRates:async()=>true,acquireProvider:async()=>false,releaseProvider:async()=>{},reserveToken:async()=>true,claimToken:async()=>{claims++;return null;}};
  const provider={verifiedDomain:async()=>true,confirm:async()=>{mail++;}};
  const req={db,provider,email:'a@b.com',lang:'en',ip:'unknown',secret,now:stamp,token:'a'.repeat(43)};
  assert.equal(await subscribeRequest(req),'accepted');assert.equal(mail,0);
  assert.equal(await confirmRequest(req),'unavailable');assert.equal(claims,0);
  db.acquireProvider=async()=>true;db.config=async()=>({...conf,dispatching:true});
  assert.equal(await confirmRequest(req),'unavailable');assert.equal(claims,0);
});

const work={id:'art',slug:'art',added_at:'2026-12-05',editorial:{status:'published'},verification:{level:'interaction_tested',availability:'available'},ai_provenance:{status:'author_claimed',usage:'coding',evidence_url:'https://example.com'},media:{poster:{src:'/media/art-960.webp'}},creator:{name:'A'},locales:{en:{title:'New',summary:'Made'},zh:{title:'新',summary:'作'}}};
function exampleDb(){
  let cfg={...conf}, states=new Map(), lease=null;
  const key=(start,lang)=>start+lang;
  return {ensureSchema:async()=>{},config:async()=>cfg,cleanup:async()=>{},pendingActivations:async()=>[],knownContacts:async lang=>lang==='en'?[{contact_id:'c1',email:'a@example.com'}]:[],
    acquireProvider:async owner=>{if(lease)return false;lease=owner;return true;},releaseProvider:async owner=>{if(lease===owner)lease=null;},
    startDispatch:async()=>{cfg={...cfg,dispatching:true};return true;},
    batch:async(start,lang)=>states.get(key(start,lang))??null,
    beginBatch:async(start,lang,content_hash)=>{const k=key(start,lang);if(states.has(k))return false;states.set(k,{state:'creating',content_hash});return true;},
    skipBatch:async(start,lang)=>{const k=key(start,lang),old=states.get(k);if(!old||old.state==='draft')states.set(k,{state:'skipped'});},
    saveDraft:async(start,lang,id)=>{const k=key(start,lang);states.set(k,{...states.get(k),state:'draft',broadcast_id:id});},
    beginSend:async(start,lang)=>{const k=key(start,lang),v=states.get(k);if(v?.state!=='draft')return false;states.set(k,{...v,state:'sending'});return true;},
    markSubmitted:async(start,lang,id)=>states.set(key(start,lang),{state:'submitted',broadcast_id:id}),
    advancePeriod:async(start,end)=>{if(cfg.next_start!==start||!['en','zh'].every(l=>['submitted','skipped'].includes(states.get(key(start,l))?.state)))return false;cfg={...cfg,next_start:end,dispatching:false};return true;}
  };
}
function exampleProvider({unknown=false,ambiguous=false,queued=false}={}){
  let sends=0,drafts=0,state=queued?'queued':'sent';
  return {verifiedDomain:async()=>true,usage:async()=>usage,members:async id=>id==='en-segment'?[{id:unknown?'alien':'c1',email:'a@example.com',unsubscribed:false}]:[],
    createDraft:async()=>{drafts++;return 'draft-id';},
    sendDraft:async()=>{sends++;if(ambiguous)throw Error('uncertain');return 'draft-id';},
    getBroadcast:async()=>({status:ambiguous?'draft':state}),markDone:()=>{state='sent';},stats:()=>({sends,drafts})
  };
}
const due=new Date('2026-12-07T01:00:00Z');
test('due digest creates and sends once for consented nonempty language only, then advances',async()=>{
  const db=exampleDb(),provider=exampleProvider();
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'processed');
  assert.deepEqual(provider.stats(),{sends:1,drafts:1});
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'not_due');
  assert.deepEqual(provider.stats(),{sends:1,drafts:1});
});
test('empty period advances without broadcast and unowned contacts bar all sending',async()=>{
  let db=exampleDb(),provider=exampleProvider();
  assert.equal(await runDigest({db,provider,works:[],now:due}),'processed');assert.deepEqual(provider.stats(),{sends:0,drafts:0});
  db=exampleDb();provider=exampleProvider({unknown:true});
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'blocked');assert.deepEqual(provider.stats(),{sends:0,drafts:0});
});
test('uncertain provider send is never repeated; later checks only the stored broadcast id',async()=>{
  const db=exampleDb(),provider=exampleProvider({ambiguous:true});
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'blocked');
  assert.deepEqual(provider.stats(),{sends:1,drafts:1});
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'blocked');
  assert.deepEqual(provider.stats(),{sends:1,drafts:1});
});
test('an existing draft whose curated contents changed is not sent',async()=>{
  const db=exampleDb(),provider=exampleProvider();
  await db.beginBatch('2026-12-04','en','old-hash');await db.saveDraft('2026-12-04','en','draft-id');
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'blocked');
  assert.deepEqual(provider.stats(),{sends:0,drafts:0});
});
test('queued broadcasts retain the dispatch freeze until the provider reports completion',async()=>{
  const db=exampleDb(),provider=exampleProvider({queued:true});
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'queued');
  assert.equal((await db.config()).dispatching,true);
  assert.equal((await db.config()).next_start,'2026-12-04');
  provider.markDone();
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'processed');
  assert.equal((await db.config()).dispatching,false);
  assert.deepEqual(provider.stats(),{sends:1,drafts:1});
});
test('cron reconciles a consumed but interrupted confirmed activation before opening a period',async()=>{
  const db=exampleDb(),provider=exampleProvider(),record={email:'a@example.com',pending_lang:'en',activation_id:'a1'};
  let pending=true,reconciled=0;
  db.pendingActivations=async()=>pending?[record]:[];
  db.finishActivation=async(email,id,lang,contact)=>{assert.equal(contact,'c1');pending=false;reconciled++;};
  provider.reconcileActivation=async(r,cfg)=>({state:'confirmed',contact:'c1'});
  assert.equal(await runDigest({db,provider,works:[work],now:due}),'processed');
  assert.equal(reconciled,1);assert.equal(provider.stats().sends,1);
});
