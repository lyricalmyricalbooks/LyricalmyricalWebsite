// A colour for each shop category (the Boxes and Tabs headers): four in turn, the owner's own or soft ones from the accent. Pure.
import { contrastRatio, parseColor, readableOn } from "./colorSchemes";

type RGB = [number, number, number];
const clean = (value: unknown) => String(value ?? "").replace(/[;{}<>]/g, "").trim();
const hex = (rgb: RGB) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

function toHsl([r, g, b]: RGB): RGB {
  const [x, y, z] = [r / 255, g / 255, b / 255], most = Math.max(x, y, z), least = Math.min(x, y, z), light = (most + least) / 2, d = most - least;
  if (!d) return [0, 0, light];
  const hue = most === x ? (y - z) / d + (y < z ? 6 : 0) : most === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [hue * 60, d / (1 - Math.abs(2 * light - 1)), light];
}
function fromHsl([h, s, l]: RGB): RGB {
  const a = s * Math.min(l, 1 - l), at = (n: number) => { const k = (n + ((h % 360) + 360) / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return [at(0), at(8), at(4)];
}

/** The four colours the categories take in turn. Without the owner's own they are soft ones a quarter turn apart, from the shop's accent. */
export function categoryColours(design: any): string[] {
  const d = design || {}, accent = parseColor(d.primaryColor), hue = accent ? toHsl(accent)[0] : 24;
  return [d.categoryColor1, d.categoryColor2, d.categoryColor3, d.categoryColor4].map((own, i) => clean(own) || hex(fromHsl([hue + i * 90, 0.72, 0.8])));
}

/** Words on one of them: the shop's own text colour while it reads there, else the darker or lighter of black and white. */
export function inkOn(colour: string, design: any): string {
  const own = clean(design?.textColor);
  return own && (contrastRatio(own, colour) ?? 0) >= 4.5 ? own : readableOn(colour);
}

const nameOf = (c: any): string => String((typeof c === "string" ? c : c?.name) ?? "").trim();
/** The categories that have a colour of their own: the top ones, in the shop's order. */
export const colouredCategories = (design: any): any[] => ((design?.categories || []) as any[]).filter((c) => nameOf(c) && nameOf(c) !== "ALL" && !(c as any)?.parentId);

/** Which of the four colours a category has. One inside another has its parent's. */
export function categoryColourAt(design: any, category: any): number {
  const all = (design?.categories || []) as any[], name = nameOf(category).toLowerCase();
  const found = all.find((c) => nameOf(c).toLowerCase() === name);
  const top = found?.parentId ? all.find((c) => c?.id === found.parentId) ?? found : found;
  return colouredCategories(design).indexOf(top) % 4;
}
