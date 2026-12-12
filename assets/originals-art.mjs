// Hand-drawn vector editions. All shapes use local coordinates and fixed palettes.
const ink='#272538',ivory='#fff6dc',red='#f45636',gold='#ffbe3d',blue='#4169ce',mint='#66c7ab',pink='#ff9ba5';
const path=(d,c,w=0)=>`<path d="${d}" fill="${c}" stroke="${ink}" stroke-width="${w}"/>`;
const circle=(x,y,r,c,w=0)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${ink}" stroke-width="${w}"/>`;
const rect=(x,y,w,h,r,c,s=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${ink}" stroke-width="${s}"/>`;
const group=(at,s)=>`<g transform="${at}">${s}</g>`;
const text=(x,y,s,f,c=ink)=>`<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-weight="900" font-size="${f}" text-anchor="middle" fill="${c}">${s}</text>`;
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const star=(x,y,n,c=ivory)=>group(`translate(${x} ${y}) scale(${n})`,path('M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10',c));
const heart=(x,y,k,c)=>group(`translate(${x} ${y}) scale(${k})`,path('M0 9 C-21 -3 -6 -15 0 -6 C6 -15 21 -3 0 9',c));
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const sun=(x,y,n,c)=>group(`translate(${x} ${y}) scale(${n})`,many(16,i=>group(`rotate(${i*22.5})`,rect(-2,19,4,9,2,c)))+circle(0,0,16,c));
function block(){
  return rect(83,53,165,146,12,ink)+rect(79,46,165,146,12,'#f4c48b',3)+
    rect(76,39,165,146,12,ivory,3)+rect(76,39,165,42,10,red,3)+rect(78,68,161,12,0,red)+
    many(3,i=>circle(106+i*52,53,7,ink)+rect(102+i*52,24,9,31,4,ivory,3))+
    text(159,71,'F R E E M Y',9,ivory)+sun(159,131,1.55,gold)+circle(150,128,2.6,ink)+circle(168,128,2.6,ink)+
    path('M152 136q7 7 14 0','none',2.4)+path('M239 146l-38 38v-20q0-15 16-16Z','#ffcf8a',2.6);
}
function controller(side,color,button){
  const face=path('M-38 -33H38C57 -33 62 6 64 29Q64 56 42 47L22 24H-22L-42 47Q-64 56 -64 29C-62 6 -57 -33 -38 -33Z',color,3);
  const details=group('translate(-30 -3)',rect(-6,-17,12,34,3,ink)+rect(-17,-6,34,12,3,ink))+
    circle(24,4,8,button,2.5)+circle(40,-9,8,button,2.5)+rect(-7,-12,14,5,2,ivory)+text(0,16,side,11);
  return group('translate(1 5)',face)+face+details;
}
const ball=(x,y,k,a,c)=>group(`translate(${x} ${y}) rotate(${a}) scale(${k})`,circle(0,0,16,ivory,2.2)+path('M-16 0a16 16 0 0 0 32 0Z',c,2)+circle(-5,-8,3,'white'));
function machine(){
  return rect(98,196,124,12,5,ink)+rect(94,83,132,115,12,red,3)+rect(103,144,114,47,7,'#dc4028',2)+
    rect(90,26,140,111,25,'#ccf3fa',3)+rect(99,31,122,93,21,'#94c6d9')+
    many(12,i=>ball(114+(i%4)*31,108-Math.floor(i/4)*28+Math.sin(i)*5,.98,(i*127)%360,[gold,red,blue,mint,pink][i%5]))+
    rect(95,21,130,22,9,red,3)+rect(108,26,61,4,2,'#ff9d81')+path('M102 66v-8q0-7 7-7h10','none',0)+
    rect(97,48,6,39,3,'#fff9')+rect(89,124,142,17,4,ivory,3)+text(160,136,'F R E E M Y',10)+
    circle(134,167,20,gold,2.5)+group('rotate(-35 134 167)',rect(117,162,34,10,4,ivory,2.5))+
    rect(166,150,41,35,6,ink)+ball(186,172,.82,20,mint)+rect(166,179,41,8,3,ink);
}
function envelope(){
  return rect(64,82,192,116,8,ink)+path('M64 81L160 17 256 81 160 163Z',gold,3)+
    group('rotate(-9 160 100)',rect(91,41,138,124,6,ivory,3)+heart(160,89,3.3,red)+star(115,75,1,gold)+star(199,63,1,gold))+
    path('M64 81L160 142 256 81V190H64Z',pink,3)+path('M64 190l96 -71 96 71Z','#ffe0c0',3)+circle(160,139,18,red,2)+heart(160,140,1,ivory);
}
export function illustration(kind){
  const icon=kind==='daily'?group('rotate(-9 160 120)',block()):
    kind==='duel'?path('M87 111C64 11 182 7 160 68C137 114 260 96 232 132','none',5)+group('translate(91 130) rotate(-17)',controller('P1',gold,red))+group('translate(228 123) rotate(19)',controller('P2',blue,ivory)):
    kind==='capsule'?machine():group('rotate(8 160 110)',envelope());
  return svg(320,230,'<ellipse cx="163" cy="202" rx="107" ry="9" fill="#23193422"/>'+icon+
    star(42,57,1.3,ink)+star(281,149,1.35,ivory)+star(256,40,.9,ink)+star(55,174,.76,ink));
}
export const skies=['#f9aba8','#ffdb74','#ffa579','#20365e'];
export function landscape(n){
  const night=n===3;
  const sky=rect(0,0,600,290,0,skies[n])+many(25,i=>star((i*127+11)%600,(i*i*23+11)%220,.35+i%4*.24,ivory));
  const hills=path('M0 214L91 159 138 187 289 90 351 140 403 116 600 209V290H0Z',night?'#567195':'#e76c68')+
    path('M224 132l65-42 53 43-35-11-18 8-21-9z',ivory)+
    path('M0 237Q166 155 322 223T600 192V290H0Z',night?'#b7dfeb':'#8f5681')+
    path('M0 245Q199 294 353 219T600 207V290H0Z',night?ivory:ink);
  if(n===0){
    const balloons=many(12,i=>group(`translate(${24+i*50} ${45+i*43%115}) rotate(${i%3*10-10})`,
      path('M0 19q-18 35 1 60t-1 49','none',1.5)+circle(0,0,22,[ink,red,blue,gold,ivory][i%5],1.5)+circle(-8,-9,4,'white')));
    return svg(600,290,sky+balloons+rect(180,174,240,90,15,'#b94754',3)+
      many(5,i=>rect(208+i*42,112,13,73,4,[mint,gold,blue,red,ivory][i],2)+group(`translate(${215+i*42} 91)`,path('M0 17C-24 8 0 -8 1 -19C6 -8 19 17 0 17',gold,2)))+
      rect(180,164,240,36,12,ivory,3)+many(8,i=>circle(195+i*30,198,13,ivory))+many(8,i=>heart(195+i*30,235,1,gold))+rect(155,259,290,16,8,ink));
  }
  if(n===1){
    return svg(600,290,sky+sun(500,55,1.5,red)+many(9,i=>{
      const y=64+((i*73)%107),x=i*69+19;
      return group(`translate(${x} ${y}) rotate(${i%3*13-13})`,path('M0 246V0','none',5)+path('M0 100Q-60 92 -53 58Q0 65 0 100M0 130Q2 83 45 76Q59 120 0 130',i%2?mint:'#27866b',2)+
        many(8,k=>group(`rotate(${45*k})`,circle(0,-24,17,[ivory,pink,red,blue][i%4])))+circle(0,0,14,ink)+star(0,0,.9,ivory));
    }));
  }
  if(n===2)return svg(600,290,sky+circle(300,130,103,'#ffe582')+hills+heart(302,63,2,red)+
    many(3,i=>group(`translate(${76+i*202} ${64+i%2*10})`,path('M-16 -6q9-3 16 6Q6-9 16-6','none',2.5))));
  const tree=(x,y,k)=>group(`translate(${x} ${y}) scale(${k})`,rect(-4,-20,8,20,1,ink)+path('M-21 -20L-9 -42H-15L0 -83 15 -42H9L21 -20Z','#15594d',1.5)+path('M-9 -57L0 -84 9 -57 1 -61Z',ivory));
  return svg(600,290,sky+circle(447,74,45,'#fff1ae')+hills+many(12,i=>tree(24+49*i,270-(i*17%38),.68+i%3*.27))+
    rect(240,171,120,75,3,red,3)+path('M222 180l78-73 78 73Z',ivory,3)+rect(287,200,26,46,2,ink)+
    rect(253,197,21,23,2,gold,2)+rect(325,197,21,23,2,gold,2)+star(300,90,1.7,gold)+
    many(55,i=>circle(i*211%600,i*101%275,i%3+1,ivory)));
}
