// The link page's visits and taps (features/site/links/LinkPage.tsx), told to the shop as plain counts with nothing about
// the person and nothing kept on their device (functions/linkPageStats.js). An order says which card it came from only
// when the shopper allowed statistics (visitSource.ts recordLinkTap).
import { consentAllows } from "./consent";
import { functionFetch, functionUrl } from "./functionsBase";
import { isOwnerDevice, looksAutomated } from "./ownerDevice";
import { inEditorPreview } from "./trackingGuard";
import { recordLinkTap } from "./visitSource";

let seen = false, watching = false;

/** The owner's own browser, the admin's phone, robots and the build that draws the page ahead are never counted. */
const counts = () => !inEditorPreview() && !isOwnerDevice() && !looksAutomated();

function tell(body: { kind: "visit" } | { kind: "tap"; card: string; book?: string }) {
  const init: RequestInit = { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "linkPageHit", ...body }) };
  // Sent at once: the page may already be leaving. Only a shop that insists on the app check has to wait for its token.
  void (import.meta.env.VITE_APP_CHECK_MODE === "enforce" ? functionFetch("validateDiscountCode", init) : fetch(functionUrl("validateDiscountCode"), init)).catch(() => {});
}

/** One visit, however often they come back to the page from the shop. */
export function countLinkVisit(): void {
  watchLinkPage();
  if (seen || !counts()) return;
  seen = true;
  tell({ kind: "visit" });
}

/** `book`: the one tapped inside a books card. */
export function countLinkTap(card: string, book = ""): void {
  if (!counts()) return;
  tell({ kind: "tap", card, ...(book ? { book } : {}) });
  if (consentAllows("analytics")) recordLinkTap(book ? `${card}.${book}` : card);
}

/** Counts taps on the page's cards. Also started by main.tsx, so a tap on the ready-drawn page counts before the app takes over. */
export function watchLinkPage(): void {
  if (watching || typeof document === "undefined") return;
  watching = true;
  document.addEventListener("click", event => {
    const link = (event.target as Element | null)?.closest?.("a"), card = link?.closest(".fm-lp [data-cards]")?.getAttribute("data-cards");
    if (card) countLinkTap(card, link?.closest("[data-book]")?.getAttribute("data-book") || "");
  }, true);
}
