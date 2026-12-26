import { escapeHtml as e } from './catalog.mjs';
import { urlFor, creatorName } from './i18n.mjs';
import { qualityLabels } from './curation.mjs';

export function guideLinks(lang,collections) {
  const guides=collections.filter(c=>c.compare);
  if(!guides.length)return '';
  return `<nav class="guide-links" aria-label="${lang==='zh'?'选用指南':'Comparison guides'}">
    ${guides.map(c=>`<a href="${e(urlFor(lang,'/collections/'+c.id+'/'))}" data-track-event="collection_open" data-track-placement="collection-${e(c.id)}">
      <span>${lang==='zh'?'对比选用':'Compare'}</span> ${e(c[lang].title)} →</a>`).join('')}
  </nav>`;
}

export function compareWorks(list,collection,lang) {
  if(!collection.compare||!list.length)return '';
  const zh=lang==='zh';
  return `<section class="wrap comparison" id="compare"><h2>${zh?'先试哪个？':'Which one should I try?'}</h2>
    <p>${zh?'点作品名查看实测记录、来源和原站入口。触屏模拟只覆盖所列操作。':'Select a title for test notes, sources and the original site. Touch emulation covers the recorded action only.'}</p>
    <ul>${list.map(w=>`<li>
      <div><a href="${e(urlFor(lang,'/works/'+w.slug+'/'))}" data-track-event="related_click" data-track-placement="comparison" data-track-work="${e(w.id)}">${e(w.locales[lang].title)} ↗</a>
      <small>${e(creatorName(w,lang))}</small></div>
      <p>${e(collection[lang].work_notes[w.id])}</p>
      <div>${e(qualityLabels(w,lang).at(-1))}${w.hasOpenSource?`<small>${zh?'已核验开源代码':'Verified open source'}</small>`:''}</div>
    </li>`).join('')}</ul></section>`;
}

export function studioLink(lang,placement){
  return `<a class="studio-link" href="${e(urlFor(lang,'/contact/'))}#studio" data-track-event="studio_open" data-track-placement="${placement}">${lang==='zh'?'定制互动网页':'Commission an interactive page'} ↗</a>`;
}

export function reviewPolicy(lang) {
  const zh=lang==='zh';
  return `<section class="contact-block" id="method"><h2>${zh?'我们怎样核验作品':'How Freemy checks a creation'}</h2>
    <p>${zh?'我们把作者对 AI 工具的说明与实际体验分开记录。作品页注明原作者、原站和证据链接。创作方式尚未核实的参考作品会单独标注。':'Freemy separates what the creator says about AI from what we can test. Work pages credit the maker and link to the original and supporting sources. References with unconfirmed origins are labeled separately.'}</p>
    <p>${zh?'「核心交互已测」表示我们操作过其中一个具体步骤，并观察到结果。触屏模拟和手机真机会分开标注。失效作品暂停推荐，保留原详情供查证。':'“Core interaction tested” means we tried a specific action and observed the result. We distinguish touch emulation from a test on a physical phone. When an experience goes offline, we keep its record and stop recommending it.'}</p>
    <p>${zh?'标注开源前，我们会核对代码与作品的对应关系及许可范围。字体、数据和图片可能采用不同许可。付费定制不会影响收录和排序。':'We check that the repository matches the work and that its license covers the code before labeling it open source. Fonts, data and artwork may have separate terms. Paid projects do not buy a listing or influence rankings.'}</p></section>`;
}
