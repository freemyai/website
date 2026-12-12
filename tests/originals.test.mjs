import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalog} from '../src/validate.mjs';
import {buildPageManifest} from '../src/page-manifest.mjs';
import {buildSeo} from '../src/seo.mjs';
import {tapePool} from '../src/mixtape.mjs';
import {trackIds} from '../assets/tape-core.mjs';
import {localizedPath} from '../src/catalog.mjs';
import {createTracker} from '../assets/analytics.mjs';
import {localISO,validDay,monthPlan,drawBox,randomFor,readBox,readDay,readMatch,challenge,timingScore,cardHash,readCard} from '../assets/originals-core.mjs';

const catalog=loadCatalog(),pool=tapePool(catalog,'en'),keys=pool.map(x=>x.id);
test('calendar follows local dates and never repeats a live pick within a full month',()=>{
  assert.equal(localISO(new Date(2028,1,29,23,59)),'2028-02-29');
  assert.equal(validDay('2026-02-29'),false);
  assert.equal(validDay('2099-13-10'),false);
  assert.equal(monthPlan('2028-02-01',pool).length,29);
  const month=monthPlan('2026-12-01',pool);
  assert.deepEqual(month,monthPlan('2026-12-30',[...pool].reverse()));
  assert.equal(month.length,31);
  if(keys.includes('interactive-christmas-cards'))assert.equal(month[24],'interactive-christmas-cards');
  if(pool.length>=31)assert.equal(new Set(month).size,31);
  const withdrawn=pool.filter(w=>w.id!==month[2]);
  const next=monthPlan('2026-12-01',withdrawn);
  assert.ok(!next.includes(month[2]));
  if(withdrawn.length>=31)assert.equal(new Set(next).size,31);
  assert.equal(readDay('#d1.2026-02-29.ketsuro'),null);
  assert.equal(readDay('#d1.2026-02-01.invalid'),null);
  assert.equal(readDay('#d1.2026-02-01.ketsuro').id,'ketsuro');
});
test('capsules use approved picks, avoid repeats and gracefully replace a withdrawn item',()=>{
  for(const mood of ['learn','unwind','play'])for(const time of [1,5,15]){
    const one=drawBox(pool,mood,time,[],randomFor(99));
    const two=drawBox(pool,mood,time,one,randomFor(99));
    assert.equal(new Set(one).size,3);assert.equal(new Set(two).size,3);
    assert.ok([...one,...two].every(id=>keys.includes(id)));
    const hash='#b1.'+mood+'.'+time+'.'+one.join('.');
    assert.deepEqual(readBox(hash,pool).ids,one);
    const alt=readBox(hash,pool.filter(w=>w.id!==one[0]));
    assert.equal(alt.changed,true);assert.equal(new Set(alt.ids).size,3);
    assert.ok(!alt.ids.includes(one[0]));
  }
  for(const hash of ['#b1.learn.5.a.b.c','#b1.learn.1.ketsuro.ketsuro.lanterntown','#b1.toString.5.a.b.c'])assert.equal(readBox(hash,pool),null);
});
test('match links carry only valid seeds and scores and replay identical levels',()=>{
  assert.deepEqual(challenge('1a0fc343'),challenge('1a0fc343'));
  assert.notDeepEqual(challenge('1a0fc343'),challenge('1a0fc344'));
  assert.equal(timingScore(35,35),100);assert.equal(timingScore(0,65),0);
  assert.deepEqual(readMatch('#v1.deadbeef.300.0'),{seed:'deadbeef',first:300,second:0});
  assert.equal(readMatch('#v1.deadbeef.0').second,null);
  for(const hash of ['#v1.ffff.0','#v1.ffffffff.301','#v1.ffffffff.-30','#v1.ffffffff.1.301'])assert.equal(readMatch(hash),null);
});
test('illustrated card roundtrips maximum text and rejects invalid data',()=>{
  const base={style:3,to:'🎂'.repeat(9),note:'今'.repeat(60),from:'春'.repeat(18),date:'2026-12-25',id:trackIds[1]};
  const link=cardHash(base);
  assert.deepEqual(readCard(link),base);
  assert.equal(readCard(link.slice(0,-7)),null);
  for(const f of [{style:4},{to:'x'.repeat(19)},{note:'\u0000'},{from:'\u202e'},{date:'2026-02-30'},{id:'https://example.org'}])
    assert.throws(()=>cardHash({...base,...f}));
  const empty={...base,id:'',date:''};assert.deepEqual(readCard(cardHash(empty)),empty);
});
test('originals publish independent bilingual landing pages, metadata and fragment-preserving switches',()=>{
  const pages=buildPageManifest(catalog);
  for(const kind of ['originals','capsule','cards','daily','duel']){
    const pair=pages.filter(p=>p.kind===kind);
    assert.equal(pair.length,2);
    for(const page of pair){
      const seo=buildSeo(page,pages,catalog);
      assert.ok(page.includeInSitemap);
      assert.equal(seo.og.image.url,'https://freemy.ai/og/'+kind+'.jpg');
      assert.equal(seo.alternates.en,'https://freemy.ai/'+kind+'/');
      assert.equal(seo.alternates['zh-Hans'],'https://freemy.ai/zh/'+kind+'/');
      assert.equal(localizedPath(page.path+'#abc','zh'),'/zh/'+kind+'/#abc');
      assert.equal(localizedPath(page.path+'#abc','en'),'/'+kind+'/#abc');
    }
  }
});
test('anonymous actions discard text, links, scores and unsupported event names',()=>{
  const events=[];
  const track=createTracker({origin:'https://freemy.ai',enabled:true,mode:'qa',send:(_,payload)=>events.push(payload)});
  const fields={locale:'zh',page_type:'cards',placement:'unseal',from:'private',seed:1,note:'private',score:50};
  assert.equal(track('original_action',fields),true);
  for(const extra of [{placement:'private'},{work_id:'ketsuro'},{page_type:'duel'},{locale:'zz'}]){
    assert.equal(track('original_action',{...fields,...extra}),false);
  }
  assert.deepEqual(events,[{name:'original_action',data:{placement:'qa:zh:cards:unseal'}}]);
});
