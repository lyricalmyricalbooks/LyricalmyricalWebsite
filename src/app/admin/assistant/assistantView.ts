// How the Assistant's changes, times and to-do list read on screen (pure; tested in assistantView.test.ts).
import type { Change, ChangeLine, Entry, Goal, Rule } from "./assistantApi";

export type Row = { label: string; from: string; to: string; /** Too long for one line: old and new are stacked. */ long?: boolean; /** A colour, shown beside its code. */ swatches?: [string, string]; /** Drafted words the owner can put in their own way. */ line?: { productId: string; field: string } };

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

const WORDS = ["title", "subtitle", "isbn", "description", "metaTitle", "metaDescription", "artistBio"];
const saleDates = (lines: ChangeLine[], field: string) => lines.find((l) => l.field === field && l.to)?.to;

/** A page's words without its layout marks. */
export const plainPage = (html: unknown): string => String(html ?? "").replace(/<li[^>]*>/gi, "• ").replace(/<\/(?:p|h[1-6]|li|div)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\n{2,}/g, "\n").trim();
const list = (value: unknown) => (Array.isArray(value) && value.length ? value.join(", ") : "None");

/** What would happen to each review, with the reader's own words under it. */
function reviewRows(lines: ChangeLine[]): Row[] {
  const verdicts = new Set(lines.filter((l) => l.field === "status").map((l) => l.to));
  return lines.filter((l) => l.field !== "verified").map((l) => (l.field === "reply"
    ? { label: `${l.product}: your reply`, from: l.quote || "", to: l.to?.body || "No reply", long: true }
    : { label: verdicts.size > 1 || l.field !== "status" ? `${l.product}: ${l.label.toLowerCase()}` : l.product, from: "", to: l.quote || "No words, only stars", long: true }));
}
const saysRows = (change: Change, now: Date): Row[] => (change.says || []).map(({ label, text }) => ({ label, from: "", to: written(text, now), ...(text.length > 40 ? { long: true } : {}) }));
function codeRow(l: ChangeLine, now: Date): Row {
  if (l.shown) return { label: l.label, ...l.shown, ...(isLong(l.shown.from, l.shown.to) ? { long: true } : {}) };
  const show = (v: any) => (l.field === "value" ? (l.kind === "percentage" ? `${v}%` : money(v)) : l.field === "isActive" ? (v ? "Yes" : "No")
    : l.field === "usageLimit" ? (v ? `${v} times` : "Any number of times") : v ? dayText(v, now) : l.field === "expiryDate" ? "No end date" : "Straight away");
  return { label: l.label, from: show(l.from), to: show(l.to) };
}

/** A request: it is sent to the inventory app and answered there. */
export const toInventory = (change: Change) => change.action === "inventory.request";
/** A value in the inventory app; a price in another currency arrives as "40 USD". */
const there = (value: unknown, field: string) => (field === "retailPrice" && typeof value === "number" ? money(value) : String(value ?? "") || "None");

/** Steps on orders and customers (functions/assistantOrders.js): their rows say what was and what will be. */
const OF_ORDERS = ["orderWork", "orderAddress", "orderTracking", "customerNote"];

