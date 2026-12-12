import {createTracker} from './analytics.mjs';
import {copyValue} from './share.mjs';
import {illustration} from './originals-art.mjs';
import {localISO,validDay,monthPlan,readDay,drawBox,readBox} from './originals-core.mjs';
import {mountDuel} from './originals-duel.mjs';
import {mountCards} from './originals-card.mjs';

const stage=document.getElementById('o-stage');
const kind=document.body.dataset.pageType,zh=document.body.dataset.lang==='zh';
const t=(cn,en)=>zh?cn:en,pool=JSON.parse(stage.dataset.pool);
const byId=new Map(pool.map(w=>[w.id,w]));
const url=name=>(zh?'/zh/':'/')+name+'/';
const track=createTracker({enabled:document.body.dataset.analyticsEnabled==='true',origin:location.origin,
  mode:window.__freemyAnalyticsMode,send:(...args)=>window.va?.(...args)});
const report=placement=>track('original_action',{locale:document.body.dataset.lang,page_type:kind,placement});
const notice=text=>{document.getElementById('o-notice').textContent=text};
function h(tag,cls,...children){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.append(...children);
  return el;
}
const box=(cls,...kids)=>h('div',cls,...kids);
const action=(label,click,cls='o-button')=>{
  const b=h('button',cls,label);
  b.type='button';b.onclick=click;
  return b;
};
function link(name,href,cls='',metric){
  const a=h('a',cls,name);a.href=href;
  if(metric)a.addEventListener('click',()=>report(metric));
  return a;
}
function art(name){
  const el=box('o-art');
  el.innerHTML=illustration(name);
  return el;
}
function workCard(id){
  const w=byId.get(id);
  const img=h('img');img.src=w.image;img.alt='';img.width=480;img.height=300;
  const open=link(t('到原站体验 ↗','Open experience ↗'),w.url,'o-button');
  open.target='_blank';open.rel='noreferrer noopener';
  Object.assign(open.dataset,{trackWork:w.id,trackEvent:'experience_open',trackPlacement:kind});
  return h('article','o-work',img,box('o-meta',link(w.title+' ↗',w.detail,'o-title'),h('small','',w.author),h('p','',w.action),open));
}
const absolute=hash=>'https://freemy.ai'+url(kind)+hash;
function shareBar(hash,label,after=()=>{}){
  const href=absolute(hash);
  const msg=h('small','o-note');msg.setAttribute('role','status');
  const buttons=box('o-actions',action(label,async()=>{
    const result=await copyValue(href,{copyText:navigator.clipboard?.writeText?.bind(navigator.clipboard)});
    if(result.status==='copied'){
      msg.textContent=t('链接已复制，可以发给朋友了。','Link copied. Paste it into a chat.');
      report('copy');after();
    }else{
      const manual=h('input');manual.value=href;manual.readOnly=true;
      msg.replaceChildren(t('请手动复制完整链接','Copy the full link manually'),manual);manual.select();
    }
  },'o-button o-light'));
  if(navigator.share)buttons.append(action(t('系统分享','Share…'),async()=>{
    try{await navigator.share({title:document.title,url:href});report('share');after()}
    catch(e){if(e.name!=='AbortError')msg.textContent=t('请使用复制链接','Try copying the link.')}
  },'o-button o-light'));
  return box('o-share',buttons,msg);
}
function setHash(hash){
  history.replaceState(history.state,'',location.pathname+location.search+hash);
}
const storage={
  read(key){try{return localStorage.getItem('freemy-originals-'+key)}catch{return null}},
  write(key,val){try{localStorage.setItem('freemy-originals-'+key,val);return true}catch{return false}}
};
function goIntoView(el){
  const top=el.getBoundingClientRect().top;
  if(top<0||top>innerHeight*.6)el.scrollIntoView({block:'start',behavior:'instant'});
}
const ui={stage,t,h,box,link,action,art,absolute,shareBar,report,storage,setHash,notice,workCard,pool,byId,zh,goIntoView};
function mountDaily(){
  const today=localISO();
  const received=readDay(location.hash);
  let selected=received?.day||today;
  if(selected>today){
    notice(t('这份惊喜还没到当地开放日期，先看看今天。','This date hasn’t arrived here yet. Here’s today instead.'));
    selected=today;
  }else if(received)report('receive');
  let stamps=[];
  try{
    const data=JSON.parse(storage.read('stamps'));
    if(Array.isArray(data))stamps=data.filter(x=>typeof x==='string'&&validDay(x));
  }catch{}
  const left=box('o-panel o-dates'),right=box('o-panel o-reveal');
  stage.replaceChildren(box('o-two',left,right));
  function render(open){
    const month=selected.slice(0,7),day=Number(selected.slice(-2));
    const plan=monthPlan(selected,pool);
    const first=new Date(month+'-01T00:00:00Z');
    const grid=box('o-month');
    for(const d of t(['一','二','三','四','五','六','日'],['M','T','W','T','F','S','S']))grid.append(h('small','',d));
    for(let i=0;i<(first.getUTCDay()+6)%7;i++)grid.append(h('span'));
    plan.forEach((_,i)=>{
      const date=month+'-'+String(i+1).padStart(2,'0');
      const hit=stamps.includes(date);
      const b=action(String(i+1),()=>{selected=date;setHash('');reveal()},hit?'stamped':'');
      b.disabled=date>today;
      b.setAttribute('aria-label',date+(hit?t(' 已翻开',' opened'):''));
      b.setAttribute('aria-pressed',String(day===i+1));
      if(date===today)b.setAttribute('aria-current','date');
      grid.append(b);
    });
    const monthName=first.toLocaleString(t('zh-CN','en-US'),{month:'long',year:'numeric',timeZone:'UTC'});
    const count=stamps.filter(d=>d.startsWith(month)).length;
    left.replaceChildren(box('o-row',h('h2','',monthName),action(t('今天','Today'),()=>{selected=today;setHash('');render(stamps.includes(today));goIntoView(right)},'o-text')),grid,
      box('o-row',h('b','',t('本月印章','Stamps')+' '+count+' / '+plan.length),h('small','',t('本机保存 · 本地午夜更新','Local stamps · New at midnight'))));
    const shared=received?.day===selected?received.id:null;
    const id=byId.has(shared)?shared:plan[day-1];
    const caption=selected===today?t('今天的惊喜','Today’s surprise'):selected;
    if(open){
      const share=shareBar('#d1.'+selected+'.'+id,t('分享这一天','Share this day'));
      const gift=link(t('装进贺卡','Add to a card'),url('cards')+'#pick-'+id,'o-text','gift');
      right.replaceChildren(h('b','o-label',caption+'  ✳'),workCard(id),box('o-row',share,gift));
      if(shared&&shared!==id)notice(t('原作品已下架，换上了另一件作品。','The original retired. Enjoy another pick.'));
    }else{
      const holiday=({'12-25':t('冬日特辑','Winter special'),'01-01':t('新年第一笔','First brushstroke'),'12-31':t('跨年灯火','Lights at midnight')})[selected.slice(5)]||caption;
      right.replaceChildren(art('daily'),h('h2','',holiday),action(t('翻开并盖章','Open & stamp')+' ↗',reveal));
    }
  }
  function reveal(){
    const seen=stamps.includes(selected);
    if(!seen){
      if(selected===today&&stamps.some(d=>d<today)&&storage.read('last-daily')&&storage.read('last-daily')<today)report('return');
      stamps=[...stamps,selected].sort().slice(-366);
      if(!storage.write('stamps',JSON.stringify(stamps)))notice(t('浏览器未能保存印章。','Could not save stamps in this browser.'));
    }
    storage.write('last-daily',today);
    report(seen?'revisit':selected===today?'reveal':'past');render(true);goIntoView(right);
  }
  render(!received&&stamps.includes(selected));
  return ()=>localISO()!==today;
}
function mountCapsule(){
  const received=readBox(location.hash,pool);
  let mood=received?.mood||'unwind',minutes=received?.minutes||5,ids=received?.ids||[];
  const machine=art('capsule'),results=box('o-results'),controls=box('o-panel');
  function options(title,list,value,pick){
    const row=box('o-options');
    for(const [k,label] of list){
      const b=action(label,()=>{pick(k);form()},'o-chip');
      b.setAttribute('aria-pressed',String(value===k));row.append(b);
    }
    return box('o-field',h('b','',title),row);
  }
  function form(){
    controls.replaceChildren(options(t('想做什么？','In the mood to…'),[
      ['unwind',t('放空','Unwind')],['play',t('动手','Play')],['learn',t('探索','Learn')]
    ],mood,v=>mood=v),options(t('有几分钟？','Minutes to spare?'),[1,5,15].map(n=>[n,n+t(' 分钟',' min')]),minutes,v=>minutes=v),
    action((ids.length?t('再转一颗','Spin again'):t('转动扭蛋机','Take a spin'))+' ↻',()=>{
      const next=drawBox(pool,mood,minutes,ids);
      if(next.length!==3){notice(t('这组作品暂时不足三件，请换一种心情。','Too few picks. Choose another mood.'));return}
      report(ids.length?'redraw':'draw');ids=next;setHash('');notice('');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)machine.animate([{transform:'rotate(-6deg)'},{transform:'rotate(7deg)'},{transform:'rotate(-4deg)'},{transform:'none'}],{duration:420});
      form();reveal();goIntoView(results);
    }),h('small','o-note',t('时间指每件建议试玩时长，随时可以停下。','Suggested time per pick. Stay as long as you want.')));
  }
  function reveal(){
    const hash='#b1.'+mood+'.'+minutes+'.'+ids.join('.');
    const mix=link(t('把这三件录成磁带','Make a tape with these')+' ↗',url('mixtape')+'#mix-'+ids.join('.'),'o-button','mix');
    const trio=box('o-three',...ids.map(workCard));
    results.replaceChildren(box('o-row',h('h2','',t('你的三件惊喜','Your capsule')),shareBar(hash,t('分享这颗扭蛋','Share capsule'))),trio,mix);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const toy=box('o-toy');toy.setAttribute('aria-hidden','true');
      trio.append(toy);
      setTimeout(()=>toy.remove(),850);
    }
  }
  form();stage.replaceChildren(box('o-two',box('o-poster',machine),controls),results);
  if(received){
    report('receive');reveal();
    if(received.changed)notice(t('已替换下架作品。','A retired pick was replaced.'));
  }
}
function route(){
  notice('');
  if(location.hash&&!['#main',''].includes(location.hash)){
    const valid=kind==='daily'?readDay(location.hash):kind==='capsule'?readBox(location.hash,pool):true;
    if(!valid)notice(t('链接不完整，请重新选择。','Incomplete link. Choose again below.'));
  }
  if(kind==='daily')return mountDaily();
  if(kind==='capsule')mountCapsule();
  if(kind==='duel')mountDuel(ui);
  if(kind==='cards')mountCards(ui);
}
let changed=route();
if(kind==='daily'){
  const refresh=()=>{if(changed?.())changed=route()};
  setInterval(refresh,30000);
  window.addEventListener('focus',refresh);
}
window.addEventListener('hashchange',()=>{if(location.hash!=='#main')changed=route()});
