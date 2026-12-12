// ID based, locale-independent, URL fragment only. Never interpret input as a destination.
// Append only. Never reuse a code, even when a work leaves the active pool.
export const trackIds=Object.freeze(["draw-one-line","ketsuro","the-folded-atlas","stepping-stones","moon-phases-explorer","tea-nook","mochi-breakout","huarong-road","maher-magic-puzzle","contrib-suite","piano-chords-guide","klangfiguren","lanterntown","the-claude-glass","merrow-pocket-plan","karesansui","weave-patterner","math-animals","interactive-christmas-cards","kanly","four-elements","moyun","reefglass","codevember-labyrinth","physical-modeling-piano-f1","align-wuhan-scroll","ocula","pluck-lab","lantern-sums","bloqtrix","salsa-history","harmony-worlds","physics-of-driving","kartiokello","salsa-360","norsk-flashcards"]);
const alphabet='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';
const validText=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s);
export const cleanText=(s,n)=>s.trim().replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ').slice(0,n);
export function readTape(fragment){
  try{
    if(!/^#t[12]\.[a-zA-Z0-9_-]{1,900}$/.test(fragment))return null;
    const bytes=Uint8Array.from(atob(fragment.slice(4).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0));
    const data=fragment.startsWith('#t2.')?unpackNote(bytes):JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!Array.isArray(data)||data.length!==6)return null;
    const [key,skin,daily,to,note,tracks]=data;
    const ids=typeof tracks==='string'?Array.from(tracks,code=>trackIds[alphabet.indexOf(code)]):tracks;
    if(typeof key!=='string'||!/^[a-f0-9]{12}$/.test(key)||![0,1,2].includes(skin)||typeof daily!=='boolean'||
      !validText(to,18)||!validText(note,72)||!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||
      !ids.every(id=>typeof id==='string'&&/^[a-z0-9-]{1,60}$/.test(id)))return null;
    return {key,skin,daily,to,note,ids};
  }catch{return null;}
}

// Dense CJK notes are smaller with a fixed header and UTF-16LE text.
// key(12) | skin(1) | daily(1) | tracks(3) | nickname length(1) | total code units(1)
function unpackNote(bytes){
  const header=String.fromCharCode(...bytes.slice(0,18));
  if(!/^[a-f0-9]{12}[012][01][a-zA-Z0-9_-]{3}[a-s]$/.test(header))return null;
  const n=alphabet.indexOf(header[17]);
  if(bytes.length!==19+2*bytes[18])return null;
  const text=new TextDecoder('utf-16le',{fatal:true,ignoreBOM:true}).decode(bytes.slice(19));
  if(n>text.length)return null;
  return [header.slice(0,12),Number(header[12]),header[13]==='1',text.slice(0,n),text.slice(n),header.slice(14,17)];
}
export function tapeFragment({key,skin,daily,to,note,ids}){
  const indexes=ids.map(id=>trackIds.indexOf(id));
  const tracks=indexes.every(i=>i>=0&&i<alphabet.length)?indexes.map(i=>alphabet[i]).join(''):ids;
  let bytes=new TextEncoder().encode(JSON.stringify([key,skin,daily,to,note,tracks])),prefix='#t1.';
  if(bytes.length>165&&typeof tracks==='string'&&typeof daily==='boolean'&&validText(to,18)&&validText(note,72)&&
    /^[a-f0-9]{12}$/.test(key)&&[0,1,2].includes(skin)&&19+2*(to.length+note.length)<bytes.length){
    const text=to+note;
    bytes=new Uint8Array(19+2*text.length);
    bytes.set(new TextEncoder().encode(key+skin+Number(daily)+tracks+alphabet[to.length]));
    bytes[18]=text.length;
    const view=new DataView(bytes.buffer);
    for(let i=0;i<text.length;i++)view.setUint16(19+2*i,text.charCodeAt(i),true);
    prefix='#t2.';
  }
  const part=prefix+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  if(!readTape(part))throw new Error('Invalid tape');
  return part;
}
export function dayNumber(d=new Date()){
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
export function openTracks(daily,start,today=dayNumber()){
  if(!daily)return 3;
  return Math.min(3,Math.max(1,1+today-start));
}
// A withdrawn piece is never linked via an old gift. Keep the original positions of other tracks.
export function resolveTracks(ids,pool){
  const known=new Set(pool.map(w=>w.id));
  const extras=pool.map(w=>w.id).filter(id=>!ids.includes(id));
  return ids.map(id=>known.has(id)?id:extras.shift());
}
export function shuffleThree(pool,previous=[]){
  const choices=pool.map(w=>w.id).filter(id=>!previous.includes(id));
  if(choices.length<3)choices.push(...pool.map(w=>w.id).filter(id=>previous.includes(id)));
  const ids=[];
  while(ids.length<3&&choices.length)ids.push(...choices.splice(Math.floor(Math.random()*choices.length),1));
  return ids;
}
