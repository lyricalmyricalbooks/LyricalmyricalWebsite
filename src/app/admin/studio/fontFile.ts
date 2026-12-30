// Reading a font file the owner adds (30 December 2026): its name, how bold it is and whether it is slanted, so they never have to
// say. TTF, OTF and WOFF files say it themselves; a WOFF2 file is packed in a way a page can't open, so its file name does.
import { isOwnFont, OWN_FONT_ENDING, type OwnFont, type OwnFontFile } from "../../features/site/ownFonts";

export const FONT_ACCEPT = ".woff2,.woff,.ttf,.otf";
export const MAX_FONT_BYTES = 2 * 1024 * 1024;
export type FontFacts = { family: string; weight: string; italic: boolean };

/** Said as it is when it reaches the owner. */
export class FontProblem extends Error {}

export const WEIGHT_NAMES: [string, string][] = [["100", "Thin"], ["200", "Extra light"], ["300", "Light"], ["400", "Regular"], ["500", "Medium"], ["600", "Semi bold"], ["700", "Bold"], ["800", "Extra bold"], ["900", "Black"]];
const WORDS: [RegExp, string][] = [
  [/(extra|ultra)[\s_-]*light/i, "200"], [/(semi|demi)[\s_-]*bold/i, "600"], [/(extra|ultra)[\s_-]*bold/i, "800"],
  [/hairline|thin/i, "100"], [/light/i, "300"], [/medium/i, "500"], [/black|heavy/i, "900"], [/bold/i, "700"],
];

export const weightName = (weight: string, italic = false) => {
  const name = weight.includes(" ") ? "Every weight" : WEIGHT_NAMES.find(([w]) => w === weight)?.[1] || `Weight ${weight}`;
  return italic ? (weight === "400" ? "Italic" : `${name} italic`) : name;
};

