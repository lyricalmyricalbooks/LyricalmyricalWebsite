// The bookshops' trade page (/trade): its data shapes and the sums and rules behind the screen. Display only — the
// server (functions/trade.js) prices, checks stock and decides who may order.
import { tradeInvoiceOverdue } from "../../../../shared/tradeOrder";
import type { TradeDelivery } from "../../../../shared/localFulfillment";
import { statusCopyKey } from "../orderStatus";
import { countryCodeOf, postalCodeOptional } from "../checkoutDetails";
import { regionsFor } from "../postalRegion";

export type TradeAddress = { street: string; unit: string; city: string; state: string; zip: string; country: string };
export type TradeBook = {
  id: string; variantId: string | null; title: string; edition: string; format?: string; author: string; isbn: string;
  photo: { url: string; srcset?: { url: string; w: number }[] | null } | null; fullPrice: number; price: number; available: number | null;
};
export type TradeOrderRow = {
  id: string; createdAt: string; total: number; copies: number; po: string; key: string;
  paymentStatus: string; status: string; fulfillmentStatus: string; dueAt: string; invoice: boolean;
  lines?: { id: string; variantId: string | null; quantity: number }[];
};
export type TradeAccount = {
  state: "none" | "asked" | "approved" | "declined" | "paused"; email: string; shop?: string; contact?: string; address?: TradeAddress;
  percent?: number; pay?: "card" | "invoice"; days?: number; dueAt?: string; books?: TradeBook[]; orders?: TradeOrderRow[];
};
export type TradeQuote = { subtotal: number; shipping: number; shippingMethod?: string; tax: number; total: number; dueAt: string };
export type TradePlaced = { orderId: string; key: string; total: number; pay: "card" | "invoice"; dueAt: string; paid: boolean };
/** What the "Order placed" page shows; kept across a bank's own page (sessionStorage). */
export type TradeReceipt = TradePlaced & { copies: number; delivery?: TradeDelivery["method"] };
/** Copies per edition, keyed by `bookKey`. */
export type TradeBag = Record<string, number>;

export const MAX_COPIES = 99;
export const EMPTY_ADDRESS: TradeAddress = { street: "", unit: "", city: "", state: "", zip: "", country: "" };
export const bookKey = (b: { id: string; variantId?: string | null }) => `${b.id}|${b.variantId || ""}`;
export const mostCopies = (b: TradeBook) => Math.min(MAX_COPIES, b.available ?? MAX_COPIES);

/** The bag with one line set to `copies`, kept between 0 and what is available. */
export function setCopies(bag: TradeBag, book: TradeBook, copies: number): TradeBag {
  const next = { ...bag }, n = Math.max(0, Math.min(mostCopies(book), Math.floor(Number(copies) || 0)));
  if (n) next[bookKey(book)] = n; else delete next[bookKey(book)];
  return next;
}

/** A saved bag against today's list: books that left are dropped, copies never pass what is available. */
export const fitBag = (bag: TradeBag, books: TradeBook[]): TradeBag =>
  books.reduce<TradeBag>((out, b) => (bag[bookKey(b)] > 0 ? setCopies(out, b, bag[bookKey(b)]) : out), {});

export const bagLines = (bag: TradeBag, books: TradeBook[]) =>
  books.filter(b => bag[bookKey(b)] > 0).map(b => ({ book: b, copies: bag[bookKey(b)], total: Math.round(b.price * bag[bookKey(b)] * 100) / 100 }));
export const bagItems = (bag: TradeBag, books: TradeBook[]) =>
  bagLines(bag, books).map(({ book, copies }) => ({ id: book.id, variantId: book.variantId, quantity: copies }));

