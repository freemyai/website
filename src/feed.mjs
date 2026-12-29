import { escapeHtml } from './catalog.mjs';
import { urlFor, creatorName } from './i18n.mjs';
import { siteUrl } from './site-config.mjs';

// Some RSS readers decode only the five predefined XML entities.
const xml=value=>escapeHtml(value).replaceAll('&#39;', '&apos;');

export function feedPath(lang){return lang==='zh'?'/zh/feed.xml':'/feed.xml';}

export function renderFeed(lang,catalog){
  const zh=lang==='zh', title=zh?'Freemy 新作品':'New on Freemy';
  const items=catalog.gallery.filter(w=>w.verification?.level==='interaction_tested'&&
    w.verification.availability==='available'&&/^\d{4}-\d{2}-\d{2}$/.test(w.added_at))
    .sort((a,b)=>b.added_at.localeCompare(a.added_at)||a.id.localeCompare(b.id))
    .slice(0,20).map(work=>{
      const text=work.locales[lang],author=creatorName(work,lang);
      const canonical=siteUrl(urlFor(lang,'/works/'+work.slug+'/'));
      const link=canonical+'?utm_source=rss&utm_medium=feed&utm_campaign=work-spotlight';
      const date=new Date(work.added_at+'T00:00:00+08:00').toUTCString();
      return '<item><title>'+xml(text.title)+'</title><link>'+xml(link)+'</link>'+
        '<guid isPermaLink="false">'+xml('freemy:'+lang+':'+work.id)+'</guid>'+
        '<pubDate>'+date+'</pubDate><description>'+xml([author,text.summary,text.action].filter(Boolean).join(' · '))+'</description>'+
        '<media:thumbnail url="'+xml(siteUrl(work.media.poster.src))+'"/></item>';
    });
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><channel>'+
    '<title>'+title+'</title><language>'+(zh?'zh-CN':'en')+'</language>'+
    '<link>'+xml(siteUrl(urlFor(lang,'/')))+'</link>'+
    '<description>'+xml(zh?'新收录并实测交互的浏览器作品。':'New browser creations with tested interactions.')+'</description>'+
    '<atom:link href="'+xml(siteUrl(feedPath(lang)))+'" rel="self" type="application/rss+xml"/>'+
    items.join('\n')+'</channel></rss>\n';
}
