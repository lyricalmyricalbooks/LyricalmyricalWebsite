# Shared rules (one copy for the shop and the server)

A rule the browser and the Functions must agree on lives here once, in TypeScript. What each file covers, and how the older ones moved: `docs/agent-notes/functions/2027-01-01-shared-rules.md`.

- After changing a file here, run `pnpm run build:shared` and commit both copies. Never edit `functions/shared/` by hand (`scripts/sharedRules.test.ts` fails on a stale copy).
- A shared file is pure (no Firebase, page or network) and imports only files in this folder (`./name`).
- The shop imports it directly or through a re-export in `features/site/`; the server uses `require("./shared/<name>")`.
- Moving a rule here: merge both copies with the same behaviour, point both sides at it, delete the old server file, and keep the old parity test's cases running against the generated copy.
- `features/site/merchantFeed.mjs` keeps its own small copy of the pre-order date check, because plain Node scripts can't import TypeScript (`merchantFeed.test.ts` guards it).
- **Requests:** describe a new admin request with a schema from `edge.ts` (examples: `orderActions.ts`, `giftCardActions.ts`). The server reads it with `readBody(req, res, schema)` before touching a record, and the admin builds it with `satisfies`. Friendly business checks stay in the handler.
- **Records:** type admin code with `OrderRecord` and `BookRecord` (`records.ts`), not `Record<string, any>`. A discount's stored shape is `discountRecord.ts`.
