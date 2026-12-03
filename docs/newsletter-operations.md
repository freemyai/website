# Freemy email updates

## Configuration and activation

The installed Vercel Marketplace Resend resource is on the Free plan. The provisioned sender is `updates@freemy.ai`; its domain is verified, with open/click tracking disabled. Existing MX, reply/contact mailbox routing and nameservers are not changed. The actual preview preflight verified Neon connectivity, sender, quota read and segment-read authority on 2026-12-03. Never paste or pull the production integration secrets locally.

Production requires sensitive variables `NEWS_RESEND_API_KEY`, `NEWS_RESEND_EMAIL_DOMAIN`, `DATABASE_URL`, `CRON_SECRET`, `FREEMY_NEWSLETTER_HASH_SECRET`. The cron and rate-hash secrets are production-only. Preview has the existing provider keys, but the code only performs a narrowly scoped, read-only preflight there; no production-list mutations or mail. In production the form remains hidden until protected initialization creates the dedicated schema and two empty language segments successfully.

The authorized Vercel Cron calls `/api/newsletter-digest/` once daily at 01:00 UTC (09:00 Asia/Shanghai). A protected invocation initializes the schema and two dedicated groups; it sends nothing on initialization. The first period begins on the next complete Beijing calendar date. The three-day half-open period uses the gallery's `added_at`, with at most eight eligible newly added artworks. No new creations or no consented recipients means no broadcast. The service does not backfill the historic catalog.

## Consent and cost safeguards

- A public request is not consent: a single-use, hashed, 48-hour token travels in the email link fragment and is applied only by the recipient's explicit same-origin confirmation POST. No analytics on confirmation page; no raw token, email or IP in logs. Rate-limit identifiers use a separate secret; expired pending requests are cleaned.
- Atomic database rate limits cap 60 confirmation attempts/day, 1800/month and narrower IP/email limits. A serialized provider-operation lease avoids overlapping quota checks/writes. Resend's current usage endpoint is checked against stricter-than-free limits (80 transactional emails/day, 2500/month, fewer than 900 contacts at enrollment; no broadcast above 900 contacts). Invalid or exhausted quota fails closed.
- Only an explicitly confirmed subscriber can enter one of the two dedicated segments. Never import lists or manually add contacts to these segments. Provider unsubscribe is authoritative. Every broadcast includes the provider-managed unsubscribe placeholder. An interrupted activation is reconciled by inspecting existing provider membership; no automatic new opt-in on recovery. A mismatched active contact not backed by local consent blocks a broadcast.
- Both language audiences are frozen while a period is being dispatched. An explicit confirmation attempted while the provider is still queuing a digest remains unconsumed; the user can retry. A subsequent authorized check of the same broadcast IDs can release the freeze as soon as both have completed. No new send is attempted on uncertain outcomes.

## Delivery and monitoring

The DB has a unique (period_start, language) batch and records the validated content fingerprint. A provider draft ID is saved before the single send call. A changed or ambiguous draft pauses; a crashed/timeout send only reconciles that exact ID. Acknowledged/queued is not proof that individual messages have been delivered. After both language batches have settled, the period cursor advances. On failures inspect the same broadcast in the Resend dashboard, do not duplicate or recreate it; reconcile deliberately after reviewing the evidence.

An authorized GET to `/api/newsletter-digest/?op=report` returns aggregate counts and the latest confirmation delivery state, without any contact addresses, IDs or tokens. Authorization uses the same protected internal Cron credential. Ordinary users see only a readiness flag. For test messages use an explicitly consenting recipient; never send a test to the public lists.

Emergency pause: set `FREEMY_NEWSLETTER_DISABLED=1` for Production and redeploy; the signup hides and scheduled sending is disabled. Leave provider contact preferences, confirmed consent, and recorded batch IDs intact. Resume only after checking the provider state and cost. The desktop curation automation does not send mail or manage subscriber lists.
