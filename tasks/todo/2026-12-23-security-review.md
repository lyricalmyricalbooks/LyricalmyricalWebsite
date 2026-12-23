# Security review of the live website (23 December 2026)

Julian: "make my personal website and inventory app rock solid from hacking".

- [x] Try the live site as a stranger: every private collection, the stored files, public settings
- [x] Read payments, refunds, gift cards, downloads, order tracking, webhooks, the Assistant and the email paths
- [x] Saved bags: only an unguessable id can open, make or change one (`firestore.rules`)
- [x] Headers on every page: small Content-Security-Policy and Permissions-Policy
- [x] GitHub checks and the deploy run with read-only access to the repository
- [x] Rules emulator checks, Hosting checks, tests

## Review

No way in was found. These are extra layers. Left out on purpose:

- A script list in the Content-Security-Policy: Studio's custom code, Stripe, PayPal and analytics load scripts of their own.
- Cross-Origin-Opener-Policy: Google sign-in and the inventory app's link to the admin window rely on popups.
- `payment` in Permissions-Policy: Apple Pay and Google Pay need it.
- App Check enforcement: still watching only, the owner decides when to switch it on.
