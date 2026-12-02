import type { Section } from "./studioModel";

const BRAND_KEYS = ["bgColor", "surfaceColor", "textColor", "accentColor", "buttonBg", "buttonText"] as const;
const SECTION_COLOR_KEYS = ["bgColor", "headingColor", "bodyColor", "btnBg", "btnText", "boxColor", "raisedBoxColor", "lineColor"] as const;

export type ColorAuditFinding = {
  surface: string;
  sectionId: string;
  sectionLabel: string;
  key: string;
  value: string;
  nearest: string;
};

/** Normalizes 3-digit or 6-digit hex color strings to lowercase `#rrggbb`. */
export function normalizeHex(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

/** Collects unique normalized brand palette colors from theme settings and color schemes. */
export function collectBrandPalette(design: any, defaults: any = {}): string[] {
  const seen = new Set<string>();
  const add = (v: unknown) => {
    const hex = normalizeHex(v);
    if (hex) seen.add(hex);
  };
  for (const k of BRAND_KEYS) add(design?.[k] ?? defaults?.[k]);
  for (const s of design?.colorSchemes || []) {
    if (!s || typeof s !== "object") continue;
    for (const k of ["background", "bg", "surface", "text", "accent", "onAccent", "border", "buttonBg", "buttonText", "link"]) {
      add((s as any)[k]);
    }
  }
  if (!seen.size) {
    seen.add("#100f0d");
    seen.add("#faf6ec");
    seen.add("#e8402a");
  }
  return [...seen];
}

/** Finds the closest hex in `palette` by Euclidean RGB distance. */
export function nearestBrandColor(hex: string, palette: string[]): string {
  const norm = normalizeHex(hex);
  if (!norm || !palette.length) return palette[0] || hex;
  if (palette.includes(norm)) return norm;
  const [r1, g1, b1] = hexToRgb(norm);
  let best = palette[0];
  let bestDist = Infinity;
  for (const p of palette) {
    const [r2, g2, b2] = hexToRgb(p);
    const d = (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

function sectionSurfaces(design: any): { surface: string; list: Section[] }[] {
  if (!design || typeof design !== "object") return [];
  const out: { surface: string; list: Section[] }[] = [];
  for (const k of ["sections", "globalSections", "headerSections", "overlaySections"]) {
    if (Array.isArray(design[k])) out.push({ surface: k, list: design[k] });
  }
  for (const [k, v] of Object.entries(design)) {
    if (v && typeof v === "object" && !Array.isArray(v) && Array.isArray((v as any).sections)) {
      out.push({ surface: k, list: (v as any).sections });
    }
  }
  return out;
}

/** Scans all page/group sections for hardcoded hex overrides outside the brand palette. */
export function auditSectionColors(design: any, palette: string[]): ColorAuditFinding[] {
  const set = new Set(palette);
  const findings: ColorAuditFinding[] = [];
  for (const { surface, list } of sectionSurfaces(design)) {
    for (const sec of list) {
      if (!sec?.settings) continue;
      for (const key of SECTION_COLOR_KEYS) {
        const hex = normalizeHex(sec.settings[key]);
        if (hex && !set.has(hex)) {
          findings.push({
            surface,
            sectionId: sec.id,
            sectionLabel: sec.label || sec.type,
            key,
            value: hex,
            nearest: nearestBrandColor(hex, palette),
          });
        }
      }
    }
  }
  return findings;
}

/** Returns a new design with all off-palette section hex colors snapped to the nearest brand color. */
export function snapSectionColorsToBrand(design: any, palette: string[]): any {
  const set = new Set(palette);
  const fixList = (list: Section[]) => {
    let changed = false;
    const nextList = list.map((sec) => {
      if (!sec?.settings) return sec;
      let secChanged = false;
      const nextSettings = { ...sec.settings };
      for (const key of SECTION_COLOR_KEYS) {
        const hex = normalizeHex(sec.settings[key]);
        if (hex && !set.has(hex)) {
          nextSettings[key] = nearestBrandColor(hex, palette);
          secChanged = true;
        }
      }
      if (!secChanged) return sec;
      changed = true;
      return { ...sec, settings: nextSettings };
    });
    return changed ? nextList : list;
  };

  let next = design;
  for (const k of ["sections", "globalSections", "headerSections", "overlaySections"]) {
    if (Array.isArray(design?.[k])) {
      const updated = fixList(design[k]);
      if (updated !== design[k]) next = { ...next, [k]: updated };
    }
  }
  for (const [k, v] of Object.entries(design || {})) {
    if (v && typeof v === "object" && !Array.isArray(v) && Array.isArray((v as any).sections)) {
      const updated = fixList((v as any).sections);
      if (updated !== (v as any).sections) next = { ...next, [k]: { ...(v as any), sections: updated } };
    }
  }
  return next;
}
