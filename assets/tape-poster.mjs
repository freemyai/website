import qrcode from './vendor/qrcode-generator-2.0.4.mjs';
import {drawCassette,palettes} from './tape-art.mjs';
import {readTape} from './tape-core.mjs';

function printArt(ctx,skin,title,x,y,scale){
  ctx.save();ctx.translate(x,y);ctx.rotate(-.073);ctx.scale(scale,scale);
  ctx.shadowOffsetY=18;ctx.shadowColor='#27170e46';ctx.shadowBlur=32;
  ctx.beginPath();ctx.roundRect(8,7,704,432,31);ctx.fillStyle='#161927';ctx.fill();
  ctx.shadowColor='transparent';drawCassette(ctx,skin,title);ctx.restore();
}
function paper(ctx,w,h,skin){
  const g=ctx.createLinearGradient(0,0,w,h);
  g.addColorStop(0,palettes[skin][0]);g.addColorStop(1,palettes[skin][1]);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#ffffff45';ctx.lineWidth=1.6;ctx.beginPath();
  for(let x=0;x<w;x+=42){ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let y=0;y<h;y+=42){ctx.moveTo(0,y);ctx.lineTo(w,y)}
  ctx.stroke();
}
export function socialCover(canvas){
  canvas.width=1200;canvas.height=630;
  const c=canvas.getContext('2d');paper(c,1200,630,0);
  c.fillStyle='#252027';c.font='bold 27px monospace';c.fillText('✳  FREEMY ORIGINAL',62,166);
  c.font='bold 91px Georgia';c.fillText('Freemy',58,293);c.fillText('Mixtape',58,390);
  c.font='bold 26px Arial';c.fillText('Three surprises. One tape.',64,478);
  printArt(c,0,'Just for you',484,139,.91);
}
export async function poster(url,skin,title,lang){
  const parsed=new URL(url);
  if(!readTape(parsed.hash)||!['https://freemy.ai/mixtape/','https://freemy.ai/zh/mixtape/'].includes(url.split('#')[0]))throw Error('Invalid tape');
  const code=qrcode(0,'M');code.addData(url,'Byte');code.make();
  const canvas=document.createElement('canvas'),w=1080,h=1440,zh=lang==='zh';
  // Keep dense codes legible without resampling individual modules.
  const size=code.getModuleCount(),scale=size>65?1.5:1;
  canvas.width=w*scale;canvas.height=h*scale;
  const c=canvas.getContext('2d');c.scale(scale,scale);paper(c,w,h,skin);
  c.fillStyle=palettes[skin][4];c.textAlign='center';
  c.font='bold 28px monospace';c.fillText('✳   FREEMY   /   03 TRACKS   ✳',540,95);
  c.font='bold 88px Georgia, "Microsoft YaHei"';c.fillText(zh?'送你一盘灵感磁带':'A mixtape for you',540,209);
  c.textAlign='start';printArt(c,skin,title,85,296,1.21);
  c.fillStyle='#fffbec';c.beginPath();c.roundRect(44,854,992,538,30);c.fill();
  c.fillStyle='#292330';c.font='bold 44px Arial';c.fillText(zh?'扫码，拆开惊喜':'Scan to play',106,1074);
  c.font='28px Arial';c.fillText(zh?'三件藏在磁带里的作品':'Three tiny adventures',107,1140);
  c.font='bold 24px monospace';c.fillText('freemy.ai / mixtape',107,1240);
  c.resetTransform();
  const step=Math.floor(510*scale/(size+8));
  const x=Math.round(766*scale-size*step/2),y=Math.round(1125*scale-size*step/2);
  c.fillStyle='white';c.fillRect(x-4*step,y-4*step,(size+8)*step,(size+8)*step);
  c.fillStyle='#13131d';
  for(let i=0;i<size;i++)for(let j=0;j<size;j++)if(code.isDark(i,j))c.fillRect(x+j*step,y+i*step,step,step);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(URL.createObjectURL(blob)):reject(Error('Could not render')),'image/png'));
}
