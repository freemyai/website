// Original cassette artwork. Drawn at print resolution, also used for the keepsake.
export const palettes=[
  ['#ffdb88','#fa7745','#cf4939','#762f45','#292535','#ffefb5','#ff6037'],
  ['#d5c7f8','#9682ed','#6750ad','#383367','#181c39','#fff6d4','#c4b3ff'],
  ['#dded9f','#94ce91','#309486','#13615e','#112f39','#fff4b3','#a4e8b2']
];

export function drawCassette(ctx,skin,title,angle=0){
  const [sky,water,far,mid,ink,sun,accent]=palettes[skin];
  const pi=Math.PI,tau=pi*2;
  const fill=(color)=>{ctx.fillStyle=color;ctx.fill()};
  function box(x,y,w,h,r,c){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);fill(c);
  }
  function disk(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,tau);fill(c)}
  function line(x,y,X,Y,c,width=1){
    ctx.strokeStyle=c;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
  }
  function label(text,x,y,size,color,face='monospace',weight=700){
    ctx.font=weight+' '+size+'px '+face;ctx.fillStyle=color;ctx.fillText(text,x,y);
  }
  function gradient(y,h,stops){
    const g=ctx.createLinearGradient(0,y,0,y+h);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g;
  }
  const path=(data,c)=>{ctx.fillStyle=c;ctx.fill(new Path2D(data))};
  const star=(x,y,r,c)=>{ctx.save();ctx.translate(x,y);ctx.scale(r,r);path('M0 -1 Q.12 -.1 .76 0 Q.12 .08 0 1 Q-.12 .08 -.76 0 Q-.12 -.1 0 -1',c);ctx.restore()};
  ctx.save();
  ctx.lineJoin='round';
  box(5,8,710,440,32,'#131419');
  box(6,4,708,436,31,'#62615d');
  box(8,6,704,432,30,gradient(6,432,['#47474a','#202027','#39383d','#1b1b20']));
  for(let i=0;i<93;i++){
    const y=26+4.15*i;line(14,y,706,y,'#ffffff13',1.2);line(14,y+1,706,y+1,'#0505088f');
  }
  box(37,27,646,316,22,'#121217');box(41,31,638,308,19,'#faf1db');
  ctx.save();ctx.clip();
  box(41,31,638,308,0,gradient(31,305,[sky,water,water]));
  // Sky, horizon, glints and a different silhouette for each edition.
  const sx=527, sy=122;
  disk(sx,sy,87,'#fff6dc20');disk(sx,sy,72,'#fff6dc32');disk(sx,sy,58,sun);
  if(skin===1)disk(sx-23,sy-19,54,sky);
  for(let i=0;i<19;i++)star(69+(i*131)%590,48+(i*83)%110,i%4===0?9:3,'#fff8cb');
  if(skin===2){
    path('M230 202 L436 146 L558 70 L663 158 L690 161 V214 Z',far);
    path('M503 104 L558 70 L603 107 L579 99 L556 113 L548 98 L523 109Z','#fff9d5');
  }
  path('M32 186 Q96 126 175 150 T370 141 T510 168 L585 148 Q668 116 710 128 V201 H32Z',far);
  path('M21 168 Q65 127 114 135 Q170 147 207 167 L330 198 L496 174 Q592 178 649 138 L713 111 V218 H21Z',mid);
  box(41,182,638,149,0,gradient(182,148,[water,far,mid]));
  for(let i=0;i<45;i++){
    const x=70+(i*109)%564,y=185+i*3.2,w=4+(i*79)%71;
    line(x,y,x+w,y,'#fffae362',1.4);line(sx-w*.75,y,sx+w*.96,y,sun,1.5);
  }
  for(const [x,y,s] of [[628,68,9],[614,86,5],[443,94,7]]){
    ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-s,y-s*.3);ctx.quadraticCurveTo(x-s*.5,y-s*.4,x,y+s*.29);ctx.quadraticCurveTo(x+s*.25,y-s*.3,x+s,y-s*.6);ctx.stroke();
  }
  path('M34 182 L93 199 L141 240 Q189 259 263 295 L365 318 L580 281 L701 186 V350 H34Z',ink);
  for(let i=0;i<17;i++){
    const x=i<9?37+i*13:690-(i-9)*12,y=i<9?230+i*9:235+(i-9)*9,h=55+(i*43)%67;
    ctx.save();ctx.translate(x,y);ctx.scale(h/90,h/90);
    path('M0 -90 L-10 -58 L-6 -61 L-16 -36 L-9 -39 L-22 -12 L-13 -16 L-25 1 H-2 V13 H2 V1 H25 L13 -16 L22 -12 L9 -39 L16 -36 L6 -61 L10 -58Z',ink);ctx.restore();
  }
  // Paper dedication label.
  ctx.save();ctx.translate(73,63);ctx.rotate(-.045);
  box(1,3,338,83,4,'#2e201941');box(0,0,338,83,4,'#fff5da');
  line(14,65,322,65,'#9d714f99');
  let size=39;
  do{ctx.font='italic 700 '+size+'px Georgia,"Microsoft YaHei",serif';size--}while(ctx.measureText(title).width>300&&size>13);
  ctx.fillStyle=ink;ctx.fillText(title,15,55,306);
  ctx.restore();
  // Free-standing flecks, seeded so the print texture stays fixed during playback.
  let seed=681;
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  for(let i=0;i<4400;i++){ctx.fillStyle=i%2?'#fff7d934':'#20131318';ctx.fillRect(42+rand()*635,32+rand()*305,rand()*2,1)}
  box(52,288,41,37,6,'#ffefd6');label('A',62,316,27,ink);
  label('FREEMY   /   MIX 03',110,316,15,'#fff0d4');
  [0,1,2].forEach(i=>box(505,298+i*7,71,4,1,[sky,water,far][i]));
  label('C•03',593,317,21,'#fff2d8');
  ctx.restore();
  // Window and two spools.
  box(166,166,388,105,52,'#ffefcd');box(171,171,378,95,47,'#121216');
  box(176,176,368,85,42,'#2b292b');
  box(269,189,182,58,10,'#100e13');box(272,192,176,52,8,'#afa68d');
  ctx.save();ctx.clip();disk(222,218,109,'#4a3028');disk(498,218,85,'#4a3028');
  for(let i=0;i<9;i++){line(287+i*18,193,287+i*18,i%4===0?210:201,'#f5efd6',2)}
  path('M321 193 H349 L320 243 H292Z','#ffffff29');ctx.restore();
  for(const x of [220,500]){
    disk(x,218,41,'#0c0d10');disk(x,218,34,'#686259');disk(x,218,31,'#f5ebce');disk(x,218,22,'#15141a');
    ctx.save();ctx.translate(x,218);ctx.rotate(angle);
    for(let i=0;i<6;i++){ctx.rotate(tau/6);box(-4,-25,8,10,1,'#f4ecd5');disk(0,26,2.2,'#8a7d70')}
    ctx.restore();
  }
  path('M118 439 L146 357 Q149 347 160 347 H560 Q571 347 574 357 L602 439 Z','#101016');
  path('M121 437 L149 358 Q151 350 160 350 H560 Q569 350 571 358 L599 437 Z',gradient(350,88,['#555459','#343338','#27282e']));
  for(const x of [191,529]){disk(x,404,17,'#62605e');disk(x,403,16,'#141417');disk(x,404,9,'#26242a')}
  for(const x of [255,441])box(x,391,24,20,6,'#15141a');
  for(const [x,y] of [[27,24],[693,24],[28,414],[692,414],[360,385]]){
    disk(x,y,11,'#111217');disk(x,y,8.3,'#b5afa2');disk(x,y,6.4,'#7b776f');
    line(x-4,y-4,x+4,y+4,'#1a1b1c',2.8);line(x-4,y+4,x+4,y-4,'#1a1b1c',2.8);
  }
  for(const x of [55,625])for(let i=0;i<8;i++)box(x+i*5,367,2,40,1,'#131317');
  ctx.restore();
}

export function paint(canvas,skin,title,angle=0){
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();ctx.scale(canvas.width/720,canvas.height/452);drawCassette(ctx,skin,title,angle);ctx.restore();
}