/** What the server wrote out, with its dates as the owner reads them. */
const written = (text: string, now: Date) => text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => dayText(d, now));
const isLong = (from: string, to: string) => from.length + to.length > 40 || /\n/.test(from + to);
const hex = (v: string) => (/^#[0-9a-f]{3,8}$/i.test(v) ? v : "");
/** The website itself: each thing by its own name, with where it is when that isn't plain from the rest. */
function siteRows(lines: ChangeLine[], now: Date): Row[] {
  const oneplace = lines.length > 1 && new Set(lines.map((l) => l.product)).size === 1;
  return lines.map((l) => {
    const to = written(l.shown!.to, now), was = written(l.shown!.from, now), from = was === "Nothing" && l.from === null && typeof l.to === "object" ? "" : was;
    return { label: oneplace ? l.label : `${l.product}: ${l.label}`, from, to, ...(isLong(from, to) ? { long: true } : {}), ...(hex(from) || hex(to) ? { swatches: [hex(from), hex(to)] as [string, string] } : {}) };
  });
}

/** Old beside new, one row per thing the owner would notice. */
export function rowsFor(change: Change, now = new Date()): Row[] {
  const { make } = change, lines = change.changes.filter((l) => !l.quiet);
  if (change.press) return saysRows(change, now);
  if (make?.type === "discount") {
    const { type, value, startDate, expiryDate, usageLimit } = make.data;
    return [
      ...(["percentage", "fixed"].includes(type) ? [{ label: "Takes off", from: "New", to: type === "percentage" ? `${value}%` : money(value) }] : []),
      ...saysRows(change, now),
      ...(startDate ? [{ label: "Starts", from: "", to: dayText(startDate, now) }] : []),
      { label: "Ends", from: "", to: expiryDate ? dayText(expiryDate, now) : "No end date" },
      ...(usageLimit ? [{ label: "Can be used", from: "", to: `${usageLimit} ${usageLimit === 1 ? "time" : "times"}` }] : []),
    ];
  }
  if (make && OF_ORDERS.includes(make.type)) {
    return lines.map((l) => {
      const { from, to } = l.shown!;
      const words = l.field === "customer.note" || l.field === "order.hold" || l.field === "order.release" || l.field === "order.confirm_address" || l.field === "order.checked_and_packed";
      // One address or parcel at a time: its order is in the title already.
      return { label: /^(order|customer)\./.test(l.field) ? `${l.product}, ${l.label.toLowerCase()}` : l.label, from, to, ...(words && from.length + to.length > 24 || from.length + to.length > 40 ? { long: true } : {}) };
    });
  }
  if (make?.type === "orderNote") return [{ label: "Only you see it", from: "", to: String(make.data.note), long: true }];
  if (make?.type === "collection") {
    return [
      { label: "Books", from: "", to: list(make.data.books?.map((b: { title: string }) => b.title)), long: make.data.books?.length > 1 },
      ...(make.data.description ? [{ label: "Description", from: "", to: make.data.description, long: true }] : []),
      { label: "In the menu", from: "", to: "Not until you add it" },
    ];
  }
  if (make?.type === "page") {
    return [
      { label: make.data.copyOf ? "New words, kept beside the page there now" : "The page", from: "", to: plainPage(make.data.body), long: true },
      ...(make.data.seoTitle ? [{ label: "Search title", from: "", to: make.data.seoTitle }] : []),
      ...(make.data.metaDescription ? [{ label: "Search description", from: "", to: make.data.metaDescription, long: true }] : []),
      { label: "Shoppers see it", from: "", to: "Not until you publish it" },
    ];
  }
  if (make?.type === "rule") return [{ label: "It will follow", from: "", to: String(make.data.text), long: true }];
  if (make?.type === "goal") {
    const { steps = [], pack = [] } = make.data;
    const copies = pack.reduce((n: number, p: { copies: number }) => n + Number(p.copies || 0), 0);
    return [
      ...steps.map((s: { title: string; by: string }) => ({ label: s.title, from: "", to: s.by ? `By ${dayText(s.by, now)}` : "Any day" })),
      ...(copies ? [{ label: "Packing list it remembers", from: "", to: `${copies} ${copies === 1 ? "copy" : "copies"}` }] : []),
    ];
  }
  if (make?.type === "goalStep") return make.data.stop ? [{ label: make.data.title, from: "Open", to: "Stopped" }] : (make.data.done || []).map((s: { title: string }) => ({ label: s.title, from: "", to: "Done" }));
  if (make) {
    const { retailPrice, stockLevel, description } = make.data;
    return [
      { label: "Price", from: "", to: retailPrice ? money(retailPrice) : "Not set yet" },
      { label: "Copies", from: "", to: String(stockLevel || 0) },
      ...(description ? [{ label: "Description", from: "", to: description, long: true }] : []),
    ];
  }
  if (change.action === "reviews.update") return reviewRows(lines);
  if (change.action === "discount.create") return [...lines.map((l) => codeRow(l, now)), ...saysRows(change, now)];
  if (change.action === "site.set" || change.action === "site.setup") return siteRows(lines, now);
  if (change.action === "discount.update") return lines.map((l) => codeRow(l, now));
  if (change.action === "collection.books") return lines.map((l) => ({ label: l.product, from: list(l.from), to: list(l.to), long: list(l.from).length + list(l.to).length > 40 }));
  if (change.action === "page.draft") return lines.map((l) => ({ label: l.label, from: plainPage(l.from) || "Empty", to: plainPage(l.to), long: true }));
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
  // The name above the rows already says which book it is.
  const named = !!change.job && new Set(lines.map((l) => l.product)).size === 1;
  return lines.map((l) => {
    if (l.shown) {
      const what = /^(ISBN|SKU)/.test(l.label) ? l.label : l.label.toLowerCase();
      return { label: named ? l.label : l.field === "edition" ? l.product : `${l.product}, ${what}`, ...l.shown, ...(l.shown.from.length + l.shown.to.length > 40 ? { long: true } : {}) };
    }
    const words = WORDS.includes(l.field);
    const show = (v: unknown) => (words ? String(v || "") || "Empty" : l.field === "stockLevel" ? String(v ?? 0) : money(v));
    const row: Row = { ...(words && change.action === "product.update" ? { line: { productId: l.productId, field: l.field } } : {}), label: named && words ? (l.label === "ISBN" ? "ISBN" : l.label) : words || several ? `${l.product}, ${l.label === "ISBN" ? "ISBN" : l.label.toLowerCase()}` : l.product, from: show(l.from), to: show(l.to) };
    return words && row.from.length + row.to.length > 40 ? { ...row, long: true } : row;
  });
}

type Tone = "wait" | "good" | "plain";
const TAGS: Record<Change["status"], [string, Tone]> = {
  proposed: ["Needs your yes", "wait"], done: ["Done", "good"], partly: ["Partly done", "wait"], undone: ["Undone", "plain"], dismissed: ["You said no", "plain"],
  pressing: ["Being done", "wait"], unsure: ["Check this one", "wait"],
};
const ANSWERS: Record<NonNullable<Change["answer"]>, [string, Tone]> = {
  waiting: ["Waiting in the inventory app", "wait"], later: ["Put off in the inventory app", "wait"], seen: ["Looked at in the inventory app", "plain"], done: ["Done in the inventory app", "good"], no: ["You said no there", "plain"],
};
export function tagFor(change: Change): [string, Tone] {
  if (change.press && change.status === "proposed") return ["Waits for your press", "wait"];
  if (!toInventory(change)) return TAGS[change.status];
  if (change.status === "undone") return ["Taken back", "plain"];
  return change.status === "done" ? ANSWERS[change.answer || "waiting"] : TAGS[change.status];
}
/** What the button that reverses a change says; "" when it can't be reversed any more (a request answered there). */
export function undoLabel(change: Change): string {
  if (change.press) return "";
  if (change.status !== "done" && change.status !== "partly") return "";
  if (!toInventory(change)) return "Undo";
  return !change.answer || change.answer === "waiting" || change.answer === "later" ? "Take it back" : "";
}
export const yesFoot = (change: Change) => (change.press ? "Checked once more when you press. There is no Undo after." : toInventory(change)
  ? "It goes to Approvals in the inventory app. Nothing changes there until you say yes there too."
  : "Checked again when you say yes. You can undo it after.");

/** Where the owner finishes something the Assistant only drafts; null when there is nothing left to do. */
export function finishLink(change: Change): { label: string; href: string } | null {
  if (change.status !== "done") return null;
  if (change.action === "order.work" && ["confirm_address", "packed", "ready_early"].includes(change.make?.data.act)) return { label: "Open Orders", href: "#orders" };
  if (change.action === "page.draft") return { label: "Read and publish it", href: "#designer?tab=pages" };
  return change.make?.type === "collection" ? { label: "Add it to the menu", href: "#designer?tab=menus" } : null;
}

const ORDER_YES: Record<string, string> = {
  hold: "Yes, hold", release: "Yes, take off hold", confirm_address: "Yes, it is right", packed: "Yes, packed", not_packed: "Yes, not packed", ready_early: "Yes, send it early", archive: "Yes, archive", unarchive: "Yes, bring back", checked_and_packed: "Yes, all packed",
};
export function yesLabel(change: Change): string {
  if (toInventory(change)) return "Send to inventory";
  if (change.action === "discount.create") return change.make?.data.method === "automatic" ? "Yes, start it" : change.make ? "Yes, make it" : "Yes, make them";
  if (change.action === "product.draft") return "Yes, add the draft";
  if (change.action === "page.draft") return change.make ? "Yes, keep the draft" : "Yes, change the draft";
  if (change.action === "collection.make") return "Yes, make it";
  if (change.action === "order.note") return "Yes, add the note";
  if (change.action === "order.work") return ORDER_YES[String(change.make?.data.act)] || "Yes, change it";
  if (change.action === "order.address") return "Yes, correct it";
  if (change.action === "customer.note") return "Yes, save it";
  if (change.action === "reviews.update") {
    const says = new Set(change.changes.filter((l) => l.field !== "verified").map((l) => (l.field === "status" ? l.to : l.field)));
    if (says.size === 1) return says.has("approved") ? "Yes, approve" : says.has("rejected") ? "Yes, keep off" : says.has("reply") ? "Yes, post the reply" : "Yes, change it";
  }
  if (change.action === "discount.update" && change.changes.some((l) => l.field === "isActive" && !l.to)) return "Yes, end it";
  if (change.action === "goal.open") return "Yes, keep it open";
  if (change.action === "goal.step") return change.make?.data.stop ? "Yes, stop it" : "Yes, tick it off";
  if (change.action === "rule.add") return "Yes, follow it";
  if (change.action === "sale.start") return "Yes, start the sale";
  if (change.action === "sale.end") return "Yes, end the sale";
  return change.changes.length === 1 ? "Yes, change it" : "Yes, change them";
}

/** Changes that belong to one bigger job stand together, first part first (the list is newest first); the rest stand alone. */
export type Waiting = { id: string; title: string; changes: Change[] };
export function waitingGroups(changes: Change[]): Waiting[] {
  const out: Waiting[] = [];
  for (const c of changes) {
    const group = c.job && out.find((g) => g.id === c.job!.key);
    if (group) group.changes.unshift(c);
    else out.push({ id: c.job?.key || c.id, title: c.job?.title || c.summary, changes: [c] });
  }
  return out;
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

/* ── The morning note and the record ── */

/** One owner, one shop: this admin only ever opens for Julian. */
const OWNER = "Julian";
export function greeting(now = new Date()): string {
  const h = now.getHours();
  return `Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}, ${OWNER}`;
}
const LONG_DAY = (d: Date) => `${d.toLocaleDateString("en-CA", { weekday: "long" })} ${d.getDate()} ${d.toLocaleDateString("en-CA", { month: "long" })}`;
export function noteLine(items: number, now = new Date()): string {
  return `${LONG_DAY(now)}. ${items === 0 ? "Nothing needs you in either app." : `${items} ${items === 1 ? "thing" : "things"} for today, from both apps.`}`;
}
/* ── The weekly look back ── */

/** "14 to 20 December", "28 December to 3 January" */
export function weekRange(from: string, to: string): string {
  const day = (iso: string, month: boolean) => { const d = new Date(`${iso}T12:00:00`); return `${d.getDate()}${month ? ` ${d.toLocaleDateString("en-CA", { month: "long" })}` : ""}`; };
  return `${day(from, from.slice(0, 7) !== to.slice(0, 7))} to ${day(to, true)}`;
}
export const weekAgainst = (now: number, before: number): string => (now === before ? "Same as the week before" : `${Math.abs(now - before)} ${now > before ? "more" : "fewer"} than the week before`);
export const WEEK_TAGS: Record<string, [string, Tone]> = { waiting: ["Needs your yes", "wait"], done: ["Done", "good"], undone: ["Undone", "plain"], no: ["You said no", "plain"], late: ["Not answered", "plain"] };

/* ── Jobs kept open ── */

/** "Today", "Tomorrow", "3 Jan", "15 days late" */
export function stepDay(by: string, now = new Date()): { text: string; late: boolean } | null {
  const at = Date.parse(`${by}T12:00:00Z`);
  if (!Number.isFinite(at)) return null;
  const days = Math.round((at - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12)) / 86400000);
  if (days < 0) return { text: `${-days} ${days === -1 ? "day" : "days"} late`, late: true };
  return { text: days === 0 ? "Today" : days === 1 ? "Tomorrow" : dayText(by, now), late: false };
}
/** Under an open job's name: what comes next, and how far along it is. */
export function goalLine(goal: Goal, now = new Date()): string {
  if (goal.status !== "open") return goal.status === "done" ? "Done" : "Stopped";
  const next = goal.steps.find((s) => !s.done), day = next && stepDay(next.by, now);
  const when = day && (/^[A-Z]/.test(day.text) ? day.text.toLowerCase() : day.late ? day.text : `by ${day.text}`);
  return `${next ? `Next: ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}${when ? `, ${when}` : ""}. ` : ""}${goal.steps.filter((s) => s.done).length}\u00a0of\u00a0${goal.steps.length}\u00a0done`;
}

