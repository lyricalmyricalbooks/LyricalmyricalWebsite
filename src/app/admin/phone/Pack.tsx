// Pack: one parcel fills the screen. Check where it goes, tick the books in, slide to pay the postage, and the next one
// comes up by itself. Each step is saved as it is done, so leaving half way loses nothing.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { adminApi } from "../api";
import { matchesCustomerService, packingTicksKey, suggestedParcelWeightGrams } from "../fulfillment";
import { plainError } from "../plainError";
import { copyText } from "../clipboard";
import { Btn, Chips, InSheet, PageTop, Pic, Pick, Round, Row, Say, Screen, SlideToPay, Waiting, cx, usePh } from "./kit";
import { Ic } from "./icons";
import { keepOrder, loadOrders, useOrders } from "./phoneData";
import { useCover } from "./OrdersScreen";
import { addressLines, cad, extrasOf, firstName, linesToPack, many, nameOf, numberOf, placeOf, problemsWith, stepOf, toHand, toPack } from "./orderWork";
import { addressSheet, moreSheet, trackingSheet } from "./orderSheets";
import * as go from "./orderDo";
import { at } from "./phoneRoute";

type Parcel = { length: string; width: string; height: string; weight: string; distance_unit: string; mass_unit: string };
type Preset = { name: string; parcel: Partial<Parcel> };
type Rate = { id: string; name: string; amount: number | string; currency?: string; estimatedDays?: number; durationTerms?: string; carrier?: string };
const BOX: Parcel = { length: "10", width: "8", height: "2", weight: "680", distance_unit: "in", mass_unit: "g" };

export function Pack({ arg }: { arg: string }) {
  const ph = usePh();
  const { orders, ready } = useOrders();
  // The line is set when Pack opens, so a new order never jumps in front of the parcel in your hands.
  const [line, setLine] = useState<string[] | null>(arg ? [arg] : null);
  const [n, setN] = useState(0);
  const [done, setDone] = useState(0);
  const [move, setMove] = useState(0);
  useEffect(() => { if (!line && ready) setLine(toPack(orders).map((o) => o.id)); }, [ready, line]);
  const id = line?.[n], o = orders.find((x) => x.id === id) || null;
  useEffect(() => { if (id && ready && !o) adminApi.getOrderById(id).then((x) => { if (x) keepOrder(x); else next(false); }).catch(() => {}); }, [id, ready, !!o]);
  const one = !!arg;
  const next = (finished: boolean) => { if (finished) setDone((d) => d + 1); if (one) { ph.back(); return; } setMove((m) => m + 1); setN((v) => v + 1); };

  if (!line || (id && !o)) return <Screen top={<PageTop close title="Pack" />}><Waiting label="Loading what to pack" /></Screen>;
  if (!o) return <AllPacked done={done} left={toPack(orders).length} hand={toHand(orders)} />;
  return <Parcel key={`${o.id}:${move}`} o={o} one={one} at={n} count={line.length} onNext={next} />;
}

function AllPacked({ done, left, hand }: { done: number; left: number; hand: any[] }) {
  const ph = usePh();
  return (
    <Screen cls="mint" raw={<div className="mid2" role="status"><div className="medal"><Ic n="check" /></div><h1>{done ? `${many(done, "parcel")} packed` : left ? "That's all of them" : "Nothing to pack"}</h1>
      <p style={{ fontSize: 18, marginTop: 12 }}>{left ? `${many(left, "parcel")} still to pack.` : hand.length ? `${hand.length} ${hand.length === 1 ? "is" : "are"} ready to hand over.` : "Every order is on its way."}</p></div>}
      foot={hand.length ? <div className="grow"><Btn soft full icon="truck" onClick={() => ph.go(at("counter"), true)}>See what to hand over</Btn><div className="gap" /><Btn over full onClick={ph.back}>Done</Btn></div> : <Btn over w onClick={ph.back}>Done</Btn>} />
  );
}

