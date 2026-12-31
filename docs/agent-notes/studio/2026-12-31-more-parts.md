# More parts, chosen by what they do (31 December 2026)

Studio › Add (new screen) asks "What should this part do?" and shows ready designs, drawn by the shop itself. From the Colophon designer.
Nothing on the public website changes until a part is added and published.

- `components/moreParts.tsx` + `styles/more-parts.css`: Photo opening, Big introduction, Band of colour, Lookbook, Team, Where to find your
  books, Table, Question form. Every layout of a part reads the same fields, so words and photos survive a change of layout. A part with
  nothing in it draws nothing for shoppers and a sample in Studio. Helpers shared with the older sections are in `components/sectionKit.tsx`.
- `admin/studio/partDesigns.ts`: what each kind of section is for, its plain name, and its other ready designs (`Type~key` = a section
  plus a few of its own settings). `readySection(id)` turns one into the section that is added. The test fails when a section is missing.
- `admin/studio/StudioAddPart.tsx`: the window. The old screen keeps its side panel (`StudioSectionLibrary.tsx`).
- `features/site/formBuilder.ts`: the owner's questions. Answers are written into an ordinary contact message, so Messages, its email and
  privacy requests cover them with no new rule or server code. Never sends from Studio's preview.
- The Lookbook's button uses the same `quickAddChoice` as the book cards: a book with something to choose opens its page instead.
- The new screen opens on the Shop page when Home is switched off (`homeOff` in `StudioEditor.tsx`), so a new part lands where it shows.
- `ThemeEditorExtensions.tsx` › `partFieldShows` hides a field its layout has no place for; the value stays saved.