/** Under a rule: whether this note went by it, or since when it is followed. */
export function ruleLine(rule: Rule, used: string[], now = new Date()): string {
  if (used.includes(rule.id)) return now.getHours() < 12 ? "Used this morning" : "Used today";
  const at = new Date(rule.at);
  return Number.isNaN(at.getTime()) ? "" : at.toDateString() === now.toDateString() ? "Told today" : `Told on ${at.getDate()} ${at.toLocaleDateString("en-CA", { month: "long" })}`;
}
/** On a phone, a page opened from the Assistant has its own title. */
export const assistantTitle = (view?: string): string => (view === "as-entry" ? "Record" : view === "as-yes" ? "Needs your yes" : "");

/** "Today", "Yesterday", "Sunday 20 December" */
export function dayGroup(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime()) / 86400000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${LONG_DAY(at)}${at.getFullYear() === now.getFullYear() ? "" : ` ${at.getFullYear()}`}`;
}
export const clock = (iso: string): string => {
  const at = new Date(iso);
  return `${at.getHours() % 12 || 12}:${String(at.getMinutes()).padStart(2, "0")} ${at.getHours() < 12 ? "am" : "pm"}`;
};

/** What an entry prepared: the shop's own changes, or what the inventory app wrote down. */
export type Did = { id: string; summary: string; tag: [string, Tone]; rows: Row[]; status: string; answeredAt: string; undoneAt: string; change?: Change };
const THERE: Record<string, [string, Tone]> = { waiting: ["Waiting", "wait"], done: ["Done", "good"], undone: ["Undone", "wait"], no: ["You said no", "plain"] };
export function didOf(entry: Entry, changes: Change[]): Did[] {
  const own = entry.changeIds.flatMap((id) => changes.find((c) => c.id === id) || []).map((c): Did => ({
    id: c.id, summary: c.summary, tag: c.status === "undone" ? [tagFor(c)[0], "wait"] : tagFor(c), rows: rowsFor(c), status: c.status, answeredAt: c.appliedAt, undoneAt: c.undoneAt, change: c,
  }));
  return [...own, ...entry.did.map((d, i): Did => ({ id: `${entry.id}-${i}`, summary: d.summary, tag: THERE[d.status] || THERE.waiting, rows: d.rows.map((r) => ({ ...r, long: r.from.length + r.to.length > 40 })), status: d.status, answeredAt: d.answeredAt || "", undoneAt: "" }))];
}
export function entryTitle(entry: Entry, did: Did[]): string {
  if (!did.length) return entry.words;
  return did.length === 1 ? did[0].summary : `${did[0].summary}, and ${did.length - 1} more`;
}
export function entryWho(entry: Entry): string {
  if (entry.kind === "practice") return /\d+ of \d+/.exec(entry.say)?.[0].concat(" right") || "Practice";
  if (entry.kind === "request") return entry.from === "inventory" ? "Inventory asked the website" : "The website asked inventory";
  return entry.from === "inventory" ? "You asked in inventory" : "You asked on the website";
}
export function entryTag(entry: Entry, did: Did[]): [string, Tone] {
  if (entry.wrong) return ["Marked wrong", "wait"];
  if (entry.kind === "practice") return /rests until/.test(entry.say) ? ["Didn't pass", "wait"] : ["Passed", "good"];
  if (entry.kind === "reply") return ["Drafted", "plain"];
  // One that still needs an answer matters more than the ones already settled.
  return did.find((d) => d.tag[1] === "wait")?.tag || did[0]?.tag || ["Answered", "plain"];
}
/** "less than 1 cent", "6 cents", "$1.20" */
export function costWords(micros: number): string {
  if (!micros) return "no cost";
  const cents = Math.round(micros / 1e4);
  return cents < 1 ? "less than 1 cent" : cents === 1 ? "1 cent" : cents < 100 ? `${cents} cents` : `$${(micros / 1e6).toFixed(2)}`;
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
