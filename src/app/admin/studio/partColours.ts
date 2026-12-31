// Colours of one whole part of the website (the header, the footer, the bag) as the pictures of "Colours" write them: the
// page's own, a soft tint, a saved colour scheme, or three colours of the part's own. Pure; the pictures are StudioColourChoice.tsx.
import { writeDesignValue } from "../../features/site/designModel";
import { DEFAULT_COLOR_SCHEMES, OWN_SCHEME_ID, SOFT_SCHEME_ID, resolveScheme, softScheme, type OwnColours } from "../../features/site/colorSchemes";
import { lastPickShows } from "./lastPick";

/** The two colours each part had of its own before it could follow a scheme. */
const PLACE_COLOURS = { cartDrawer: ["cartDrawerBg", "cartDrawerText"], header: ["headerBg", "headerColor"], footer: ["footerBg", "footerTextColor"] } as const;
export type ColouredPlace = keyof typeof PLACE_COLOURS;
export type PlaceColours = { scheme?: string; own?: OwnColours; background?: string; text?: string };

export const placeColours = (design: any, place: ColouredPlace): PlaceColours => ({
  scheme: design?.elementSchemes?.[place] || "", own: design?.elementOwnColours?.[place],
  background: design?.[PLACE_COLOURS[place][0]] || "", text: design?.[PLACE_COLOURS[place][1]] || "",
});
/** Writes a choice; what would hide it goes in the same step, so the pick always shows. */
export function writePlaceColours(design: any, place: ColouredPlace, pick: { scheme: string; own?: OwnColours }): any {
  const [background, text] = PLACE_COLOURS[place], key = `elementSchemes.${place}`;
  let next = writeDesignValue(design, key, pick.scheme || undefined, "all");
  if (pick.own) next = writeDesignValue(next, `elementOwnColours.${place}`, pick.own, "all");
  for (const k of [background, text]) if (next[k]) next = writeDesignValue(next, k, "", "all");
  return lastPickShows(next, key, pick.scheme);
}

export type ColourTile = { id: string; name: string; background: string; text: string; buttonBg?: string; accent?: string };
const NAMES: Record<string, string> = { "scheme-inverse": "Bold", "scheme-accent": "Bright" };
/** The colours a part can take: the page's own, a soft one, then every saved scheme. */
export function colourTiles(schemes: any[], design: any): ColourTile[] {
  const page = DEFAULT_COLOR_SCHEMES[0];
  return [
    { id: "", name: "Page", background: design?.backgroundColor || page.background, text: design?.textColor || page.text },
    ...(schemes.some(s => s?.id === SOFT_SCHEME_ID) ? [] : [{ ...softScheme(design), name: "Soft" }]),
    ...schemes.filter(s => s?.id && s.id !== "scheme-default").map(s => ({ ...resolveScheme(s), name: NAMES[s.id] || s.name || "Saved" })),
  ];
}
/** What is picked: a tile's id, or "yours" for colours of the part's own (chosen here, or one by one in Theme settings). */
export const colourNow = (now: PlaceColours): string =>
  now.scheme === OWN_SCHEME_ID ? "yours" : now.scheme && now.scheme !== "scheme-default" ? now.scheme : now.background || now.text ? "yours" : "";
/** The three colours "Yours" starts from: the ones the part shows now, or the last ones it had. */
export function yoursFrom(now: PlaceColours, tiles: ColourTile[], design: any): OwnColours {
  const byHand = !now.scheme && !!(now.background || now.text), tile = tiles.find(t => t.id === now.scheme) || tiles[0];
  const shown: OwnColours = {
    background: (byHand && now.background) || tile.background, text: (byHand && now.text) || tile.text,
    button: tile.buttonBg || design?.buttonColor || design?.primaryColor || tile.accent || tile.text,
  };
  return byHand ? shown : { ...shown, ...now.own };
}
