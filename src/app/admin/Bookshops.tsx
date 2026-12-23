// Admin › Bookshops: who may order at trade prices, on what terms, and what each shop owes. Accounts are read straight
// from Firestore (admin-only); every change is one server step (functions/trade.js), which also emails the shop.
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Clock3, Pause, ReceiptText, Store, type LucideIcon } from "lucide-react";
import toast from "react-hot-toast";
import { dayWords } from "./orderPage";
import { DEFAULT_TRADE_TERMS, openTradeInvoice, tradeInvoiceOverdue } from "../../shared/tradeOrder";
import { shopDayKey } from "../lib/shopDay";
import { orderedCountries, parsePinned } from "../features/site/countryPicker";
import { postalCodeOptional } from "../features/site/checkoutDetails";
import { regionsFor } from "../features/site/postalRegion";
import { adminApi } from "./api";
import { getOrdersCached, ordersComplete, peekOrders } from "./ordersCache";
import { plainError } from "./plainError";
import {
  DataTable, Dialog, EmptyState, ErrorState, GhostButton, LoadingState, PrimaryButton, SecondaryButton, SectionCard, SelectField, StatusBadge, TextField,
  useConfirm, type Column,
} from "./riso/components";
import { Avatar } from "./riso/bento";
import { addressLine, askingShops, payWords, placeOf, shopsIn, siteHref, termsForm, termsFrom, tradeShops, type TermsForm, type TradeFilter, type TradeShop } from "./tradeShops";

