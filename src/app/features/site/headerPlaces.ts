// "Your own" header layout: the owner drags each piece to the left, the middle, the right or a row below.
// `design.headerPlaces` holds which piece sits where, in order. Phones keep the ordinary one-row header. Pure.
import { headerLayout, type HeaderLayout } from "./headerLayout";
import { resolveLogoPosition } from "./selectors";

export const HEADER_SPOTS = ["left", "middle", "right", "below"] as const;
export type HeaderSpot = (typeof HEADER_SPOTS)[number];
/** Every piece that can be placed, in the order the other layouts draw them. */
export const PLACED_PIECES = ["logo", "links", "search", "saved", "account", "currency", "theme", "social", "button", "bag"] as const;
export type PlacedPiece = (typeof PLACED_PIECES)[number];
export type HeaderPlaces = Record<HeaderSpot, PlacedPiece[]>;

const isPiece = (x: unknown): x is PlacedPiece => (PLACED_PIECES as readonly unknown[]).includes(x);

/** The saved places made whole: each piece once, unknown ones dropped, and any piece nobody placed where a new one belongs. */
export function headerPlaces(design: any): HeaderPlaces {
  const saved = design?.headerPlaces, seen = new Set<PlacedPiece>();
  const out: HeaderPlaces = { left: [], middle: [], right: [], below: [] };
  for (const spot of HEADER_SPOTS) for (const id of Array.isArray(saved?.[spot]) ? saved[spot] : []) if (isPiece(id) && !seen.has(id)) { seen.add(id); out[spot].push(id); }
  const missing = PLACED_PIECES.filter(id => !seen.has(id));
  for (const id of missing) {
    if (id === "logo") out.left.unshift(id);
    else if (id === "links") (saved ? out.below : out.middle).push(id);
    // A piece added later goes with the others on the right, just before the bag.
    else { const bag = out.right.indexOf("bag"); if (bag < 0) out.right.push(id); else out.right.splice(bag, 0, id); }
  }
  return out;
}

/** What a layout looks like as places: choosing "Your own" starts from the header the owner already has. */
export function placesLike(look: any, logoSide: string = resolveLogoPosition(look, [])): HeaderPlaces {
  const layout: HeaderLayout = headerLayout(look);
  if (layout === "own") return headerPlaces(look);
  const rest = PLACED_PIECES.filter(id => id !== "logo" && id !== "links");
  const middleLogo = layout === "split" || layout === "dock" || layout === "giant" || layout === "centered" || (layout !== "rail" && layout !== "market" && logoSide === "center");
  const rightLogo = !middleLogo && layout !== "rail" && layout !== "market" && logoSide === "right";
  const linksBelow = layout === "centered" || layout === "market" || layout === "classic" || layout === "tabs" || look?.navPlacement === "below";
  const linksMiddle = !middleLogo && !linksBelow && look?.navCentred === true;
  const boxMiddle = layout === "market";
  return {
    left: [...(middleLogo || rightLogo ? [] : ["logo" as const]), ...(linksBelow || linksMiddle ? [] : ["links" as const])],
    middle: [...(middleLogo ? ["logo" as const] : []), ...(linksMiddle ? ["links" as const] : []), ...(boxMiddle ? ["search" as const] : [])],
    right: [...(rightLogo ? ["logo" as const] : []), ...rest.filter(id => !(boxMiddle && id === "search"))],
    below: linksBelow ? ["links"] : [],
  };
}

export const spotOf = (places: HeaderPlaces, id: PlacedPiece): HeaderSpot => HEADER_SPOTS.find(s => places[s].includes(id))!;

/** One piece moved to a spot, before `before` (at the end without it). The hidden pieces around it keep their order. */
export function movePiece(places: HeaderPlaces, id: PlacedPiece, spot: HeaderSpot, before?: PlacedPiece | null): HeaderPlaces {
  if (before === id) return places;
  const next = Object.fromEntries(HEADER_SPOTS.map(s => [s, places[s].filter(x => x !== id)])) as HeaderPlaces;
  const at = before ? next[spot].indexOf(before) : -1;
  if (at < 0) next[spot].push(id); else next[spot].splice(at, 0, id);
  return next;
}

/** On phones the ordinary row is drawn, with the logo on the side it sits on a computer. */
export const phoneLogoSide = (places: HeaderPlaces): "left" | "center" | "right" => (places.middle.includes("logo") ? "center" : places.right.includes("logo") ? "right" : "left");

/** A search box alone in the middle is the header's main thing, so it takes the room it has. */
export const OWN_HEADER_CSS = `header[data-hdr-layout="own"][data-hdr-search="box"] [data-hdr-spot="middle"] .fm-hdr-searchbox{flex-basis:auto;width:clamp(180px, 34vw, 460px);}`;
