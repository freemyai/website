import fs from 'node:fs';
import { authorize, escapeCsv, getEventCounts, getPageTotals, makeFilter, metricCell } from './_insights-core.mjs';

const read=name=>JSON.parse(fs.readFileSync(new URL(`../data/${name}.json`,import.meta.url),'utf8'));
const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const shareEvents=['share_menu_open','share_copy','share_native_return','share_x_open','share_qr_open'];
const contactEvents=['contact_click','contact_copy'];
const eventNames=['work_impression','preview_open','work_view','experience_open','source_open','learning_open',...shareEvents];
const titles={work_impression:'有效曝光',preview_open:'预览次数',work_view:'详情浏览',experience_open:'原站点击',source_open:'源码点击',learning_open:'学习入口点击',share_menu_open:'分享菜单',share_copy:'分享复制',share_native_return:'系统分享返回',share_x_open:'X 草稿打开',share_qr_open:'二维码显示',contact_click:'联系点击',contact_copy:'邮箱复制'};

function catalog(){
  const gallery=read('gallery'),references=read('references'),legacy=read('works'),translations=read('legacy-locales');
  const byId=new Map();
  for(const w of legacy)if(w.editorial?.status==='published')byId.set(w.id,{id:w.id,type:({physics:'experiments',engineering:'learning',electronics:'learning',robotics:'experiments'})[w.primary_category]||'apps',title:translations[w.id]?.zhTitle||w.title_original,image:''});
  for(const w of [...gallery,...references])if(w.editorial?.status==='published')byId.set(w.id,{id:w.id,type:w.type,title:w.locales?.zh?.title||w.title_original,image:w.media?.poster?.src||''});
  return [...byId.values()];
}

function dates(query){
  const now=new Date(), today=now.toISOString().slice(0,10), week=new Date(now.getTime()-6*86400000).toISOString().slice(0,10);
  const from=query.get('from')||week,to=query.get('to')||today;
  const date=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;
  if(!date(from)||!date(to))throw new Error('Invalid dates');
  const since=Date.parse(`${from}T00:00:00Z`),until=Date.parse(`${to}T00:00:00Z`)+86400000;
  if(until<=since||until-since>366*86400000||to>today)throw new Error('Invalid date range');
  return {from,to,since,until};
}

function selected(value,option){return value===option?' selected':'';}
function options(list,value){return list.map(([v,label])=>`<option value="${e(v)}"${selected(value,v)}>${e(label)}</option>`).join('');}
function commonHeaders(res){
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
}

