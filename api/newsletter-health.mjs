import { neon } from '@neondatabase/serverless';
import { configuredResend } from './_newsletter-resend.mjs';
import { validSenderDomain, quotaAllows } from '../src/newsletter-core.mjs';

// Only Vercel's protected preview can run this narrow, non-mutating check.
// No secrets, addresses, contact lists, raw responses or database content leave it.
export async function readOnlyPreflight(env,{db,provider,domain}){
  if(env!=='preview')return null;
  const check=async fn=>{try{return !!(await fn());}catch{return false;}};
  const database=await check(db);
  const verifiedSender=await check(()=>provider.verifiedDomain());
  const quota=await check(async()=>quotaAllows(await provider.usage(),'confirmation'));
  const segmentsReadable=await check(async()=>Array.isArray(await provider.segments()));
  return {database,verifiedSender,quota,segmentsReadable,domain:validSenderDomain(domain)?domain:null};
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');
  if(process.env.VERCEL_ENV!=='preview'||req.method!=='GET'){res.statusCode=404;return res.end();}
  let provider;
  try{provider=configuredResend();}catch{res.statusCode=503;return res.end('Configuration unavailable');}
  const data=await readOnlyPreflight(process.env.VERCEL_ENV,{provider,domain:process.env.NEWS_RESEND_EMAIL_DOMAIN,db:async()=>{const sql=neon(process.env.DATABASE_URL);const rows=await sql`select 1 as ready`;return rows[0]?.ready===1;}});
  res.setHeader('Content-Type','application/json; charset=utf-8');return res.end(JSON.stringify(data));
}
