import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from '../src/validate.mjs';
import { buildPageManifest } from '../src/page-manifest.mjs';
import { buildSeo } from '../src/seo.mjs';
import { collectionPage, detail } from '../src/pages.mjs';
import { escapeHtml, visibleSourceUrl } from '../src/catalog.mjs';
import { studio } from '../src/studio.mjs';
import { CONTACT_EMAIL } from '../src/site-config.mjs';
import { createTracker } from '../assets/analytics.mjs';

const catalog=loadCatalog(), pages=buildPageManifest(catalog);
const getPage=(kind,id,lang)=>pages.find(p=>p.kind===kind&&p.entityId===id&&p.locale===lang);
const getNode=(seo,type)=>seo.jsonLd.map(s=>JSON.parse(s)).find(x=>x['@type']===type);

for(const lang of ['en','zh']){
  test(lang+' comparison guides have visible, localized steps matching the published list',()=>{
    for(const id of ['interactive-paper','browser-design-tools']){
      const c=catalog.collections.find(x=>x.id===id);
      const page=getPage('collection',id,lang), seo=buildSeo(page,pages,catalog);
      const html=collectionPage(lang,catalog,c,seo,page);
      const data=getNode(seo,'CollectionPage').mainEntity;
      assert.equal(data.itemListElement.length,data.numberOfItems);
      assert.match(html,/id="compare"/);
      assert.equal((html.match(/data-track-placement="comparison"/g)||[]).length,data.numberOfItems);
      for(const item of data.itemListElement){
        const p=pages.find(p=>p.path===new URL(item.item).pathname);
        assert.equal(p.locale,lang);
        const note=c[lang].work_notes[p.entityId];
        assert.ok(note&&html.includes(escapeHtml(note)));
      }
    }
  });

  test(lang+' work pages link the original, the comparison and the stated evidence',()=>{
    const w=catalog.works.find(x=>x.id==='the-folded-atlas');
    const p=getPage('work',w.id,lang), seo=buildSeo(p,pages,catalog);
    const html=detail(lang,catalog,w,seo,p);
    const info=getNode(seo,'WebPage');
    assert.ok(html.includes('class="detail-launch" href="'+escapeHtml(info.mainEntity.url)+'"'));
    assert.ok(info.citation&&html.includes('href="'+escapeHtml(info.citation)+'"'));
    assert.equal(info.lastReviewed,w.verification.last_checked_at);
    assert.ok(html.includes('href="'+getPage('collection','interactive-paper',lang).path+'"'));
    assert.ok(html.includes('#method'));
    assert.ok(html.indexOf('class="button button-dark detail-open"')<html.indexOf('class="small-note mobile-check"'));
  });

  test(lang+' studio offers an editable mail draft and a localized working sample for each service',()=>{
    const html=studio(lang);
    const drafts=Array.from(html.matchAll(/href="(mailto:[^"]+)"/g),m=>new URL(m[1].replaceAll('&amp;','&')));
    assert.equal(drafts.length,3);
    for(const draft of drafts){
      assert.equal(draft.pathname,CONTACT_EMAIL);
      assert.match(draft.searchParams.get('subject'),/^\[Freemy Studio\]/);
      assert.equal(draft.searchParams.get('body').split('\n\n').length,4);
    }
    const samples=Array.from(html.matchAll(/class="sample" href="([^"]+)"/g),m=>m[1]);
    assert.equal(new Set(samples).size,3);
    for(const path of samples)assert.ok(pages.some(p=>p.path===path&&p.locale===lang),path);
  });
}

test('withheld repositories and unavailable originals stay out of discovery metadata',()=>{
  const url='https://github.com/example/project';
  assert.equal(visibleSourceUrl({learning:{sources:[{availability:'unavailable',repository_url:url}]}},url+'/blob/main/README.md'),null);
  const w=catalog.works.find(x=>x.id==='the-folded-atlas');
  const hidden={...w,verification:{...w.verification,availability:'unavailable'}};
  const c={...catalog,works:catalog.works.map(x=>x.id===w.id?hidden:x)};
  const p=getPage('work',w.id,'en'),seo=buildSeo(p,pages,c);
  assert.equal(getNode(seo,'WebPage').mainEntity.url,undefined);
  assert.doesNotMatch(detail('en',c,hidden,seo,p),/class="detail-launch"|class="button button-dark detail-open"/);
});

test('studio measurements only send the bounded placement and never mail contents',()=>{
  const sent=[];
  const track=createTracker({enabled:true,origin:'https://freemy.ai',mode:'qa',send:(_,payload)=>sent.push(payload)});
  const fields={locale:'zh',page_type:'contact',placement:'gift',email:'visitor@example.org',body:'private'};
  assert.equal(track('studio_inquiry',fields),true);
  assert.equal(track('studio_inquiry',{...fields,placement:'invalid'}),false);
  assert.equal(track('studio_sample',{...fields,work_id:'unexpected'}),false);
  assert.equal(track('studio_open',{...fields,placement:'guide'}),false);
  assert.deepEqual(sent,[{name:'studio_inquiry',data:{placement:'qa:zh:contact:gift'}}]);
});
