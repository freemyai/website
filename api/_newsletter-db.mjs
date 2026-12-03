import { neon } from '@neondatabase/serverless';

// No production connection is opened while importing this module.
export function newsletterDb(connection=process.env.DATABASE_URL){
  if(!connection)throw Error('Newsletter database unavailable');
  return newsletterDbForSql(neon(connection));
}
export function newsletterDbForSql(sql){
  async function config(){
    try{
      const [row]=await sql`SELECT ready, en_segment AS en, zh_segment AS zh, next_start::text,dispatching FROM freemy_newsletter.settings WHERE singleton=true`;
      return row||null;
    }catch(e){if(['42P01','3F000'].includes(e?.code))return null;throw e;}
  }
  async function ensureSchema(firstDay){
    await sql.transaction([
      sql`CREATE SCHEMA IF NOT EXISTS freemy_newsletter`,
      sql`CREATE TABLE IF NOT EXISTS freemy_newsletter.settings (
        singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
        ready boolean NOT NULL DEFAULT false, en_segment text, zh_segment text,
        next_start date NOT NULL, setup_until timestamptz,
        dispatching boolean NOT NULL DEFAULT false, provider_lock_id text, provider_lock_until timestamptz,
        CHECK (NOT ready OR (en_segment IS NOT NULL AND zh_segment IS NOT NULL AND en_segment<>zh_segment)))`,
      sql`CREATE TABLE IF NOT EXISTS freemy_newsletter.registrations (
        email text PRIMARY KEY CHECK (length(email)<=254),
        pending_lang text NOT NULL CHECK (pending_lang IN ('en','zh')),
        token_hash text UNIQUE, token_expires timestamptz, last_requested_at timestamptz NOT NULL DEFAULT now(),
        last_mail_id text, mail_sent_at timestamptz,
        activation_id text, activation_until timestamptz,
        active_lang text CHECK (active_lang IN ('en','zh')),
        contact_id text UNIQUE, confirmed_at timestamptz,
        CHECK ((contact_id IS NULL AND active_lang IS NULL AND confirmed_at IS NULL) OR (contact_id IS NOT NULL AND active_lang IS NOT NULL AND confirmed_at IS NOT NULL)))`,
      sql`CREATE TABLE IF NOT EXISTS freemy_newsletter.rate_limits (
        bucket text PRIMARY KEY, hits integer NOT NULL CHECK(hits>0), expires_at timestamptz NOT NULL)`,
      sql`CREATE OR REPLACE FUNCTION freemy_newsletter.reserve_rates(request jsonb) RETURNS boolean
        LANGUAGE plpgsql AS $$
        DECLARE entry jsonb; reserved integer;
        BEGIN
          FOR entry IN SELECT value FROM jsonb_array_elements(request) LOOP
            INSERT INTO freemy_newsletter.rate_limits(bucket,hits,expires_at)
              VALUES(entry->>'key',1,(entry->>'expires')::timestamptz)
              ON CONFLICT(bucket) DO UPDATE SET hits=freemy_newsletter.rate_limits.hits+1
              WHERE freemy_newsletter.rate_limits.hits<(entry->>'limit')::integer RETURNING hits INTO reserved;
            IF NOT FOUND THEN RAISE EXCEPTION 'Rate limit reached' USING ERRCODE='P0001'; END IF;
          END LOOP;
          RETURN true;
        EXCEPTION WHEN SQLSTATE 'P0001' THEN
          -- PostgreSQL rolls back the entire enclosing block on this exception.
          RETURN false;
        END; $$`,
      sql`CREATE TABLE IF NOT EXISTS freemy_newsletter.batches (
        period_start date NOT NULL, lang text NOT NULL CHECK(lang IN ('en','zh')),
        state text NOT NULL CHECK(state IN ('creating','draft','sending','submitted','skipped')),
        broadcast_id text UNIQUE, content_hash text, updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(period_start,lang),
        CHECK(state NOT IN ('draft','sending','submitted') OR broadcast_id IS NOT NULL))`,
      sql`INSERT INTO freemy_newsletter.settings(singleton,next_start) VALUES(true,${firstDay}::date) ON CONFLICT DO NOTHING`
    ]);
  }
  async function claimSetup(){
    const rows=await sql`UPDATE freemy_newsletter.settings SET setup_until=now()+interval '10 minutes'
      WHERE singleton=true AND NOT ready AND (setup_until IS NULL OR setup_until<now()) RETURNING singleton`;
    return rows.length===1;
  }
  async function finishSetup(ids){
    const rows=await sql`UPDATE freemy_newsletter.settings SET ready=true,en_segment=${ids.en},zh_segment=${ids.zh},setup_until=NULL WHERE singleton=true AND NOT ready RETURNING singleton`;
    if(rows.length!==1)throw Error('Newsletter setup state changed');
  }
  async function reserveRates(buckets){
    const [row]=await sql`SELECT freemy_newsletter.reserve_rates(${JSON.stringify(buckets)}::jsonb) AS reserved`;
    return row?.reserved===true;
  }
  async function acquireProvider(owner){
    return (await sql`UPDATE freemy_newsletter.settings SET provider_lock_id=${owner},provider_lock_until=now()+interval '180 seconds'
      WHERE singleton=true AND (provider_lock_until IS NULL OR provider_lock_until<now()) RETURNING singleton`).length===1;
  }
  async function releaseProvider(owner){
    await sql`UPDATE freemy_newsletter.settings SET provider_lock_id=NULL,provider_lock_until=NULL WHERE singleton=true AND provider_lock_id=${owner}`;
  }
  async function startDispatch(start){
    return (await sql`UPDATE freemy_newsletter.settings SET dispatching=true WHERE singleton=true AND ready AND next_start=${start}::date RETURNING singleton`).length===1;
  }
  async function reserveToken(email,lang,hash){
    const rows=await sql`INSERT INTO freemy_newsletter.registrations(email,pending_lang,token_hash,token_expires,last_requested_at)
      VALUES(${email},${lang},${hash},now()+interval '48 hours',now())
      ON CONFLICT(email) DO UPDATE SET pending_lang=EXCLUDED.pending_lang,token_hash=EXCLUDED.token_hash,
        token_expires=EXCLUDED.token_expires,last_requested_at=now(),activation_id=NULL,activation_until=NULL
      WHERE freemy_newsletter.registrations.last_requested_at<now()-interval '1 hour'
        AND freemy_newsletter.registrations.activation_id IS NULL
      RETURNING email`;
    return rows.length===1;
  }
  async function markConfirmationSent(email,hash,id){
    await sql`UPDATE freemy_newsletter.registrations SET last_mail_id=${id},mail_sent_at=now() WHERE email=${email} AND token_hash=${hash}`;
  }
  async function summary(){
    const [counts]=await sql`SELECT
      (count(*) FILTER(WHERE token_hash IS NOT NULL AND token_expires>now()))::int AS pending,
      (count(*) FILTER(WHERE active_lang='en'))::int AS confirmed_en,
      (count(*) FILTER(WHERE active_lang='zh'))::int AS confirmed_zh,
      (count(*) FILTER(WHERE activation_id IS NOT NULL))::int AS unresolved
      FROM freemy_newsletter.registrations`;
    const [latest]=await sql`SELECT last_mail_id FROM freemy_newsletter.registrations WHERE last_mail_id IS NOT NULL ORDER BY mail_sent_at DESC LIMIT 1`;
    return {counts,latestMail:latest?.last_mail_id||null};
  }
  async function claimToken(hash,activation){
    const [row]=await sql`UPDATE freemy_newsletter.registrations
      SET token_hash=NULL,token_expires=NULL,activation_id=${activation},activation_until=now()+interval '180 seconds'
      WHERE token_hash=${hash} AND token_expires>now() AND NOT (SELECT dispatching FROM freemy_newsletter.settings WHERE singleton=true)
      RETURNING email,pending_lang`;
    return row||null;
  }
  async function finishActivation(email,activation,lang,contact){
    const rows=await sql`UPDATE freemy_newsletter.registrations
      SET active_lang=${lang},contact_id=${contact},confirmed_at=now(),activation_id=NULL,activation_until=NULL
      WHERE email=${email} AND activation_id=${activation} RETURNING email`;
    if(rows.length!==1)throw Error('Newsletter activation state changed');
  }
  async function expireActivation(email,activation){
    await sql`UPDATE freemy_newsletter.registrations SET activation_until=now()-interval '1 second' WHERE email=${email} AND activation_id=${activation}`;
  }
  async function pendingActivations(email=null){
    return sql`SELECT email,pending_lang,active_lang,contact_id,activation_id FROM freemy_newsletter.registrations
      WHERE activation_id IS NOT NULL AND activation_until<=now()
        AND (${email}::text IS NULL OR email=${email}::text) ORDER BY last_requested_at LIMIT 10`;
  }
  async function clearActivation(email,activation,clearActive){
    await sql`UPDATE freemy_newsletter.registrations SET activation_id=NULL,activation_until=NULL,
      active_lang=CASE WHEN ${clearActive} THEN NULL ELSE active_lang END,
      contact_id=CASE WHEN ${clearActive} THEN NULL ELSE contact_id END,
      confirmed_at=CASE WHEN ${clearActive} THEN NULL ELSE confirmed_at END
      WHERE email=${email} AND activation_id=${activation}`;
  }
  const knownContacts=lang=>sql`SELECT contact_id,email FROM freemy_newsletter.registrations WHERE active_lang=${lang} AND confirmed_at IS NOT NULL`;
  async function cleanup(){
    await sql.transaction([
      sql`DELETE FROM freemy_newsletter.rate_limits WHERE expires_at<now()`,
      sql`DELETE FROM freemy_newsletter.registrations WHERE confirmed_at IS NULL AND activation_id IS NULL AND last_requested_at<now()-interval '48 hours'`,
      sql`UPDATE freemy_newsletter.registrations SET token_hash=NULL,token_expires=NULL WHERE token_expires<now()`
    ]);
  }
  async function batch(start,lang){const [row]=await sql`SELECT state,broadcast_id,content_hash FROM freemy_newsletter.batches WHERE period_start=${start}::date AND lang=${lang}`;return row||null;}
  async function beginBatch(start,lang,contentHash){return (await sql`INSERT INTO freemy_newsletter.batches(period_start,lang,state,content_hash) VALUES(${start}::date,${lang},'creating',${contentHash}) ON CONFLICT DO NOTHING RETURNING state`).length===1;}
  async function skipBatch(start,lang){await sql`INSERT INTO freemy_newsletter.batches(period_start,lang,state) VALUES(${start}::date,${lang},'skipped')
    ON CONFLICT(period_start,lang) DO UPDATE SET state='skipped',updated_at=now() WHERE freemy_newsletter.batches.state='draft'`;}
  async function saveDraft(start,lang,id){if((await sql`UPDATE freemy_newsletter.batches SET state='draft',broadcast_id=${id},updated_at=now() WHERE period_start=${start}::date AND lang=${lang} AND state='creating' RETURNING state`).length!==1)throw Error('Draft state changed');}
  async function beginSend(start,lang){return (await sql`UPDATE freemy_newsletter.batches SET state='sending',updated_at=now() WHERE period_start=${start}::date AND lang=${lang} AND state='draft' RETURNING state`).length===1;}
  async function markSubmitted(start,lang,id){await sql`UPDATE freemy_newsletter.batches SET state='submitted',updated_at=now() WHERE period_start=${start}::date AND lang=${lang} AND broadcast_id=${id} AND state='sending'`;}
  async function advancePeriod(start,end){
    return (await sql`UPDATE freemy_newsletter.settings SET next_start=${end}::date,dispatching=false WHERE singleton=true AND next_start=${start}::date
      AND (SELECT count(*) FROM freemy_newsletter.batches WHERE period_start=${start}::date AND state IN ('submitted','skipped'))=2 RETURNING singleton`).length===1;
  }
  return {config,ensureSchema,claimSetup,finishSetup,reserveRates,acquireProvider,releaseProvider,startDispatch,reserveToken,markConfirmationSent,summary,claimToken,finishActivation,expireActivation,pendingActivations,clearActivation,knownContacts,cleanup,batch,beginBatch,skipBatch,saveDraft,beginSend,markSubmitted,advancePeriod};
}