export default async function handler(req,res){
  commonHeaders(res);
  if(req.method!=='GET'){res.statusCode=405;res.setHeader('Allow','GET');return res.end('Method not allowed');}
  const password=process.env.FREEMY_INSIGHTS_PASSWORD||'';
  if(!/^[A-Za-z0-9_-]{43,128}$/.test(password)){res.statusCode=503;return res.end('Private report is not configured.');}
  if(!authorize(req.headers.authorization,password)){
    res.statusCode=401;res.setHeader('WWW-Authenticate','Basic realm="Freemy insights", charset="UTF-8"');return res.end('Authentication required.');
  }
  const token=process.env.FREEMY_VERCEL_TOKEN||'';
  if(!token){res.statusCode=503;return res.end('Analytics access is not configured.');}
  let query,period,filters,type;
  try{
    query=new URL(req.url,'https://freemy.ai').searchParams;
    period=dates(query);
    filters={lang:query.get('lang')||'',page:query.get('page')||'',entry:query.get('entry')||''};
    makeFilter('work_view',filters);
    type=query.get('type')||'';
    if(type&&!read('types').some(t=>t.id===type))throw new Error('Invalid type');
  }catch{res.statusCode=400;return res.end('Invalid report filters.');}

  const all=catalog().filter(w=>!type||w.type===type);
  const starts={work_impression:process.env.FREEMY_IMPRESSIONS_STARTED_AT||'',preview_open:process.env.FREEMY_EVENTS_STARTED_AT||'',work_view:process.env.FREEMY_EVENTS_STARTED_AT||'',experience_open:process.env.FREEMY_EVENTS_STARTED_AT||'',source_open:process.env.FREEMY_LEARNING_EVENTS_STARTED_AT||'',learning_open:process.env.FREEMY_LEARNING_EVENTS_STARTED_AT||''};
  for(const name of [...shareEvents,...contactEvents])starts[name]=process.env.FREEMY_SHARE_EVENTS_STARTED_AT||'';
  const since=new Date(period.since).toISOString(),until=new Date(period.until).toISOString();
  // The aggregate API includes the end timestamp and rounds up to an hour.
  const eventsUntil=new Date(period.until-1).toISOString();
  const tasks=eventNames.map(name=>{
    const start=Date.parse(starts[name]);
    if(!Number.isFinite(start)||start>=period.until)return Promise.resolve(null);
    return getEventCounts({token,name,since,until:eventsUntil,filters});
  });
  const contactTasks=contactEvents.map(name=>{
    const start=Date.parse(starts[name]);
    if(!Number.isFinite(start)||start>=period.until)return Promise.resolve(null);
    return getEventCounts({token,name,since,until:eventsUntil,filters,groupBy:'placement'});
  });
  const campaignStart='2026-12-01T16:00:00Z'; // Start of the rollout day in Beijing; first day is necessarily partial.
  const campaignTasks=['campaign_arrival','campaign_experience_open'].map(name=>period.until>Date.parse(campaignStart)?getEventCounts({token,name,since,until:eventsUntil,filters:{lang:filters.lang,page:filters.page},groupBy:'campaign'}):Promise.resolve(null));
  const results=await Promise.allSettled([...tasks,...contactTasks,...campaignTasks,getPageTotals({token,since,until})]);
  const maps=Object.fromEntries(eventNames.map((name,i)=>[name,results[i].status==='fulfilled'?results[i].value:undefined]));
  const val=(name,work,field='count')=>metricCell({available:maps[name]!==undefined,since:period.since,until:period.until,start:starts[name],value:maps[name]?.get(work.id)?.[field]??0});
  const rows=all.map(w=>({work:w,values:eventNames.map(name=>val(name,w)),visitors:val('experience_open',w,'visitors')}));
  const contactValues=Object.fromEntries(contactEvents.map((name,index)=>{
    const result=results[eventNames.length+index],map=result.status==='fulfilled'?result.value:undefined;
    const total=map instanceof Map?[...map.values()].reduce((sum,row)=>sum+row.count,0):0;
    return [name,metricCell({available:map!==undefined,since:period.since,until:period.until,start:starts[name],value:total})];
  }));
  rows.sort((a,b)=>(Number.parseInt(b.values[3],10)||0)-(Number.parseInt(a.values[3],10)||0)||a.work.title.localeCompare(b.work.title,'zh'));
  if(query.get('format')==='csv'){
    res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition','attachment; filename="freemy-insights.csv"');
    const lines=[['开始日期 UTC','结束日期 UTC','语言','页面','入口','作品','作品 ID','类型',...eventNames.map(n=>titles[n]),'点击访客估计','作品事件开始 UTC','曝光开始 UTC','学习事件开始 UTC','分享及联系事件开始 UTC'],...rows.map(r=>[period.from,period.to,filters.lang||'全部',filters.page||'全部',filters.entry||'全部',r.work.title,r.work.id,r.work.type,...r.values,r.visitors,starts.work_view||'未设置',starts.work_impression||'未启用',starts.source_open||'未设置',starts.share_copy||'未设置'])];
    return res.end('\uFEFF'+lines.map(line=>line.map(escapeCsv).join(',')).join('\r\n'));
  }
  const totals=results.at(-1), pageTotals=totals.status==='fulfilled'?`页面浏览 ${e(totals.value.pageviews)} · 访客估计 ${e(totals.value.visitors)}`:'页面统计暂不可用';
  const campaignMaps=results.slice(-3,-1).map(result=>result.status==='fulfilled'?result.value:undefined);
  const campaignGroups=campaignMaps.map(map=>{
    const groups=new Map();
    if(map instanceof Map)for(const [key,row] of map){
      const match=/^campaign-(x|reddit|bluesky|newsletter|creator|github|rss|friend)-(weekly-picks|work-spotlight|open-source|theme-guide)$/.exec(key);
      if(match){const label=`${match[1]} / ${match[2]}`;groups.set(label,(groups.get(label)||0)+row.count);}
    }
    return groups;
  });
  const campaignCell=(index,value)=>metricCell({available:campaignMaps[index]!==undefined,since:period.since,until:period.until,start:campaignStart,value});
  const campaignTotals=campaignGroups.map((groups,index)=>campaignCell(index,[...groups.values()].reduce((a,b)=>a+b,0)));
  const campaignLabels=[...new Set(campaignGroups.flatMap(groups=>[...groups.keys()]))];
  const campaignSummary=`<div class="panel"><strong>推广渠道</strong><p>标记推广链接到达 ${e(campaignTotals[0])} 次 · 同标签近期原站点击 ${e(campaignTotals[1])} 次</p>${campaignLabels.length?`<ul>${campaignLabels.map(name=>`<li>${e(name)}：到达 ${e(campaignCell(0,campaignGroups[0].get(name)??0))} · 原站点击 ${e(campaignCell(1,campaignGroups[1].get(name)??0))}</li>`).join('')}</ul>`:''}<small>仅统计指定活动标签的到达和同标签页 30 分钟内的原站点击；不代表独立访客、因果归因或完成体验。按语言、页面筛选，排除 QA；12月2日为启用日，较早日期未采集。</small></div>`;
  const types=read('types').map(t=>[t.id,t.zh||t.en||t.id]);
  const table=rows.map(({work,values,visitors})=>`<tr><td><div class="work">${work.image?`<img src="${e(work.image)}" alt="">`:''}<div><strong>${e(work.title)}</strong><small>${e(work.id)}</small></div></div></td><td>${e(work.type)}</td>${values.map(v=>`<td>${e(v)}</td>`).join('')}<td>${e(visitors)}</td></tr>`).join('');
  const csv=new URLSearchParams(query);csv.set('format','csv');
  const generated=new Date().toISOString().replace('T',' ').replace('Z',' UTC');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.end(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Freemy 作品分析</title><style>body{font:15px/1.6 system-ui,sans-serif;color:#202723;background:#f5f6f2;margin:0}main{max-width:1320px;margin:40px auto;padding:0 24px}h1{font-size:30px;margin-bottom:4px}.muted,small{color:#647068}small{display:block}.panel{background:white;border:1px solid #e1e7e0;border-radius:14px;padding:20px;margin:20px 0}.filters{display:flex;flex-wrap:wrap;align-items:end;gap:12px}label{display:grid;gap:4px}input,select,button,.download{font:inherit;padding:8px;border:1px solid #cbd5cb;border-radius:7px;background:white;color:inherit}button,.download{background:#183d2f;color:white;cursor:pointer;text-decoration:none}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}th,td{text-align:left;padding:12px;border-bottom:1px solid #edf0ec}th{font-size:13px;color:#647068}.work{display:flex;align-items:center;gap:10px}.work img{width:70px;height:48px;object-fit:cover;border-radius:6px}p{margin:8px 0}</style></head><body><main><h1>作品表现</h1><p class="muted">私有统计 · UTC 时间 · 生成于 ${e(generated)}</p><div class="panel"><strong>网站整体</strong><p>${pageTotals}</p><p>联系点击 ${e(contactValues.contact_click)} · 邮箱复制 ${e(contactValues.contact_copy)}</p><small>联系操作按语言、页面和入口筛选，但不按作品类型筛选。整体数据不受作品筛选影响；访客为 Vercel 的去重估计，不代表已验证的自然人。</small></div>${campaignSummary}<form class="panel filters" method="get"><label>开始日期（UTC）<input type="date" name="from" value="${e(period.from)}"></label><label>结束日期（UTC）<input type="date" name="to" value="${e(period.to)}"></label><label>语言<select name="lang">${options([['','全部'],['en','英文'],['zh','中文']],filters.lang)}</select></label><label>作品类型<select name="type">${options([['','全部'],...types],type)}</select></label><label>页面<select name="page">${options([['','全部'],['home','首页'],['explore','发现'],['type','类型'],['topic','主题'],['collection','合集'],['work','作品详情'],['about','关于'],['contact','联系'],['submit','投稿'],['privacy','隐私']],filters.page)}</select></label><label>入口<select name="entry">${options([['','全部'],['card','卡片'],['dialog','预览弹窗'],['detail','详情'],['related','相关推荐']],filters.entry)}</select></label><button>应用筛选</button><a class="download" href="?${e(csv.toString())}">下载汇总 CSV</a></form><div class="panel"><p>作品数据排除带 QA 标记的内部测试；Vercel 原生总数可能包含少量 QA 事件。页面和入口表示行为发生的位置，不表示用户从哪里来。原站点击表示打开原站的意愿，不代表完成体验。源码点击和学习入口点击仅表示打开入口，不代表完成学习。分享复制只表示剪贴板写入成功，系统分享返回和 X 草稿打开不代表已发布；联系点击不代表已发送邮件。</p><p>“未采集”表示该时段尚未启用；“不可用”表示统计查询失败。数字后的 * 表示所选时段包含未采集的部分，不代表完整历史。</p><p>作品事件开始时间：${e(starts.work_view||'尚未设置')}；曝光开始时间：${e(starts.work_impression||'尚未启用')}；源码与学习事件开始时间：${e(starts.source_open||'尚未设置')}；分享与联系事件开始时间：${e(starts.share_copy||'尚未设置')}。平台汇总可能延迟。</p><div class="scroll"><table><thead><tr><th>作品</th><th>类型</th>${eventNames.map(n=>`<th>${titles[n]}</th>`).join('')}<th>点击访客估计</th></tr></thead><tbody>${table}</tbody></table></div></div></main></body></html>`);
}
