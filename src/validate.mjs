import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { eligibleForGallery, safeExternalUrl, assertUniqueExperienceUrls } from './catalog.mjs';
import { topicNames, urlFor } from './i18n.mjs';
import { validateLearningRecord, publicLearningPayload, safeLearningUrl } from './learning-resources.mjs';
import { loadPublishedLearningNote } from './learning-content.mjs';
import { loadShareManifest, attachShareUrls } from './share-manifest.mjs';
import { qualityGrade, validateCuration, applyMobileVerification } from './curation.mjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));

export function loadCatalog({readData=read,readLearningText}={}) {
  const taxonomy=readData('taxonomy.json'), oldWorks=readData('works.json'), featured=readData('gallery.json'), references=readData('references.json');
  const translations=readData('legacy-locales.json'), types=readData('types.json'), collections=readData('collections.json');
  const homeFeaturedCollections=readData('home-featured-collections.json')??[];
  const homeCuration=readData('home-curation.json');
  if(!Array.isArray(homeFeaturedCollections)||new Set(homeFeaturedCollections).size!==homeFeaturedCollections.length||homeFeaturedCollections.some(id=>!collections.some(collection=>collection.id===id)))throw new Error('Invalid featured homepage collections');
  for(const item of [...types,...collections,...taxonomy.categories]) if(!/^[a-z0-9-]+$/.test(item.id)) throw new Error(`Invalid route id: ${item.id}`);
  const imported=[...featured,...references], overrides=new Map(imported.map(w=>[w.id,w]));
  const works=oldWorks.map(w=>{
    const t=translations[w.id];
    if (!t) throw new Error(`Missing legacy translation: ${w.id}`);
    const zh={title:t.zhTitle,summary:w.summary_zh,action:w.first_action_zh,why:w.reason_zh,limit:w.quality?.limitations_zh};
    const base={...w,type:({physics:'experiments',engineering:'learning',electronics:'learning',robotics:'experiments'})[w.primary_category] || 'apps',locales:{zh,en:t.en},ai_provenance:{status:'unknown',usage:'unknown',evidence_url:null}};
    return overrides.has(w.id) ? {...base,...overrides.get(w.id)} : base;
  });
  for(const w of imported) if(!oldWorks.some(old=>old.id===w.id)) works.push(w);
  assertUniqueExperienceUrls(works);
  const ids=new Set(), slugs=new Set();
  for(const [index,w] of works.entries()){
    const category=taxonomy.categories.find(c=>c.id===w.primary_category);
    if(!w.id||ids.has(w.id)||!/^[a-z0-9-]+$/.test(w.slug)||slugs.has(w.slug)) throw new Error(`Invalid or duplicate id/slug: ${w.id}`);
    if(!category||!category.subcategories.some(s=>s.id===w.subcategory)) throw new Error(`Invalid topic: ${w.id}`);
    if(!types.some(t=>t.id===w.type)||!safeExternalUrl(w.demo_url)) throw new Error(`Invalid type or experience URL: ${w.id}`);
    if(w.editorial?.status==='published'&&!/^\d{4}-\d{2}-\d{2}$/.test(w.added_at||'')) throw new Error(`Missing or invalid added date: ${w.id}`);
    if(w.editorial?.status==='published'&&w.ai_provenance?.description&&!['zh','en'].every(lang=>typeof w.ai_provenance.description[lang]==='string'&&w.ai_provenance.description[lang].trim())) throw new Error(`Incomplete AI description: ${w.id}`);
    if(w.editorial?.status==='published') for(const lang of ['zh','en']) for(const key of ['title','summary','action','why','limit']) if(!w.locales?.[lang]?.[key]) throw new Error(`Missing ${lang}.${key}: ${w.id}`);
    if(!['candidate','needs_review','published','unavailable','rejected'].includes(w.editorial?.status)) throw new Error(`Invalid editorial status: ${w.id}`);
    const type=types.find(t=>t.id===w.type), subcategory=category.subcategories.find(s=>s.id===w.subcategory);
    w.search_terms=[...(topicNames[category.id]||[]),subcategory.name_zh,subcategory.id.replaceAll('-',' '),type.zh,type.en];
    w.catalog_order=index;
    ids.add(w.id); slugs.add(w.slug);
  }
  const learningData=readData('learning-resources.json')??{schema_version:1,base_commit:'0000000000000000000000000000000000000000',records:[]};
  const policy=readData('open-source-license-policy.json')??{allowedLicenses:[]};
  if(learningData.schema_version!==1||!/^[a-f0-9]{40}$/.test(learningData.base_commit||'')||!Array.isArray(learningData.records)||!Array.isArray(policy.allowedLicenses)) throw new Error('Invalid learning resources or license policy');
  const seenLearningWorks=new Set(),seenResources=new Set(),allowedLicenses=policy.allowedLicenses;
  for(const record of learningData.records){
    if(seenLearningWorks.has(record.work_id))throw new Error(`Duplicate learning work: ${record.work_id}`);
    seenLearningWorks.add(record.work_id);
    const errors=validateLearningRecord(record,{workIds:ids,allowedLicenses});
    if(errors.length)throw new Error(errors.join('; '));
    const tags=record.technical_tags??[];
    if(!Array.isArray(tags))throw new Error(`Invalid technical tags: ${record.work_id}`);
    const seenTags=new Set();
    for(const tag of tags){
      if(!tag||!/^[a-z0-9-]+$/.test(tag.id||'')||seenTags.has(tag.id)||tag.status!=='verified'||
         !['zh','en'].every(lang=>typeof tag.label?.[lang]==='string'&&tag.label[lang].trim())||!safeLearningUrl(tag.evidence_url)) throw new Error(`Invalid technical tag: ${record.work_id}`);
      seenTags.add(tag.id);
    }
    for(const resource of record.sources){
      if(seenResources.has(resource.id))throw new Error(`Duplicate learning resource: ${resource.id}`);
      seenResources.add(resource.id);
    }
    const work=works.find(item=>item.id===record.work_id);
    const noteOptions=readLearningText?{readText:readLearningText}:{};
    const notes={zh:loadPublishedLearningNote(record,'zh',noteOptions),en:loadPublishedLearningNote(record,'en',noteOptions)};
    const payload=lang=>publicLearningPayload(record,lang,{allowedLicenses,noteHref:notes[lang]?`${urlFor(lang,`/works/${work.slug}/`)}#learning`:null});
    work.learningPublic={zh:payload('zh'),en:payload('en')};
    work.hasOpenSource=work.learningPublic.en.hasOpenSource;
    work.hasLearningNote=work.learningPublic.en.hasLearningNote;
    work.search_terms.push(...tags.flatMap(tag=>[tag.label.zh,tag.label.en]));
    work.learning={sources:record.sources.filter(resource=>resource.publication==='published'),notes,allowedLicenses,technicalTags:tags};
  }
  for(const item of imported){
    const w=works.find(x=>x.id===item.id);
    if(w.editorial?.status!=='published') continue;
    const unavailable=w.verification?.availability==='unavailable';
    if(unavailable&&!w.media?.poster) continue;
    if(featured.some(f=>f.id===item.id)&&!unavailable&&!eligibleForGallery(w)) throw new Error(`Featured work lacks AI evidence, preview or translations: ${item.id}`);
    if(!w.media?.poster) continue;
    const poster=w.media.poster;
    if(!/^[a-z0-9-]+$/.test(poster.base)||poster.src!==`/media/${poster.base}-960.webp`||!Number.isInteger(poster.width)||!Number.isInteger(poster.height)) throw new Error(`Invalid preview: ${item.id}`);
    if(!fs.existsSync(path.join(root,'assets',poster.src.slice(1)))) throw new Error(`Missing preview file: ${item.id}`);
    if(!w.creator?.name||!safeExternalUrl(w.media.provenance?.source_url)||!/^\d{4}-\d{2}-\d{2}$/.test(w.media.provenance?.captured_at||'')) throw new Error(`Missing creator or capture details: ${item.id}`);
    if(w.media.video && (!/^\/media\/[a-z0-9-]+\.mp4$/.test(w.media.video.src)||!fs.existsSync(path.join(root,'assets',w.media.video.src.slice(1))))) throw new Error(`Invalid preview video: ${item.id}`);
  }
  for(const c of collections){
    if(!c.works.length||c.works.some(id=>!ids.has(id))||!c.zh?.title||!c.en?.title) throw new Error(`Invalid collection: ${c.id}`);
  }
  validateCuration(homeCuration,ids);
  applyMobileVerification(works,readData('mobile-verification.json')??{schema_version:1,records:[]});
  for(const w of works)w.curation_grade=qualityGrade(w,homeCuration.editor_picks);
  const catalog={taxonomy,works,types,collections,homeFeaturedCollections,homeCuration,gallery:works.filter(eligibleForGallery).sort((a,b)=>(a.editorial.featured_order||999)-(b.editorial.featured_order||999))};
  // Injected catalog fixtures are validated independently; the live catalog always
  // carries the checked, persistent share registry.
  return readData===read?attachShareUrls(catalog,loadShareManifest(catalog,root)):catalog;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const c=loadCatalog(); console.log(`Validated ${c.works.length} works, ${c.gallery.length} gallery previews, ${c.types.length} types and ${c.collections.length} collections.`);
}
