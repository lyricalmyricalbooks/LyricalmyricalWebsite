// Admin › Bookshops: the shops that order at trade prices (pure). Accounts are `tradeAccounts` docs, written only by the
// server (functions/trade.js); what each shop spent and owes is read from its orders.
import { MAX_TRADE_DAYS, MAX_TRADE_PERCENT, openTradeInvoice, tradeInvoiceOverdue, type TradeStatus, type TradeTerms } from "../../shared/tradeOrder";
import { refundedAmount } from "./overview/overviewInsights";

export type TradeAddress = { street: string; unit: string; city: string; state: string; zip: string; country: string };
export type TradeShop = {
  email: string; shop: string; contact: string; address: TradeAddress; website: string; taxNumber: string;
  status: TradeStatus; askedAt: string; percent: number; pay: "card" | "invoice"; days: number;
  /** Paid orders and open invoices, newest first. */ orders: any[];
  /** Paid, refunds taken off. */ spent: number; owed: number; late: number; openInvoices: number;
};
export type TradeFilter = "asked" | "approved" | "owing" | "paused";

const text = (value: unknown) => String(value ?? "").trim();
const cents = (n: number) => Math.round(n * 100) / 100;

export function tradeShops(accounts: any[], orders: any[], today: string): TradeShop[] {
  const byShop = new Map<string, any[]>();
  for (const o of orders) {
    const key = text(o?.trade?.account).toLowerCase();
    if (!key || o.isTest || !(o.paymentStatus === "paid" || o.paymentStatus === "refunded" || openTradeInvoice(o))) continue;
    byShop.set(key, [...(byShop.get(key) || []), o]);
  }
  return accounts.map((a) => {
    const email = text(a.email || a.id).toLowerCase();
    const own = (byShop.get(email) || []).sort((x, y) => text(y.createdAt).localeCompare(text(x.createdAt)));
    const open = own.filter(openTradeInvoice);
    const sum = (list: any[], of: (o: any) => number) => cents(list.reduce((n, o) => n + of(o), 0));
    return {
      email, shop: text(a.shop) || email, contact: text(a.contact), website: text(a.website), taxNumber: text(a.taxNumber),
      address: { street: text(a.address?.street), unit: text(a.address?.unit), city: text(a.address?.city), state: text(a.address?.state), zip: text(a.address?.zip), country: text(a.address?.country) },
      status: (["asked", "approved", "declined", "paused"] as const).find((s) => s === a.status) || "asked", askedAt: text(a.askedAt),
      percent: Number(a.percent) || 40, pay: a.pay === "invoice" ? "invoice" as const : "card" as const, days: Number(a.days) || 30,
      orders: own,
      spent: sum(own.filter((o) => o.paymentStatus === "paid"), (o) => Math.max(0, (Number(o.total) || 0) - refundedAmount(o))),
      owed: sum(open, (o) => Number(o.total) || 0), late: sum(open.filter((o) => tradeInvoiceOverdue(o, today)), (o) => Number(o.total) || 0),
      openInvoices: open.length,
    };
  }).sort((a, b) => a.shop.localeCompare(b.shop));
}

/** Newest request first. */
export const askingShops = (shops: TradeShop[]) => shops.filter((s) => s.status === "asked").sort((a, b) => b.askedAt.localeCompare(a.askedAt));

export function shopsIn(shops: TradeShop[], filter: TradeFilter | null): TradeShop[] {
  const known = shops.filter((s) => s.status !== "asked");
  if (filter === "approved") return known.filter((s) => s.status === "approved");
  if (filter === "owing") return known.filter((s) => s.owed > 0);
  if (filter === "paused") return known.filter((s) => s.status === "paused" || s.status === "declined");
  return known;
}

/** "Halifax, NS" at home, "Paris, France" abroad. */
export function placeOf(a: TradeAddress): string {
  const near = /^(canada|united states)$/i.test(a.country) && a.state;
  return [a.city, near ? a.state : a.country].filter(Boolean).join(", ");
}
export function addressLine(a: TradeAddress): string {
  return [[a.street, a.unit].filter(Boolean).join(", "), a.city, [a.state, a.zip].filter(Boolean).join(" "), /^canada$/i.test(a.country) ? "" : a.country].filter(Boolean).join(", ");
}
/** A web address someone typed, as a safe link; "" when it isn't one ("@ourshop" stays text). */
export function siteHref(typed: string): string {
  const value = typed.trim();
  if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#]\S*)?$/i.test(value)) return "";
  return /^https?:/i.test(value) ? value : `https://${value}`;
}
export const payWords = (t: Pick<TradeTerms, "pay" | "days">) => (t.pay === "invoice" ? `Invoice, ${t.days} days` : "Card");

/** What the terms boxes hold while the owner chooses; "other" opens a box to type in. */
export type TermsForm = { percent: "40" | "45" | "50" | "other"; percentText: string; pay: "card" | "invoice30" | "other"; daysText: string };
export function termsForm(t: TradeTerms): TermsForm {
  const percent = (["40", "45", "50"] as const).find((p) => p === String(t.percent)) || "other";
  return {
    percent, percentText: percent === "other" ? String(t.percent) : "",
    pay: t.pay === "card" ? "card" : t.days === 30 ? "invoice30" : "other", daysText: t.pay === "invoice" && t.days !== 30 ? String(t.days) : "",
  };
}
/** The terms chosen, or which box to fix. */
export function termsFrom(f: TermsForm): { terms: TradeTerms } | { problem: "percent" | "days" } {
  const percent = Number((f.percent === "other" ? f.percentText : f.percent).replace(/[%\s]/g, "") || NaN);
  if (!(percent >= 1 && percent <= MAX_TRADE_PERCENT)) return { problem: "percent" };
  const days = f.pay === "other" ? Number(f.daysText.replace(/\s*days?\s*$/i, "").trim() || NaN) : 30;
  if (!Number.isInteger(days) || days < 1 || days > MAX_TRADE_DAYS) return { problem: "days" };
  return { terms: { percent, pay: f.pay === "card" ? "card" : "invoice", days } };
}
