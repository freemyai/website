import { layout } from './components.mjs';
import { tapePool } from './mixtape.mjs';
import { urlFor } from './i18n.mjs';
import { escapeHtml as e } from './catalog.mjs';
import { illustration } from '../assets/originals-art.mjs';

export const editions={
  originals:{zh:['Freemy 原创玩法','打开今天的灵感日历，和朋友比一场三关挑战，或把喜欢的互动作品装进一张贺卡、一盘磁带。无需注册。'],en:['Freemy Originals','Play a daily surprise, challenge a friend or send an illustrated postcard with a hidden browser experience. Five free ways to explore Freemy.']},
  daily:{zh:['灵感日历','每天翻开一个可以亲手玩的网页作品。盖下今天的印章，补看本月错过的惊喜，或把今天的发现送给朋友。'],en:['Daily Calendar','Uncover a different interactive creation every day. Collect stamps in your browser, revisit past days and give a friend your discovery.']},
  duel:{zh:['双人挑战','眼力、记忆和节奏，三关一共 300 分。先玩一局，再发链接让朋友挑战相同的题目。无需同时在线。'],en:['Pocket Duel','Test your eye, memory and timing in three tiny games. Set a score out of 300 and send the same challenge to a friend to play on their own time.']},
  capsule:{zh:['创意盲盒','选一种心情和空闲时间，转动扭蛋机，拆出三个能玩的网页作品。分享同一颗扭蛋，或者把它们录成磁带。'],en:['Creative Capsule','Choose a mood and how much time you have. Turn the dial for three playable discoveries, share the exact capsule or make a mixtape.']},
  cards:{zh:['灵感邮局','给生日、纪念日、冬日节庆和想说谢谢的人。选一张原创插画贺卡，写下祝福，藏进一件可以亲手体验的作品。'],en:['Pocket Post','Make an illustrated birthday, anniversary, winter or thank-you card. Tuck an interactive creation inside and share a link or a printable QR postcard.']}
};
export function renderOriginal(lang,c,seo){
  const kind=seo.pageType,t=(cn,en)=>lang==='zh'?cn:en;
  const route=name=>urlFor(lang,'/'+name+'/');
  const hub=kind==='originals';
  const [title,summary]=editions[kind][lang];
  const pool=hub||kind==='duel'?[]:tapePool(c,lang);
  const list=[
    ['daily',t('每天翻开一件作品，盖一枚印章。','A new discovery and a stamp for every day.'),t('翻开今天','Open today')],
    ['duel',t('和朋友各玩三关，比比眼力、记忆和节奏。','Three rounds. One link. Can a friend beat your score?'),t('开始挑战','Start a duel')],
    ['capsule',t('按心情转一颗扭蛋，拆出三件好作品。','Pick a mood. Turn the dial. Unwrap three surprises.'),t('转一颗','Take a spin')],
    ['cards',t('把一件能玩的作品藏进手写祝福。','Hide something playable inside an illustrated card.'),t('写贺卡','Write a card')],
    ['mixtape',t('为想念的人录下三天的惊喜和一段专属旋律。','Make someone a three-day gift with its own melody.'),t('录一盘','Make a tape')]
  ];
  const header=`<div class="o-heading">
    ${hub?'<span class="o-label">FREEMY &nbsp; ✳ &nbsp; PLAY SERIES</span>':`<a class="o-label" href="${route('originals')}">← FREEMY ORIGINALS</a>`}
    <h1>${e(title)}</h1>
    <p>${hub?t('每天来玩一会儿，或送一份惊喜给朋友。','Play a little today. Send a surprise to someone you miss.'):e(summary)}</p>
  </div>`;
  const shelf=()=>`<div class="o-shelf">${list.map(([id,intro,cta],i)=>`<a class="o-item o-${id}" href="${route(id)}" data-track-event="original_action" data-track-placement="${id}">
    <div class="o-visual">${id==='mixtape'?'<img src="/assets/mixtape.webp" width="432" height="271" alt="">':illustration(id)}</div>
    <div class="o-caption"><span class="o-label">NO. 0${i+1} &nbsp; / &nbsp; ${id.toUpperCase()}</span>
    <h2>${id==='mixtape'?t('灵感磁带','Freemy Mixtape'):editions[id][lang][0]}</h2><p>${intro}</p>
    <b>${cta} &nbsp; ↗</b></div></a>`).join('')}</div>`;
  const body=`<section class="wrap originals o-${kind}" data-edition="${kind}">
    ${header}
    ${hub?shelf():`<div id="o-stage" data-pool="${e(JSON.stringify(pool))}">
      <noscript>${t('请开启 JavaScript，或直接浏览','Enable JavaScript to play, or browse ')}<a href="${route('explore')}">${t('所有作品','all creations')} ↗</a></noscript>
    </div><div role="status" id="o-notice"></div>
    <nav class="o-more" aria-label="Freemy Originals">${list.filter(([id])=>id!==kind).map(([id])=>`<a href="${route(id)}">${id==='mixtape'?t('灵感磁带','Mixtape'):editions[id][lang][0]} ↗</a>`).join('')}</nav>`}
    <p class="o-foot">${t('免费体验，无需注册。作品保留作者署名，体验直达原站。','Free, no sign-up. Each creation opens on its creator’s site.')}</p>
  </section>${hub?'':'<script type="module" src="/assets/originals.mjs"></script>'}`;
  return layout({lang,path:'/'+kind+'/',body,seo});
}
