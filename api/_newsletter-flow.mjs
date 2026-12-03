import { SITE_ORIGIN } from '../src/site-config.mjs';
import { createHash } from 'node:crypto';
import { normalizeEmail, newToken, tokenHash, keyedHash, beijingDay, addDays, nextPeriod, digestWorks, renderDigest, quotaAllows, langFor } from '../src/newsletter-core.mjs';
export const requestOriginAllowed=origin=>origin===SITE_ORIGIN;
export function rateBuckets(secret,ip,email,now,kind){
  const stamp=now.toISOString(), hour=stamp.slice(0,13), day=stamp.slice(0,10), month=stamp.slice(0,7);
  const bucket=(type,value,limit,ms)=>({key:keyedHash(secret,type,value),limit,expires:new Date(now.getTime()+ms)});
  const h=3600000,d=24*h;
  if(kind==='confirm')return [bucket('confirm-global:'+day,'all',200,2*d),bucket('confirm-ip:'+hour,ip,25,2*h)];
  return [bucket('global-month:'+month,'all',1800,40*d),bucket('global-day:'+day,'all',60,2*d),bucket('ip-day:'+day,ip,20,2*d),bucket('ip-hour:'+hour,ip,8,2*h),bucket('email-day:'+day,email,2,2*d)];
}
async function withProviderLease(db,whenBusy,fn){
  const owner=newToken();
  if(!await db.acquireProvider(owner))return whenBusy;
  try{return await fn();}
  finally{try{await db.releaseProvider(owner);}catch{/* Lease expires before another operation may start. */}}
}
async function reconcilePending(db,provider,cfg,email=null){
  const rows=await db.pendingActivations(email);
  for(const r of rows){
    // The token was consumed by an explicit confirmation POST. Never issue
    // new opt-in writes on recovery: inspect or remove only ambiguous Freemy membership.
    const outcome=await provider.reconcileActivation(r,cfg);
    if(outcome.state==='confirmed')await db.finishActivation(r.email,r.activation_id,r.pending_lang,outcome.contact);
    else if(outcome.state==='previous'||outcome.state==='cleared')await db.clearActivation(r.email,r.activation_id,outcome.state==='cleared');
    else throw Error('Unresolved confirmation state');
  }
  return rows.length<10;
}
export async function subscribeRequest({db,provider,email,lang,ip,secret,trap='',now=new Date()}){
  const normalized=normalizeEmail(email);if(!normalized)return 'invalid';
  if(trap)return 'accepted';
  try{
    const cfg=await db.config();if(!cfg?.ready)return 'unavailable';
    if(!await db.reserveRates(rateBuckets(secret,ip,normalized,now,'subscribe')))return 'accepted';
    return await withProviderLease(db,'accepted',async()=>{
      const current=await db.config();
      if(!current?.ready)return 'unavailable';
      if(!current.dispatching)await reconcilePending(db,provider,current,normalized);
      const token=newToken(),hash=tokenHash(token),language=langFor(lang);
      if(!await db.reserveToken(normalized,language,hash))return 'accepted';
      if(!await provider.verifiedDomain())return 'accepted';
      const id=await provider.confirm(normalized,language,token,hash);
      await db.markConfirmationSent(normalized,hash,id);
      return 'accepted';
    });
  }catch{
    // Uniform response for valid submissions. Do not reveal membership or claim
    // a message was actually delivered; the recipient may retry later.
    return 'accepted';
  }
  return 'accepted';
}
export async function confirmRequest({db,provider,token,ip,secret,now=new Date()}){
  const hash=tokenHash(token);if(!hash)return 'invalid';
  try{
    const cfg=await db.config();if(!cfg?.ready)return 'unavailable';
    if(!await db.reserveRates(rateBuckets(secret,ip,'',now,'confirm')))return 'invalid';
    return await withProviderLease(db,'unavailable',async()=>{
      let current=await db.config();
      if(!current?.ready)return 'unavailable';
      // A language cannot change during potentially asynchronous delivery.
      // Checking only existing broadcast IDs can release a completed freeze.
      if(current.dispatching){
        if(await settlePeriod(db,provider,{start:current.next_start,end:addDays(current.next_start,3)})!=='processed')return 'unavailable';
        current=await db.config();
      }
      const activation=newToken(),record=await db.claimToken(hash,activation);
      if(!record)return 'invalid';
      try{
        const contact=await provider.activate(record.email,record.pending_lang,current);
        await db.finishActivation(record.email,activation,record.pending_lang,contact);
        return 'confirmed';
      }catch{
        try{await db.expireActivation(record.email,activation);}catch{}
        return 'unavailable';
      }
    });
  }catch{return 'unavailable';}
}
async function eligibleMembers(db,provider,cfg,lang){
  const known=new Map((await db.knownContacts(lang)).map(r=>[r.contact_id,r.email]));
  const members=await provider.members(cfg[lang]);
  let count=0;
  for(const member of members){
    if(typeof member.unsubscribed!=='boolean')throw Error('Unverified membership');
    if(member.unsubscribed)continue;
    if(!known.has(member.id)||normalizeEmail(member.email)!==known.get(member.id))throw Error('Unconfirmed segment membership');
    count++;
  }
  return count;
}
const terminal=state=>state==='skipped'||state==='submitted';
const submitted=state=>['queued','sent','partially_sent','scheduled'].includes(state);
async function settlePeriod(db,provider,period){
  for(const lang of ['en','zh']){
    const batch=await db.batch(period.start,lang);
    if(!terminal(batch?.state))return 'blocked';
    if(batch.state==='submitted'){
      if(!batch.broadcast_id)return 'blocked';
      const status=(await provider.getBroadcast(batch.broadcast_id)).status;
      if(!['sent','canceled'].includes(status))return submitted(status)?'queued':'blocked';
    }
  }
  return await db.advancePeriod(period.start,period.end)?'processed':'initializing';
}
export async function runDigest({db,provider,works,now=new Date()}){
  try{
    let cfg=await db.config();
    if(!cfg){await db.ensureSchema(addDays(beijingDay(now),1));cfg=await db.config();}
    return await withProviderLease(db,'initializing',async()=>{
    cfg=await db.config();
    if(!cfg?.ready){
      if(!await db.claimSetup())return 'initializing';
      if(!await provider.verifiedDomain()||!quotaAllows(await provider.usage(),'confirmation'))return 'blocked';
      const ids=await provider.setupSegments();
      await db.finishSetup(ids);
      return 'initialized'; // Never send historical content on setup.
    }
    await db.cleanup();
    if(!cfg.dispatching&&!await reconcilePending(db,provider,cfg))return 'initializing';
    const period=nextPeriod(cfg.next_start,beijingDay(now));
    if(!period)return 'not_due';
    if(!await db.startDispatch(period.start))return 'initializing';
    const picks=digestWorks(works,period);
    for(const lang of ['en','zh']){
      let batch=await db.batch(period.start,lang);
      if(terminal(batch?.state))continue;
      if(batch?.state==='creating')return 'blocked'; // Unknown draft outcome; never create again.
      if(batch?.state==='sending'){
        if(!batch.broadcast_id)return 'blocked';
        const state=(await provider.getBroadcast(batch.broadcast_id)).status;
        if(!submitted(state))return 'blocked';
        await db.markSubmitted(period.start,lang,batch.broadcast_id);
        continue;
      }
      if(!batch&&!picks.length){await db.skipBatch(period.start,lang);continue;}
      if(!picks.length)return 'blocked';
      const content=renderDigest(lang,picks,period), contentHash=createHash('sha256').update(JSON.stringify(content)).digest('hex');
      if(batch?.state==='draft'&&batch.content_hash!==contentHash)return 'blocked';
      if(!await provider.verifiedDomain()||!quotaAllows(await provider.usage(),'digest'))return 'blocked';
      if(!await eligibleMembers(db,provider,cfg,lang)){await db.skipBatch(period.start,lang);continue;}
      if(!batch){
        // The unique database key is acquired before any external creation.
        if(!await db.beginBatch(period.start,lang,contentHash))return 'initializing';
        const id=await provider.createDraft({lang,segment:cfg[lang],name:'Freemy '+period.start+' '+lang,...content});
        await db.saveDraft(period.start,lang,id);
        batch={state:'draft',broadcast_id:id};
      }
      if(batch.state!=='draft'||!batch.broadcast_id)return 'blocked';
      if(!await db.beginSend(period.start,lang))return 'initializing';
      // A transport timeout leaves 'sending', with the persisted provider ID.
      // A future invocation may only query it; it must never send a second time.
      const id=await provider.sendDraft(batch.broadcast_id);
      if(id!==batch.broadcast_id)return 'blocked';
      await db.markSubmitted(period.start,lang,id);
    }
    return await settlePeriod(db,provider,period);
    });
  }catch{return 'blocked';}
}
