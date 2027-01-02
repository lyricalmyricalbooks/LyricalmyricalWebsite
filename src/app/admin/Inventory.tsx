import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, History, Minus, PackagePlus, Plus, SlidersHorizontal } from "lucide-react";
import { inventoryApi, type InventoryLogEntry } from "./inventoryApi";
import { InventoryLinkPanel } from "./InventoryLinkPanel";
import { useSubTab } from "./settingsLayout";
import { rowName, saveInventoryCsv, useInventory } from "./useInventory";
import { smallPhotoUrl } from "../features/site/photoSources";
import {
  inventorySummary, parseCost, parseReceive, parseStock, ADJUST_REASONS, STATUS_LABELS,
  type AdjustReason, type InventoryRow, type StockStatus,
} from "./inventoryInsights";
import {
  Checkbox, DataTable, Dialog, Drawer, EmptyState, ErrorState, IconButton, InkButton, LoadingState,
  Pagination, PrimaryButton, SearchField, SecondaryButton, SelectField, StatusBadge, TabPanel, Tabs,
  ToastProvider, useRisoToast, type BadgeTone, type Column,
} from "./riso/components";
import { Glyph } from "./riso/bento";

const TONE: Record<StockStatus, BadgeTone> = {
  out: "danger", low: "warning", reprint: "info", ok: "success", digital: "neutral", untracked: "neutral", bundle: "primary", giftCard: "neutral",
};
/** Phone rows say a status as glyph + word, like the badges do. */
const GLYPH: Partial<Record<BadgeTone, string>> = { danger: "✕", warning: "⚠", success: "✓", info: "◷" };
const PAGE_SIZE = 25;
/** The status filters; the toolbar shows only those with titles in them, plus All and the open one. */
const STATUS_CHIPS: Array<{ id: Tab; label: string }> = [
  { id: "all", label: "All" }, { id: "out", label: "Out of stock" }, { id: "low", label: "Low stock" }, { id: "reprint", label: "Reprint soon" },
  { id: "ok", label: "In stock" }, { id: "digital", label: "Digital" }, { id: "untracked", label: "Not tracked" }, { id: "other", label: "Box sets & gift cards" },
];
/** A cover stand-in when a book has no photo: one of four pastel blocks, the same for a book every time. */
const swatchTone = (id: string) => [...String(id)].reduce((n, c) => n + c.charCodeAt(0), 0) % 4;
type Tab = "all" | "out" | "low" | "reprint" | "ok" | "digital" | "untracked" | "other";
const inTab = (r: InventoryRow, t: Tab) => t === "all" || (t === "other" ? r.status === "bundle" || r.status === "giftCard" : r.status === t);
const money = (n: number) => `CA$${n.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Non-destructive yes/no question (the Riso ConfirmDialog is styled for deleting). */
function useAsk() {
  const [state, setState] = useState<null | { title: string; message: string; confirmLabel: string; resolve: (v: boolean) => void }>(null);
  const ask = useCallback((o: { title: string; message: string; confirmLabel: string }) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const done = (v: boolean) => { state?.resolve(v); setState(null); };
  const node = (
    <Dialog open={!!state} onClose={() => done(false)} title={state?.title || ""}
      footer={<><SecondaryButton data-autofocus onClick={() => done(false)}>Cancel</SecondaryButton><PrimaryButton onClick={() => done(true)}>{state?.confirmLabel}</PrimaryButton></>}>
      <p className="rp-card-desc" style={{ margin: 0, fontSize: "14px" }}>{state?.message}</p>
    </Dialog>
  );
  return [ask, node] as const;
}

const PHONE_MQ = "(max-width: 767px)";
/** A small cover for a phone row: the book's first photo (its smallest good copy), else its cover image. */
const rowCoverUrl = (r: InventoryRow): string => {
  const first = r.book?.photos?.[0];
  return (typeof first === "string" ? first : smallPhotoUrl(first, 80)) || (typeof r.book?.coverImage === "string" ? r.book.coverImage : "");
};

function InventoryPage({ onEditBook, onAddBook, subTab, onSubTabChange }: InventoryProps) {
  const toast = useRisoToast();
  const [ask, askNode] = useAsk();
  const stock = useInventory({ ask, toast });
  const { books, costs, loading, failed, partial, saving, threshold, everything, linked, load, refreshBooks, change, setLinks } = stock;
  const [tab, setTab] = useState<Tab>("all");
  // Phones (concept A): the table becomes a sheet of rows with a − / count / + stepper.
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(PHONE_MQ).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_MQ);
    const on = () => setPhone(!!mq?.matches);
    mq?.addEventListener?.("change", on);
    return () => mq?.removeEventListener?.("change", on);
  }, []);
  // Page sub tabs: the stock list, and the link to the inventory app.
  const [view, setView] = useSubTab<"inv-stock" | "inv-link">("inv-stock", subTab, onSubTabChange);
  const [q, setQ] = useState("");
  const [thresholdDraft, setThresholdDraft] = useState(String(threshold));
  useEffect(() => setThresholdDraft(String(threshold)), [threshold]);
  const [showHidden, setShowHidden] = useState(false);
  const [reason, setReason] = useState<AdjustReason>("Count correction");
  const [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [receiving, setReceiving] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);
  const [receive, setReceive] = useState<Record<string, string>>({});
  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [bulkSaving, setBulkSaving] = useState(false);
  const [historyFor, setHistoryFor] = useState<InventoryRow | null>(null);
  const [history, setHistory] = useState<InventoryLogEntry[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const all = useMemo(() => everything.filter((r) => showHidden || (!r.archived && !r.draft)), [everything, showHidden]);
  const hiddenCount = everything.length - everything.filter((r) => !r.archived && !r.draft).length;
  const sum = useMemo(() => inventorySummary(all, costs), [all, costs]);
  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: all.length, out: 0, low: 0, reprint: 0, ok: 0, digital: 0, untracked: 0, other: 0 };
    all.forEach((r) => (["out", "low", "reprint", "ok", "digital", "untracked", "other"] as Tab[]).forEach((t) => { if (inTab(r, t)) c[t]++; }));
    return c;
  }, [all]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const order = (r: InventoryRow) => (r.editable ? 0 : 1);
    return all.filter((r) => inTab(r, tab) && (!s || `${r.title} ${r.edition} ${r.shelfLocation}`.toLowerCase().includes(s)))
      .sort((a, b) => order(a) - order(b) || a.stock - b.stock || a.title.localeCompare(b.title));
  }, [all, tab, q]);
  useEffect(() => setPage(1), [tab, q, threshold, showHidden]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = receiving ? rows : rows.slice((Math.min(page, pageCount) - 1) * PAGE_SIZE, Math.min(page, pageCount) * PAGE_SIZE);

  const clearDraft = (id: string) => setDrafts((d) => { const { [id]: _, ...rest } = d; return rest; });
  const settled = (r: InventoryRow) => ({ settled: () => clearDraft(r.id) });

  // − / +: with a typed count still in the box, step from that number (one change), else from the saved count.
  const step = (r: InventoryRow, delta: 1 | -1) => {
    const raw = drafts[r.id];
    const typed = raw === undefined ? null : parseStock(raw);
    if (typed !== null) return change(r, { kind: "set", to: Math.max(0, typed + delta), expected: r.stock }, reason, settled(r));
    return change(r, { kind: "delta", delta }, reason, settled(r));
  };

  const commit = (r: InventoryRow) => {
    const raw = drafts[r.id];
    if (raw === undefined) return;
    const n = parseStock(raw);
    if (n === null) { toast("Enter a whole number", { tone: "err" }); clearDraft(r.id); return; }
    if (n === r.stock) { clearDraft(r.id); return; }
    void change(r, { kind: "set", to: n, expected: r.stock }, reason, settled(r));
  };

  const saveThreshold = async () => {
    const n = parseStock(thresholdDraft);
    if (n === null) { setThresholdDraft(String(threshold)); return; }
    await stock.saveThreshold(n);
  };

  const openHistory = async (r: InventoryRow) => {
    setHistoryFor(r); setHistory(null); setHistoryError(false);
    try { setHistory(await inventoryApi.history(r.bookId)); } catch { setHistoryError(true); }
  };

  const pendingReceive = rows.filter((r) => r.editable && !linked(r) && receive[r.id]?.trim());
  const pendingCosts = Object.entries(costDrafts).filter(([id, v]) => parseCost(v) !== undefined && (parseCost(v) ?? 0) !== (costs[id] ?? 0));
  const saveReceiving = async () => {
    const plans = pendingReceive.map((r) => ({ r, ch: parseReceive(receive[r.id]) }));
    const bad = plans.filter((p) => !p.ch);
    if (bad.length) { toast(`Check ${bad.length} entr${bad.length === 1 ? "y" : "ies"}: type +12, -3 or =40`, { tone: "err" }); return; }
    const badCost = Object.values(costDrafts).filter((v) => parseCost(v) === undefined).length;
    if (badCost) { toast("A cost price isn't a number", { tone: "err" }); return; }
    setBulkSaving(true);
    try {
      const done = await stock.saveMany(plans.map(({ r, ch }) => ({ row: r, ch: ch! })), pendingCosts.map(([id, v]) => [id, parseCost(v) as number | null]), reason);
      if (!done) return;
      setResults(done.out);
      setReceive((d) => Object.fromEntries(Object.entries(d).filter(([id]) => done.out[id] && !done.out[id].ok)));
      // Only saved cost prices leave the form; a failed one stays typed in for another try.
      setCostDrafts((d) => Object.fromEntries(Object.entries(d).filter(([id]) => done.failedCosts.has(id))));
    } finally { setBulkSaving(false); }
  };

  const exportCsv = () => {
    if (!rows.length) return toast("Nothing to export", { tone: "err" });
    saveInventoryCsv(rows);
  };

  const firstRowOfBook = new Set<string>();
  const seen = new Set<string>();
  rows.forEach((r) => { if (!seen.has(r.bookId)) { seen.add(r.bookId); firstRowOfBook.add(r.id); } });

  // The little bar under a count: full at four times the low-stock line (at least 20 copies), as on Overview › Stock.
  const fullShelf = Math.max((Number(thresholdDraft) || 0) * 4, 20);
  const stockCell = (r: InventoryRow) => {
    if (r.kind === "bundle") return <span className="rp-hint">Box set: {r.bundleSets === null ? "unlimited" : r.bundleSets} available from parts</span>;
    if (r.kind === "giftCard") return <span className="rp-hint">Gift card — no stock</span>;
    if (r.kind === "digital") return <span className="rp-hint">Digital</span>;
    if (r.kind === "untracked") return <span className="rp-hint">Not tracked</span>;
    if (linked(r)) return (
      <div>
        <span className="rp-mono" aria-label={`Stock for ${rowName(r)}: ${r.stock}`}>{r.stock}</span>
        <div className="rp-hint">Counted in the inventory app</div>
      </div>
    );
    const busy = saving.has(r.id) || bulkSaving;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <IconButton label={`Decrease stock of ${rowName(r)}`} disabled={busy || r.stock <= 0} onMouseDown={(e) => e.preventDefault()} onClick={() => step(r, -1)}><Minus size={14} aria-hidden /></IconButton>
        <input className="rp-input rp-mono" style={{ width: 72, textAlign: "right" }} inputMode="numeric" aria-label={`Stock for ${rowName(r)}`}
          value={drafts[r.id] ?? String(r.stock)} disabled={busy}
          onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
          onBlur={() => commit(r)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") clearDraft(r.id); }} />
        <IconButton label={`Increase stock of ${rowName(r)}`} disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={() => step(r, 1)}><Plus size={14} aria-hidden /></IconButton>
      </div>
    );
  };

  const columns: Column<InventoryRow>[] = [
    { key: "title", header: "Title", lead: true, render: (r) => (
      <div className="inv-title-cell">
      <span className="inv-swatch" data-tone={swatchTone(r.bookId)} aria-hidden="true">{rowCoverUrl(r) ? <img src={rowCoverUrl(r)} alt="" loading="lazy" decoding="async" /> : null}</span>
      <div style={{ overflowWrap: "anywhere", minWidth: 150 }}>
        {onEditBook
          ? <button type="button" className="rp-row-link"
              onClick={() => onEditBook(r.book)} aria-label={`Edit ${r.title} in Books`}>{r.title}</button>
          : <div className="rp-row-link" style={{ cursor: "default", textDecoration: "none" }}>{r.title}</div>}
        <div className="rp-hint">
          {[r.edition, r.format].filter(Boolean).join(" · ")}
          {r.shelfLocation && <>{(r.edition || r.format) && " · "}Shelf <span className="rp-mono">{r.shelfLocation}</span></>}
          {[r.archived && "Archived", r.draft && "Draft", r.backorder && r.editable && "Backorders on"].filter(Boolean).map((w, i) => `${i || r.edition || r.format || r.shelfLocation ? " · " : ""}${w}`).join("")}
        </div>
      </div>
      </div>
    ) },
    { key: "stock", header: "On hand", render: (r) => r.kind !== "stock" ? stockCell(r) : (
      <div className="inv-level">{stockCell(r)}<span className="cb-meter" data-tone={TONE[r.status]} aria-hidden="true"><span style={{ width: `${Math.min(100, (Math.max(0, Number(r.stock) || 0) / fullShelf) * 100)}%` }} /></span></div>
    ) },
    { key: "status", header: "Status", render: (r) => <span style={{ whiteSpace: "nowrap" }}><StatusBadge tone={TONE[r.status]}>{STATUS_LABELS[r.status]}</StatusBadge></span> },
    ...(receiving ? [
      { key: "receive", header: "Receive", render: (r: InventoryRow) => linked(r) ? <span className="rp-hint">Receive it in the inventory app</span> : r.editable ? (
        <div>
          <input className="rp-input rp-mono" style={{ width: 84 }} placeholder="+12" aria-label={`Copies received for ${rowName(r)} (+12 adds, -3 removes, =40 sets)`}
            value={receive[r.id] ?? ""} disabled={bulkSaving} onChange={(e) => setReceive((d) => ({ ...d, [r.id]: e.target.value }))} />
          {results[r.id] && <div className="rp-hint" role="status" style={{ color: results[r.id].ok ? "var(--os-text-good)" : "var(--os-text-bad)" }}><Glyph k={results[r.id].ok ? "✓" : "✕"} /> {results[r.id].text}</div>}
        </div>) : "—" } as Column<InventoryRow>,
      { key: "cost", header: "Cost / copy (CA$)", render: (r: InventoryRow) => firstRowOfBook.has(r.id) && r.kind !== "giftCard" ? (
        <input className="rp-input rp-mono" style={{ width: 84 }} inputMode="decimal" aria-label={`Cost price per copy for ${r.title}`}
          value={costDrafts[r.bookId] ?? (costs[r.bookId] ? String(costs[r.bookId]) : "")} disabled={bulkSaving}
          onChange={(e) => setCostDrafts((d) => ({ ...d, [r.bookId]: e.target.value }))} />) : "" } as Column<InventoryRow>,
    ] : [
      { key: "sold", header: "Sold (30d)", numeric: true, render: (r: InventoryRow) => r.sold30 } as Column<InventoryRow>,
      { key: "cover", header: "Days of cover", numeric: true, render: (r: InventoryRow) => r.coverDays ?? "—" } as Column<InventoryRow>,
      { key: "value", header: "Stock value", numeric: true, render: (r: InventoryRow) => r.kind === "stock" ? (
        <div>{money(r.value)}{costs[r.bookId] ? <div className="rp-hint">{money(r.stock * costs[r.bookId])} at cost</div> : null}</div>) : "—" } as Column<InventoryRow>,
      { key: "history", header: "History", render: (r: InventoryRow) => (
        <IconButton label={`Stock history for ${r.title}`} onClick={() => openHistory(r)}><History size={16} aria-hidden /></IconButton>) } as Column<InventoryRow>,
    ]),
  ];

  const emptyList = <EmptyState title="No titles match" description={q.trim() ? `Nothing in this tab matches “${q.trim()}”.` : "Nothing is in this tab right now."}
    action={tab !== "all" || q.trim() ? <SecondaryButton onClick={() => { setTab("all"); setQ(""); }}>Show every title</SecondaryButton> : undefined} />;
  const phoneSheet = pageRows.length === 0 ? emptyList : (
    <ul className="inv-sheet" aria-label="Inventory">
      {pageRows.map((r) => {
        const cover = rowCoverUrl(r);
        const meta = [r.edition || r.format, r.shelfLocation ? `Shelf ${r.shelfLocation}` : "", r.draft ? "Draft" : "", r.archived ? "Archived" : ""].filter(Boolean).join(" · ");
        const counted = r.kind === "stock";
        return (
          <li key={r.id} className="inv-sheet-row">
            <span className="inv-sheet-cover" aria-hidden="true">{cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : null}</span>
            <span className="inv-sheet-body">
              {onEditBook
                ? <button type="button" className="inv-sheet-title" onClick={() => onEditBook(r.book)} aria-label={`Edit ${r.title} in Books`}>{r.title}</button>
                : <span className="inv-sheet-title">{r.title}</span>}
              <span className="inv-sheet-meta"><span className="inv-sheet-status" data-tone={TONE[r.status]}>{GLYPH[TONE[r.status]] ? <><Glyph k={GLYPH[TONE[r.status]]!} /> </> : null}{STATUS_LABELS[r.status]}</span>{meta ? <span className="rp-mono"><span className="inv-dot">· </span>{meta}</span> : null}</span>
              {counted && linked(r) ? <span className="inv-sheet-note">Synced from the app</span> : null}
            </span>
            <span className="inv-sheet-stock">{counted && !linked(r) ? stockCell(r) : counted ? <span className="rp-mono inv-sheet-count" aria-label={`Stock for ${rowName(r)}: ${r.stock}`}>{r.stock}</span> : null}</span>
          </li>
        );
      })}
    </ul>
  );

  if (loading) return <LoadingState page label="Loading inventory…" />;
  if (failed) return <ErrorState title="Inventory didn't load" onRetry={load} />;

  return (
    <div className="rp-stack">
      {partial.length > 0 && (
        <div className="rp-card" role="status" style={{ padding: 12, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", borderColor: "var(--os-text-warn)" }}>
          <span style={{ flex: 1, minWidth: 220 }}>Couldn't load {partial.join(", ")}. The page is using defaults for {partial.length === 1 ? "it" : "them"} until it loads.</span>
          <SecondaryButton size="sm" onClick={load}>Retry</SecondaryButton>
        </div>
      )}
      <Tabs variant="switch" label="Inventory" value={view} onChange={setView} tabs={[
        { id: "inv-stock", label: "Stock" },
        { id: "inv-link", label: "Inventory app" },
      ]} />
      <TabPanel tabId="inv-stock" active={view === "inv-stock"}>
      {everything.length === 0 ? <EmptyState big icon="📦" title="Count your first copies" description="Add a book and its copies are counted here: how many you have, what is running low and when to reprint."
        action={onAddBook && <PrimaryButton onClick={() => onAddBook({}, () => { void load(); })}>Add a book</PrimaryButton>} /> : <>
      {/* One card (calm v4): filters, search and actions in one toolbar, the table, a line of totals. */}
      <Tabs<Tab> variant="pills" label="Stock status" value={tab} onChange={setTab}
        tabs={STATUS_CHIPS.map((c) => ({ ...c, count: counts[c.id], tone: ({ out: "bad", low: "attention" } as const)[c.id as "out" | "low"] }))} />
      <section className="inv-card" aria-label="Stock">
        <div className="inv-toolbar">
          {receiving && (
            <SelectField label="Reason" hideLabel className="inv-reason" value={reason} onChange={(e) => setReason(e.target.value as AdjustReason)}>
              {ADJUST_REASONS.map((r) => <option key={r} value={r}>Reason · {r}</option>)}
            </SelectField>
          )}
          <SearchField className="inv-search" label="Search titles" placeholder="Search titles or shelf…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="inv-tools" ref={toolsRef}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setToolsOpen(false); }}
            onKeyDown={(e) => { if (e.key === "Escape" && toolsOpen) { setToolsOpen(false); toolsRef.current?.querySelector("button")?.focus(); } }}>
            <IconButton label="Stock options" aria-expanded={toolsOpen} aria-controls="inv-options" onClick={() => setToolsOpen((o) => !o)}>
              <SlidersHorizontal size={16} aria-hidden />
            </IconButton>
            <div id="inv-options" className="inv-options" hidden={!toolsOpen}>
              <div className="inv-threshold">
                <label htmlFor="inv-low-stock-line">Show “Low stock” at or below</label>
                <span className="inv-threshold-row">
                  <input id="inv-low-stock-line" className="rp-input rp-mono" type="number" min={0} inputMode="numeric"
                    value={thresholdDraft} aria-describedby="inv-low-stock-help"
                    onChange={(e) => setThresholdDraft(e.target.value)} onBlur={saveThreshold} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
                  <span id="inv-low-stock-help" className="rp-hint">copies, for the whole shop</span>
                </span>
              </div>
              <Checkbox label={`Show drafts & archived (${hiddenCount})`} checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
              {!receiving && (
                <SelectField label="Reason for − / + changes" value={reason} onChange={(e) => setReason(e.target.value as AdjustReason)}>
                  {ADJUST_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </SelectField>
              )}
            </div>
          </div>
          <IconButton label="Export CSV" onClick={exportCsv}><Download size={16} aria-hidden /></IconButton>
          {receiving ? (
            <>
              <button type="button" className="inv-leave" disabled={bulkSaving} onClick={() => { setReceiving(false); setReceive({}); setCostDrafts({}); setResults({}); }}>Leave</button>
              <PrimaryButton className="inv-save-all" disabled={bulkSaving || (!pendingReceive.length && !pendingCosts.length)} onClick={saveReceiving}>
                {bulkSaving ? "Saving…" : `Save all (${pendingReceive.length + pendingCosts.length})`}</PrimaryButton>
            </>
          ) : <InkButton icon={<PackagePlus size={16} aria-hidden />} onClick={() => { setReceiving(true); setResults({}); }}>Receive stock</InkButton>}
        </div>
        {phone && !receiving ? phoneSheet : <DataTable caption="Inventory" columns={columns} rows={pageRows} rowKey={(r) => r.id} empty={emptyList} />}
        {!receiving && rows.length > PAGE_SIZE && <Pagination page={Math.min(page, pageCount)} pageCount={pageCount} onPage={setPage} />}
        <div className="inv-foot">
          {receiving ? <span>+12 adds, −3 removes, =40 sets. Then Save all.</span> : (
            <span className="inv-foot-stats">
              <span><b className="rp-mono">{sum.units}</b> units on hand</span>
              <span title={sum.costedRows ? `CA$${Math.round(sum.costValue).toLocaleString("en-CA")} at cost (${sum.costedRows} of ${sum.countedRows} costed)` : undefined}><b className="rp-mono">CA${Math.round(sum.value).toLocaleString("en-CA")}</b> at retail</span>
              {sum.out > 0
                ? <button type="button" className="inv-foot-out" aria-pressed={tab === "out"} onClick={() => setTab(tab === "out" ? "all" : "out")}><b className="rp-mono">{sum.out}</b> out of stock</button>
                : <span><b className="rp-mono">0</b> out of stock</span>}
              {sum.low + sum.reprint > 0 && <span><b className="rp-mono">{sum.low + sum.reprint}</b> low / reprint soon</span>}
            </span>
          )}
          {pageRows.length < rows.length && <span className="inv-foot-count">Showing {pageRows.length} of {rows.length}</span>}
        </div>
      </section>
      </>}
      </TabPanel>
      <TabPanel tabId="inv-link" active={view === "inv-link"}>
        <div className="rp-stack">
          <InventoryLinkPanel books={books} onLinksChanged={setLinks} onStockChanged={refreshBooks} onAddBook={onAddBook} />
        </div>
      </TabPanel>

      <Drawer open={!!historyFor} onClose={() => setHistoryFor(null)} title={historyFor ? `Stock history · ${historyFor.title}` : "Stock history"}
        description="Every count change made on this page or by the inventory app link, newest first. Sales and refunds change stock automatically and are listed on their orders.">
        {historyError ? <ErrorState description="History didn't load." onRetry={() => historyFor && openHistory(historyFor)} />
          : !history ? <LoadingState label="Loading history…" />
          : !history.length ? <EmptyState title="No changes recorded yet" description="Changes made from now on appear here." />
          : (
            <ul className="rp-list" aria-label="Stock changes">
              {history.map((h) => (
                <li key={h.id}>
                  <div style={{ fontWeight: 600 }}>{h.edition ? `${h.edition}: ` : ""}{h.from} → {h.to} <span className="rp-mono">({h.delta > 0 ? "+" : ""}{h.delta})</span></div>
                  <div className="rp-hint">{h.reason}{h.note ? ` — ${h.note}` : ""} · {new Date(h.at).toLocaleString()}{h.by ? ` · ${h.by}` : ""}</div>
                </li>
              ))}
            </ul>
          )}
      </Drawer>
      {askNode}
    </div>
  );
}

type InventoryProps = {
  onEditBook?: (book: any) => void;
  /** "Add to the shop": open a new book with these values; `onCreated` gets its id after the first save. */
  onAddBook?: (prefill: Record<string, any>, onCreated: (id: string) => void) => void;
  /** The open sub tab when the Dashboard keeps it in the address bar (`#inventory/link`). */
  subTab?: string;
  onSubTabChange?: (id: string | undefined) => void;
};

export function Inventory(props: InventoryProps = {}) {
  return <ToastProvider><InventoryPage {...props} /></ToastProvider>;
}
