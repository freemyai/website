# Freemy voluntary newsletter implementation plan

> **For agentic workers:** Use superpowers:executing-plans and test-driven development. The user approved the design and resumed implementation on 2026-12-03.

**Goal:** Offer a quiet bilingual subscription below the gallery, confirm ownership before joining, and send only new creations in three-day batches.

**Architecture:** Vercel Node Functions, existing Neon Postgres with a dedicated `freemy_newsletter` schema, the installed free Resend integration (NEWS_RESEND_API_KEY / NEWS_RESEND_EMAIL_DOMAIN). Use actual provider REST API; only provider-authorized contacts in two dedicated segments receive broadcasts. Static home has a hidden progressive enhancement until an initialized production service reports ready.

**Spec:** docs/superpowers/specs/2026-12-03-newsletter-discovery-design.md

## Constraints
- Existing gallery, routes, language, SEO, and submission layout intact. No overlay, no collection when disabled.
- Provider free plan only. Prefer already provisioned verified freemy.ai sender with separate return-path; no edits to main-domain MX, DNS or existing email routing.
- Preview explicitly read-only; secrets remain Vercel-sensitive. No logs containing emails/tokens. Production cron requires CRON_SECRET. The email receiver acts on a form POST; GET/preview never confirms.
- Provider usage check plus bounded atomic DB rate limits and contact cap; fail closed, no automatic purchases.
- Start next full Beijing calendar day; process three-day half-open periods, no historical backlog, no empty broadcasts. Never repeat an uncertain send; distinguish queued/sent from delivered.

## Tasks
1. Core + read-only provider preflight: tests/newsletter.test.mjs, src/newsletter-core.mjs, api/_newsletter-resend.mjs, api/newsletter-health.mjs. Test strict email normalization, hash/expiry mechanics, provider quota parsers, and dates/work selection; use real protected preview to verify DB read, verified sender and read permissions (no contact mutations).
2. Durable subscription: api/_newsletter-db.mjs and api/newsletter.mjs; create namespaced tables only on protected setup, atomically reserve caps and single-use token, POST confirm before membership change, provider unsubscribe respected. Tests use dependency boundaries for external calls and assert results/state; no live subscriber tests in preview.
3. UI: update src/pages.mjs, assets/style.css, assets/newsletter.mjs, assets/newsletter-confirm.mjs, src/build.mjs; privacy bilingual; optional form only revealed on ready production; same-origin POST, accessible error/status. Test positioning, hidden until ready, no secret or token analytics.
4. Digest: api/newsletter-digest.mjs; production CRON_SECRET, 01:00 UTC once daily, persistent three-day cursor, unique language batches, checked recipient membership, draft ID persisted, uncertain send only reconcile by ID. Test duplicate, no new creations, empty recipients, quota and ambiguous send.
5. Full suite/lint/typecheck/build/SEO/share/learning audits, fresh code review and protected preview, exact tested tree fast-forward main. Production setup is protected; verify status, public bilingual form, cron guards and test recipient opt-in/unsubscribe with user's consent. No automatic bulk send in testing.

## Review focus
- Forged, replayed, expired, unsolicited, or scanner-triggered confirmation; consent only after explicit POST.
- Parallel requests and retry after uncertain provider result; quotas and dedicated segments must stay safe.
- Language switching cannot cause duplicate or unauthorized recipients; provider unsubscribe wins.
- Empty or partially unavailable catalog periods, date boundaries across UTC/Beijing; only actual new reviewed works.
- Preview/shared database and production boundaries, sensitive metadata, SEO, accessibility.

## Release ledger

- Read-only protected Resend/Neon preflight succeeded with the actual project's configuration; both domain tracking flags are off, and `freemy.ai` is the verified sender domain.
- Independent review identified the browser navigation Origin issue and four concurrency/recovery defects. Real Chromium reproduction failed with Origin `null`; explicit CORS-mode same-origin POST plus `connect-src 'self'` now passes. PostgreSQL WASM tests execute the real migration and atomic rollback/lease/activation SQL. Persistent provider lease and dispatch freeze, expired-activation reconciliation and confirmed membership checks prevent repeat or unconsented broadcasts. No API call in local tests sends live mail.
- Ruling: preserve the existing analytics vocabulary `newsletter/email/weekly-picks` for the three-day digest, rather than introduce an unrecognized campaign. No recipient information in UTM.
