import {trackIds,resolveTracks} from './tape-core.mjs';

export function localISO(d=new Date()){
  const two=n=>String(n).padStart(2,'0');
  return [d.getFullYear(),two(d.getMonth()+1),two(d.getDate())].join('-');
}
export function validDay(value){
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(value))return false;
  const day=new Date(value+'T00:00:00Z');
  return Number.isFinite(+day)&&day.toISOString().startsWith(value);
}
export function randomFor(seed){
  let state=Number(seed)>>>0;
  return ()=>{
    state=(state+0x6D2B79F5)>>>0;
    let x=Math.imul(state^state>>>15,1|state);
    x^=x+Math.imul(x^x>>>7,61|x);
    return ((x^x>>>14)>>>0)/4294967296;
  };
}
function shuffled(list,rand){
  const result=[...list];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
// Shuffle the entire registry before substituting retired entries. Adding work
// to a later edition must not change the current month's already opened days.
export function monthPlan(iso,pool){
  if(!validDay(iso)||pool.length<3)throw Error('Invalid calendar');
  const [year,month]=iso.split('-').map(Number);
  const size=new Date(Date.UTC(year,month,0)).getUTCDate();
  const rand=randomFor(year*100+month);
  const order=shuffled(trackIds.slice(0,36),rand);
  const move=(i,id)=>{
    const j=order.indexOf(id);
    if(j!==-1)[order[j],order[i]]=[order[i],order[j]];
  };
  if(month===12){move(24,'interactive-christmas-cards');move(30,'lanterntown')}
  if(month===1)move(0,'moyun');
  if(month===4)move(21,'reefglass');
  const slots=order.slice(0,size);
  const known=new Set(pool.map(w=>w.id));
  const spare=shuffled([...known].filter(id=>!slots.includes(id)),rand);
  return slots.map((id,i)=>known.has(id)?id:spare.pop()||pool[i%pool.length].id);
}
// Time is a suggested session length, never a completion requirement.
export const moods={
  unwind:[
    'ketsuro tea-nook karesansui reefglass moyun klangfiguren',
    'lanterntown the-folded-atlas salsa-history physical-modeling-piano-f1 the-claude-glass weave-patterner',
    'align-wuhan-scroll merrow-pocket-plan'
  ],
  play:[
    'draw-one-line mochi-breakout stepping-stones lantern-sums codevember-labyrinth maher-magic-puzzle',
    'huarong-road bloqtrix kanly merrow-pocket-plan norsk-flashcards',
    'salsa-360 physical-modeling-piano-f1'
  ],
  learn:[
    'moon-phases-explorer math-animals ocula kartiokello pluck-lab piano-chords-guide',
    'harmony-worlds physics-of-driving the-claude-glass four-elements weave-patterner',
    'salsa-history align-wuhan-scroll'
  ]
};
export function drawBox(pool,mood,minutes,previous=[],rand=Math.random){
  if(!Object.hasOwn(moods,mood)||![1,5,15].includes(minutes))throw Error('Invalid recipe');
  const groups=moods[mood].slice(0,[1,5,15].indexOf(minutes)+1).reverse();
  const live=new Set(pool.map(w=>w.id));
  const choices=groups.flatMap(g=>shuffled(g.split(' ').filter(id=>live.has(id)),rand));
  const fresh=choices.filter(id=>!previous.includes(id));
  const sorted=[...new Set([...fresh,...choices])];
  return sorted.slice(0,3);
}
export function readDay(hash){
  const parts=/^#d1\.(\d{4}-\d{2}-\d{2})\.([a-z0-9-]{1,60})$/.exec(hash);
  if(!parts||!validDay(parts[1])||!trackIds.includes(parts[2]))return null;
  return {day:parts[1],id:parts[2]};
}
export function readBox(hash,pool){
  const parts=/^#b1\.([a-z]+)\.(1|5|15)\.([a-z0-9.-]{1,200})$/.exec(hash);
  if(!parts||!Object.hasOwn(moods,parts[1]))return null;
  const ids=parts[3].split('.');
  if(ids.length!==3||new Set(ids).size!==3||!ids.every(id=>trackIds.includes(id)))return null;
  const current=resolveTracks(ids,pool);
  return {ids:current,mood:parts[1],minutes:Number(parts[2]),changed:current.some((id,i)=>ids[i]!==id)};
}
export function challenge(seed){
  const rand=randomFor(parseInt(seed,16)),pick=n=>Math.floor(rand()*n);
  const pattern=Array.from({length:5},()=>pick(4));
  return {odd:pick(16),turn:pick(4),pattern,target:30+pick(41),period:1900+pick(500)};
}
export function readMatch(hash){
  const parts=/^#v1\.([0-9a-f]{8})\.(\d{1,3})(?:\.(\d{1,3}))?$/.exec(hash);
  if(!parts||Number(parts[2])>300||Number(parts[3])>300)return null;
  return {seed:parts[1],first:Number(parts[2]),second:parts[3]===undefined?null:Number(parts[3])};
}
export function timingScore(position,target){
  return Math.max(0,100-Math.round(Math.abs(position-target)*3));
}
const validField=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s);
export function readCard(hash){
  try{
    if(!/^#c1\.[a-zA-Z0-9_-]{1,700}$/.test(hash))return null;
    const bytes=Uint8Array.from(atob(hash.slice(4).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0));
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!Array.isArray(data)||data.length!==6)return null;
    const [style,to,note,from,date,index]=data;
    if(![0,1,2,3].includes(style)||!validField(to,18)||!validField(note,60)||!validField(from,18)||
      !(date===''||validDay(date))||!Number.isInteger(index)||index< -1||index>=trackIds.length)return null;
    return {style,to,note,from,date,id:trackIds[index]||''};
  }catch{return null}
}
export function cardHash({style,to,note,from,date,id}){
  if(id&&!trackIds.includes(id))throw Error('Unknown work');
  const bytes=new TextEncoder().encode(JSON.stringify([style,to,note,from,date,trackIds.indexOf(id)]));
  const hash='#c1.'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  if(!readCard(hash))throw Error('Invalid card');
  return hash;
}
