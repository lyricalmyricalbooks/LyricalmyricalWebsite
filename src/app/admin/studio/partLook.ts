/**
 * Copy look / Paste look between built-in parts. Every part with its own styling (a "region") keeps the
 * same set of settings — colours, type, spacing, borders… — so one part's look can be laid onto another
 * setting by setting. Showing or hiding a part is not part of its look and is never copied.
 */
import { REGION_SUFFIXES, regionKey, regionValue, type RegionDevice } from "../../features/site/storefrontRegions";

export type PartLook = Record<string, unknown>;

const LOOK_SUFFIXES = REGION_SUFFIXES.filter(s => s !== "Visible");
const set = (v: unknown) => v !== undefined && v !== null && v !== "";

/**
 * What the part draws at one screen size: its own values, else the larger screen's, merged across the
 * all-pages and page layers the caller passes. Copying what shows (not one layer) makes a paste match.
 */
export function readPartLook(values: Record<string, unknown> | undefined, id: string, device: RegionDevice): PartLook {
  const look: PartLook = {};
  for (const suffix of LOOK_SUFFIXES) {
    const v = regionValue(values, id, suffix, device);
    if (set(v)) look[suffix] = v;
  }
  return look;
}

/**
 * Every setting to write so the target looks like the copied part, limited to the settings the target has
 * (`targetSuffixes`); settings the copy leaves empty are cleared from the target's own values.
 */
export function pasteLookWrites(look: PartLook, targetId: string, device: RegionDevice, targetSuffixes?: Iterable<string>): { path: string; value: unknown }[] {
  const allowed = targetSuffixes ? new Set(targetSuffixes) : null;
  return LOOK_SUFFIXES.filter(s => !(s === "Scale" && device === "tablet")).filter(s => !allowed || allowed.has(s) || (s === "Padding" && allowed.has("PaddingTop")) || (["Italic", "Scale"].includes(s) && allowed.has("Weight")))
    .map(suffix => ({ path: "regions." + regionKey(targetId, suffix, device), value: set(look[suffix]) ? look[suffix] : undefined }));
}

/** How many of the part's own settings are set at this screen size in one layer (showing/hiding counts too). */
export function partChangedCount(values: Record<string, unknown> | undefined, id: string, device: RegionDevice): number {
  return REGION_SUFFIXES.filter(s => set(values?.[regionKey(id, s, device)])).length;
}