/** "Order again": the order's books on top of the bag, as far as today's list and stock allow. */
export function orderAgain(bag: TradeBag, order: TradeOrderRow, books: TradeBook[]): { bag: TradeBag; added: number; missing: number } {
  let next = bag, added = 0, wanted = 0;
  for (const line of order.lines || []) {
    wanted += line.quantity;
    const book = books.find(b => bookKey(b) === bookKey(line));
    if (!book) continue;
    const had = next[bookKey(book)] || 0;
    next = setCopies(next, book, had + line.quantity);
    added += (next[bookKey(book)] || 0) - had;
  }
  return { bag: next, added, missing: wanted - added };
}

export function matchBooks(books: TradeBook[], query: string): TradeBook[] {
  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return books;
  return books.filter(b => {
    const text = `${plain(`${b.title} ${b.author} ${b.edition}`)} ${b.isbn} ${b.isbn.replace(/-/g, "")}`;
    return words.every(w => text.includes(w));
  });
}

const money = new Intl.NumberFormat("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Trade orders are always in Canadian dollars. */
export const cad = (n: number) => `CA$ ${money.format(Number(n) || 0)}`;

/** "2027-01-22" (or a full timestamp) as "January 22", with the year when it isn't this one. */
export function dayWords(value: string, now = new Date()): string {
  const at = new Date(/^\d{4}-\d\d-\d\d$/.test(value) ? `${value}T12:00:00` : value);
  if (Number.isNaN(at.getTime())) return "";
  // A due date a month or two into the new year needs no year; an old order does.
  const near = Math.abs(at.getTime() - now.getTime()) < 200 * 86400000;
  return new Intl.DateTimeFormat("en-CA", { month: "long", day: "numeric", ...(near ? {} : { year: "numeric" }) }).format(at);
}

export type AddressField = "street" | "city" | "state" | "zip" | "country";
/** The boxes still to fill in. The server checks again. */
export function addressProblems(a: TradeAddress): AddressField[] {
  const out: AddressField[] = [];
  if (!countryCodeOf(a.country)) out.push("country");
  if (!a.street.trim()) out.push("street");
  if (!a.city.trim()) out.push("city");
  const regions = regionsFor(a.country);
  if (regions && !regions.some(([code, name]) => [code.toLowerCase(), name.toLowerCase()].includes(a.state.trim().toLowerCase()))) out.push("state");
  if (!postalCodeOptional(a.country) && !a.zip.trim()) out.push("zip");
  return out;
}
export const addressLines = (a: TradeAddress): string[] =>
  [[a.street, a.unit].filter(Boolean).join(", "), [[a.city, a.state].filter(Boolean).join(", "), a.zip].filter(Boolean).join(" "), a.country].filter(Boolean);

/** The small line under a pickup place: what it costs, where it is and when it's ready. */
export const placeLine = (d: TradeDelivery, free: string): string => {
  const a = d.location?.address;
  return [free, d.name, [a?.street, a?.unit].filter(Boolean).join(", "), d.location?.hours, d.estimate].filter(Boolean).join(" · ");
};

/** The words beside a past order: where it is, and its invoice while that is unpaid. */
export function orderWords(o: TradeOrderRow, today: string): { status: string; money: "tradePaid" | "tradeInvoiceDue" | "tradeInvoiceLate" | null } {
  const order = { ...o, tradeInvoice: o.invoice ? { dueAt: o.dueAt } : undefined };
  const ended = o.status === "cancelled" || ["refunded", "refund_pending"].includes(o.paymentStatus);
  return {
    status: statusCopyKey(order),
    money: ended ? null : o.paymentStatus === "paid" ? "tradePaid" : tradeInvoiceOverdue(order, today) ? "tradeInvoiceLate" : o.invoice ? "tradeInvoiceDue" : null,
  };
}

/** Everything a repeated click must match to be the same order. */
export const attemptKey = (parts: { items: unknown; address: unknown; delivery: string; po: string; pay: string; total: number }) => JSON.stringify(parts);

const ERRORS = ["sign_in", "shop", "contact", "address", "trade_closed", "stock", "total_changed", "too_many", "slow_down", "test_mode", "delivery"];
export const errorKey = (code: unknown) => `tradeError_${ERRORS.includes(String(code)) ? code : "default"}`;
