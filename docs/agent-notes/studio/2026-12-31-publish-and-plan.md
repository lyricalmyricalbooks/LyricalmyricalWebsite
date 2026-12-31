# Publish shows before and after, Plan changes is a calendar, and the page follows as you drag (31 December 2026)

From Colophon's designer. The new screen only; the old screen keeps its own Publish window and Schedule dialog.

- **Publish** (`StudioPublish.tsx`): two pictures (what shoppers see now, after publishing), a check, and the changes in a few words
  (`publishWords.ts`). Every change with its Undo and the version's name are in one fold. The check (`publishCheck.ts`) looks at the
  pages the changes touch, on a computer and a phone, on the live design and the draft, and names only what the draft makes worse. It never
  blocks Publish. A draft is not saved by itself while this window is open.
- **Plan changes** (`StudioPlan.tsx`, `planCalendar.ts`): a month of planned looks; drag across days to plan one, click a day to see the
  website on it, Look around to walk through it. Same `themeSchedule` entries as before, applied only by the server; a plan that has
  started can only have its end moved (`changeThemeSchedule`). Times are Toronto time.
- **Speed.** `previewPace.ts` redraws at once, then rests as long as the redraw took. It replaced a 100 ms wait for a pause, which meant the
  page stood still for a whole drag. Books, pages and settings are copied once per list (`buildPreviewState`), and a snapshot is handed to
  the frame once (`deliverPreviewState`), so a colour change no longer rebuilds the shop's books.
- **Opening.** The editor's code and the draft come side by side (`fetchDesigner.ts`, `openWorkspaceSoon`), asked for while the Design page is
  read and as the pointer arrives. An early draft is used once, for three seconds at most, and dropped by any save.
- Left out on purpose: Colophon's Try it first (two looks to compare on shoppers). Only if the owner asks.
