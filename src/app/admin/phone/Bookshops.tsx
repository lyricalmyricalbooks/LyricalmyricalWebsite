// Bookshops: who asks to order at trade prices, what each one owes, and their terms. Every step is one server step
// (adminApi.tradeAdmin), which also emails the shop.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { getOrdersCached, ordersComplete, peekOrders } from "../ordersCache";
import { addressLine, askingShops, payWords, placeOf, shopsIn, siteHref, termsForm, termsFrom, tradeShops, type TermsForm, type TradeShop } from "../tradeShops";
import { DEFAULT_TRADE_TERMS, openTradeInvoice, tradeInvoiceOverdue } from "../../../shared/tradeOrder";
import { shopDayKey } from "../../lib/shopDay";
import { orderedCountries, parsePinned } from "../../features/site/countryPicker";
import { postalCodeOptional } from "../../features/site/checkoutDetails";
import { regionsFor } from "../../features/site/postalRegion";
import { useSettingsDirty } from "../settingsDirty";
import { plainError } from "../plainError";
import { Big, Btn, Chips, Clear, Failed, Fields, List, Nums, PageTop, Pill, Round, Row, Say, Screen, Sec, Sure, Waiting, Who, usePh, type Field, type PhoneApp } from "./kit";
import { useLoad } from "./useLoad";
import { cad, cad0, dayWords, many } from "./orderWork";
import { at, orderAt } from "./phoneRoute";

const today = () => shopDayKey(Date.now());
function useShops() {
  const { data, failed, again, put } = useLoad<any[]>("trade-accounts", () => adminApi.getTradeAccounts());
  const [orders, setOrders] = useState<any[] | null>(() => (ordersComplete() ? peekOrders() : null)), [lost, setLost] = useState(false);
  const readOrders = () => { setLost(false); getOrdersCached({ scope: "all" }).then(setOrders).catch(() => setLost(true)); };
  useEffect(readOrders, []);
  const shops = useMemo(() => (data && orders ? tradeShops(data, orders, today()) : null), [data, orders]);
  return { shops, failed: failed || (lost && !orders), retry: () => { void again(); readOrders(); }, accounts: data || [], put };
}
/** One change on the server; true once it is saved. Says so when the shop's email didn't go out. */
async function change(ph: PhoneApp, s: ReturnType<typeof useShops>, step: string, body: Record<string, unknown>, said: string): Promise<boolean> {
  try {
    const { account, emailed } = await adminApi.tradeAdmin(step, body);
    s.put([...s.accounts.filter((a) => String(a.email || a.id).toLowerCase() !== account.email), account]); ph.admin.refreshBadges();
    ph.toast(emailed === false ? `${said}, but their email didn't go out. Write to them yourself` : said, { bad: emailed === false });
    return true;
  } catch (e) { ph.toast(plainError(e, "That didn't save. Try again"), { bad: true }); return false; }
}

export function Bookshops() {
  const ph = usePh(), all = useShops(), { shops } = all;
  const [show, setShow] = useState<"all" | "owing" | "paused">("all");
  if (!shops) return <Screen top={<PageTop title="Bookshops" />}>{all.failed ? <Failed what="Your bookshops" retry={all.retry} /> : <Waiting label="Loading your bookshops" />}</Screen>;
  const asking = askingShops(shops), owed = shops.reduce((n, s) => n + s.owed, 0), late = shops.reduce((n, s) => n + s.late, 0), list = shopsIn(shops, show === "all" ? null : show);
  return (
    <Screen top={<PageTop title="Bookshops" right={<Round n="globe" label="See the page shops use" onClick={() => window.open(`${import.meta.env.BASE_URL}trade`, "_blank", "noopener")} />} />} foot={<Btn k w icon="plus" onClick={() => ph.go(at("shop-new"))}>Add a shop</Btn>}>
      <Big title={owed ? cad0(owed) : "Nothing owed"} sub={owed ? `owed to you on ${many(shops.reduce((n, s) => n + s.openInvoices, 0), "invoice")}${late ? `, ${cad0(late)} late` : ""}` : "Every invoice is paid"} />
      {asking.map((s) => (
        <div key={s.email} className="card asks"><h2>{s.shop}</h2><p className="sm2">{[placeOf(s.address), `asked ${dayWords(s.askedAt)}`].filter(Boolean).join(", ")}</p>
          <div className="acts"><Btn soft w onClick={() => ph.openSheet({ title: `Say no to ${s.shop}?`, node: <Sure yes="Say no" no="Not yet" text="They get a short, polite email. You can still let them in later." run={async () => { const ok = await change(ph, all, "decline", { email: s.email }, `${s.shop} was told no`); if (ok) ph.closeSheet(); }} /> })}>Say no</Btn><Btn over w onClick={() => ph.go(at("shop", s.email))}>Look</Btn></div></div>))}
      <Chips label="Which shops" value={show} onChange={setShow} items={[["all", "All"], ["owing", "Owe you", shopsIn(shops, "owing").length], ["paused", "Paused", shopsIn(shops, "paused").length]]} />
      {list.length ? <List>{list.map((s) => <Row key={s.email} pic={<Who name={s.shop} />} t={s.shop} d={[placeOf(s.address), s.status === "declined" ? "" : `${s.percent}% off`].filter(Boolean).join(", ")}
        end={s.late ? <span className="warn">{cad0(s.late)} late</span> : s.owed ? `Owes ${cad0(s.owed)}` : s.status === "paused" ? <Pill>Paused</Pill> : s.status === "declined" ? <Pill>Said no</Pill> : cad0(s.spent)} onClick={() => ph.go(at("shop", s.email))} />)}</List>
        : show === "all" && !asking.length ? <Clear title="No bookshops yet" sub="Shops ask from the Bookshops link at the bottom of your site. You can add one too." /> : <p className="quiet">None here.</p>}
    </Screen>
  );
}

