import {cleanText,readTape,tapeFragment,dayNumber,openTracks,resolveTracks,shuffleThree} from './tape-core.mjs';
import {installTune} from './tape-tune.mjs';
import {paint} from './tape-art.mjs';
import {createTracker} from './analytics.mjs';
import {copyValue} from './share.mjs';

const $=id=>document.getElementById(id),root=document.querySelector('[data-mix]');
const lang=document.body.dataset.lang,t=(zh,en)=>lang==='zh'?zh:en;
const pool=JSON.parse(root.dataset.pool),byId=new Map(pool.map(work=>[work.id,work]));
const track=createTracker({enabled:document.body.dataset.analyticsEnabled==='true',origin:location.origin,mode:window.__freemyAnalyticsMode,send:(...args)=>window.va?.(...args)});
function report(placement){track('tape_action',{page_type:'mixtape',locale:lang,placement})}
const form=$('mix-form'),canvas=$('cassette'),title=root.querySelector('h1'),sub=$('mix-sub'),picker=root.querySelector('dialog');
const heading=title.textContent,intro=sub.textContent;
const linkBase='https://freemy.ai'+location.pathname;
const fallback=t('送给你','Just for you');
const covers=[t('落日','Sunset'),t('月夜','Moonlight'),t('山野','Alpine')];
let ids=pool.slice(0,3).map(w=>w.id),skin=0,preview=false,gift=null,fragment='',start=null,selected=-1,changing=0;
const status=s=>{$('mix-status').textContent=s};
function element(tag,text,cls){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
}
const storage={
  get(key){try{return localStorage.getItem(key)}catch{return null}},
  put(key,val){try{if(val===null)localStorage.removeItem(key);else localStorage.setItem(key,val);return true}catch{return false}}
};
const stopTune=installTune($('theme-play'),()=>form.hidden?[gift.ids,gift.skin]:[ids,skin],t,report);
const savedKey='freemy-last-tape';
const refreshSaved=()=>{
  const part=storage.get(savedKey),a=$('last-tape');
  a.hidden=!readTape(part)||part===location.hash;
  if(!a.hidden){a.href=part;a.textContent=t('播放上次保存的磁带','Play saved tape')+' ↗'}
  $('bookmark').textContent=part===fragment?t('移除本机收藏','Forget saved tape'):t('收藏到本机','Save in browser');
};
function view(mode,focus=true){
  stopTune();
  form.hidden=mode!=='edit';
  $('mix-send').hidden=mode!=='send';
  $('listen').hidden=mode!=='listen';
  root.querySelector('.mix-skins').hidden=mode!=='edit';
  $('tape-message').hidden=mode==='edit'||!gift?.note;
  $('tape-message').textContent=gift?.note||'';
  root.querySelector('.mix-desk').hidden=false;
  status('');refreshSaved();
  if(focus){title.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'})}
}
let frame;
function cover(index,name,spin=false){
  cancelAnimationFrame(frame);
  root.dataset.skin=index;
  $('edition').textContent='0'+(index+1)+' / '+covers[index];
  canvas.setAttribute('aria-label',covers[index]+' · '+name);
  paint(canvas,index,name);
  if(spin&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const now=performance.now();
    const animate=time=>{
      const p=Math.max(0,Math.min(1,(time-now)/780));
      paint(canvas,index,name,(1-(1-p)**3)*2*Math.PI);
      if(p<1)frame=requestAnimationFrame(animate);
    };
    frame=requestAnimationFrame(animate);
  }
}
function drawDraft(){
  stopTune();
  root.querySelectorAll('[data-skin]').forEach(button=>button.setAttribute('aria-pressed',String(+button.dataset.skin===skin)));
  cover(skin,cleanText($('recipient').value,18)||fallback);
}
function thumb(work){
  const img=element('img');img.src=work.image;img.alt='';img.loading='lazy';return img;
}
function renderDraft(){
  title.textContent=heading;sub.textContent=intro;
  $('mix-list').replaceChildren(...ids.map((id,i)=>{
    const w=byId.get(id),button=element('button',null,'mix-slot');
    button.type='button';button.setAttribute('aria-label',t('替换','Replace')+' '+w.title);
    const copy=element('span');copy.append(element('b',w.title),element('small',w.author));
    button.append(element('i','0'+(i+1)),thumb(w),copy,element('strong',t('替换','Swap')));
    button.onclick=()=>{
      changing=i;
      $('pick-grid').replaceChildren(...pool.filter(item=>!ids.includes(item.id)).map(item=>{
        const option=element('button');option.append(thumb(item),element('span',item.title));
        option.onclick=()=>{ids[i]=item.id;picker.close();renderDraft();$('mix-list').children[changing].focus()};
        return option;
      }));
      picker.showModal();picker.scrollTop=0;
    };
    return button;
  }));
  drawDraft();
}
$('cancel').onclick=()=>picker.close();
$('shuffle').onclick=()=>{ids=shuffleThree(pool,ids);renderDraft();report('shuffle')};
$('recipient').oninput=drawDraft;
root.querySelectorAll('[data-skin]').forEach(button=>button.onclick=()=>{skin=+button.dataset.skin;drawDraft()});
function showSend(){
  title.textContent=t('录好啦！','Ready to gift.');
  sub.textContent=t('把这三份惊喜，交给你想念的人。','Send a little time together, even from far away.');
  $('send-note').textContent=gift.daily?t('朋友第一次按下播放键时开始，之后每天解锁一件。','Day one starts when your friend presses play. The next two unlock on the following days.'):t('朋友收到后，可以马上打开三件作品。','Your friend can play all three right away.');
  $('native-send').hidden=!navigator.share;
  $('manual').hidden=true;
  view('send');cover(gift.skin,gift.to||fallback,true);
}
form.onsubmit=event=>{
  event.preventDefault();
  const key=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>n.toString(16).padStart(2,'0')).join('');
  gift={key,skin,daily:form.elements.pace.value==='daily',ids:[...ids],to:cleanText($('recipient').value,18),note:cleanText($('dedication').value,72)};
  fragment=tapeFragment(gift);report(gift.daily?'make-daily':'make-now');
  showSend();
};
$('edit-gift').onclick=()=>{view('edit');renderDraft()};
$('try-gift').onclick=()=>{receive(true)};
$('copy-tape').onclick=async()=>{
  const url=linkBase+fragment;
  const result=await copyValue(url,{copyText:navigator.clipboard?.writeText?.bind(navigator.clipboard)});
  if(result.status==='copied'){
    status(t('已复制。现在可以粘贴到聊天里。','Copied. Paste it into a chat to send it.'));report('copy');showVote();
  }else{
    const el=$('manual');el.hidden=false;el.value=url;el.focus();el.select();
    status(t('请手动复制完整链接。','Select and copy the full link.'));
  }
};
$('native-send').onclick=async()=>{
  try{await navigator.share({title:heading,text:t('给你做了一盘灵感磁带。','I made you a Freemy Mixtape.'),url:linkBase+fragment});report('share');showVote()}
  catch(err){if(err.name!=='AbortError')status(t('请改用复制链接。','Try copying the link instead.'))}
};
function showVote(){
  if(!storage.get('freemy-cover-voted'))$('cover-poll').hidden=false;
}
root.querySelectorAll('[data-vote]').forEach(button=>button.onclick=()=>{
  report('cover-'+button.dataset.vote);storage.put('freemy-cover-voted','1');
  $('cover-poll').hidden=true;status(t('谢谢反馈，未产生费用。','Thanks for the feedback. No charge.'));
});
$('save-card').onclick=async()=>{
  const button=$('save-card');button.disabled=true;
  const url=linkBase+fragment,index=gift.skin,name=gift.to||fallback;
  try{
    const {poster}=await import('./tape-poster.mjs');
    const href=await poster(url,index,name,lang);
    const a=element('a');a.href=href;a.download='freemy-mixtape.png';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(href),60000);
    status(t('海报已生成。二维码包含完整礼物链接。','Poster created. The QR includes the complete gift link.'));report('poster');showVote();
  }catch{status(t('无法生成海报，请复制链接。','Could not make the poster. Try copying the link.'))}
  finally{button.disabled=false}
};
const startKey=()=> 'freemy-tape-day-'+gift.key;
function readStart(){
  const n=Number(storage.get(startKey()));
  return Number.isSafeInteger(n)&&n>0?n:null;
}
function play(i){
  if(start===null){
    start=dayNumber();
    if(!preview&&gift.daily&&!storage.put(startKey(),String(start))){
      status(t('此浏览器无法保存进度，已立即开放全部作品。','Storage unavailable. All three are open now.'));gift.daily=false;
    }
  }
  if(!preview)report('track-'+(i+1));
  selected=i;cover(gift.skin,gift.to||fallback,true);renderPlayer();
  const el=$('mix-player');
  if(el.getBoundingClientRect().bottom>innerHeight)el.scrollIntoView({block:'nearest'});
}
function renderPlayer(){
  const count=preview?3:openTracks(gift.daily,start??dayNumber());
  const board=$('reveal-list');
  board.replaceChildren(...gift.ids.map((id,i)=>{
    const button=element('button',null,'mix-reveal');
    button.disabled=i>=count;button.setAttribute('aria-pressed',String(i===selected));
    button.append(element('small',(gift.daily?t('第 ','DAY '):t('作品 ','TRACK '))+(i+1)+(gift.daily?t(' 天',''):'')),
      element('span',button.disabled?t('待解锁','Locked'):i===selected?t('播放中','Playing'):'▶ '+t('拆开','Reveal')));
    button.onclick=()=>play(i);return button;
  }));
  const box=$('mix-player');
  if(selected<0){
    const today=!preview&&gift.daily&&count>1?count-1:0;
    const btn=element('button','▶  '+(today?t('打开第 '+count+' 天','Open day '+count):t('播放第一件','Press play')),'mix-primary');
    btn.onclick=()=>play(today);box.replaceChildren(btn);
  }else{
    const w=byId.get(gift.ids[selected]);
    const info=element('div',null,'mix-info'),details=element('a',w.title+' ↗');
    details.href=w.detail;details.target='_blank';details.rel='noopener noreferrer';
    const credit=element('div');credit.append(details,element('small',w.author));
    info.append(thumb(w),credit);
    const action=element('a',t('到原站体验','Open experience')+' ↗','mix-primary');
    action.href=w.url;action.target='_blank';action.rel='noopener noreferrer';
    action.addEventListener('click',stopTune);
    if(!preview)Object.assign(action.dataset,{trackEvent:'experience_open',trackWork:w.id,trackPlacement:'mixtape'});
    box.replaceChildren(info,element('p',w.action),action);
  }
  $('daily-hint').textContent=preview?t('寄出前预览，全部可看。不会开始朋友的计时。','Preview only. All tracks are open here. Your friend’s timer is separate.'):
    gift.daily&&count<3?t('首次播放后，每到本地午夜解锁下一件。请用同一浏览器再来。','After the first play, new tracks unlock at local midnight. Return in this browser.'):
    t('喜欢这份礼物？挑三件新作品，回送给朋友。','Liked the surprise? Pick three new tracks to send back.');
}
function receive(test){
  preview=test;selected=-1;
  start=!preview&&gift.daily?readStart():null;
  view('listen');
  const missing=gift.ids.some(id=>!byId.has(id));gift.ids=resolveTracks(gift.ids,pool);
  if(missing)status(t('部分作品已下架，已为你换上其他作品。','A retired track has been replaced with another creation.'));
  title.textContent=gift.to?t('送给 ','For ')+gift.to:t('一盘送你的磁带','A tape for you');
  sub.textContent=t('三件可以亲手体验的作品，等你来拆。','Three handpicked browser experiences are waiting for you.');
  $('reply').textContent=preview?t('返回送礼页','Back to sharing'):t('回送一盘','Make one back')+' ↗';
  $('bookmark').hidden=preview;
  cover(gift.skin,gift.to||fallback);renderPlayer();
  if(!preview)report(start!==null&&start<dayNumber()?'return':'receive');
}
$('bookmark').onclick=()=>{
  const remove=storage.get(savedKey)===fragment;
  if(storage.put(savedKey,remove?null:fragment)){
    refreshSaved();status(remove?t('已移除本机收藏。','Removed from this browser.'):t('链接和留言已在这台设备保存，取代上次收藏。可随时从磁带页移除。','Saved with the note in this browser, replacing any earlier saved tape. Remove it here anytime.'));
    if(!remove)report('save');
  }else status(t('无法保存，请收藏这个网址。','Bookmark this URL instead.'));
};
$('reply').onclick=()=>{
  if(preview){preview=false;showSend();return}
  report('reply');
  ids=shuffleThree(pool,gift.ids);skin=(gift.skin+1)%3;
  history.pushState(null,'',location.pathname);
  gift=null;fragment='';form.reset();view('edit');renderDraft();
};
function route(){
  if(picker.open)picker.close();
  preview=false;fragment=location.hash;gift=readTape(fragment);
  if(gift){receive(false);return}
  const seed=fragment.startsWith('#pick-')?fragment.slice(6):'';
  const mix=fragment.startsWith('#mix-')?fragment.slice(5).split('.'):[];
  const hasMix=mix.length===3&&new Set(mix).size===3&&mix.every(id=>byId.has(id));
  if(hasMix)ids=mix;
  if(byId.has(seed))ids=[seed,...pool.filter(w=>w.id!==seed).slice(0,2).map(w=>w.id)];
  view('edit',false);renderDraft();
  if(fragment&&!hasMix&&!byId.has(seed))status(t('链接已损坏，请向朋友索取完整链接。也可以重新做一盘。','That gift link looks incomplete. Ask for the full link or make a new tape here.'));
}
function refreshDay(){
  if(!gift||preview||$('listen').hidden||!gift.daily)return;
  start=readStart();const count=openTracks(true,start??dayNumber());
  if(count!==$('reveal-list').querySelectorAll('button:not(:disabled)').length){
    if(selected>=count)selected=-1;
    renderPlayer();
  }
}
window.addEventListener('hashchange',route);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay()});
window.addEventListener('focus',refreshDay);
setInterval(refreshDay,30000);
route();
