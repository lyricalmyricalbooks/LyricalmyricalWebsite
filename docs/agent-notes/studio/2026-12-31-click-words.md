# Click words and change them there (31 December 2026)

New screen: one click on words types in them, and the bar above them changes their look. Old screen: a double-click, same bar.

- `textBridge.ts` runs in the page (`TEXT_TOOLS_SOURCE`, inside `previewBridge.ts`). `wordLook.ts` is what it writes.
- **Three homes** (`wordHome`): a section's words → `settings.wordStyles` (a card's on the card); the shop's own words →
  `design.siteWords`; words that are a whole page region → that region's own `Scale`, `Weight`, `Italic`, `Color`.
- Sizes are steps drawn with `zoom` (`site/wordStyles.ts`), never pixels: headings keep their own size rules on phones. The two
  biggest draw as Large on phones until phones get their own (`phoneSize`, `MobileScale`). An exact region size picked in the panel clears the step.
- Typing happens in a **copy** of the words. React's own nodes wait aside (`heldText`) and go back just before the next redraw.
- The page doesn't redraw while typing: looks are sent alone (`WORD_STYLE_CSS`) into `<style data-fm-words>`.
- One visit is one undo step (`commit`'s `session`). Escape takes the visit's typing back.
- The bar and the colour box stay full size when the page is shown smaller (`lifeSize`), and never cover the words.
- On a phone, typing doesn't open the settings over the page: the bar's **Settings** does.
- A colour that can't be read on the background behind the words isn't offered in the bar.
