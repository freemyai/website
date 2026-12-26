import { escapeHtml as e } from './catalog.mjs';
import { CONTACT_EMAIL } from './site-config.mjs';
import { urlFor } from './i18n.mjs';

const offers=[
  {id:'demo',ref:'duel',en:['Interactive demo','Let visitors try a product decision or a classroom exercise and see the result.','Try a two-player challenge','What should change when the visitor interacts?'],
   zh:['交互演示','让用户试一次产品选择，或让学生做一道题，立刻看到结果。','体验双人挑战','用户做了什么，页面应该如何响应？']},
  {id:'gift',ref:'cards',en:['Branded web card','Turn an event invitation or a team milestone into a card people can open and share.','Open the card studio','What occasion and visual identity should the card reflect?'],
   zh:['品牌互动贺卡','把活动邀请或团队纪念日做成一张能拆开、能转送的网页卡片。','试做一张贺卡','是什么场合？需要体现哪些品牌元素？']},
  {id:'collection',ref:'mixtape',en:['Curated web collection','Build a themed trail for a workshop or exhibition, with short prompts and links to each original.','Explore Freemy Mixtape','What theme and materials should the collection cover?'],
   zh:['专题策展页','为工作坊或展览设计一条浏览路线，配上简短的操作提示和原作链接。','体验灵感磁带','希望围绕什么主题，已有的内容有哪些？']}
];

export function studio(lang){
  const zh=lang==='zh';
  return `<section id="studio" class="studio"><p class="eyebrow">FREEMY STUDIO</p>
    <h2>${zh?'定制一个能玩的网页':'Commission an interactive page'}</h2>
    <p>${zh?'先体验下方的 Freemy 原创示例，再选一个方向询价。按项目范围单独报价，发起咨询免费。':'Try a Freemy Original below, then choose a starting point for a paid project. Quotes depend on scope. Enquiries are free.'}</p>
    <div class="studio-options">${offers.map(({id,ref,...copy},i)=>{
      const [title,intro,demo,prompt]=copy[lang];
      const subject='[Freemy Studio] '+title;
      const fields=zh?['项目与目标受众',prompt,'预计上线时间','预算范围（选填）']:['Project and audience',prompt,'Target launch date','Budget range (optional)'];
      const body=fields.map(label=>label+(label.endsWith('?')||label.endsWith('？')?'':zh?'：':':')).join('\n\n');
      const href='mailto:'+CONTACT_EMAIL+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
      return `<article><div><h3><span aria-hidden="true">0${i+1}</span>${e(title)}</h3><p>${e(intro)}</p>
        <a class="sample" href="${e(urlFor(lang,'/'+ref+'/'))}" data-track-event="studio_sample" data-track-placement="${id}">${e(demo)} ↗</a></div>
        <a class="button button-dark" href="${e(href)}" aria-label="${e((zh?'邮件询价 · ':'Ask for a quote · ')+title)}" data-track-event="studio_inquiry" data-track-placement="${id}">${zh?'邮件询价':'Ask for a quote'} ↗</a></article>`;
    }).join('')}</div>
    <p class="studio-note">${zh?'按钮会打开邮件草稿，由你确认发送。也可直接发信至 ':'Each button opens a draft for you to send. You can also email '}<strong>${e(CONTACT_EMAIL)}</strong>${zh?'，注明项目目标、受众和时间。作品投稿免费，付费定制不影响收录和排名。':' with your goals, audience and timing. Gallery submissions are free. Commissions do not influence selection or ranking.'}</p>
    </section>`;
}
