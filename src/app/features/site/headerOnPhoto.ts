// "On your opening photo" (Header and menu, 24 December 2026): the home page's header lies over the first photo, in light
// or dark words, until the page scrolls. One rule for the header, the panel and the tests.
import { readableOn } from "./colorSchemes";
import { groupSections } from "./sectionGroups";

export type HeaderOnPhoto = "" | "light" | "dark";
export const headerOnPhoto = (design: any): HeaderOnPhoto => (design?.headerOnPhoto === "light" || design?.headerOnPhoto === "dark" ? design.headerOnPhoto : "");

/** The home page's opening when it is a photo that runs under the header; null for anything else (or with a part above it). */
export function openingPhoto(design: any): any | null {
  const first = (design?.heroPage?.sections || []).find((s: any) => s && s.visible !== false), s = first?.settings || {};
  if (!first || groupSections(design, "headerSections").length) return null;
  const lit = first.type === "ImageBannerSection" && !!s.imageUrl;
  return lit ? first : null;
}

/** "On it, dark": the shop's own words where they are dark, black where the shop writes in a light colour. */
export const darkInk = (text: string): string => { const ink = readableOn(text); return ink.endsWith("000000") ? ink : text; };
