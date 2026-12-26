import { eligibleForGallery } from './catalog.mjs';

export function qualityGrade(work, picks=[]){
  if(!eligibleForGallery(work))return 'pending';
  if(work.verification?.level==='interaction_tested')return picks.includes(work.id)?'S':'A';
  return work.verification?.level==='page_rendered'?'B':'pending';
}

export function qualityLabels(work,lang){
  const zh=lang==='zh', grade=work.curation_grade;
  if(work.verification?.availability==='unavailable')return [zh?'原站暂时不可用':'Original temporarily unavailable'];
  const result=[];
  if(grade==='S')result.push(zh?'编辑精选':"Editor's pick");
  if(work.verification?.level==='interaction_tested')result.push(zh?'核心交互已测':'Core interaction tested');
  else if(work.verification?.level==='page_rendered'&&work.mobile_verification?.status==='tested_supported')result.push(zh?'已查看桌面页面':'Desktop page rendered');
  else if(work.verification?.level==='page_rendered')result.push(zh?'已查看页面，交互待测':'Page rendered, interactions pending');
  else result.push(zh?'交互待核验':'Interaction pending');
  const mobile=work.device_support?.mobile;
  result.push(mobile==='tested_supported'?(work.mobile_verification?.method==='touch_emulation'?(zh?'手机交互已测（触屏模拟）':'Mobile tested (touch emulation)'):(zh?'手机交互已测':'Mobile tested')):mobile==='tested_unsupported'?(zh?'手机实测不支持':'Mobile not supported in test'):mobile==='reported_supported'?(zh?'作者称支持手机':'Mobile support reported'):mobile==='reported_unsupported'?(zh?'作者称不支持手机':'Mobile unsupported according to creator'):(zh?'手机尚未核验':'Mobile not yet verified'));
  return result;
}

export function applyMobileVerification(works,data){
  if(data?.schema_version!==1||!Array.isArray(data.records))throw new Error('Invalid mobile verification registry');
  const indexed=new Map(works.map(w=>[w.id,w])),seen=new Set();
  for(const w of works)if(['tested_supported','tested_unsupported'].includes(w.device_support?.mobile))w.device_support={...w.device_support,mobile:'unknown'};
  for(const record of data.records){
    const w=indexed.get(record.work_id);
    if(!w||seen.has(record.work_id)||!['touch_emulation','physical_device'].includes(record.method)||!['tested_supported','tested_unsupported','unknown'].includes(record.status)||!Number.isFinite(Date.parse(record.checked_at))||typeof record.browser!=='string'||!Number.isInteger(record.viewport?.width)||record.viewport.width<=0||!Number.isInteger(record.viewport?.height)||record.viewport.height<=0||!['zh','en'].every(lang=>typeof record.observation?.[lang]==='string'&&record.observation[lang].trim())||(record.status!=='unknown'&&!/^[a-f0-9]{64}$/.test(record.evidence_sha256||'')))throw new Error(`Invalid mobile verification: ${record.work_id}`);
    seen.add(record.work_id);
    // A changed original URL invalidates the old device test rather than silently carrying it over.
    if(record.original_url!==w.demo_url)continue;
    w.mobile_verification=record;
    if(record.status!=='unknown')w.device_support={...w.device_support,mobile:record.status};
  }
}

export function homeSelections(catalog){
  const config=catalog.homeCuration||{}, found=new Map(catalog.gallery.filter(w=>eligibleForGallery(w)&&w.verification?.level==='interaction_tested').map(w=>[w.id,w])), seen=new Set();
  const select=ids=>(ids||[]).map(id=>found.get(id)).filter(w=>w&&!seen.has(w.id)&&seen.add(w.id)).slice(0,4);
  return {editor:select(config.editor_picks),recent:select(config.recent_picks),popular:select(config.popular?.picks?.map(x=>x.id)),period:config.popular};
}

export function validateCuration(config,ids){
  const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
  if(!config||!validDate(config.reviewed_at))throw new Error('Invalid home curation date');
  const popular=config.popular;
  if(!popular||popular.metric!=='experience_open_visitors'||!validDate(popular.from)||!validDate(popular.to)||Date.parse(popular.to)-Date.parse(popular.from)!==6*86400000||popular.to>config.reviewed_at||!Array.isArray(popular.picks)||popular.picks.some(x=>!Number.isSafeInteger(x.visitors)||x.visitors<1))throw new Error('Invalid popularity snapshot');
  const groups=[config.editor_picks,config.recent_picks,popular.picks.map(x=>x.id)];
  if(groups.some(group=>!Array.isArray(group)||group.length>4))throw new Error('Invalid curated groups');
  const all=groups.flat();
  if(new Set(all).size!==all.length||all.some(id=>!ids.has(id)))throw new Error('Invalid or duplicate curated work');
}
