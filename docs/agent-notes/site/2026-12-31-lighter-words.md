# Shoppers download the shop's words, not Studio's notes about them (31 December 2026)

Every page carried the names and hints Studio shows beside each editable string: about 13 KB (zipped) of the first download.

- `features/site/storeCopySchema.ts`: the strings with their names and hints. Add a new string here. Only the admin and tests import it.
- `features/site/storeWordDefaults.ts`: key → default, from the schema. In a build, `vite.config.ts` › `shopDataOnly` (named `shopWordsOnly` until 2 January 2027, when it took on `extras/regionFeatures.ts` too) works it out once
  and ships the plain list; in dev and tests the same file runs as written.
- `features/site/storeCopy.ts`: `getCopy` and friends, as before.
- `scripts/shopPageScripts.test.ts` fails when a shop page pulls the schema in, or when a default is missing from the built list.

A book page went from 420 KB to 406 KB (limit 420).