const termFields = (f: TermsForm): Array<Field | false> => [
  { id: "percent", label: "Their discount", kind: "pick", options: [["40", "40%"], ["45", "45%"], ["50", "50%"], ["other", "Another number"]] }, f.percent === "other" && { id: "percentText", label: "Percent off", kind: "money", placeholder: "42" },
  { id: "pay", label: "They pay", kind: "pick", options: [["card", "By card, when they order"], ["invoice30", "By invoice, in 30 days"], ["other", "By invoice, another number of days"]], hint: "A shop on invoice can always pay by card." }, f.pay === "other" && { id: "daysText", label: "Days to pay", kind: "number", placeholder: "60" },
];
const wrongTerms = (r: ReturnType<typeof termsFrom>): Record<string, string> => ("problem" in r ? (r.problem === "percent" ? { percentText: "A number from 1 to 70." } : { daysText: "A number of days from 1 to 120." }) : {});

export function Bookshop({ arg }: { arg: string }) {
  const all = useShops(), s = all.shops?.find((x) => x.email === arg.toLowerCase());
  if (!s) return <Screen top={<PageTop title="Bookshop" />}>{all.failed ? <Failed what="This shop" retry={all.retry} /> : all.shops ? <Big title="Not here" sub="This shop has no account any more." /> : <Waiting />}</Screen>;
  return <One key={`${s.email}:${s.status}`} s={s} all={all} />;
}
function One({ s, all }: { s: TradeShop; all: ReturnType<typeof useShops> }) {
  const ph = usePh(), fresh = s.status === "asked" || s.status === "declined";
  const start = useMemo(() => termsForm(fresh ? DEFAULT_TRADE_TERMS : s), [s.percent, s.pay, s.days, fresh]);
  const [form, setForm] = useState<TermsForm>(start), [wrong, setWrong] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(start), site = siteHref(s.website);
  useSettingsDirty("phone-bookshop", dirty && !busy);
  const step = async (name: string, said: string, body: Record<string, unknown> = {}) => { setBusy(true); const ok = await change(ph, all, name, { email: s.email, ...body }, said); setBusy(false); return ok; };
  const save = async () => { const r = termsFrom(form); setWrong(wrongTerms(r)); if (!("terms" in r)) return; await step(fresh ? "approve" : "terms", fresh ? `${s.shop} can order now` : "Saved, from their next order", { terms: r.terms }); };
  const state = (o: any) => tradeInvoiceOverdue(o, today()) ? <span className="warn">Was due {dayWords(`${o.tradeInvoice.dueAt}`.length === 10 ? `${o.tradeInvoice.dueAt}T12:00:00` : o.tradeInvoice.dueAt)}</span> : openTradeInvoice(o) ? `Due ${dayWords(`${o.tradeInvoice.dueAt}`.length === 10 ? `${o.tradeInvoice.dueAt}T12:00:00` : o.tradeInvoice.dueAt)}` : o.paymentStatus === "refunded" ? "Refunded" : cad0(o.total);
  return (
    <Screen top={<PageTop title={fresh ? "Wants to order" : "Bookshop"} />} foot={fresh
      ? <>{s.status === "asked" && <Btn busy={busy} onClick={() => ph.openSheet({ title: `Say no to ${s.shop}?`, node: <Sure yes="Say no" no="Not yet" text="They get a short, polite email. You can still let them in later." run={async () => { if (await step("decline", `${s.shop} was told no`)) ph.closeSheet(ph.back); }} /> })}>Say no</Btn>}<Btn k w busy={busy} onClick={() => { void save(); }}>Let them in</Btn></>
      : <>{s.status === "paused" ? <Btn busy={busy} onClick={() => { void step("resume", `${s.shop} can order again`); }}>Let them order</Btn> : <Btn busy={busy} onClick={() => ph.openSheet({ title: `Pause ${s.shop}?`, node: <Sure yes="Pause" text="They can't order until you let them again. Orders and invoices already made stay as they are." run={async () => { if (await step("pause", `${s.shop} is paused`)) ph.closeSheet(); }} /> })}>Pause</Btn>}<Btn k w busy={busy} disabled={!dirty} onClick={() => { void save(); }}>Save</Btn></>}>
      <Big title={s.shop} sub={placeOf(s.address)} />
      {!fresh && <Nums items={[[s.owed ? cad0(s.owed) : "Nothing", s.late ? "owed, some late" : "owes you"], [cad0(s.spent), "spent"], [s.orders.length, s.orders.length === 1 ? "order" : "orders"]]} />}
      {fresh && <Say icon="mail">When you let them in, they get an email saying they can order.</Say>}
      <Sec title="Terms" />
      <Fields v={form as unknown as Record<string, string>} wrong={wrong} set={(k, v) => { setWrong({}); setForm((f) => ({ ...f, [k]: v })); }} fields={termFields(form)} />
      {s.orders.length > 0 && <><Sec title="Orders" /><List>{s.orders.slice(0, 30).map((o) => <Row key={o.id} t={o.orderId || o.id} d={[dayWords(o.createdAt), o.trade?.po ? `their number ${o.trade.po}` : "", openTradeInvoice(o) ? cad(o.total) : ""].filter(Boolean).join(", ")} end={state(o)} onClick={() => ph.go(orderAt(o.id))} />)}</List></>}
      <Sec title="Who" />
      <List>
        <Row lo icon="mail" t={s.contact || s.email} d={s.contact ? s.email : undefined} href={`mailto:${s.email}`} next />
        {addressLine(s.address) && <Row lo icon="pin" wrap t={addressLine(s.address)} />}
        {s.website && <Row lo icon="globe" t={s.website} href={site || undefined} next={!!site} />}
        {s.taxNumber && <Row lo icon="tax" t={`Tax number ${s.taxNumber}`} />}
        {!fresh && <Row lo icon="cash" t={payWords(s)} d={`${s.percent}% off`} />}
      </List>
    </Screen>
  );
}

