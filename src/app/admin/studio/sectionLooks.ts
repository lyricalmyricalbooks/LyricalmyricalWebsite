// The first two choices of a picked section: its colours, as the pictures of "Colours" write them, and "Space around it".
// The colours of whole parts (header, footer, bag) are partColours.ts; both draw with StudioColourChoice.tsx. Pure.
import { contrastRatio, OWN_SCHEME_ID, ownScheme, type OwnColours } from "../../features/site/colorSchemes";
import type { PlaceColours } from "./partColours";

/** Colours given one by one under the section's topics. A picked set replaces them, in the same step, so the pick always shows. */
const BACKGROUNDS = ["bgColor", "sectionBackground", "backgroundColor", "bgGradientFrom", "bgGradientTo"];
const WORDS = ["headingColor", "bodyColor", "textColor", "slideTextColor", "headingGradientFrom", "headingGradientTo"];
const BUTTONS = ["btnBg", "btnText", "accentColor"];
/** "transparent" and nothing are both "no colour of its own". */
const colourOf = (settings: any, keys: string[]): string => keys.map(k => settings?.[k]).find(v => typeof v === "string" && v.trim() && v !== "transparent") || "";
const without = (settings: any, keys: string[]) => Object.fromEntries(keys.filter(k => settings?.[k]).map(k => [k, undefined]));

export const sectionColours = (settings: any): PlaceColours => ({
  scheme: settings?.colorSchemeId || "", own: settings?.ownColours, background: colourOf(settings, BACKGROUNDS), text: colourOf(settings, WORDS),
});
/** What a picked set writes. Three colours of its own stay on the section, so they are one press away after another set was tried. */
export const sectionColourPatch = (settings: any, pick: { scheme: string; own?: OwnColours }): Record<string, any> => ({
  ...without(settings, [...BACKGROUNDS, ...WORDS, ...BUTTONS]), colorSchemeId: pick.scheme || undefined, ...(pick.own && { ownColours: pick.own }),
});

/** Words that were given a colour from the bar on the page keep it on every background: the ones that are now hard to read. */
const wordStyles = (settings: any): any[] => [...Object.values(settings?.wordStyles || {}),
  ...Object.values(settings || {}).flatMap(v => (Array.isArray(v) ? v.flatMap(b => (b && typeof b === "object" ? wordStyles(b) : [])) : []))];
export function lostWords(settings: any): boolean {
  const own = settings?.colorSchemeId === OWN_SCHEME_ID ? ownScheme(settings.ownColours) : null;
  return !!own && wordStyles(settings).some(s => /^#/.test(String(s?.color)) && (contrastRatio(s.color, own.background) ?? 21) < 3);
}
/** The same words in the section's own colour again; their size and style stay. */
export function plainWords(settings: any): Record<string, any> {
  const clean = (styles: any) => Object.fromEntries(Object.entries(styles).map(([key, s]: [string, any]) => { const { color, ...rest } = s || {}; return [key, /^#/.test(String(color)) ? rest : s]; }));
  return Object.fromEntries(Object.entries(settings || {}).flatMap(([k, v]: [string, any]) =>
    k === "wordStyles" && v ? [[k, clean(v)]]
    : Array.isArray(v) && v.some(b => b && typeof b === "object" && wordStyles(b).length) ? [[k, v.map(b => (b && typeof b === "object" ? { ...b, ...plainWords(b) } : b))]] : []));
}

// ── Space around it ───────────────────────────────────────────────────────────────────────────────
const PADDING = ["paddingTop", "paddingBottom", "tabletPaddingTop", "tabletPaddingBottom", "mobilePaddingTop", "mobilePaddingBottom", "spacingStep"] as const;
export const SPACES = [
  { id: "cosy", label: "Cosy", desktop: 24, phone: 20 }, { id: "normal", label: "Normal", desktop: null, phone: null }, { id: "airy", label: "Airy", desktop: 120, phone: 72 },
] as const;
export type SpaceId = (typeof SPACES)[number]["id"];
export const spaceNow = (settings: any): SpaceId => SPACES.find(s => s.desktop !== null && settings?.paddingTop === s.desktop && settings?.paddingBottom === s.desktop)?.id || "normal";
/** The room each section had before Cosy or Airy was tried, which is what Normal goes back to. */
const cameWith = new Map<string, Record<string, any>>();
export function spacePatch(id: string, settings: any, to: SpaceId): Record<string, any> {
  if (spaceNow(settings) === "normal") cameWith.set(id, Object.fromEntries(PADDING.map(k => [k, settings?.[k]])));
  const s = SPACES.find(x => x.id === to)!, none = Object.fromEntries(PADDING.filter(k => settings?.[k] != null).map(k => [k, undefined]));
  return s.desktop === null ? { ...none, ...cameWith.get(id) }
    : { ...none, paddingTop: s.desktop, paddingBottom: s.desktop, mobilePaddingTop: s.phone, mobilePaddingBottom: s.phone };
}
