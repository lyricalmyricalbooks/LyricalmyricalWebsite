// The order list: every book for sale with the shop's own price, and how many copies it wants.
import { useMemo, useState } from "react";
import type { TradeDelivery } from "../../../../shared/localFulfillment";
import { smallPhotoUrl } from "../photoSources";
import { regionProps } from "../storefrontRegions";
import { bagLines, bookKey, cad, matchBooks, mostCopies, setCopies, type TradeAccount, type TradeBag, type TradeBook, type TradeQuote } from "./tradePage";
import { ActionButton, booksWord, OrderTotals, PageTop, Problem, type Copy } from "./TradeParts";

// A short list needs no search box.
const SEARCH_FROM = 12;

function Copies({ c, book, copies, onChange }: { c: Copy; book: TradeBook; copies: number; onChange: (n: number) => void }) {
  const name = book.edition ? `${book.title}, ${book.edition}` : book.title;
  return (
    <div className="tr-step" data-on={copies > 0} role="group" aria-label={c("tradeCopiesOf", { title: name })}>
      <button type="button" aria-label={c("tradeFewer", { title: name })} disabled={copies < 1} onClick={() => onChange(copies - 1)}>−</button>
      <input aria-label={c("tradeCopiesOf", { title: name })} inputMode="numeric" autoComplete="off" value={String(copies)}
        onFocus={e => e.currentTarget.select()} onChange={e => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 3)))} />
      <button type="button" aria-label={c("tradeMore", { title: name })} disabled={copies >= mostCopies(book)} onClick={() => onChange(copies + 1)}>+</button>
    </div>
  );
}

export function TradeList({ c, large, account, bag, city, delivery, notice, onBag, quote, working, problem, onContinue, onOrders, onSignOut }: {
  c: Copy; /** Covers drawn larger than the plain list's. */ large?: boolean; account: TradeAccount; bag: TradeBag; city: string; /** What "Order again" just put in the order. */ notice: string; delivery?: TradeDelivery["method"]; onBag: (next: (bag: TradeBag) => TradeBag) => void; quote: TradeQuote | null; working: boolean; problem: string;
  onContinue: () => void; onOrders: () => void; onSignOut: () => void;
}) {
  const [query, setQuery] = useState("");
  const books = account.books || [];
  const shown = useMemo(() => matchBooks(books, query), [books, query]);
  const lines = bagLines(bag, books);
  const copies = lines.reduce((n, l) => n + l.copies, 0);
  const subtotal = lines.reduce((n, l) => n + l.total, 0);
  const total = quote && !working ? cad(quote.total) : cad(subtotal);
  return (
    <>
      <PageTop title={c("tradeListTitle")} note={c("tradeListTerms", { shop: account.shop || "", percent: account.percent ?? "" })}>
        {!!account.orders?.length && <button type="button" className="tr-link" onClick={onOrders}>{c("tradePast")}</button>}
        <button type="button" className="tr-link" onClick={onSignOut}>{c("tradeSignOut")}</button>
      </PageTop>
      <div className="tr-grid tr-list">
        <div {...regionProps("tradeBooks")}>
          {notice && <p role="status" className="tr-note">{notice}</p>}
          {books.length >= SEARCH_FROM && <div className="tr-find fm-co-field"><input type="search" className="fm-co-input" aria-label={c("tradeSearch")} placeholder={c("tradeSearch")} value={query} onChange={e => setQuery(e.target.value)} /></div>}
          {!books.length ? <p>{c("tradeNoBooks")}</p> : <>
            <div className="tr-head" aria-hidden="true">
              <span /><span>{c("tradeColBook")}</span><span className="tr-num">{c("tradeColFull")}</span><span className="tr-num">{c("tradeColYours")}</span>
              <span className="tr-num tr-left">{c("tradeColAvailable")}</span><span className="tr-mid">{c("tradeColCopies")}</span><span className="tr-num">{c("tradeColTotal")}</span>
            </div>
            {!shown.length && <p style={{ padding: "18px 0" }}>{c("tradeNoMatch", { query: query.trim() })}</p>}
            <ul className="tr-rows">
              {shown.map(b => {
                const n = bag[bookKey(b)] || 0;
                const left = b.available == null ? c("tradeInStock") : c("tradePhoneLeft", { count: b.available });
                return (
                  <li key={bookKey(b)} className="tr-row">
                    <span className="tr-pic">{b.photo ? <img className="tr-cover" src={smallPhotoUrl(b.photo, large ? 480 : 160)} alt="" width={64} height={64} loading="lazy" /> : <span className="tr-cover" />}</span>
                    <div className="tr-name">
                      <span className="tr-title">{b.title}</span>
                      <span className="tr-muted tr-small">{[b.author, b.edition || b.format].filter(Boolean).join(" · ")}</span>
                      <div className="tr-muted tr-small">{b.isbn ? c("tradeIsbn", { isbn: b.isbn }) : c("tradeNoIsbn")}<span className="tr-stock">{left}</span></div>
                    </div>
                    <span className="tr-num tr-muted tr-full" translate="no">{cad(b.fullPrice)}</span>
                    <span className="tr-num tr-yours" translate="no">{cad(b.price)}<span className="tr-phone">{c("tradePhoneFull", { price: b.fullPrice.toFixed(2) })} · {left}</span></span>
                    <span className="tr-num tr-left">{b.available ?? c("tradeInStock")}</span>
                    <Copies c={c} book={b} copies={n} onChange={copies => onBag(bag => setCopies(bag, b, copies))} />
                    <span className="tr-num tr-sumcell" translate="no">{n ? cad(b.price * n) : ""}</span>
                  </li>
                );
              })}
            </ul>
          </>}
          <Problem>{problem}</Problem>
        </div>
        {!!books.length && <aside {...regionProps("tradeSummary")} className="tr-box tr-side">
          <h2 className="tr-h2">{c("tradeYourOrder")}</h2>
          {copies ? <OrderTotals c={c} copies={copies} subtotal={subtotal} quote={quote} working={working} city={city} delivery={delivery} />
            : <p className="tr-muted" style={{ margin: "12px 0 0" }}>{c("tradeEmptyOrder")}</p>}
          <ActionButton disabled={!copies} onClick={onContinue}>{c("tradeContinue")}</ActionButton>
        </aside>}
      </div>
      {!!books.length && <div className="tr-bar">
        <div>{copies ? <><b translate="no">{total}</b><span className="tr-muted tr-small">{booksWord(c, copies)}</span></> : <span className="tr-muted tr-small">{c("tradeEmptyOrder")}</span>}</div>
        <ActionButton disabled={!copies} onClick={onContinue}>{c("tradeContinue")}</ActionButton>
      </div>}
    </>
  );
}