/** "BrandonGrotesque-BoldItalic.woff2" → Brandon Grotesque, 700, italic. */
export function factsFromName(fileName: string): FontFacts {
  const base = fileName.replace(/\.[a-z0-9]+$/i, "");
  const cut = base.search(/[-_](?=[^-_]*(extra|ultra|semi|demi|thin|hairline|light|regular|book|roman|medium|bold|black|heavy|italic|oblique|variable))/i);
  const family = (cut > 0 ? base.slice(0, cut) : base).replace(/[-_]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();
  const style = cut > 0 ? base.slice(cut) : base;
  const every = /variable|\bVF\b|\[wght/i.test(base);
  return { family: family || "My font", weight: every ? "100 900" : WORDS.find(([re]) => re.test(style))?.[1] || "400", italic: /italic|oblique/i.test(style) };
}

const tag = (v: DataView, at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));

async function unpack(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The tables this needs, from a TTF/OTF or a WOFF; null for any other kind of file. */
async function readTables(buffer: ArrayBuffer): Promise<Record<string, DataView> | null> {
  const v = new DataView(buffer);
  if (buffer.byteLength < 12) return null;
  const kind = tag(v, 0), woff = kind === "wOFF";
  if (!woff && kind !== "OTTO" && kind !== "true" && v.getUint32(0) !== 0x00010000) return null;
  const out: Record<string, DataView> = {}, count = v.getUint16(woff ? 12 : 4);
  for (let i = 0; i < count; i++) {
    const at = woff ? 44 + i * 20 : 12 + i * 16, name = tag(v, at);
    if (!["name", "OS/2", "fvar"].includes(name)) continue;
    const start = v.getUint32(at + (woff ? 4 : 8)), size = v.getUint32(at + (woff ? 8 : 12));
    const raw = new Uint8Array(buffer, start, size);
    const whole = woff && size < v.getUint32(at + 12) ? await unpack(raw) : raw;
    out[name] = new DataView(whole.buffer, whole.byteOffset, whole.byteLength);
  }
  return out;
}

/** The family's name: the one all its weights share (16), else the plain one (1). */
function familyIn(v: DataView): string {
  const count = v.getUint16(2), text = v.getUint16(4), found: Record<number, string> = {};
  for (let i = 0; i < count; i++) {
    const at = 6 + i * 12, platform = v.getUint16(at), id = v.getUint16(at + 6);
    if ((id !== 1 && id !== 16) || (platform !== 3 && platform !== 1) || (found[id] && platform !== 3)) continue;
    const length = v.getUint16(at + 8), start = text + v.getUint16(at + 10);
    let name = "";
    if (platform === 3) for (let k = 0; k + 1 < length; k += 2) name += String.fromCharCode(v.getUint16(start + k));
    else for (let k = 0; k < length; k++) name += String.fromCharCode(v.getUint8(start + k));
    found[id] = name.trim();
  }
  return found[16] || found[1] || "";
}

/** What a font file says about itself, its file name filling in the rest. */
export async function readFontFacts(buffer: ArrayBuffer, fileName: string): Promise<FontFacts> {
  const facts = factsFromName(fileName);
  try {
    const tables = await readTables(buffer);
    if (!tables) return facts;
    if (tables.name) facts.family = familyIn(tables.name) || facts.family;
    const os2 = tables["OS/2"];
    if (os2) {
      facts.weight = String(Math.max(1, Math.min(999, Math.round(os2.getUint16(4) / 100) * 100 || 400)));
      facts.italic = (os2.getUint16(62) & 1) === 1;
    }
    const fvar = tables.fvar;
    if (fvar) {
      const axes = fvar.getUint16(4), count = fvar.getUint16(8), size = fvar.getUint16(10);
      for (let i = 0; i < count; i++) {
        const at = axes + i * size;
        if (tag(fvar, at) === "wght") facts.weight = `${Math.max(1, Math.round(fvar.getInt32(at + 4) / 65536))} ${Math.min(999, Math.round(fvar.getInt32(at + 12) / 65536))}`;
      }
    }
  } catch { /* a half-readable file: its name has to do, and the browser says below whether it draws */ }
  return facts;
}

/** Checks a file and reads it. Refuses, in words for the owner, what the shop couldn't show. */
export async function openFontFile(file: File): Promise<FontFacts> {
  if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) throw new FontProblem(`${file.name} isn't a font file. Font files end in .woff2, .woff, .ttf or .otf.`);
  if (file.size > MAX_FONT_BYTES) throw new FontProblem(`${file.name} is too big: shoppers would wait for it on every visit. Use its .woff2 version, or one under 2 MB.`);
  const buffer = await file.arrayBuffer();
  if (typeof FontFace !== "undefined") {
    try { await new FontFace("own-font-check", buffer.slice(0)).load(); } catch { throw new FontProblem(`${file.name} can't be opened as a font. Download it again from where you got it.`); }
  }
  return readFontFacts(buffer, file.name);
}

const cleanFamily = (family: string) => family.replace(/['"\\;{}<>()]/g, "").replace(/\s+/g, " ").trim().slice(0, 40) || "My font";

/** Adds files to the design's fonts: a file joins the font of its name, and takes the place of the same weight. */
export function addFontFiles(design: any, added: (FontFacts & { url: string; file: string })[]): any {
  const fonts: OwnFont[] = (Array.isArray(design?.ownFonts) ? design.ownFonts : []).map((f: OwnFont) => ({ ...f, files: [...f.files] }));
  for (const a of added) {
    const name = cleanFamily(a.family) + OWN_FONT_ENDING;
    let font = fonts.find(f => f.name === name);
    if (!font) fonts.push(font = { name, files: [] });
    const next: OwnFontFile = { url: a.url, weight: a.weight, file: a.file, ...(a.italic ? { italic: true } : {}) };
    font.files = [...font.files.filter(f => f.weight !== a.weight || !!f.italic !== a.italic), next].sort((x, y) => parseInt(x.weight, 10) - parseInt(y.weight, 10) || Number(!!x.italic) - Number(!!y.italic));
  }
  return { ...design, ownFonts: fonts };
}

/** Takes a font away, and off everything that used it: those go back to the website's own font. */
export function removeOwnFont(design: any, name: string): any {
  const clear = (v: any): any => {
    if (Array.isArray(v)) { const next = v.map(clear); return next.some((x, i) => x !== v[i]) ? next : v; }
    if (!v || typeof v !== "object") return v;
    let out = v;
    for (const [k, x] of Object.entries(v)) {
      if (k === "ownFonts") continue;
      const next = x === name ? undefined : clear(x);
      if (next === x) continue;
      if (out === v) out = { ...v };
      if (next === undefined) delete out[k]; else out[k] = next;
    }
    return out;
  };
  const out = { ...clear(design) }, left = (design?.ownFonts || []).filter((f: OwnFont) => f.name !== name);
  // The website's own letters come back, not the platform's plain ones.
  for (const k of ["headingFont", "bodyFont", "font"]) if (design?.[k] === name && design?.themeBase?.look?.[k]) out[k] = design.themeBase.look[k];
  if (left.length) out.ownFonts = left; else delete out.ownFonts;
  return out;
}

/** The weight a font really has that is closest to the one asked for, so a browser never fattens letters by itself. */
export function closestWeight(font: OwnFont, wanted: number): number {
  const upright = font.files.filter(f => !f.italic), files = upright.length ? upright : font.files;
  let best = wanted, gap = Infinity;
  for (const f of files) {
    const [low, high = low] = f.weight.split(" ").map(Number);
    const near = Math.min(high, Math.max(low, wanted));
    if (Math.abs(near - wanted) < gap) { gap = Math.abs(near - wanted); best = near; }
  }
  return Math.round(best / 100) * 100 || 400;
}

/** A font setting's choices with the shop's own fonts first. Any other setting's come back as they were. */
export function withOwnFonts<T extends { value: string; label: string }>(key: string, options: T[], fonts: OwnFont[]): T[] {
  if (!fonts.length || !/font(Override)?$/i.test(key)) return options;
  const own = fonts.map(f => ({ value: f.name, label: f.name })) as T[], blank = options.filter(o => !o.value), rest = options.filter(o => o.value && !isOwnFont(o.value));
  return [...blank, ...own, ...rest];
}
