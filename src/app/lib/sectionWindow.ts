import { shopInstant } from "../features/site/shopTime";

/** Per-section publish window: only render between showFrom and showUntil (if set). */
export function sectionInWindow(section: any): boolean {
  const s = section?.settings || {};
  // Typed without a zone, so these are Toronto times for every shopper and for the prerender (shopTime.ts).
  const from = shopInstant(s.showFrom), until = shopInstant(s.showUntil);
  if (s.showFrom && Date.now() < from) return false;
  if (s.showUntil && Date.now() > until) return false;
  return true;
}
