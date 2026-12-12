import {challenge,readMatch,timingScore} from './originals-core.mjs';

export function mountDuel(ui){
  const {stage,t,h,box,art,action,shareBar,report,setHash,notice}=ui;
  const from=readMatch(location.hash);
  if(location.hash&&!from&&location.hash!=='#main')notice(t('对战链接不完整，已开始新题。','Incomplete invite. Start fresh here.'));
  const screen=box('o-panel d-screen'),side=box('o-poster',art('duel'));
  stage.replaceChildren(box('o-two d-pair',side,screen));
  let opponent=from?.first??null,seed=from?.seed,game,points;
  const fresh=()=>crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0');
  const tagline=()=>h('small','o-note',t('好友间的趣味赛。分数写在链接里，未经服务器认证。','A friendly game. Scores in links are on the honor system.'));
  const heading=s=>h('h2','',s);
  function ready(){
    side.replaceChildren(art('duel'));
    screen.replaceChildren(h('b','o-label',opponent===null?'01 + 02 + 03':'P1  /  '+opponent+' PTS'),
      heading(opponent===null?t('你来出题','Set the score'):t('朋友得了 ','Your friend scored ')+opponent+t(' 分',' / 300')),
      h('p','',opponent===null?t('先玩三关，发出挑战链接。朋友会拿到同一套题。','Play three rounds. Your friend gets the same puzzles through your link.'):t('玩完三关，就能把两个人的成绩发回去。','Play all three rounds, then send both scores back.')),
      action(opponent===null?t('开始第一关','Start round one'):t('接受挑战','Accept challenge'),()=>{
        seed??=fresh();game=challenge(seed);points=[];report('begin');odd();
      }),tagline());
  }
  function round(label,help,...nodes){
    side.replaceChildren(h('b','o-label','ROUND 0'+(points.length+1)+' / 03'),heading(label),
      h('p','',help),h('strong','d-score',points.reduce((a,b)=>a+b,0)+' / 300'));
    screen.replaceChildren(...nodes);
    if(stage.getBoundingClientRect().top<0||screen.getBoundingClientRect().bottom>innerHeight)stage.scrollIntoView({block:'start',behavior:'instant'});
  }
  function complete(score,next){
    points.push(score);
    screen.replaceChildren(h('b','o-label','ROUND 0'+points.length+' / 03'),
      h('strong','d-result',score+' / 100'),action(next?t('下一关 →','Next round →'):t('看成绩','See score'),next||finish));
  }
  function odd(){
    const grid=box('d-grid'),directions=['↑','→','↓','←'];
    let score=100;
    const mark=h('b','o-label','100 PTS');
    for(let i=0;i<16;i++){
      const angle=(game.turn+(i===game.odd?1:0))%4;
      const b=action(directions[angle],()=>{
        if(i===game.odd)return complete(score,memory);
        b.disabled=true;score=Math.max(0,score-25);mark.textContent=score+' PTS';
        if(!score)complete(0,memory);
      },'d-tile');
      grid.append(b);
    }
    round(t('找不同','Spot the turn'),t('找出方向不同的箭头。每按错一次扣 25 分。','Find the arrow pointing a different way. Each miss costs 25 points.'),mark,grid);
  }
  function memory(){
    const shapes=['●','▲','✳','◆'];
    const tile=i=>h('b','d-key k'+i,shapes[i]);
    const strip=box('d-pattern',...game.pattern.map(tile));
    round(t('记住顺序','Echo the pattern'),t('从左到右记住五个符号。藏起后按原顺序点，每个位置 20 分。','Memorize five symbols from left to right. Hide them, then repeat for 20 points per position.'),strip,
      action(t('记好了，藏起来','Hide & repeat'),()=>{
        const answer=[],entries=Array.from({length:5},()=>h('b','d-key','·'));
        const row=box('d-pattern',...entries);
        const pad=box('d-pad',...shapes.map((s,i)=>action(s,()=>{
          entries[answer.length].replaceWith(tile(i));answer.push(i);
          if(answer.length===5)complete(answer.filter((v,j)=>game.pattern[j]===v).length*20,timing);
        },'d-key k'+i)));
        screen.replaceChildren(row,pad);
      }));
  }
  function timing(){
    const lane=box('d-lane'),target=box('d-target'),marker=box('d-marker');
    target.style.left=game.target+'%';lane.append(target,marker);
    round(t('刚好停下','Stick the landing'),t('让黑线停在金色圆心，越近分越高。可以点按钮或按空格。','Stop the line at the gold center. Tap the button or press Space. Closer scores higher.'),lane,
      action(t('开始移动','Start moving'),event=>{
        const b=event.currentTarget;
        b.textContent=t('停！','Stop!');b.focus({preventScroll:true});
        let frame,position=0,elapsed=0,last=performance.now();
        const tick=time=>{
          if(!lane.isConnected)return;
          elapsed+=Math.min(50,Math.max(0,time-last));last=time;
          position=100-Math.abs((elapsed%game.period)*200/game.period-100);
          marker.style.left=position+'%';
          frame=requestAnimationFrame(tick);
        };
        tick(last);
        b.onclick=()=>{
          cancelAnimationFrame(frame);
          const score=timingScore(position,game.target);
          complete(score,null);screen.prepend(lane);
        };
      }));
  }
  function finish(){
    const total=points.reduce((a,b)=>a+b,0);
    report('complete');
    if(opponent===null)result(total,null,true);
    else result(opponent,total,true);
  }
  function result(a,b,local=false){
    const both=b!==null;
    const hash='#v1.'+seed+'.'+a+(both?'.'+b:'');
    const label=both?t('分享双方成绩','Share both scores'):t('复制挑战链接','Copy invite');
    const verdict=a===b?t('平局！','A tie!'):(a>b?'P1':'P2')+t(' 获胜',' wins');
    if(both)report('compare');
    side.replaceChildren(art('duel'));
    screen.replaceChildren(h('b','o-label',both?'P1     /     P2':'P1   /   300'),
      heading(both?verdict:t('你的总分','Your score')),h('strong','d-result',both?a+' : '+b:String(a)),
      local?h('small','',points.join(' + ')+' = '+points.reduce((a,b)=>a+b,0)):tagline(),
      h('p','',both?t('左边是发起人，右边是应战人。','Original player on the left, challenger on the right.'):t('把这套题发给朋友，看谁分更高。','Send the same rounds to a friend.')),
      shareBar(hash,label),action(t('换题再来','New match'),()=>{
        opponent=null;seed=null;setHash('');report('rematch');ready();
      },'o-text'));
  }
  if(from)report('receive');
  if(from&&from.second!==null)result(from.first,from.second);
  else ready();
}
