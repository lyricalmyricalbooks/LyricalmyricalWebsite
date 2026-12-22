// How the Assistant's changes, times and to-do list read on screen (pure; tested in assistantView.test.ts).
import type { Change, ChangeLine } from "./assistantApi";

export type Row = { label: string; from: string; to: string; /** Too long for one line: old and new are stacked. */ long?: boolean };

export function money(value: unknown): string {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return "None";
  return `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
}
const DAY = new Intl.DateTimeFormat("en-CA", { day: "numeric", month: "short", timeZone: "UTC" });
/** "2027-01-31" → "31 Jan" (with the year when it isn't this one). */
export function dayText(day: unknown, now = new Date()): string {
  const at = Date.parse(`${String(day || "").slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(at)) return "None";
  const parts = Object.fromEntries(DAY.formatToParts(at).map((p) => [p.type, p.value.replace(".", "")]));
  const year = new Date(at).getUTCFullYear();
  return `${parts.day} ${parts.month}${year === now.getFullYear() ? "" : ` ${year}`}`;
}

const WORDS = ["title", "description", "metaTitle", "metaDescription"];
const saleDates = (lines: ChangeLine[], field: string) => lines.find((l) => l.field === field && l.to)?.to;

/** A request: it is sent to the inventory app and answered there. */
export const toInventory = (change: Change) => change.action === "inventory.request";
/** A value in the inventory app; a price in another currency arrives as "40 USD". */
const there = (value: unknown, field: string) => (field === "retailPrice" && typeof value === "number" ? money(value) : String(value ?? "") || "None");

/** Old beside new, one row per thing the owner would notice. */
export function rowsFor(change: Change, now = new Date()): Row[] {
  const { changes: lines, make } = change;
  if (make?.type === "discount") {
    const { type, value, startDate, expiryDate, usageLimit } = make.data;
    return [
      { label: "Takes off", from: "New", to: type === "percentage" ? `${value}%` : money(value) },
      ...(startDate ? [{ label: "Starts", from: "", to: dayText(startDate, now) }] : []),
      { label: "Ends", from: "", to: expiryDate ? dayText(expiryDate, now) : "No end date" },
      ...(usageLimit ? [{ label: "Can be used", from: "", to: `${usageLimit} ${usageLimit === 1 ? "time" : "times"}` }] : []),
    ];
  }
  if (make) {
    const { retailPrice, stockLevel, description } = make.data;
    return [
      { label: "Price", from: "", to: retailPrice ? money(retailPrice) : "Not set yet" },
      { label: "Copies", from: "", to: String(stockLevel || 0) },
      ...(description ? [{ label: "Description", from: "", to: description, long: true }] : []),
    ];
  }
  if (change.action === "sale.start") {
    const starts = saleDates(lines, "saleStartsAt"), ends = saleDates(lines, "saleEndsAt");
    const prices = lines.filter((l) => l.field === "salePrice");
    return [
      ...prices.map((l) => ({ label: l.product, from: money(l.was ?? l.from), to: money(l.to) })),
      // A book already set to this sale price only changes its dates or switches back on.
      ...[...new Set(lines.map((l) => l.product))].filter((p) => !prices.some((l) => l.product === p)).map((p) => ({ label: p, from: "", to: "On sale" })),
      ...(starts ? [{ label: "Starts", from: "", to: dayText(starts, now) }] : []),
      { label: "Ends", from: "", to: ends ? dayText(ends, now) : "No end date" },
    ];
  }
  if (change.action === "sale.end") return lines.map((l) => ({ label: l.product, from: "On sale", to: "Regular price" }));
  if (toInventory(change)) {
    return lines.map((l) => (l.field === "request"
      ? { label: l.productId ? l.product : l.label, from: "", to: String(l.to), long: true }
      : { label: l.field === "retailPrice" ? l.product : `${l.product}, ${l.label === "ISBN" ? "ISBN" : l.label.toLowerCase()}`, from: there(l.from, l.field), to: there(l.to, l.field) }));
  }
  const several = new Set(lines.map((l) => l.field)).size > 1;
  return lines.map((l) => {
    const words = WORDS.includes(l.field);
    const show = (v: unknown) => (words ? String(v || "") || "Empty" : l.field === "stockLevel" ? String(v ?? 0) : money(v));
    const row: Row = { label: words || several ? `${l.product}, ${l.label.toLowerCase()}` : l.product, from: show(l.from), to: show(l.to) };
    return words && row.from.length + row.to.length > 40 ? { ...row, long: true } : row;
  });
}

