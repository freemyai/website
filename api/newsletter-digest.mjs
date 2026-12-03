import fs from 'node:fs';
import { newsletterDb } from './_newsletter-db.mjs';
import { configuredResend } from './_newsletter-resend.mjs';
import { runDigest } from './_newsletter-flow.mjs';
import { authorizeCron } from '../src/newsletter-core.mjs';
import { enabledFor } from './newsletter.mjs';

export async function newsletterReport(db,provider){
  const cfg=await db.config();if(!cfg?.ready)return {ready:false};
  const {counts,latestMail}=await db.summary();
  const active=rows=>rows.filter(x=>x.unsubscribed===false).length;
  const result={ready:true,nextPeriodStart:cfg.next_start,dispatching:cfg.dispatching,...counts};
  try{
    result.providerActiveEn=active(await provider.members(cfg.en));
    result.providerActiveZh=active(await provider.members(cfg.zh));
    result.latestConfirmationDelivery=latestMail?await provider.emailDelivery(latestMail):'none';
  }catch{result.providerReport='unavailable';}
  return result; // No emails, tokens, identifiers or provider bodies.
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Type','application/json; charset=utf-8');
  if(req.method!=='GET'||!enabledFor()||!authorizeCron(req.headers.authorization,process.env.CRON_SECRET)){res.statusCode=401;return res.end('{"error":"unauthorized"}');}
  let state='blocked';
  try{
    if(new URL(req.url||'/api/newsletter-digest/','https://freemy.ai').searchParams.get('op')==='report')return res.end(JSON.stringify(await newsletterReport(newsletterDb(),configuredResend())));
    // This file is the independently reviewed AI gallery, not candidates or
    // references. The build validates its artwork and all localized entries.
    const works=JSON.parse(fs.readFileSync(new URL('../data/gallery.json',import.meta.url),'utf8'));
    state=await runDigest({db:newsletterDb(),provider:configuredResend(),works});
  }catch{}
  if(state==='blocked'){res.statusCode=503;console.warn('Newsletter digest paused; inspect provider/cursor state.');}
  return res.end(JSON.stringify({state}));
}
