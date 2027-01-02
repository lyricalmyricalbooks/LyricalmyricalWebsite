// The headers and footers built differently from a row or columns (HeaderShapes.tsx, FooterShapes.tsx) are downloaded only by a
// shop that picked one, so every other shop's pages stay as light as before. The shop's data waits for them (useSiteData.ts),
// so the first header a shopper sees is already the right one. The shop page's other layouts (ShopLooks.tsx) come the same way,
// and so do the finishing touches of a part (components/finishingTouches.ts).
import { createElement, useEffect, useState, type ComponentProps } from "react";
import { footerShape } from "./footerShapes";
import { headerLayout, headerShape } from "./headerLayout";
import { wantsShopLooks } from "./shopPage";
import { designUses, hasStickers, usesTouch } from "../../components/touchKeys";

const LOADERS = {
  header: () => import("./HeaderShapes.tsx").then((m) => m.HeaderShapes),
  footer: () => import("./FooterShapes.tsx").then((m) => m.FooterShapes),
  shop: () => import("./ShopLooks.tsx"),
  touches: () => import("../../components/finishingTouches.ts"),
  stickers: () => import("../../components/stickers.tsx").then((m) => m.Stickers),
};
type Part = keyof typeof LOADERS;
type Drawn = { [P in Part]: Awaited<ReturnType<(typeof LOADERS)[P]>> };

const ready: Partial<Drawn> = {};
const asked: Partial<Record<Part, Promise<void>>> = {};

function load(part: Part): Promise<void> {
  // A download that failed is asked for again next time.
  return (asked[part] ||= (LOADERS[part]() as Promise<any>).then((drawn) => { ready[part] = drawn; }, (error) => { delete asked[part]; throw error; }));
}

/** Everything this design's header, footer, shop page and parts need. Resolves at once for a shop with none, and never fails. */
export async function loadFrameShapes(design: any): Promise<void> {
  const look = { ...design, ...design?.storefront };
  await Promise.all([headerShape(headerLayout(look)) && load("header"), footerShape(look) && load("footer"), wantsShopLooks(look) && load("shop"), designUses(look, usesTouch) && load("touches"), designUses(look, hasStickers) && load("stickers")].filter(Boolean)).catch(() => undefined);
}

/** Whether a wanted part is here: at once when it was loaded with the shop's data, else as soon as it arrives. */
export function useFrameShape(part: Part, wanted: boolean): boolean {
  const [, redraw] = useState(0);
  const here = Boolean(ready[part]);
  useEffect(() => {
    if (!wanted || here) return undefined;
    let gone = false;
    const again = () => { if (!gone) redraw((n) => n + 1); };
    load(part).then(again, () => setTimeout(() => { if (!gone) load(part).then(again, () => undefined); }, 2000));
    return () => { gone = true; };
  }, [part, wanted, here]);
  return wanted && here;
}

/** The parts themselves; drawn only once useFrameShape says they are here. */
export const HeaderShapes = (props: ComponentProps<Drawn["header"]>) => (ready.header ? createElement(ready.header, props) : null);
export const Stickers = (props: ComponentProps<Drawn["stickers"]>) => (ready.stickers ? createElement(ready.stickers, props) : null);
export const FooterShapes = (props: ComponentProps<Drawn["footer"]>) => (ready.footer ? createElement(ready.footer, props) : null);
/** The shop page's other layouts and notes, or undefined until they are here. */
export const shopLooks = () => ready.shop;
/** The finishing touches of parts, or undefined until they are here. */
export const finishing = () => ready.touches;
