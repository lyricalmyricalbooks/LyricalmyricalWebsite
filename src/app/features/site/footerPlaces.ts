// Where each piece of the footer's bottom bar sits on a computer (31 December 2026; first built for the Colophon designer). `design.footerPlaces` is written
// the first time the owner moves one; until then the bar is drawn as it always was. Phones stack the pieces. Pure.
import { footerDesign } from "./footerStyle";

export const FOOTER_SPOTS = ["left", "middle", "right"] as const;
export type FooterSpot = (typeof FOOTER_SPOTS)[number];
/** The pieces of the bottom bar, in the order they are drawn. */
export const BAR_PIECES = ["small", "currency", "payment", "social"] as const;
export type BarPiece = (typeof BAR_PIECES)[number];

export const footerPlaced = (d: any): boolean => BAR_PIECES.some(id => FOOTER_SPOTS.includes(d?.footerPlaces?.[id]));
/** Where a piece sits: where the owner put it, else where its layout draws it. */
export function footerSpot(d: any, id: BarPiece): FooterSpot {
  const own = d?.footerPlaces?.[id];
  if (FOOTER_SPOTS.includes(own)) return own;
  return footerDesign(d) === "centred" ? "middle" : id === "small" ? "left" : "right";
}

export const FOOTER_PLACES_CSS = `[data-fm-footer] .fm-footer-bar[data-footer-places]{display:flex;flex-direction:column;gap:16px;}
[data-fm-footer] .fm-footer-spot{display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px;min-width:0;}
@media (min-width:768px){[data-fm-footer] .fm-footer-bar[data-footer-places]{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) minmax(0,1fr);gap:24px;align-items:center;}
[data-fm-footer] .fm-footer-spot[data-footer-spot="left"]{grid-column:1;}[data-fm-footer] .fm-footer-spot[data-footer-spot="middle"]{grid-column:2;justify-content:center;text-align:center;}[data-fm-footer] .fm-footer-spot[data-footer-spot="right"]{grid-column:3;justify-content:flex-end;text-align:right;}}`;
