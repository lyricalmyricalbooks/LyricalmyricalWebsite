import "./look/orders.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { OrderDetail } from "./OrderDetail";
import { Orders, loadOrderBooks, loadOrderSearchCatalog, ordersListComplete, patchOrdersCache, refreshOrdersCache } from "./Orders";
import { WINDOW_DAYS } from "./ordersWindow";
import { ActionMenu, EmptyState, ErrorState, LoadingState, MetricCard, PrimaryButton, SearchField, SecondaryButton, SelectField, Tabs, Toggle } from "./riso/components";
import { deskQueue, nextToOpen, rowBooks, rowCover, refundState, stepOrder } from "./ordersDesk";
import { gridCounts, gridOrders, itemCount, outsideQueue, paymentChip, stationQueue, stationStats, type GridSort, type GridTab } from "./shipStation";
import { nextStep } from "./orderNextStep";
import { listDate, orderMoney, waitedText } from "./orderListHelpers";
import { printOrders } from "./orderPrint";
import { queueOf } from "./fulfillment";
import type { CatalogSearchIndex } from "./orderSearch";

const REFRESH_MS = 60 * 1000;
const PAGE = 40;
type Layout = "desk" | "grid" | "table";
/** Phones (≤767px) get one list with four tabs: the ship queue, then the covers page's three lists. */
type PhoneTab = "ship" | GridTab;
const PHONE_MQ = "(max-width: 767px)";
/** Covers page, narrowed from the station's "Not in this queue" links. */
type Only = "" | "Awaiting release" | "Unpaid" | "In transit";
const ONLY_LABEL: Record<Exclude<Only, "">, string> = { "Awaiting release": "Pre-orders waiting for release", Unpaid: "Waiting on payment", "In transit": "On the way" };
// Keys typed into a field or inside a dialog are never desk shortcuts.
const typingIn = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el || !el.closest) return false;
  return !!el.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='dialog']");
};

