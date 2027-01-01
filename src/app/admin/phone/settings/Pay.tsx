// Payments and taxes: what readers can pay with, Stripe and PayPal's health, ways to pay by hand, a test sale, and each tax.
import { useState } from "react";
import { adminApi } from "../../api";
import { regionsFor } from "../../../features/site/postalRegion";
import { COUNTRIES } from "../../../features/site/shippingZones";
import { taxCollectionOn, uncoveredTaxRegions } from "../../../features/site/taxRate";
import { paymentHealth } from "../../paymentHealth";
import { flipBadge, footerBadgeChoices, newManualMethod, withMethod, type ManualType } from "../../paymentEdit";
import { describeKeyReport, webhookFixable, webhookState, type Check } from "../../stripeChecks";
import { testSaleSteps } from "../../testSaleWalkthrough";
import { cleanTaxRate, taxRateProblem, type TaxRate } from "../../taxRatesEdit";
import { downloadTaxReport } from "../../taxReport";
import { useSettingsDirty } from "../../settingsDirty";
import { plainError } from "../../plainError";
import { Big, Btn, Failed, Fields, Gap, List, PageTop, Pick, Pill, Round, Row, Say, Screen, Sec, Seg, Sure, Toggle, Waiting, cx, usePh, type Values } from "../kit";
import { Ic } from "../icons";
import { useLoad } from "../useLoad";
import { many } from "../orderWork";
import { at, full } from "../phoneRoute";
import { Saved, useSaveNow } from "./saved";

const KEYS = full("settings/payments/methods");
/** When something last happened, in a few words. */
export const since = (iso: unknown) => { const t = Date.parse(String(iso || "")); if (!t) return ""; const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 2 ? "just now" : m < 60 ? `${m} minutes ago` : m < 120 ? "an hour ago" : m < 1440 ? `${Math.round(m / 60)} hours ago` : m < 2880 ? "yesterday" : m < 43200 ? `${Math.round(m / 1440)} days ago` : new Date(t).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }); };

