// Check your order: where it goes, how it is paid, and the button that places it.
// Paying by card uses the shop's own card form. The server prices the order and the payment; only Stripe's signed
// message marks it paid. A retry with nothing changed is the same order (requestId), so it can't be charged twice.
import { useEffect, useRef, useState } from "react";
import { Field, LabelsAbove } from "../CheckoutFields";
import { CARD_ATTEMPT_REUSE_MS, intentIdOf, paymentSettled } from "../cardAttempt";
import { StripeCardForm, type StripeCardFormHandle } from "../StripeCardForm";
import { createCheckoutSubmission, isStripePublishableKey, onPageRestored } from "../stripeLifecycle";
import { regionProps } from "../storefrontRegions";
import { rememberOrderAccess } from "../../../lib/orderAccessClient";
import type { TradeDelivery } from "../../../../shared/localFulfillment";
import { tradeApi, TradeApiError } from "./tradeApi";
import { addressLines, addressProblems, attemptKey, bagItems, bagLines, cad, dayWords, EMPTY_ADDRESS, errorKey, placeLine,
  type TradeAccount, type TradeAddress, type TradeBag, type TradePlaced, type TradeQuote, type TradeReceipt } from "./tradePage";
import { ActionButton, AddressFields, booksWord, OrderTotals, PageTop, Problem, type Copy } from "./TradeParts";

/** The order a repeated press belongs to: same books, address, order number and way to pay. */
type Attempt = { key: string; requestId: string; placed?: TradePlaced; intent?: { clientSecret: string; amount: number; currency: string; at: number } };

