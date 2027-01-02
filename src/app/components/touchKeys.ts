// Which parts use a finishing touch. Small and always there, so the touches themselves (finishingTouches.ts) are downloaded, with
// the shop's data, only by a shop that uses one (features/site/frameShapes.ts).
const KEYS = ["edgeShape", "titleLook", "dotGround", "photoTouch", "photoFrame", "photoHang", "overlapAbove"];
export const usesTouch = (section: any): boolean => KEYS.some(k => section?.settings?.[k]);

export const hasStickers = (section: any): boolean => Array.isArray(section?.settings?.stickers) && section.settings.stickers.length > 0;

/** The same for a whole design: every list of parts in it, on the pages and around them. */
export function designUses(look: any, uses: (section: any) => boolean, depth = 0): boolean {
  if (!look || typeof look !== "object" || depth > 3) return false;
  return Object.entries(look).some(([key, v]) => Array.isArray(v) ? (/sections$/i.test(key) || depth > 0) && v.some(uses) : designUses(v, uses, depth + 1));
}

/** The photo stands free on the part's own colour, so it can hang over the next part. */
export const canHang = (type: string): boolean => type === "ImageWithTextSection";

export const HALFTONE_HEIGHT = 56;
/** Rows of dots growing downward in a 14 by 56 tile. The footer is drawn in them; a part's dotted edge is cut out by them (finishingTouches.ts). */
export const HALFTONE_DOTS = (() => {
  let dots = "";
  for (let row = 0; row < 7; row++) {
    const r = Math.round((row + 1) / 7 * 78) / 10;
    for (const x of row % 2 ? [0, 14] : [7]) dots += `<circle cx="${x}" cy="${row * 7 + 7}" r="${r}"/>`;
  }
  return `${dots}<rect y="49" width="14" height="7"/>`;
})();
