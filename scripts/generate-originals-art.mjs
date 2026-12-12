// Export the hand-drawn series art for link previews. Run from the repository root.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { illustration } from '../assets/originals-art.mjs';
const browser=await chromium.launch({executablePath:process.env.FREEMY_BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1200,height:630}});
  const covers=[
    ['originals','Freemy<br>Originals','Five ways to play together.','#d2e6b4'],
    ['daily','Daily<br>Calendar','A little surprise, every day.','#ffd090'],
    ['duel','Pocket<br>Duel','Three rounds. Two friends.','#bcb6f9'],
    ['capsule','Creative<br>Capsule','One spin. Three discoveries.','#96dece'],
    ['cards','Pocket<br>Post','Tuck a tiny adventure inside.','#ffbcb2']
  ];
  for(const [id,title,caption,color] of covers){
    const art=id==='originals'?['daily','duel','capsule','cards'].map(illustration).join(''):illustration(id);
    await page.setContent(`<style>
      body{margin:0;color:#272538;background:linear-gradient(#fff4 1px,transparent 1px),linear-gradient(90deg,#fff4 1px,transparent 1px),${color};background-size:36px 36px;display:flex;align-items:center;height:630px}
      main{width:540px;padding-left:72px;box-sizing:border-box;font:700 26px Arial}
      h1{font:900 110px/.95 Georgia;letter-spacing:-6px;margin:35px 0}
      small{font:bold 24px monospace;letter-spacing:2px}
      div{width:650px;display:flex;flex-wrap:wrap;justify-content:center}
      svg{width:${id==='originals'?'50%':'100%'};height:auto}
    </style><main><small>✳ &nbsp; FREEMY ORIGINALS</small><h1>${title}</h1>${caption}</main><div>${art}</div>`);
    await page.screenshot({type:'jpeg',quality:93,path:'assets/og/'+id+'.jpg'});
  }
}finally{await browser.close()}
