// Pickup and local delivery: one switch for the whole thing, each place and zone on its own screen, and who would get what.
import { useState } from "react";
import { adminApi } from "../../api";
import type { LocalFulfillmentConfig } from "../../../features/site/types";
import { quoteLocalFulfillment, validateLocalFulfillment } from "../../../features/site/localFulfillment";
import { areaPrefixes, newDeliveryZone, newTorontoPickup, pickupArea, postalList, quickPickupOn, readLocal, withQuickPickup, type PickupArea } from "../../localFulfillmentDraft";
import { useSettingsDirty } from "../../settingsDirty";
import { plainError } from "../../plainError";
import { Big, Btn, Failed, Fields, InSheet, List, PageTop, Pill, Round, Row, Say, Screen, Sec, Sure, Toggle, Waiting, usePh, type Values } from "../kit";
import { useLoad } from "../useLoad";
import { at } from "../phoneRoute";

type Kind = "pickupLocations" | "deliveryZones";
const digits = (v: string) => v.replace(",", ".").replace(/[^\d.]/g, "");
const money = (n: number) => (n > 0 ? `CA$${n.toFixed(2).replace(/\.00$/, "")}` : "Free");
const amount = (v: string) => (v === "" ? NaN : Number(v));
const shown = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? String(n) : "");

function useLocal() {
  const ph = usePh(), load = useLoad<LocalFulfillmentConfig>("local", async () => readLocal((await adminApi.getSettings()).localFulfillment ?? {})), [busy, setBusy] = useState(false);
  /** Saves it all, or says what is wrong with it. */
  const keep = async (next: LocalFulfillmentConfig, said: string): Promise<string> => {
    const wrong = validateLocalFulfillment(next); if (wrong.length) return wrong[0];
    setBusy(true);
    try { await adminApi.updateLocalFulfillment(next); load.put(next); ph.admin.loadSettings(); ph.toast(said); return ""; }
    catch (e) { return plainError(e, "That didn't save"); } finally { setBusy(false); }
  };
  return { ...load, busy, keep };
}
const Hold = ({ title, failed, again }: { title: string; failed: boolean; again: () => unknown }) => <Screen top={<PageTop title={title} />}>{failed ? <Failed what="Pickup and delivery" retry={() => { void again(); }} /> : <Waiting />}</Screen>;

export function Pickup() {
  const ph = usePh(), { data: c, failed, again, busy, keep } = useLocal(), [v, setV] = useState<Values>({ code: "", bag: "40" });
  if (!c) return <Hold title="Pickup and delivery" failed={failed} again={again} />;
  const now = async (next: LocalFulfillmentConfig, said: string) => { const wrong = await keep(next, said); if (wrong) ph.toast(wrong, { bad: true }); };
  const quotes = quoteLocalFulfillment(c, { country: "CA", zip: v.code }, v.bag === "" ? NaN : Number(v.bag), [{ quantity: 1 }]);
  const broken = validateLocalFulfillment(c);
  return (
    <Screen top={<PageTop title="Pickup and delivery" />}>
      {!!broken.length && <Say tone="hot" icon="alert">{broken[0]}</Say>}
      <List>
        <Toggle t="Free pickup in Toronto" d="For postal codes that start with M" on={quickPickupOn(c)} busy={busy} onChange={(on) => { void now(withQuickPickup(c, on), on ? "Readers in Toronto can pick up" : "Pickup is off"); }} />
        <Toggle t="Show both at checkout" d="Off hides every place and zone below" on={c.enabled} busy={busy} onChange={(enabled) => { void now({ ...c, enabled }, enabled ? "Shown at checkout" : "Hidden at checkout"); }} />
      </List>
      <Sec title="Pick up at" action="Add" onAction={() => ph.go(at("pickup-place", "new"))} />
      {c.pickupLocations.length ? <List>{c.pickupLocations.map((p) => <Row key={p.id} wrap icon="pin" t={p.name || "A place"} d={[money(p.price), (p.hours || "").split("\n")[0]].filter(Boolean).join(", ")} end={p.enabled ? undefined : <Pill>Off</Pill>} onClick={() => ph.go(at("pickup-place", p.id))} />)}</List> : <p className="quiet">No place yet.</p>}
      <Sec title="You deliver to" action="Add" onAction={() => ph.go(at("pickup-zone", "new"))} />
      {c.deliveryZones.length ? <List>{c.deliveryZones.map((z) => <Row key={z.id} wrap icon="truck" t={z.name || "A zone"} d={`${money(z.price)}${z.minimumSubtotal > 0 ? `, orders from ${money(z.minimumSubtotal)}` : ""}. ${[...z.postalPrefixes, ...z.postalCodes].slice(0, 6).join(", ")}`} end={z.enabled ? undefined : <Pill>Off</Pill>} onClick={() => ph.go(at("pickup-zone", z.id))} />)}</List> : <p className="quiet">Nowhere yet.</p>}
      <Sec title="Who gets what" />
      <div className="pair"><Fields v={v} set={(k, x) => setV((o) => ({ ...o, [k]: k === "bag" ? digits(x) : x }))} fields={[{ id: "code", label: "Postal code", placeholder: "M6G 3H1" }, { id: "bag", label: "Books, CA$", kind: "money" }]} /></div>
      {quotes.length ? <List>{quotes.map((q) => <Row key={q.id} icon={q.method === "pickup" ? "pin" : "truck"} t={q.name} d={q.estimate} end={<b className="num">{money(q.price)}</b>} />)}</List> : <p className="quiet">{v.code.trim() ? "Nothing local there. They see your parcel prices." : "Type a postal code to see."}</p>}
    </Screen>
  );
}

