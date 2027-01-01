// The sheets an order opens: hold, its address, a note, a refund, its own tracking, and the list of everything else.
import { useEffect, useState } from "react";
import { adminApi } from "../api";
import { CARRIERS } from "../../lib/tracking";
import { canMarkManualPaid, defaultRestockOnRefund, fulfillmentMethod, isDigitalItem, lockedAddressFields, queueOf, terminal } from "../fulfillment";
import { labelVoidable } from "../labelRefunds";
import { chargedOf, customerMailto, formatMinor, refundableMinor, refundedMinor, telHref } from "../orderLines";
import { printOrders, type SlipShop } from "../orderPrint";
import { plainError } from "../plainError";
import { getCopy } from "../../features/site/storeCopy";
import { Btn, Form, InSheet, List, Pick, Row, Sure, typed, usePh, type PhoneApp } from "./kit";
import { Ic } from "./icons";
import { addressOf, cad, firstName, nameOf, numberOf } from "./orderWork";
import * as go from "./orderDo";
import { at } from "./phoneRoute";
import { Stepper } from "./Stepper";

/** Runs a change, closes the sheet and says what happened; a refusal stays on the sheet as plain words. */
export async function doIt(ph: PhoneApp, run: () => Promise<unknown>, said: string, failed: string) {
  try { await run(); ph.closeSheet(() => ph.toast(said)); }
  catch (e) { ph.closeSheet(() => ph.toast(plainError(e, failed), { bad: true })); }
}
const saving = async (ph: PhoneApp, run: () => Promise<unknown>, said: string, failed: string): Promise<string | void> => {
  try { await run(); } catch (e) { return plainError(e, failed); }
  ph.closeSheet(() => ph.toast(said));
};

export const holdSheet = (ph: PhoneApp, o: any) => ph.openSheet({
  title: "Put it on hold",
  node: <Form button="Put on hold" note="It stays out of Pack until you take it off hold. The reader isn't told." fields={[{ id: "why", label: "Why", placeholder: "Waiting for a new address", required: true, max: 500 }]}
    save={(v) => saving(ph, () => go.putOnHold(o, v.why), "On hold. It stays out of Pack", "Couldn't put it on hold")} />,
});

export function addressSheet(ph: PhoneApp, o: any) {
  const a = addressOf(o), lock = lockedAddressFields(o);
  const field = (id: string, label: string) => ({ id, label, max: 200 });
  const all = [field("street", "Street"), field("unit", "Apartment or unit"), field("city", "City"), field("state", "Province or state"), field("zip", "Postal code"), field("country", "Country")];
  ph.openSheet({
    title: "Change the address",
    node: <Form button="Save the address" note={lock.fields.includes("zip") ? "The province, postal code and country can't change, because the delivery was priced for them." : "The province and country can't change, because postage and tax were charged for them."}
      fields={all.filter((f) => !lock.fields.includes(f.id))} start={Object.fromEntries(all.map((f) => [f.id, String(a[f.id] || "")]))}
      save={(v) => saving(ph, () => go.fixAddress(o, { ...a, ...v }), "Address saved and checked", "Couldn't change the address")} />,
  });
}

export const noteSheet = (ph: PhoneApp, o: any) => ph.openSheet({
  title: "Add a note",
  node: <Form button="Keep the note" note="Only you see it." fields={[{ id: "words", label: "Your note", kind: "long", required: true, max: 2000 }]} save={(v) => saving(ph, () => go.addNote(o, v.words), "Note kept with the order", "Couldn't keep the note")} />,
});

/** Sent without postage from here: who carries it, and its number. */
export const trackingSheet = (ph: PhoneApp, o: any) => ph.openSheet({
  title: "Send it another way",
  node: <Form button="Mark it sent" note={`${firstName(o)} gets the shipping email with this number, if that email is on.`}
    fields={[{ id: "carrier", label: "Who carries it", kind: "pick", options: [...CARRIERS, "Other"].map((c) => [c, c]) }, { id: "other", label: "Another carrier's name", hint: "Only if you picked Other" }, { id: "number", label: "Tracking number", required: true, max: 100 }, { id: "link", label: "Tracking link", kind: "url", hint: "Leave it empty to use the carrier's own page" }]}
    save={(v) => { const carrier = v.carrier === "Other" ? v.other.trim() : v.carrier; return carrier ? saving(ph, () => go.sendWith(o, carrier, v.number, v.link), "Sent. It's on its way", "Couldn't mark it sent") : "Type the carrier's name."; }} />,
});

