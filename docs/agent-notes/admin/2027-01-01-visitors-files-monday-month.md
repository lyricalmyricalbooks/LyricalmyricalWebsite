# Downloads, the Monday email and the month report (stage 6 of the analytics plan)

- **The Monday email** (`functions/weeklySummary.js`) opens with who came by and what was bought, then one "Worth doing" with a button. People are Google's when `readPeople` (`googleAnalytics.js`) can answer for both periods, else the shop's own count for both: never one of each.
- **"Worth doing" words** are in `src/shared/visitWords.ts`, so the email and Visitors say the same thing. The email only uses what the shop counts itself (payments, delivery, books).
- **The month report** is the weekly PDF's code (`weeklyPdf.js`) given a whole month (`monthPeriod`). It goes with the first Monday email of a month (`isMonthReportDay`). If it can't be made, the email still goes.
- **On demand:** Visitors › Download, admin action `monthReport` (body in `src/shared/monthReport.ts`): ended months only, the last three offered.
- **Spreadsheets** (`overview/visitorFiles.ts`) hold what the open sub tab shows. Counts only, never a name or an email address, and every cell goes through `csvCell`. An empty table isn't offered.
- **Today** has one card with who came by and the top "Worth doing", on desktop and phone.
- The PDF has the admin's look. The email keeps the shop's own email layout (`emailTheme.js`).
- **Shared files only the admin uses** are listed in `vite.config.ts` › `admin-shared`. Add a new one there: shared by the computer and phone screens, it otherwise lands in what every book page downloads (`scripts/shopPageScripts.test.ts` holds the limit).