export function Payments() { return <Saved title="Payments">{(s) => <Pay s={s} />}</Saved>; }
function Pay({ s }: { s: any }) {
  const ph = usePh(), { busy, now } = useSaveNow(), p = s.payments || {}, stripe = p.stripe || {}, paypal = p.paypal || {}, hand: any[] = p.manualMethods || [], test = p.testMode === true, issues = paymentHealth(p), stops = issues.filter((i) => i.severity === "blocking");
  const part = (which: "stripe" | "paypal", patch: any, said: string) => now("payments", { ...p, [which]: { ...p[which], ...patch } }, said);
  const gateway = (which: "stripe" | "paypal", name: string, on: boolean) => {
    if (on) { void part(which, { connected: true }, `${name} are on`.replace("PayPal are", "PayPal is")); return; }
    ph.openSheet({ title: `Turn off ${name.toLowerCase().replace("paypal", "PayPal")}?`, node: <Sure yes="Turn it off" no="Keep it on" text={`Readers can't pay with ${which === "stripe" ? "a card, Apple Pay or Google Pay" : "PayPal"} until you turn it back on. Your keys stay.`} run={async () => { if (await part(which, { connected: false }, "Turned off")) ph.closeSheet(); }} /> });
  };
  const mode = () => ph.openSheet({ title: test ? "Go live?" : "Turn on test mode?", node: <Sure yes={test ? "Go live" : "Turn it on"} no="Not now" text={test ? "Checkout takes real money with your live keys from now on. Check that Stripe's live keys are in and its messages arrive." : "Real cards are turned away until you turn it off. Only test cards work, and those orders never touch your stock or sales."} run={async () => { if (await now("payments", { ...p, testMode: !test }, test ? "You're live" : "Test mode is on")) ph.closeSheet(); }} /> });
  return (
    <Screen top={<PageTop title="Payments" />}>
      <Big title={stops.length ? "Something to fix" : test ? "Testing" : "Live"} sub={stops.length ? "Some readers may not be able to pay" : test ? "Real cards are turned away" : "Ready to take money"} />
      {issues.filter((i) => i.id !== "test-mode").map((i) => <div key={i.id} className={cx("card", i.severity === "blocking" && "late")}><h2>{i.label}</h2><p className="sm" style={{ margin: "4px 0 14px" }}>{i.detail}</p><Btn k={i.severity === "blocking"} i={i.severity !== "blocking"} s onClick={() => ph.go(i.id.startsWith("manual:") ? at("pay-hand", i.id.slice(7)) : KEYS)}>{i.id.startsWith("manual:") ? "Write it" : "Open the keys"}</Btn></div>)}
      {test && <Say tone="hot" icon="alert">Test mode is on. Nobody can really buy.</Say>}
      <Sec title="At checkout" />
      <List>
        <Toggle t="Cards" d="Through Stripe" on={!!stripe.connected} busy={busy} onChange={(on) => gateway("stripe", "Cards", on)} />
        {stripe.connected && <><Toggle t="Apple Pay" on={!!stripe.applePay} busy={busy} onChange={(on) => { void part("stripe", { applePay: on }, `Apple Pay is ${on ? "on" : "off"}`); }} /><Toggle t="Google Pay" on={!!stripe.googlePay} busy={busy} onChange={(on) => { void part("stripe", { googlePay: on }, `Google Pay is ${on ? "on" : "off"}`); }} /></>}
        <Toggle t="PayPal" on={!!paypal.connected} busy={busy} onChange={(on) => gateway("paypal", "PayPal", on)} />
      </List>
      <Sec title="By hand" action="Add" onAction={() => ph.go(at("pay-hand", "new"))} />
      {hand.length ? <List>{hand.map((m) => <Row key={m.id} icon="cash" t={m.name} d={m.instructions} end={m.enabled ? undefined : <Pill>Off</Pill>} onClick={() => ph.go(at("pay-hand", m.id))} />)}</List> : <p className="quiet">E-transfer, cash, or your own way.</p>}
      <Sec title="Set up" />
      <List>
        <Row icon="money" t="Stripe" d={stripe.connected ? "Its keys and messages" : "Off"} onClick={() => ph.go(at("pay-stripe"))} />
        <Row icon="money" t="PayPal's keys" d={paypal.connected ? (p.testMode ? paypal.testClientId : paypal.clientId) ? "Stored" : "Uses the server's own" : "Off"} onClick={() => ph.go(KEYS)} />
        <Row icon="card" t="Little card pictures at the foot" d={(p.footerBadges || []).length ? `${p.footerBadges.length} shown` : "None shown"} onClick={() => ph.go(at("pay-icons"))} />
        <Row icon="target" t="Test mode" d={test ? "On" : "Off"} onClick={mode} />
        <Row icon="bag" t="Try a whole sale" onClick={() => ph.go(at("pay-test"))} />
      </List>
      <Gap /><Say icon="money">Readers are charged in Canadian dollars. Other money is only shown.</Say>
    </Screen>
  );
}

/* ── Stripe ────────────────────────────────────────────────────────── */

