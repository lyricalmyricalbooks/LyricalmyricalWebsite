import type { AppUpdate } from "../appUpdates";

export default {
  id: "artist-press-links",
  date: "2026-12-01",
  title: "Artist pages list the press about their books",
  summary: "Each artist page now has an \"In the press\" list beside their website, built from the \"Press:\" line at the top of their book descriptions (Ian Willms' page shows Maclean's, Musée and Slate). Google's summary of an artist page also keeps the start of their bio instead of dropping it, so a search for the artist's name shows who they are and which book you publish. The heading's words are in Studio › Text & labels.",
  links: [{ label: "Open Catalog", tab: "catalog" }],
} satisfies AppUpdate;
