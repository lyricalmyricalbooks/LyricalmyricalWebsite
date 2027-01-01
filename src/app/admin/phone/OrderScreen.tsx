// One order: who, what, where to, what it needs now, and what has happened so far.
import { useEffect, useRef, useState } from "react";
import { adminApi } from "../api";
import { customerMailto, discountLabel, giftCardPaid, lineDetails } from "../orderLines";
import { disputeOpen, fulfillmentMethod, isOverdueInTransit, preorderShipDate, queueOf, terminal } from "../fulfillment";
import { nextStep } from "../orderNextStep";
import { copyText } from "../clipboard";
import { Big, Btn, Card, Failed, Form, KV, LinkBtn, PageTop, Pic, Round, Say, Screen, Sec, Story, Sure, Waiting, cx, usePh } from "./kit";
import { Ic } from "./icons";
import { keepOrder, reloadOrder, useOrders } from "./phoneData";
import { useCover } from "./OrdersScreen";
import { addressLines, cad, closed, daysOld, firstName, nameOf, numberOf, problemsWith, stepOf, stepWords, storyOf, waited } from "./orderWork";
import { addressSheet, doIt, moreSheet } from "./orderSheets";
import * as go from "./orderDo";
import { at, bookAt, full } from "./phoneRoute";

/** The order, from the list on hand or read by itself (an old one). */
export function useOrder(id: string): { o: any | null; state: "loading" | "ok" | "gone" | "failed"; again: () => void } {
  const { orders } = useOrders();
  const o = orders.find((x) => x.id === id) || null;
  const [state, setState] = useState<"loading" | "ok" | "gone" | "failed">(o ? "ok" : "loading");
  const read = () => { setState("loading"); adminApi.getOrderById(id).then((x) => { if (x) keepOrder(x); setState(x ? "ok" : "gone"); }).catch(() => setState("failed")); };
  useEffect(() => { if (!o) read(); }, [id]);
  return { o, state: o ? "ok" : state, again: read };
}

export function OrderScreen({ arg: id }: { arg: string }) {
  const ph = usePh();
  const { o, state, again } = useOrder(id);
  // Once a visit, ask Stripe what became of the payment, as the order page does, so a missed message never leaves it wrong.
  const asked = useRef("");
  useEffect(() => {
    if (!o || asked.current === id) return;
    asked.current = id;
    const stripe = ["unpaid", "paid"].includes(o.paymentStatus) && (String(o.stripePaymentIntentId || "").startsWith("pi_") || String(o.stripeCheckoutSessionId || "").startsWith("cs_"));
    if (stripe) adminApi.recheckStripePayment(id).then(() => reloadOrder(id)).catch(() => {});
  }, [id, !!o]);
  if (!o) return <Screen top={<PageTop title="Order" />}>{state === "loading" ? <Waiting label="Loading the order" /> : state === "failed" ? <Failed what="This order" retry={again} /> : <Big title="Not here" sub="This order isn't in your shop any more." />}</Screen>;
  return <TheOrder o={o} ph={ph} />;
}

