// The stock list and every way it is changed: one title, several at once, cost prices and the low-stock line. The Inventory
// page on a computer and the phone's Stock screens both use it, so a count is saved, asked about and undone the same way on
// each. What is read is kept here, so the phone's list and the title opened from it show the same counts.
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { adminApi } from "./api";
import { getOrdersCached } from "./ordersCache";
import { inventoryApi } from "./inventoryApi";
import { inventoryLinkApi } from "./inventoryLinkApi";
import { isStockLinked, type InventoryLinks } from "./inventoryLink";
import { shopDayKey } from "../lib/shopDay";
import { buildInventory, inventoryToCsv, lowStockThreshold, waitingReaders, wakesRestockEmails, type AdjustReason, type InventoryRow, type StockChange } from "./inventoryInsights";

type Ask = (o: { title: string; message: string; confirmLabel: string }) => Promise<boolean>;
type Toast = (text: string, o?: { tone?: "ok" | "warn" | "err"; actionLabel?: string; onAction?: () => void }) => void;
export type StockItem = { row: InventoryRow; ch: StockChange };
type Kept = {
  books: any[]; orders: any[]; costs: Record<string, number>; settings: any; links: InventoryLinks;
  /** Parts that fell back to defaults because they couldn't be read (low-stock line, cost prices, inventory app links). */
  partial: string[];
  loading: boolean; failed: boolean; readAt: number; saving: ReadonlySet<string>;
};
const EMPTY: Kept = { books: [], orders: [], costs: {}, settings: {}, links: {}, partial: [], loading: true, failed: false, readAt: 0, saving: new Set() };
let kept = EMPTY;
const watching = new Set<() => void>();
const put = (next: Partial<Kept>) => { kept = { ...kept, ...next }; watching.forEach((f) => f()); };
const watch = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
/** Signing out. */
export const forgetInventory = () => put(EMPTY);

// Rows (and the bulk save) already being saved: a fast second press must not apply the change twice.
const inFlight = new Set<string>();
let bulkInFlight = false;

export const rowName = (r: InventoryRow) => (r.edition ? `${r.title} (${r.edition})` : r.title);

async function load() {
  put({ failed: false, loading: true });
  const missed: string[] = [];
  const orEmpty = (label: string) => (e: unknown) => { console.error(e); missed.push(label); return {} as any; };
  try {
    const [books, o, settings, costs, links] = await Promise.all([
      adminApi.getAllBooks(), getOrdersCached({ scope: "all" }),
      inventoryApi.lowStockSetting().catch(orEmpty("the saved low-stock line")), inventoryApi.costs().catch(orEmpty("cost prices")),
      inventoryLinkApi.links().catch(orEmpty("which books the inventory app counts")),
    ]);
    put({ partial: missed, books, links, settings, costs, orders: o.filter((x: any) => x.paymentStatus === "paid" && x.isTest !== true), readAt: Date.now() });
  } catch (e) { console.error(e); put({ failed: true }); }
  finally { put({ loading: false }); }
}

const applyLocal = (r: InventoryRow, to: number) => put({ books: kept.books.map((b) => {
  if (b.id !== r.bookId) return b;
  if (!r.variantId) return { ...b, stockLevel: to };
  return { ...b, variants: (b.variants || []).map((v: any) => (v?.id === r.variantId ? { ...v, stock: to, stockLevel: to } : v)) };
}) });