const TONE: Record<string, string> = { success: "ok", warning: "", danger: "first", neutral: "ok" };
export function Stripe() {
  const ph = usePh(), { data: r, failed, again, put } = useLoad<any>("stripe-hook", () => adminApi.stripeWebhookHealth({ fix: false, recreate: false })), [keys, setKeys] = useState<Check[] | null>(null), [busy, setBusy] = useState("");
  const state = r ? webhookState(r) : null, good = !!state && (state.state === "healthy" || state.state === "waiting") && !state.processingFailing;
  const run = async (what: string, step: () => Promise<string>) => { setBusy(what); try { ph.toast(await step()); } catch (e) { ph.toast(plainError(e, "That didn't work"), { bad: true }); } finally { setBusy(""); } };
  const mend = (recreate: boolean) => run(recreate ? "new" : "fix", async () => { const n = await adminApi.stripeWebhookHealth({ fix: !recreate, recreate }); put(n); return n.actions.length ? n.actions.join(" ") : "Nothing needed mending"; });
  return (
    <Screen top={<PageTop title="Stripe" />} foot={r ? <><Btn busy={busy === "check"} w onClick={() => { void run("check", async () => { put(await adminApi.stripeWebhookHealth({ fix: false, recreate: false })); return "Checked"; }); }}>Check again</Btn>{webhookFixable(r) && <Btn k w busy={busy === "fix"} onClick={() => { void mend(false); }}>Mend it</Btn>}</> : undefined}>
      {failed ? <Failed what="Stripe's answer" retry={() => { void again(); }} /> : !r || !state ? <Waiting label="Asking Stripe" /> : <>
        <Big title={good ? "Stripe works" : "Stripe needs a look"} sub={r.mode === "test" ? "Your test account" : "Your live account"} />
        <List label="What was checked">
          <Row wrap icon="link" t="Messages to your shop" d={!r.found ? "Not set up, so orders can't turn paid by themselves" : !r.enabled ? "Switched off at Stripe" : r.wrongUrl ? "Going to a wrong address" : r.missingEvents.length ? `${many(r.missingEvents.length, "kind")} of message missing` : "Set up"} end={<i className={cx("dot", r.found && r.enabled && !r.wrongUrl && !r.missingEvents.length && "ok")} />} />
          <Row wrap icon="lock" t="Signature" d={state.noSecret ? "Missing, so a message can't be trusted" : "Proves each message is from Stripe"} end={<i className={cx("dot", !state.noSecret && "ok")} />} />
          <Row wrap icon="history" t="Last message" d={state.signatureFailing ? `Refused ${since(r.lastFailureAt)}` : r.lastReceivedAt ? since(r.lastReceivedAt) : "None yet. A test order brings the first"} end={<i className={cx("dot", !state.signatureFailing && "ok")} />} />
        </List>
        {state.processingFailing && <Say tone="hot" icon="alert">The last message arrived, but the order didn't change. Stripe tries again by itself.</Say>}
      </>}
      {keys && <><Sec title="The keys" /><List>{keys.map((k, n) => <Row key={n} wrap t={k.text} pic={<i className={cx("dot", TONE[k.tone])} />} />)}</List></>}
      <Sec title="If it stops" />
      <List>
        <Row icon="target" t={busy === "keys" ? "Testing the keys" : "Test the keys"} next={false} disabled={!!busy} onClick={() => { void run("keys", async () => { const c = describeKeyReport(await adminApi.verifyStripeKeys()); setKeys(c); return c.some((x) => x.tone === "danger") ? "Something is wrong with a key" : "The keys work"; }); }} />
        <Row icon="phone" t="Apple and Google Pay here" d="Tells Stripe about your web address" next={false} disabled={!!busy} onClick={() => { void run("domain", async () => { const d = await adminApi.registerStripePaymentDomain(window.location.origin); return `Apple Pay ${d.applePay}, Google Pay ${d.googlePay}`; }); }} />
        {state && (state.signatureFailing || state.noSecret) && <Row icon="key" t="Make a new signature" d="When messages are refused" onClick={() => ph.openSheet({ title: "Make a new signature?", node: <Sure yes="Make it" no="Not now" text={`This is your ${r.mode === "test" ? "test" : "live"} Stripe account. The old way in is deleted there and a new one is made. Messages waiting to be sent again are lost, but the shop asks Stripe about open orders every 15 minutes anyway.`} run={async () => { await mend(true); ph.closeSheet(); }} /> })} />}
        <Row icon="lock" t="The keys themselves" d="On the whole settings page" onClick={() => ph.go(KEYS)} />
        <Row icon="globe" t="Open Stripe" href="https://dashboard.stripe.com" next />
      </List>
    </Screen>
  );
}

/* ── By hand ───────────────────────────────────────────────────────── */

export function PayByHand({ arg }: { arg: string }) {
  return <Saved title="Paying by hand" close={arg === "new"}>{(s) => { const m = (s.payments?.manualMethods || []).find((x: any) => x.id === arg); return arg !== "new" && !m ? <Screen top={<PageTop title="Paying by hand" />}><Big title="Not here" sub="It was deleted." /></Screen> : <Hand key={arg} s={s} was={m} />; }}</Saved>;
}
function Hand({ s, was }: { s: any; was?: any }) {
  const ph = usePh(), { busy, now } = useSaveNow(), p = s.payments || {}, fresh = (t: ManualType) => { const m = newManualMethod(t, s.info?.email); return { name: m.name, instructions: m.instructions, on: m.enabled ? "1" : "" }; };
  const [type, setType] = useState<ManualType>(was?.type || "bank"), [start, setStart] = useState<Values>(() => (was ? { name: was.name || "", instructions: was.instructions || "", on: was.enabled ? "1" : "" } : fresh("bank"))), [v, setV] = useState<Values>(start), [done, setDone] = useState(false), [problem, setProblem] = useState("");
  const dirty = JSON.stringify(v) !== JSON.stringify(start);
  useSettingsDirty("phone-pay-hand", dirty && !done && !busy);
  const leave = () => { setDone(true); window.setTimeout(ph.back, 0); };
  const save = async () => { if (!v.name.trim()) { setProblem("Give it a name."); return; } if (await now("payments", { ...p, manualMethods: withMethod(p.manualMethods || [], { id: was?.id, type, name: v.name, instructions: v.instructions, enabled: v.on === "1" }) }, was ? "Saved" : "Added")) leave(); };
  const remove = () => ph.openSheet({ title: `Delete ${was.name}?`, node: <Sure danger yes="Delete it" text="Readers can't choose it any more. Orders already placed with it stay as they are." run={async () => { if (await now("payments", { ...p, manualMethods: (p.manualMethods || []).filter((m: any) => m.id !== was.id) }, "Deleted")) ph.closeSheet(leave); }} /> });
  return (
    <Screen top={<PageTop title={was ? was.name : "Another way to pay"} close={!was} right={was && <Round n="bin" label="Delete it" onClick={remove} />} />} foot={<div className="grow">{problem && <p className="bad b6" role="alert">{problem}</p>}<Btn k full busy={busy} disabled={!ph.online || (!!was && !dirty)} onClick={() => { void save(); }}>{was ? "Save" : "Add it"}</Btn></div>}>
      {!was && <Seg label="Which kind" value={type} onChange={(t) => { setType(t); const f = fresh(t); setStart(f); setV(f); }} items={[["bank", "E-transfer"], ["cod", "Cash"], ["custom", "My own"]]} />}
      <Fields v={v} set={(k, x) => { setProblem(""); setV((o) => ({ ...o, [k]: x })); }} fields={[{ id: "name", label: "Name" }, { id: "instructions", label: "What to tell them", kind: "long", rows: 5, hint: "They read it once they've ordered, and in the email." }]} />
      <List><Fields v={v} set={(k, x) => setV((o) => ({ ...o, [k]: x }))} fields={[{ id: "on", label: "Offer it at checkout", kind: "switch" }]} /></List>
    </Screen>
  );
}

export function PayIcons() { return <Saved title="At the foot of the shop">{(s) => <Icons s={s} />}</Saved>; }
function Icons({ s }: { s: any }) {
  const { busy, now } = useSaveNow(), p = s.payments || {}, picked: string[] = p.footerBadges || [];
  return (
    <Screen top={<PageTop title="At the foot of the shop" />}>
      {footerBadgeChoices(picked).map((b) => <Pick key={b.id} on={picked.includes(b.id)} disabled={busy} t={b.label} onClick={() => { void now("payments", { ...p, footerBadges: flipBadge(picked, b.id) }, picked.includes(b.id) ? "Taken off" : "Shown"); }} />)}
      <Say icon="palette">If you chose payment icons in the page editor, those are the ones shown.</Say>
    </Screen>
  );
}

/* ── A test sale ───────────────────────────────────────────────────── */

const STEP: Record<string, [string, string]> = { testMode: ["Turn on test mode", "Real cards are turned away while it's on."], testKey: ["Add a Stripe test key", "It starts with sk_test_."], order: ["Buy something in your shop", "Card 4242 4242 4242 4242, any later date, any three numbers."], webhook: ["Stripe says it's paid", "The order turns paid by itself."], email: ["They get “Order confirmed”", "It shows in what was sent."], refund: ["Refund it", "From the order."], liveMode: ["Turn test mode off", "So real cards work again."] };
export function TestSale() { return <Saved title="A test sale">{(s) => <Sale s={s} />}</Saved>; }
function Sale({ s }: { s: any }) {
  const ph = usePh(), [missed, setMissed] = useState<string[]>([]);
  const { data, again } = useLoad("test-sale", async () => {
    const out: string[] = [], soft = <T,>(p: Promise<T>, what: string, none: T) => p.catch(() => { out.push(what); return none; });
    const [orders, webhook, emailLog] = await Promise.all([soft(adminApi.getOrders(50), "orders", [] as any[]), soft(adminApi.getStripeWebhookStatus(), "Stripe's messages", null as any), soft(adminApi.getRecentEmailLog(100), "sent emails", [] as any[])]);
    setMissed(out); return { orders, webhook, emailLog };
  });
  const steps = testSaleSteps({ payments: s.payments, ...(data || {}) }), next = steps.findIndex((x) => !x.done), done = steps.filter((x) => x.done).length;
  const open = (id: string, link: string) => { if (link === "storefront") ph.admin.openSite(); else ph.go(link === "orders" ? "#orders" : link === "notifications" ? at("sent") : id === "testKey" ? KEYS : id === "webhook" ? at("pay-stripe") : at("pay")); };
  return (
    <Screen top={<PageTop title="A test sale" />} foot={<Btn w k onClick={() => { void again(); }}>Look again</Btn>}>
      <Big title={done === steps.length ? "It all works" : `${done} of ${steps.length} done`} sub="Buy a book without real money. Each step ticks itself." />
      {!!missed.length && <Say tone="hot" icon="alert">The {missed.join(" and ")} didn't load, so some steps may look undone.</Say>}
      {!data ? <Waiting /> : <List>{steps.map((x, n) => <Row key={x.id} wrap pic={<span className={cx("stepno", x.done && "on")}>{x.done ? <Ic n="check" /> : n + 1}</span>} t={STEP[x.id]?.[0] || x.label} d={n === next || (!x.done && n > next && next < 0) ? STEP[x.id]?.[1] || x.howTo : undefined} onClick={x.done ? undefined : () => open(x.id, x.link)} />)}</List>}
    </Screen>
  );
}

/* ── Taxes ─────────────────────────────────────────────────────────── */

const isCanada = (c: string) => /^(ca|canada)$/i.test(c.trim());
export function Taxes() { return <Saved title="Taxes">{(s) => <TaxList s={s} />}</Saved>; }
function TaxList({ s }: { s: any }) {
  const ph = usePh(), { busy, now } = useSaveNow(), [making, setMaking] = useState(false), rates: TaxRate[] = s.taxes?.rates || [], on = taxCollectionOn(s), gaps = on && rates.length ? uncoveredTaxRegions(rates) : [];
  const flip = (next: boolean) => {
    const go = () => now("taxes", { ...(s.taxes || {}), rates, collect: next }, next ? "Collecting tax" : "No order pays tax now");
    if (next) { void go(); return; }
    ph.openSheet({ title: "Stop collecting tax?", node: <Sure yes="Stop it" no="Keep it on" text="No order pays tax from now on. Your rates stay, for when you turn it back on." run={async () => { if (await go()) ph.closeSheet(); }} /> });
  };
  const report = async () => { setMaking(true); try { await downloadTaxReport(); ph.toast("The report is in your downloads"); } catch (e) { ph.toast(plainError(e, "The report couldn't be made"), { bad: true }); } finally { setMaking(false); } };
  const groups: Array<[string, Array<[TaxRate, number]>]> = [["In Canada", []], ["Elsewhere", []]];
  rates.forEach((r, n) => groups[isCanada(r.country) ? 0 : 1][1].push([r, n]));
  return (
    <Screen top={<PageTop title="Taxes" />} foot={<><Btn busy={making} onClick={() => { void report(); }}>Tax report</Btn><Btn k w icon="plus" onClick={() => ph.go(at("tax", "new"))}>Add a tax</Btn></>}>
      <List><Toggle t="Collect sales tax" d={on ? `${many(rates.length, "rate")}, added at checkout` : "No order pays tax. Your rates are kept"} on={on} busy={busy} onChange={flip} /></List>
      {groups.filter(([, l]) => l.length).map(([t, l]) => <div key={t}><Sec title={t} /><List>{l.map(([r, n]) => <Row key={n} t={r.region || `All of ${r.country}`} d={r.region && !isCanada(r.country) ? r.country : undefined} end={<b className="num">{r.rate}%</b>} onClick={() => ph.go(at("tax", String(n)))} />)}</List></div>)}
      {!rates.length && <p className="quiet">No rates yet, so nobody pays tax.</p>}
      {gaps.map((g) => <div key={g.country}><Sec title={`No tax in ${g.country}`} /><List><Row wrap icon="alert" t={many(g.regions.length, "place")} d={g.regions.length > 6 ? `${g.regions.slice(0, 6).join(", ")} and ${g.regions.length - 6} more` : g.regions.join(", ")} onClick={() => ph.go(at("tax", `new/${g.country}/${g.regions[0]}`))} /></List></div>)}
      <Gap /><Say icon="tax">A province's rate wins over the whole country's. Gift cards are never taxed. This isn't tax advice.</Say>
    </Screen>
  );
}
/** "new", "new/<country>/<region>", or the rate's place in the list. */
export function Tax({ arg }: { arg: string }) {
  const [what, country, region] = arg.split("/");
  return <Saved title="A tax" close={what === "new"}>{(s) => { const was = what === "new" ? undefined : (s.taxes?.rates || [])[Number(what)]; return what !== "new" && !was ? <Screen top={<PageTop title="A tax" />}><Big title="Not here" sub="It was removed." /></Screen> : <TaxForm key={arg} s={s} n={was ? Number(what) : -1} was={was} from={{ country: country || "Canada", region: region || "" }} />; }}</Saved>;
}
function TaxForm({ s, n, was, from }: { s: any; n: number; was?: TaxRate; from: { country: string; region: string } }) {
  const ph = usePh(), { busy, now } = useSaveNow(), rates: TaxRate[] = s.taxes?.rates || [], [start] = useState<Values>(() => (was ? { country: was.country, region: was.region || "", rate: String(was.rate) } : { ...from, rate: "" })), [v, setV] = useState<Values>(start), [problem, setProblem] = useState(""), [done, setDone] = useState(false);
  const dirty = JSON.stringify(v) !== JSON.stringify(start), regions = regionsFor(v.country);
  useSettingsDirty("phone-tax", dirty && !done && !busy);
  const keep = (next: TaxRate[], said: string) => now("taxes", { ...(s.taxes || {}), rates: next }, said), leave = () => { setDone(true); window.setTimeout(ph.back, 0); };
  const save = async () => {
    const draft = { ...v, rate: v.rate.replace(",", ".").replace("%", "") }, wrong = taxRateProblem(draft, rates.filter((_, i) => i !== n)); if (wrong) { setProblem(wrong); return; }
    if (await keep(was ? rates.map((r, i) => (i === n ? cleanTaxRate(draft) : r)) : [...rates, cleanTaxRate(draft)], was ? "Saved" : "Added")) leave();
  };
  const remove = () => ph.openSheet({ title: "Remove this tax?", node: <Sure danger yes="Remove it" text={`${was!.region || was!.country} at ${was!.rate}% stops being added at checkout.`} run={async () => { if (await keep(rates.filter((_, i) => i !== n), "Removed")) ph.closeSheet(leave); }} /> });
  const places = COUNTRIES.map((c) => [c.name, c.name] as [string, string]); if (!places.some(([c]) => c === v.country)) places.unshift([v.country, v.country]);
  const inside: Array<[string, string]> = [["", "The whole country"], ...(regions || []).map(([, name]) => [name, name] as [string, string])]; if (regions && v.region && !inside.some(([r]) => r === v.region)) inside.push([v.region, v.region]);
  return (
    <Screen top={<PageTop title={was ? was.region || was.country : "A tax"} close={!was} right={was && <Round n="bin" label="Remove it" onClick={remove} />} />} foot={<div className="grow">{problem && <p className="bad b6" role="alert">{problem}</p>}<Btn k full busy={busy} disabled={!ph.online || (!!was && !dirty)} onClick={() => { void save(); }}>{was ? "Save" : "Add it"}</Btn></div>}>
      <Fields v={v} set={(k, x) => { setProblem(""); setV((o) => ({ ...o, [k]: x, ...(k === "country" ? { region: "" } : {}) })); }} fields={[{ id: "country", label: "Country", kind: "pick", options: places }, regions ? { id: "region", label: isCanada(v.country) ? "Province" : "State", kind: "pick", options: inside } : { id: "region", label: "Part of it", placeholder: "Empty is the whole country" }, { id: "rate", label: "How much, %", kind: "money", placeholder: "13" }]} />
    </Screen>
  );
}
