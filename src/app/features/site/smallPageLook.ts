// The look of the short pages after a sale: account, order tracking, wishlist and page not found (Studio › click the page ›
// Layout, Photo and Colours, 31 December 2026). These keys live on the page itself (`accountPage`, `page404`…):
//   smallPageLayout                 "" as it always was; "right" | "left" a photo beside the words; "top" a photo across the
//                                   page under the header; the missing page also has "large" and "behind"
//   smallPagePhotoUrl (with its library record beside it, mediaRef.ts), smallPagePhotoAlt, smallPagePhotoKeep (what stays in
//   sight where the photo is cut)
//   smallPageScheme, smallPageColours   colours for what sits between the header and the footer
// Nothing set draws the page exactly as before; a photo layout without a photo does too.
import type { CSSProperties } from "react";
import { OWN_SCHEME_ID, SOFT_SCHEME_ID, findScheme, ownScheme, resolveScheme, schemeList, schemeStyle, softScheme, type FullScheme } from "./colorSchemes";

type Layout = { id: string; label: string };
export const SHORT_LAYOUTS: readonly Layout[] = [{ id: "", label: "No photo" }, { id: "right", label: "Photo right" }, { id: "left", label: "Photo left" }, { id: "top", label: "Photo on top" }];
export const MISSING_LAYOUTS: readonly Layout[] = [{ id: "", label: "In the middle" }, { id: "large", label: "Large words" }, { id: "right", label: "Photo right" }, { id: "left", label: "Photo left" }, { id: "behind", label: "Photo behind" }];
export const PHOTO_KEEPS: readonly Layout[] = [{ id: "", label: "Middle" }, { id: "top", label: "Top" }, { id: "bottom", label: "Bottom" }, { id: "left", label: "Left" }, { id: "right", label: "Right" }];
export const PHOTO_LAYOUTS = ["right", "left", "top", "behind"] as const;
export type PhotoLayout = (typeof PHOTO_LAYOUTS)[number];

export type SmallPagePhoto = { place: PhotoLayout; url: string; alt: string; media?: unknown; position?: string };
export function smallPagePhoto(design: any): SmallPagePhoto | null {
  const place = PHOTO_LAYOUTS.find(l => l === design?.smallPageLayout), url = String(design?.smallPagePhotoUrl || "").trim();
  if (!place || !url) return null;
  return { place, url, alt: String(design.smallPagePhotoAlt || ""), media: design.smallPagePhotoUrl__media, position: PHOTO_KEEPS.find(k => k.id && k.id === design.smallPagePhotoKeep)?.id };
}

/** The colours picked for this page, or null (= the shop's). */
export function smallPageScheme(design: any): FullScheme | null {
  const id = design?.smallPageScheme;
  if (!id || id === "scheme-default") return null;
  if (id === OWN_SCHEME_ID) return ownScheme(design.smallPageColours);
  if (id === SOFT_SCHEME_ID) return softScheme(design);
  const saved = findScheme(schemeList(design), id);
  return saved ? resolveScheme(saved) : null;
}
/** For the page's outer element: it sets the shop's colours there, so its own have to sit on that very element. */
export function smallPageStyle(design: any): CSSProperties | undefined {
  const s = smallPageScheme(design);
  return s ? { ...schemeStyle(s), backgroundColor: "var(--bg-color)", color: "var(--text-color)" } as CSSProperties : undefined;
}
const TRACKING_COLOURS = ["trackingStepColor", "trackingRuleColor", "trackingButtonBg", "trackingButtonText", "trackingBoxBg", "trackingBoxOutline", "trackingBoxShadowColor"];
/** Order tracking paints some things from settings of its own; picked colours reach those too. */
export function inSmallPageColours(design: any): any {
  const s = smallPageScheme(design);
  return s ? { ...design, ...Object.fromEntries(TRACKING_COLOURS.map(k => [k, undefined])), buttonColor: s.buttonBg, buttonTextColor: s.buttonText, primaryColor: s.accent, backgroundColor: s.background, textColor: s.text } : design;
}