/** Keeps one place or zone: added at the end when it is new. */
const put = (c: LocalFulfillmentConfig, kind: Kind, item: any): LocalFulfillmentConfig => ({ ...c, [kind]: (c[kind] as any[]).some((x) => x.id === item.id) ? (c[kind] as any[]).map((x) => (x.id === item.id ? item : x)) : [...c[kind], item] });
function useOne(kind: Kind, c: LocalFulfillmentConfig, was: any, fresh: () => any, keep: (n: LocalFulfillmentConfig, said: string) => Promise<string>, busy: boolean) {
  const ph = usePh(), [start] = useState<any>(() => was || fresh()), [item, setItem] = useState<any>(start), [done, setDone] = useState(false), [problem, setProblem] = useState("");
  const dirty = JSON.stringify(item) !== JSON.stringify(start);
  useSettingsDirty(`phone-${kind}`, dirty && !done && !busy);
  const leave = () => { setDone(true); window.setTimeout(ph.back, 0); };
  const change = (patch: any) => { setProblem(""); setItem((o: any) => ({ ...o, ...patch })); };
  const save = async () => { const wrong = await keep(put(c, kind, item), "Saved"); if (wrong) setProblem(wrong); else leave(); };
  const move = (by: number) => ph.closeSheet(async () => {
    const list = [...(c[kind] as any[])], i = list.findIndex((x) => x.id === item.id), j = i + by; if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]]; const wrong = await keep({ ...c, [kind]: list }, "Moved"); if (wrong) ph.toast(wrong, { bad: true });
  });
  const more = () => ph.openSheet({ title: was.name || "This one", node: <InSheet><List>
    {(c[kind] as any[]).length > 1 && <><Row lo icon="up" t="Show it earlier" next={false} onClick={() => move(-1)} /><Row lo icon="down" t="Show it later" next={false} onClick={() => move(1)} /></>}
    <Row lo bad icon="bin" t="Delete it" onClick={() => ph.setSheet({ title: `Delete ${was.name || "it"}?`, node: <Sure danger yes="Delete it" text="Readers can't choose it any more. Orders that used it stay as they are." run={async () => { const wrong = await keep({ ...c, [kind]: (c[kind] as any[]).filter((x) => x.id !== item.id) }, "Deleted"); if (wrong) ph.toast(wrong, { bad: true }); else ph.closeSheet(leave); }} /> })} />
  </List></InSheet> });
  const foot = <div className="grow">{problem && <p className="bad b6" role="alert">{problem}</p>}<Btn k full busy={busy} disabled={!ph.online || (!!was && !dirty)} onClick={() => { void save(); }}>{was ? "Save" : "Add it"}</Btn></div>;
  return { item, change, foot, right: was && <Round n="dots" label="More for this one" onClick={more} /> };
}
const Gone = () => <Screen top={<PageTop title="Pickup and delivery" />}><Big title="Not here" sub="It was deleted." /></Screen>;

