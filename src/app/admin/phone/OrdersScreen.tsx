// Orders: what has to go out, what is on its way, and what is done. Push a row aside to do its next step.
import { useMemo, useState } from "react";
import { packingInfo } from "../fulfillment";
import { openTradeInvoice } from "../../../shared/tradeOrder";
import { deskOrders, deskQueue } from "../ordersDesk";
import { Big, Failed, FindBox, Gap, List, Pic, Row, Screen, Seg, SwipeRow, TabTop, Waiting, usePh, type PhoneApp } from "./kit";
import { loadOrders, useBooks, useOrders } from "./phoneData";
import { copiesIn, dayWords, finished, many, nameOf, names, numberOf, onTheWay, placeOf, stepOf, stepWords, toSend, waited, daysOld } from "./orderWork";
import { at, full, orderAt } from "./phoneRoute";
import { doIt, holdSheet, printSlips } from "./orderSheets";
import { takeOffHold } from "./orderDo";

type Part = "send" | "way" | "done";
const SHOW = 40;

export function useCover() {
  const { books } = useBooks();
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  return (item: any) => packingInfo(item || {}, byId.get(String(item?.id || item?.bookId || ""))).photo;
}

/** Where an order's next step happens: the pack line, the counter, or its own page. */
export function openStep(ph: PhoneApp, o: any) {
  const step = stepOf(o);
  if (step === "address" || step === "pack" || step === "postage") ph.go(at("pack", o.id));
  else if (step === "hand") ph.go(at("counter"));
  else ph.go(orderAt(o.id));
}

/** One order. `mine`: in a list of one reader's orders, where the books say more than the name does. */
export function OrderRow({ o, when, mine }: { o: any; when?: string; mine?: boolean }) {
  const ph = usePh(), cover = useCover();
  const first = (o.items || []).find((i: any) => i && !i.promoGift) || o.items?.[0], held = !!o.operations?.hold, titles = [...new Set((o.items || []).filter((i: any) => i && !i.promoGift).map((i: any) => String(i.title || "A book")))] as string[];
  if (mine) return <Row pic={<Pic src={cover(first)} name={first?.title} c="th" />} t={names(titles) || numberOf(o)} d={dayWords(o.createdAt)} end={<span className="sm">{held ? "On hold" : stepWords(o)}</span>} onClick={() => ph.go(orderAt(o.id))} next={false} />;
  return <Row pic={<Pic src={cover(first)} name={first?.title} c="th l" />} t={nameOf(o)} d={[placeOf(o), many(copiesIn(o), "book")].filter(Boolean).join(", ")} d2={when ? undefined : held ? "On hold" : stepWords(o)}
    end={when ? <span className="sm">{when}</span> : <span className={daysOld(o) > 5 ? "warn" : undefined}>{waited(o)}</span>} onClick={() => ph.go(orderAt(o.id))} next={false} />;
}

export function OrdersScreen() {
  const ph = usePh();
  const { orders, ready, failed } = useOrders();
  const [part, setPart] = useState<Part>("send");
  const [q, setQ] = useState("");
  const [finding, setFinding] = useState(false);
  const [more, setMore] = useState(SHOW);
  const send = useMemo(() => toSend(orders, q), [orders, q]), way = useMemo(() => onTheWay(orders, q), [orders, q]), done = useMemo(() => finished(orders, q), [orders, q]);
  const found = useMemo(() => (q.trim() ? deskOrders(orders, "all", q) : []), [orders, q]);
  const unpaid = useMemo(() => orders.filter((o) => o.isTest !== true && deskQueue(o) === "Unpaid" && (o.paymentStatus === "pending" || openTradeInvoice(o))).length, [orders]);
  const ahead = useMemo(() => deskOrders(orders, "preorders").length, [orders]);
  const list = q.trim() ? found : part === "send" ? send : part === "way" ? way : done;
  return (
    <Screen top={<TabTop title="Orders" />}>
      <Big title={!ready ? "Orders" : part === "way" ? (way.length ? `${way.length} on the way` : "None on the way") : part === "done" ? "Done" : send.length || q ? `${toSendCount(orders)} to send` : "All sent"}
        sub={part === "way" ? "Sent, and not there yet" : part === "done" ? "Arrived, or picked up" : send.length ? "Push one right to do it, left to hold it" : "New orders show up here"} />
      {failed ? <Failed what="Your orders" retry={() => { void loadOrders(true); }} /> : !ready ? <Waiting label="Loading your orders" /> : <>
        {finding ? <FindBox auto label="Name, number, book or email" value={q} onChange={(v) => { setQ(v); setMore(SHOW); if (!v) setFinding(false); }} />
          : <Seg label="Which orders" value={part} onChange={(p) => { setPart(p); setMore(SHOW); }} items={[["send", "To send", send.length], ["way", "On the way", way.length], ["done", "Done"]]} />}
        <List label="Orders">
          {list.slice(0, more).map((o) => {
            const held = !!o.operations?.hold, step = stepOf(o), steps = part === "send" && !q.trim();
            if (!steps) return <OrderRow key={o.id} o={o} when={q.trim() ? undefined : part === "way" ? `Sent ${dayWords(o.shippedAt)}` : dayWords(o.deliveredAt || o.collectedAt || o.shippedAt || o.createdAt)} />;
            const canHold = ["address", "pack", "postage"].includes(step);
            return <SwipeRow key={o.id} right={step === "look" || step === "wait" ? undefined : { icon: step === "hand" ? "truck" : "box", label: step === "hand" ? "Hand over" : step === "collected" || step === "ready" ? "Open" : "Pack", run: () => openStep(ph, o) }}
              left={held ? { icon: "clock", label: "Take off hold", run: () => { void doIt(ph, () => takeOffHold(o), "Back in the line", "Couldn't take it off hold"); } } : canHold ? { icon: "clock", label: "Hold", run: () => holdSheet(ph, o) } : undefined}><OrderRow o={o} /></SwipeRow>;
          })}
          {!list.length && <p className="quiet">{q.trim() ? "No order matches that." : part === "send" ? "Everything is sent." : part === "way" ? "Nothing is on its way." : "Nothing has arrived yet."}</p>}
        </List>
        {list.length > more && <><Gap /><button type="button" className="b full" onClick={() => setMore(more + SHOW)}>Show more</button></>}
        <Gap />
        <List>
          {!finding && <Row icon="search" t="Find an order" onClick={() => setFinding(true)} />}
          <Row icon="tally" t="Pick list" d="Every book to pull, in one print" onClick={() => { const pick = send.filter((o) => stepOf(o) === "pack"); if (pick.length) void printSlips(ph, pick, true); else ph.toast("Nothing is ready to pack yet"); }} />
          <Row icon="cash" t="Not paid yet" end={unpaid || undefined} onClick={() => ph.go(at("waiting", "money"))} />
          <Row icon="cal" t="Ordered ahead" end={ahead || undefined} onClick={() => ph.go(at("waiting", "ahead"))} />
          <Row icon="bag" t="The whole list" d="Filters, and many at once" onClick={() => ph.go(full("orders"))} />
        </List>
      </>}
    </Screen>
  );
}
const toSendCount = (orders: any[]) => toSend(orders).length;
