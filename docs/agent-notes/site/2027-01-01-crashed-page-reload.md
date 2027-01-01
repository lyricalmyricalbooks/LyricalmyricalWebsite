# A crashed shop page reloads once (1 January 2027)

`ErrorBoundary` reloads a crashed shop page once before it shows the error view (`reloadAfterCrash`, `lib/staleBuild.ts`). It shares the once-a-minute limit with the missing-code reload, so a page that keeps crashing shows the view after one try.

- Never at `/checkout` (a payment may be on its way), in the admin, in a preview or frame, or offline.
- The crash report is kept in the tab and sent by the reloaded page (`keepReportForReload`, `lib/errorReport.ts`): sending it loads App Check first, which takes longer than the page has left.
