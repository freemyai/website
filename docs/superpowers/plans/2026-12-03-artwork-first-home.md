# Artwork-first homepage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** First-view images replace prominent submission promotion; the separate submission flow remains available.

**Architecture:** Keep the Node static home renderer and shared navigation. Place editor picks immediately after a compact intro, move full discovery controls after picks, and present creator links as a quiet bottom row.

**Tech Stack:** Existing Node ESM, CSS, node:test, Playwright, Vercel.

**Spec:** docs/superpowers/specs/2026-12-03-newsletter-discovery-design.md (homepage portion explicitly requested; email portion separate, not enabled before service setup).

## Global Constraints
- Both locales, all artwork grids, community issue form and three-day submission review unchanged functionally.
- No banner/modal for posting or subscription above work cards.
- Preserve configured redirects and other unrelated content.
- Do not expose inactive newsletter signup or personal data.

## Review Focus
- Old before-gallery issue CTA must fail; direct form and issue queue still available after picks.
- Mobile at 390 × 844 shows an artwork image without horizontal overflow.
- Desktop at 1440 × 900 all first-row work images should appear; header submit is neutral, no dark background.
- Existing search/type/category links continue to function after reordering.
- Submission page and footer keep links; no duplicated prominent creator section.

### Task 1: Artwork-first home layout
**Files:** Modify tests/community-submissions.test.mjs, src/pages.mjs, src/components.mjs, assets/style.css.
**Interfaces:** Existing home(lang,c,seo), layout and githubSubmissionUrl remain unchanged; creator-links is an ordinary anchor group below content.

- [x] Write failing test: en and zh first gallery index precedes home-search, issue form and list, and retain precise prefill and footer/submit page.
- [x] Run `node --test tests/community-submissions.test.mjs` and verify failure for the old order.
- [x] Render editor gallery immediately after condensed intro; place discovery bar before recent gallery. Replace both large community CTA blocks with a neutral creator section after collections; preserve direct issue prefill/list/guide. Change header submission to understated text; retain responsive hidden mobile behavior and footer link.
- [x] Actual browser screenshot exposed not-yet-loaded first-row images; wrote an eager-loading test, made four editor thumbnails eager with only the first fetchpriority high, then verified green and loaded image dimensions.
- [x] Run test green; run full checks sequentially and compare real browser first-image y positions at desktop/mobile. First image en 633→397 desktop and 559→350 mobile; zh 609→373 desktop and 540→331 mobile. No horizontal overflow or prominent CTA. Targeted preview/search/navigation for both languages passed. Broad growth-browser runner encountered a local connection/timing failure, not claimed passed.
- [ ] Publish with tested tree, preview first, verify production English/Chinese home, new work page and submission link.