export function TradeCheck({ c, design, payments, account, bag, address, onAddress, deliveries, delivery, onDelivery, quote, working, quoteProblem, preview, onBack, onPlaced, onLeaving, onStale }: {
  c: Copy; design: any; payments: any; account: TradeAccount; bag: TradeBag; address: TradeAddress; onAddress: (a: TradeAddress) => void;
  /** Pickup places and drop-off open to this shop, and the one chosen (none = shipped). */
  deliveries: TradeDelivery[]; delivery: TradeDelivery | null; onDelivery: (id: string) => void;
  quote: TradeQuote | null; working: boolean; quoteProblem: string; preview: boolean;
  onBack: () => void; onPlaced: (receipt: TradeReceipt, settled: boolean) => void;
  /** Just before the card is confirmed: some banks open their own page, so the receipt is kept for the way back. */
  onLeaving: (receipt: TradeReceipt) => void;
  /** Stock, price or the account changed: read the list again, keeping the bag. */
  onStale: () => void;
}) {
  const books = account.books || [];
  const lines = bagLines(bag, books);
  const copies = lines.reduce((n, l) => n + l.copies, 0);
  const canInvoice = account.pay === "invoice";
  const [pay, setPay] = useState<"card" | "invoice">(canInvoice ? "invoice" : "card");
  const [po, setPo] = useState("");
  const [draft, setDraft] = useState<TradeAddress | null>(() => addressProblems(address).length ? { ...EMPTY_ADDRESS, ...address } : null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [formTry, setFormTry] = useState(0);
  const [formState, setFormState] = useState<"loading" | "ready" | "error">("loading");
  const card = useRef<StripeCardFormHandle>(null);
  const attempt = useRef<Attempt | null>(null);
  const submit = useRef(createCheckoutSubmission());
  useEffect(() => onPageRestored(window, () => { submit.current.reset(); setBusy(false); }), []);

  const publicKey: string = (payments?.testMode ? payments?.stripe?.testPublicKey : payments?.stripe?.publicKey) || "";
  const cardReady = isStripePublishableKey(publicKey, Boolean(payments?.testMode));
  const wrong = draft ? addressProblems(draft) : [];
  const keepAddress = (): boolean => {
    if (!draft) return true;
    setChecked(true);
    if (wrong.length) { document.getElementById(`trade-${wrong[0]}`)?.focus(); return false; }
    onAddress(draft); setDraft(null); setChecked(false);
    return true;
  };

  const place = () => submit.current(async () => {
    if (preview || !quote || working) return false;
    setProblem(""); setBusy(true);
    let leaving = false;
    try { leaving = await run(quote); }
    catch (err) {
      const code = err instanceof TradeApiError ? err.code : "";
      console.error("Trade order failed:", err);
      setProblem(c(errorKey(code)));
      if (["stock", "total_changed", "trade_closed", "sign_in", "delivery"].includes(code)) onStale();
    } finally { if (!leaving) setBusy(false); }
    return leaving;
  });

  async function run(quote: TradeQuote): Promise<boolean> {
    const items = bagItems(bag, books);
    const key = attemptKey({ items, address, delivery: delivery?.id || "ship", po: po.trim(), pay, total: quote.total });
    if (pay === "card") {
      const invalid = card.current ? await card.current.validate() : c("tradeError_card_setup");
      if (invalid) { setProblem(invalid); return false; }
    }
    const last = attempt.current;
    if (last?.key !== key) attempt.current = { key, requestId: crypto.randomUUID() };
    const now = attempt.current!;
    const placed = now.placed ||= await tradeApi.order({ items, address, delivery: delivery?.id || "ship", po: po.trim(), pay, requestId: now.requestId, total: quote.total });
    rememberOrderAccess(placed.orderId, placed.key);
    const receipt: TradeReceipt = { ...placed, copies, delivery: delivery?.method };
    if (pay === "invoice" || placed.paid) { onPlaced(receipt, true); return true; }

    // An older payment may have gone through without its answer reaching this page: ask before making another.
    if (now.intent && Date.now() - now.intent.at > CARD_ATTEMPT_REUSE_MS) {
      if (paymentSettled(await tradeApi.paymentStatus(placed.orderId, placed.key, intentIdOf(now.intent.clientSecret)))) { onPlaced(receipt, true); return true; }
      now.intent = undefined;
    }
    const returnUrl = `${window.location.origin}${import.meta.env.BASE_URL}trade`;
    if (!now.intent) {
      try {
        const made = await tradeApi.payment(placed.orderId, placed.key, returnUrl, last && last !== now ? last.placed?.orderId : undefined);
        const formMode = publicKey.startsWith("pk_live_") ? "live" : "test";
        if (made.stripeMode && made.stripeMode !== formMode) throw new TradeApiError("default");
        // The payment is made from the server's own prices. A different amount is never charged silently.
        if (Math.abs(made.amount - Math.round(quote.total * 100)) > 1) throw new TradeApiError("total_changed");
        now.intent = { clientSecret: made.clientSecret, amount: made.amount, currency: made.currency, at: Date.now() };
      } catch (err) {
        if (err instanceof TradeApiError && err.code === "previous_attempt_paid") { onPlaced({ ...receipt, orderId: err.paidOrderId || receipt.orderId }, true); return true; }
        if (err instanceof TradeApiError && err.code === "payment_in_progress"
          && paymentSettled(await tradeApi.paymentStatus(placed.orderId, placed.key))) { onPlaced(receipt, true); return true; }
        throw err;
      }
    }
    card.current!.setAmount(now.intent.amount, now.intent.currency);
    onLeaving(receipt);
    const result = await card.current!.confirm(now.intent.clientSecret, `${returnUrl}?order_id=${encodeURIComponent(placed.orderId)}`);
    if (result.error) {
      card.current?.releaseAmount();
      // Anything but a refused card may still have gone through: ask before inviting another try.
      if (!["card_error", "validation_error"].includes(result.errorType || "")
        && paymentSettled(await tradeApi.paymentStatus(placed.orderId, placed.key, intentIdOf(now.intent.clientSecret)))) { onPlaced(receipt, true); return true; }
      setProblem(result.error);
      return false;
    }
    onPlaced(receipt, result.status === "succeeded");
    return true;
  }

  const pickup = delivery?.method === "pickup";
  const ways = [{ id: "ship", on: !delivery, name: c("tradeGetShip"), note: c("tradeGetShipNote") },
    ...deliveries.map(d => ({ id: d.id, on: delivery?.id === d.id, name: c(d.method === "pickup" ? "tradeGetPickup" : "tradeGetDropoff"), note: d.method === "pickup" ? placeLine(d, c("tradeFree")) : c("tradeGetDropoffNote") }))];
  const total = quote ? cad(quote.total) : "";
  const canPlace = !!quote && !working && (!draft || pickup) && copies > 0 && (pay === "invoice" || (cardReady && formState === "ready"));
  const cardForm = !cardReady && !preview ? <p role="alert">{c("tradeError_card_setup")}</p> : !preview && (
    <>
      <StripeCardForm key={formTry} ref={card} publishableKey={publicKey} amountCents={Math.round((quote?.total || 0) * 100)} currency="CAD" showExpress={false}
        loadingText={c("coStripeLoading")} errorText={c("coStripeLoadError")} validationText={c("coCardValidationError")} paymentErrorText={c("tradeError_card")} onStateChange={setFormState}
        fontName={design?.font || design?.bodyFont || undefined} fieldBackground="var(--surface)" fieldText="rgb(var(--fg-rgb))" fieldBorder="rgba(var(--fg-rgb), .5)" />
      {formState === "error" && !busy && <button type="button" className="tr-link" onClick={() => { setFormState("loading"); setFormTry(n => n + 1); }}>{c("tradeRetry")}</button>}
    </>
  );
  return (
    <>
      <PageTop title={c("tradeCheckTitle")} note={c("tradeCheckFor", { books: booksWord(c, copies), shop: account.shop || "" })}>
        <button type="button" className="tr-link" disabled={busy} onClick={onBack}>{c("tradeChangeCopies")}</button>
      </PageTop>
      <div className="tr-grid">
        <div {...regionProps("tradeCheck")}>
          {deliveries.length > 0 && <section className="tr-sec">
            <div className="tr-sec-head"><h2 className="tr-h2" id="trade-get">{c("tradeGetTitle")}</h2></div>
            <div role="radiogroup" aria-labelledby="trade-get">
              {ways.map(w => <div key={w.id} className="tr-pay" data-on={w.on}>
                <label className="tr-pay-row"><input type="radio" name="trade-get" checked={w.on} disabled={busy} onChange={() => onDelivery(w.id)} />
                  <span><b>{w.name}</b><span className="tr-muted">{w.note}</span></span></label>
              </div>)}
            </div>
          </section>}
          {!pickup && <section className="tr-sec">
            <div className="tr-sec-head"><h2 className="tr-h2">{c(delivery ? "tradeDropTo" : "tradeShipTo")}</h2>
              {!draft && <button type="button" className="tr-link" disabled={busy} onClick={() => setDraft({ ...EMPTY_ADDRESS, ...address })}>{c("tradeChange")}</button>}</div>
            {draft ? (
              <form className="tr-fields" noValidate onSubmit={e => { e.preventDefault(); keepAddress(); }} style={{ maxWidth: 560 }}>
                <AddressFields c={c} design={design} value={draft} onChange={next => setDraft(d => d && next(d))} problems={checked ? wrong : []} />
                <ActionButton type="submit" line>{c("tradeUseAddress")}</ActionButton>
              </form>
            ) : <p>{[account.shop, ...addressLines(address)].map((line, i) => <span key={i} style={{ display: "block" }}>{line}</span>)}</p>}
          </section>}
          <section className="tr-sec">
            <div className="tr-sec-head"><h2 className="tr-h2" id="trade-pay">{c("tradePayTitle")}</h2></div>
            <div role={canInvoice ? "radiogroup" : undefined} aria-labelledby="trade-pay">
              {canInvoice && <div className="tr-pay" data-on={pay === "invoice"}>
                <label className="tr-pay-row"><input type="radio" name="trade-pay" checked={pay === "invoice"} disabled={busy} onChange={() => setPay("invoice")} />
                  <span><b>{c("tradePayInvoice", { date: dayWords(quote?.dueAt || account.dueAt || "") })}</b><span className="tr-muted">{c(delivery ? "tradePayInvoiceNoteLocal" : "tradePayInvoiceNote", { days: account.days ?? "" })}</span></span></label>
              </div>}
              <div className="tr-pay" data-on={pay === "card"}>
                {canInvoice
                  ? <label className="tr-pay-row"><input type="radio" name="trade-pay" checked={pay === "card"} disabled={busy} onChange={() => setPay("card")} />
                      <span><b>{c("tradePayCard")}</b><span className="tr-muted">{total && c("tradePayCardNote", { total })}</span></span></label>
                  : <div className="tr-pay-row" style={{ cursor: "default", paddingBottom: 12 }}><span><b>{c("tradePayCard")}</b></span></div>}
                {pay === "card" && <div className="tr-card-form">{cardForm}</div>}
              </div>
            </div>
          </section>
          <section className="tr-sec" style={{ maxWidth: 560 }}>
            <LabelsAbove.Provider value={true}><Field id="trade-po" label={c("tradePo")} maxLength={60} value={po} onChange={v => { if (!busy) setPo(v); }} autoComplete="off" /></LabelsAbove.Provider>
          </section>
        </div>
        <aside {...regionProps("tradeSummary")} className="tr-box tr-side">
          <h2 className="tr-h2">{c("tradeYourOrder")}</h2>
          <OrderTotals c={c} copies={copies} subtotal={0} quote={quote} working={working} city={address.city} delivery={delivery?.method} lines={lines} />
          <ActionButton busy={busy} busyText={c("tradePlacing")} disabled={!canPlace} onClick={() => void place()}>{pay === "card" && total ? c("tradePayNow", { total }) : c("tradePlace")}</ActionButton>
          <Problem>{problem || quoteProblem}</Problem>
        </aside>
      </div>
    </>
  );
}