const BLANK = { shop: "", contact: "", email: "", country: "Canada", street: "", unit: "", city: "", state: "", zip: "", website: "", taxNumber: "" };
const COUNTRIES = orderedCountries(parsePinned(null));
export function BookshopNew() {
  const ph = usePh(), all = useShops();
  const [f, setF] = useState<Record<string, string>>(BLANK), [terms, setTerms] = useState<TermsForm>(() => termsForm(DEFAULT_TRADE_TERMS)), [pressed, setPressed] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  useSettingsDirty("phone-shop-new", !done && Object.keys(BLANK).some((k) => f[k] !== (BLANK as Record<string, string>)[k]));
  const regions = regionsFor(f.country), free = postalCodeOptional(f.country), picked = termsFrom(terms);
  const wrong: Record<string, string> = { ...(!f.shop.trim() && { shop: "Type the shop's name." }), ...(!f.contact.trim() && { contact: "Type a name to write to." }), ...(!/^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(f.email.trim()) && { email: "Type the email they sign in with." }),
    ...(!f.street.trim() && { street: "Type the street." }), ...(!f.city.trim() && { city: "Type the city." }), ...(regions && !f.state && { state: "Choose one." }), ...(!free && !f.zip.trim() && { zip: "Type the postal code." }) };
  const add = async () => {
    setPressed(true);
    if (Object.keys(wrong).length || !("terms" in picked)) { ph.toast(Object.values({ ...wrong, ...wrongTerms(picked) })[0], { bad: true }); return; }
    const { shop, contact, email, website, taxNumber, ...address } = f;
    setBusy(true); const ok = await change(ph, all, "add", { email: email.trim(), terms: picked.terms, details: { shop, contact, website, taxNumber, address } }, `${shop.trim()} can order now`); setBusy(false);
    if (ok) { setDone(true); window.setTimeout(ph.back, 0); }
  };
  return (
    <Screen top={<PageTop close title="Add a shop" />} foot={<Btn k w busy={busy} disabled={!ph.online} onClick={() => { void add(); }}>Add, and email them</Btn>}>
      <Fields v={f} wrong={pressed ? wrong : {}} set={(k, v) => setF((s) => ({ ...s, [k]: v, ...(k === "country" ? { state: "" } : {}) }))} fields={[
        { id: "shop", label: "The shop", max: 120 }, { id: "contact", label: "Who to write to", max: 120 }, { id: "email", label: "Email they sign in with", kind: "email", max: 254 },
        { id: "country", label: "Country", kind: "pick", options: [...COUNTRIES.pinned, ...COUNTRIES.rest].map((c) => [c.name, c.name] as [string, string]) },
        { id: "street", label: "Street" }, { id: "unit", label: "Unit or floor", max: 80 }, { id: "city", label: "City" },
        regions ? { id: "state", label: "Province or state", kind: "pick", options: [["", "Choose"], ...regions.map(([a, b]) => [a, b] as [string, string])] } : { id: "state", label: "Region" },
        { id: "zip", label: "Postal code", max: 20 }, { id: "website", label: "Website or Instagram" }, { id: "taxNumber", label: "Tax number", max: 60 }]} />
      <Sec title="Terms" />
      <Fields v={terms as unknown as Record<string, string>} wrong={pressed ? wrongTerms(picked) : {}} set={(k, v) => setTerms((t) => ({ ...t, [k]: v }))} fields={termFields(terms)} />
    </Screen>
  );
}
