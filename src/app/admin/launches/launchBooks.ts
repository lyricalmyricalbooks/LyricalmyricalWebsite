// The books a launch can be planned for: not one that is already coming, on pre-order, put away or a test.
import { isGiftCardProduct } from "../../../shared/promotions";

export type LaunchBook = { id: string; title: string; author: string; photo: string; onSale: boolean };
const asChoice = (b: any): LaunchBook => ({
  id: String(b.id), title: String(b.title || "No title yet"), author: String(b.subtitle || b.authorName || ""), onSale: !b.status || b.status === "published",
  photo: (Array.isArray(b.photos) ? b.photos : []).find((p: any) => p?.url && p.hidden !== true && p.type !== "video")?.url || "",
});
/** Drafts first, then by name. */
export const launchBooks = (all: any[]): LaunchBook[] => (all || [])
  .filter((b) => b.status !== "archived" && b.isTest !== true && b.comingSoon !== true && b.preorder !== true && !isGiftCardProduct(b))
  .map(asChoice).sort((a, b) => Number(a.onSale) - Number(b.onSale) || a.title.localeCompare(b.title));
