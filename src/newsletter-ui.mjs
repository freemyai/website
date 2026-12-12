import { feedPath } from './feed.mjs';
import { escapeHtml as e } from './catalog.mjs';
import { urlFor } from './i18n.mjs';
export function signupSection(lang){
  const zh=lang==='zh';
  return '<section class="wrap newsletter-section" id="newsletter" hidden aria-labelledby="newsletter-heading"><div><p class="eyebrow">FREEMY / UPDATES</p><h2 id="newsletter-heading">'+(zh?'好作品，不错过':'Discover more, every three days')+'</h2><p>'+(zh?'每三天收一封精选作品更新，有新作品才发。可随时退订。':'A short email every three days when there are new creations. Unsubscribe anytime.')+'</p></div><form id="newsletter-form" method="post" action="/api/newsletter?op=subscribe&amp;lang='+lang+'"><label class="sr-only" for="newsletter-email">'+(zh?'邮箱地址':'Email address')+'</label><div class="newsletter-fields"><input id="newsletter-email" type="email" name="email" maxlength="254" required autocomplete="email" placeholder="'+(zh?'你的邮箱':'Your email address')+'"><input class="newsletter-trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" aria-label="Leave blank"><button class="button button-dark" type="submit">'+(zh?'订阅更新':'Subscribe')+'</button></div><p class="newsletter-fineprint">'+(zh?'提交后请查收确认邮件，可随时退订。':'Confirm by email. Unsubscribe anytime.')+' <a href="'+e(urlFor(lang,'/privacy/'))+'">'+(zh?'隐私说明':'Privacy')+'</a></p><p class="newsletter-status" id="newsletter-status" role="status" aria-live="polite"></p></form></section><script type="module" src="/assets/newsletter.mjs"></script>';
}

export function followSection(lang){
  const zh=lang==='zh';
  return `<div class="wrap follow-row">
    <details class="follow-updates" data-follow>
      <summary>${zh?'订阅新作品':'Get new creations'} <span>${zh?'每三天一封，有更新才发':'Every three days, only when there’s something new'}</span></summary>
      <p class="follow-feedback" data-follow-feedback role="status">${zh?'正在检查订阅服务，需启用 JavaScript。':'Checking email availability. JavaScript is required.'}</p>
      ${signupSection(lang)}
    </details>
    <a class="follow-feed" href="${feedPath(lang)}" data-track-event="feed_open" data-track-placement="updates">RSS ↗</a>
  </div>`;
}
