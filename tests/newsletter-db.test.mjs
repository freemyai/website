import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { newsletterDbForSql } from '../api/_newsletter-db.mjs';

// Run the actual migration and SQL in PostgreSQL (WASM memory DB).
// This only adapts the Neon tagged-template transport; no live data or mail.
function client(engine){
  const tag=(parts,...values)=>{
    const text=parts.reduce((a,p,i)=>a+(i?'$'+i:'')+p,'');
    return {text,values,then(resolve,reject){return engine.query(text,values).then(r=>r.rows).then(resolve,reject);}};
  };
  tag.transaction=queries=>engine.transaction(async tx=>{
    const result=[];for(const q of queries)result.push((await tx.query(q.text,q.values)).rows);return result;
  });
  return tag;
}
test('real database migration: a narrow reservation rejection does not consume a global slot',async()=>{
  const engine=new PGlite();try{
    const db=newsletterDbForSql(client(engine));await db.ensureSchema('2026-12-04');
    const expires=new Date('2026-12-05T00:00:00Z'),g={key:'global',limit:2,expires},a={key:'A',limit:1,expires},b={key:'B',limit:1,expires};
    assert.equal(await db.reserveRates([g,a]),true);
    assert.equal(await db.reserveRates([g,a]),false);
    assert.equal(await db.reserveRates([g,b]),true,'a rejected narrow request must roll back its global increment');
    assert.equal(await db.reserveRates([g,{key:'C',limit:1,expires}]),false);
  }finally{await engine.close();}
});
test('real database migration: one provider operation may reserve headroom, owner-bound release and dispatch persists',async()=>{
  const engine=new PGlite();try{
    const db=newsletterDbForSql(client(engine));await db.ensureSchema('2026-12-04');
    assert.equal(await db.acquireProvider('owner1'),true);
    assert.equal(await db.acquireProvider('owner2'),false);
    await db.releaseProvider('wrong');assert.equal(await db.acquireProvider('owner2'),false);
    await db.releaseProvider('owner1');assert.equal(await db.acquireProvider('owner2'),true);
    await db.finishSetup({en:'en',zh:'zh'});
    assert.equal(await db.startDispatch('2026-12-04'),true);assert.equal((await db.config()).dispatching,true);
    assert.equal(await db.advancePeriod('2026-12-04','2026-12-07'),false);
    await db.skipBatch('2026-12-04','en');await db.skipBatch('2026-12-04','zh');
    assert.equal(await db.advancePeriod('2026-12-04','2026-12-07'),true);assert.equal((await db.config()).dispatching,false);
  }finally{await engine.close();}
});
test('real database migration retains consumed consent for resolution, then clears abandoned activation',async()=>{
  const engine=new PGlite();try{
    const db=newsletterDbForSql(client(engine));await db.ensureSchema('2026-12-04');
    await db.reserveToken('one@example.com','en','hash');
    await db.markConfirmationSent('one@example.com','hash','opaque-provider-id');
    const summary=await db.summary();
    assert.deepEqual(summary.counts,{pending:1,confirmed_en:0,confirmed_zh:0,unresolved:0});
    assert.equal(summary.latestMail,'opaque-provider-id');
    const consent=await db.claimToken('hash','activation');
    assert.equal(consent.email,'one@example.com');
    assert.equal(await db.claimToken('hash','later'),null);
    await db.expireActivation('one@example.com','activation');
    const pending=await db.pendingActivations();
    assert.equal(pending.length,1);assert.equal(pending[0].activation_id,'activation');
    await db.clearActivation(pending[0].email,pending[0].activation_id,true);
    assert.equal((await db.pendingActivations()).length,0);
    assert.equal((await db.knownContacts('en')).length,0);
  }finally{await engine.close();}
});
