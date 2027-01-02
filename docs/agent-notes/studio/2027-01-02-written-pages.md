# Parts and layouts for written pages (2 January 2027)

First of three steps of the owner's "six new page tools" (samples: https://claude.ai/artifact/5gsgWu7kv8ue2CiXUxzydb).

- `components/storyParts.tsx` + `styles/story-parts.css`: Dates on a line, Big steps, Story. They share `Part` and `PartHead` with
  `moreParts.tsx`. `--part-mark` is the colour that picks things out: the part's own, else the colour of the shop's buttons (the owner's accent
  colour is a grey, so it picks nothing out).
- `features/site/partDates.ts` reads the last day the owner's own words cover ("May / June 2027"). Without a year nothing is marked; never guess one.
- Three page layouts more (`pageLayouts.ts`): Book columns, Big sentence (the page's Opening line) and Margin notes (its facts). They need no
  settings of their own, so a written page can take one without moving its words.
- `HTML_WORDS` (`sectionKit.tsx`) is how words written in the editor look; the page's text and Story both use it.
- Formatted text and Story are one layout family (`partLayouts.ts`), so text already on a page can become a story.
