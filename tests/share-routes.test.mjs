import test from 'node:test';
import assert from 'node:assert/strict';

const mod=await import('../scripts/sync-share-routes.mjs').catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND')return {};
  throw error;
});
const manifest=[
  {workId:'hydraulics',locale:'en',shareSlug:'hydraulics',sharePath:'/hydraulics/',canonicalPath:'/en/works/hydraulics/',previousSlugs:['old-hydraulics']},
  {workId:'hydraulics',locale:'zh',shareSlug:'hydraulics',sharePath:'/zh/hydraulics/',canonicalPath:'/works/hydraulics/',previousSlugs:['old-hydraulics']}
];
const routes=()=>{
  assert.equal(typeof mod.buildShareRedirects,'function','redirect generator must exist');
  return mod.buildShareRedirects(manifest);
};

test('generates exact bilingual permanent routes for current and previous aliases',()=>{
  const result=routes();
  for(const [source,destination] of [['/hydraulics/','/en/works/hydraulics/'],['/hydraulics','/en/works/hydraulics/'],['/zh/hydraulics/','/works/hydraulics/'],['/zh/old-hydraulics','/works/hydraulics/']]){
    assert.deepEqual(result.find(r=>r.source===source),{source,destination,permanent:true});
  }
  assert.equal(result.length,8);
  assert.ok(result.every(r=>!r.source.includes(':')&&!r.source.includes('*')&&r.destination.startsWith('/')));
});

test('preserves unrelated settings and refuses changes to managed or conflicting routes',()=>{
  const keep={source:'/en',destination:'/',permanent:true};
  const config={cleanUrls:true,trailingSlash:true,functions:{'api/insights.mjs':{includeFiles:'data/*.json'}},headers:[{source:'/(.*)',headers:[]}],redirects:[keep]};
  assert.equal(typeof mod.mergeShareRedirects,'function');
  const generated=routes(), merged=mod.mergeShareRedirects(config,[],generated);
  assert.deepEqual(merged.redirects[0],keep);
  assert.deepEqual(merged.functions,config.functions);assert.deepEqual(merged.headers,config.headers);
  assert.equal(merged.cleanUrls,true);assert.equal(merged.trailingSlash,true);
  assert.deepEqual(mod.mergeShareRedirects(merged,generated,generated),merged);
  assert.throws(()=>mod.mergeShareRedirects({...config,redirects:[keep,{source:'/hydraulics/',destination:'/elsewhere/',permanent:true}]},[],generated),/conflict/i);
  const tampered=structuredClone(merged);tampered.redirects.find(r=>r.source==='/hydraulics/').destination='/elsewhere/';
  assert.throws(()=>mod.mergeShareRedirects(tampered,generated,generated),/managed|changed/i);
});

test('refuses arbitrary or external redirect destinations',()=>{
  assert.equal(typeof mod.buildShareRedirects,'function');
  for(const target of ['https://evil.example/','//evil.example/','/contact/','/works/../../api/']){
    const bad=structuredClone(manifest);bad[0].canonicalPath=target;
    assert.throws(()=>mod.buildShareRedirects(bad),/invalid|canonical/i);
  }
});

test('historical aliases cannot be dropped or reassigned to another creation',()=>{
  assert.equal(typeof mod.mergeShareHistory,'function');
  const old={version:1,owners:{hydraulics:'hydraulics',retired:'old-work'}};
  const registry={version:1,entries:[{work_id:'hydraulics',share_slug:'hydraulics',previous_slugs:['new-name'],state:'active'},{work_id:'old-work',share_slug:'retired',previous_slugs:[],state:'retired'}]};
  assert.equal(mod.mergeShareHistory(registry,old).owners['new-name'],'hydraulics');
  const missing=structuredClone(registry);missing.entries.pop();
  assert.throws(()=>mod.mergeShareHistory(missing,old),/historical|removed/i);
  const reassigned=structuredClone(registry);reassigned.entries[1].work_id='different-work';
  assert.throws(()=>mod.mergeShareHistory(reassigned,old),/historical|reassign/i);
});


function resolvePath(rules,path){
  return rules.flatMap(({source,destination,permanent})=>{
    assert.equal(permanent,true);
    if(!source.includes(':work'))return source===path?[destination]:[];
    const match=new RegExp('^'+source.replace(':work','')+'$').exec(path);
    return match?[destination.replace(':work',match[1])]:[];
  });
}

test('grouped Vercel routes preserve the exact bilingual allowlist including renamed slugs',()=>{
  const renamed={workId:'alias',locale:'zh',shareSlug:'mini',sharePath:'/zh/mini/',canonicalPath:'/works/full-name/',previousSlugs:['prior']};
  const exact=mod.buildShareRedirects([...manifest,renamed]);
  const grouped=mod.compactShareRedirects(exact);
  for(const {source,destination} of exact)assert.deepEqual(resolvePath(grouped,source),[destination]);
  for(const path of ['/','/en/','/zh/','/api/','/zz/','/hydraulics-x/','/zh/hydraulics/new','/works/hydraulics/','/zh/full-name/','/mini/']){
    assert.deepEqual(resolvePath(grouped,path),[]);
  }
  assert.throws(()=>mod.compactShareRedirects([{source:'/:anything(.*)',destination:'/works/x/',permanent:true}]),/invalid/i);
  const collision={redirects:[{source:'/hydraulics',destination:'/',permanent:true}]};
  assert.throws(()=>mod.mergeShareRedirects(collision,[],grouped,exact),/conflict/i);
});

test('routes stay bounded for thousands of works and only match complete slugs',()=>{
  const entries=Array.from({length:2100},(_,n)=>{
    const slug='demo-'+n+'-'+('a'.repeat(n%71));
    const key=slug.replace(/-$/,'');
    return {locale:'en',shareSlug:key,sharePath:'/'+key+'/',canonicalPath:'/en/works/'+key+'/',previousSlugs:[]};
  });
  const exact=mod.buildShareRedirects(entries);
  const rules=mod.compactShareRedirects(exact);
  assert.ok(rules.length<300);
  assert.ok(rules.every(r=>r.source.length<950));
  for(const {source,destination} of exact.filter((_,i)=>i%103===0))assert.deepEqual(resolvePath(rules,source),[destination]);
});

test('every live alias resolves exactly once, and retired names remain unmatched',async()=>{
  const { loadCatalog }=await import('../src/validate.mjs');
  const { readFileSync }=await import('node:fs');
  const exact=mod.buildShareRedirects(loadCatalog().shareManifest);
  const rules=mod.compactShareRedirects(exact);
  const configured=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url))).redirects;
  const managed=JSON.parse(readFileSync(new URL('../config/share-redirects.json',import.meta.url)));
  assert.deepEqual(managed,rules);
  assert.deepEqual(configured.slice(-managed.length),managed);
  for(const {source,destination} of exact)assert.deepEqual(resolvePath(rules,source),[destination],source);
  const registry=JSON.parse(readFileSync(new URL('../data/share-aliases.json',import.meta.url)));
  for(const entry of registry.entries.filter(row=>row.state==='retired')){
    for(const slug of [entry.share_slug,...entry.previous_slugs]){
      for(const prefix of ['/','/zh/'])assert.deepEqual(resolvePath(rules,prefix+slug+'/'),[]);
    }
  }
});