const REASONS = ["Customer request", "Damaged in transit", "Out of stock", "Wrong item sent", "Duplicate order", "Other"];
function Refund({ o }: { o: any }) {
  const ph = usePh();
  const { currency } = chargedOf(o), left = refundableMinor(o), back = refundedMinor(o);
  const [v, setV] = useState("");
  const [why, setWhy] = useState(REASONS[0]);
  const [other, setOther] = useState("");
  const [shelf, setShelf] = useState(defaultRestockOnRefund(o));
  const [copies, setCopies] = useState<Record<number, number>>({});
  const [step, setStep] = useState<0 | 1>(0);
  const [busy, setBusy] = useState(false);
  const minor = v ? Math.round(Number(v) * 100) : left, part = minor < left, tooMuch = minor > left;
  const by = o.paymentMethod && !["Stripe", "PayPal"].includes(o.paymentMethod) ? "" : o.paypalCaptureId ? "through PayPal" : "through Stripe";
  const reason = why === "Other" && other.trim() ? `Other: ${other.trim()}` : why;
  const send = async () => {
    setBusy(true);
    try {
      const r: any = await go.refund(o, part ? { reason, restock: false, amountMinor: minor, restockLines: Object.entries(copies).filter(([, n]) => n > 0).map(([index, quantity]) => ({ index: Number(index), quantity })) } : { reason, restock: shelf });
      ph.closeSheet(() => ph.toast(r?.provider === "manual" ? `Written down. Send ${formatMinor(minor, currency)} back yourself` : r?.status === "pending" ? `${formatMinor(minor, currency)} is on its way back` : `${formatMinor(minor, currency)} refunded`));
    } catch (e) { ph.closeSheet(() => ph.toast(plainError(e, "The refund didn't go through"), { bad: true })); }
  };
  if (step === 0) return (
    <InSheet foot={<Btn k full disabled={!minor || tooMuch} onClick={() => setStep(1)}>{tooMuch ? "More than they paid" : "Next"}</Btn>}>
      <div className="enter"><div className="v m" aria-live="polite">{v ? `${formatMinor(0, currency).replace(/[\d.,]+/, "")}${v}` : formatMinor(left, currency)}</div>
        <p className="sm">{v ? `They paid ${formatMinor(chargedOf(o).minor, currency)}` : "Everything they paid"}{back ? `, ${formatMinor(back, currency)} already went back` : ""}. Type less for a part.</p></div>
      <div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "x"].map((k) => <button type="button" key={k} aria-label={k === "x" ? "Erase" : undefined} onClick={() => setV((was) => typed(was, k, 7))}>{k === "x" ? <Ic n="erase" /> : k}</button>)}</div>
    </InSheet>
  );
  return (
    <InSheet foot={<><Btn i onClick={() => setStep(0)} disabled={busy}>Back</Btn><Btn danger w busy={busy} disabled={why === "Other" && !other.trim()} onClick={() => { void send(); }}>Refund {formatMinor(minor, currency)}</Btn></>}>
      <p className="sm" style={{ margin: "0 4px 10px" }}>{by ? `${formatMinor(minor, currency)} goes back to ${nameOf(o)} ${by}. This can't be undone.` : `This writes the refund down. You send ${formatMinor(minor, currency)} back yourself.`}{part ? " The order stays paid." : " The order is cancelled."}</p>
      {REASONS.map((r) => <Pick key={r} on={why === r} t={r === "Customer request" ? "They asked for it" : r === "Duplicate order" ? "Ordered twice" : r === "Wrong item sent" ? "Wrong book sent" : r} onClick={() => setWhy(r)} />)}
      {why === "Other" && <label className="fld" style={{ marginTop: 10 }}><span>What happened</span><input value={other} maxLength={300} onChange={(e) => setOther(e.target.value)} /></label>}
      {part && (o.items || []).some((i: any) => !isDigitalItem(i)) && <><p className="b6" style={{ margin: "16px 4px 6px" }}>Put copies back on the shelf?</p><List>{(o.items || []).map((i: any, n: number) => (isDigitalItem(i) ? null : <div className="row" key={n}><span className="m"><span className="t blk wraps">{i.title}</span><span className="d blk">{copies[n] ? `${copies[n]} back in stock` : "None go back"}</span></span><Stepper label={`Copies of ${i.title} to put back`} value={copies[n] || 0} max={Number(i.quantity) || 0} onChange={(v) => setCopies((c) => ({ ...c, [n]: v }))} /></div>))}</List></>}
      {!part && (o.items || []).some((i: any) => !isDigitalItem(i)) && <Pick on={shelf} t="Put the books back on the shelf" d="Their copies count as stock again" onClick={() => setShelf(!shelf)} />}
    </InSheet>
  );
}
export const refundSheet = (ph: PhoneApp, o: any) => ph.openSheet({ title: "Refund", node: <Refund o={o} /> });

/** Prints through the phone's own print screen, like the order page does. */
export async function printSlips(ph: PhoneApp, orders: any[], pickList = false) {
  let shop: SlipShop = {};
  try { const s: any = await adminApi.getPublicSettings(); shop = { name: getCopy(s?.design || {}, "siteName"), location: s?.location }; } catch { /* print without the shop's own lines */ }
  try { printOrders(orders, pickList, shop); } catch (e) { ph.toast(plainError(e, "Couldn't open the print screen"), { bad: true }); }
}

