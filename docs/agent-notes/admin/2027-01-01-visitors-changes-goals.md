# Visitors › Changes, goals, heads-ups and slow pages (stage 5 of the analytics plan)

- **The diary:** `functions/shopDiary.js`, called by the triggers that already watch books and shipping profiles, writes `shopChanges/<Toronto day>_<thing>_<kind>`. One entry a day for each thing and kind; a part put back the same day stays with `was` equal to `now` (so a save that arrives late still lands right) and `cleanDiary` leaves it out. Published books only. It never throws: the catalogue file matters more. Admin reads, nobody writes from a browser.
- **A dated sale** starts and ends with nobody saving the book, so `saleDays` reads those two days from its dates. When the sale is taken off or changed, the server writes them down (`pastSaleDays`).
- **Verdict** (`visitorChanges.ts`, `judge`): 14 days each side, the day itself in neither, set against how the rest of the shop did in the same days. Under eight in all is "Too few to say". Days nobody counted show no figures.
- **Goals:** `adminPrefs/visitorGoals`. Until set, the sales goal is the board's Month goal. "Visits" is the shop's own count, because Google's people can't be added up day by day. The landing range is what the month ends in about four times out of five, from the last eight weeks.
- **Heads-ups** (`headsUps.ts`): worked out when the admin opens, from the last nine weeks whatever days are picked. Admin only, never emailed (the owner's approved plan). A count that stopped is the health check's to say.
- **Slow pages:** `analytics/<day>.pageSpeed`, `<page>:<g|o|p>:<left|on>`, one a session, sent as they leave. "Left" means the visit first went away without opening a second page. Public pages only.
- `?heads=1` on the screenshot shop shows the heads-ups.
