import { compareWorks, guideLinks, reviewPolicy, studioLink } from './discovery.mjs';
import { studio } from './studio.mjs';
import { escapeHtml as e, hasAiEvidence, safeExternalUrl, visibleSourceUrl } from './catalog.mjs';
import { messages, topicNames, urlFor, langName, creatorName } from './i18n.mjs';
import { layout, image, galleryGrid, controls, typeTabs, collectionCard, renderShareControls } from './components.mjs';
import { breadcrumbsFor, listedWorks } from './structured-data.mjs';
import { selectRelatedWorks, collectionsForWork } from './related.mjs';
import { renderLearningDetails } from './learning-detail.mjs';
import { CONTACT_EMAIL } from './site-config.mjs';
import { buildMailto, githubSubmissionUrl, GITHUB_SUBMISSIONS_URL } from './contact.mjs';
import { homeSelections, qualityLabels } from './curation.mjs';
import { tapeEligible } from './mixtape.mjs';
import { signupSection, followSection } from './newsletter-ui.mjs';

function breadcrumbs(page,c){
  const items=breadcrumbsFor(page,c);
  if(!items.length)return '';
  return `<nav class="breadcrumbs" aria-label="${page.locale==='zh'?'面包屑':'Breadcrumb'}">${items.map((item,i)=>`${i?'<span aria-hidden="true">/</span>':''}${i===items.length-1?`<span aria-current="page">${e(item.name)}</span>`:`<a href="${e(item.path)}">${e(item.name)}</a>`}`).join('')}</nav>`;
}

