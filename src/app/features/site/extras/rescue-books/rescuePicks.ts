// What the pages need to know before the row itself (RescueBooks.tsx, loaded only when it shows).
import { lazy, type CSSProperties } from "react";
import { quickAddChoice } from "../../buyable";
import { accessibleText } from "../../colorSchemes";
import { emptyBagPicks } from "../../emptyBagPicks";
import { isLiveBook } from "../../liveBook";
import { regionVisible } from "../../storefrontRegions";

export const RescueBooks = lazy(() => import("./RescueBooks"));

/** Up to four books that can be bought right now, or none while the switch is off. */
export const rescueBooks = (design: any, books: any[] = []): any[] =>
  design?.showRescueBooks === true && regionVisible(design, "rescueBooks")
    ? emptyBagPicks(books.filter(b => b.status === "published" && isLiveBook(b) && b.photos?.[0]?.url && quickAddChoice(b).inStock), 4) : [];

/** The filled button these pages lead with: flat, in the shop's button colour. */
export const rescueButtonLook = (design: any): { className: string; style: CSSProperties } => {
  const bg = design?.buttonColor || design?.primaryColor || "var(--accent)";
  return {
    className: "fm-rescue-all custom-btn inline-flex min-h-[52px] items-center px-7 py-3 text-sm font-bold",
    style: { "--btn-bg": bg, "--btn-text": accessibleText(design?.buttonTextColor || "var(--on-accent)", bg), borderColor: bg, boxShadow: "none", borderRadius: Number(design?.buttonRadius) || 0, textTransform: (design?.buttonUppercase ?? true) ? "uppercase" : undefined } as CSSProperties,
  };
};