/** The page's "Add a shop" button sits in the shell's header. */
export const ADD_BOOKSHOP_EVENT = "lm:add-bookshop";
const money = (n: number) => `CA$${n.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const orderDay = (o: any) => shopDayKey(Date.parse(o.createdAt) || 0);
const agoWords = (iso: string) => {
  const day = shopDayKey(Date.parse(iso) || 0);
  return day === shopDayKey(Date.now()) ? "Today" : day === shopDayKey(Date.now() - 864e5) ? "Yesterday" : dayWords(day);
};

const TILES: { id: TradeFilter; label: string; icon: LucideIcon; tint: string }[] = [
  { id: "asked", label: "Asking for access", icon: Clock3, tint: "apricot" }, { id: "approved", label: "Approved", icon: Store, tint: "mint" },
  { id: "owing", label: "Owed to you", icon: ReceiptText, tint: "sky" }, { id: "paused", label: "Paused", icon: Pause, tint: "lilac" },
];

export function Bookshops({ onChanged }: { /** The menu's count of waiting requests may have changed. */ onChanged?: () => void }) {
  const [accounts, setAccounts] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[] | null>(() => (ordersComplete() ? peekOrders() : null));
  const [failed, setFailed] = useState("");
  const [filter, setFilter] = useState<TradeFilter | null>(null);
  const [openEmail, setOpenEmail] = useState("");
  const [approving, setApproving] = useState<TradeShop | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState("");
  const [ask, confirmNode] = useConfirm();

  const load = async () => {
    setFailed("");
    try {
      const [shops, all] = await Promise.all([adminApi.getTradeAccounts(), getOrdersCached({ scope: "all" })]);
      setAccounts(shops); setOrders(all);
    } catch (err) { console.error("Bookshops failed to load:", err); setFailed(plainError(err, "Try again in a moment.")); }
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    const add = () => setAdding(true);
    window.addEventListener(ADD_BOOKSHOP_EVENT, add);
    return () => window.removeEventListener(ADD_BOOKSHOP_EVENT, add);
  }, []);

  const today = shopDayKey(Date.now());
  const shops = useMemo(() => tradeShops(accounts || [], orders || [], today), [accounts, orders, today]);
  const asking = askingShops(shops), shown = shopsIn(shops, filter);
  const open = shops.find((s) => s.email === openEmail) || null;
  const owed = shops.reduce((n, s) => n + s.owed, 0), invoices = shops.reduce((n, s) => n + s.openInvoices, 0);
  const paused = shops.filter((s) => s.status === "paused" || s.status === "declined").length;

  /** One change on the server. True once it is saved. */
  const run = async (step: string, body: Record<string, unknown>, done: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(`${step}:${body.email}`);
    try {
      const { account, emailed } = await adminApi.tradeAdmin(step, body);
      setAccounts((list) => [...(list || []).filter((a) => String(a.email || a.id).toLowerCase() !== account.email), account]);
      onChanged?.();
      if (emailed === false) toast(`${done} The email to them didn't go out, so please write to them yourself.`, { icon: "!", duration: 9000 });
      else toast.success(done);
      return true;
    } catch (err) { console.error(`Bookshops ${step} failed:`, err); toast.error(plainError(err, "That didn't save. Please try again.")); return false; }
    finally { setBusy(""); }
  };
  const decline = async (s: TradeShop) => {
    if (await ask({ title: `Decline ${s.shop}?`, message: "They get a short, polite email. You can still approve them later.", confirmLabel: "Decline and email them" })) await run("decline", { email: s.email }, `${s.shop} was declined.`);
  };

  if (failed && !accounts) return <ErrorState title="Your bookshops could not be loaded" description={failed} onRetry={() => void load()} />;
  if (!accounts || !orders) return <LoadingState label="Loading bookshops…" />;

  const tile = {
    asked: { value: String(asking.length), note: "Waiting for your yes", on: asking.length > 0 },
    approved: { value: String(shops.filter((s) => s.status === "approved").length), note: "Can order now", on: true },
    owing: { value: `CA$${Math.round(owed).toLocaleString("en-CA")}`, note: invoices ? `${invoices} open invoice${invoices === 1 ? "" : "s"}` : "No open invoices", on: owed > 0 },
    paused: { value: String(paused), note: "Can't order", on: paused > 0 },
  };
  const columns: Column<TradeShop>[] = [
    { key: "shop", header: "Shop", lead: true, render: (s) => (
      <div className="cb-person"><Avatar name={s.shop} /><div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
        <button type="button" className="rp-row-link" onClick={() => setOpenEmail(s.email)}>{s.shop}</button>
        <div className="rp-hint">{placeOf(s.address)}</div>
      </div></div>
    ) },
    { key: "discount", header: "Discount", render: (s) => (s.status === "declined" ? "—" : `${s.percent}%`) },
    { key: "pays", header: "Pays by", render: (s) => (s.status === "declined" ? "—" : <span style={{ whiteSpace: "nowrap" }}>{payWords(s)}</span>) },
    { key: "orders", header: "Orders placed", numeric: true, render: (s) => s.orders.length },
    { key: "spent", header: "Total spent", numeric: true, render: (s) => money(s.spent) },
    { key: "now", header: "Now", render: (s) => <Now shop={s} /> },
  ];

  return (
    <div className="rp-stack">
      <div className="cu-tiles" role="group" aria-label="Bookshops">
        {TILES.map((t) => (
          <button key={t.id} type="button" className="cu-tile" data-tint={tile[t.id].on ? t.tint : undefined} aria-pressed={filter === t.id} onClick={() => setFilter(filter === t.id ? null : t.id)}>
            <span className="cb-tile-icon" aria-hidden="true"><t.icon size={18} /></span>
            <span className="cu-tile-label">{t.label}</span>
            <span className="cu-tile-value">{tile[t.id].value}</span>
            <span className="cu-tile-note">{tile[t.id].note}</span>
          </button>
        ))}
      </div>

      {(asking.length > 0 || filter === "asked") && (!filter || filter === "asked") && (
        <SectionCard flush collapsible={false} mark={null} title="Asking for access">
          {asking.length ? <ul className="bs-asks">
            {asking.map((s) => (
              <li key={s.email}>
                <Avatar name={s.shop} />
                <div className="bs-ask-who"><b>{s.shop}</b><span className="rp-hint">{[s.contact, placeOf(s.address), s.website, agoWords(s.askedAt)].filter(Boolean).join(" · ")}</span></div>
                <div className="bs-ask-do">
                  <GhostButton disabled={!!busy} onClick={() => void decline(s)} aria-label={`Decline ${s.shop}`}>Decline</GhostButton>
                  <PrimaryButton disabled={!!busy} onClick={() => setApproving(s)} aria-label={`Approve ${s.shop}`}>Approve</PrimaryButton>
                </div>
              </li>
            ))}
          </ul> : <EmptyState inline title="Nobody is waiting" description="New requests from your Bookshops page land here." />}
        </SectionCard>
      )}

      {filter !== "asked" && (
        <SectionCard flush collapsible={false} mark={null} title={filter ? TILES.find((t) => t.id === filter)!.label : "Your shops"}
          description={filter ? undefined : "New shops get 40% off and pay by card, unless you choose otherwise."}>
          <DataTable caption="Bookshops" columns={columns} rows={shown} rowKey={(s) => s.email} onRowClick={(s) => setOpenEmail(s.email)}
            empty={filter ? <EmptyState title={filter === "owing" ? "Nobody owes you" : filter === "paused" ? "No paused shops" : "No approved shops yet"} action={<SecondaryButton onClick={() => setFilter(null)}>Show every shop</SecondaryButton>} />
              : <EmptyState title="No bookshops yet" description="Shops ask from the Bookshops link at the bottom of your website. You can also add one yourself."
                  action={<><SecondaryButton onClick={() => setAdding(true)}>Add a shop</SecondaryButton><a className="rp-btn rp-btn-ghost" href={`${import.meta.env.BASE_URL}trade`} target="_blank" rel="noreferrer">See the page</a></>} />} />
        </SectionCard>
      )}

      {approving && <ApproveDialog shop={approving} busy={!!busy} onClose={() => setApproving(null)}
        onApprove={async (terms) => { if (await run("approve", { email: approving.email, terms }, `${approving.shop} can order now.`)) setApproving(null); }} />}
      {adding && <AddDialog busy={!!busy} onClose={() => setAdding(false)}
        onAdd={async (body, shop) => { if (await run("add", body, `${shop} can order now.`)) setAdding(false); }} />}
      {open && <ShopDialog key={open.email} shop={open} today={today} busy={!!busy} onClose={() => setOpenEmail("")}
        onTerms={(terms) => run("terms", { email: open.email, terms }, "Saved. It applies from their next order.")}
        onPause={async () => { if (await ask({ title: `Pause ${open.shop}?`, message: "They can't order until you resume them. Orders and invoices already placed stay as they are.", confirmLabel: "Pause" })) await run("pause", { email: open.email }, `${open.shop} is paused.`); }}
        onResume={() => void run("resume", { email: open.email }, `${open.shop} can order again.`)}
        onApprove={() => { setApproving(open); setOpenEmail(""); }} />}
      {confirmNode}
    </div>
  );
}

