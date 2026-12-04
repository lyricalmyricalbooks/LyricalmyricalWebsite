# Reliability round 1: tell the owner when something quietly stops

**Asked for:** "okay do all 7 rounds" of the reliability plan (`/mnt/project-files/reliability/shop-reliability-plan-2026-12-04.md`), round 1.
**Done means:** an hourly server check notices a stopped service or job, emails the owner once it has lasted an hour, and the admin shows a Connections list and an alert.

## Before starting

- [x] Reviewed `tasks/lessons.md` (admin copy short, calm v4 components, run the driver on visible changes, own release note)
- [x] Read `functions/CLAUDE.md`, `src/app/admin/CLAUDE.md`

## Plan

- [x] 1. `functions/healthWatch.js`: heartbeat wrapper, pure checks, alert email, `runHealthWatch` with injected I/O.
- [x] 2. Heartbeats on every scheduled job (index.js and scheduledJobs.js); `exports.healthWatch` hourly; admin action `healthCheck`.
- [x] 3. PayPal webhook records its last message and last failure (`adminSecrets/paypalWebhookStatus`), like Stripe's.
- [x] 4. Daily sign-in checks: Stripe, PayPal, Shippo, Resend ("not set up" is never a problem).
- [x] 5. Admin: Settings › General › Upkeep › Connections card (Check now, Fix buttons) and a Connections alert.
- [ ] 6. Owner, by hand: a Google Cloud budget alert (Billing › Budgets & alerts) so a billing problem reaches the inbox.

## Verification

- [x] Tests: `functions/healthWatch.test.js`, `src/app/admin/connections.test.ts`; all functions tests pass (92 files).
- [x] Typecheck and lint clean.
- [x] `functions/index.js` loads.
- [x] Screenshots (desktop, phone, night, alert): `/mnt/project-files/reliability/round-1/` with `?sample=overview`.

## Review

The watch reads only small status records and the first 20 queued emails per hour; sign-in checks run about once a day
(hourly while one is failing, so a fix shows quickly). Jobs never recorded yet are not flagged, so the first hours after
deploy stay quiet. Stripe uses `balance.retrieve` and treats a permission refusal as signed in (restricted keys); Resend
treats `restricted_api_key` the same. Not covered: the AI writer and Google Analytics/Search Console (no cheap,
free check; their cards already show their own errors). If the watch itself stops, the card says "Last checked N h ago".
