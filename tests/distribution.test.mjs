import test from 'node:test';
import assert from 'node:assert/strict';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { loadCatalog } from '../src/validate.mjs';
import { buildPageManifest } from '../src/page-manifest.mjs';
import { buildSeo } from '../src/seo.mjs';
import { renderFeed } from '../src/feed.mjs';
import { selectRelatedWorks } from '../src/related.mjs';
import { detail, collectionPage, explore } from '../src/pages.mjs';
import { campaignPlacement, createTracker } from '../assets/analytics.mjs';

const c=loadCatalog(), pages=buildPageManifest(c);
test('RSS readers preserve punctuation and literal entity text in artwork titles',()=>{
  const work=c.gallery.find(w=>w.verification?.level==='interaction_tested'&&w.verification.availability==='available');
  const title=`Don't Fall & "Roll" <again> &#39;`;
  const xml=renderFeed('en',{gallery:[{...work,added_at:'2026-12-30',locales:{en:{...work.locales.en,title}}}]});
  assert.equal(XMLValidator.validate(xml),true);
  assert.equal(new XMLParser().parse(xml).rss.channel.item.title,title);
});

for(const lang of ['en','zh']){
  const prefix=lang==='en'?'/en':'';
  test(lang+' RSS has stable IDs, correct localized URLs and verified works only',()=>{
    const xml=renderFeed(lang,c);
    assert.equal(XMLValidator.validate(xml),true);
    const {item}=new XMLParser().parse(xml).rss.channel;
    assert.equal(item.length,20);
    assert.equal(new Set(item.map(x=>x.guid)).size,item.length);
    for(const [i,x] of item.entries()){
      const w=c.gallery.find(w=>'freemy:'+lang+':'+w.id===x.guid);
      assert.equal(w.verification.level,'interaction_tested');
      assert.equal(w.verification.availability,'available');
      const url=new URL(x.link);
      assert.equal(url.pathname,prefix+'/works/'+w.slug+'/');
      assert.equal(campaignPlacement(url.search),'campaign-rss-work-spotlight');
      assert.equal(x.title,w.locales[lang].title);
      if(i)assert.ok(Date.parse(x.pubDate)<=Date.parse(item[i-1].pubDate));
    }
  });
  test(lang+' discreet email follow and collection sharing keep language and campaign',()=>{
    const page=path=>pages.find(p=>p.path===prefix+path);
    const seo=p=>buildSeo(p,pages,c);
    const w=c.works.find(w=>w.id==='ketsuro'),p=page('/works/ketsuro/');
    const col=c.collections.find(t=>t.id==='one-line'),cp=page('/collections/one-line/');
    const ep=page('/explore/');
    const html=collectionPage(lang,c,col,seo(cp),cp);
    for(const content of [detail(lang,c,w,seo(p),p),html,explore(lang,c,null,seo(ep),ep)]){
      assert.equal(content.match(/id="newsletter-form"/g)?.length,1);
      assert.match(content,/<details class="follow-updates" data-follow>/);
      assert.ok(content.includes('type="application/rss+xml" title="Freemy RSS" href="'+(lang==='en'?'':'/zh')+'/feed.xml"'));
    }
    const copy=new URL(html.match(/data-collection-copy="([^"]+)"/)[1].replaceAll('&amp;','&'));
    assert.equal(copy.pathname,cp.path);
    assert.equal(campaignPlacement(copy.search),'campaign-friend-theme-guide');
  });
}

test('growth signals accept fixed classifications only and never carry email, search or subscriber data',()=>{
  const events=[];
  const track=createTracker({enabled:true,origin:'https://freemy.ai',mode:'qa',send:(_,v)=>events.push(v)});
  const props={locale:'zh',page_type:'work',placement:'updates',email:'hidden@example.com'};
  for(const name of ['newsletter_expand','newsletter_request','feed_open']){
    assert.equal(track(name,props),true);
    assert.deepEqual(events.at(-1).data,{placement:'qa:zh:work:updates'});
    assert.equal(track(name,{...props,work_id:'bad'}),false);
    assert.equal(track(name,{...props,placement:'custom'}),false);
  }
  assert.equal(track('collection_copy',props),false);
  assert.equal(track('collection_copy',{...props,page_type:'collection',placement:'collection'}),true);
  assert.equal(campaignPlacement('?utm_source=github&utm_medium=referral&utm_campaign=theme-guide'),'campaign-github-theme-guide');
  assert.equal(campaignPlacement('?utm_source=github&utm_medium=referral&utm_campaign=arbitrary'),null);
});

test('the drawing challenge can be continued from any of its three works',()=>{
  const ids=c.collections.find(x=>x.id==='one-line').works;
  for(const id of ids){
    const work=c.works.find(x=>x.id===id);
    const matches=selectRelatedWorks(work,c,3).map(w=>w.id);
    assert.ok(ids.every(other=>other===id||matches.includes(other)));
  }
});