function TheOrder({ o, ph }: { o: any; ph: ReturnType<typeof usePh> }) {
  const cover = useCover();
  const [busy, setBusy] = useState(false);
  const step = stepOf(o), q = queueOf(o), method = fulfillmentMethod(o), held = !!o.operations?.hold, next = nextStep(o), items: any[] = o.items || [];
  const lines = addressLines(o), pickup = method === "pickup", link = go.trackingLink(o), fix = step === "address" ? problemsWith(o) : [];
  const run = async (f: () => Promise<unknown>, said: string, failed: string) => { setBusy(true); await doIt(ph, f, said, failed); setBusy(false); };
  const sure = (title: string, text: string, yes: string, f: () => Promise<unknown>, said: string, failed: string) => ph.openSheet({ title, node: <Sure text={text} yes={yes} no="Not yet" run={() => doIt(ph, f, said, failed)} /> });
  const local = () => {
    const ready = o.fulfillmentStatus === "ready_for_pickup" || o.fulfillmentStatus === "ready_for_delivery";
    if (pickup && ready) return sure("Did they pick it up?", `${nameOf(o)} has the books. This finishes the order.`, "Yes, they did", () => go.nextLocalStep(o), "Picked up. That's done", "Couldn't save that");
    if (o.fulfillmentStatus === "out_for_delivery") return sure("Did it arrive?", "This finishes the order.", "Yes, it did", () => go.nextLocalStep(o), "Delivered", "Couldn't save that");
    if (!pickup && ready) return sure("Take it out now?", `It shows as on its way to ${firstName(o)}.`, "It's going out", () => go.nextLocalStep(o), "Out for delivery", "Couldn't save that");
    return sure("Is it ready?", pickup ? `${firstName(o)} is told it's ready to pick up, if that email is on.` : "It moves to the ones ready to deliver.", "It's ready", () => go.nextLocalStep(o), pickup ? "Ready for pickup" : "Ready to deliver", "Couldn't save that");
  };
  const foot = (() => {
    if (held) return <Btn k w busy={busy} onClick={() => { void run(() => go.takeOffHold(o), "Back in the line", "Couldn't take it off hold"); }}>Take off hold</Btn>;
    if (step === "address" || step === "pack" || step === "postage") return <Btn k w onClick={() => ph.go(at("pack", o.id))}>{stepWords(o)}</Btn>;
    if (step === "hand") return <Btn k w onClick={() => ph.go(at("counter"))}>{stepWords(o)}</Btn>;
    if (step === "ready" || step === "collected" || (method === "local_delivery" && o.fulfillmentStatus === "out_for_delivery")) return <Btn k w busy={busy} onClick={local}>{o.fulfillmentStatus === "out_for_delivery" ? "It arrived" : stepWords(o)}</Btn>;
    if (step === "look") return <Btn k w onClick={() => ph.go(full(`orders/${encodeURIComponent(o.id)}`))}>{next.act ? next.label : "See everything about it"}</Btn>;
    if (q === "Awaiting release") return <Btn k w onClick={() => sure("Is the book here?", "Only if every book on this order is in the shop. It moves to Pack now, before its date.", "It's here", () => go.releasePreorder(o), "It's in the line to pack", "Couldn't move it")}>The book is here</Btn>;
    if (q === "In transit" && method === "shipping") return <>{link && <LinkBtn w href={link}>Track it</LinkBtn>}<Btn k w onClick={() => sure("Did it arrive?", `${firstName(o)} is told, if that email is on.`, "Yes, it did", () => go.markArrived(o), "Delivered", "Couldn't save that")}>It arrived</Btn></>;
    if (link && o.fulfillmentStatus === "delivered") return <LinkBtn k w href={link}>See its tracking</LinkBtn>;
    return null;
  })();
  const stop = held ? `On hold: ${o.operations.hold}` : step === "look" ? next.why || (o.isTest ? "A test order. It's never packed or sent." : "This one needs a look.") : disputeOpen(o) ? "The payment is disputed. Keep the books until it's settled." : "";
  const off = Number(o.discount) || 0, card = giftCardPaid(o);
  return (
    <Screen top={<PageTop title={`Order ${numberOf(o)}`} right={<Round n="dots" label="More for this order" onClick={() => moreSheet(ph, o)} />} />} foot={foot}>
      <Big title={nameOf(o)} sub={[closed(o) ? next.label : q === "In transit" ? "On its way" : q === "Completed" ? "Done" : daysOld(o) ? `Has waited ${waited(o)}` : "Ordered today", o.trade ? "bookshop" : ""].filter(Boolean).join(", ")} />
      {stop && <Say tone="hot" icon="alert">{stop}</Say>}
      {fix.length > 0 && <Say tone="hot" icon="pin">{fix.join(" ")}</Say>}
      {isOverdueInTransit(o) && <Say tone="hot" icon="truck">It has been on its way for {daysOld({ ...o, createdAt: o.shippedAt })} days. Check the tracking; if it's lost, open a claim and tell {firstName(o)}.</Say>}
      {q === "Awaiting release" && <Say icon="cal">{preorderShipDate(o) ? `It moves to Pack by itself on ${preorderShipDate(o)}.` : "The book has no date yet."}</Say>}
      <div className={cx("card orderpic", items.length > 1 && "many")} style={{ padding: 8 }}>
        {items.map((i, n) => {
          const more = lineDetails(i, o), id = String(i?.id || i?.bookId || "");
          return <div key={n}><button type="button" className="fullw" onClick={() => { if (id) ph.go(bookAt(id)); }} aria-label={`Open ${i.title || "this book"}`}><Pic src={cover(i)} name={i.title} eager /><span className="w"><span className="grow">{Number(i.quantity) > 1 ? `${i.quantity} × ` : ""}{i.title || "A book"}{i.variantName ? `, ${i.variantName}` : ""}</span><span className="num">{cad((Number(i.price) || 0) * (Number(i.quantity) || 1))}</span></span></button>{more.map((m) => <p key={m} className="sm">{m}</p>)}</div>;
        })}
      </div>
      {(lines.length > 0 || pickup) && <div className="card">
        <p className="sm" style={{ marginBottom: 6 }}>{pickup ? "They pick it up at" : method === "local_delivery" ? "Deliver to" : "Send to"}</p>
        <p className="addr">{pickup ? [o.fulfillment?.name || "Your pickup place", o.fulfillment?.address?.street].filter(Boolean).map((l: string) => <span key={l}>{l}</span>) : lines.map((l) => <span key={l}>{l}</span>)}</p>
        {!pickup && <div className="acts" style={{ marginTop: 14 }}>
          <Btn i s w icon="copy" onClick={() => { void copyText([nameOf(o), ...lines].join("\n"), "Address"); }}>Copy</Btn>
          {["Needs attention", "Ready to pack", "Ready to ship"].includes(q) && !o.labelUrl && !terminal(o) && o.isTest !== true && <Btn i s w icon="pencil" onClick={() => addressSheet(ph, o)}>Change</Btn>}
          <a className="b i s w" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lines.join(", "))}`} target="_blank" rel="noreferrer"><Ic n="pin" />Map</a>
        </div>}
      </div>}
      {o.orderNote && <div className="card"><p className="sm" style={{ marginBottom: 4 }}>Their note</p><p>{o.orderNote}</p></div>}
      {o.trackingNumber && <div className="card"><p className="sm" style={{ marginBottom: 4 }}>{o.trackingCarrier || "Carrier"}{o.operations?.labelTest ? ", a test label" : ""}</p><p className="b6 wrapany">{o.trackingNumber}</p>
        <div className="acts" style={{ marginTop: 14 }}><Btn i s w icon="copy" onClick={() => { void copyText(o.trackingNumber, "Tracking number"); }}>Copy</Btn>{o.labelUrl && <a className="b i s w" href={o.labelUrl} target="_blank" rel="noreferrer"><Ic n="print" />Label</a>}</div></div>}
      <Sec title="Money" />
      <Card><KV rows={[["Books", cad(o.subtotal)], ["Postage", cad(o.shipping)], ...(Number(o.tax) > 0 ? [["Tax", cad(o.tax)] as [string, string]] : []), ...(off ? [[discountLabel(o) ? `Discount, ${discountLabel(o)}` : "Discount", `−${cad(off)}`] as [string, string]] : []), ...(card ? [["Gift card", `−${cad(card)}`] as [string, string]] : [])]} total={[o.paymentStatus === "paid" ? `Paid${o.paymentMethod ? ` by ${o.paymentMethod === "Stripe" ? "card" : o.paymentMethod}` : ""}` : "To pay", cad(o.total)]} /></Card>
      <Sec title="So far" action="Add a note" onAction={() => ph.openSheet({ title: "Add a note", node: <Form button="Keep the note" note="Only you see it." fields={[{ id: "words", label: "Your note", kind: "long", required: true, max: 2000 }]} save={async (v) => { await go.addNote(o, v.words); ph.closeSheet(() => ph.toast("Note kept with the order")); }} /> })} />
      <Story items={storyOf(o)} />
      <Notes o={o} />
      {customerMailto(o) && <div style={{ marginTop: 10 }}><LinkBtn full icon="mail" href={customerMailto(o)}>Email {firstName(o)}</LinkBtn></div>}
    </Screen>
  );
}
function Notes({ o }: { o: any }) {
  const notes = [...(o.activity || []), ...(o.operations?.activity || [])].filter((e: any) => e?.type === "note");
  return <>{notes.map((n: any, i: number) => <p key={i} className="notec">{n.message}</p>)}</>;
}