/** The rows on screen, as a spreadsheet file. */
export function saveInventoryCsv(rows: InventoryRow[]) {
  const url = URL.createObjectURL(new Blob([inventoryToCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = `inventory-${shopDayKey(Date.now())}.csv`; a.click();
  URL.revokeObjectURL(url);
}

/** `keep`: what was read in the last minute is good enough (the phone opens a title over the list). */
export function useInventory({ ask: asker, toast, keep = false }: { ask: Ask; toast: Toast; keep?: boolean }) {
  const s = useSyncExternalStore(watch, () => kept);
  const say = useRef({ ask: asker, toast }); say.current = { ask: asker, toast };
  const ask: Ask = (o) => say.current.ask(o);
  useEffect(() => { if (!keep || kept.failed || Date.now() - kept.readAt > 60_000) void load(); }, [keep]);

  const threshold = lowStockThreshold(s.settings);
  const everything = useMemo(() => buildInventory(s.books, s.orders, threshold), [s.books, s.orders, threshold]);
  const linked = (r: InventoryRow) => r.kind === "stock" && isStockLinked(s.links, r.bookId, r.variantId);

  /** After the inventory app link changes stock: re-read the books only. */
  const refreshBooks = async () => {
    try { put({ books: await adminApi.getAllBooks() }); }
    catch (e) { console.error(e); say.current.toast("Stock changed, but the list couldn't be refreshed. Reload the page to see the new counts.", { tone: "warn" }); }
  };

  /** Readers who will be emailed if a row goes from none to some; asks first. false = the owner cancelled. */
  const confirmRestockEmails = async (items: Array<{ row: InventoryRow; from: number; to: number }>) => {
    const waking = items.filter((i) => wakesRestockEmails(i.row.book, i.from, i.to));
    if (!waking.length) return true;
    let readers = 0;
    try {
      for (const bookId of [...new Set(waking.map((w) => w.row.bookId))]) {
        const alerts = await inventoryApi.stockAlerts(bookId);
        waking.filter((w) => w.row.bookId === bookId).forEach((w) => { readers += waitingReaders(alerts, w.row.variantId); });
      }
    } catch { return ask({ title: "Back in stock", confirmLabel: "Save anyway", message: "Readers who asked to hear when this is back in stock may be emailed. Their sign-ups couldn't be checked just now." }); }
    if (!readers) return true;
    return ask({
      title: "Readers will be emailed", confirmLabel: "Save and email them",
      message: `${readers} reader${readers === 1 ? " is" : "s are"} waiting for ${waking.length === 1 ? rowName(waking[0].row) : "these books"} and will be emailed that ${waking.length === 1 ? "it's" : "they're"} back in stock.`,
    });
  };

  // Undo puts back the difference (not the old absolute number), so a sale since is kept.
  const undo = async (r: InventoryRow, done: { from: number; to: number }) => {
    const res = await inventoryApi.adjustStock(r.bookId, r.variantId, { kind: "delta", delta: done.from - done.to }, { reason: "Undo", title: r.title, edition: r.edition })
      .catch(() => null);
    if (res?.ok) { applyLocal(r, res.to); say.current.toast(`${rowName(r)} back to ${res.to}`); } else say.current.toast(`Could not undo ${rowName(r)}`, { tone: "err" });
    return !!res?.ok;
  };

  /** One change through the safe path. Returns the change made, or null. `settled`: it was saved or refused, not called off. */
  const change = async (r: InventoryRow, ch: StockChange, why: AdjustReason, opts: { settled?: () => void; undone?: () => void } = {}): Promise<{ from: number; to: number } | null> => {
    if (inFlight.has(r.id)) return null;
    inFlight.add(r.id);
    put({ saving: new Set(kept.saving).add(r.id) });
    let confirmed = false;
    try {
      const preview = ch.kind === "delta" ? Math.max(0, r.stock + ch.delta) : ch.to;
      if (!(await confirmRestockEmails([{ row: r, from: r.stock, to: preview }]))) return null;
      confirmed = true;
      const meta = { reason: why, title: r.title, edition: r.edition };
      let res = await inventoryApi.adjustStock(r.bookId, r.variantId, ch, meta);
      if (!res.ok && res.reason === "conflict" && ch.kind === "set") {
        const go = await ask({
          title: "Stock changed since you opened the page", confirmLabel: `Set to ${ch.to}`,
          message: `This changed to ${res.live} since you opened the page (a sale?) — set it to ${ch.to} anyway?`,
        });
        if (!go) { applyLocal(r, res.live ?? r.stock); return null; }
        res = await inventoryApi.adjustStock(r.bookId, r.variantId, ch, { ...meta, force: true });
      }
      if (!res.ok) {
        say.current.toast(res.reason === "missing" ? `${rowName(r)} no longer exists. Reload the page.`
          : res.reason === "linked" ? `${rowName(r)} is counted in the inventory app. Change it there; the website follows.`
          : `${rowName(r)} isn't counted, so its stock can't be changed here.`, { tone: "err" });
        return null;
      }
      const made = { from: res.from, to: res.to };
      applyLocal(r, made.to);
      if (made.from !== made.to) say.current.toast(`${rowName(r)}: ${made.from} → ${made.to}`, { actionLabel: "Undo", onAction: () => { void undo(r, made).then((ok) => { if (ok) opts.undone?.(); }); } });
      return made;
    } catch (e) { console.error(e); say.current.toast(`Could not update ${rowName(r)}`, { tone: "err" }); return null; }
    finally {
      inFlight.delete(r.id);
      const n = new Set(kept.saving); n.delete(r.id); put({ saving: n });
      if (confirmed) opts.settled?.();
    }
  };

  /** Several counts and cost prices at once. `null`: called off, or already saving. Each row says what came of it. */
  const saveMany = async (items: StockItem[], costs: Array<[bookId: string, cost: number | null]>, why: AdjustReason) => {
    if (bulkInFlight) return null;
    bulkInFlight = true;
    try {
      const plans = items.map(({ row, ch }) => { const c = ch.kind === "set" ? { ...ch, expected: row.stock } : ch; return { row, ch: c, from: row.stock, to: c.kind === "delta" ? Math.max(0, row.stock + c.delta) : c.to }; });
      if (!(await confirmRestockEmails(plans))) return null;
      const out: Record<string, { ok: boolean; text: string }> = {};
      const settled = await Promise.allSettled(plans.map(async ({ row, ch }) => {
        const res = await inventoryApi.adjustStock(row.bookId, row.variantId, ch, { reason: why, title: row.title, edition: row.edition });
        if (res.ok) { applyLocal(row, res.to); out[row.id] = { ok: true, text: `${res.from} → ${res.to}` }; }
        else out[row.id] = { ok: false, text: res.reason === "conflict" ? `Changed to ${res.live} meanwhile — not saved` : "Not saved" };
      }));
      settled.forEach((x, i) => { if (x.status === "rejected") out[plans[i].row.id] = { ok: false, text: "Could not save — try again" }; });
      const costResults = await Promise.allSettled(costs.map(([id, v]) => inventoryApi.setCost(id, v)));
      const next = { ...kept.costs };
      costResults.forEach((c, i) => { if (c.status === "fulfilled") { const [id, v] = costs[i]; if (v) next[id] = v; else delete next[id]; } });
      put({ costs: next });
      const failedCosts = costs.filter((_, i) => costResults[i].status === "rejected").map(([id]) => id);
      const okCount = Object.values(out).filter((x) => x.ok).length, failCount = Object.values(out).length - okCount;
      say.current.toast(!items.length && !failedCosts.length ? `Cost price${costs.length === 1 ? "" : "s"} saved` : `${okCount} saved${failCount ? `, ${failCount} not saved (still filled in)` : ""}${failedCosts.length ? `, ${failedCosts.length} cost price(s) not saved (still filled in)` : ""}`, { tone: failCount || failedCosts.length ? "warn" : "ok" });
      return { out, failedCosts: new Set(failedCosts) };
    } finally { bulkInFlight = false; }
  };

  /** The low-stock line, for the whole shop. */
  const saveThreshold = async (n: number) => {
    const was = kept.settings;
    if (n === lowStockThreshold(was)) return;
    put({ settings: { ...was, inventory: { ...(was.inventory || {}), lowStockThreshold: n } } });
    try { await inventoryApi.setLowStockThreshold(n); say.current.toast(`Low-stock line saved: ${n}`); }
    catch { put({ settings: was }); say.current.toast("Could not save the low-stock line", { tone: "err" }); }
  };

  return { ...s, threshold, everything, linked, load, refreshBooks, change, saveMany, saveThreshold, setLinks: (links: InventoryLinks) => put({ links }) };
}