type Tone = "wait" | "good" | "plain";
const TAGS: Record<Change["status"], [string, Tone]> = {
  proposed: ["Needs your yes", "wait"], done: ["Done", "good"], partly: ["Partly done", "wait"], undone: ["Undone", "plain"], dismissed: ["You said no", "plain"],
};
const ANSWERS: Record<NonNullable<Change["answer"]>, [string, Tone]> = {
  waiting: ["Waiting in the inventory app", "wait"], later: ["Put off in the inventory app", "wait"], seen: ["Looked at in the inventory app", "plain"], done: ["Done in the inventory app", "good"], no: ["You said no there", "plain"],
};
export function tagFor(change: Change): [string, Tone] {
  if (!toInventory(change)) return TAGS[change.status];
  if (change.status === "undone") return ["Taken back", "plain"];
  return change.status === "done" ? ANSWERS[change.answer || "waiting"] : TAGS[change.status];
}
/** What the button that reverses a change says; "" when it can't be reversed any more (a request answered there). */
export function undoLabel(change: Change): string {
  if (change.status !== "done" && change.status !== "partly") return "";
  if (!toInventory(change)) return "Undo";
  return !change.answer || change.answer === "waiting" || change.answer === "later" ? "Take it back" : "";
}
export const yesFoot = (change: Change) => (toInventory(change)
  ? "It goes to Approvals in the inventory app. Nothing changes there until you say yes there too."
  : "Checked again when you say yes. You can undo it after.");

export function yesLabel(change: Change): string {
  if (toInventory(change)) return "Send to inventory";
  if (change.action === "discount.create") return "Yes, make it";
  if (change.action === "product.draft") return "Yes, add the draft";
  if (change.action === "sale.start") return "Yes, start the sale";
  if (change.action === "sale.end") return "Yes, end the sale";
  return change.changes.length === 1 ? "Yes, change it" : "Yes, change them";
}

/** "Just now", "10:20 am", "Yesterday, 4:10 pm", "Sunday, 11:02 am", "3 Dec". */
export function whenText(iso: string, now = new Date()): string {
  const at = new Date(iso);
  if (!iso || Number.isNaN(at.getTime())) return "";
  if (now.getTime() - at.getTime() < 90_000) return "Just now";
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(at)) / 86400000);
  const time = `${at.getHours() % 12 || 12}:${String(at.getMinutes()).padStart(2, "0")} ${at.getHours() < 12 ? "am" : "pm"}`;
  if (days <= 0) return time;
  if (days === 1) return `Yesterday, ${time}`;
  if (days < 7) return `${at.toLocaleDateString("en-CA", { weekday: "long" })}, ${time}`;
  return dayText(`${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`, now);
}

export type TodayItem = { id: string; label: string; count: number; /** An admin page, or "" for the inventory app. */ tab: string };
/**
 * One short list of what waits in both apps, from counts the admin already has (no AI, no extra reads). What the alerts
 * at the top of the page say (payment problems, the link) isn't repeated here.
 */
export function todayList({ orders, reviews, messages, inventory }: {
  orders?: number | null; reviews?: number | null; messages?: number | null; inventory?: Array<{ title?: string; count?: number }> | null;
}): TodayItem[] {
  const own: TodayItem[] = [
    { id: "orders", label: "Orders to look at", count: Number(orders) || 0, tab: "orders" },
    { id: "reviews", label: "Reviews to read", count: Number(reviews) || 0, tab: "reviews" },
    { id: "messages", label: "Messages to answer", count: Number(messages) || 0, tab: "messages" },
  ];
  const app = (Array.isArray(inventory) ? inventory : []).filter((i) => i?.title).slice(0, 6)
    .map((i, n) => ({ id: `inventory-${n}`, label: String(i.title).slice(0, 80), count: Number(i.count) || 0, tab: "" }));
  return [...own, ...app].filter((i) => i.count > 0);
}

export type SayBlock = { list: false; text: string } | { list: true; items: string[] };
/** An answer's paragraphs and dash lists. */
export function sayBlocks(say: string): SayBlock[] {
  const out: SayBlock[] = [];
  for (const raw of String(say || "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const item = /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(line);
    const last = out.at(-1);
    if (item && last?.list) last.items.push(item[1]);
    else if (item) out.push({ list: true, items: [item[1]] });
    else out.push({ list: false, text: line });
  }
  return out;
}
/** "**Harbour Light**, 15 copies" → [["Harbour Light", true], [", 15 copies", false]] */
export const boldParts = (text: string): Array<[string, boolean]> =>
  text.split(/\*\*(.+?)\*\*/g).map((part, i): [string, boolean] => [part, i % 2 === 1]).filter(([part]) => part);