export function PickupPlace({ arg }: { arg: string }) {
  const l = useLocal(); if (!l.data) return <Hold title="A pickup place" failed={l.failed} again={l.again} />;
  const was = l.data.pickupLocations.find((p) => p.id === arg); if (arg !== "new" && !was) return <Gone />;
  return <Place key={arg} c={l.data} was={was} keep={l.keep} busy={l.busy} />;
}
type OneProps = { c: LocalFulfillmentConfig; was: any; keep: (n: LocalFulfillmentConfig, said: string) => Promise<string>; busy: boolean };
function Place({ c, was, keep, busy }: OneProps) {
  const { item: p, change, foot, right } = useOne("pickupLocations", c, was, () => ({ ...newTorontoPickup(), enabled: true }), keep, busy), [area, setArea] = useState<PickupArea>(() => pickupArea(p.postalPrefixes)), [codes, setCodes] = useState(() => (p.postalPrefixes || []).join(", "));
  const v: Values = { name: p.name, on: p.enabled ? "1" : "", price: shown(p.price), area, codes, estimate: p.estimate || "", hours: p.hours || "", instructions: p.instructions || "", ...p.address };
  const set = (k: string, x: string) => {
    if (k === "on") change({ enabled: x === "1" }); else if (k === "price") change({ price: amount(digits(x)) });
    else if (k === "area") { const next = areaPrefixes(x as PickupArea, p.postalPrefixes); setArea(x as PickupArea); setCodes(next.join(", ")); change({ postalPrefixes: next }); }
    else if (k === "codes") { setCodes(x); change({ postalPrefixes: postalList(x) }); }
    else if (["street", "city", "state", "zip", "country"].includes(k)) change({ address: { ...p.address, [k]: x } }); else change({ [k]: x });
  };
  return (
    <Screen top={<PageTop title={was ? p.name || "A place" : "A pickup place"} close={!was} right={right} />} foot={foot}>
      <List><Fields v={v} set={set} fields={[{ id: "on", label: "Show it at checkout", kind: "switch" }]} /></List>
      <Fields v={v} set={set} fields={[{ id: "name", label: "Name" }, { id: "price", label: "Price, CA$", kind: "money", hint: "0 is free." }, { id: "area", label: "Who can choose it", kind: "pick", options: [["toronto", "Toronto, codes that start with M"], ["custom", "Some postal codes"], ["everyone", "Anyone, anywhere"]] }, area === "custom" && { id: "codes", label: "Codes that start with", placeholder: "M6G, M5", hint: "M is all of Toronto. M6G is one area." }, { id: "estimate", label: "When it's ready", placeholder: "In 1 or 2 working days" }]} />
      <Sec title="Where" />
      <Fields v={v} set={set} fields={[{ id: "street", label: "Street", hint: "You can leave it out and tell them after they order." }, { id: "city", label: "City" }, { id: "state", label: "Province", placeholder: "ON", hint: "It sets the tax on pickup orders." }, { id: "zip", label: "Postal code" }, { id: "country", label: "Country" }]} />
      <Sec title="What they read" />
      <Fields v={v} set={set} fields={[{ id: "hours", label: "Open", kind: "long", rows: 3, placeholder: "Fridays, 12 to 6" }, { id: "instructions", label: "How to pick up", kind: "long", rows: 3, placeholder: "Ring the bell. Bring your order number." }]} />
    </Screen>
  );
}

export function PickupZone({ arg }: { arg: string }) {
  const l = useLocal(); if (!l.data) return <Hold title="Where you deliver" failed={l.failed} again={l.again} />;
  const was = l.data.deliveryZones.find((p) => p.id === arg); if (arg !== "new" && !was) return <Gone />;
  return <ZoneForm key={arg} c={l.data} was={was} keep={l.keep} busy={l.busy} />;
}
function ZoneForm({ c, was, keep, busy }: OneProps) {
  const { item: z, change, foot, right } = useOne("deliveryZones", c, was, () => ({ ...newDeliveryZone(), enabled: true }), keep, busy), [lists, setLists] = useState({ postalPrefixes: z.postalPrefixes.join(", "), postalCodes: z.postalCodes.join(", ") });
  const v: Values = { on: z.enabled ? "1" : "", name: z.name, price: shown(z.price), minimumSubtotal: shown(z.minimumSubtotal), ...lists, estimate: z.estimate || "", instructions: z.instructions || "" };
  const set = (k: string, x: string) => {
    if (k === "on") change({ enabled: x === "1" }); else if (k === "price" || k === "minimumSubtotal") change({ [k]: amount(digits(x)) });
    else if (k === "postalPrefixes" || k === "postalCodes") { setLists((o) => ({ ...o, [k]: x })); change({ [k]: postalList(x) }); } else change({ [k]: x });
  };
  return (
    <Screen top={<PageTop title={was ? z.name || "A zone" : "Where you deliver"} close={!was} right={right} />} foot={foot}>
      <List><Fields v={v} set={set} fields={[{ id: "on", label: "Offer it at checkout", kind: "switch" }]} /></List>
      <Fields v={v} set={set} fields={[{ id: "name", label: "Name", placeholder: "Downtown" }]} />
      <div className="pair"><Fields v={v} set={set} fields={[{ id: "price", label: "Price, CA$", kind: "money" }, { id: "minimumSubtotal", label: "Orders from, CA$", kind: "money" }]} /></div>
      <Fields v={v} set={set} fields={[{ id: "postalPrefixes", label: "Codes that start with", kind: "long", rows: 2, placeholder: "M6G, M5V", hint: "Three letters and numbers each, with commas." }, { id: "postalCodes", label: "And these whole codes", kind: "long", rows: 2, placeholder: "M6G 3H1" }, { id: "estimate", label: "When it arrives", placeholder: "Within 2 working days" }, { id: "instructions", label: "What they read", kind: "long", rows: 3 }]} />
    </Screen>
  );
}
