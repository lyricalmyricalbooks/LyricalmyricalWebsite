// At the counter: every parcel with its postage bought. Hand them over, tap once, and each reader gets their tracking.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { plainError } from "../plainError";
import { Big, Btn, Clear, PageTop, Pick, Screen, Sure, Waiting, usePh } from "./kit";
import { Ic } from "./icons";
import { useOrders } from "./phoneData";
import { many, nameOf, names, numberOf, placeOf, toHand } from "./orderWork";
import { handOver } from "./orderDo";
import { orderAt } from "./phoneRoute";

export function Counter() {
  const ph = usePh();
  const { orders, ready } = useOrders();
  const list = useMemo(() => toHand(orders), [orders]);
  const [left, setLeft] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(0);
  const [emails, setEmails] = useState<boolean | null>(null);
  useEffect(() => { adminApi.getNotificationSettings().then((s) => setEmails(s?.shipping_confirmation?.enabled !== false)).catch(() => setEmails(null)); }, []);
  const going = list.filter((o) => !left.has(o.id));
  const done = async () => {
    const all = going, failed: string[] = []; let why = "";
    setBusy(all.length);
    for (const o of all) { try { await handOver(o); } catch (e) { failed.push(nameOf(o)); why ||= plainError(e, "It wasn't saved"); } setBusy((n) => n - 1); }
    setBusy(0);
    if (failed.length) { ph.toast(`${failed.join(", ")} didn't go through. ${why}`, { bad: true }); return; }
    ph.toast(`${many(all.length, "parcel")} on the way`);
    if (!left.size) ph.back();
  };
  // It can't be taken back once the emails are out, so it says who hears about it first.
  const ask = () => ph.openSheet({ title: going.length === 1 ? "Handed it over?" : `Handed over all ${going.length}?`, node: <Sure yes="Yes, they're gone" no="Not yet"
    text={`${names(going.map(nameOf))}: ${emails === false ? "marked as sent. Nobody is emailed, because the shipping email is off." : "marked as sent, and emailed their tracking."}`} run={() => { ph.closeSheet(() => { void done(); }); }} /> });
  return (
    <Screen top={<PageTop close title="At the counter" />} foot={going.length > 0 && <Btn k w busy={busy > 0} onClick={ask}>{busy ? `Saving, ${busy} to go` : going.length === 1 ? "Handed over" : `All ${going.length} handed over`}</Btn>}>
      {!ready ? <Waiting label="Loading your parcels" /> : !list.length ? <div style={{ marginTop: 12 }}><Clear title="Nothing to hand over" sub="Parcels come here once their postage is bought." /></div> : <>
        <Big title={many(list.length, "parcel")} sub={emails === false ? "The shipping email is off, so nobody is told" : emails === null ? "Each one is marked as sent" : "Each reader gets their tracking by email"} />
        {list.map((o) => <div key={o.id} className="hand">
          <Pick on={!left.has(o.id)} t={nameOf(o)} d={`${placeOf(o)}, order ${numberOf(o)}`} disabled={busy > 0} onClick={() => setLeft((s) => { const n = new Set(s); if (n.has(o.id)) n.delete(o.id); else n.add(o.id); return n; })} />
          <div className="acts">{o.labelUrl && <a className="b s w" href={o.labelUrl} target="_blank" rel="noreferrer"><Ic n="print" />Label</a>}<Btn s w onClick={() => ph.go(orderAt(o.id))}>Order</Btn></div>
          {o.trackingNumber && <p className="sm wrapany" style={{ margin: "8px 6px 0" }}>{o.trackingCarrier || "Carrier"}, {o.trackingNumber}</p>}
        </div>)}
        <p className="sm" style={{ textAlign: "center", marginTop: 16 }}>Untick one you're not handing over yet.</p>
      </>}
    </Screen>
  );
}