function Parcel({ o, one, at: place, count, onNext }: { o: any; one: boolean; at: number; count: number; onNext: (finished: boolean) => void }) {
  const ph = usePh(), cover = useCover();
  const step = stepOf(o);
  const top = (
    <header className="hd">
      <Round n="x" label="Close" onClick={ph.back} />
      {count > 1 ? <span className="segs" role="img" aria-label={`Parcel ${place + 1} of ${count}`}>{Array.from({ length: count }, (_, i) => <i key={i} className={cx(i < place && "y", i === place && "h")} />)}</span> : <span className="mid">Order {numberOf(o)}</span>}
      <Round n="dots" label="More for this order" onClick={() => moreSheet(ph, o)} />
    </header>
  );
  const books = linesToPack(o), pics = books.slice(0, 2);
  const picture = <div className={cx("parcel", pics.length > 1 && "two", step === "postage" ? "thin" : (pics.length > 1 || o.orderNote || step === "address") && "low")}>{pics.map(({ item, index }) => <Pic key={index} src={cover(item)} name={item.title} eager />)}</div>;
  const who = <div className="who"><div className="grow"><h1>{nameOf(o)}</h1><p className="sub">{placeOf(o)}</p></div>{!one && <Btn s onClick={() => onNext(false)}>Skip</Btn>}</div>;
  const part = { o, top, picture, who, onNext, one };
  if (step === "address") return <Address {...part} />;
  if (step === "pack") return <Tick {...part} />;
  if (step === "postage") return <Postage {...part} />;
  // Done with, held, or something only its own page can sort out.
  return <Screen top={top} raw={<>{picture}<div className="bd">{who}<Say tone={step === "hand" ? "ok" : "hot"} icon={step === "hand" ? "check" : "alert"}>{step === "hand" ? "Packed, with its postage. It's ready to hand over." : o.operations?.hold ? `On hold: ${o.operations.hold}` : "This one can't be packed right now. Its page says why."}</Say></div></>} foot={<><Btn w onClick={() => ph.go(`#orders/${encodeURIComponent(o.id)}`)}>Open the order</Btn><Btn k w onClick={() => onNext(step === "hand")}>{one ? "Done" : "Next parcel"}</Btn></>} />;
}
type Part = { o: any; top: ReactNode; picture: ReactNode; who: ReactNode; onNext: (finished: boolean) => void; one: boolean };

