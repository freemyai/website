import {cardHash,readCard} from './originals-core.mjs';
import {landscape} from './originals-art.mjs';
import {cleanText} from './tape-core.mjs';

async function loadScene(n){
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(landscape(n));
  await image.decode();return image;
}
const palettes=['#aa3041','#16543f','#59385b','#1a405a'];
function draw(card,scene,title,fallback,zh){
  const canvas=document.createElement('canvas');
  canvas.width=1440;canvas.height=1420;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff8e6';c.fillRect(0,0,1440,1420);
  c.drawImage(scene,0,0,1440,696);
  c.fillStyle=palettes[card.style];c.textAlign='center';
  c.font='bold 99px Georgia, "Microsoft YaHei", serif';
  c.fillText(title,720,838,1280);
  c.font='bold 48px Arial, sans-serif';
  c.fillText(card.to||fallback,720,938,1240);
  c.fillStyle='#262237';c.font='48px Arial, sans-serif';
  let line='',lines=[];
  for(const ch of card.note){
    if(c.measureText(line+ch).width>1220){lines.push(line);line=''}
    line+=ch;
  }
  lines.push(line);
  lines.forEach((l,i)=>c.fillText(l,720,1040+i*68,1240));
  c.font='bold 41px Arial, sans-serif';c.textAlign='right';
  if(card.from)c.fillText('— '+card.from,1320,1270,880);
  c.textAlign='left';c.font='bold 33px monospace';
  c.fillText(card.date,120,1270);
  c.fillStyle=palettes[card.style];c.fillRect(100,1315,1240,3);
  c.textAlign='center';c.fillText('FREEMY    ✳    POCKET POST    /    0'+(card.style+1),720,1384);
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',[title,card.to,card.note,card.from,card.date].filter(Boolean).join(' · '));
  return canvas;
}
async function download(front,href,zh){
  const {default:qr}=await import('./vendor/qrcode-generator-2.0.4.mjs');
  const code=qr(0,'M');code.addData(href,'Byte');code.make();
  const sheet=document.createElement('canvas');
  sheet.width=1440;sheet.height=2160;
  const c=sheet.getContext('2d');
  c.fillStyle='#fff8e6';c.fillRect(0,0,sheet.width,sheet.height);
  c.drawImage(front,0,0);c.fillStyle='#262237';
  c.font='bold 57px Arial, sans-serif';c.fillText(zh?'扫码拆开这张贺卡':'Scan to open',96,1750,610);
  c.font='37px monospace';c.fillText('freemy.ai / cards',96,1850);
  const n=code.getModuleCount(),step=Math.floor(660/(n+8)),x=1030-Math.floor(n*step/2),y=1780-Math.floor(n*step/2);
  c.fillStyle='white';c.fillRect(x-4*step,y-4*step,(n+8)*step,(n+8)*step);
  c.fillStyle='#151321';
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(code.isDark(i,j))c.fillRect(x+j*step,y+i*step,step,step);
  const blob=await new Promise(resolve=>sheet.toBlob(resolve,'image/png'));
  if(!blob)throw Error('Export failed');
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='freemy-postcard.png';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
export function mountCards(ui){
  const {stage,t,h,box,action,absolute,art,shareBar,workCard,pool,byId,setHash,storage,report,notice,zh}=ui;
  const names=t(['生日','致谢','纪念日','冬日'],['Birthday','Thanks','Anniversary','Winter']);
  const titles=t(['生日快乐','谢谢你','纪念日快乐','冬日快乐'],['Happy birthday!','Thank you','Happy anniversary','Happy holidays']);
  const prompts=t(['愿新一岁的你，总有意外的好事发生。','谢谢你，让平凡的一天有了光。','想和你把平凡的小事，一件一件记很久。','愿你窗外有雪，屋里有灯，身边有想念的人。'],
    ['Here’s to a year of tiny, wonderful surprises.','You made an ordinary day a little brighter.','Here’s to all our little moments, past and yet to come.','Wishing you warm lights and good company this winter.']);
  const incoming=readCard(location.hash);
  const pick=location.hash.startsWith('#pick-')?location.hash.slice(6):'';
  const scenes=names.map((_,i)=>loadScene(i));
  let serial=0;
  function front(card){
    const frame=box('post-front');
    const id=++serial;
    const ready=scenes[card.style].then(scene=>{
      if(id!==serial)return;
      const canvas=draw(card,scene,titles[card.style],t('送给你','For you'),zh);
      frame.append(canvas);return canvas;
    }).catch(()=>{frame.textContent=[titles[card.style],card.to,card.note,card.from,card.date].join(' ')});
    return {frame,ready};
  }
  function editor(){
    let style=0;
    const preview=box('post-preview'),panel=box('o-panel post-edit');
    const field=(label,el)=>h('label','post-field',h('b','',label),el);
    const input=(hint,n)=>{
      const el=h('input');el.placeholder=hint;el.maxLength=n;el.autocomplete='off';return el;
    };
    const to=input(t('昵称（选填）','Name (optional)'),18);
    const from=input(t('署名（选填）','Your name (optional)'),18);
    const note=h('textarea');note.maxLength=60;note.rows=3;note.placeholder=prompts[0];
    const date=h('input');date.type='date';date.min='2000-01-01';date.max='2099-12-31';
    const select=h('select');
    select.add(new Option(t('只送祝福','Just the card'),''));
    for(const w of pool)select.add(new Option(w.title,w.id));
    select.value=byId.has(pick)?pick:pool[0].id;
    const current=()=>({style,to:cleanText(to.value,18),from:cleanText(from.value,18),date:date.value,
      note:cleanText(note.value,60)||prompts[style],id:select.value});
    const choices=box('o-options');
    const update=()=>{
      note.placeholder=prompts[style];
      [...choices.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===style)));
      preview.replaceChildren(front(current()).frame);
    };
    names.forEach((name,i)=>choices.append(action(name,()=>{style=i;update()},'o-chip')));
    panel.oninput=update;
    panel.append(choices,box('post-half',field(t('送给','To'),to),field(t('来自','From'),from)),
      field(t('留言 · 60 字内，留空用示例','Note · 60 characters, blank uses sample'),note),
      field(t('卡面日期（选填）','Printed date (optional)'),date),
      field(t('藏一件作品','Tuck in a creation'),select),
      action(t('封好贺卡','Seal the card')+' ↗',()=>{
        if(!date.reportValidity())return;
        const card=current();report('make');sealed(card);
      }),h('small','o-note',t('日期只印在卡面。链接和海报包含未加密的祝福，持有者可阅读、转发。请勿填写隐私。','The date is decorative. Anyone with the link or poster can read or forward your card. Avoid sensitive details.')));
    stage.replaceChildren(box('o-two',preview,panel));update();
    function sealed(card){
      const {frame,ready}=front(card);
      const hash=cardHash(card);
      const poll=box('post-poll',h('b','',t('如果推出定制插画印刷版，你愿意购买吗？','Would you buy a printed edition with custom artwork?')));
      poll.hidden=true;
      const ask=()=>{poll.hidden=!!storage.read('post-vote')};
      const feedback=h('small','o-note',t('匿名意向调查，不收费，不收集地址。','Optional poll. No charge or address required.'));
      for(const [vote,name] of [['yes',t('愿意','Yes')],['no',t('暂时不会','Not now')]])poll.append(action(name,()=>{
        report('print-'+vote);storage.write('post-vote','1');poll.hidden=true;
        feedback.textContent=t('谢谢你的反馈。','Thank you for voting.');
      },'o-chip'));
      const sent=box('o-panel post-send',h('h2','',t('贺卡封好了','Sealed with care')),
        h('p','',card.id?t('藏在里面的作品','Tucked inside')+' · '+byId.get(card.id).title:t('一张纯祝福贺卡','A note just for them')),
        shareBar(hash,t('复制贺卡链接','Copy card link'),ask),
        action(t('下载贺卡和二维码 ↓','Save QR postcard ↓'),async e=>{
          const button=e.currentTarget;button.disabled=true;
          try{
            await download(await ready,absolute(hash),zh);report('poster');ask();
          }catch{feedback.textContent=t('下载失败，请使用复制链接。','Try copying the link instead.')}
          finally{button.disabled=false}
        }),
        action(t('← 继续修改','← Keep editing'),()=>{stage.replaceChildren(box('o-two',preview,panel));update();stage.scrollIntoView({block:'start'})},'o-text'),poll,feedback);
      stage.replaceChildren(box('o-two',box('post-preview',frame),sent));stage.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  if(!incoming){
    if(location.hash&&!byId.has(pick)&&location.hash!=='#main')notice(t('贺卡链接不完整。','This postcard link is incomplete.'));
    editor();return;
  }
  report('receive');
  const open=action(t('拆开信封','Open the envelope')+' ↗',()=>{
    report('unseal');
    const card=front(incoming).frame;
    const back=box('post-back',h('b','o-label','FREEMY    /    POCKET POST'),
      h('strong','',incoming.to||t('送给你','For you')),h('p','',incoming.note),
      h('b','',incoming.from?'— '+incoming.from:''),h('small','',incoming.date));
    back.hidden=true;
    const flip=action('',()=>{
      back.hidden=!back.hidden;card.hidden=!back.hidden;
      flip.setAttribute('aria-pressed',String(!back.hidden));
      hint.textContent=back.hidden?t('翻到背面读留言 ↻','Flip to read the note ↻'):t('翻回插画 ↻','Back to the illustration ↻');
    },'post-flip');
    const hint=h('b','',t('翻到背面读留言 ↻','Flip to read the note ↻'));
    flip.setAttribute('aria-pressed','false');flip.append(card,back,hint);
    const reply=action(t('回赠一张','Send one back')+' ↗',()=>{
      setHash('');report('reply');editor();stage.scrollIntoView({block:'start'});
    },'o-button o-light');
    const side=box('o-panel post-send',h('b','o-label',t('随信附上','ENCLOSED')));
    if(incoming.id&&byId.has(incoming.id))side.append(workCard(incoming.id));
    else side.replaceChildren(h('h2','',incoming.id?t('附赠作品已下架，贺卡为你保留。','This creation has retired. Your card is still here.'):t('一份专属祝福','Just for you')));
    side.append(reply);stage.replaceChildren(box('o-two',box('post-preview unsealed',flip),side));
    stage.scrollIntoView({block:'start',behavior:'instant'});
  });
  stage.replaceChildren(box('o-poster post-envelope',art('cards'),h('h2','',incoming.to?t('致 ','For ')+incoming.to:t('有你的信','You have mail')),open));
}
