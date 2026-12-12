import { layout } from './components.mjs';
import { escapeHtml as e, safeExternalUrl } from './catalog.mjs';
import { urlFor, creatorName } from './i18n.mjs';

import {trackIds as picks} from '../assets/tape-core.mjs';
export function tapeEligible(w){
  return picks.includes(w.id)&&w.verification?.availability==='available'&&w.verification?.level==='interaction_tested'&&
    w.access?.login==='none'&&w.access.pricing==='free'&&w.device_support?.mobile==='tested_supported';
}
export function tapePool(c,lang){
  return c.gallery.filter(tapeEligible).sort((a,b)=>picks.indexOf(a.id)-picks.indexOf(b.id)).map(w=>({
    id:w.id,title:w.locales[lang].title,action:w.locales[lang].action,author:creatorName(w,lang),
    image:'/media/'+w.media.poster.base+'-480.webp',detail:urlFor(lang,'/works/'+w.slug+'/'),url:safeExternalUrl(w.demo_url)
  })).filter(w=>w.url);
}
export function mixtape(lang,c,seo){
  const pool=tapePool(c,lang),t=(zh,en)=>lang==='zh'?zh:en;
  if(pool.length<3)throw new Error('Three verified mixtape works required');
  const body=`<section class="mix wrap" data-mix data-pool="${e(JSON.stringify(pool))}">
    <div class="mix-intro">
      <p class="mix-kicker">FREEMY ORIGINAL &nbsp; ✳ &nbsp; VOL. 01</p>
      <h1 tabindex="-1">${t('灵感磁带','Freemy Mixtape')}</h1>
      <p id="mix-sub">${t('把三件能玩的作品录进一盘磁带，送给一个想念的人。','Three tiny adventures on one tape. Make it for someone you miss.')}</p>
    </div>
    <noscript>${t('请启用 JavaScript 后制作或播放磁带。','Enable JavaScript to make or play a tape.')}</noscript>
    <div class="mix-desk" hidden>
      <div class="mix-left">
        <div class="mix-stage">
          <div class="mix-edition"><span>✳ &nbsp; freemy.ai</span><span id="edition"></span></div>
          <canvas id="cassette" width="1440" height="904" role="img" aria-label="${t('原创插画磁带','Illustrated cassette')}"></canvas>
          <div class="mix-caption"><span>STEREO</span><button id="theme-play" type="button" aria-pressed="false">♫</button><span>3 TRACKS</span></div>
        </div>
        <div class="mix-skins" role="group" aria-label="${t('选择封面','Choose a cover')}">
          ${[t('落日','Sunset'),t('月夜','Moonlight'),t('山野','Alpine')].map((s,i)=>`<button type="button" data-skin="${i}"><i></i>${s}</button>`).join('')}
        </div>
        <p id="tape-message" hidden dir="auto"></p>
      </div>
      <div class="mix-right">
        <form id="mix-form">
          <div class="mix-bar"><h2>${t('选三件作品','Pick three experiences')}</h2><button type="button" class="mix-link" id="shuffle">⇄ ${t('换一组','Shuffle')}</button></div>
          <div id="mix-list"></div>
          <label class="mix-label">${t('送给谁','Made for')} <input id="recipient" maxlength="18" placeholder="${t('昵称（可选）','Nickname (optional)')}" autocomplete="off"></label>
          <label class="mix-label">${t('留句话','A little note')} <input id="dedication" maxlength="72" placeholder="${t('忙完了，来这里发会儿呆。','A little pocket of time, just for you.')}" autocomplete="off"></label>
          <div class="mix-pace">
            <label><input type="radio" name="pace" value="daily" checked>${t('每天一件','One per day')}</label>
            <label><input type="radio" name="pace" value="now">${t('立即全部打开','All at once')}</label>
          </div>
          <button class="mix-primary" type="submit">${t('生成礼物链接','Make gift link')} &nbsp; ↗</button>
          <p class="mix-fine">${t('免费，无需注册。持有链接或二维码的人能读到留言，请勿填写隐私信息。','Free, no account. Anyone with the link or QR can read the note. Keep it non-sensitive.')}</p>
        </form>
        <section id="mix-send" hidden>
          <h2>${t('送出这盘磁带','Send your tape')}</h2>
          <p id="send-note"></p>
          <button class="mix-primary" id="copy-tape">${t('复制礼物链接','Copy gift link')} ↗</button>
          <input id="manual" readonly hidden aria-label="${t('手动复制','Link to copy')}">
          <div class="mix-pair">
            <button id="save-card">${t('保存海报和二维码','Save QR poster')} ↓</button>
            <button id="native-send" hidden>${t('系统分享','Share…')}</button>
            <button id="try-gift">${t('预览收礼效果','Preview gift')}</button>
          </div>
          <button class="mix-link" id="edit-gift">← ${t('修改磁带','Edit tape')}</button>
          <div id="cover-poll" hidden>
            ${t('如果能定制专属插画封面，你愿意付费吗？','Would you pay for a custom illustrated cover?')}
            <button data-vote="yes">${t('愿意','Yes')}</button><button data-vote="no">${t('暂时不会','Not now')}</button>
            <small>${t('仅匿名意向调查，不收费。','Anonymous feedback only. No charge.')}</small>
          </div>
        </section>
        <section id="listen" hidden>
          <div id="reveal-list"></div>
          <div id="mix-player"></div>
          <div class="mix-pair"><button id="reply"></button><button id="bookmark"></button></div>
          <p class="mix-fine" id="daily-hint"></p>
        </section>
        <p class="mix-fine" id="mix-status" role="status" aria-live="polite"></p>
      </div>
    </div>
    <dialog class="mix-picker" aria-labelledby="choose">
      <div class="mix-bar"><h2 id="choose">${t('替换作品','Change track')}</h2><button id="cancel" aria-label="${t('关闭','Close')}">×</button></div>
      <div id="pick-grid"></div>
    </dialog>
    <div class="mix-end">
      <a id="last-tape" hidden></a><a href="${urlFor(lang,'/originals/')}">${t('更多原创玩法','Freemy Originals')} ↗</a>
      <details><summary>${t('磁带怎么玩？','How does a tape work?')}</summary>
        <p>${t('点作品可以替换，也可以换一组。复制链接或保存带二维码的海报，自行发给朋友。第一次按播放键就能拆开第一件，每天模式按收礼人本地日期解锁。日期由浏览器控制，不适合存放秘密。','Tap a track to replace it. Send a link or a QR poster yourself. The first press starts the tape. Daily gifts open on local calendar days in this browser. Timing is for fun, not secrecy.')}</p>
        <p>${t('作品在创作者原站打开。下架作品会自动替换。清除浏览器数据或更换设备会重置进度。','Experiences open on the creators’ sites. Retired tracks get substitutes. Switching browsers or clearing site data resets progress.')}</p>
      </details>
      <a href="${urlFor(lang,'/explore/')}">${t('更多作品','Explore Freemy')} ↗</a>
    </div>
  </section><script type="module" src="/assets/mixtape.mjs"></script>`;
  return layout({lang,path:'/mixtape/',body,seo});
}
