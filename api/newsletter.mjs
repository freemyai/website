import { newsletterDb } from './_newsletter-db.mjs';
import { configuredResend } from './_newsletter-resend.mjs';
import { subscribeRequest, confirmRequest, requestOriginAllowed } from './_newsletter-flow.mjs';
import { validSenderDomain, langFor } from '../src/newsletter-core.mjs';
import { SITE_ORIGIN } from '../src/site-config.mjs';
import { escapeHtml } from '../src/catalog.mjs';

const secretValid=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s);
export function enabledFor(env=process.env){
  return env.VERCEL_ENV==='production'&&env.FREEMY_NEWSLETTER_DISABLED!=='1'&&!!env.DATABASE_URL&&!!env.NEWS_RESEND_API_KEY&&validSenderDomain(env.NEWS_RESEND_EMAIL_DOMAIN)&&secretValid(env.FREEMY_NEWSLETTER_HASH_SECRET)&&secretValid(env.CRON_SECRET);
}
export function parseFormBody(raw,type,length){
  if(typeof type!=='string'||!/^application\/x-www-form-urlencoded(?:\s*;.*)?$/i.test(type)||!Number.isFinite(length)||length<0||length>2048)return null;
  const out=Object.create(null);
  let entries;
  if(typeof raw==='string'){if(raw.length>2048)return null;entries=new URLSearchParams(raw).entries();}
  else if(raw&&typeof raw==='object'&&!Array.isArray(raw)){entries=Object.entries(raw);}
  else return null;
  for(const [key,value] of entries){
    if(!['email','website','token'].includes(key)||Object.hasOwn(out,key)||typeof value!=='string'||value.length>300)return null;
    out[key]=value;
  }
  return {...out};
}
function page(lang,heading,message,body=''){
  const zh=lang==='zh';
  return '<!doctype html><html lang="'+(zh?'zh-CN':'en')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>'+escapeHtml(heading)+' · Freemy</title><link rel="stylesheet" href="/assets/style.css"></head><body class="newsletter-standalone"><main class="newsletter-page"><p class="eyebrow">FREEMY / UPDATES</p><h1>'+escapeHtml(heading)+'</h1><p>'+escapeHtml(message)+'</p>'+body+'<p><a href="'+(zh?'/zh/':'/')+'">'+(zh?'返回 Freemy':'Back to Freemy')+' ↗</a></p></main></body></html>';
}
const copy={
  en:{accepted:"If your request is eligible, you'll receive a confirmation email. Check your spam folder; if it doesn't arrive, you can try again later.",invalid:'Please enter a valid email address or use a new confirmation link.',unavailable:'Subscriptions are temporarily unavailable. Please try again later.',confirmed:'Your subscription is confirmed. You’ll receive the three-day digest when new creations are added. Every digest includes an unsubscribe link.'},
  zh:{accepted:'如果申请符合条件，你将收到确认邮件。请检查垃圾邮件文件夹，如未收到，可稍后重试。',invalid:'请输入有效邮箱，或重新申请确认链接。',unavailable:'订阅服务暂不可用，请稍后重试。',confirmed:'订阅已确认。有新作品时，你将收到三日精选摘要。每封邮件都包含退订链接。'}
};
function confirmationPage(lang){
  const zh=lang==='zh';
  const heading=zh?'确认你的订阅':'Confirm your subscription';
  const message=zh?'点击下方按钮后，你才会加入 Freemy 的三日作品更新名单。':'You’ll only join Freemy’s three-day creation digest after pressing the confirmation button.';
  const form='<form id="newsletter-confirm" method="post" action="/api/newsletter?op=confirm&amp;lang='+lang+'"><input type="hidden" name="token" id="newsletter-token"><button class="button button-dark" disabled type="submit">'+(zh?'确认订阅':'Confirm subscription')+'</button><p id="newsletter-confirm-status" role="status"></p><noscript>'+(zh?'请开启 JavaScript 后重新打开确认链接。':'Please enable JavaScript and reopen the confirmation link.')+'</noscript></form><script type="module" src="/assets/newsletter-confirm.mjs"></script>';
  return page(lang,heading,message,form);
}
export async function newsletterRoute({op,method,lang:input,enabled,origin,body,ip,service}){
  const lang=langFor(input),strings=copy[lang];
  if(method==='GET'&&op==='status'){
    let ready=false;try{ready=enabled&&await service.ready();}catch{}
    return {code:200,data:{ready:!!ready},statusResponse:true};
  }
  if(!enabled)return {code:503,message:strings.unavailable};
  if(method==='GET'&&op==='confirm')return {code:200,html:confirmationPage(lang)};
  if(method!=='POST'||!['subscribe','confirm'].includes(op))return {code:405,message:strings.invalid};
  if(!requestOriginAllowed(origin))return {code:403,message:strings.invalid};
  if(!body)return {code:400,message:strings.invalid};
  const outcome=op==='subscribe'?await service.subscribe({email:body.email,trap:body.website,lang,ip}):await service.confirm({token:body.token,lang,ip});
  const code=outcome==='invalid'?400:outcome==='unavailable'?503:200;
  return {code,message:strings[outcome]||strings.unavailable};
}
export default async function handler(req,res){
  const enabled=enabledFor(),url=new URL(req.url||'/api/newsletter',SITE_ORIGIN),lang=langFor(url.searchParams.get('lang')),op=url.searchParams.get('op');
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  const db=()=>newsletterDb(), provider=()=>configuredResend();
  const service={
    ready:async()=>!!(await db().config())?.ready,
    subscribe:data=>subscribeRequest({...data,db:db(),provider:provider(),secret:process.env.FREEMY_NEWSLETTER_HASH_SECRET}),
    confirm:data=>confirmRequest({...data,db:db(),provider:provider(),secret:process.env.FREEMY_NEWSLETTER_HASH_SECRET})
  };
  let result;
  try{
    const length=req.headers['content-length']===undefined?0:Number(req.headers['content-length']);
    const body=req.method==='POST'?parseFormBody(req.body,req.headers['content-type'],length):null;
    const forwarded=req.headers['x-vercel-forwarded-for'];
    const ip=typeof forwarded==='string'&&forwarded.length<100?forwarded.split(',')[0].trim():'unknown';
    result=await newsletterRoute({op,method:req.method,lang,enabled,origin:req.headers.origin,body,ip,service});
  }catch{result={code:503,message:copy[lang].unavailable};}
  res.statusCode=result.code;
  if(result.statusResponse||(!result.html&&String(req.headers.accept||'').includes('application/json'))){
    if(result.statusResponse&&result.data?.ready===true)res.setHeader('Cache-Control','public, max-age=30, s-maxage=120');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    return res.end(JSON.stringify(result.data||{message:result.message}));
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.end(result.html||page(lang,lang==='zh'?'Freemy 邮件订阅':'Freemy newsletter',result.message));
}
