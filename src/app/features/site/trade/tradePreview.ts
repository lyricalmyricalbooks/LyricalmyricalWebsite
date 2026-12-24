// What Studio's preview of the trade page shows: a sample shop with the real books. Never used on the live page.
import { addDays, tradeUnitPrice } from "../../../../shared/tradeOrder";
import { tradeDeliveries, type LocalFulfillmentConfig, type TradeDelivery } from "../../../../shared/localFulfillment";
import { bagLines, type TradeAccount, type TradeBag, type TradeBook, type TradeQuote } from "./tradePage";

export const PREVIEW_STEPS = [
  ["signin", "Sign in"], ["inbox", "Link sent"], ["ask", "Ask for access"], ["wait", "Request sent"], ["closed", "Can't order"],
  ["list", "Order books"], ["check", "Check order"], ["done", "Order placed"],
] as const;
export type PreviewStep = typeof PREVIEW_STEPS[number][0];
export const SAMPLE_BAG_SIZE = 3;

export function sampleAccount(books: any[]): TradeAccount {
  const today = new Date().toLocaleDateString("en-CA");
  const rows: TradeBook[] = books.slice(0, 12).map(b => ({
    id: b.id, variantId: null, title: b.title || "", edition: "", format: b.format || "", author: b.subtitle || b.authorName || "", isbn: b.isbn || "",
    photo: b.photos?.find((p: any) => p?.url) || null, fullPrice: Number(b.retailPrice) || 0, price: tradeUnitPrice(Number(b.retailPrice), Number(b.retailPrice), 40) || 0, available: 20,
  }));
  const lines = rows.slice(0, SAMPLE_BAG_SIZE).map(b => ({ id: b.id, variantId: b.variantId, quantity: 2 }));
  return {
    state: "approved", email: "shop@example.com", shop: "Harbour Books", contact: "Dana Reyes", percent: 40, pay: "invoice", days: 30, dueAt: addDays(today, 30),
    address: { street: "1586 Queen St", unit: "", city: "Halifax", state: "NS", zip: "B3J 2J1", country: "Canada" }, books: rows,
    orders: [
      { id: "TRADE-1184", createdAt: today, total: 437.12, copies: 10, po: "", key: "", paymentStatus: "pending", status: "open", fulfillmentStatus: "", dueAt: addDays(today, 30), invoice: true, lines },
      { id: "TRADE-1127", createdAt: addDays(today, -50), total: 246.75, copies: 6, po: "", key: "", paymentStatus: "paid", status: "completed", fulfillmentStatus: "delivered", dueAt: "", invoice: false, lines },
    ],
  };
}

/** Every way the shop has open, as a bookshop next door sees them. */
export function sampleDeliveries(local: LocalFulfillmentConfig | undefined): TradeDelivery[] {
  const place = local?.pickupLocations?.find(p => p.enabled);
  return tradeDeliveries(local, { country: "Canada", city: place?.address.city, zip: place?.postalPrefixes?.[0] || local?.deliveryZones?.find(z => z.enabled)?.postalPrefixes[0] || "" });
}

export function sampleQuote(bag: TradeBag, account: TradeAccount, shipped = true): TradeQuote {
  const subtotal = bagLines(bag, account.books || []).reduce((n, l) => n + l.total, 0), shipping = subtotal && shipped ? 18.5 : 0;
  const tax = Math.round((subtotal + shipping) * 5) / 100;
  return { subtotal, shipping, tax, total: subtotal + shipping + tax, dueAt: account.dueAt || "" };
}
