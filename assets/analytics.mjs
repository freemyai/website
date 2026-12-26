const events=new Set(['studio_open','studio_sample','studio_inquiry','original_action','tape_action','newsletter_expand','newsletter_request','collection_copy','feed_open','preview_open','experience_open','related_click','collection_open','work_view','work_impression','source_open','learning_open','share_menu_open','share_copy','share_native_return','share_x_open','share_qr_open','contact_click','contact_copy','campaign_arrival','campaign_experience_open']);
const safeToken=(value,fallback='unknown')=>typeof value==='string'&&/^[a-z0-9-]{1,80}$/i.test(value)?value:fallback;
const learningPages=new Set(['home','explore','type','topic','collection','work']);
const sourcePlacements=new Set(['github','huggingface','other'].flatMap(provider=>['card','dialog','detail','related'].map(place=>`source-${provider}-${place}`)));
const learningPlacements=new Set(['note','guide'].flatMap(kind=>['card','dialog','detail','related'].map(place=>`learning-${kind}-${place}`)));
const shareEvents=new Set(['share_menu_open','share_copy','share_native_return','share_x_open','share_qr_open']);
const sharePlaces=new Set(['card','dialog','detail','related']);
const shareLanguagePlaces=new Set([...sharePlaces].flatMap(place=>['zh','en'].map(locale=>`${place}-${locale}`)));
const sitePages=new Set([...learningPages,'originals','daily','duel','capsule','cards','mixtape','collectionIndex','about','contact','privacy','submit','notFound']);
const campaignSources={x:'social',reddit:'social',bluesky:'social',newsletter:'email',creator:'referral',github:'referral',rss:'feed',friend:'referral'};
const campaignNames=['weekly-picks','work-spotlight','open-source','theme-guide'];
const allowedCampaigns=new Set(Object.keys(campaignSources).flatMap(source=>campaignNames.map(name=>`campaign-${source}-${name}`)));

export function campaignPlacement(search){
  const query=new URLSearchParams(search), [source,medium,campaign]=['utm_source','utm_medium','utm_campaign'].map(key=>query.getAll(key));
  if(source.length!==1||medium.length!==1||campaign.length!==1)return null;
  if(!Object.hasOwn(campaignSources,source[0])||campaignSources[source[0]]!==medium[0]||!campaignNames.includes(campaign[0]))return null;
  return `campaign-${source[0]}-${campaign[0]}`;
}
export function recentCampaign(record,now=Date.now()){
  return allowedCampaigns.has(record?.placement)&&Number.isFinite(record.at)&&Number.isFinite(now)&&now>=record.at&&now-record.at<=30*60000?record.placement:null;
}

