// Where each page template is on the storefront, for the canvas, the pictures of pages and the whole website. Pure.
import type { AfterPaying } from "../../features/site/previewSampleCart";
import { parseAltSurface } from "../../features/site/templateAlternates";

export type PathContext = {
  productSlug?: string; collectionSlug?: string; artistSlug?: string; sharedPageSlug?: string | null; pages: { slug: string; status?: string }[];
  /** Checkout: the page a shopper sees after paying, by how the order stands; none before paying. */
  after?: AfterPaying | null;
  /** Checkout before paying, with something wrong (previewCheckoutTrouble.ts). */
  trouble?: string | null;
};

const FIXED: Record<string, string> = {
  storefront: "/?catalog=true", cartPage: "/checkout", page404: "/studio-missing-page", wishlistPage: "/wishlist", accountPage: "/account",
  trackingPage: "/track", tradePage: "/trade", linkPage: "/links", artistsPage: "/artists",
};

/** Settings, words and parts that are only on the thank-you page, after paying. */
const AFTER_PAYING = /^(co(Thanks|Continue$|OrderNumber|OrderPlaced|OrderConfirmed|TrackOrder|Account|Pending|PaymentInstructions|CheckEmail|Finalizing|Confirm|PaymentProcessing|PreviousPaid|Receipt|PackTitle|Arrive(Title|Days|At)|PaidTotal|BackToShop|SuccessTrackingNote)|checkout(Success|TrackOrder|Continue|AccountOffer|PaymentInstructions))/;
export const showsAfterPaying = (key: string) => AFTER_PAYING.test(key);
/** Those only one of these pages has. The rest ("Thank you", the order number) are on every one, so the page shown stays. */
const ONLY_WHEN: [RegExp, AfterPaying][] = [
  [/^(coOrderPlaced|coPending|coPaymentInstructions|coCheckEmail|checkoutPaymentInstructions)/, "later"],
  [/^(coPaymentProcessing|coFinalizing)/, "processing"],
  [/^coConfirmingSlow/, "slow"], [/^coConfirmingUnverified/, "unsure"], [/^coConfirming/, "checking"], [/^coPreviousPaid/, "again"], [/^coReceiptSoon/, "soon"],
  [/^(coOrderConfirmed|coConfirmationSent|coReceiptTitle|coPaidTotal|coPackTitle|coArrive|coSuccessTrackingNote|checkoutSuccessDelivery)/, "paid"],
];
export const afterPayingAs = (key: string): AfterPaying | undefined => ONLY_WHEN.find(([test]) => test.test(key))?.[1];

/** The address Studio previews `template` at, without `preview=true`. */
export function previewPath(template: { id: string; pageSlug?: string }, ctx: PathContext): string {
  // previewSampleCart.ts › PREVIEW_ORDER_ID and afterPayingFrom
  if (template.id === "cartPage" && ctx.after) return `/checkout?success=true&order_id=sample${ctx.after === "paid" ? "" : `&state=${ctx.after}`}`;
  if (template.id === "cartPage" && ctx.trouble) return `/checkout?state=${ctx.trouble}`;
  if (FIXED[template.id]) return FIXED[template.id];
  if (template.id === "artistPage") return `/artists/${ctx.artistSlug || ""}`;
  // "template=default" keeps the default layout even for a book or category that uses an alternate.
  const alt = parseAltSurface(template.id), base = alt?.base || template.id;
  if (base === "productPage") return `/books/${ctx.productSlug || ""}?template=${alt ? alt.id : "default"}`;
  if (base === "collectionPage") return `/collections/${ctx.collectionSlug}?template=${alt ? alt.id : "default"}`;
  if (template.id === "page") {
    const { pages, sharedPageSlug: last } = ctx;
    return `/page/${(last && pages.some(p => p.slug === last) ? last : pages.find(p => p.status === "published")?.slug) || ""}`;
  }
  return template.pageSlug ? `/page/${template.pageSlug}` : "/";
}
