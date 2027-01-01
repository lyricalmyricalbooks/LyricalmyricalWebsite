// Settings: the list of everything, whether the shop is open, its name and address, its policies and the limits at checkout.
import { useState } from "react";
import { COUNTRIES } from "../../../features/site/shippingZones";
import { POLICY_KEYS, POLICY_TITLES, policySlug } from "../../../features/site/policyPages";
import { HOLD_LIMITS, holdLimit, POLICY_STARTERS } from "../../generalSettings";
import { paymentHealth } from "../../paymentHealth";
import { taxCollectionOn } from "../../../features/site/taxRate";
import { Btn, Fields, List, PageTop, Pick, Pill, Row, Say, Screen, Sec, Sure, usePh } from "../kit";
import { Ic } from "../icons";
import { at, full } from "../phoneRoute";
import { many } from "../orderWork";
import { Saved, useParts } from "./saved";

const stateOf = (saved: any, wall: boolean) => (wall ? "closed" : saved?.maintenance?.enabled ? "paused" : "open");
const STATE_WORDS: Record<string, [string, string]> = { open: ["The shop is open", "Taking orders"], paused: ["Checkout is paused", "Readers can look, not buy"], closed: ["The shop is closed", "Readers see the “under construction” page"] };

export function Settings() {
  const ph = usePh(), a = ph.admin;
  return <Saved title="Settings">{(s) => {
    const state = stateOf(s, a.wallOn), empty = POLICY_KEYS.filter((k) => !String(s.policies?.[k] || "").trim()).length, wrong = paymentHealth(s.payments).filter((i) => i.severity === "blocking").length, hold = s.stockHolds || {};
    const hand = (s.payments?.manualMethods || []).filter((m: any) => m.enabled).length, pays = [s.payments?.stripe?.connected && "Cards", s.payments?.paypal?.connected && "PayPal", hand && `${hand} by hand`].filter(Boolean).join(", ");
    const rates = (s.taxes?.rates || []).length, asks = a.badges.openPrivacyRequests || 0;
    return (
      <Screen top={<PageTop title="Settings" />}>
        <button type="button" className="card statebox" onClick={() => ph.go(at("set-state"))}><span className={state === "open" ? "dot ok" : "dot"} /><span className="grow"><span className="h2">{STATE_WORDS[state][0]}</span><span className="sm blk">{STATE_WORDS[state][1]}</span></span><Ic n="next" /></button>
        <Sec title="The shop" />
        <List>
          <Row icon="shop" t="Name and address" d={s.info?.name} onClick={() => ph.go(at("set-shop"))} />
          <Row icon="doc" t="Policies" d={empty ? `${many(empty, "page")} empty, so hidden` : "All four are on your site"} onClick={() => ph.go(at("set-policies"))} />
          <Row icon="bag" t="Limits at checkout" d={`${hold.perBook || 10} of one book, ${hold.units || 50} in all`} onClick={() => ph.go(at("set-limits"))} />
        </List>
        <Sec title="Selling" />
        <List>
          <Row icon="truck" t="Postage" d="Prices, labels, live rates" onClick={() => ph.go("#settings/shipping")} />
          <Row icon="pin" t="Pickup and delivery" d={s.localFulfillment?.enabled ? "On" : "Off"} onClick={() => ph.go("#settings/shipping/local")} />
          <Row icon="card" t="Payments" d={wrong ? <span className="warn">{many(wrong, "thing")} to fix</span> : s.payments?.testMode ? <span className="warn">Test mode is on</span> : pays || "Nothing set up"} onClick={() => ph.go("#settings/payments")} />
          <Row icon="tax" t="Taxes" d={taxCollectionOn(s) ? many(rates, "rate") : "Switched off"} onClick={() => ph.go("#settings/taxes")} />
          <Row icon="mail" t="Emails" d="To readers, and to you" onClick={() => ph.go("#settings/notifications")} />
        </List>
        <Sec title="Behind it" />
        <List>
          <Row icon="link" t="Connections" d="Stripe, Shippo, email, backups" onClick={() => ph.go(at("set-links"))} />
          <Row icon="chart" t="Counting visitors" d="Your own visits, Google, Clarity" onClick={() => ph.go("#settings/general/visitors")} />
          <Row icon="spark" t="AI for writing" d="What it costs, and how it sounds" onClick={() => ph.go(at("set-ai"))} />
          <Row icon="archive" t="Backups" d="Every night, and lists to take away" onClick={() => ph.go(at("set-backups"))} />
          <Row icon="lock" t="Privacy requests" d="A copy of someone's data, or deleting it" end={asks ? <Pill tone="a">{asks} waiting</Pill> : undefined} onClick={() => ph.go(at("set-privacy"))} />
          <Row icon="alert" t="Errors readers met" onClick={() => ph.go(at("set-errors"))} />
          <Row icon="history" t="Who changed what" onClick={() => ph.go(at("activity"))} />
        </List>
        <Sec title="As on a computer" />
        <List><Row lo icon="sliders" t="Every setting on one page" onClick={() => ph.go(full("settings/general"))} /></List>
      </Screen>
    );
  }}</Saved>;
}

