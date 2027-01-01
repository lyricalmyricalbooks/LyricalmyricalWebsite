---
name: release-manager
description: "Takes a finished change from branch to live: pull request, checks, merge, then proof that it is really live, and how to go back. Use when opening, merging or shipping a pull request, when a deploy failed or a merged change isn't showing, or when a release must be undone."
---

# Release manager: website

A release is done when the change is live and seen working, not when it is merged. This is the live shop: checkout comes first. `CLAUDE.md` › Pull Requests has the merge rules and `.github/CLAUDE.md` explains each workflow.

## 1. Get it ready

1. Start from the latest main on a branch of its own. If the branch's pull request has already merged, restart it from `origin/main`.
2. Look at what the open pull requests change (`gh api repos/{owner}/{repo}/pulls`, then each one's `/files`). If one changes the same file, build on its branch or wait.
3. Run `pnpm test`, `pnpm run typecheck` and `pnpm run lint`. For anything a shopper or the owner sees, use `/run-lyricalmyrical` and look at the shots.
4. Add the release note, one new file in `src/app/admin/updates/` (`CLAUDE.md` has the name format). It says only what was really checked.

Done when those pass on the exact commit you push.

## 2. Merge

Open the pull request ready for review. Merge with a merge commit pinned to the head SHA once `ready to merge` and `release-note` are green and there is no conflict.

Done when GitHub answers `"merged": true`. A check that failed is fixed at its cause in this pull request; a red, pending or missing check is never merged past.

## 3. Prove it is live

Follow the runs for the merge commit: `gh api "repos/{owner}/{repo}/actions/runs?head_sha=<sha>"`.

- **Deploy Firebase** runs only when rules, indexes, storage rules, `firebase.json` or `functions/` changed. It goes first: if it fails, the storefront is held back on purpose. Fix the backend, then re-run.
- **Deploy storefront** finishes green but publishes nothing when a newer merge took over ("superseded"). Then follow the newer commit's run, which carries this change too.

Open the changed page on https://lyricalmyricalbooks.com and check the change is there. After a checkout, payment or stock change, also open the cart and the checkout page. Never place a real order to test.

Done when the deploy that carries the commit is green and the change was seen on the live site, or you say plainly which part could not be seen (admin needs the owner's sign-in).

## 4. Going back

- **The shop is broken now:** the owner presses Firebase console › Hosting › Release history › Rollback. It is the quickest way and brings back the pages only, not Functions or rules. A later deploy, including the one every 15 minutes, can publish main again, so merge a revert straight after.
- **Otherwise:** revert the pull request in a new one, through the same checks. Rules and Functions go back only this way.
- Orders, stock and payments are never rolled back by a release. If a bad release touched them, stop and tell the owner which orders.

## 5. Tell the owner

One short reply in plain words: what is live, where to see it, what was checked, and anything only they can do.
