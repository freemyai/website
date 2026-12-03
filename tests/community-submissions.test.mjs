import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'parse5';
import { loadCatalog } from '../src/validate.mjs';
import { buildPageManifest } from '../src/page-manifest.mjs';
import { buildSeo } from '../src/seo.mjs';
import { home, submit } from '../src/pages.mjs';

const c=loadCatalog(), manifest=buildPageManifest(c);
function links(html){
  const out=[];
  function visit(node){
    if(node.tagName==='a')out.push(Object.fromEntries((node.attrs||[]).map(a=>[a.name,a.value])));
    for(const child of node.childNodes||[])visit(child);
  }
  visit(parse(html));return out;
}
const issueList='https://github.com/freemyai/website/issues';
const matchesNew=attrs=>{try{const u=new URL(attrs.href);return u.origin==='https://github.com'&&u.pathname==='/freemyai/website/issues/new';}catch{return false;}};
function checkForm(link,lang){
  assert.ok(link,'GitHub new issue link must be present');
  const u=new URL(link.href), body=u.searchParams.get('body');
  assert.match(u.searchParams.get('title'),/Creation submission/);
  for(const label of lang==='zh'?['作品名称','体验网址','创作者','AI 如何参与','相关来源']:['Creation name','Experience URL','Creator','How AI was involved','Sources'])assert.ok(body.includes(label),`Missing ${label}`);
  assert.equal(link.target,'_blank');assert.match(link.rel,/noopener/);
}

test('both homepages lead with artwork and keep the prefilled community submission after discovery',()=>{
  for(const lang of ['en','zh']){
    const page=manifest.find(p=>p.kind==='home'&&p.locale===lang), html=home(lang,c,buildSeo(page,manifest,c));
    const first=html.indexOf('id="gallery-grid"');
    assert.ok(first>0,'the first artwork grid must exist');
    const top=html.slice(0,first), after=html.slice(first);
    assert.ok(!links(top).some(matchesNew),'direct submission must not compete with the first artwork grid');
    assert.ok(!links(top).some(l=>l.href===issueList),'community submission queue belongs after the first artwork grid');
    assert.ok(html.indexOf('id="home-search"')>first,'full search and discovery controls follow the first artwork grid');
    checkForm(links(after).find(matchesNew),lang);
    assert.ok(links(after).some(l=>l.href===issueList),'community queue remains reachable below artwork');
  }
});

test('both submission pages retain public issue queue, prefilled GitHub issue and email alternative',()=>{
  for(const lang of ['en','zh']){
    const page=manifest.find(p=>p.kind==='submit'&&p.locale===lang), html=submit(lang,buildSeo(page,manifest,c)), anchors=links(html);
    checkForm(anchors.find(matchesNew),lang);
    assert.ok(anchors.some(l=>l.href===issueList));
    assert.ok(anchors.some(l=>l.href.startsWith('mailto:ai@freemy.ai?')));
  }
});

test('all first-view editor previews load eagerly while only the first has high fetch priority',()=>{
  for(const lang of ['en','zh']){
    const page=manifest.find(p=>p.kind==='home'&&p.locale===lang), html=home(lang,c,buildSeo(page,manifest,c));
    const first=html.indexOf('id="gallery-grid"'), next=html.indexOf('id="home-search"');
    assert.ok(first>0&&next>first);
    const images=[...html.slice(first,next).matchAll(/<img\b[^>]*>/g)].map(m=>m[0]).filter(image=>image.includes('src="/media/'));
    assert.ok(images.length>0,'editor work images must exist');
    assert.ok(images.every(image=>image.includes('loading="eager"')),'all first-view editor images should begin loading immediately');
    assert.equal(images.filter(image=>image.includes('fetchpriority="high"')).length,1);
  }
});
