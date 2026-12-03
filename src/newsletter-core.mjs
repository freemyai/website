import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { eligibleForGallery, escapeHtml } from './catalog.mjs';
import { creatorName } from './i18n.mjs';
import { SITE_ORIGIN, CONTACT_EMAIL } from './site-config.mjs';

const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
export const validSenderDomain=d=>d==='freemy.ai'||d==='news.freemy.ai';
export const langFor=l=>l==='zh'?'zh':'en';
export function normalizeEmail(raw){
  if(typeof raw!=='string'||raw.length>254||/[\x00-\x1f\x7f]/.test(raw))return null;
  const email=raw.trim().toLowerCase(), parts=email.split('@');
  if(parts.length!==2)return null;
  const [local,domain]=parts;
  if(!local||local.length>64||local.startsWith('.')||local.endsWith('.')||local.includes('..')||!(/^[a-z0-9!#$%&'*+\-/=?^_`{|}~.]+$/.test(local)))return null;
  const labels=domain.split('.');
  if(labels.length<2||labels.some(x=>!(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)))||!(/^[a-z]{2,63}$/.test(labels.at(-1))))return null;
  return email;
}
export const newToken=()=>randomBytes(32).toString('base64url');
export const tokenHash=t=>typeof t==='string'&&tokenPattern.test(t)?createHash('sha256').update(t).digest('hex'):null;
export const keyedHash=(secret,kind,value)=>createHmac('sha256',secret).update(kind+':'+value).digest('hex');
export function authorizeCron(header,secret){
  if(typeof secret!=='string'||!tokenPattern.test(secret)||typeof header!=='string'||header.length>100)return false;
  const digest=s=>createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(header),digest('Bearer '+secret));
}
export const beijingDay=(now=new Date())=>new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
export function addDays(day,n){
  const time=Date.parse(day+'T00:00:00Z');
  if(!dayPattern.test(day)||!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==day||!Number.isSafeInteger(n))throw Error('Invalid calendar day');
  return new Date(time+n*86400000).toISOString().slice(0,10);
}
export function nextPeriod(cursor,today){
  const end=addDays(cursor,3);
  return end<=today?{start:cursor,end}:null;
}
export function digestWorks(works,period){
  return works.filter(w=>eligibleForGallery(w)&&dayPattern.test(w.added_at||'')&&w.added_at>=period.start&&w.added_at<period.end&&/^[a-z0-9-]+$/.test(w.slug)&&/^\/media\/[a-z0-9-]+\.webp$/.test(w.media.poster.src)&&w.verification?.level!=='unverified')
    .sort((a,b)=>b.added_at.localeCompare(a.added_at)||(a.editorial.featured_order??999)-(b.editorial.featured_order??999)||a.id.localeCompare(b.id)).slice(0,8);
}
const mailEscape=s=>escapeHtml(String(s??'')).replaceAll('{','&#123;').replaceAll('}','&#125;');
function workUrl(w,lang){return SITE_ORIGIN+(lang==='en'?'/en':'')+'/works/'+w.slug+'/?utm_source=newsletter&utm_medium=email&utm_campaign=weekly-picks';}
export function renderDigest(lang,works,period){
  if(!works.length)return null;
  const zh=lang==='zh', subject=(zh?'Freemy · 三日作品精选':'Freemy · New creations')+' ('+period.start+' – '+addDays(period.end,-1)+')';
  const title=zh?'发现下一份灵感':'Your next discovery';
  const lead=zh?'这三天，我们新收录了一些值得体验的 AI 创意作品。':'Discover our latest curated AI creations from the past three days.';
  const cards=works.map(w=>{
    const t=w.locales[lang],url=mailEscape(workUrl(w,lang)),cover=mailEscape(SITE_ORIGIN+w.media.poster.src),creator=creatorName(w,lang);
    return '<div style="border:1px solid #e2e6df;border-radius:10px;margin:18px 0;padding:14px"><a href="'+url+'" style="color:#183d2f;text-decoration:none"><img src="'+cover+'" alt="'+mailEscape(t.title)+'" width="560" style="display:block;width:100%;max-width:560px;border-radius:7px;height:auto"><h2 style="font-size:19px;margin:12px 0 5px">'+mailEscape(t.title)+'</h2></a><p style="margin:0;color:#66736b">'+mailEscape(creator||'')+'</p><p>'+mailEscape(t.summary)+'</p><a href="'+url+'">'+(zh?'查看作品':'Explore creation')+' ↗</a></div>';
  }).join('');
  const footer=zh?'你收到这封邮件是因为主动确认订阅了 Freemy 三日作品摘要。':'You received this because you confirmed your subscription to Freemy’s three-day digest.';
  const label=zh?'退订':'Unsubscribe';
  const html='<!doctype html><html lang="'+(zh?'zh-CN':'en')+'"><body style="background:#f7f7f2;color:#202723;font:16px/1.55 Arial,sans-serif;padding:16px"><main style="max-width:600px;margin:auto;background:white;padding:24px;border-radius:14px"><p style="letter-spacing:2px;color:#38634c;font-weight:bold">FREEMY</p><h1>'+title+'</h1><p>'+lead+'</p>'+cards+'<p><a href="'+SITE_ORIGIN+(zh?'/zh/':'/')+'">'+(zh?'探索 Freemy':'Explore Freemy')+'</a></p><hr style="border:0;border-top:1px solid #ddd"><p style="font-size:13px;color:#66736b">'+footer+' <a href="{{{RESEND_UNSUBSCRIBE_URL}}}">'+label+'</a> · <a href="mailto:'+CONTACT_EMAIL+'">'+CONTACT_EMAIL+'</a></p></main></body></html>';
  const text=title+'\n'+lead+'\n\n'+works.map(w=>w.locales[lang].title+' — '+creatorName(w,lang)+'\n'+w.locales[lang].summary+'\n'+workUrl(w,lang)).join('\n\n')+'\n\n'+footer+'\n'+label+': {{{RESEND_UNSUBSCRIBE_URL}}}';
  return {subject,html,text};
}
function integerCount(x){return Number.isSafeInteger(x)&&x>=0;}
function below(m,cap,inclusive=false){
  return m&&integerCount(m.used)&&integerCount(m.limit)&&m.limit>0&&(inclusive?m.used<=Math.min(cap,m.limit):m.used<Math.min(cap,m.limit));
}
export function quotaAllows(usage,kind){
  if(kind==='confirmation')return !!(below(usage?.emails?.daily,80)&&below(usage?.emails?.monthly,2500)&&below(usage?.contacts,900));
  if(kind==='contact')return !!below(usage?.contacts,900);
  if(kind==='digest')return !!below(usage?.contacts,900,true);
  return false;
}
export function confirmationMail(lang,token){
  if(!tokenHash(token))throw Error('Invalid confirmation token');
  const zh=lang==='zh', subject=zh?'确认订阅 Freemy':'Confirm your Freemy subscription';
  // The token is a URL fragment, not a query or request path; GET never activates.
  const url=SITE_ORIGIN+'/api/newsletter?op=confirm&lang='+lang+'#'+token;
  const body=zh?'你请求了每三天一次的 Freemy 作品更新摘要。请在 48 小时内打开以下页面，并点击确认订阅。若不是你发起的请求，无需操作。':'You requested Freemy’s three-day digest. Open the page and explicitly confirm within 48 hours. If you did not request this email, no action is needed.';
  return {subject,html:'<h1>'+subject+'</h1><p>'+body+'</p><p><a href="'+mailEscape(url)+'">'+(zh?'打开确认页面':'Open confirmation page')+'</a></p>',text:subject+'\n\n'+body+'\n'+url};
}
