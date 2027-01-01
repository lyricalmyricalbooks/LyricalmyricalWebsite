// The Overview on a computer: the board, its panels and the designed pages, over what useOverview reads.
import "../look/overview.css";
import type { BookTab } from "../BookEditor";
import { openFirstActionQueue, openOrdersQueue } from "../Orders";
import { EmptyState, ErrorState, LoadingState, SecondaryButton, SectionCard } from "../riso/components";
import { newestSales, REORDER_COVER_DAYS } from "./overviewInsights";
import type { CompareMode, Preset } from "./overviewRange";
import { shopDayKey } from "../../lib/shopDay";
import { ChangeList, Figure, ReadinessStrip, RunList, RunRow, money } from "./OverviewParts";
import { readinessSummary } from "../launchReadiness";
import { OverviewSales } from "./OverviewSales";
import { GOOGLE_PARTS, OverviewMarketing } from "./OverviewMarketing";
import { FoundOnGoogleCard } from "./OverviewMarketingExtras";
import { OverviewCustomers } from "./OverviewCustomers";
import { OverviewStock } from "./OverviewStock";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { OverviewTitles } from "./OverviewTitles";
import { OverviewChart } from "./OverviewChart";
import { OverviewNewSales, type NewSalesWidget } from "./OverviewNewSales";
import { NewestOrdersList } from "./OverviewFiguresViz";
import { OverviewNewLive, type NewLiveWidget } from "./OverviewNewLive";
import { NeedsStrip } from "./NeedsStrip";
import { DESIGNED, OverviewPage, PAGE_HEAD, type DesignedPage } from "./OverviewPages";
import { CONNECTIONS_HASH } from "../connections";
import { OverviewBoard, useBoardStore, type BoardHeader, type RenderWidget } from "./OverviewBoard";
import { DEFAULT_FIGURES, FIGURES, widgetMeta, type BoardView, type FigureId } from "./overviewBoard";
import { OverviewVisitors, type VisitorWidget } from "./OverviewVisitors";
import { OverviewVisitorPath, type PathWidget } from "./OverviewVisitorPath";
import { OverviewNavigation, type NavigationWidget } from "./OverviewNavigation";
import { OverviewVisitorEvents, type VisitorEventWidget } from "./OverviewVisitorEvents";
import { OverviewJourneys, type JourneyWidget } from "./OverviewJourneys";
import { OverviewClarity } from "./OverviewClarity";
import { COMPARE, MORE_PERIODS, PERIOD_BUTTONS, useOverview } from "./useOverview";

