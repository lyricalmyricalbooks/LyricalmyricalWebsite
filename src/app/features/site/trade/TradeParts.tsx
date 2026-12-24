// Small pieces the trade page's screens share.
import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { AddressField, Field, LabelsAbove, RegionField } from "../CheckoutFields";
import { CountryField } from "../CountryField";
import { applySuggestion } from "../addressSuggest";
import { parsePinned } from "../countryPicker";
import { FIELD_MAX } from "../fieldLimits";
import { postalCodeOptional } from "../checkoutDetails";
import { regionsFor } from "../postalRegion";
import type { TradeDelivery } from "../../../../shared/localFulfillment";
import { trackLink } from "../orderStatus";
import { bookKey, cad, dayWords, orderWords, type AddressField as AddressBox, type TradeAddress, type TradeBook, type TradeOrderRow, type TradeQuote } from "./tradePage";

export type Copy = (key: string, vars?: Record<string, string | number>) => string;

export function ActionButton({ busy, busyText, children, line, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; busyText?: string; line?: boolean }) {
  return (
    <button type="button" {...rest} disabled={busy || rest.disabled} aria-busy={busy || undefined} className={`tr-btn${line ? " tr-btn-line" : ""}`}>
      {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
      {busy && busyText ? busyText : children}
    </button>
  );
}

export const Problem = ({ children }: { children: ReactNode }) => children ? <p role="alert" className="tr-error">{children}</p> : null;

/** Heading, the line under it and the links on the right. */
export function PageTop({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="tr-top">
      <div><h1 className="tr-h1">{title}</h1>{note && <p className="tr-muted">{note}</p>}</div>
      {children && <div className="tr-links">{children}</div>}
    </div>
  );
}

export const booksWord = (c: Copy, copies: number) => copies === 1 ? c("tradeCountOne") : c("tradeCountMany", { count: copies });

export function AddressFields({ c, design, value, onChange, problems }: {
  c: Copy; design: any; value: TradeAddress; onChange: (next: (a: TradeAddress) => TradeAddress) => void; problems: AddressBox[];
}) {
  const set = (field: keyof TradeAddress) => (v: string) => onChange(a => ({ ...a, [field]: v }));
  const error = (field: AddressBox) => problems.includes(field) ? c(`tradeError_${field}`) : undefined;
  const regions = regionsFor(value.country);
  return (
    <LabelsAbove.Provider value={true}>
      <CountryField stacked label={c("tradeCountry")} id="trade-country" error={error("country")} value={value.country}
        pinnedCodes={parsePinned(design?.checkoutPinnedCountries || undefined)} showFlags={!design?.hideCountryFlags}
        words={{ search: c("coCountrySearch"), popular: c("coCountryPopular"), all: c("coCountryAll"), none: q => c("coCountryNone", { query: q }) }}
        onChange={v => onChange(a => ({ ...a, country: v, state: v === a.country ? a.state : "" }))} />
      {design?.hideAddressSuggestions
        ? <Field id="trade-street" label={c("tradeStreet")} maxLength={200} value={value.street} onChange={set("street")} autoComplete="address-line1" required error={error("street")} />
        : <AddressField id="trade-street" label={c("tradeStreet")} maxLength={200} value={value.street} country={value.country} state={value.state} error={error("street")}
            listLabel={c("coAddressSuggestions")} attribution={c("coAddressAttribution")} googleAttribution={c("coAddressAttributionGoogle")}
            onChange={set("street")} onPick={s => onChange(a => ({ ...a, ...applySuggestion(a, s, { unitField: true }) }))} />}
      <Field id="trade-unit" label={c("tradeUnit")} maxLength={80} value={value.unit} onChange={set("unit")} autoComplete="address-line2" />
      <div className="tr-two tr-two-names">
        <Field id="trade-city" label={c("tradeCity")} maxLength={FIELD_MAX.city} value={value.city} onChange={set("city")} autoComplete="address-level2" required error={error("city")} />
        <Field id="trade-zip" label={c("tradeZip")} maxLength={20} value={value.zip} onChange={set("zip")} autoComplete="postal-code" required={!postalCodeOptional(value.country)} error={error("zip")} />
      </div>
      {regions
        ? <RegionField id="trade-state" label={c("tradeState")} choose={c("coStateChoose")} regions={regions} value={value.state} onChange={set("state")} error={error("state")} />
        : <Field id="trade-state" label={c("tradeState")} maxLength={FIELD_MAX.state} value={value.state} onChange={set("state")} autoComplete="address-level1" error={error("state")} />}
    </LabelsAbove.Provider>
  );
}

/** Lines, shipping, tax and total. `lines` lists each book (Check your order); without it only the count shows. */
export function OrderTotals({ c, copies, subtotal, quote, working, city, delivery, lines }: {
  c: Copy; copies: number; subtotal: number; quote: TradeQuote | null; working: boolean; city: string; /** Not shipped: picked up or dropped off. */ delivery?: TradeDelivery["method"];
  lines?: { book: { id: string; variantId: string | null; title: string; edition: string }; copies: number; total: number }[];
}) {
  const wait = <span className="tr-muted">{working ? c("tradeWorking") : ""}</span>;
  return (
    <dl className="tr-lines" translate="no">
      {lines
        ? lines.map(l => <div key={bookKey(l.book)} className="tr-line"><dt>{l.copies} × {l.book.title}{l.book.edition ? `, ${l.book.edition}` : ""}</dt><dd>{cad(l.total)}</dd></div>)
        : <div className="tr-line"><dt className="tr-muted">{booksWord(c, copies)}</dt><dd>{cad(subtotal)}</dd></div>}
      {quote && <div className="tr-line"><dt className="tr-muted">{delivery ? c(delivery === "pickup" ? "tradeSumPickup" : "tradeSumDropoff") : c("tradeShippingTo", { city })}</dt><dd>{quote.shipping > 0 ? cad(quote.shipping) : c("tradeFree")}</dd></div>}
      {quote && quote.tax > 0 && <div className="tr-line"><dt className="tr-muted">{c("tradeTaxLine")}</dt><dd>{cad(quote.tax)}</dd></div>}
      <div className="tr-line tr-sum" aria-live="polite"><dt>{c("tradeTotal")}</dt><dd>{quote ? cad(quote.total) : wait}</dd></div>
    </dl>
  );
}

/** The shop's past orders; each opens its own order page. */
export function OrderList({ c, orders, books, onAgain }: { c: Copy; orders: TradeOrderRow[]; books: TradeBook[]; onAgain: (order: TradeOrderRow) => void }) {
  if (!orders.length) return <p className="tr-muted">{c("tradeOrdersNone")}</p>;
  const today = new Date().toLocaleDateString("en-CA");
  return (
    <ul className="tr-orders">
      {orders.map(o => {
        const words = orderWords(o, today);
        const inner = <>
          <span><b>{o.po || o.id}</b><span className="tr-muted">{[dayWords(o.createdAt), booksWord(c, o.copies)].join(" · ")}</span></span>
          <span className="tr-num"><span translate="no">{cad(o.total)}</span>
            <span className={words.money === "tradeInvoiceLate" ? "tr-late" : "tr-muted"}>{[c(words.status), words.money && c(words.money, { date: dayWords(o.dueAt) })].filter(Boolean).join(" · ")}</span></span>
        </>;
        return <li key={o.id} className="tr-past">{o.key ? <a className="tr-order" href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}${trackLink({ id: o.id, trackingKey: o.key })}`}>{inner}</a> : <div className="tr-order">{inner}</div>}
          {o.lines?.some(l => books.some(b => bookKey(b) === bookKey(l))) && <button type="button" className="tr-link" aria-label={`${c("tradeAgain")}: ${o.po || o.id}`} onClick={() => onAgain(o)}>{c("tradeAgain")}</button>}</li>;
      })}
    </ul>
  );
}
