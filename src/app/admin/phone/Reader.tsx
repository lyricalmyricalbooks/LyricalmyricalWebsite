// One reader: what they bought, a private note, and every way to reach them.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { booksBought, buildCustomers, consentOf, parseTags, SEGMENT_LABELS } from "../customerInsights";
import { emailHash } from "../Customers";
import { getOrdersCached, ordersComplete, peekOrders } from "../ordersCache";
import { copyText } from "../clipboard";
import { Big, Failed, Form, LinkBtn, List, Nums, PageTop, Pic, Row, Say, Screen, Sec, Waiting, usePh } from "./kit";
import { readConsent, readNotes, saveNoteHere, usePeople } from "./peopleData";
import { OrderRow, useCover } from "./OrdersScreen";
import { cad0, dayWords, placeOf, stepOf } from "./orderWork";
import { at, full } from "./phoneRoute";

export function Reader({ arg }: { arg: string }) {
  const ph = usePh(), cover = useCover();
  const key = arg.toLowerCase(), { notes, consent } = usePeople();
  const [orders, setOrders] = useState<any[] | null>(ordersComplete() ? peekOrders() : null);
  const [failed, setFailed] = useState(false), [hash, setHash] = useState("");
  const read = () => { setFailed(false); getOrdersCached({ scope: "all" }).then(setOrders).catch(() => setFailed(true)); };
  useEffect(() => { if (!orders) read(); if (!notes) void readNotes(); if (!consent) void readConsent(); emailHash(key).then(setHash).catch(() => {}); }, [key]);
  const c = useMemo(() => buildCustomers((orders || []).filter((o) => String(o.customer?.email || "").toLowerCase() === key))[0], [orders, key]);
  if (!orders) return <Screen top={<PageTop />}>{failed ? <Failed what="This reader" retry={read} /> : <Waiting label="Loading this reader" />}</Screen>;
  const kept = hash ? notes?.get(hash) : undefined, first = (c?.name || key).split(/[\s@]/)[0];
  const news = consent ? { subscribed: "On your newsletter", "opted-out": "Asked for no newsletters", none: "Not on your newsletter" }[consentOf(key, consent.subscribed, consent.optedOutHashes, hash)] : "";
  const now = (c?.orders || []).filter((o) => stepOf(o) !== "wait"), old = (c?.orders || []).filter((o) => stepOf(o) === "wait");
  const note = () => ph.openSheet({ title: `About ${first}`, node: <Form button="Keep it" note="Only you see this." fields={[{ id: "note", label: "Your note", kind: "long", max: 5000 }, { id: "tags", label: "Tags", hint: "With a comma between them, like collector, press" }]} start={{ note: kept?.note || "", tags: (kept?.tags || []).join(", ") }}
    save={async (v) => { if (!hash || !notes) return "Your notes haven't loaded, so this could overwrite one. Close this and try again."; const data = { email: key, note: v.note.slice(0, 5000), tags: parseTags(v.tags) }; await adminApi.saveCustomerNote(hash, data); saveNoteHere(hash, { note: data.note, tags: data.tags }); ph.closeSheet(() => ph.toast("Kept")); }} /> });
  return (
    <Screen top={<PageTop />} foot={<LinkBtn k w icon="mail" href={`mailto:${encodeURIComponent(key).replace(/%40/g, "@")}`}>Write to {first}</LinkBtn>}>
      <Big title={c?.name || key} sub={c?.name ? key : undefined} />
      {c ? <Nums items={[[c.orderCount, c.orderCount === 1 ? "order" : "orders"], [cad0(c.totalSpent), "in all"], [cad0(c.avgOrder), "each time"]]} /> : <Say>They haven't bought a book yet.</Say>}
      <List>
        {c && <Row t={SEGMENT_LABELS[c.segment]} d={[placeOf({ customer: { address: { city: c.city, country: c.country } } }), c.firstOrderAt ? `first order ${dayWords(new Date(c.firstOrderAt).toISOString())}` : ""].filter(Boolean).join(", ")} />}
        {news && <Row icon="mail" t={news} />}
        <Row icon="pencil" wrap t={kept?.note || "Write a note about them"} d={kept?.tags?.join(", ")} onClick={note} />
      </List>
      {now.length > 0 && <><Sec title="Waiting now" /><List>{now.map((o) => <OrderRow key={o.id} o={o} mine />)}</List></>}
      {c && booksBought(c.orders).length > 0 && <><Sec title="Books they have" /><div className="rail">{booksBought(c.orders).map((b) => <div key={b.key} className="had"><Pic src={b.photo || cover({ id: b.key })} name={b.title} /><span className="sm blk">{b.title}{b.copies > 1 ? `, ${b.copies}` : ""}</span></div>)}</div></>}
      {old.length > 0 && <><Sec title="Before" /><List>{old.map((o) => <OrderRow key={o.id} o={o} mine />)}</List></>}
      <div className="gap" />
      <List>
        <Row lo icon="copy" t="Copy their email" next={false} onClick={() => { void copyText(key, "Email address"); }} />
        <Row lo icon="gift" t="Send a gift card" onClick={() => ph.go(at("gift-new", key))} />
        <Row lo icon="doc" t="Their data, to download or erase" onClick={() => ph.go(full("settings/general"))} />
      </List>
    </Screen>
  );
}