function Now({ shop: s }: { shop: TradeShop }) {
  const badges = <>
    {s.status === "paused" && <StatusBadge tone="neutral">Paused</StatusBadge>}
    {s.status === "declined" && <StatusBadge tone="neutral">Declined</StatusBadge>}
    {s.late > 0 ? <StatusBadge tone="danger">{money(s.late)} late</StatusBadge> : s.owed > 0 ? <StatusBadge tone="warning">Owes {money(s.owed)}</StatusBadge>
      : s.status === "approved" ? <StatusBadge tone="success">Nothing owed</StatusBadge> : null}
  </>;
  return <span className="bs-now">{badges}</span>;
}

/** One row of choices, like the switch in the approved design. */
function Choices<T extends string>({ label, value, options, onChange, children }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; children?: ReactNode }) {
  const id = useId();
  const move = (e: React.KeyboardEvent) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const next = (options.findIndex(([v]) => v === value) + by + options.length) % options.length;
    onChange(options[next][0]);
    (e.currentTarget.children[next] as HTMLElement)?.focus();
  };
  return (
    <div className="rp-field">
      <span className="rp-label" id={id}>{label}</span>
      <div role="radiogroup" aria-labelledby={id} className="bs-seg" onKeyDown={move}>
        {options.map(([v, words]) => <button key={v} type="button" role="radio" aria-checked={value === v} tabIndex={value === v ? 0 : -1} onClick={() => onChange(v)}>{words}</button>)}
      </div>
      {children}
    </div>
  );
}

function TermsFields({ form, onChange, problem }: { form: TermsForm; onChange: (f: TermsForm) => void; problem: "" | "percent" | "days" }) {
  return <>
    <Choices label="Their discount" value={form.percent} options={[["40", "40%"], ["45", "45%"], ["50", "50%"], ["other", "Other"]]} onChange={(percent) => onChange({ ...form, percent })}>
      {form.percent === "other" && <TextField label="Discount in percent" hideLabel inputMode="decimal" placeholder="For example 42" value={form.percentText} onChange={(e) => onChange({ ...form, percentText: e.target.value })}
        error={problem === "percent" ? "Type a number from 1 to 70." : undefined} />}
    </Choices>
    <Choices label="How they pay" value={form.pay} options={[["card", "Card"], ["invoice30", "Invoice, 30 days"], ["other", "Other"]]} onChange={(pay) => onChange({ ...form, pay })}>
      {form.pay === "other" && <TextField label="Invoice, days to pay" inputMode="numeric" placeholder="For example 60" value={form.daysText} onChange={(e) => onChange({ ...form, daysText: e.target.value })}
        error={problem === "days" ? "Type a number of days from 1 to 120." : undefined} />}
      <span className="rp-hint">A shop on invoice can always pick card instead.</span>
    </Choices>
  </>;
}