/** First: is this a place the post can find? */
function Address({ o, top, picture, who }: Part) {
  const ph = usePh();
  const [busy, setBusy] = useState(false);
  const wrong = problemsWith(o), lines = addressLines(o);
  const ok = async () => { setBusy(true); try { await go.confirmAddress(o); } catch (e) { ph.toast(plainError(e, "Couldn't save that"), { bad: true }); } finally { setBusy(false); } };
  return (
    <Screen top={top} raw={<>{picture}<div className="bd">{who}
      <div className="card"><p className="sm" style={{ marginBottom: 6 }}>Send to</p><p className="addr">{lines.map((l) => <span key={l}>{l}</span>)}</p>
        <div className="acts" style={{ marginTop: 14 }}><Btn i s w icon="copy" onClick={() => { void copyText([nameOf(o), ...lines].join("\n"), "Address"); }}>Copy</Btn>
          <a className="b i s w" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lines.join(", "))}`} target="_blank" rel="noreferrer"><Ic n="pin" />Map</a></div></div>
      {wrong.length > 0 && <div style={{ marginTop: 10 }}><Say tone="hot" icon="alert">{wrong.join(" ")}</Say></div>}
      {o.orderNote && <p className="notec">{o.orderNote}</p>}</div></>}
      foot={wrong.length ? <Btn k w onClick={() => addressSheet(ph, o)}>Fix the address</Btn> : <><Btn onClick={() => addressSheet(ph, o)}>Change</Btn><Btn k w busy={busy} onClick={() => { void ok(); }}>The address is right</Btn></>} />
  );
}

/** Then: each book, and whatever was asked for it (signed, wrapped), goes in the box. */
function Tick({ o, top, picture, who }: Part) {
  const ph = usePh();
  const lines = linesToPack(o), extras = extrasOf(o), key = packingTicksKey(o);
  const [busy, setBusy] = useState(false);
  // The same ticks as the order page keeps for this browser tab, so going back and forth loses none.
  const [ticks, setTicks] = useState<Set<number>>(() => { try { const s = JSON.parse(sessionStorage.getItem(key) || "[]"); return new Set(Array.isArray(s) ? s.filter((x) => Number.isInteger(x)) : []); } catch { return new Set(); } });
  const [did, setDid] = useState<Set<string>>(new Set());
  useEffect(() => { try { if (ticks.size) sessionStorage.setItem(key, JSON.stringify([...ticks])); else sessionStorage.removeItem(key); } catch { /* not kept */ } }, [ticks, key]);
  const flip = <T,>(s: Set<T>, v: T) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; };
  // One book needs no tick; with more, each has to be in the box, as on the order page.
  const inBox = lines.length < 2 || lines.every(({ index }) => ticks.has(index)), asked = extras.every((x) => did.has(x.key));
  const packed = async () => {
    setBusy(true);
    try { await go.markPacked(o); try { sessionStorage.removeItem(key); } catch { /* fine */ } }
    catch (e) { ph.toast(plainError(e, "Couldn't save it as packed"), { bad: true }); }
    finally { setBusy(false); }
  };
  return (
    <Screen top={top} raw={<>{picture}<div className="bd">{who}
      {o.orderNote && <p className="notec">{o.orderNote}</p>}
      {extras.map((x) => <Pick key={x.key} warm on={did.has(x.key)} t={x.words} d={x.title} onClick={() => setDid((s) => flip(s, x.key))} />)}
      {lines.map(({ item, index }) => <Pick key={index} on={ticks.has(index)} t={`${item.title || "A book"}${item.variantName ? `, ${item.variantName}` : ""}`} d={[many(Number(item.quantity) || 1, "copy", "copies"), item.sku].filter(Boolean).join(", ")} onClick={() => setTicks((s) => flip(s, index))} />)}</div></>}
      foot={<Btn k w busy={busy} disabled={!inBox || !asked} onClick={() => { void packed(); }}>{!asked ? "Tick what they asked for" : !inBox ? `${lines.filter(({ index }) => ticks.has(index)).length} of ${lines.length} books in` : "It's packed"}</Btn>} />
  );
}

/** Last: what it costs to send. Sliding pays from the shop's Shippo account. */
function Postage({ o, top, picture, who, onNext, one }: Part) {
  const ph = usePh();
  const pending = o.operations?.labelPurchasePending === true, appLabel = o.trackingSource === "inventory-app" && o.trackingNumber, test = !!o.labelUrl && o.operations?.labelTest === true;
  const [box, setBox] = useState<Parcel>(() => ({ ...BOX, weight: String(suggestedParcelWeightGrams(o)) }));
  const [presets, setPresets] = useState<Preset[]>([]);
  const [rates, setRates] = useState<Rate[] | null>(null);
  const [shipment, setShipment] = useState("");
  const [pick, setPick] = useState("");
  const [trouble, setTrouble] = useState("");
  const [paying, setPaying] = useState(false);
  const ask = useRef(0);
  useEffect(() => { adminApi.getParcelPresets().then((p) => setPresets((p || []) as Preset[])).catch(() => {}); }, []);
  const find = async (parcel: Parcel) => {
    const mine = ++ask.current;
    setRates(null); setTrouble(""); setPick(""); setShipment("");
    try {
      const r: any = await adminApi.getCanadaPostLabelRates(o.id, parcel);
      if (mine !== ask.current) return;
      const list: Rate[] = r.rates || [];
      setRates(list); setShipment(r.shipmentId || "");
      // The service the reader paid for is picked; never swapped for another without you choosing it.
      const chosen = list.find((x) => matchesCustomerService(x.name, o.shippingMethod));
      setPick(chosen?.id || (o.shippingMethod ? "" : list[0]?.id || ""));
    } catch (e) { if (mine === ask.current) { setRates([]); setTrouble(plainError(e, "Couldn't get the prices")); } }
  };
  const blocked = pending || !!appLabel || test;
  useEffect(() => { if (!blocked && ph.online) void find(box); }, [o.id, blocked, ph.online]);
  const change = (p: Partial<Parcel>) => { const nextBox = { ...box, ...p }; setBox(nextBox); void find(nextBox); };
  const chosen = rates?.find((r) => r.id === pick), missing = !!rates?.length && !!o.shippingMethod && !rates.some((r) => matchesCustomerService(r.name, o.shippingMethod));
  const price = (r: Rate) => new Intl.NumberFormat("en-CA", { style: "currency", currency: r.currency || "CAD" }).format(Number(r.amount) || 0);
  const pay = async () => {
    if (!chosen || !shipment || paying) return;
    setPaying(true);
    try {
      await go.buyPostage(o, shipment, chosen.id);
      ph.toast(one ? "Postage paid. It's ready to hand over" : `${firstName(o)}'s is ready to hand over`);
      onNext(true);
    } catch (e) { setPaying(false); ph.toast(plainError(e, "The postage wasn't bought"), { bad: true }); void loadOrders(); }
  };
  const size = `${(Number(box.weight) / 1000).toFixed(2)} kg, ${[box.length, box.width, box.height].map((x) => Number(x)).join(" × ")} in`;
  return (
    <Screen top={top} raw={<>{picture}<div className="bd">{who}
      {test ? <Say tone="hot" icon="alert">This label came from Shippo's test key, so it won't carry a parcel. Take it back in More, then buy a real one.</Say>
        : appLabel ? <Say tone="hot" icon="alert">It already has postage from the inventory app: {o.trackingCarrier || "carrier"}, {o.trackingNumber}. Mark it sent there, or remove that label in More.</Say>
        : pending ? <><Say tone="hot" icon="alert">The last try to buy postage needs checking, so you don't pay twice. Look for this order in Shippo first.</Say><a className="b full" href="https://app.goshippo.com/orders" target="_blank" rel="noreferrer">Open Shippo</a></>
        : <>
          <button type="button" className="row lo boxrow" onClick={() => ph.openSheet({ title: "Size and weight", node: <BoxSheet box={box} presets={presets} suggested={String(suggestedParcelWeightGrams(o))} onChange={change} /> })}><span className="sm grow boxw"><Ic n="scale" />{size}</span><span className="b6">Change</span></button>
          {o.shippingMethod && <p className="sm" style={{ margin: "0 4px 8px" }}>{firstName(o)} paid {cad(o.shipping)} for {o.shippingMethod}.</p>}
          {!ph.online ? <Say tone="hot" icon="cloudoff">It's saved as packed. Buy the postage when you're back online.</Say>
            : !rates ? <div className="wait small" role="status" aria-label="Getting the prices"><i /><i /></div>
            : trouble || !rates.length ? <><Say tone="hot" icon="alert">{trouble || "No prices came back for this box and address. Check both, then try again."}</Say><Btn full onClick={() => { void find(box); }}>Try again</Btn></>
            : <>{missing && <Say tone="hot" icon="alert">What they chose isn't offered for this box. Pick the closest one.</Say>}
              {rates.map((r, i) => <Pick key={r.id} on={r.id === pick} t={r.name} d={[r.estimatedDays ? many(r.estimatedDays, "day") : "", matchesCustomerService(r.name, o.shippingMethod) ? "what they chose" : i === 0 ? "cheapest" : ""].filter(Boolean).join(", ")} end={price(r)} disabled={paying} onClick={() => setPick(r.id)} />)}</>}
          <div className="gap" /><Row lo icon="truck" t="Send it another way" onClick={() => trackingSheet(ph, o)} />
        </>}</div></>}
      foot={blocked ? (pending ? <Btn k w onClick={() => ph.openSheet({ title: "No label in Shippo?", node: <InSheet foot={<><Btn i w onClick={() => ph.closeSheet()}>Not yet</Btn><Btn k w onClick={() => { void go.allowNewLabel(o).then(() => ph.closeSheet(() => ph.toast("You can buy postage now")), (e) => ph.closeSheet(() => ph.toast(plainError(e, "Couldn't do that"), { bad: true }))); }}>I checked</Btn></>}><p>Only if Shippo shows no label for this order, or you voided it there. Otherwise you pay twice.</p></InSheet> })}>I've checked Shippo</Btn> : <Btn k w onClick={() => moreSheet(ph, o)}>More</Btn>)
        : !ph.online || !rates || !chosen ? <Btn k w disabled={!one && !ph.online ? false : true} onClick={() => onNext(false)}>{!ph.online ? (one ? "Waiting for a signal" : "Next parcel") : !rates ? "Getting the prices" : "Pick one"}</Btn>
        : <SlideToPay label={`pay ${price(chosen)}`} busy={paying} onDone={() => { void pay(); }} />} />
  );
}

function BoxSheet({ box, presets, suggested, onChange }: { box: Parcel; presets: Preset[]; suggested: string; onChange: (p: Partial<Parcel>) => void }) {
  const ph = usePh();
  const [b, setB] = useState(box);
  const same = (p: Partial<Parcel>) => (["length", "width", "height"] as const).every((k) => Number(p[k]) === Number(b[k]));
  const ok = (["length", "width", "height", "weight"] as const).every((k) => Number(b[k]) > 0);
  const field = (k: "length" | "width" | "height", label: string) => <label className="fld grow"><span>{label}</span><input inputMode="decimal" value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value.replace(/[^\d.]/g, "") })} /></label>;
  return (
    <InSheet foot={<Btn k full disabled={!ok} onClick={() => ph.closeSheet(() => onChange(b))}>Use this</Btn>}>
      {presets.length > 0 && <Chips label="Your boxes" value={presets.find((p) => same(p.parcel))?.name || ""} items={presets.map((p) => [p.name, p.name])} onChange={(name) => { const p = presets.find((x) => x.name === name); if (p) setB({ ...b, ...p.parcel, weight: b.weight, mass_unit: "g", distance_unit: "in" } as Parcel); }} />}
      <div className="fld two">{field("length", "Long, in")}{field("width", "Wide, in")}{field("height", "High, in")}</div>
      <label className="fld"><span>Weight, grams</span><input inputMode="numeric" value={b.weight} onChange={(e) => setB({ ...b, weight: e.target.value.replace(/\D/g, "") })} /><small>{Number(suggested).toLocaleString("en-CA")} g worked out from the books and the box</small></label>
    </InSheet>
  );
}