export function AnalyticsDashboard({ setActiveTab, onEditBook, booksSaved = 0 }: { setActiveTab?: (tab: string) => void; onEditBook?: (book: any, startTab?: BookTab) => void; /** Goes up each time the book editor opened from here saves. */ booksSaved?: number }) {
  const boards = useBoardStore();
  const { preset, setPreset, compareMode, setCompareMode, custom, setCustom, fetchingBookId, reloadKey, daily, allOrders, stock, audience, counts, launch, ga, lastReset, firstTrafficDay, range, loadDaily, refresh, handleEditClick, books, periods, ownOrderCount, insights, readiness, gaReport, traffic, trafficGap, trafficReady, trafficFailed, dailyCurrent, dailyPrevious, sourceName, reviews, todos, subs, changes, titleRows, recentOrders, downloadReport, resetTraffic, ordersLoading, stockLoading, refreshLabel, story, healthDown, openTodos, needsInput, profit, viewsRecorded, addsRecorded, figure, pagesInput } = useOverview({ setActiveTab, onEditBook, booksSaved });

  const ordersGate = (content: () => React.ReactNode) => (
    allOrders.error ? <ErrorState title="Figures unavailable" description="Orders could not be loaded, so this can't be calculated." onRetry={refresh} />
      : !insights || !periods ? <LoadingState label="Calculating…" /> : content()
  );
  const marketing = (only: string) => (only in GOOGLE_PARTS
    // Search Console needs neither orders nor the shop's traffic, so a failure there never holds these up.
    ? <FoundOnGoogleCard books={books} range={{ startDate: range.startKey, endDate: range.endKey, prevStartDate: range.prevStartKey, prevEndDate: range.prevEndKey }}
        setActiveTab={setActiveTab} part={GOOGLE_PARTS[only]} />
    : ordersGate(() => (
    trafficFailed && ga.status !== "loading" && !only.startsWith("google") ? <ErrorState title="Traffic unavailable" description="Visits, searches and sources could not be loaded." onRetry={loadDaily} />
      : !traffic ? <LoadingState label="Loading traffic…" />
      : <OverviewMarketing only={only} ga={ga} traffic={traffic} dailyCurrent={dailyCurrent} dailyAll={daily.rows || []} current={periods!.current} paidAll={periods!.paid} books={books}
          range={{ startDate: range.startKey, endDate: range.endKey, prevStartDate: range.prevStartKey, prevEndDate: range.prevEndKey }}
          lastReset={lastReset} firstDay={firstTrafficDay} onReset={resetTraffic} setActiveTab={setActiveTab} />
  )));

  const runSheet = (
    <aside className="rp-ov-run" aria-label="Every open job">
      <div className="rp-ov-eyebrow">Live — not tied to the period</div>
      <div className="rp-ov-run-total" aria-hidden="true">{openTodos === null ? "…" : openTodos}</div>
      <p className="rp-ov-run-sub">{openTodos === null ? "Counting…" : openTodos === 0 ? "Nothing needs you right now." : `${openTodos} thing${openTodos === 1 ? "" : "s"} need${openTodos === 1 ? "s" : ""} you`}</p>
      {gaReport && gaReport.activeNow !== null && (
        <p className="rp-ov-run-sub"><strong style={{ color: "var(--os-ink-hover)" }}>{gaReport.activeNow}</strong> {gaReport.activeNow === 1 ? "person is" : "people are"} on the site now (Google Analytics)</p>
      )}
      <RunList>
        {healthDown && healthDown.length > 0 && (
          <RunRow label="parts of the shop stopped working" one="part of the shop stopped working" count={healthDown.length} loading={false}
            detail={healthDown.map(c => c.label).join(", ")} onOpen={() => { window.location.hash = CONNECTIONS_HASH; }} openLabel="Open Connections" />
        )}
        <RunRow label="paid orders waiting to ship" one="paid order waiting to ship" count={insights ? insights.fulfil.length : null} loading={ordersLoading}
          detail={insights && insights.fulfil[0] ? `Oldest has waited ${insights.fulfil[0].ageDays} day${insights.fulfil[0].ageDays === 1 ? "" : "s"}` : ""}
          onOpen={() => { openFirstActionQueue(); setActiveTab?.("orders"); }} openLabel="Ship orders" />
        <RunRow label="reviews to moderate" one="review to moderate" count={reviews ? reviews.pending : null} loading={!audience.data && !audience.error}
          detail="Readers are waiting to see these" detailOne="A reader is waiting to see it" onOpen={() => setActiveTab?.("reviews")} openLabel="Moderate" />
        <RunRow label="titles to reprint soon" one="title to reprint soon" count={insights ? insights.reprint.length : null} loading={ordersLoading || stockLoading}
          detail={`On course to sell out within ${REORDER_COVER_DAYS} days`} onOpen={() => setActiveTab?.("inventory")} openLabel="Open inventory" />
        <RunRow label="print books or editions sold out" one="print book or edition sold out" count={insights ? insights.shelf.soldOut : null} loading={ordersLoading || stockLoading}
          detail="Customers can't buy these right now" detailOne="Customers can't buy it right now" onOpen={() => setActiveTab?.("inventory")} openLabel="Open inventory" />
        <RunRow label="cancel or return requests" one="cancel or return request" count={todos ? todos.requests.length : null} loading={ordersLoading}
          detail="Customers asked from their order page" onOpen={() => { openOrdersQueue("Needs attention"); setActiveTab?.("orders"); }} openLabel="Answer requests" />
        <RunRow label="gift cards not issued" one="gift card not issued" count={todos ? todos.giftCardsMissing.length : null} loading={ordersLoading}
          detail="Paid, but the buyer has no code yet" onOpen={() => setActiveTab?.("giftCards")} openLabel="Open gift cards" />
        <RunRow label="pre-orders awaiting release" one="pre-order awaiting release" count={todos ? todos.awaitingRelease.length : null} loading={ordersLoading}
          detail="Press Ready to ship now on each order when the books arrive" onOpen={() => { openOrdersQueue("Awaiting release"); setActiveTab?.("orders"); }} openLabel="Open pre-orders" />
        <RunRow label="unread messages" one="unread message" count={counts ? counts.unreadMessages : null} loading={!counts}
          detail="From the contact form on your website" onOpen={() => setActiveTab?.("messages")} openLabel="Read messages" />
        <RunRow label="privacy requests" one="privacy request" count={counts ? counts.openPrivacyRequests : null} loading={!counts}
          detail="Customers asked for a copy or deletion of their data" onOpen={() => setActiveTab?.("general")} openLabel="Open privacy requests" />
      </RunList>
      {(allOrders.error || audience.error || stock.error) && (
        <p className="rp-ov-run-sub">
          {[allOrders.error && "orders", audience.error && "reviews", stock.error && "books"].filter(Boolean).join(", ")} could not be loaded, so some counts are missing.
        </p>
      )}
    </aside>
  );

  const renderWidget: RenderWidget = (w, { full, setConfig }) => {
    const band = widgetMeta(w.type).band;
    switch (w.type) {
      case "needs": return runSheet;
      case "readiness":
        return launch.error ? <ErrorState title="Launch checks unavailable" description="Settings, shipping or email records could not be loaded. Readiness is unknown until these checks refresh." onRetry={refresh} />
          : !readiness ? <LoadingState label="Checking…" />
          : readinessSummary(readiness) === "ok" ? <EmptyState icon="✓" title="Ready to sell" description="Every launch check passes." />
          : <ReadinessStrip items={readiness} onOpen={tab => setActiveTab?.(tab)} />;
      case "changes":
        return (
          <SectionCard flush title="What changed" description={`The biggest moves compared with ${range.before}`}>
            {allOrders.error ? <ErrorState title="Changes unavailable" description="Orders could not be loaded." onRetry={refresh} />
              : !changes ? <LoadingState label="Comparing…" />
              : changes.length === 0 ? <EmptyState icon="≈" title="Nothing moved much" description={`Sales, titles and traffic are close to ${range.before}.`} />
              : (
                <ChangeList changes={changes} />
              )}
          </SectionCard>
        );
      case "newest":
        return (
          <SectionCard flush title="Newest orders" description="The latest real sales" actions={<SecondaryButton size="sm" onClick={() => setActiveTab?.("orders")}>All orders</SecondaryButton>}>
            {allOrders.error ? <ErrorState title="Orders unavailable" description="Recent orders could not be loaded." />
              : !allOrders.orders ? <LoadingState label="Loading orders…" />
              : recentOrders.length === 0 ? <EmptyState title="No orders yet" description="New orders appear here as soon as customers check out." />
              : <NewestOrdersList orders={full ? newestSales(allOrders.orders, 25) : recentOrders} books={books} />}
          </SectionCard>
        );
      case "story":
        return (
          <article className="rp-ov-lead" aria-label="Headline">
            <div className="rp-ov-eyebrow">Lead story · {range.phrase}</div>
            <p className="rp-ov-headline">
              {allOrders.error ? "Sales figures unavailable" : story ? story.headline : "Counting this period's sales…"}
            </p>
            <p className="rp-ov-dek">
              {allOrders.error ? "Orders could not be loaded, so revenue can't be calculated." : story ? story.dek : "Paid orders are loading."}
              {insights && insights.cur.refunded > 0 && ` After ${money(insights.cur.refunded)} refunded.`}
            </p>
            {insights?.pace && insights.pace.soFar > 0 && (
              <p className="rp-ov-dek">
                This month: {money(insights.pace.soFar)} in {insights.pace.daysIn} days — on pace for about <strong>{money(Math.round(insights.pace.projected))}</strong> by month end (a projection at this month's daily average).
              </p>
            )}
          </article>
        );
      case "chart":
        return (
          <OverviewChart widgetId={w.id} paid={periods ? periods.paid : null} range={range} compareMode={compareMode} traffic={traffic}
            trafficReady={trafficReady} trafficFailed={trafficFailed} ordersError={allOrders.error} sourceName={sourceName} trafficGap={trafficGap}
            onOpenTrafficSettings={setActiveTab ? () => setActiveTab("general") : undefined}
            config={w.config || {}} onConfig={setConfig} onRetry={refresh} onRetryTraffic={loadDaily} full={full} />
        );
      case "figures": {
        if (allOrders.error) return <ErrorState title="Figures unavailable" description="Orders could not be loaded." onRetry={refresh} />;
        const ids = (w.config?.figures?.length ? w.config.figures : DEFAULT_FIGURES) as FigureId[];
        return (
          <section className="rp-ov-figures" aria-label="Key figures">
            {ids.map(id => { const f = figure(id); return <Figure key={id} label={FIGURES.find(x => x.id === id)!.label} value={f.value} foot={f.foot} tone={(f as any).tone} spark={(f as any).spark} />; })}
          </section>
        );
      }
      case "titles":
        return ordersGate(() => (
          <OverviewTitles rows={titleRows} startKey={range.startKey} endKey={range.endKey} viewsRecorded={viewsRecorded} addsRecorded={addsRecorded}
            costsKnown={!!profit && profit.costedUnits > 0} onEditBook={handleEditClick} fetchingBookId={fetchingBookId} covers={id => smallPhotoUrl(books.find(b => b.id === id)?.photos?.[0], 64) || null} />
        ));
      case "viewed": return marketing("viewed");
      case "calendar": case "goal": case "shipDays": case "launches": case "bookOfWeek": case "signed":
        return ordersGate(() => (
          <OverviewNewSales only={w.type as NewSalesWidget} paid={periods!.paid} current={periods!.current} previous={periods!.previous} books={books} range={range}
            config={w.config || {}} onConfig={setConfig} full={full} onEditBook={handleEditClick} />
        ));
      case "live": case "notes": case "preorders": case "map": case "giftOwed": case "soldOut":
        return ordersGate(() => (
          <OverviewNewLive only={w.type as NewLiveWidget} paid={periods!.paid} allOrders={allOrders.orders || []} current={periods!.current} books={books} range={range}
            activeNow={gaReport ? gaReport.activeNow ?? null : null} config={w.config || {}} onConfig={setConfig} full={full} setActiveTab={setActiveTab} />
        ));
      case "livePages": case "pageTime": case "visitHours": case "actions": case "outbound": case "newReturning":
        return <OverviewVisitors only={w.type as VisitorWidget} ga={ga} books={books} dailyCurrent={dailyCurrent} dailyPrevious={dailyPrevious}
          config={w.config || {}} onConfig={setConfig} full={full} setActiveTab={setActiveTab} periodLabel={range.phrase} />;
      case "moves": case "firstPage": case "sectionClicks": case "deviceSteps":
        return <OverviewNavigation only={w.type as NavigationWidget} ga={ga} books={books} config={w.config || {}} onConfig={setConfig}
          full={full} setActiveTab={setActiveTab} periodLabel={range.phrase} />;
      case "navLinks": case "bookPage": case "notFound": case "filters": case "bagPeek": case "readDepth":
        return <OverviewVisitorEvents only={w.type as VisitorEventWidget} ga={ga} books={books} full={full} setActiveTab={setActiveTab} periodLabel={range.phrase} />;
      case "journeys": case "exitPages":
        return <OverviewJourneys only={w.type as JourneyWidget} books={books} range={range} full={full} setActiveTab={setActiveTab} />;
      case "clarity":
        return <OverviewClarity settings={launch.parts ? launch.parts.settings : launch.error ? null : undefined} setActiveTab={setActiveTab} />;
      case "dropOff": case "lookNoBuy":
        return <OverviewVisitorPath only={w.type as PathWidget} dailyCurrent={dailyCurrent} dailyPrevious={dailyPrevious} dailyAll={daily.rows || []}
          books={books} config={w.config || {}} onConfig={setConfig} onEditBook={handleEditClick} phrase={range.phrase} />;
      default: break;
    }
    if (band === "sales") {
      return ordersGate(() => (
        <OverviewSales only={w.type} current={periods!.current} previous={periods!.previous} books={books} dailyCurrent={dailyCurrent}
          categoriesSetting={launch.parts?.settings?.design?.categories} onEditBook={handleEditClick} fetchingBookId={fetchingBookId} />
      ));
    }
    if (band === "traffic" || band === "search") return marketing(w.type);
    if (band === "customers") {
      return ordersGate(() => (
        <OverviewCustomers key={reloadKey} only={w.type === "custKpis" ? "kpis" : w.type} paid={periods!.paid} current={periods!.current} startKey={periods!.startKey} mix={insights!.mix} startMs={periods!.start}
          reviews={reviews} subs={subs} audienceFailed={audience.error} setActiveTab={setActiveTab}
          newsletter={audience.data ? { subscribers: audience.data.subscribers, pending: audience.data.pendingSubscribers || [] } : null} />
      ));
    }
    if (band === "stock") {
      return stock.error ? <ErrorState title="Stock unavailable" description="Books could not be loaded." onRetry={refresh} />
        : !insights ? (allOrders.error ? <ErrorState title="Stock insights unavailable" description="Orders could not be loaded, so sales pace can't be calculated." onRetry={refresh} /> : <LoadingState label="Calculating…" />)
        : <OverviewStock key={reloadKey} only={w.type === "stockKpis" ? "kpis" : w.type} books={books} paid={periods?.paid} shelf={insights.shelf} reprint={insights.reprint} dormant={insights.dormant} setActiveTab={setActiveTab}
            dailyCurrent={dailyCurrent} dailyAll={daily.rows || []} />;
    }
    return null;
  };

  // The board's header (design B4): the period buttons and comparison every figure follows. The board adds the
  // title, layout picker, Edit board and the hint line around it.
  const view: BoardView = { preset, compare: compareMode, ...(preset === "custom" ? { from: custom.from, to: custom.to } : {}) };
  const applyView = (v: BoardView) => {
    setPreset(v.preset); setCompareMode(v.compare);
    if (v.preset === "custom" && v.from && v.to) setCustom({ from: v.from, to: v.to });
  };
  const header: BoardHeader = {
    updated: <>{refreshLabel}{traffic ? ` · traffic from ${sourceName}` : ""}</>,
    period: (
      <>
        <div className="rp-wb-seg" role="group" aria-label="Period">
          {PERIOD_BUTTONS.map(p => (
            <button key={p.id} type="button" aria-pressed={preset === p.id} title={p.title} onClick={() => setPreset(p.id)}>{p.label}</button>
          ))}
        </div>
        <select id="wb-compare" className="rp-wb-select rp-wb-more" aria-label="More periods and comparisons" title={`${range.phrase} against ${range.before}`}
          data-on={MORE_PERIODS.some(p => p.id === preset) || undefined} value={MORE_PERIODS.some(p => p.id === preset) ? preset : ""}
          onChange={e => { const v = e.target.value; if (v.startsWith("compare:")) setCompareMode(v.slice(8) as CompareMode); else if (v) setPreset(v as Preset); }}>
          <option value="" hidden>More</option>
          <optgroup label="Other dates">{MORE_PERIODS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</optgroup>
          <optgroup label="Compare with">{COMPARE.map(c => <option key={c.id} value={`compare:${c.id}`}>{compareMode === c.id ? `✓ ${c.label}` : c.label}</option>)}</optgroup>
        </select>
        {preset === "custom" && (
          <span className="rp-wb-dates">
            <label className="rp-wb-lbl" htmlFor="wb-from">From</label>
            <input id="wb-from" className="rp-wb-select" type="date" value={custom.from} max={custom.to || shopDayKey(Date.now())} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))} />
            <label className="rp-wb-lbl" htmlFor="wb-to">To</label>
            <input id="wb-to" className="rp-wb-select" type="date" value={custom.to} min={custom.from || undefined} max={shopDayKey(Date.now())} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))} />
          </span>
        )}
      </>
    ),
    // Only a note worth reading: the dates are in the buttons and the strip, so no sentence repeats them.
    summary: preset === "custom" && range.preset !== "custom" ? "Pick both dates to use your own range."
      : ownOrderCount > 0 ? `${ownOrderCount} ${ownOrderCount === 1 ? "order" : "orders"} you placed yourself ${ownOrderCount === 1 ? "is" : "are"} left out.` : null,
    figures: (
      <section className="rp-ov-figures rp-wb-strip" aria-label="Headline figures">
        {(["revenue", "orders", "visitors", "conversion"] as FigureId[]).map(id => { const f = figure(id); return <Figure key={id} label={FIGURES.find(x => x.id === id)!.label} value={f.value} foot={f.foot} tone={(f as any).tone} />; })}
      </section>
    ),
    needs: <NeedsStrip setActiveTab={setActiveTab} input={needsInput} />,
    // The designed pages (owner's handoff "UI Overview page redesign", 3 December 2026).
    page: (tab, openPage, view, openView) => (DESIGNED.has(tab) ? <OverviewPage page={tab as DesignedPage} input={{ ...pagesInput, openPage, view, openView }} /> : null),
    pageHead: tab => PAGE_HEAD[tab],
    stockAlert: insights && stock.books ? insights.shelf.soldOut + insights.reprint.filter(r => r.stock > 0).length : null,
    viewName: range.phrase,
    view, onApplyView: applyView,
    onExport: downloadReport, exportReady: !!periods,
    onRefresh: refresh, refreshing: ordersLoading,
  };

  return (
    <OverviewBoard store={boards.store} setStore={boards.setStore} saveState={boards.saveState} saveError={boards.saveError}
      onRetrySave={boards.retrySave} renderWidget={renderWidget} header={header} />
  );
}