export function home(lang,c,seo){
  const m=messages[lang], zh=lang==='zh', selections=homeSelections(c), explorePath=urlFor(lang,'/explore/');
  const dateFormat=value=>new Intl.DateTimeFormat(zh?'zh-CN':'en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${value}T00:00:00Z`));
  const period=selections.period?`${dateFormat(selections.period.from)}${zh?'—':'–'}${dateFormat(selections.period.to)}`:'';
  const section=(id,title,description,works,link,number)=>works.length?`<section class="wrap home-picks"><div class="section-heading"><div><span class="section-number">${number} /</span><h2>${e(title)}</h2></div><a href="${e(link)}">${e(m.viewAll)} ↗</a></div>${description?`<p class="home-section-note">${e(description)}</p>`:''}${galleryGrid(works,lang,{id,priorityFirst:number==='01',eagerCount:number==='01'?4:0})}</section>`:'';
  const fallback=[...selections.editor,...selections.recent,...selections.popular][0];
  const community=`<section class="wrap creator-section" aria-labelledby="community-heading"><div><h2 id="community-heading">${e(m.communityHeading)}</h2><p>${e(m.communityReview)}</p></div><nav class="creator-links" aria-label="${zh?'投稿与创作者':'Creator submissions'}"><a href="${e(githubSubmissionUrl(lang))}" target="_blank" rel="noopener noreferrer">${e(m.communitySubmit)} ↗</a><a href="${e(GITHUB_SUBMISSIONS_URL)}" target="_blank" rel="noopener noreferrer">${e(m.communityQueue)} ↗</a><a href="${e(urlFor(lang,'/submit/'))}">${e(m.communityGuide)}</a></nav></section>`;
  const latest=c.gallery.map(w=>w.added_at).filter(Boolean).sort().at(-1);
  const lead=`<section class="wrap home-intro">
    <div><p class="eyebrow">${e(m.brand)}</p><h1>${e(m.hero)}</h1></div>
    <div class="home-hero-actions">
      <a class="button button-dark" href="${e(explorePath)}">${zh?'浏览全部 '+c.gallery.length+' 件':'Explore all '+c.gallery.length} ↗</a>
      <a class="surprise" data-surprise href="${e(fallback?urlFor(lang,`/works/${fallback.slug}/`):explorePath)}"${fallback?'':' aria-disabled="true"'}>${e(m.random)} ↗</a>
      <a class="latest-link" href="${e(explorePath)}?sort=recent">${e(m.recent)}${latest?` <time datetime="${e(latest)}">${e(dateFormat(latest))}</time>`:''}</a>
    </div>
  </section>`;
  const body=`${lead}${section('gallery-grid',zh?'编辑精选':"Editor's picks",'',selections.editor,explorePath,'01')}<a class="wrap tape-invite" href="${e(urlFor(lang,'/mixtape/'))}" data-track-event="tape_action" data-track-placement="banner"><img src="/assets/mixtape.webp" alt="" width="144" height="90" loading="lazy"><span><strong>${zh?'做一盘灵感磁带':'Make a Freemy Mixtape'}</strong>${zh?'选三件作品送给朋友，每天拆一件。':'Gift a friend three experiences, one for each day.'}</span><b aria-hidden="true">↗</b></a><nav class="wrap original-shortcuts" aria-label="Freemy Originals"><a href="${urlFor(lang,'/originals/')}" data-track-event="original_action" data-track-placement="shelf">✳ Freemy Originals</a>${[['daily','今日灵感','Daily pick'],['duel','双人挑战','Duel'],['capsule','创意盲盒','Capsule'],['cards','寄贺卡','Send a card']].map(([id,cn,en])=>`<a href="${urlFor(lang,'/'+id+'/')}" data-track-event="original_action" data-track-placement="${id}">${zh?cn:en}</a>`).join('')}</nav><section class="wrap home-discovery">${typeTabs(c.types,lang)}<form class="search-form home-search" id="home-search" action="${e(explorePath)}" method="get" role="search"><label class="sr-only" for="gallery-search">${e(m.search)}</label><span aria-hidden="true">⌕</span><input id="gallery-search" name="q" type="search" placeholder="${e(m.search)}"><button type="submit">${zh?'搜索':'Search'}</button></form><nav class="home-quick-links" aria-label="${zh?'快速探索':'Quick discovery'}"><a href="${e(urlFor(lang,'/collections/one-line/'))}" data-track-event="collection_open" data-track-placement="collection-one-line">${zh?'一条线，三种玩法':'One line, three ways'} ↗</a><a href="${e(explorePath)}?sort=recent">${e(m.recent)}</a><a href="${e(explorePath)}?open_source=1">${e(m.openSourceFilter)}</a><a href="${e(explorePath)}?mobile=1">${zh?'手机交互已测':'Mobile tested'}</a><a href="${e(urlFor(lang,'/collections/'))}">${e(m.collections)}</a></nav>${guideLinks(lang,c.collections)}</section>${section('recent-grid',zh?'近期精品':'Fresh discoveries',zh?'近期收录、值得体验的作品。':'Recently added experiences worth a closer look.',selections.recent,`${explorePath}?sort=recent`,'02')}${section('popular-grid',zh?`近期热门 · ${period}`:`Popular, ${period}`,zh?'根据所标日期内前往原站的访客数精选；不是体验完成量或全站排行榜。':'Selected by original-site click visitors during the dates shown; not a full ranking or completion count.',selections.popular,explorePath,'03')}<section class="wrap collections-section home-collections"><div class="section-heading"><div><span class="section-number">04 /</span><h2>${e(m.collections)}</h2></div><a href="${e(urlFor(lang,'/collections/'))}">${e(m.viewAll)} ↗</a></div><div class="collections-grid home-featured-grid">${c.homeFeaturedCollections.map(id=>collectionCard(c.collections.find(x=>x.id===id),lang,c.works)).join('')}</div></section>${community}`;
  return layout({lang,body:body+signupSection(lang),seo});
}

export function explore(lang,c,type,seo,page){
  const m=messages[lang], list=listedWorks(page,c), name=type?type[lang]:m.explore;
  const route=type?`/types/${type.id}/`:'/explore/', intro=type?.intro?.[lang]||m.intro;
  return layout({lang,path:route,seo,body:`<section class="wrap listing-intro">${breadcrumbs(page,c)}<p class="eyebrow">FREEMY / ${e(type?type.id.toUpperCase():'EXPLORE')}</p><h1>${e(name)}</h1><p>${e(intro)}</p></section><section class="wrap gallery-section listing-section">${typeTabs(c.types,lang,type?.id||'')}${controls(lang,route,list[0]?.slug??null)}${galleryGrid(list,lang)}<div class="load-more" data-load-more hidden><p data-result-count role="status"></p><button class="button button-light" type="button" data-more-button>${lang==='zh'?'查看更多作品':'Show more creations'}</button></div></section>${followSection(lang)}`});
}

export function collectionsPage(lang,c,seo,page){
  const m=messages[lang];
  return layout({lang,path:'/collections/',seo,body:`<section class="wrap listing-intro">${breadcrumbs(page,c)}<p class="eyebrow">FREEMY / COLLECTIONS</p><h1>${e(m.collections)}</h1><p>${e(m.collectionIntro)}</p></section><section class="wrap collection-list"><div class="collections-grid">${c.collections.map((x,i)=>collectionCard(x,lang,c.works,{priority:i===0?'lcp':'lazy'})).join('')}</div></section>`});
}

function collectionShare(lang,canonical){
  const zh=lang==='zh';
  const link=canonical+'?utm_source=friend&utm_medium=referral&utm_campaign=theme-guide';
  return `<div class="collection-forward" hidden>
    <button type="button" class="button button-dark" data-collection-copy="${e(link)}">${zh?'复制合集链接':'Copy collection link'}</button>
    <span role="status"></span>
    <input type="text" readonly hidden aria-label="${zh?'手动复制链接':'Link to copy'}">
  </div>`;
}

export function collectionPage(lang,c,collection,seo,page){
  const m=messages[lang], list=listedWorks(page,c), text=collection[lang], route=`/collections/${collection.id}/`;
  const notes=Object.entries(text.work_notes||{}).map(([id,note])=>{const work=list.find(x=>x.id===id);return work?`<li><a href="${e(urlFor(lang,`/works/${work.slug}/`))}">${e(work.locales[lang].title)}</a> — ${e(note)}</li>`:'';}).join('');
  const related=(collection.related_collections||[]).map(id=>c.collections.find(x=>x.id===id)).filter(Boolean);
  return layout({lang,path:route,seo,body:`<section class="wrap listing-intro">${breadcrumbs(page,c)}<p class="eyebrow">FREEMY / COLLECTION</p><h1>${e(text.title)}</h1><p>${e(text.summary)}</p>${(text.intro||[]).map(p=>`<p>${e(p)}</p>`).join('')}${text.selection_notes?.[0]?`<p>${e(text.selection_notes[0])}</p>`:''}${collection.compare?`<a class="jump-compare" href="#compare">${lang==='zh'?'按操作和设备对比':'Compare actions and devices'} ↓</a>`:''}${collectionShare(lang,seo.canonical)}</section><section class="wrap gallery-section listing-section">${collection.id==='inspiration'?`<p class="reference-note">${e(m.inspirationNote)}</p>`:''}${galleryGrid(list,lang)}</section>${followSection(lang)}${compareWorks(list,collection,lang)}${collection.compare?studioLink(lang,'guide'):''}${notes&&!collection.compare?`<section class="wrap collection-notes"><h2>${lang==='zh'?'如何选择':'Choose what to explore'}</h2>${(text.selection_notes||[]).slice(1).map(p=>`<p>${e(p)}</p>`).join('')}<ul>${notes}</ul></section>`:''}${related.length?`<section class="wrap collection-notes"><h2>${lang==='zh'?'相关合集':'Related collections'}</h2><p>${related.map(x=>`<a href="${e(urlFor(lang,`/collections/${x.id}/`))}" data-track-event="collection_open" data-track-placement="collection-${e(x.id)}">${e(x[lang].title)}</a>`).join(' · ')}</p></section>`:''}`});
}

function access(w,lang){
  const login={none:['无需登录','No sign-in'],optional:['可选登录','Optional sign-in'],required:['需要登录','Sign-in required'],unknown:['未知','Unknown']};
  const pricing={free:['免费','Free'],freemium:['部分免费','Freemium'],paid:['付费','Paid'],unknown:['未知','Unknown']};
  const n=lang==='zh'?0:1;return `${(login[w.access?.login]||login.unknown)[n]} / ${(pricing[w.access?.pricing]||pricing.unknown)[n]}`;
}
function devices(w,lang){
  const values={tested_supported:['已测试','Tested'],reported_supported:['原站称支持','Creator reports support'],reported_unsupported:['原站称不支持','Creator reports unsupported'],tested_unsupported:['测试不支持','Not supported in test'],unknown:['未知','Unknown']}, n=lang==='zh'?0:1;
  const desktop=(values[w.device_support?.desktop]||values.unknown)[n], mobile=(values[w.device_support?.mobile]||values.unknown)[n];
  return lang==='zh'?`桌面：${desktop}；手机：${mobile}`:`Desktop: ${desktop}; mobile: ${mobile}`;
}

export function detail(lang,c,w,seo,page){
  const m=messages[lang], l=w.locales[lang], route=`/works/${w.slug}/`, ai=hasAiEvidence(w);
  const creator=creatorName(w,lang)||m.unknown, profile=safeExternalUrl(w.creator?.profile_url);
  const status=w.verification?.level==='interaction_tested'?m.statusTested:w.verification?.level==='page_rendered'?m.statusRendered:m.statusFetched;
  const note=lang==='zh'?(w.verification?.note||status):(w.verification?.note_en||status);
  const tools=(w.ai_provenance?.tools||[]).join(', '), aiDescription=w.ai_provenance?.description?.[lang]||m.aiClaim;
  const aiText=ai?`${aiDescription}${tools?(lang==='zh'?` 使用工具：${tools}。`:` Tools: ${tools}.`):''}`:m.aiUnknown;
  const languages=(w.access?.language_codes||[]).map(code=>langName(code,lang)).join(' / ')||m.unknownValue;
  const original=safeExternalUrl(w.demo_url), evidence=visibleSourceUrl(w,w.ai_provenance?.evidence_url);
  const sourceLinks=(w.sources||[]).map(x=>visibleSourceUrl(w,x.url)).filter(Boolean).map(url=>`<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${lang==='zh'?'作品来源':'Original source'} ↗</a>`).join('');
  const related=selectRelatedWorks(w,c), memberships=collectionsForWork(w.id,c.collections), type=c.types.find(t=>t.id===w.type), topic=c.taxonomy.categories.find(t=>t.id===w.primary_category);
  const topicName=topicNames[topic?.id]?.[lang==='zh'?0:1]||topic?.id;
  const primary=w.verification?.availability==='unavailable'?`<p class="small-note">${lang==='zh'?'原站暂时不可用。':'The original experience is temporarily unavailable.'}</p>`:`<a class="button button-dark detail-open" data-track-event="experience_open" data-track-work="${e(w.id)}" data-track-placement="detail" href="${e(original)}" target="_blank" rel="noopener noreferrer">${e(m.open)} ↗</a><small>${e(m.onOriginal)}${w.access?.login==='none'&&w.access?.pricing==='free'?(lang==='zh'?' · 免费 · 无需登录':' · Free · No sign-in'):''}</small>`;
  const mobileNote=w.mobile_verification?`<p class="small-note mobile-check">${w.mobile_verification.method==='touch_emulation'?(lang==='zh'?'触屏模拟 · ':'Touch emulation · '):''}${e(w.mobile_verification.observation[lang])} · ${e(w.mobile_verification.checked_at.slice(0,10))} UTC</p>`:'';
  const suggestions=related.filter(item=>item.media?.poster&&item.verification?.level==='interaction_tested').slice(0,3);
  const nextWorks=suggestions.length?`<nav class="detail-next" aria-label="${e(m.otherWorks)}">
    <a class="detail-next-more" href="#keep-exploring">${lang==='zh'?'相似作品':'More like this'} ↓</a>
    ${suggestions.map(item=>`<a class="detail-next-item" href="${e(urlFor(lang,`/works/${item.slug}/`))}" data-track-event="related_click" data-track-work="${e(item.id)}" data-track-placement="related-top">
      <img src="/media/${e(item.media.poster.base)}-480.webp" width="80" height="50" alt="" loading="lazy" decoding="async">
      <span>${e(item.locales[lang].title)}</span></a>`).join('')}
  </nav>`:'';
  const active=w.verification?.availability!=='unavailable';
  const visual=image(w,lang,{context:'detail',priority:'lcp'});
  const cover=active&&original&&w.media?.poster?`<a class="detail-launch" href="${e(original)}" target="_blank" rel="noopener noreferrer" data-track-event="experience_open" data-track-work="${e(w.id)}" data-track-placement="detail-image" aria-label="${e(m.open+' · '+l.title+' · '+m.onOriginal)}">${visual}<span aria-hidden="true">↗</span></a>`:visual;
  const guides=active?guideLinks(lang,memberships):'';
  const action=`<div class="quality-badges detail-quality">${qualityLabels(w,lang).map(label=>`<span>${e(label)}</span>`).join('')}</div>${primary}${renderShareControls(w,lang,'detail')}${tapeEligible(w)?`<a class="tape-pick" data-track-event="tape_action" data-track-placement="pick" href="${e(urlFor(lang,'/mixtape/'))}#pick-${e(w.id)}">${lang==='zh'?'用这件作品做一盘磁带':'Start a mixtape with this'} ↗</a>`:''}${w.shareUrls?.[lang]?`<noscript><p>${lang==='zh'?'分享链接':'Share link'}: <a href="${e(w.shareUrls[lang])}">${e(w.shareUrls[lang])}</a></p></noscript>`:''}<p class="detail-contact"><a href="${e(buildMailto({kind:'correction',locale:lang,work:w}))}" data-track-event="contact_click" data-track-work="${e(w.id)}" data-track-placement="detail">${e(m.reportIssue)}</a>${related.length&&!suggestions.length?` · <a href="#keep-exploring">${lang==='zh'?'发现相似作品':'Find similar creations'} ↓</a>`:''}</p>`;
  return layout({lang,path:route,seo,body:`<div class="wrap detail-wrap" data-detail-work="${e(w.id)}">${breadcrumbs(page,c)}<section class="detail-top"><div class="detail-visual">${cover}</div><div class="detail-heading"><p class="eyebrow">${e(type?.[lang]||'')} ${ai?'':'· '+e(m.inspiration)}</p><h1>${e(l.title)}</h1><p class="detail-summary">${e(l.summary)}</p><p class="detail-by">${e(m.by)} ${profile?`<a href="${e(profile)}" target="_blank" rel="noopener noreferrer">${e(creator)} ↗</a>`:e(creator)}</p>${action}</div></section>${nextWorks}${guides}<div class="detail-body"><div class="detail-story"><section><p class="eyebrow">01 / ${lang==='zh'?'开始体验':'GET STARTED'}</p><h2>${e(m.how)}</h2><p>${e(l.action)}</p></section><section><p class="eyebrow">02 / ${lang==='zh'?'作品介绍':'ABOUT THE CREATION'}</p><h2>${e(m.why)}</h2><p>${e(l.why)}</p></section><section><p class="eyebrow">03 / ${lang==='zh'?'了解更多':'MORE TO KNOW'}</p><h2>${e(m.limits)}</h2><p>${e(l.limit)}</p></section>${renderLearningDetails(w,lang)}<section><h2>${lang==='zh'?'继续发现':'Discover more'}</h2>${type?`<p><a href="${e(urlFor(lang,`/types/${type.id}/`))}">${e(type[lang])} →</a></p>`:''}${topic?`<p><a href="${e(urlFor(lang,`/categories/${topic.id}/`))}">${e(topicName)} →</a></p>`:''}${memberships.length?`<p>${lang==='zh'?'所属合集：':'Collections: '}${memberships.map(x=>`<a href="${e(urlFor(lang,`/collections/${x.id}/`))}" data-track-event="collection_open" data-track-placement="collection-${e(x.id)}">${e(x[lang].title)}</a>`).join(' · ')}</p>`:''}</section></div><aside class="detail-facts"><h2>${e(m.sources)}</h2><dl><div><dt>${e(m.original)}</dt><dd>${e(w.title_original)}</dd></div><div><dt>${e(m.originLang)}</dt><dd>${e(languages)}</dd></div><div><dt>${e(m.login)}</dt><dd>${e(access(w,lang))}</dd></div><div><dt>${e(m.device)}</dt><dd>${e(devices(w,lang))}</dd></div><div><dt>${e(m.checked)}</dt><dd>${e(w.verification?.last_checked_at||m.unknownValue)}</dd></div></dl><p class="verification">${e(note)}</p>${mobileNote}<a class="review-link" href="${e(urlFor(lang,'/about/'))}#method">${lang==='zh'?'核验方法':'How we test'} →</a><h3>${e(m.ai)}</h3><p>${e(aiText)}</p>${evidence?`<a href="${e(evidence)}" target="_blank" rel="noopener noreferrer">${e(m.verified)} ↗</a>`:''}${sourceLinks}</aside></div>${active?studioLink(lang,'work'):''}</div>${followSection(lang)}${related.length?`<section class="wrap related-section" id="keep-exploring"><div class="section-heading"><div><span class="section-number">↗</span><h2>${e(m.otherWorks)}</h2></div><a href="${e(urlFor(lang,'/explore/'))}">${e(m.viewAll)} ↗</a></div>${galleryGrid(related,lang,{context:'related',priorityFirst:false})}</section>`:''}`});
}

export function topicPage(lang,c,topic,seo,page){
  const name=topicNames[topic.id]?.[lang==='zh'?0:1]||topic.id, list=listedWorks(page,c);
  const note=lang==='zh'?'这个主题包含 AI 作品，以及创作方式尚未确认的灵感参考。':'This topic includes AI creations and references with unconfirmed origins.';
  return layout({lang,path:`/categories/${topic.id}/`,seo,body:`<section class="wrap listing-intro">${breadcrumbs(page,c)}<p class="eyebrow">FREEMY / TOPIC</p><h1>${e(name)}</h1><p>${e(note)}</p></section><section class="wrap gallery-section listing-section">${galleryGrid(list,lang)}</section>`});
}

export function about(lang,seo){const m=messages[lang];return layout({lang,path:'/about/',seo,body:`<section class="wrap prose-page"><p class="eyebrow">ABOUT FREEMY</p><h1>${e(m.aboutIntro)}</h1><p>${e(m.aboutText)}</p><p>${e(m.footerNote)}</p>${reviewPolicy(lang)}<a class="button button-dark" href="${e(urlFor(lang,'/explore/'))}">${e(m.explore)} ↗</a><section class="contact-block"><h2>${e(m.contact)}</h2><p>${e(m.contactIntro)}</p><a href="${e(urlFor(lang,'/contact/'))}">${e(m.contact)} →</a></section></section>`});}
export function contact(lang,seo,page,c){
  const m=messages[lang], mail=buildMailto({kind:'partnership',locale:lang});
  return layout({lang,path:'/contact/',seo,body:`<section class="wrap prose-page contact-page">${breadcrumbs(page,c)}<p class="eyebrow">FREEMY / CONTACT</p><h1>${e(m.contact)}</h1><p>${e(m.contactIntro)}</p><p>${e(m.contactCorrections)}</p><p class="contact-address"><a href="${e(mail)}" data-track-event="contact_click" data-track-placement="contact">${e(CONTACT_EMAIL)}</a></p><div class="contact-actions"><a class="button button-dark" href="${e(mail)}" data-track-event="contact_click" data-track-placement="contact">${e(m.emailUs)} ↗</a><button class="button button-light" type="button" data-contact-copy data-contact-email="${e(CONTACT_EMAIL)}" hidden>${e(m.copyEmail)}</button></div><label class="contact-manual" data-contact-manual hidden><span>${lang==='zh'?'无法自动复制，请手动选择并复制：':'Select and copy the email address manually:'}</span><input type="text" value="${e(CONTACT_EMAIL)}" readonly></label><p class="contact-status" data-contact-status role="status" aria-live="polite"></p><p class="small-note">${e(m.contactNote)}</p><p class="small-note">${e(m.contactScope)}</p>${studio(lang)}</section>`});
}
export function privacy(lang,seo){
  const m=messages[lang], text=lang==='zh'?'Freemy 不要求注册。我们使用 Vercel Web Analytics 和 Speed Insights 了解网站访问与性能；语言选择会保存在浏览器本地；当前标签页会临时保存作品列表的滚动位置，方便返回。网站由 Vercel 提供服务，访问可能产生基本服务日志。点击作品或提交入口后，你会进入第三方网站；这些网站的隐私做法以其自身说明为准。':'Freemy does not require an account. We use Vercel Web Analytics and Speed Insights to understand site visits and performance; your language choice is stored locally in your browser, and this tab temporarily keeps the gallery scroll position when you return. Vercel hosts the site and may create basic service logs. Creation and submission links open third-party websites, whose own privacy practices apply.';
  const events=seo.analyticsEnabled?(lang==='zh'?'我们还统计作品详情浏览、预览、原站链接、源码、学习入口、相关作品、合集、分享、订阅展开与请求、RSS 链接和联系操作，只包含作品标识及页面位置，不包含搜索词、邮箱地址或邮件正文。':'We also count creation views, previews, original-site, source, learning, collection, share, subscription form opens and requests, RSS clicks and contact actions using creation identifiers and page placement, without search terms, email addresses or message contents.')+(seo.impressionsEnabled?(lang==='zh'?' 我们也统计实际可见的作品卡片。':' We also count creation cards that are actually visible.'): ''):'';
  const campaign=lang==='zh'?'来自已标记的推广链接时，我们仅统计预设的推广渠道和活动名称；当前标签页临时保存该分类（30 分钟），用于统计期间内的原站点击，不记录任意网址参数或个人信息。':'When visitors use a tagged promotional link, we count only predefined channel and campaign categories. This tab temporarily keeps the category for 30 minutes to count original-site clicks, not arbitrary URL parameters or personal information.';
  const newsletter=lang==='zh'?'邮件订阅完全自愿。只有提交邮箱并主动确认后，才会加入三日作品更新名单。邮箱、订阅语言和确认状态存储在 Neon 数据库，邮件由 Resend 发送；为防止滥用，服务短期保存加密哈希后的限频标识。邮箱和确认令牌不进入网站访问统计。每封摘要均包含退订入口，退订后不会再收到摘要；你也可通过 ai@freemy.ai 联系我们请求删除订阅数据。未确认的申请过期后清理。':'The email newsletter is voluntary. We add you to the three-day digest only after you submit and explicitly confirm your email. Email address, language and confirmation state are stored in Neon; Resend delivers the emails. To prevent abuse, the service temporarily retains keyed rate-limit identifiers. Email addresses and confirmation tokens are not sent to website analytics. Every digest contains an unsubscribe link; after unsubscribing you will no longer receive digests. You can also contact ai@freemy.ai to request deletion of subscription data. Expired unconfirmed requests are cleaned up.';
  return layout({lang,path:'/privacy/',seo,body:`<section class="wrap prose-page"><p class="eyebrow">FREEMY / PRIVACY</p><h1>${e(m.privacy)}</h1><p>${e(text)}</p>${events?`<p>${e(events)}</p><p>${e(campaign)}</p>`:''}<h2>${lang==='zh'?'邮件订阅':'Email newsletter'}</h2><p>${e(newsletter)}</p><h2>${lang==='zh'?'灵感磁带':'Freemy Mixtape'}</h2><p>${lang==='zh'?'昵称、留言和作品选择编码在链接和二维码里，任何持有者都能读取或转发。它们没有加密，切勿写入敏感信息。播放起始日期与是否参与封面投票保存在当前浏览器。选择本机收藏会保存整条链接，可在磁带页移除。统计仅记录固定操作类型与语言、页面，原站点击另含作品编号。':'Nicknames, notes and selections are encoded in the link and QR, without encryption. Anyone with the link can read or forward them. Avoid sensitive information. This browser stores the start day and whether you voted. Saving a tape stores the whole link locally until removed on the tape page. Analytics uses fixed action types, language and page, plus work ID for original-site clicks.'}</p><h2>Freemy Originals</h2><p>${lang==='zh'?'日历印章和定制意向的投票状态保存在当前浏览器。贺卡内容、日期、挑战分数与盲盒选择保存在各自链接的井号后，未加密。请勿写入敏感信息。获得链接或二维码的人可以阅读或转发，分数也可以被修改。统计仅使用固定的操作类别，前往原站时另记作品编号。':'Calendar stamps and whether you answered the custom card poll stay in this browser. Cards, dates, scores and capsule selections travel in the relevant link fragment, unencrypted. Anyone with a link or QR can read or forward it and scores can be edited. Avoid sensitive information. Analytics uses predefined actions and, for original-site visits, work IDs.'}</p></section>`});
}
export function submit(lang,seo){
  const m=messages[lang];
  return layout({lang,path:'/submit/',seo,body:`<section class="wrap prose-page"><p class="eyebrow">COMMUNITY SUBMISSIONS · GITHUB</p><h1>${e(m.submitIntro)}</h1><p>${e(m.submitText)}</p><div class="contact-actions"><a class="button button-dark" href="${e(githubSubmissionUrl(lang))}" target="_blank" rel="noopener noreferrer">${e(m.submitButton)} ↗</a><a class="button button-light" href="${e(GITHUB_SUBMISSIONS_URL)}" target="_blank" rel="noopener noreferrer">${e(m.communityQueue)} ↗</a><a class="button button-light" href="${e(buildMailto({kind:'submission',locale:lang}))}" data-track-event="contact_click" data-track-placement="submit">${e(m.emailSubmit)} ↗</a></div><p>${e(m.submitReview)}</p><p class="small-note">${e(m.submitPrivacy)}</p></section>`});
}
export function notFound(lang,seo){const m=messages[lang];return layout({lang,path:'/404/',seo,body:`<section class="wrap prose-page"><p class="eyebrow">404</p><h1>${e(m.notFound)}</h1><a class="button button-dark" href="${e(urlFor(lang,'/explore/'))}">${e(m.back)} ↗</a></section>`});}
export function fallbackNotFound(seo){return layout({lang:'zh',path:'/404/',seo,body:`<section class="wrap prose-page"><p class="eyebrow">404</p><h1>${e(messages.zh.notFound)}</h1><p lang="en">${e(messages.en.notFound)}</p><div class="dialog-actions"><a class="button button-dark" href="/explore/">${e(messages.zh.back)} ↗</a><a class="button button-light" href="/en/explore/" lang="en">${e(messages.en.back)} ↗</a></div></section>`});}
