// The rules of the bookshops' trade page (/trade), shared by the shop page, the admin and the server.
// A trade order is an ordinary order with `trade` (the shop's account). When the shop pays by invoice it also has
// `tradeInvoice`: it stays unpaid ("pending") until the money is confirmed, but may be packed and shipped at once.
// Both fields are written only by the server (firestore.rules keep browsers from adding them to an order).

export type TradeStatus = "asked" | "approved" | "declined" | "paused";
export type TradeTerms = { percent: number; pay: "card" | "invoice"; days: number };

/** 40% off, by card: what a newly approved shop gets unless the owner picks something else. */
export const DEFAULT_TRADE_TERMS: TradeTerms = { percent: 40, pay: "card", days: 30 };
export const MAX_TRADE_PERCENT = 70;
export const MAX_TRADE_DAYS = 120;

/** An order sent on an invoice that has not been paid yet. */
export const openTradeInvoice = (o: any): boolean =>
  !!o?.tradeInvoice && o.paymentStatus === "pending" && o.status !== "cancelled";

/** May this order be packed and sent? Paid orders, and trade orders on an open invoice. */
export const clearedToShip = (o: any): boolean => o?.paymentStatus === "paid" || openTradeInvoice(o);

/** A trade invoice still unpaid after its due day (days are "YYYY-MM-DD"). */
export const tradeInvoiceOverdue = (o: any, today: string): boolean =>
  openTradeInvoice(o) && !!o.tradeInvoice.dueAt && String(o.tradeInvoice.dueAt) < today;

/** The shop's price for one copy: its discount off the full price, or today's sale price when that is lower. */
export function tradeUnitPrice(fullPrice: number, currentPrice: number, percent: number): number {
  const full = Number(fullPrice), current = Number(currentPrice);
  if (!Number.isFinite(full) || full <= 0) return NaN;
  const trade = Math.round(full * (100 - percent)) / 100;
  return Number.isFinite(current) && current > 0 ? Math.min(trade, current) : trade;
}

/** Terms as saved; null when one is out of range (the owner typed it under "Other"). */
export function cleanTradeTerms(value: any): TradeTerms | null {
  const percent = Number(value?.percent), days = Number(value?.days ?? DEFAULT_TRADE_TERMS.days);
  const pay = value?.pay;
  if (!Number.isFinite(percent) || percent < 1 || percent > MAX_TRADE_PERCENT) return null;
  if (pay !== "card" && pay !== "invoice") return null;
  if (!Number.isInteger(days) || days < 1 || days > MAX_TRADE_DAYS) return null;
  return { percent: Math.round(percent * 10) / 10, pay, days };
}

/** `day` ("YYYY-MM-DD") plus a number of days. */
export function addDays(day: string, days: number): string {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}