/** Open, paused or closed. Closing and opening is the same switch as the top bar's; pausing saves straight away, after a yes. */
export function ShopState() {
  const ph = usePh(), a = ph.admin;
  return <Saved title="Open or closed">{(s) => <State key={`${a.wallOn}:${!!s.maintenance?.enabled}:${s.maintenance?.message}`} s={s} />}</Saved>;
}
function State({ s }: { s: any }) {
  const ph = usePh(), a = ph.admin, state = stateOf(s, a.wallOn), P = useParts("maintenance", { maintenance: s.maintenance || {} }), [busy, setBusy] = useState(false);
  const pause = (on: boolean, said: string) => a.saveSection("maintenance", { maintenance: { ...s.maintenance, enabled: on } }).then((ok) => { if (ok) ph.toast(said); return ok; });
  const choose = async (next: string) => {
    if (next === state || busy) return;
    setBusy(true);
    try {
      if (next === "closed") { if (await a.setWall(true)) ph.toast("Closed. Readers see the “under construction” page"); return; }
      if (state === "closed" && !(await a.setWall(false))) return;
      if (next === "paused") { if (!s.maintenance?.enabled) ph.openSheet({ title: "Pause checkout?", node: <Sure yes="Pause it" no="Not now" text="Readers can still look around, but nobody can order: cards, PayPal, e-transfer and free orders are all refused until you turn it back on." run={async () => { if (await pause(true, "Checkout is paused")) ph.closeSheet(); }} /> }); return; }
      if (s.maintenance?.enabled) await pause(false, "The shop is open"); else ph.toast("The shop is open");
    } finally { setBusy(false); }
  };
  const words = P.draft.maintenance.message || "";
  return (
    <Screen top={<PageTop title="Open or closed" />} foot={P.dirty ? <Btn k w busy={P.busy} onClick={() => { void P.save("The words are saved"); }}>Save the words</Btn> : undefined}>
      {([["open", "Open", "Readers can look and buy"], ["paused", "Paused", "Readers can look, not buy"], ["closed", "Closed", "Readers see one page, and nothing else"]] as const).map(([id, t, d]) => <Pick key={id} on={state === id} disabled={busy} t={t} d={d} onClick={() => { void choose(id); }} />)}
      {state === "paused" && <><Sec title="What readers see" /><Fields v={{ m: words }} set={(_, v) => P.set("maintenance", { message: v })} fields={[{ id: "m", label: "Your message", kind: "long", rows: 3, placeholder: "We are updating our archive. Please check back soon." }]} /></>}
      {state === "closed" && <Say icon="palette">The closed page is made in the page editor.</Say>}
      {state === "closed" && s.maintenance?.enabled && <Say tone="hot" icon="alert">Checkout is paused too, so choose Open to take orders again.</Say>}
    </Screen>
  );
}

