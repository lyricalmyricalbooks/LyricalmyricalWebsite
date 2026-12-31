// Colour maths and memory behind the one colour picker (StudioColour.tsx).
import { parseColor } from "../../features/site/colorSchemes";

/** Hue 0-360, saturation and brightness 0-1. */
export type Hsv = { h: number; s: number; v: number };

export function toHsv(colour: unknown): Hsv | null {
  const rgb = parseColor(colour);
  if (!rgb) return null;
  const [r, g, b] = rgb.map(x => x / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max ? d / max : 0, v: max };
}

export function toHexColour({ h, s, v }: Hsv): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0"); };
  return `#${f(5)}${f(3)}${f(1)}`;
}

/** "abc", "#ABC" or "#aabbcc" typed by hand, as a full code. Anything else is not a colour code yet. */
export function typedColour(text: string): string | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!m) return null;
  const hex = m[1].toLowerCase();
  return `#${hex.length === 3 ? [...hex].map(x => x + x).join("") : hex}`;
}

/** The colours a website is made of, each once: page, words, accent, buttons, then its colour sets. */
export function websiteColours(design: any, schemes: any[] = []): string[] {
  const all = [design?.backgroundColor, design?.textColor, design?.primaryColor, design?.buttonColor,
    ...schemes.flatMap(s => [s?.background, s?.text, s?.accent, s?.buttonBg])];
  return [...new Set(all.map(c => { const hsv = toHsv(c); return hsv && toHexColour(hsv); }).filter((c): c is string => !!c))].slice(0, 8);
}

const KEY = "studio-last-colours";
export function lastColours(): string[] {
  try { const list = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(list) ? list.map(c => typedColour(String(c))).filter((c): c is string => !!c).slice(0, 8) : []; } catch { return []; }
}
export function rememberColour(colour: string) {
  const c = typedColour(colour);
  if (!c) return;
  try { localStorage.setItem(KEY, JSON.stringify([c, ...lastColours().filter(x => x !== c)].slice(0, 8))); } catch { /* private window: nothing to remember with */ }
}
