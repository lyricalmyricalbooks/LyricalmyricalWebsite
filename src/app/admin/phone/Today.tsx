// Today: what needs the shop first, one tap from doing it, then what sold.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { packingInfo, queueOf } from "../fulfillment";
import { addDays, dateKey, isRealPaidOrder, orderDay, shopDayKey } from "../overview/overviewInsights";
import { useAssistant, waitingChanges } from "../assistant/assistantStore";
import { readDismissed, rememberDismissed } from "../AdminAlerts";
import type { AdminAlert } from "../adminAlerts";
import { alertDoor, shownAlerts } from "./phoneAlerts";
import { Big, Btn, Clear, Failed, Gap, InSheet, LinkBtn, List, Pic, Pill, Row, Screen, Sec, TabTop, Waiting, usePh } from "./kit";
import { Ic } from "./icons";
import { useBooks, useOrders, loadOrders } from "./phoneData";
import { cad0, many, nameOf, toHand, toPack, waited } from "./orderWork";
import { at, full } from "./phoneRoute";

const DAYS = 7;
/** Money taken on each of the last seven shop days, today last. */
export function week(orders: any[], now = Date.now()): Array<{ key: string; total: number; count: number; label: string }> {
  const today = shopDayKey(now), days = Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1));
  const sums = new Map(days.map((d) => [d, { total: 0, count: 0 }]));
  for (const o of orders) { if (!isRealPaidOrder(o)) continue; const s = sums.get(orderDay(o.createdAt)); if (s) { s.total += Number(o.total) || 0; s.count += 1; } }
  return days.map((key) => ({ key, ...sums.get(key)!, label: new Date(`${key}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short" }) }));
}

export function Today() {
  const ph = usePh();
  const { orders, ready, failed } = useOrders();
  const { books } = useBooks();
  const assistant = useAssistant();
  const pack = useMemo(() => toPack(orders), [orders]), hand = useMemo(() => toHand(orders), [orders]);
  const look = useMemo(() => orders.filter((o) => o.isTest !== true && !o.archivedAt && queueOf(o) === "Needs attention" && !pack.includes(o)), [orders, pack]);
  const local = useMemo(() => orders.filter((o) => o.isTest !== true && !o.archivedAt && ["Ready for pickup", "Ready for local delivery"].includes(queueOf(o))), [orders]);
  const days = useMemo(() => week(orders), [orders]), most = Math.max(1, ...days.map((d) => d.total)), today = days[days.length - 1];
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const covers = useMemo(() => {
    const seen = new Map<string, { id: string; title: string; photo: string }>();
    for (const o of pack) for (const i of o.items || []) { const id = String(i?.id || i?.bookId || i?.title); if (i && !seen.has(id)) seen.set(id, { id, title: String(i.title || ""), photo: packingInfo(i, byId.get(id)).photo }); }
    return [...seen.values()].slice(0, 3);
  }, [pack, byId]);
  const [visits, setVisits] = useState<number | null>(null);
  useEffect(() => { adminApi.getDailyAnalytics(1).then((rows: any[]) => { const row = (rows || []).find((r) => r.id === dateKey(Date.now())); setVisits(row && Number.isFinite(Number(row.visits)) ? Number(row.visits) : null); }).catch(() => setVisits(null)); }, []);

  const { badges } = ph.admin, yes = waitingChanges(assistant).length;
  const date = new Date();
  const wait = [
    hand.length && { icon: "truck" as const, t: `${many(hand.length, "parcel")} to hand over`, d: "Their postage is bought", go: at("counter") },
    local.length && { icon: "pin" as const, t: `${many(local.length, "order")} for pickup or local delivery`, d: local.slice(0, 2).map(nameOf).join(" and "), go: "#orders" },
    look.length && { icon: "alert" as const, t: `${many(look.length, "order")} to look at`, d: look.slice(0, 2).map(nameOf).join(" and "), go: look.length === 1 ? `#orders/${encodeURIComponent(look[0].id)}` : "#orders" },
    badges.unreadMessages && { icon: "chat" as const, t: many(badges.unreadMessages, "new message"), d: "From the form on your site", go: "#messages" },
    badges.pendingReviews && { icon: "star" as const, t: `${many(badges.pendingReviews, "review")} to read`, d: "They show once you say yes", go: "#reviews" },
    badges.askingShops && { icon: "shop" as const, t: `${many(badges.askingShops, "bookshop")} asking for an account`, d: "To order at trade prices", go: full("bookshops") },
    badges.openPrivacyRequests && { icon: "person" as const, t: many(badges.openPrivacyRequests, "request about someone's data", "requests about someone's data"), d: "Each has a date to answer by", go: full("settings/general") },
    yes && { icon: "spark" as const, t: `${many(yes, "change")} waiting for your yes`, d: "From the assistant", go: "#assistant" },
  ].filter((x) => !!x && typeof x === "object");

  return (
    <Screen top={<TabTop title="Today" />}>
      <Big title={date.toLocaleDateString("en-CA", { weekday: "long" })} sub={date.toLocaleDateString("en-CA", { month: "long", day: "numeric" })} />
      {failed ? <Failed what="Your orders" retry={() => { void loadOrders(true); }} /> : !ready ? <Waiting label="Loading your orders" /> : <>
        {pack.length ? (
          <button type="button" className="card hot" onClick={() => ph.go(at("pack"))}>
            {covers.length > 0 && <span className="fan">{covers.map((c) => <Pic key={c.id} src={c.photo} name={c.title} eager />)}</span>}
            <span className="act"><span className="grow"><span className="big blk">{pack.length} to pack</span><span className="blk lead2">{nameOf(pack[0])} {waited(pack[0]) === "Today" ? "ordered today" : `has waited ${waited(pack[0])}`}</span></span><span className="arrow"><Ic n="next" /></span></span>
          </button>
        ) : <Clear title="Everything is packed" sub="New orders show up here." />}
        <div className="askb"><button type="button" onClick={() => ph.go("#assistant")}><Ic n="spark" />Ask, or ask for a change</button></div>
        {wait.length > 0 && <List label="Waiting for you">{wait.map((w) => w && <Row key={w.t} icon={w.icon} t={w.t} d={w.d} onClick={() => ph.go(w.go)} />)}</List>}
        <Alerts />
        <Sec title="Sold today" action="All numbers" onAction={() => ph.go(full("overview"))} />
        <button type="button" className="card fullw" onClick={() => ph.go(full("overview"))}>
          <span className="big blk">{cad0(today.total)}</span>
          <span className="sm blk" style={{ marginTop: 6 }}>{many(today.count, "order")}{visits != null ? `, ${many(visits, "visit")} to the site` : ""}</span>
          <span className="bars" role="img" aria-label={`Sales over seven days, ${cad0(days.reduce((n, d) => n + d.total, 0))} in all`}>{days.map((d, i) => <span key={d.key} className={i === DAYS - 1 ? "now" : undefined}><i style={{ height: Math.max(5, Math.round((d.total / most) * 84)) }} />{d.label}</span>)}</span>
        </button>
        <Gap />
        <List>
          {ph.admin.wallOn && <Row icon="eye" t="Your shop is closed to readers" d="The “under construction” page is up" end={<Pill tone="a">Closed</Pill>} onClick={() => ph.go(at("more"))} />}
          {ph.admin.checkoutPaused && <Row icon="cash" t="Checkout is paused" d="Nobody can order just now" end={<Pill tone="a">Paused</Pill>} onClick={() => ph.go(full("settings/general"))} />}
          <Row icon="chart" t="Who came, and from where" onClick={() => ph.go("#overview/visitors")} />
          <Row icon="rocket" t="Launches" onClick={() => ph.go("#launches")} />
          <Row icon="cal" t="Your week, in one page" onClick={() => ph.go("#assistant/week")} />
        </List>
      </>}
    </Screen>
  );
}

/** The admin's warnings. Each opens with its whole story, the way to put it right, and "hide for now". */
function Alerts() {
  const ph = usePh();
  const [hidden, setHidden] = useState(readDismissed);
  const list = shownAlerts(ph.admin.alerts, hidden);
  if (!list.length) return null;
  const open = (a: AdminAlert) => {
    const door = alertDoor(a);
    ph.openSheet({ title: a.title, node: <InSheet foot={<><Btn i onClick={() => { setHidden(rememberDismissed(a)); ph.closeSheet(); }}>Hide for now</Btn>{/^https?:/.test(door.to) ? <LinkBtn k w href={door.to}>{door.words}</LinkBtn> : <Btn k w onClick={() => { if (door.to) ph.go(door.to); else { ph.admin.checkAgain(); ph.closeSheet(() => ph.toast("Checking again")); } }}>{door.words}</Btn>}</>}><p>{a.detail}</p></InSheet> });
  };
  return <><Sec title="Check on these" /><List label="Warnings">{list.slice(0, 6).map((a) => <Row key={a.id} wrap icon="alert" t={a.title} onClick={() => open(a)} />)}</List></>;
}