// Orders, design A: the Ship station (the numbered queue on the left, the selected order on the right,
// one order at a time) and the All orders covers page (Open / Completed / All orders). The right side of
// the station IS the full order page (OrderDetail), so payment sync with Stripe, refunds, disputes,
// labels and dispatch all work exactly as before, and finishing an order moves straight to the next one.
export function OrdersDesk({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string | null) => void }) {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Orders always opens on All orders › Open, newest first, as covers (owner's choice, 18 October 2026);
  // a link to one order (/admin#orders/<id>) opens it in the Ship station.
  const [layout, setLayout] = useState<Layout>(() => (selectedId ? "desk" : "grid"));
  const [query, setQuery] = useState("");
  const [gridQuery, setGridQuery] = useState("");
  const [tab, setTab] = useState<GridTab>("open");
  const [only, setOnly] = useState<Only>("");
  const [sort, setSort] = useState<GridSort>("newest");
  const [shown, setShown] = useState(PAGE);
  const [showTest, setShowTest] = useState(false);
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(PHONE_MQ).matches);
  const [phoneTab, setPhoneTab] = useState<PhoneTab>("ship");
  const refreshing = useRef<Promise<void> | null>(null);
  const lastRefresh = useRef(0);
  // The owner pressed "Back to orders": don't pop the next order straight back open.
  const [closedByOwner, setClosedByOwner] = useState(false);
  const [catalog, setCatalog] = useState<CatalogSearchIndex | null>(null);
  // Book covers for the queue and the covers page; until (or unless) the catalog loads, they use the photo saved on the order.
  const [booksById, setBooksById] = useState<Map<string, any> | null>(null);
  useEffect(() => {
    let alive = true;
    loadOrderBooks().then((books) => { if (alive && books) setBooksById(new Map(books.map((b: any) => [String(b.id), b]))); });
    return () => { alive = false; };
  }, []);

  const refresh = () => {
    if (refreshing.current) return refreshing.current;
    lastRefresh.current = Date.now();
    refreshing.current = refreshOrdersCache({ incremental: true })
      .then((data) => { setOrders(data); setComplete(ordersListComplete()); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => { refreshing.current = null; });
    return refreshing.current;
  };

  useEffect(() => {
    refresh();
    // Every minute while the tab is visible; a hidden tab reads nothing and catches up on return.
    const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
    const onVisible = () => { if (!document.hidden && Date.now() - lastRefresh.current > REFRESH_MS / 2) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    const pq = window.matchMedia?.(PHONE_MQ);
    const onPq = () => setPhone(!!pq?.matches);
    pq?.addEventListener?.("change", onPq);
    return () => {
      window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible);
      pq?.removeEventListener?.("change", onPq);
    };
  }, []);

  // ISBNs / SKUs live on the catalog: read it once, the first time someone searches.
  useEffect(() => {
    if (!(query.trim() || gridQuery.trim()) || catalog) return;
    let alive = true;
    loadOrderSearchCatalog().then((c) => { if (alive && c) setCatalog(c); });
    return () => { alive = false; };
  }, [query, gridQuery, catalog]);

  const list = useMemo(() => stationQueue(orders || [], query, showTest, catalog), [orders, query, showTest, catalog]);
  const stats = useMemo(() => stationStats(orders || [], Date.now(), showTest), [orders, showTest]);
  const outside = useMemo(() => outsideQueue(orders || [], showTest), [orders, showTest]);
  const ids = useMemo(() => list.map((o) => o.id), [list]);
  const grid = useMemo(() => {
    const rows = gridOrders(orders || [], only ? "open" : phone && phoneTab !== "ship" ? phoneTab : tab, gridQuery, sort, showTest, catalog);
    return only ? rows.filter((o) => (only === "Unpaid" ? deskQueue(o) === "Unpaid" : queueOf(o) === only)) : rows;
  }, [orders, tab, phone, phoneTab, only, gridQuery, sort, showTest, catalog]);
  // Unknown until the orders arrive: the tiles then show a dash, never a 0 that reads as "no orders".
  const counts = useMemo(() => (orders ? gridCounts(orders, showTest) : { open: undefined, completed: undefined, all: undefined }), [orders, showTest]);
  useEffect(() => setShown(PAGE), [tab, phoneTab, only, gridQuery, sort, showTest]);

  // The Ship station always has an order open — the oldest one that needs you — unless the owner closed it.
  useEffect(() => {
    if (!orders || layout !== "desk" || closedByOwner) return;
    if (!selectedId) {
      const next = nextToOpen(list, null);
      if (next) onSelect(next);
    }
  }, [orders, list, selectedId, layout, closedByOwner]);

  const open = (id: string | null) => { if (id) setClosedByOwner(false); onSelect(id); };
  // Phones: an order opened from elsewhere (top-bar search, an alert) opens full screen in the station.
  useEffect(() => { if (phone && selectedId && layout !== "desk") setLayout("desk"); }, [phone, selectedId, layout]);

  // Keyboard: j / k next / previous order in the ship queue.
  const keys = useRef({ ids, selectedId });
  keys.current = { ids, selectedId };
  useEffect(() => {
    if (layout !== "desk") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (typingIn(e.target) || document.querySelector("[role='dialog']")) return;
      const key = String(e.key || "").toLowerCase();
      if (key === "j" || key === "k") {
        const next = stepOrder(keys.current.ids, keys.current.selectedId, key === "j" ? 1 : -1);
        if (next && next !== keys.current.selectedId) { e.preventDefault(); open(next); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [layout]);

  const pickLayout = (l: Layout) => { if (l === "desk") setClosedByOwner(false); setLayout(l); };
  const pickTab = (t: GridTab) => { setTab(t); setOnly(""); };
  const showOnly = (o: Exclude<Only, "">) => { setOnly(o); setGridQuery(""); pickLayout("grid"); };
  // From the covers page: open the order in the station (it stays open even when it isn't in the queue).
  const openInStation = (id: string) => { pickLayout("desk"); open(id); };
  // The pick list covers every order still to pack, whatever the search box holds.
  const toPack = useMemo(() => stationQueue(orders || [], "", showTest).filter((o) => deskQueue(o) === "Ready to pack"), [orders, showTest]);
  const printPickList = () => { if (toPack.length) printOrders(toPack, true); };

  const testToggle = <Toggle label="Show test orders" checked={showTest} onChange={setShowTest} />;
  // Everyday reads hold the last six months plus every older order that still needs you (ordersWindow.ts);
  // finished older orders load on request, and stay for the session.
  const [complete, setComplete] = useState(ordersListComplete);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loadOlder = () => {
    if (loadingOlder) return;
    setLoadingOlder(true);
    refreshOrdersCache({ scope: "all" })
      .then((data) => { setOrders(data); setComplete(true); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoadingOlder(false));
  };
  const olderButton = complete || !orders ? null : (
    <SecondaryButton size="sm" disabled={loadingOlder} onClick={loadOlder}>{loadingOlder ? "Loading older orders…" : "Load older orders"}</SecondaryButton>
  );
  const windowNote = complete ? "" : ` · last ${Math.round(WINDOW_DAYS / 30)} months`;
  const loadProblem = failed && orders ? (
    <p className="rp-hint" role="status" style={{ margin: 0, padding: "10px 14px", borderBottom: "1px solid var(--rp-border)" }}>
      Couldn't refresh orders. Showing the last loaded list.{" "}
      <button type="button" className="od-link" onClick={() => refresh()}>Try again</button>
    </p>
  ) : null;
  const notLoaded = failed && !orders ? (
    <ErrorState title="Orders didn't load" description="Every order is safe. Check the connection, then try again." onRetry={refresh} />
  ) : !orders ? <LoadingState label="Loading orders…" /> : null;

  const header = (
    <header className="rp-stack" style={{ gap: 12 }}>
      <div className="rp-kpi-grid od-figures" aria-label="Ship station today">
        <MetricCard label="To ship" value={orders ? stats.toShip : "–"} footer="Paid, not sent yet" />
        <MetricCard label="Labels today" value={orders ? stats.labelsToday : "–"} footer="Bought since midnight" />
        <MetricCard label="Oldest" value={orders && stats.toShip ? `${stats.oldestDays}d` : "–"} tone={orders && stats.oldestDays > 3 ? "warn" : undefined} footer="Waiting longest" />
      </div>
    </header>
  );

  // Phones, concept A "Pocket Pressroom": four tabs, the three figures, one search, a flat sheet of rows, and
  // Start shipping / Pick list pinned to the bottom. An open order fills the screen (its own Back returns here).
  if (phone && !selectedId) {
    const shipping = phoneTab === "ship" && !only;
    const rows = shipping ? list : grid.slice(0, shown);
    const total = shipping ? list.length : grid.length;
    const search = shipping ? query : gridQuery;
    // The station draws an open order full screen on phones (and its Back returns to this list).
    const openOnPhone = (id: string) => { pickLayout("desk"); open(id); };
    const pickPhoneTab = (t: PhoneTab) => { setPhoneTab(t); setOnly(""); if (t !== "ship") setTab(t); };
    return (
      <div className="rp-stack od-phone" style={{ gap: 16 }}>
        <Tabs
          variant="page"
          label="Order lists"
          idPrefix="od-"
          value={only ? "open" : phoneTab}
          onChange={pickPhoneTab}
          tabs={[
            { id: "ship", label: "To ship" },
            { id: "open", label: "Open" },
            { id: "completed", label: "Done" },
            { id: "all", label: "All" },
          ]}
        />
        {header}
        <SearchField label="Find an order" placeholder="Name, order or book" value={search}
          onChange={(e) => (shipping ? setQuery(e.target.value) : setGridQuery(e.target.value))} />
        {only ? (
          <p className="od-only" role="status">
            Showing: <strong>{ONLY_LABEL[only]}</strong> <button type="button" className="od-link" onClick={() => setOnly("")}>Show every open order</button>
          </p>
        ) : null}
        {loadProblem}
        {notLoaded || (rows.length === 0 ? (
          <EmptyState
            icon={!search && shipping ? "✓" : undefined} title={search ? "No orders match" : shipping ? "All caught up" : "Nothing here"}
            description={search ? "Try a name, email or order number." : shipping ? "Nothing to pack or ship." : "Orders show up here once customers check out."}
            action={!shipping && ((only === "" && phoneTab !== "open") || !!search) ? olderButton : undefined}
          />
        ) : (
          <ul className="od-sheet" aria-label="Orders">
            {rows.map((o) => {
              const step = nextStep(o);
              const m = orderMoney(o);
              const cover = rowCover(o, booksById);
              const refund = refundState(o);
              const when = shipping ? waitedText(o.paidAt || o.createdAt) : listDate(o.paidAt || o.createdAt);
              const meta = [o.orderId || o.id, itemCount(o), when].filter(Boolean).join(" · ");
              return (
                <li key={o.id}>
                  <button type="button" className={`od-sheet-row${refund ? ` is-refunded is-refunded-${refund}` : ""}`} onClick={() => openOnPhone(o.id)}
                    aria-label={`${o.customer?.name || "No name"}, order ${o.orderId || o.id}, ${m.text}, ${step.label}`}>
                    <span className="od-sheet-cover" aria-hidden="true">{cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : null}</span>
                    <span className="od-sheet-body">
                      <span className="od-sheet-name">{o.customer?.name || "—"}{o.isTest ? <span className="rp-hint"> · test</span> : null}</span>
                      <span className="od-sheet-meta rp-mono">{meta}</span>
                    </span>
                    <span className="od-sheet-end">
                      <span className="od-sheet-amount rp-mono">{m.text.replace(/^CA\$/, "$")}</span>
                      <span className="od-step" data-size="sm" data-wait={!step.act || undefined}>{step.label}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
        {orders && (
          <div className="od-phone-foot">
            {!shipping && shown < total && <SecondaryButton onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, total - shown)} more</SecondaryButton>}
            {!shipping && ((only === "" && phoneTab !== "open") || !!search) && rows.length > 0 && shown >= total && olderButton}
            {shipping && ([
              ["Awaiting release", outside.preorders, `pre-order${outside.preorders === 1 ? "" : "s"} waiting`],
              ["Unpaid", outside.waitingPayment, "waiting on payment"],
              ["In transit", outside.inTransit, "on the way"],
            ] as const).filter(([, n]) => n > 0).map(([key, n, words]) => (
              <button key={key} type="button" className="od-link" onClick={() => { setPhoneTab("open"); setTab("open"); showOnly(key); }}>{n} {words}</button>
            ))}
            {testToggle}
          </div>
        )}
        <div className="od-phone-bar">
          <PrimaryButton disabled={!list.length} onClick={() => { const next = nextToOpen(list, null); if (next) openOnPhone(next); }}>Start shipping</PrimaryButton>
          <SecondaryButton disabled={!toPack.length} onClick={printPickList}>Pick list</SecondaryButton>
        </div>
      </div>
    );
  }

  if (layout === "table") {
    return (
      <div className="rp-stack" style={{ gap: 12 }}>
        <header className="od-head">
          <h2 className="od-title">Table</h2>
          <div className="od-head-actions">
            <SecondaryButton onClick={() => pickLayout("grid")}>← All orders</SecondaryButton>
            <SecondaryButton onClick={() => pickLayout("desk")}>Ship station</SecondaryButton>
          </div>
        </header>
        <Orders onSelectOrder={(order) => openInStation(order.id)} />
      </div>
    );
  }

  if (layout === "grid") {
    const page = grid.slice(0, shown);
    return (
      <div className="rp-stack od-grid-page" style={{ gap: 18 }}>
        <div className="od-grid-bar">
          <Tabs
            variant="tiles"
            label="Order lists"
            value={only ? "open" : tab}
            onChange={pickTab}
            tabs={[{ id: "open", label: "Open", note: "Waiting to pack or ship", tone: "attention", count: counts.open }, { id: "completed", label: "Completed", note: "Delivered and closed", count: counts.completed }, { id: "all", label: "All orders", note: "Every order so far", count: counts.all }]}
          />
          <div className="od-grid-tools">
            <SearchField label="Find an order" placeholder="Order, name, email, book or ISBN" value={gridQuery} onChange={(e) => setGridQuery(e.target.value)} />
            <SelectField label="Sort" hideLabel value={sort} onChange={(e) => setSort(e.target.value === "oldest" ? "oldest" : "newest")}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </SelectField>
            <div role="group" aria-label="Show as" className="od-switch od-switch-inline">
              <button type="button" aria-pressed="true" className="is-on">Covers</button>
              <button type="button" aria-pressed="false" onClick={() => pickLayout("table")}>Table</button>
            </div>
            <div className="od-head-actions od-grid-actions">
              <PrimaryButton onClick={() => pickLayout("desk")}>{orders ? `Ship station · ${stats.toShip} to ship` : "Ship station"}</PrimaryButton>
              <ActionMenu label="More order actions" actions={[
                ...(toPack.length ? [{ label: "Print pick list", onSelect: () => printPickList() }] : []),
                { label: "Export orders", onSelect: () => pickLayout("table") },
              ]} />
            </div>
          </div>
        </div>
        {only ? (
          <p className="od-only" role="status">
            Showing: <strong>{ONLY_LABEL[only]}</strong> <button type="button" className="od-link" onClick={() => setOnly("")}>Show every open order</button>
          </p>
        ) : null}
        {loadProblem}
        {notLoaded || (grid.length === 0 ? (
          <EmptyState
            title={gridQuery ? "No orders match" : tab === "open" ? "Nothing open" : "No orders here yet"}
            description={gridQuery ? "Try a different name, email or order number." : tab === "open" ? "Every order has been sent. New paid orders appear here and in the Ship station." : "Orders show up here as soon as customers check out."}
            action={tab !== "open" || gridQuery ? olderButton : undefined}
          />
        ) : (
          <ul className="od-cards" aria-label="Orders">
            {page.map((o) => {
              const step = nextStep(o);
              const pay = paymentChip(o);
              const m = orderMoney(o);
              const cover = rowCover(o, booksById);
              const refund = refundState(o);
              const titles = rowBooks(o);
              return (
                <li key={o.id}>
                  <button type="button" className={`od-card${refund ? ` is-refunded is-refunded-${refund}` : ""}`} onClick={() => openInStation(o.id)} aria-label={`Order ${o.orderId || o.id}, ${o.customer?.name || "no name"}, ${step.label}, ${pay.text}`}>
                    <span className="od-card-cover" aria-hidden="true">{cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : <span className="od-card-blank">{titles || "No books"}</span>}</span>
                    <span className="od-card-body">
                      <span className="od-row-top"><strong className="rp-mono">{o.orderId || o.id}</strong><span className="rp-hint rp-mono">{listDate(o.paidAt || o.createdAt)}</span></span>
                      <span className="od-card-who"><span><strong>{o.customer?.name || "—"}</strong> · {itemCount(o)}</span><span className="rp-mono od-row-amount" title={m.paid ? `Paid ${m.paid}` : undefined}>{m.text}</span></span>
                      {/* Without a cover the titles are already written in the cover box. */}
                      {titles && cover ? <span className="od-row-title" title={titles}>{titles}</span> : null}
                      {step.why || pay.text !== "Paid" || o.isTest ? <span className="od-card-why">{[o.isTest && "Test order", pay.text !== "Paid" && pay.text !== step.label && pay.text, step.why].filter(Boolean).join(" · ")}</span> : null}
                      <span className="od-step" data-wait={!step.act || undefined}>{step.label}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
        {orders && grid.length > 0 && (
          <div className="od-grid-foot">
            <span className="rp-hint">{page.length < grid.length ? `Showing ${page.length} of ${grid.length} orders` : `${grid.length} order${grid.length === 1 ? "" : "s"}`} · {sort === "oldest" ? "oldest" : "newest"} first{tab === "open" && !gridQuery ? "" : windowNote}</span>
            {shown < grid.length && <SecondaryButton onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, grid.length - shown)} more</SecondaryButton>}
            {shown >= grid.length && (tab !== "open" || gridQuery) && olderButton}
            {testToggle}
          </div>
        )}
      </div>
    );
  }

  // Concept A "Next step" (14 November 2026): an open order fills the page. No queue column and no counters beside it;
  // the order's own pager ("2 of 5 to ship", J / K) moves through the queue, and All orders goes back to the covers.
  const backToOrders = () => { setClosedByOwner(true); onSelect(null); if (!phone) setLayout("grid"); };
  if (!selectedId) {
    return (
      <div className="rp-stack" style={{ gap: 18 }}>
        {loadProblem}
        {notLoaded || (
          <EmptyState
            icon="✓" title="All caught up"
            description="Nothing to pack or ship right now. New paid orders open here first."
            action={<SecondaryButton onClick={() => pickLayout("grid")}>All orders</SecondaryButton>}
          />
        )}
      </div>
    );
  }

  // onChanged: the order page just read this order, so drop it into the list instead of reloading every order.
  return (
    <section aria-label="Selected order" className="od-detail">
      {loadProblem}
      <OrderDetail
        key={selectedId}
        orderId={selectedId}
        onClose={backToOrders}
        queueIds={ids.includes(selectedId) ? ids : [selectedId, ...ids]}
        queueCount={ids.length}
        onNavigate={(id) => open(id)}
        onChanged={(order) => { if (order?.id) setOrders(patchOrdersCache(order)); }}
      />
    </section>
  );
}
