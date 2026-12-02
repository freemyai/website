# Freemy growth implementation plan

**Goal:** Move the homepage from an exhaustive list to a concise, evidence-backed discovery experience; improve mobile navigation, search discovery, recommendations and campaign measurement.

**Architecture:** Retain the bilingual static build, existing work/detail routes, canonical/share URLs and Vercel Analytics. Add an editorial snapshot with dates and review evidence; derive quality from explicit curation and existing verification, not imagined mobile support. Keep the full gallery on Explore, with progressive pagination and server-rendered links.

**Global constraints:** English default; preserve all existing work IDs, media, source attribution and inactive-work exclusions. No external posting or new costs. Do not infer phone support or popularity from HTTP availability. Analytics capture only bounded campaign identifiers, never arbitrary query text.

## Tasks

- [x] Add editorial snapshot, grading, compact home selections and dated measured-popularity section; test selection, availability, uniqueness, and bilingual output.
- [x] Add verified-mobile filter/status, progressive Explore pagination, accessible mobile navigation, and related-work navigation; test URL state and evidence distinctions.
- [x] Add five substantive bilingual themed collections with original notes and real cover assets; verify crawlability and structured metadata.
- [x] Add bounded campaign arrival and recent original-site click attribution and documented weekly measurement/curation workflow; test invalid parameters and QA/off modes.
- [x] Independently test five mobile candidates; record two supported touch-emulation experiences and three unknown. Run all 209 tests, lint, validate, build, SEO and share audit; complete independent code review and address important findings.
- [x] Collect Grok's final eight-work touch-emulation report; match all 18 screenshot hashes and independently inspect the six additional before/after pairs. Record eight supported core interactions (not physical devices) in the registry; retain unresolved Nakaya check and add confirmed public learning links without claiming unverified licenses.
- [ ] Verify final production deployment and campaign event ingestion; connect Search Console once property access is available.

Review focus: unavailable pick disappears; missing mobile evidence is never marketed as supported; filters operate over the entire Explore gallery even when paginated; stale popularity data is labeled with its actual date range; a campaign URL cannot leak arbitrary query text.
