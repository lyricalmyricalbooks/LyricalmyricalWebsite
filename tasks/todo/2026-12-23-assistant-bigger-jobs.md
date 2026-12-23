# Assistant: bigger jobs in one go, and the daily match check

**Asked for:** steps 5 and 6 of the approved plan ("You ask once. It lays out every step across both apps, and you say yes to each step or to all of them").
**Done means:** six jobs and the match check can be asked for in either app, each ends in drafts and prepared changes only, every part has its own yes, no and Undo.

## Plan

- [x] 1. The facts and sums, without an AI (`assistantJobMath.js`), and the jobs built on them (`assistantJobs.js`)
- [x] 2. What the two apps disagree on (`assistantMatch.js`), in the morning note and as a job
- [x] 3. The AI only picks the job and passes on what the owner said (`plan_job`); buttons plan without an AI
- [x] 4. Requests to the inventory app can carry a packing list and a draft
- [x] 5. The plan card: rows whose numbers can be changed, steps, drafts to copy, yes to all
- [x] 6. The same jobs asked from the inventory app, over the link
- [x] 7. Practice questions, guides, contract, release note, screens on phone, desktop and at night
- [x] 8. After deploy: practice passes live, one of each job read against real records

## Review

- All seven jobs run on made-up records in both directions; a part that is refused is named and never stops the others.
- The card was looked at on desktop, phone and at night, with a number changed and with yes to both. Planning again is covered by tests.
- The nine new practice questions have only met the live AI after the deploy: the practice sits them by itself (step 8).
- The inventory app's own screens for this come in its next change; until then a request without them still reads as plain words.
- Live on 23 December: the practice passed 76 of 76, and restock, order problems, shops, month end and the match check were each read against the real records (the fair and new-book jobs were not run live). The match check found 5 names and authors that differ.
- The inventory app can now ask what became of a plan's parts (`parts` in the link contract).
