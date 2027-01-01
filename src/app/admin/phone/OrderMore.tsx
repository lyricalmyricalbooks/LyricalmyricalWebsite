// Everything about one order: what is in its way, the money, its postage, how they found you, the emails that went out, and
// all that happened. Each button is the order page's own call (orderDo.ts); the rules are fulfillment.ts and orderLines.ts.
import { useEffect, useState, type ReactNode } from "react";
import { adminApi } from "../api";
import { inventoryOrderUrl, orderInInventoryApp, useInventoryLink } from "../appSwitch";
import { booksLeftOutAfterRefund, disputeOpen, isDigitalItem, queueOf, terminal } from "../fulfillment";
import { labelRefunds, labelVoidable, refundLate, refundMessage, refundWords } from "../labelRefunds";
import { acquisitionRows } from "../orderAcquisition";
import { chargedOf, customerMailto, discountLabel, formatMinor, giftCardConflictOpen, giftCardPaid, issuedGiftCards, refundableMinor, refundedMinor } from "../orderLines";
import { paymentWords } from "../orderPage";
import { copyText } from "../clipboard";
import { DOWNLOAD_LIMIT } from "../../features/site/digitalLine";
import { CARRIERS, cleanTrackingLink } from "../../lib/tracking";
import { Big, Btn, Card, Chips, Failed, Form, KV, LinkBtn, List, PageTop, Pill, Row, Screen, Sec, Sure, Toggle, Waiting, usePh, type PhoneApp } from "./kit";
import { useLoad } from "./useLoad";
import { useOrder } from "./OrderScreen";
import { doIt, noteSheet } from "./orderSheets";
import { cad, firstName, nameOf, numberOf } from "./orderWork";
import * as go from "./orderDo";
import { at, full } from "./phoneRoute";

