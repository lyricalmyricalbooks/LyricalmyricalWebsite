// The real records an answer is about, so its card can show their covers and where an order stands. Read from the shop
// itself, never from the AI, and an answer reads just as well without them: anything that can't be read is left out.
import { useEffect, useState } from "react";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { packingInfo, queueOf } from "../fulfillment";
import { orderMoney } from "../orderListHelpers";
import { fulfillmentMethod } from "../../../shared/orderQueue";

export type Covers = Map<string, string>;
const key = (title: unknown) => String(title || "").trim().toLowerCase();

let books: Promise<any[]> | null = null;
/** The catalogue's public details, read once in a sitting and only when an answer lists something. */
function loadBooks(): Promise<any[]> {
  books ||= import("../api").then(({ adminApi }) => adminApi.getAllBooks({ includePrivate: false })).catch(() => { books = null; return []; });
  return books;
}
/** The smallest copy the shop keeps of a book's first photo. */
const small = (b: any): string => { const first = b.photos?.[0]; return (first && typeof first === "object" && smallPhotoUrl(first, 96)) || packingInfo(null, b).photo; };
export const coversOf = (all: any[]): Covers => new Map(all.map((b) => [key(b.title), small(b)]));
export const coverOf = (covers: Covers, name: string) => covers.get(key(name));

export function useCovers(wanted: boolean): Covers {
  const [covers, setCovers] = useState<Covers>(() => new Map());
  useEffect(() => {
    if (!wanted) return;
    let here = true;
    void loadBooks().then((all) => { if (here) setCovers(coversOf(all)); });
    return () => { here = false; };
  }, [wanted]);
  return covers;
}

export type OrderStep = { label: string; day: string; state: "done" | "now" | "next" };
export type OrderCard = { id: string; steps: OrderStep[]; items: Array<{ title: string; detail: string; value: string; photo: string }> };
const day = (iso: unknown) => { const t = Date.parse(String(iso || "")); return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-CA", { day: "numeric", month: "short" }) : ""; };

/** Paid, packed, sent, arrived. Only for a parcel that is simply on its way through; one that needs the owner first says so, and anything else gets no track. */
export function orderSteps(o: any): OrderStep[] {
  if (fulfillmentMethod(o) !== "shipping" || o.paymentStatus !== "paid") return [];
  const queue = queueOf(o), look = queue === "Needs attention" && !o.shippedAt;
  const at = look ? 1 : o.fulfillmentStatus === "delivered" ? 4 : ({ "Ready to pack": 1, "Ready to ship": 2, "In transit": 3 } as Record<string, number>)[queue] ?? -1;
  if (at < 0) return [];
  const steps = [["Paid", day(o.paidAt)], [at > 1 ? "Packed" : look ? "Needs a look" : "Pack it", at > 1 ? day(o.operations?.packedAt) : ""], [at > 2 ? "Sent" : at === 2 ? "Send it" : "Sent", day(o.shippedAt)], [at === 3 ? "On its way" : "Arrived", day(o.deliveredAt)]];
  return steps.map(([label, when], i) => ({ label, day: when, state: i < at ? "done" : i === at ? "now" : "next" }));
}
export function orderCard(o: any): OrderCard {
  return {
    id: o.id, steps: orderSteps(o),
    items: (o.items || []).filter((i: any) => i && !i.promoGift).slice(0, 6).map((i: any) => {
      const copies = Number(i.quantity) || 1, price = Number(i.price);
      return { title: String(i.title || i.name || "Untitled book"), detail: [i.variantName, copies === 1 ? "1 copy" : `${copies} copies`].filter(Boolean).join(", "), value: Number.isFinite(price) && i.price != null ? orderMoney({ total: price * copies }).text : "", photo: packingInfo(i, null).photo };
    }),
  };
}
export function useOrder(id: string): OrderCard | null {
  const [order, setOrder] = useState<OrderCard | null>(null);
  useEffect(() => {
    setOrder(null);
    if (!id) return;
    let here = true;
    void import("../api").then(({ adminApi }) => adminApi.getOrderById(id)).then((o) => { if (here && o) setOrder(orderCard(o)); }).catch(() => { /* the words still answer it */ });
    return () => { here = false; };
  }, [id]);
  return order;
}