// Vercel Pro permits two event properties. Context is a bounded, non-sensitive
// combination of language, page type and placement; raw URLs/searches are excluded.
export function createTracker({enabled=false,origin='',mode='normal',send=()=>{}}={}){
  return (name,fields={})=>{
    if(!enabled||mode==='off'||origin!=='https://freemy.ai'||!events.has(name))return false;
    const locale=['zh','en'].includes(fields.locale)?fields.locale:'unknown';
    const page=safeToken(fields.page_type), placement=safeToken(fields.placement);
    const id=safeToken(fields.work_id,'');
    if(name.startsWith('studio_')){
      if(id||fields.work_id!=null||locale==='unknown'||!sitePages.has(page))return false;
      if(name==='studio_open'){
        if(placement!=='footer'&&!(placement==='work'&&page==='work')&&!(placement==='guide'&&page==='collection'))return false;
      }else if(page!=='contact'||!['demo','gift','collection'].includes(placement))return false;
    }
    if(name==='original_action'){
      const actions={
        home:['shelf','daily','duel','capsule','cards'],originals:['daily','duel','capsule','cards','mixtape'],
        daily:['reveal','past','revisit','return','receive','copy','share','gift'],
        capsule:['draw','redraw','receive','copy','share','mix'],
        duel:['begin','complete','receive','compare','copy','share','rematch'],
        cards:['make','copy','share','poster','receive','unseal','reply','print-yes','print-no']
      };
      if(id||locale==='unknown'||!sitePages.has(page)||(placement!=='nav'&&!actions[page]?.includes(placement)))return false;
    }
    if(name==='tape_action'){
      if(id||locale==='unknown'||!sitePages.has(page))return false;
      const allowed=page==='mixtape'?['nav','shuffle','make-daily','make-now','copy','poster','share','receive','return','track-1','track-2','track-3','reply','save','cover-yes','cover-no','tune']:page==='work'?['nav','pick']:page==='home'?['nav','banner']:['nav'];
      if(!allowed.includes(placement))return false;
    }
    if(['newsletter_expand','newsletter_request','collection_copy','feed_open'].includes(name)){
      if(id||locale==='unknown'||!sitePages.has(page))return false;
      if(name==='collection_copy'&&(page!=='collection'||placement!=='collection'))return false;
      if(name==='feed_open'&&!['footer','updates'].includes(placement))return false;
      if(name.startsWith('newsletter_')&&(!learningPages.has(page)||placement!=='updates'))return false;
    }
    if((name==='work_view'||name==='work_impression')&&!id)return false;
    if(['campaign_arrival','campaign_experience_open'].includes(name)&&((name==='campaign_arrival'?!!id:!id)||!['en','zh'].includes(fields.locale)||!sitePages.has(page)||!allowedCampaigns.has(placement)))return false;
    if(name==='source_open'||name==='learning_open'){
      const allowed=name==='source_open'?sourcePlacements:learningPlacements;
      if(!id||!['zh','en'].includes(fields.locale)||!learningPages.has(page)||!allowed.has(placement))return false;
    }
    if(shareEvents.has(name)){
      const allowed=['share_copy','share_native_return','share_qr_open'].includes(name)?shareLanguagePlaces:sharePlaces;
      if(!id||!['zh','en'].includes(fields.locale)||!learningPages.has(page)||!allowed.has(placement))return false;
    }
    if(name==='contact_click'||name==='contact_copy'){
      if(!['zh','en'].includes(fields.locale)||!sitePages.has(page))return false;
      if(name==='contact_copy'&&(id||page!=='contact'||placement!=='contact'))return false;
      if(name==='contact_click'){
        const valid=(placement==='footer'&&!id)||(placement==='contact'&&page==='contact'&&!id)||(placement==='submit'&&page==='submit'&&!id)||(placement==='detail'&&page==='work'&&!!id);
        if(!valid)return false;
      }
    }
    const campaignEvent=['campaign_arrival','campaign_experience_open'].includes(name);
    const data={...(campaignEvent?{campaign:placement}:id?{work_id:id}:{}),placement:`${mode==='qa'?'qa:':''}${locale}:${page}:${campaignEvent?'campaign':placement}`};
    try {send('event',{name,data});return true;} catch {return false;}
  };
}

// A timer is cancelled as soon as the card falls below the threshold, the
// document is hidden, or a modal obscures the gallery. IDs are page-scoped.
export function createImpressionMonitor({onImpression,isStillVisible=()=>true,setTimer=setTimeout,clearTimer=clearTimeout,delay=1000}){
  const states=new Map(), counted=new Set();
  let active=true;
  function cancel(state){if(state.timer!==null){clearTimer(state.timer);state.timer=null;}}
  return {
    update(target,{workId,placement,ratio}){
      let state=states.get(target);
      if(!state){state={timer:null};states.set(target,state);}
      state.workId=workId;state.placement=placement;
      if(!active||!workId||ratio<0.5||counted.has(workId)){cancel(state);return;}
      if(state.timer!==null)return;
      state.timer=setTimer(()=>{
        state.timer=null;
        if(!active||counted.has(state.workId)||!isStillVisible(target))return;
        counted.add(state.workId);
        onImpression(state.workId,state.placement);
      },delay);
    },
    cancel(target){const state=states.get(target);if(state)cancel(state);},
    suspend(){active=false;for(const state of states.values())cancel(state);},
    resume(){active=true;}
  };
}
