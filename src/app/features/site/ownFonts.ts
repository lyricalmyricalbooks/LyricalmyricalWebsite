/**
 * The shop's own font files (30 December 2026). A design keeps them in `ownFonts`; a setting
 * uses one by its name, which always ends in " (yours)". The ending is what tells `googleFontHref` not to ask Google for
 * it, in every place that loads a font, without passing the design there. The faces come with StorefrontOverrides.
 */
export type OwnFontFile = { url: string; /** "400", or "100 900" for a file that holds every weight. */ weight: string; italic?: boolean; file?: string };
export type OwnFont = { name: string; files: OwnFontFile[] };

export const OWN_FONT_ENDING = " (yours)";
export const isOwnFont = (name: unknown): boolean => typeof name === "string" && name.endsWith(OWN_FONT_ENDING);

const safeUrl = (url: unknown) => typeof url === "string" && /^(https:\/\/|http:\/\/127\.0\.0\.1:5001\/|blob:)[^\s"'()\\<>;{}]+$/.test(url);
const safeWeight = (w: unknown) => (/^[1-9]\d{0,2}( [1-9]\d{0,2})?$/.test(String(w)) ? String(w) : "400");
const safeName = (name: string) => name.replace(/['"\\;{}<>]/g, "");

/** The fonts a design holds, without anything that couldn't be drawn. */
export function ownFonts(design: any): OwnFont[] {
  if (!Array.isArray(design?.ownFonts)) return [];
  return design.ownFonts.filter((f: any) => isOwnFont(f?.name) && Array.isArray(f.files))
    .map((f: any) => ({ name: f.name, files: f.files.filter((x: any) => safeUrl(x?.url)) })).filter((f: OwnFont) => f.files.length);
}

/** One `@font-face` for each file. Text shows in the stand-in font until the file is there, as Google's do. */
export const ownFontsCss = (design: any): string => ownFonts(design).flatMap(f => f.files.map(x =>
  `@font-face{font-family:'${safeName(f.name)}';src:url("${x.url}");font-weight:${safeWeight(x.weight)};font-style:${x.italic ? "italic" : "normal"};font-display:swap;}`)).join("");