const PLACE = ["street", "city", "state", "zip", "country", "phone"] as const;
export function ShopDetails() { return <Saved title="Name and address">{(s) => <Details s={s} />}</Saved>; }
function Details({ s }: { s: any }) {
  const ph = usePh(), P = useParts("shop", { info: s.info || {}, location: s.location || {}, domain: s.domain || {} }), { info, location, domain } = P.draft;
  const v: Record<string, string> = { name: info.name || "", email: info.email || "", description: info.description || "", domain: domain.custom || "", ...Object.fromEntries(PLACE.map((k) => [k, location[k] || (k === "country" ? "Canada" : "")])) };
  const set = (k: string, x: string) => (k === "domain" ? P.set("domain", { custom: x }) : (PLACE as readonly string[]).includes(k) ? P.set("location", { [k]: x }) : P.set("info", { [k]: x }));
  return (
    <Screen top={<PageTop title="Name and address" />} foot={<Btn k w busy={P.busy} disabled={!P.dirty || !ph.online} onClick={() => { void P.saveAndLeave(); }}>Save</Btn>}>
      <Fields v={v} set={set} fields={[{ id: "name", label: "Name", max: 100 }, { id: "email", label: "Email", kind: "email", placeholder: "hello@yourshop.com" }, { id: "description", label: "In a line or two", kind: "long", rows: 3, max: 150, hint: `${v.description.length} of 150. Google and shared links show it.` }]} />
      <div className="card goo" aria-label="On Google"><span className="sm">{domain.custom || window.location.host}</span><b>{v.name || "Your shop"}</b><p className="sm">{v.description || "The line above shows here."}</p></div>
      <Sec title="Parcels come from" />
      <Fields v={v} set={set} fields={[{ id: "street", label: "Street" }, { id: "city", label: "City" }, { id: "state", label: "Province" }, { id: "zip", label: "Postal code" }, { id: "country", label: "Country", kind: "pick", options: COUNTRIES.map((c) => [c.name, c.name] as [string, string]) }, { id: "phone", label: "Phone", kind: "tel", hint: "On the label, for the carrier." }]} />
      <Sec title="Web address" />
      <Fields v={v} set={set} fields={[{ id: "domain", label: "Your domain", kind: "url", hint: "Only for your notes. It doesn't move the shop." }]} />
    </Screen>
  );
}

export function Policies() { return <Saved title="Policies">{(s) => <PolicyPages s={s} />}</Saved>; }
function PolicyPages({ s }: { s: any }) {
  const ph = usePh(), P = useParts("policies", { policies: s.policies || {} }), text = (k: string): string => P.draft.policies[k] || "";
  return (
    <Screen top={<PageTop title="Policies" />} foot={<Btn k w busy={P.busy} disabled={!P.dirty || !ph.online} onClick={() => { void P.saveAndLeave(); }}>Save</Btn>}>
      {POLICY_KEYS.map((k) => <div key={k} className="pol">
        <Fields v={{ [k]: text(k) }} set={(_, v) => P.set("policies", { [k]: v })} fields={[{ id: k, label: POLICY_TITLES[k], kind: "long", rows: 6, max: 20000, hint: text(k).trim() ? `On your site at /page/${policySlug(k)}` : "Empty, so its page is hidden." }]} />
        {!text(k).trim() && <Btn s w icon="pencil" onClick={() => P.set("policies", { [k]: POLICY_STARTERS[k] })}>Start me off</Btn>}
      </div>)}
      <p className="quiet">The starting words are a sketch, not legal advice.</p>
    </Screen>
  );
}

const LIMIT_WORDS: Record<string, string> = { perBook: "Most of one book", units: "Most books in all", orders: "Checkouts open at once" };
export function Limits() { return <Saved title="Limits at checkout">{(s) => <LimitForm s={s} />}</Saved>; }
function LimitForm({ s }: { s: any }) {
  const ph = usePh(), P = useParts("limits", { stockHolds: s.stockHolds || {} });
  return (
    <Screen top={<PageTop title="Limits at checkout" />} foot={<Btn k w busy={P.busy} disabled={!P.dirty || !ph.online} onClick={() => { void P.saveAndLeave(); }}>Save</Btn>}>
      <Say icon="clock">A book in someone's checkout is set aside for 30 minutes. These limits are for one person.</Say>
      <Fields v={Object.fromEntries(HOLD_LIMITS.map((f) => [f.key, String(P.draft.stockHolds[f.key] ?? "")]))} set={(k, v) => P.set("stockHolds", { [k]: holdLimit(v.replace(/[^\d]/g, "")) })}
        fields={HOLD_LIMITS.map((f) => ({ id: f.key, label: LIMIT_WORDS[f.key], kind: "number" as const, placeholder: f.placeholder, hint: `Left empty it is ${f.placeholder}. Up to ${f.max}.` }))} />
    </Screen>
  );
}
