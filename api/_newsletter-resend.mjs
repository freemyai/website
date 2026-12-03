import { validSenderDomain, quotaAllows, confirmationMail, normalizeEmail } from '../src/newsletter-core.mjs';
import { CONTACT_EMAIL } from '../src/site-config.mjs';
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const needId=id=>{if(typeof id!=='string'||!idPattern.test(id))throw Error('Invalid provider identifier');return id;};
const segmentName=lang=>lang==='zh'?'Freemy newsletter ZH':'Freemy newsletter EN';
export function resendClient({key,domain,fetchImpl=fetch,paceMs=650}){
  if(typeof key!=='string'||!key||!validSenderDomain(domain))throw Error('Mail configuration unavailable');
  let last=0;const sender='Freemy <updates@'+domain+'>';
  async function request(path,{method='GET',body,missing=false,idempotency}={}){
    const wait=Math.max(0,last+paceMs-Date.now());
    if(wait)await new Promise(r=>setTimeout(r,wait));last=Date.now();
    const headers={Authorization:'Bearer '+key,Accept:'application/json'};
    if(body!==undefined)headers['Content-Type']='application/json';
    if(idempotency)headers['Idempotency-Key']=idempotency;
    let res;
    try {res=await fetchImpl('https://api.resend.com'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});}
    catch {throw Error('Mail provider transport unavailable');}
    if(missing&&res.status===404)return null;
    if(!res.ok)throw Error('Mail provider request failed ('+res.status+')');
    try{return await res.json();}catch{throw Error('Invalid mail provider response');}
  }
  async function list(path){
    const rows=[],seen=new Set();let cursor='';
    for(let i=0;i<12;i++){
      const result=await request(path+'?limit=100'+(cursor?'&after='+encodeURIComponent(cursor):''));
      if(!Array.isArray(result.data)||typeof result.has_more!=='boolean')throw Error('Incomplete provider list');
      for(const row of result.data){const id=needId(row.id);if(seen.has(id))throw Error('Duplicate provider row');seen.add(id);rows.push(row);}
      if(!result.has_more)return rows;
      if(!result.data.length)throw Error('Incomplete provider page');cursor=needId(result.data.at(-1).id);
    }
    throw Error('Provider list exceeds safe bound');
  }
  const usage=()=>request('/usage');
  const domains=()=>list('/domains');
  const segments=()=>list('/segments');
  const members=id=>list('/segments/'+needId(id)+'/contacts');
  async function verifiedDomain(){
    const matches=(await domains()).filter(x=>x.name===domain);
    if(matches.length!==1)return false;
    const d=matches[0];
    return d.status==='verified'&&d.open_tracking===false&&d.click_tracking===false;
  }
  async function confirm(email,lang,token,hash){
    if(!quotaAllows(await usage(),'confirmation'))throw Error('Confirmation quota unavailable');
    const content=confirmationMail(lang,token);
    const result=await request('/emails',{method:'POST',idempotency:'freemy-confirm/'+hash,body:{from:sender,to:[email],reply_to:[CONTACT_EMAIL],...content}});
    return needId(result.id);
  }
  async function setupSegments(){
    let existing=await segments(), result={};
    for(const lang of ['en','zh']){
      const matches=existing.filter(x=>x.name===segmentName(lang));
      if(matches.length>1)throw Error('Duplicate newsletter segments');
      if(matches.length===1){
        if((await members(matches[0].id)).length)throw Error('Unowned segment is not empty');
        result[lang]=needId(matches[0].id);
      }else{
        result[lang]=needId((await request('/segments',{method:'POST',body:{name:segmentName(lang)}})).id);
      }
    }
    if(result.en===result.zh)throw Error('Language segment collision');return result;
  }
  async function activate(email,lang,config){
    const contact=await request('/contacts/'+encodeURIComponent(email),{missing:true});
    const target=needId(config[lang]), other=needId(config[lang==='zh'?'en':'zh']);
    if(!contact){
      if(!quotaAllows(await usage(),'contact'))throw Error('Contact quota unavailable');
      return needId((await request('/contacts',{method:'POST',body:{email,unsubscribed:false,segments:[{id:target}]}})).id);
    }
    const id=needId(contact.id);
    if(normalizeEmail(contact.email)!==email||typeof contact.unsubscribed!=='boolean')throw Error('Contact identity unavailable');
    // Never manipulate other segments; only the two dedicated Freemy segments.
    const listFor=await list('/contacts/'+id+'/segments');
    if(contact.unsubscribed&&listFor.some(x=>x.id!==target&&x.id!==other))throw Error('Unrelated subscription preferences');
    if(listFor.some(x=>x.id===other))await request('/contacts/'+id+'/segments/'+other,{method:'DELETE'});
    if(!listFor.some(x=>x.id===target))await request('/contacts/'+id+'/segments/'+target,{method:'POST'});
    if(contact.unsubscribed===true)await request('/contacts/'+id,{method:'PATCH',body:{unsubscribed:false}});
    return id;
  }
  async function reconcileActivation(record,config){
    const contact=await request('/contacts/'+encodeURIComponent(record.email),{missing:true});
    if(!contact)return {state:'cleared'};
    const id=needId(contact.id);
    if(normalizeEmail(contact.email)!==record.email||typeof contact.unsubscribed!=='boolean')throw Error('Contact identity unavailable');
    const listFor=await list('/contacts/'+id+'/segments');
    const own=['en','zh'].filter(lang=>listFor.some(s=>s.id===needId(config[lang])));
    // An unsubscribe wins; do not turn it back on while recovering.
    if(!contact.unsubscribed&&own.length===1&&own[0]===record.pending_lang)return {state:'confirmed',contact:id};
    if(!contact.unsubscribed&&own.length===1&&own[0]===record.active_lang&&id===record.contact_id)return {state:'previous'};
    // Ambiguous/partially applied enrollment: remove only Freemy membership
    // instead of risking a duplicate or silently re-enabling any subscription.
    for(const lang of own)await request('/contacts/'+id+'/segments/'+config[lang],{method:'DELETE'});
    return {state:'cleared'};
  }
  async function createDraft({segment,name,subject,html,text}){
    return needId((await request('/broadcasts',{method:'POST',body:{name,from:sender,segment_id:needId(segment),reply_to:[CONTACT_EMAIL],subject,html,text,send:false}})).id);
  }
  async function sendDraft(id){return needId((await request('/broadcasts/'+needId(id)+'/send',{method:'POST',body:{}})).id);}
  const getBroadcast=id=>request('/broadcasts/'+needId(id));
  async function emailDelivery(id){
    const status=(await request('/emails/'+needId(id))).last_event;
    return ['sent','delivered','delivery_delayed','bounced','complained','failed','suppressed','scheduled','queued'].includes(status)?status:'unknown';
  }
  return {usage,verifiedDomain,segments,members,setupSegments,confirm,activate,reconcileActivation,createDraft,sendDraft,getBroadcast,emailDelivery};
}
export const configuredResend=(env=process.env)=>resendClient({key:env.NEWS_RESEND_API_KEY,domain:env.NEWS_RESEND_EMAIL_DOMAIN});