/** The terms boxes, and what is wrong with them once the owner has pressed the button. */
function useTerms(start: Parameters<typeof termsForm>[0]) {
  const [form, setForm] = useState(() => termsForm(start));
  const [pressed, setPressed] = useState(false);
  const result = termsFrom(form);
  return {
    form, setForm, problem: pressed && "problem" in result ? result.problem : "" as const,
    /** The chosen terms; null (and the box marked) when one isn't right. */
    read: () => { setPressed(true); return "terms" in result ? result.terms : null; },
    changed: JSON.stringify(form) !== JSON.stringify(termsForm(start)),
  };
}

function Details({ shop: s, email }: { shop: TradeShop; email?: boolean }) {
  const link = siteHref(s.website);
  const last = [s.website && (link ? <a key="w" href={link} target="_blank" rel="noreferrer noopener">{s.website}</a> : <span key="w">{s.website}</span>), s.taxNumber && <span key="t">Tax number {s.taxNumber}</span>].filter(Boolean);
  return (
    <address className="bs-details">
      <b>{s.contact || s.shop}</b>
      {(email || !last.length) && <a href={`mailto:${s.email}`}>{s.email}</a>}
      <span>{addressLine(s.address)}</span>
      {last.length > 0 && <span className="bs-dots">{last}</span>}
    </address>
  );
}

function ApproveDialog({ shop, busy, onClose, onApprove }: { shop: TradeShop; busy: boolean; onClose: () => void; onApprove: (terms: unknown) => void }) {
  const terms = useTerms(DEFAULT_TRADE_TERMS);
  return (
    <Dialog open onClose={onClose} title={`Approve ${shop.shop}`} description="They get an email saying they can order."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={() => { const chosen = terms.read(); if (chosen) onApprove(chosen); }}>{busy ? "Approving…" : "Approve and email them"}</PrimaryButton></>}>
      <div className="rp-stack bs-form">
        <Details shop={shop} email />
        <TermsFields form={terms.form} onChange={terms.setForm} problem={terms.problem} />
      </div>
    </Dialog>
  );
}

function ShopDialog({ shop: s, today, busy, onClose, onTerms, onPause, onResume, onApprove }: {
  shop: TradeShop; today: string; busy: boolean; onClose: () => void; onTerms: (terms: unknown) => Promise<boolean>; onPause: () => void; onResume: () => void; onApprove: () => void;
}) {
  const terms = useTerms(s);
  const state = (o: any) => tradeInvoiceOverdue(o, today) ? <StatusBadge tone="danger">Was due {dayWords(o.tradeInvoice.dueAt)}</StatusBadge>
    : openTradeInvoice(o) ? <StatusBadge tone="warning">Due {dayWords(o.tradeInvoice.dueAt)}</StatusBadge>
    : o.paymentStatus === "refunded" ? <StatusBadge tone="neutral">Refunded</StatusBadge> : <StatusBadge tone="success">Paid</StatusBadge>;
  return (
    <Dialog open size="lg" lead={<Avatar name={s.shop} size="lg" />} title={s.shop} description={placeOf(s.address)} onClose={onClose}
      footerStart={s.status === "approved" ? <SecondaryButton disabled={busy} onClick={onPause}>Pause</SecondaryButton> : undefined}
      footer={s.status === "declined" ? <PrimaryButton disabled={busy} onClick={onApprove}>Approve</PrimaryButton> : <>
        {s.status === "paused" && <SecondaryButton disabled={busy} onClick={onResume}>Let them order again</SecondaryButton>}
        <PrimaryButton disabled={busy || !terms.changed} onClick={() => { const chosen = terms.read(); if (chosen) void onTerms(chosen); }}>{busy ? "Saving…" : "Save changes"}</PrimaryButton>
      </>}>
      <div className="rp-stack bs-form">
        <dl className="cb-facts">
          <div data-tint={s.late ? "alert" : s.owed ? "apricot" : "mint"}><dt>{s.late ? "Owes, some of it late" : "Owes you"}</dt><dd>{money(s.owed)}</dd></div>
          <div data-tint="sky"><dt>Total spent</dt><dd>{money(s.spent)}</dd></div>
          <div data-tint="lilac"><dt>Orders</dt><dd>{s.orders.length}</dd></div>
        </dl>
        <Details shop={s} email />
        {s.status !== "declined" && <TermsFields form={terms.form} onChange={terms.setForm} problem={terms.problem} />}
        {s.orders.length > 0 && <div className="rp-field"><span className="rp-label">Orders</span>
          <ul className="bs-orders">
            {s.orders.map((o) => (
              <li key={o.id}><a href={`#orders/${encodeURIComponent(o.id)}`} onClick={onClose}><b className="rp-mono">{o.orderId || o.id}</b><span className="rp-hint">{dayWords(orderDay(o))}{o.trade?.po ? ` · Their number ${o.trade.po}` : ""}</span></a>
                <span className="bs-order-end">{money(Number(o.total) || 0)}{state(o)}</span></li>
            ))}
          </ul></div>}
      </div>
    </Dialog>
  );
}

