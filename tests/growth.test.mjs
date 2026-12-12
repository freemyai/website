import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from '../src/validate.mjs';
import { buildPageManifest } from '../src/page-manifest.mjs';
import { buildSeo } from '../src/seo.mjs';
import { home, explore, detail } from '../src/pages.mjs';
import { filterWorks } from '../src/catalog.mjs';
import { filterUrl } from '../assets/navigation-state.mjs';
import { selectRelatedWorks } from '../src/related.mjs';
import { homeSelections, applyMobileVerification, validateCuration } from '../src/curation.mjs';
import * as analytics from '../assets/analytics.mjs';
import { getEventCounts } from '../api/_insights-core.mjs';

const render=(kind,lang,c,entity)=>{
  const pages=buildPageManifest(c), page=pages.find(p=>p.kind===kind&&p.locale===lang&&(!entity||p.entityId===entity));
  const seo=buildSeo(page,pages,c);
  if(kind==='home')return home(lang,c,seo);
  if(kind==='explore')return explore(lang,c,null,seo,page);
  return detail(lang,c,c.works.find(w=>w.id===entity),seo,page);
};
const countCards=html=>(html.match(/class="creation-card"/g)||[]).length;

test('home presents at most twelve distinct reviewed picks and links to the complete discovery catalog',()=>{
  const c=loadCatalog();
  const selected=homeSelections(c),expected=[...selected.editor,...selected.recent,...selected.popular];
  c.homeCuration={...c.homeCuration,popular:{...c.homeCuration.popular,from:'2026-11-25',to:'2026-12-01'}};
  for(const lang of ['en','zh']){
    const html=render('home',lang,c);
    assert.equal(countCards(html),expected.length);
    assert.ok(countCards(html)<=12);
    if(selected.editor.length)assert.ok((lang==='en'?/Editor&#39;s picks/:/编辑精选/).test(html));
    if(selected.popular.length)assert.match(html,lang==='en'?/Popular, Nov 25–Dec 1/:/11月25日—12月1日/);
    assert.match(html,lang==='en'?/href="\/en\/explore\/\?sort=recent"/:/href="\/explore\/\?sort=recent"/);
    assert.match(html,lang==='en'?/href="\/en\/explore\/\?mobile=1"/:/href="\/explore\/\?mobile=1"/);
    const ids=[...html.matchAll(/data-track-event="experience_open" data-track-work="([^"]+)"/g)].map(x=>x[1]);
    assert.equal(new Set(ids).size,ids.length);
    assert.ok(ids.every(id=>c.gallery.some(w=>w.id===id&&w.verification.level==='interaction_tested')));
  }
});

test('unavailable curated works disappear without backfilling unverified works',()=>{
  const c=loadCatalog(),w=c.works.find(w=>w.id==='the-folded-atlas');
  c.homeCuration={...c.homeCuration,editor_picks:[w.id],recent_picks:[],popular:{...c.homeCuration.popular,picks:[]}};
  w.verification.availability='unavailable';
  assert.doesNotMatch(render('home','en',c),/data-track-work="the-folded-atlas"/);
  assert.equal(countCards(render('home','en',c)),0);
});

test('verified mobile filter never treats creator report or unknown as a real device test',()=>{
  const works=[{id:'tested',device_support:{mobile:'tested_supported'}},{id:'reported',device_support:{mobile:'reported_supported'}},{id:'unknown'},{id:'unsupported',device_support:{mobile:'tested_unsupported'}}];
  assert.deepEqual(filterWorks(works,{mobileVerified:true}).map(w=>w.id),['tested']);
  assert.equal(filterUrl('https://freemy.ai/en/explore/?q=abc',{mobileVerified:true}).searchParams.get('mobile'),'1');
  assert.equal(filterUrl('https://freemy.ai/en/explore/?mobile=1',{}).searchParams.has('mobile'),false);
});

test('Explore retains ordinary links to every catalog item and offers progressive loading and mobile filter',()=>{
  const c=loadCatalog(),html=render('explore','en',c);
  assert.equal(countCards(html),c.gallery.length);
  assert.match(html,/id="filter-mobile-verified"/);
  assert.match(html,/data-load-more/);
  const tested=c.gallery.find(w=>w.verification.level==='interaction_tested'&&w.device_support?.mobile==='unknown');
  const detailHtml=render('work','en',c,tested.id);
  assert.match(detailHtml,/Mobile not yet verified/);
  assert.match(detailHtml,/Core interaction tested/);
});

test('related work relevance ties favor tested AI work over untested matches',()=>{
  const origin={id:'origin',type:'art',editorial:{status:'published'}};
  const old={id:'old',type:'art',editorial:{status:'published',featured_order:1},verification:{level:'page_rendered'}};
  const tested={id:'new',type:'art',editorial:{status:'published',featured_order:99},verification:{level:'interaction_tested'}};
  assert.deepEqual(selectRelatedWorks(origin,{works:[origin,old,tested],collections:[]}).map(w=>w.id),['new','old']);
});

test('campaign tracking allows only approved source and campaign combinations, not arbitrary text',()=>{
  const {createTracker,campaignPlacement}=analytics;
  assert.equal(typeof campaignPlacement,'function');
  assert.equal(campaignPlacement('?utm_source=x&utm_medium=social&utm_campaign=weekly-picks'),'campaign-x-weekly-picks');
  assert.equal(campaignPlacement('?utm_source=x&utm_medium=social&utm_campaign=private-email'),null);
  assert.equal(campaignPlacement('?utm_source=x&utm_medium=social&utm_campaign=weekly-picks&utm_source=reddit'),null);
  const sent=[], track=createTracker({enabled:true,origin:'https://freemy.ai',mode:'qa',send:(...x)=>sent.push(x)});
  assert.equal(track('campaign_arrival',{locale:'en',page_type:'home',placement:'campaign-x-weekly-picks'}),true);
  assert.equal(track('campaign_arrival',{locale:'en',page_type:'home',placement:'campaign-private-text'}),false);
  assert.deepEqual(sent,[['event',{name:'campaign_arrival',data:{campaign:'campaign-x-weekly-picks',placement:'qa:en:home:campaign'}}]]);
  const recent=analytics.recentCampaign({placement:'campaign-x-weekly-picks',at:1000},1000+29*60000);
  assert.equal(recent,'campaign-x-weekly-picks');
  assert.equal(analytics.recentCampaign({placement:'campaign-x-weekly-picks',at:1000},1000+31*60000),null);
  assert.equal(analytics.recentCampaign({placement:'private-text',at:1000},1001),null);
  assert.equal(track('campaign_experience_open',{work_id:'sample',locale:'en',page_type:'work',placement:recent}),true);
  assert.deepEqual(sent.at(-1),['event',{name:'campaign_experience_open',data:{campaign:'campaign-x-weekly-picks',placement:'qa:en:work:campaign'}}]);
  assert.equal(track('campaign_experience_open',{locale:'en',page_type:'work',placement:recent}),false);
});

test('campaign report groups by bounded campaign category and excludes QA data',async()=>{
  let request;
  const rows=await getEventCounts({name:'campaign_arrival',groupBy:'campaign',token:'test-only',since:'2026-12-02',until:'2026-12-03',filters:{lang:'en'},fetchImpl:async url=>{
    request=new URL(url);return {ok:true,json:async()=>({data:[{'eventData/campaign':'campaign-x-weekly-picks',count:4,visitors:3}]})};
  }});
  assert.equal(request.searchParams.get('by'),'eventData/campaign');
  assert.match(request.searchParams.get('filter'),/not startswith\(eventData\/placement,'qa:'\)/);
  assert.ok(request.searchParams.get('filter').includes("startswith(eventData/placement,'en:')"));
  assert.equal(rows.get('campaign-x-weekly-picks').count,4);
});

test('five focused collections have substantive bilingual notes and reviewed available works',()=>{
  const c=loadCatalog();
  for(const id of ['ai-browser-puzzles','ai-web-experiences','open-source-creative-ai','interactive-ai-art','ai-learning-experiences']){
    const x=c.collections.find(x=>x.id===id);
    assert.ok(x,`Missing collection: ${id}`);
    assert.ok(x.works.length>=5&&x.works.length<=9);
    for(const lang of ['en','zh']){
      assert.ok(x[lang].intro[0].length>=35);
      assert.ok(x.seo[lang].title&&x.seo[lang].description);
      assert.deepEqual(Object.keys(x[lang].work_notes).sort(),[...x.works].sort());
    }
    assert.ok(x.works.every(id=>c.gallery.some(w=>w.id===id&&w.verification.level==='interaction_tested')));
    if(id==='open-source-creative-ai')assert.ok(x.works.every(id=>c.gallery.find(w=>w.id===id).hasOpenSource));
  }
});

test('mobile touch emulation records are explicitly distinguished from physical-device support',()=>{
  const c=loadCatalog(),w=c.gallery.find(w=>w.id==='norsk-flashcards');
  assert.equal(w.device_support.mobile,'tested_supported');
  assert.equal(w.mobile_verification.method,'touch_emulation');
  assert.equal(w.mobile_verification.viewport.width,390);
  assert.ok(render('work','en',c,w.id).includes('Mobile tested (touch emulation)'));
  assert.ok(!filterWorks(c.gallery,{mobileVerified:true}).some(w=>!w.mobile_verification&&w.device_support?.mobile!=='tested_supported'));
  const unknown={id:'unproven',device_support:{mobile:'tested_supported'}};
  applyMobileVerification([unknown],{schema_version:1,records:[]});
  assert.equal(unknown.device_support.mobile,'unknown');
  const config=structuredClone(c.homeCuration);config.popular.to='2026-12-99';
  assert.throws(()=>validateCuration(config,new Set(c.works.map(w=>w.id))),/Invalid popularity/);
});

test('bilingual shortcuts expose the gallery size and newest addition before the grid',()=>{
  const catalog=loadCatalog();
  const latest=catalog.gallery.map(w=>w.added_at).filter(Boolean).sort().at(-1);
  for(const lang of ['zh','en']){
    const head=render('home',lang,catalog).split('id="gallery-grid"')[0];
    assert.ok(head.includes(String(catalog.gallery.length)));
    assert.ok(head.includes('class="latest-link" href="'+(lang==='zh'?'/':'/en/')+'explore/?sort=recent"'));
    assert.ok(head.includes('<time datetime="'+latest+'">'));
  }
});

test('early recommendations link directly to tested works and preserve the full related gallery',()=>{
  const c=loadCatalog(),id='hydraulics';
  for(const lang of ['en','zh']){
    const html=render('work',lang,c,id);
    const nav=html.match(/<nav class="detail-next"[^>]*>([\s\S]+?)<\/nav>/)?.[1];
    assert.ok(nav&&html.indexOf(nav)<html.indexOf('class="detail-body"'));
    const links=[...nav.matchAll(/href="([^"]+)" data-track-event="related_click" data-track-work="([^"]+)" data-track-placement="related-top"/g)];
    assert.equal(links.length,3);
    assert.equal(new Set(links.map(m=>m[2])).size,3);
    for(const [,href,target] of links){
      const work=c.works.find(w=>w.id===target);
      assert.notEqual(target,id);
      assert.equal(work.verification.level,'interaction_tested');
      assert.notEqual(work.verification.availability,'unavailable');
      assert.equal(href,(lang==='en'?'/en':'')+'/works/'+work.slug+'/');
    }
    assert.ok(html.includes('id="keep-exploring"'));
  }
});
