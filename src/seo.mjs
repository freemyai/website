import { editions } from './originals.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeHtml as e } from './catalog.mjs';
import { messages, topicNames } from './i18n.mjs';
import { siteUrl, CUSTOM_EVENTS_ENABLED, IMPRESSIONS_ENABLED } from './site-config.mjs';
import { buildStructuredData, serializeJsonLd } from './structured-data.mjs';

const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets');
const hasAsset = value => fs.existsSync(path.join(assets, value.replace(/^\//, '')));
const withBrand = (title, locale) => /freemy/i.test(title) ? title : `${title}${locale==='zh'?'｜':' | '}Freemy`;

function contentFor(page, catalog) {
  const locale=page.locale, m=messages[locale], zh=locale==='zh';
  if(Object.hasOwn(editions,page.kind)){
    const [name,description]=editions[page.kind][locale];
    return {title:withBrand(name,locale),description};
  }
  if(page.kind==='mixtape')return {title:zh?'灵感磁带 · 把三件作品送给朋友 | Freemy':'Freemy Mixtape — A gift of three tiny adventures',description:zh?'挑选三件浏览器互动作品，选一款插画封面，写句话送给朋友。每天解锁一件，或一次拆开。免费，无需注册。':'Pick three interactive creations and an illustrated cassette cover. Send a personal note and a surprise for each of three days, free without an account.'};
  if(page.kind==='home') return {title:zh?'Freemy｜AI 创意作品、互动实验与网页游戏':'Freemy — AI Games, Interactive Experiments & Creative Apps',description:m.intro};
  if(page.kind==='explore') return {title:zh?'探索 AI 网页游戏、互动实验和开源作品｜Freemy':'Explore AI Browser Games, Interactive Art & Tools | Freemy',description:zh?'按设备、开源许可和类型筛选 AI 作品，查看互动截图、核验记录与作者原站。':'Filter AI-made games, experiments and creative tools by device, type or verified open source. See screenshots and test notes, then open the original.'};
  if(page.kind==='collectionIndex') return {title:withBrand(m.collections,locale),description:zh?'按兴趣浏览 Freemy 精选合集，发现游戏、声音、机械和更多互动作品。':'Explore curated collections of games, sound, machines and other interactive creations.'};
  if(page.kind==='type') {
    const item=catalog.types.find(x=>x.id===page.entityId), copy=item?.seo?.[locale];
    return {title:copy?.title||withBrand(item?.[locale]||page.entityId,locale),description:copy?.description||`${item?.[locale]||page.entityId} — ${m.intro}`};
  }
  if(page.kind==='collection') {
    const item=catalog.collections.find(x=>x.id===page.entityId), copy=item?.seo?.[locale];
    return {title:copy?.title||withBrand(item?.[locale]?.title||page.entityId,locale),description:copy?.description||item?.[locale]?.summary||m.collectionIntro};
  }
  if(page.kind==='work') {
    const item=catalog.works.find(x=>x.id===page.entityId), copy=item?.seo?.[locale], text=item?.locales?.[locale];
    return {title:copy?.title||withBrand(text?.title||page.entityId,locale),description:copy?.description||text?.summary||m.intro};
  }
  if(page.kind==='topic') {
    const name=topicNames[page.entityId]?.[zh?0:1]||page.entityId;
    return {title:withBrand(name,locale),description:zh?`浏览与${name}相关的互动作品，查看预览、作者及原站入口。`:`Explore interactive creations about ${name}, with previews, creator credits and links to the originals.`};
  }
  if(page.kind==='about') return {title:zh?'关于 Freemy · AI 作品筛选与核验方法':'About Freemy – How We Test Interactive AI Creations',description:zh?'了解 Freemy 如何核对 AI 创作依据、浏览器交互、模拟触屏、作者署名和开源代码许可。':'How Freemy checks AI creation claims, browser interactions, touch emulation, author credits and source code licenses.'};
  if(page.kind==='contact') return {title:zh?'互动网页定制、专题策展与联系合作｜Freemy':'Custom Interactive Web Pages & Partnerships | Freemy',description:zh?'了解 Freemy 互动演示、品牌网页贺卡与专题策展服务。体验原创示例，按项目范围询价，或反馈作品资料。':'Try Freemy Originals and request a quote for a custom interactive demo, branded web card or curated collection. Send feedback or suggest a partnership.'};
  if(page.kind==='privacy') return {title:withBrand(m.privacy,locale),description:zh?'了解 Freemy 的访问统计、语言设置及第三方链接。':'Learn about Freemy analytics, language preferences and third-party links.'};
  if(page.kind==='submit') return {title:withBrand(m.submit,locale),description:m.submitText};
  return {title:withBrand('404',locale),description:m.notFound};
}

function shareImage(page, catalog) {
  const work=page.kind==='work'?catalog.works.find(x=>x.id===page.entityId):null;
  const artwork=Object.hasOwn(editions,page.kind)?editions[page.kind][page.locale][0]:null;
  const candidate=artwork?'/og/'+page.kind+'.jpg':page.kind==='mixtape'?'/og/mixtape.jpg':page.kind==='home'?'/og/home.jpg':page.kind==='collection'?`/og/collection-${page.entityId}.jpg`:work?.media?.poster?`/og/work-${work.slug}.jpg`:'/og/fallback.jpg';
  const brandAlt=page.locale==='zh'?'Freemy 品牌图':'Freemy brand image';
  const alt=artwork?artwork:page.kind==='mixtape'?(page.locale==='zh'?'落日插画灵感磁带':'A sunset cassette from Freemy Mixtape'):work?.media?.poster?`${work.locales[page.locale].title} — ${page.locale==='zh'?'作品预览':'creation preview'}`:page.kind==='collection'?(catalog.collections.find(x=>x.id===page.entityId)?.[page.locale]?.title||brandAlt):brandAlt;
  if(hasAsset(candidate)) return {url:siteUrl(candidate),alt,width:1200,height:630,type:'image/jpeg'};
  if(work?.media?.poster) {
    const poster=work.media.poster;
    return {url:siteUrl(poster.src),alt,width:960,height:Math.round(poster.height*960/poster.width),type:'image/webp'};
  }
  if(hasAsset('/og/fallback.jpg')) return {url:siteUrl('/og/fallback.jpg'),alt:brandAlt,width:1200,height:630,type:'image/jpeg'};
  return null;
}

export function buildSeo(page, manifest, catalog) {
  if(!page) throw new Error('A page manifest record is required');
  const content=contentFor(page,catalog), canonical=siteUrl(page.path), alternates={};
  if(page.indexable) {
    const siblings=manifest.filter(p=>p.kind===page.kind&&p.entityId===page.entityId&&p.indexable);
    const zh=siblings.find(p=>p.locale==='zh'), en=siblings.find(p=>p.locale==='en');
    if(zh) alternates['zh-Hans']=siteUrl(zh.path);
    if(en) { alternates.en=siteUrl(en.path); alternates['x-default']=siteUrl(en.path); }
  }
  return {...content,canonical,alternates,robots:page.indexable?null:'noindex,follow',pageType:page.kind,analyticsEnabled:CUSTOM_EVENTS_ENABLED,impressionsEnabled:IMPRESSIONS_ENABLED,og:{image:shareImage(page,catalog),locale:page.locale==='zh'?'zh_CN':'en_US',alternateLocale:page.locale==='zh'?'en_US':'zh_CN'},jsonLd:buildStructuredData(page,manifest,catalog).map(serializeJsonLd)};
}

export function renderSeoHead(meta) {
  const tags=[`<title>${e(meta.title)}</title>`,`<meta name="description" content="${e(meta.description)}">`];
  if(meta.robots) tags.push(`<meta name="robots" content="${e(meta.robots)}">`);
  tags.push(`<link rel="canonical" href="${e(meta.canonical)}">`);
  for(const [lang,url] of Object.entries(meta.alternates||{})) tags.push(`<link rel="alternate" hreflang="${e(lang)}" href="${e(url)}">`);
  tags.push(`<meta property="og:type" content="website">`,`<meta property="og:site_name" content="Freemy">`,`<meta property="og:title" content="${e(meta.title)}">`,`<meta property="og:description" content="${e(meta.description)}">`,`<meta property="og:url" content="${e(meta.canonical)}">`,`<meta property="og:locale" content="${e(meta.og.locale)}">`,`<meta property="og:locale:alternate" content="${e(meta.og.alternateLocale)}">`);
  const image=meta.og.image;
  if(image) tags.push(`<meta property="og:image" content="${e(image.url)}">`,`<meta property="og:image:alt" content="${e(image.alt)}">`,`<meta property="og:image:width" content="${image.width}">`,`<meta property="og:image:height" content="${image.height}">`,`<meta property="og:image:type" content="${e(image.type)}">`);
  tags.push(`<meta name="twitter:card" content="${image?'summary_large_image':'summary'}">`,`<meta name="twitter:title" content="${e(meta.title)}">`,`<meta name="twitter:description" content="${e(meta.description)}">`);
  if(image) tags.push(`<meta name="twitter:image" content="${e(image.url)}">`,`<meta name="twitter:image:alt" content="${e(image.alt)}">`);
  for(const json of meta.jsonLd||[]) tags.push(`<script type="application/ld+json">${json}</script>`);
  return tags.join('');
}
