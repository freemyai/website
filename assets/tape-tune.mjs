// Each work contributes a two-beat motif. A cover sets the palette and tempo.
export function tapeScore(ids,skin){
  const scales=[[0,2,4,7,9],[0,3,5,7,10],[0,2,5,7,9]];
  const root=[60,57,62][skin],beat=[.62,.72,.55][skin];
  const tone=n=>root+scales[skin][n%5]+12*Math.floor(n/5);
  const notes=[];
  ids.forEach((id,i)=>{
    let seed=17;
    for(const ch of id)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
    const start=i*beat*2;
    notes.push([start,tone([0,3,4][i])-12,1.7*beat,.11],[start+.02,tone([2,0,1][i]),1.45*beat,.05]);
    for(const [index,step] of [0,.5,1,1.5].entries()){
      const degree=(seed>>>(index*5))%5+2;
      notes.push([start+beat*step,tone(degree),beat*(index===3?.69:1.1),.078]);
    }
  });
  notes.push([beat*6,root-12,1,.11],[beat*6+.05,root+12,1.15,.09]);
  return notes;
}

export function installTune(button,selection,t,report){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio){button.hidden=true;return ()=>{}}
  let ctx=null,bus=null,timer=0;
  const reset=()=>{
    clearTimeout(timer);
    if(bus){
      bus.gain.setTargetAtTime(0,ctx.currentTime,.018);
      const old=bus;setTimeout(()=>old.disconnect(),130);bus=null;
    }
    button.setAttribute('aria-pressed','false');
    button.textContent=t('♫ 试听专属片头','♫ Play your theme');
  };
  reset();
  button.onclick=async()=>{
    if(bus){reset();return}
    try{
      ctx??=new Audio();
      bus=ctx.createGain();
      const run=bus;
      await ctx.resume();
      if(bus!==run)return;
      bus.gain.value=.68;bus.connect(ctx.destination);
      const start=ctx.currentTime+.045;
      let end=0;
      for(const [at,key,len,vol] of tapeScore(...selection())){
        const when=start+at;
        end=Math.max(end,at+len);
        for(const [harmonic,level] of [[1,vol],[2,vol*.22],[3,vol*.064]]){
          const osc=ctx.createOscillator(),gain=ctx.createGain();
          osc.frequency.value=440*2**((key-69)/12)*harmonic;
          gain.gain.setValueAtTime(0,when);
          gain.gain.linearRampToValueAtTime(level,when+.014);
          gain.gain.exponentialRampToValueAtTime(.00005,when+len);
          osc.connect(gain);gain.connect(bus);osc.start(when);osc.stop(when+len+.02);
        }
      }
      button.setAttribute('aria-pressed','true');
      button.textContent=t('■ 停止播放','■ Stop theme');
      timer=setTimeout(reset,(end+.12)*1000);report('tune');
    }catch{reset();button.textContent=t('无法播放，请重试','Audio unavailable. Try again');}
  };
  window.addEventListener('pagehide',reset);
  return reset;
}
