// Page layouts (Studio › a custom page › Page layout). Pure helpers: which layouts exist, and how a page's own
// text (one HTML string from Studio › Pages) is taken apart for them. Drawn by components/PageLayout.tsx.

export type PageLayoutId = "classic" | "poster" | "wide" | "side" | "big" | "index" | "columns" | "quote" | "notes";
export type PageLayoutOption = { id: PageLayoutId; label: string; blurb: string; picture?: boolean };

export const PAGE_LAYOUTS: PageLayoutOption[] = [
  { id: "classic", label: "Classic", blurb: "Title, then text" },
  { id: "poster", label: "Poster", blurb: "Picture beside title and facts", picture: true },
  { id: "wide", label: "Full-width photo", blurb: "Photo edge to edge on top", picture: true },
  { id: "side", label: "Side by side", blurb: "Picture stays, text scrolls", picture: true },
  { id: "big", label: "Big title", blurb: "One giant line, no picture" },
  { id: "index", label: "Index", blurb: "Headings left, text right" },
  { id: "columns", label: "Book columns", blurb: "Large first letter, text in columns" },
  { id: "quote", label: "Big sentence", blurb: "Your opening line, very large" },
  { id: "notes", label: "Margin notes", blurb: "Details in small beside the text" },
];

/** The layout a Page content section asks for; anything unset or unknown is Classic (how every page looked before). */
export const pageLayout = (settings: any): PageLayoutOption =>
  PAGE_LAYOUTS.find((l) => l.id === settings?.pageLayout) || PAGE_LAYOUTS[0];

/** Length of the longest word: the Big title (and every other layout title) is sized so that word fits its column. */
export const longestWord = (title: string): number =>
  Math.max(1, ...String(title || "").split(/[\s-]+/).map((w) => [...w].length));

const IMG = /<img\b[^>]*>/gi;
const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
};
const plain = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** The picture a layout shows: the one chosen for it, else the first picture in the page's own text. That picture is
 *  taken out of the text (with the paragraph or link it leaves empty) so it never shows twice. */
export function leadPicture(body: string, chosen?: string): { src: string; alt: string; body: string } {
  const html = String(body || "");
  const tags = [...html.matchAll(IMG)];
  const hit = chosen ? tags.find((t) => plain(attr(t[0], "src")) === chosen) : tags.find((t) => attr(t[0], "src"));
  if (!hit) return { src: chosen || "", alt: "", body: html };
  const MARK = "\u0000";
  let out = html.slice(0, hit.index) + MARK + html.slice(hit.index! + hit[0].length);
  const wrapper = /<(p|a|strong|em|b|i|u|span|figure|div)\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*\u0000(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>/i;
  while (wrapper.test(out)) out = out.replace(wrapper, MARK);
  return { src: plain(attr(hit[0], "src")), alt: plain(attr(hit[0], "alt")), body: out.replace(MARK, "") };
}

const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const EDGE = /^(?:\s|&nbsp;|<hr\b[^>]*>|<(p|h[1-6])\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>)+/i;
const TAIL = /(?:\s|&nbsp;|<hr\b[^>]*>|<(p|h[1-6])\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>)+$/i;
/** Lines and empty paragraphs at a row's edges would double up with the row's own hairline and spacing. */
const trimEdges = (html: string) => html.replace(EDGE, "").replace(TAIL, "");

export type PageRow = { heading: string; body: string };

/** The page's text as Index rows: each main heading (H2, or H3 / H1 where the page has no H2) starts a row and holds
 *  everything up to the next. Only headings that aren't inside another element count. Text before the first is `lead`. */
export function indexRows(body: string): { lead: string; rows: PageRow[] } {
  const html = String(body || "");
  const found: { level: string; start: number; end: number }[] = [];
  let depth = 0, open: { level: string; start: number } | null = null;
  for (const t of html.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)\b[^>]*?(\/?)>/gi)) {
    const [tag, close, name, selfClosed] = t;
    if (!name || VOID.test(name) || selfClosed) continue;
    if (close) {
      depth = Math.max(0, depth - 1);
      if (open && depth === 0) {
        const end = t.index! + tag.length;
        // A heading with no words in it (a stray blank line in the editor) is not a row.
        if (html.slice(open.start, end).replace(/<[^>]+>|&nbsp;|\s/g, "")) found.push({ ...open, end });
        open = null;
      }
    } else {
      if (depth === 0 && /^h[123]$/i.test(name)) open = { level: name.toLowerCase(), start: t.index! };
      depth++;
    }
  }
  const level = ["h2", "h3", "h1"].find((l) => found.some((f) => f.level === l));
  const heads = found.filter((f) => f.level === level);
  if (!heads.length) return { lead: html, rows: [] };
  return {
    lead: trimEdges(html.slice(0, heads[0].start)),
    rows: heads.map((h, i) => ({ heading: html.slice(h.start, h.end), body: trimEdges(html.slice(h.end, heads[i + 1]?.start ?? html.length)) })),
  };
}

/** Which Page content settings do something in the chosen layout (Studio hides the rest). */
const CLASSIC_ONLY = ["titleSize", "titleSizePx", "titleSizePxMobile", "align", "ruleSpacing"];
const PICTURE_ONLY = ["layoutImage", "layoutImageAlt", "layoutImageShape"];
export function pageFieldShows(key: string, settings: any): boolean {
  const l = pageLayout(settings);
  if (CLASSIC_ONLY.includes(key)) return l.id === "classic";
  if (key === "layoutTitleScale") return l.id !== "classic";
  if (PICTURE_ONLY.includes(key)) return !!l.picture;
  if (["showRule", "ruleColor", "ruleWidth"].includes(key)) return l.id !== "notes"; // its line stands beside the notes
  if (key === "textMeasure" || key === "textWidthPx") return l.id !== "columns"; // the columns fill the page
  if (key === "layoutImageSide") return l.id === "poster" || l.id === "side";
  return true;
}
