import test from 'node:test';
import assert from 'node:assert/strict';
import {tapeFragment,readTape,openTracks,dayNumber,cleanText,shuffleThree,resolveTracks} from '../assets/tape-core.mjs';
import {createTracker} from '../assets/analytics.mjs';
import {loadCatalog} from '../src/validate.mjs';
import {buildPageManifest} from '../src/page-manifest.mjs';
import {tapePool} from '../src/mixtape.mjs';
import {localizedPath} from '../src/catalog.mjs';
import {buildSeo} from '../src/seo.mjs';

import {tapeScore} from '../assets/tape-tune.mjs';
const catalog=loadCatalog(),pool=tapePool(catalog,'en');
const example={key:'089fce100def',skin:2,daily:true,to:'芽芽 ✨',note:'给你一段休息时间 / a break 🌈 #+&',ids:pool.slice(0,3).map(w=>w.id)};

test('portable, language-independent URL fragments round trip Unicode notes without query parameters',()=>{
  const link=tapeFragment(example);
  assert.match(link,/^#t1\.[a-zA-Z0-9_-]+$/);
  assert.deepEqual(readTape(link),example);
  assert.ok(link.length<150,'common gifts should fit compact QR links');
  assert.equal(readTape('#t1.'+Buffer.from(JSON.stringify([example.key,1,true,'','','abc'])).toString('base64url')).ids.join(','),'draw-one-line,ketsuro,the-folded-atlas');
  const long={...example,daily:false,note:'春'.repeat(70)+'🌈',to:'你'.repeat(18)};
  const compact=tapeFragment(long);
  assert.ok(compact.startsWith('#t2.')&&compact.length<275);
  assert.deepEqual(readTape(compact),long);
  assert.equal(readTape(compact.slice(0,-8)),null);
  assert.equal(cleanText(' Hi\nthere ',16),'Hi there');
  for(const part of ['',link+'%',link+'/',link.slice(0,-6),'#t1.'+'A'.repeat(901),'#t1.YQ'])assert.equal(readTape(part),null);
  for(const extra of [{key:'..'},{ids:['a','a','b']},{ids:['https://example.com','b','c']},{skin:4},{daily:1},{note:'123'.repeat(25)},{to:'hello\nworld'}]){
    assert.throws(()=>tapeFragment({...example,...extra}));
  }
});

test('one experience each local calendar day, never a negative or extra track',()=>{
  const start=dayNumber(new Date(2026,11,31,23,59));
  assert.equal(openTracks(true,start,start),1);
  assert.equal(openTracks(true,start,dayNumber(new Date(2027,0,1,0,1))),2);
  assert.equal(openTracks(true,start,start-1),1);
  assert.equal(openTracks(true,start,start+3),3);
  assert.equal(openTracks(false,start,start),3);
});
test('mixtape picks resolve only to current free tested works including after a withdrawal',()=>{
  assert.ok(pool.length>=3);
  assert.deepEqual(pool.map(w=>w.id),tapePool(catalog,'zh').map(w=>w.id));
  for(const item of pool){
    const w=catalog.gallery.find(w=>w.id===item.id);
    assert.equal(item.url,w.demo_url);
    assert.equal(w.access.login,'none');assert.equal(w.access.pricing,'free');
    assert.equal(w.verification.level,'interaction_tested');
    assert.equal(w.device_support.mobile,'tested_supported');
    assert.equal(w.verification.availability,'available');
  }
  const alt=resolveTracks(['retired',...example.ids.slice(1)],pool);
  assert.deepEqual(alt,example.ids);
  for(let i=0;i<50;i++){
    const mix=shuffleThree(pool,example.ids);
    assert.equal(new Set(mix).size,3);
    assert.ok(mix.every(id=>!example.ids.includes(id)));
  }
});
test('analytics never includes names, messages or individual gift keys',()=>{
  const sent=[],emit=createTracker({enabled:true,origin:'https://freemy.ai',mode:'qa',send:(_,value)=>sent.push(value)});
  const props={locale:'zh',page_type:'mixtape',placement:'receive',...example};
  assert.ok(emit('tape_action',props));
  assert.deepEqual(sent[0],{name:'tape_action',data:{placement:'qa:zh:mixtape:receive'}});
  for(const extra of [{placement:example.key},{placement:'private-note'},{work_id:example.key},{page_type:'home'}]){
    assert.equal(emit('tape_action',{...props,...extra}),false);
  }
});
test('gift links keep language, keys and canonical pages separate',()=>{
  const pages=buildPageManifest(catalog),part=tapeFragment(example);
  assert.equal(localizedPath('/mixtape/'+part,'zh'),'/zh/mixtape/'+part);
  assert.equal(localizedPath('/zh/mixtape/'+part,'en'),'/mixtape/'+part);
  for(const page of pages.filter(p=>p.kind==='mixtape')){
    const seo=buildSeo(page,pages,catalog);
    assert.equal(seo.alternates.en,'https://freemy.ai/mixtape/');
    assert.equal(seo.alternates['zh-Hans'],'https://freemy.ai/zh/mixtape/');
    assert.equal(seo.og.image.url,'https://freemy.ai/og/mixtape.jpg');
    assert.equal(seo.canonical,'https://freemy.ai'+page.path);
  }
});

test('every track and cover contributes to a repeatable, bounded instrumental theme',()=>{
  const a=tapeScore(example.ids,0);
  assert.deepEqual(a,tapeScore([...example.ids],0));
  assert.notDeepEqual(a,tapeScore(example.ids,1));
  assert.notDeepEqual(a,tapeScore([...example.ids].reverse(),0));
  for(const skin of [0,1,2])for(const [time,key,length,volume] of tapeScore(example.ids,skin)){
    assert.ok(time>=0&&time+length<6&&key>40&&key<88&&length>0&&volume<=.12);
  }
});
