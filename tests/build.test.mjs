import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadCatalog, root } from '../src/validate.mjs';

test('build publishes real gallery media and preserves bilingual work routes', () => {
  execFileSync(process.execPath,['src/build.mjs'],{cwd:root,stdio:'pipe'});
  const catalog=loadCatalog(), home=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
  const chineseHome=fs.readFileSync(path.join(root,'dist/zh/index.html'),'utf8');
  const english=fs.readFileSync(path.join(root,'dist/en/works/hydraulics/index.html'),'utf8');
  assert.ok(catalog.gallery.length>=6);
  assert.match(home,/<html lang="en">/);
  assert.match(chineseHome,/<html lang="zh-CN">/);
  assert.match(home,/href="https:\/\/freemy\.ai\/"/);
  assert.match(home,/hreflang="x-default" href="https:\/\/freemy\.ai\/"/);
  assert.match(home,/href="\/zh\/" data-language-switch/);
  assert.match(home,/_vercel\/insights\/script\.js/);
  assert.match(home,/_vercel\/speed-insights\/script\.js/);
  assert.ok(fs.existsSync(path.join(root,'dist/assets/analytics.mjs')),'client analytics adapter is copied to the build');
  assert.match(fs.readFileSync(path.join(root,'dist/en/privacy/index.html'),'utf8'),/Vercel Web Analytics/);
  const fullGallery=fs.readFileSync(path.join(root,'dist/en/explore/index.html'),'utf8');
  for(const work of catalog.gallery){
    assert.ok(fullGallery.includes(work.media.poster.src),`Missing Explore preview for ${work.id}`);
    assert.ok(fs.existsSync(path.join(root,'dist',work.media.poster.src.slice(1))),`Missing output image for ${work.id}`);
  }
  assert.match(english,/<html lang="en">/);
  assert.match(english,/How Hydraulics Work/);
  assert.match(english,/<meta property="og:image" content="https:\/\/freemy\.ai\/og\/work-hydraulics\.jpg">/);
  const noPreview=fs.readFileSync(path.join(root,'dist/en/works/wedulab-voltlab/index.html'),'utf8');
  assert.match(noPreview,/<meta property="og:image" content="https:\/\/freemy\.ai\/og\/fallback\.jpg">/);
  assert.match(noPreview,/<meta name="twitter:card" content="summary_large_image">/);
  assert.match(english,/hreflang="zh-Hans" href="https:\/\/freemy\.ai\/works\/hydraulics\/"/);
  assert.match(english,/hreflang="x-default" href="https:\/\/freemy\.ai\/en\/works\/hydraulics\/"/);
  const reportedEn=fs.readFileSync(path.join(root,'dist/en/works/null-range/index.html'),'utf8');
  const reportedZh=fs.readFileSync(path.join(root,'dist/works/kanso/index.html'),'utf8');
  assert.match(reportedEn,/The organizer lists this as a Vibe Jam winner/);
  assert.doesNotMatch(reportedEn,/The creator or project documentation says AI was used/);
  assert.match(reportedZh,/具体工具来自对公开参赛资料的报道/);
  assert.ok(fs.existsSync(path.join(root,'dist/works/gears/index.html')));
  assert.ok(fs.existsSync(path.join(root,'dist/en/works/gears/index.html')));
  const missing=fs.readFileSync(path.join(root,'dist/404.html'),'utf8');
  assert.match(missing,/没有找到这个页面/);
  assert.match(missing,/This page could not be found/);
  assert.match(missing,/href="\/en\/explore\/"/);
  assert.match(fs.readFileSync(path.join(root,'dist/en/privacy/index.html'),'utf8'),/name="robots" content="noindex,follow"/);
  assert.ok(!fs.existsSync(path.join(root,'dist/en/index.html')),'English home alias is served by the hosting redirect');
});