const moment = (v: unknown) => { const d = new Date(String(v || "")); return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
const stripeAt = (o: any, rest: string) => `https://dashboard.stripe.com/${o.stripeMode === "test" ? "test/" : ""}${rest}`;
const hasStripe = (o: any) => ["unpaid", "paid"].includes(o.paymentStatus) && (String(o.stripePaymentIntentId || "").startsWith("pi_") || String(o.stripeCheckoutSessionId || "").startsWith("cs_"));
const sure = (ph: PhoneApp, title: string, text: string, yes: string, run: () => Promise<unknown>, said: string, failed: string, danger = false) =>
  ph.openSheet({ title, node: <Sure text={text} yes={yes} no="Not yet" danger={danger} run={() => doIt(ph, run, said, failed)} /> });

const Trouble = ({ title, children, acts }: { title: string; children: ReactNode; acts?: ReactNode }) =>
  <section className="card asks" aria-label={title}><h2>{title}</h2><div className="sm2">{children}</div>{acts && <div className="acts">{acts}</div>}</section>;

/** What stands in the way of this order: a payment, a dispute, a request. */
function Troubles({ o }: { o: any }) {
  const ph = usePh(), back = refundedMinor(o), { minor, currency } = chargedOf(o), req = o.customerRequest, open = req?.status === "open";
  return <>
    {o.paymentMismatch && !o.paymentMismatch.resolvedAt && o.paymentStatus !== "paid" && <Trouble title={o.paymentMismatch.paidAfterCancel ? "Paid after it was cancelled" : "The payment doesn't match"}
      acts={<Btn over w onClick={() => sure(ph, "Did you refund it?", "Only once you've refunded that payment in Stripe or PayPal. This clears the warning; it sends no money.", "Yes, I did", () => go.settled(o), "Marked as refunded", "Couldn't save that")}>I refunded it</Btn>}>
      {o.paymentMismatch.paidAfterCancel ? "Refund the payment in Stripe or PayPal, then mark it here." : "The amount taken isn't what this order costs. Refund or correct it in Stripe or PayPal, then mark it here."}</Trouble>}
    {giftCardConflictOpen(o) && <Trouble title="The gift card fell short" acts={<>{(o.giftCardRedemptions || []).slice(0, 1).map((r: any) => <Btn soft w key={r.id} onClick={() => ph.go(`#gift-cards/${encodeURIComponent(r.id)}`)}>See the card</Btn>)}
      <Btn over w onClick={() => sure(ph, "Is it settled?", "Only if you refunded it or settled it another way. This clears the warning; it moves no money and doesn't mark the order paid.", "Yes, it is", () => go.settled(o), "Marked as settled", "Couldn't save that")}>It's settled</Btn></>}>
      They paid, but a gift card on this order no longer had enough on it, so it isn't marked paid. Refund the payment or settle the difference with them. Don't send it yet.</Trouble>}
    {disputeOpen(o) && <Trouble title="The payment is disputed" acts={o.stripePaymentIntentId && <LinkBtn w href={stripeAt(o, o.disputeId ? `disputes/${o.disputeId}` : `payments/${o.stripePaymentIntentId}`)}>Answer in Stripe</LinkBtn>}>
      Their bank holds the money until it decides. Keep the books, and answer in Stripe with the order, the tracking and your messages before its deadline.</Trouble>}
    {Array.isArray(o.duplicatePayments) && o.duplicatePayments.length > 0 && <Trouble title="Paid twice">Keep the first and refund the extra:
      {o.duplicatePayments.map((d: any, i: number) => { const id = String(d?.captureId || d?.paymentIntentId || d?.id || d || ""), sum = d?.amountMinor != null ? `, ${formatMinor(Number(d.amountMinor), d.currency || "CAD")}` : ""; return d?.provider === "paypal" ? <span className="blk wrapany" key={i}>PayPal {id}{sum}</span> : <a className="blk wrapany b6" key={i} href={stripeAt(o, `payments/${encodeURIComponent(id)}`)} target="_blank" rel="noreferrer">{id}{sum}</a>; })}</Trouble>}
    {open && req.type === "return" && <Trouble title={`${firstName(o)} wants to send it back`} acts={<Btn over w onClick={() => ph.go(at("order-return", o.id))}>See the return</Btn>}>{req.message ? `“${req.message}”` : `Asked ${moment(req.createdAt)}.`}</Trouble>}
    {open && req.type !== "return" && <Trouble title={`${firstName(o)} asks to cancel`} acts={<Btn over w onClick={() => sure(ph, "Is it dealt with?", "The request leaves your list and can't be opened again. Nothing is cancelled, refunded or emailed by this.", "Yes, it is", () => go.requestHandled(o), "Dealt with", "Couldn't save that")}>It's dealt with</Btn>}>
      {req.message ? `“${req.message}” ` : ""}Cancel or refund it from the order's three dots, or write to say why it has already gone.</Trouble>}
    {booksLeftOutAfterRefund(o) && <Trouble title="Its books aren't back in stock" acts={<Btn over w onClick={() => sure(ph, "Are the books with you?", "Their copies go back in stock, and the inventory app turns this order's gratuity into a void sale. No money moves.", "Put them back", () => go.booksBack(o), "Back in stock", "Couldn't put them back")}>Put them back</Btn>}>
      It was refunded without counting its books as stock again, so they still count as gone.</Trouble>}
    {back > 0 && o.paymentStatus === "paid" && <Trouble title="Partly refunded">{formatMinor(back, currency)} of {formatMinor(minor, currency)} went back. {formatMinor(refundableMinor(o), currency)} is left, and the order stays paid. Check what still has to go out.</Trouble>}
  </>;
}

function Tracking({ o }: { o: any }) {
  const ph = usePh(), label = !!(o.labelUrl && o.trackingNumber), known = CARRIERS.includes(o.trackingCarrier), [replaced, setReplaced] = useState(false), typedIn = !label || replaced;
  return (
    <Form key={`${replaced}`} button="Save the tracking" note={<>Nobody is emailed again. Their order page shows the new details.{label && <span className="list blk"><Toggle t="That label was voided or replaced" d="Type the real carrier and number" on={replaced} onChange={setReplaced} /></span>}</>}
      fields={[...(typedIn ? [{ id: "carrier", label: "Who carries it", kind: "pick" as const, options: [...CARRIERS, "Other"].map((c) => [c, c] as [string, string]) }, { id: "other", label: "Another carrier's name", hint: "Only if you picked Other" }, { id: "number", label: "Tracking number", required: true, max: 100 }] : []), { id: "link", label: "Link to follow it", kind: "url", hint: "Empty is fine: it's made from the number" }]}
      start={{ carrier: !o.trackingCarrier || known ? o.trackingCarrier || "Canada Post" : "Other", other: known ? "" : o.trackingCarrier || "", number: o.trackingNumber || "", link: o.trackingUrl || "" }}
      save={async (v) => {
        const carrier = !typedIn ? o.trackingCarrier || "Canada Post" : v.carrier === "Other" ? v.other.trim() : v.carrier;
        if (!carrier) return "Type the carrier's name.";
        if (v.link.trim() && !cleanTrackingLink(v.link)) return "The link has to start with https://";
        await go.editTracking(o, { carrier, number: typedIn ? v.number : o.trackingNumber, link: v.link.trim(), replaced: label && replaced });
        ph.closeSheet(() => ph.toast("Tracking saved"));
      }} />
  );
}

/** The label, its refund, and putting right the number of a parcel on its way. */
function Postage({ o }: { o: any }) {
  const ph = usePh(), q = queueOf(o), refunds = labelRefunds(o), moving = q === "In transit" && (o.fulfillmentSelection?.method || "shipping") === "shipping";
  if (!o.labelUrl && !refunds.length && !moving) return null;
  const voidIt = (elsewhere: boolean) => sure(ph, elsewhere ? "Forget this label?" : "Take the postage back?", elsewhere ? "Only if you already voided it in Shippo. It comes off this order." : "Shippo voids the label and refunds it, usually within 14 working days. Only if the parcel hasn't left. Nobody is emailed.", elsewhere ? "Forget it" : "Void the label", () => go.voidPostage(o, elsewhere), elsewhere ? "Off this order" : "Voided. The postage is on its way back", "Couldn't void the label", true);
  return <><Sec title="Postage" /><List>
    {o.labelUrl && <Row lo icon="print" t="The label" d={[o.trackingCarrier, o.operations?.labelTest ? "a test label, not real postage" : ""].filter(Boolean).join(", ")} href={o.labelUrl} next />}
    {moving && <Row lo icon="pencil" t="Put its tracking right" onClick={() => ph.openSheet({ title: "Its tracking", node: <Tracking o={o} /> })} />}
    {moving && o.fulfillmentStatus !== "out_for_delivery" && <Row lo icon="truck" t="It's out for delivery today" next={false} onClick={() => sure(ph, "Out for delivery?", "Use this when the carrier says so. Nobody is emailed.", "Yes", () => go.outForDelivery(o), "Out for delivery", "Couldn't save that")} />}
    {labelVoidable(o) && <><Row lo icon="undo" t="Take the postage back" next={false} onClick={() => voidIt(false)} /><Row lo icon="x" t="I voided it in Shippo already" next={false} onClick={() => voidIt(true)} /></>}
    {refunds.map((r, i) => { const w = refundWords(r), late = r.state === "pending" && refundLate(r); return <Row key={i} icon="cash" wrap t={w.title} d={w.detail} end={late ? "Copy" : undefined} next={false} onClick={late ? () => { void copyText(refundMessage(r), "Message for Shippo"); } : undefined} />; })}
  </List></>;
}

const SENT: Record<string, string> = { sent: "Sent", failed: "Failed", queued: "Trying again" };
export function OrderMore({ arg: id }: { arg: string }) {
  const ph = usePh(), { o, state, again } = useOrder(id), link = useInventoryLink();
  const mail = useLoad<any[]>(`order-mail:${id}`, () => adminApi.getOrderEmailLog(id));
  const [show, setShow] = useState<"all" | "note">("all"), [asking, setAsking] = useState(false);
  useEffect(() => { if (o) void mail.again(); }, [o?.updatedAt]);
  if (!o) return <Screen top={<PageTop title="Order" />}>{state === "loading" ? <Waiting label="Loading the order" /> : state === "failed" ? <Failed what="This order" retry={again} /> : <Big title="Not here" sub="This order isn't in your shop any more." />}</Screen>;
  const { currency } = chargedOf(o), back = refundedMinor(o), card = giftCardPaid(o), off = Number(o.discount) || 0, foreign = o.expectedAmountMinor != null && String(o.expectedCurrency || "CAD").toUpperCase() !== "CAD";
  const digital = (o.items || []).some((i: any) => i && i.giftCard !== true && (i.bundle === true || isDigitalItem(i))), printed = (o.items || []).some((i: any) => i && !isDigitalItem(i));
  const past = [...(o.activity || []), ...(o.operations?.activity || [])].filter((e: any) => show === "all" || e.type === "note").sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const check = async () => {
    setAsking(true); const was = o.paymentStatus;
    try { await go.askStripe(o); const now: any = await adminApi.getOrderById(o.id); ph.toast(now?.paymentStatus === was ? "Stripe agrees. Nothing changed" : now?.paymentStatus === "paid" ? "Stripe has the money. It's marked paid" : "Stripe says it was refunded"); }
    catch { ph.toast("Couldn't reach Stripe", { bad: true }); } finally { setAsking(false); }
  };
  const found = acquisitionRows(o), cards = issuedGiftCards(o);
  return (
    <Screen top={<PageTop title={`Order ${numberOf(o)}`} />} foot={<Btn k w icon="pencil" onClick={() => noteSheet(ph, o)}>Add a note</Btn>}>
      <Big title={nameOf(o)} sub={`${moment(o.createdAt)}, ${cad(o.total)} ${paymentWords(o)}`} />
      <Troubles o={o} />
      {o.ipCountryMatchesShipping === false && <p className="quiet">Ordered from {o.ipCountry || "an unknown country"}, going to {o.customer?.address?.country}.</p>}
      <Sec title="Money" />
      <Card><KV rows={[["Books", cad(o.subtotal)], ["Postage", cad(o.shipping)], ...(Number(o.tax) > 0 ? [["Tax", cad(o.tax)] as [string, string]] : []), ...(off ? [[discountLabel(o) ? `Discount, ${discountLabel(o)}` : "Discount", `−${cad(off)}`] as [string, string]] : []), ...(card ? [[`Gift card${(o.giftCardRedemptions || []).map((r: any) => ` ending ${r.last4}`).join(",")}`, `−${cad(card)}`] as [string, string]] : []),
        ...(foreign ? [[`Charged in ${String(o.expectedCurrency).toUpperCase()}`, formatMinor(Number(o.expectedAmountMinor), o.expectedCurrency)] as [string, string]] : []), ...(back ? [["Went back", `−${formatMinor(back, currency)}`] as [string, string]] : [])]} total={[card ? "Paid by card" : "Total", cad(o.total)]} /></Card>
      {(hasStripe(o) || o.stripePaymentIntentId) && <div className="acts">{hasStripe(o) && <Btn s w busy={asking} onClick={() => { void check(); }}>Ask Stripe again</Btn>}{o.stripePaymentIntentId && <a className="b s w" href={stripeAt(o, `payments/${o.stripePaymentIntentId}`)} target="_blank" rel="noreferrer">See it in Stripe</a>}</div>}
      <Postage o={o} />
      {o.returnProgress && <><Sec title="Its return" /><List><Row lo icon="back" t="The return" onClick={() => ph.go(at("order-return", o.id))} /></List></>}
      {cards.length > 0 && <><Sec title="Gift cards they bought" /><List>{cards.map((c) => <Row key={c.id} icon="gift" t={`Ending ${c.last4}`} d={c.recipientEmail ? `For ${c.recipientEmail}` : undefined} end={cad((Number(c.minor) || 0) / 100)} onClick={() => ph.go(`#gift-cards/${encodeURIComponent(c.id)}`)} />)}</List></>}
      {found.length > 0 && <><Sec title="How they found you" /><Card><KV rows={found.map((r) => [r.label, r.value])} /></Card></>}
      <Sec title="Also" />
      <List>
        {!!link && printed && orderInInventoryApp(o, link.startDay) && <Row lo icon="books" t="See it in the inventory app" href={inventoryOrderUrl(o.id)} next />}
        {customerMailto(o) && <Row lo icon="copy" t="Copy their email" next={false} onClick={() => { void copyText(o.customer.email, "Email"); }} />}
        {o.paymentStatus === "paid" && digital && <Row lo icon="down" t="Let them download again" next={false} onClick={() => sure(ph, "Let them download again?", `Each file can be downloaded ${DOWNLOAD_LIMIT} times. This gives ${firstName(o)} ${DOWNLOAD_LIMIT} more of each. Nobody is emailed.`, "Yes", () => go.freshDownloads(o), "They can download again", "Couldn't change that")} />}
        {(terminal(o) || queueOf(o) === "Completed" || o.archivedAt) && <Row lo icon="archive" t={o.archivedAt ? "Bring it back to the list" : "Put it away"} next={false} onClick={() => { const away = !o.archivedAt; go.archive(o, away).then(() => ph.toast(away ? "Put away" : "Back in the list", { label: "Undo", run: () => { void go.archive(o, !away); } }), () => ph.toast("That didn't save. Try again", { bad: true })); }} />}
        <Row lo icon="doc" t="The page as it is on a computer" onClick={() => ph.go(full(`orders/${encodeURIComponent(o.id)}`))} />
      </List>
      <Sec title="Emails about it" />
      {mail.failed ? <Failed what="The emails" retry={() => { void mail.again(); }} /> : !mail.data ? <Waiting /> : mail.data.length ? <List>{mail.data.map((m) => <Row key={m.id} wrap icon="mail" t={m.subject || "An email"} d={[moment(m.at), m.to, m.error].filter(Boolean).join(", ")} end={<Pill tone={m.status === "sent" ? "m" : "a"}>{SENT[m.status] || m.status}</Pill>} />)}</List>
        : <p className="quiet">None written down for this order.</p>}
      <Sec title="What happened" />
      <Chips label="What to show" value={show} onChange={setShow} items={[["all", "Everything"], ["note", "Your notes"]]} />
      {past.length ? <div className="card past">{past.map((e: any, i: number) => <div key={i} className={e.type === "note" ? "mine" : undefined}><p>{e.message}</p><small>{moment(e.createdAt)}</small></div>)}</div> : <p className="quiet">{show === "note" ? "No notes yet." : "Nothing written down yet."}</p>}
    </Screen>
  );
}