const EMPTY = { shop: "", contact: "", email: "", country: "Canada", street: "", unit: "", city: "", state: "", zip: "", website: "", taxNumber: "" };
const COUNTRIES = orderedCountries(parsePinned(null));

function AddDialog({ busy, onClose, onAdd }: { busy: boolean; onClose: () => void; onAdd: (body: Record<string, unknown>, shop: string) => void }) {
  const [f, setF] = useState(EMPTY);
  const [pressed, setPressed] = useState(false);
  const terms = useTerms(DEFAULT_TRADE_TERMS);
  const regions = regionsFor(f.country), zipOptional = postalCodeOptional(f.country);
  const problems: Partial<Record<keyof typeof EMPTY, string>> = {
    ...(!f.shop.trim() && { shop: "Type the shop's name." }), ...(!f.contact.trim() && { contact: "Type a name to write to." }),
    ...(!/^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(f.email.trim()) && { email: "Type the email they sign in with." }),
    ...(!f.street.trim() && { street: "Type the street address." }), ...(!f.city.trim() && { city: "Type the city." }),
    ...(regions && !f.state && { state: "Choose one." }), ...(!zipOptional && !f.zip.trim() && { zip: "Type the postal code." }),
  };
  const box = (field: keyof typeof EMPTY, label: string, extra: Record<string, unknown> = {}) => (
    <TextField label={label} value={f[field]} onChange={(e) => setF({ ...f, [field]: e.target.value })} error={pressed ? problems[field] : undefined} autoComplete="off" {...extra} />
  );
  const add = () => {
    setPressed(true);
    const chosen = terms.read();
    if (Object.keys(problems).length || !chosen) return;
    const { shop, contact, email, website, taxNumber, ...address } = f;
    onAdd({ email: email.trim(), terms: chosen, details: { shop, contact, website, taxNumber, address } }, shop.trim());
  };
  return (
    <Dialog open size="lg" onClose={onClose} title="Add a shop" description="They get an email saying they can order."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={add}>{busy ? "Adding…" : "Add and email them"}</PrimaryButton></>}>
      <div className="rp-stack bs-form">
        <div className="bs-two">
          {box("shop", "Shop name", { maxLength: 120 })}{box("contact", "Contact name", { maxLength: 120 })}
          <div className="bs-wide">{box("email", "Email they sign in with", { type: "email", maxLength: 254 })}</div>
          {box("street", "Street address")}{box("unit", "Unit or floor (optional)", { maxLength: 80 })}
          {box("city", "City")}
          {regions ? <SelectField label="Province or state" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} error={pressed ? problems.state : undefined}>
            <option value="">Choose…</option>{regions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </SelectField> : box("state", "Region (optional)")}
          {box("zip", zipOptional ? "Postal code (optional)" : "Postal code", { maxLength: 20 })}
          <SelectField label="Country" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value, state: "" })}>
            {[...COUNTRIES.pinned, ...COUNTRIES.rest].map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
          </SelectField>
          {box("website", "Website or Instagram (optional)")}{box("taxNumber", "Tax number (optional)", { maxLength: 60 })}
        </div>
        <TermsFields form={terms.form} onChange={terms.setForm} problem={terms.problem} />
      </div>
    </Dialog>
  );
}