function More({ o }: { o: any }) {
  const ph = usePh();
  const q = queueOf(o), method = fulfillmentMethod(o), held = !!o.operations?.hold, paid = o.paymentStatus === "paid", over = terminal(o);
  const waiting = ["Needs attention", "Ready to pack", "Ready to ship"].includes(q);
  const [emails, setEmails] = useState<Record<string, any> | null>(null);
  useEffect(() => { adminApi.getNotificationSettings().then(setEmails).catch(() => setEmails(null)); }, []);
  const on = (id: string) => !!emails && emails[id]?.enabled !== false;
  const sure = (title: string, text: string, yes: string, run: () => Promise<unknown>, said: string, failed: string, danger = false) => ph.setSheet({ title, node: <Sure text={text} yes={yes} no="Not now" danger={danger} run={() => doIt(ph, run, said, failed)} /> });
  const mail = customerMailto(o), phone = telHref(o.customer?.phone);
  return (
    <InSheet><List>
      {mail && <Row lo icon="mail" t={`Email ${firstName(o)}`} href={mail} next={false} />}
      {phone && <Row lo icon="phone" t={`Call ${firstName(o)}`} href={phone} next={false} />}
      <Row lo icon="doc" t="Everything about this order" onClick={() => ph.go(at("order-all", o.id))} next={false} />
      {waiting && (held
        ? <Row lo icon="clock" t="Take off hold" next={false} onClick={() => { void doIt(ph, () => go.takeOffHold(o), "Back in the line", "Couldn't take it off hold"); }} />
        : <Row lo icon="clock" t="Put on hold" next={false} onClick={() => holdSheet(ph, o)} />)}
      {waiting && !o.labelUrl && method !== "pickup" && !o.isTest && <Row lo icon="pin" t="Change the address" next={false} onClick={() => addressSheet(ph, o)} />}
      {!over && <Row lo icon="print" t="Print the packing slip" next={false} onClick={() => ph.closeSheet(() => { void printSlips(ph, [o]); })} />}
      {q === "Ready to ship" && !o.labelUrl && <Row lo icon="truck" t="Send it without postage from here" next={false} onClick={() => trackingSheet(ph, o)} />}
      {q === "Ready to ship" && labelVoidable(o) && <Row lo icon="undo" t="Take the postage back" next={false} onClick={() => sure("Take the postage back?", "Shippo voids the label and refunds it, usually within 14 working days. Only if the parcel hasn't left.", "Void it", () => go.voidPostage(o), "Label voided. Buy a new one when you're ready", "Couldn't void the label", true)} />}
      {q === "Ready to ship" && o.trackingSource === "inventory-app" && !o.labelUrl && <Row lo icon="undo" t="Remove the inventory app's label" next={false} onClick={() => sure("Remove that label?", "Its tracking comes off this order, so you can buy postage here. Void it in the inventory app too, or you pay twice.", "Remove it", () => go.removeAppLabel(o), "Removed", "Couldn't remove it")} />}
      <Row lo icon="pencil" t="Add a note" next={false} onClick={() => noteSheet(ph, o)} />
      {paid && o.customer?.email && <Row lo icon="send" t="Send the order email again" next={false} onClick={() => sure("Send it again?", on("order_confirmation") ? `The order email goes to ${o.customer.email} once more.` : "That email is switched off, or its setting didn't load, so nothing may be sent.", "Send it", () => go.sendConfirmationAgain(o), "Order email sent again", "Couldn't send it")} />}
      {q === "In transit" && method === "shipping" && o.trackingNumber && o.fulfillmentStatus !== "out_for_delivery" && <Row lo icon="send" t="Send the shipping email again" next={false} onClick={() => sure("Send it again?", on("shipping_confirmation") ? `The tracking goes to ${o.customer?.email || "the reader"} once more.` : "That email is switched off, or its setting didn't load, so nothing may be sent.", "Send it", () => go.sendShippingEmailAgain(o), "Shipping email sent again", "Couldn't send it")} />}
      {canMarkManualPaid(o) && <Row lo icon="cash" t="The money arrived" next={false} onClick={() => sure("The money arrived?", `Only once ${cad(o.total)} from ${nameOf(o)} is really in. The order becomes paid and its books come off the shelf.`, "Mark it paid", () => go.markPaid(o), "Paid. It's in the line to pack", "Couldn't mark it paid")} />}
      {paid && refundableMinor(o) > 0 && <Row lo bad icon="undo" t="Refund" next={false} onClick={() => refundSheet(ph, o)} />}
      {!paid && !over && o.paymentStatus !== "refund_pending" && <Row lo bad icon="x" t="Cancel the order" next={false} onClick={() => sure("Cancel this order?", o.tradeInvoice ? "Its books go back on your shelf, and they no longer owe you for it." : "It hasn't been paid, so no money moves. This can't be undone.", "Cancel it", () => go.cancelUnpaid(o), "Cancelled", "Couldn't cancel it", true)} />}
    </List></InSheet>
  );
}
export const moreSheet = (ph: PhoneApp, o: any) => ph.openSheet({ title: `Order ${numberOf(o)}`, node: <More o={o} /> });
