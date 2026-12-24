// One order on the tracking page: where it is (the heading), the steps, the parcel or pickup facts, and the order box.
// Display only. `trackedOrder.ts` decides what may be said from the order record; words are Text & labels › Order tracking.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Loader2 } from "lucide-react";
import { regionProps } from "./storefrontRegions";
import { getCopy } from "./storeCopy";
import { orderMoney, orderChargedTotal } from "./orderMoney";
import { orderLineNotes } from "./orderLineNotes";
import { smallPhotoUrl } from "./photoSources";
import { policySlug, policyTitle } from "./policyPages";
import { cleanTrackingLink, carrierLabel, getTrackingUrl } from "../../lib/tracking";
import { waitingPreorderLines, shipDateOf, formatReleaseDate, linePreorderNote } from "./preorder";
import { addressLine, dayMonth, mapLink, trackedOrder } from "./trackedOrder";

const Check = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M2 7.5l3.4 3.4L12 3.6" /></svg>;

function CopyLink({ value, words }: { value: string; words: { copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); } catch { return; }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2500);
  };
  return <button type="button" onClick={copy} className="fm-track-link shrink-0"><span aria-live="polite">{copied ? words.copied : words.copy}</span></button>;
}

const Fact = ({ name, children, action }: { name: string; children: ReactNode; action?: ReactNode }) => (
  <div className="fm-track-fact">
    <div className="min-w-0"><p className="fm-track-fact-name">{name}</p><div className="fm-track-fact-value">{children}</div></div>
    {action}
  </div>
);

export function TrackedOrder({ order, design, policies, booksMap, formatPrice, headingRef, payment, downloads, requests, onAnother }: {
  order: any; design: any; policies?: any; booksMap: Map<string, any>; formatPrice: (cad: number) => string;
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** The payment check for an order that still looks unpaid. */
  payment: { message: string; canRecheck: boolean; checking: boolean; recheck: () => void };
  downloads: { items: { itemId: string; variantId: string; title: string }[]; open: (itemId: string, variantId: string) => void; notice: string };
  requests: ReactNode; onAnother: () => void;
}) {
  const c = (key: string, vars?: Record<string, string | number>) => getCopy(design, key, vars);
  const view = trackedOrder(order, c);
  const place = order.fulfillment;
  const active = view.stage === "active";
  const money = (cad: number) => orderMoney(cad, order, formatPrice);
  const items: any[] = order.items || [];
  const carrier = carrierLabel(order.trackingCarrier);
  const follow = order.trackingNumber ? getTrackingUrl(order.trackingCarrier || "", order.trackingNumber, order.trackingUrl) : cleanTrackingLink(order.trackingUrl);
  const map = view.method === "pickup" && view.step < 3 ? mapLink(place?.address) : "";
  const goingTo = view.method === "pickup" || view.nothingShips ? "" : addressLine((view.method === "local_delivery" && place?.destination) || order.customer?.address);
  const waiting = active && view.step < 2 ? waitingPreorderLines(order) : [];
  const showFacts = active && Boolean(order.trackingNumber || goingTo || (place && view.method !== "shipping"));
  const showDownloads = downloads.items.length > 0 && order.paymentStatus === "paid";
  const photo = (item: any) => {
    const shown = (booksMap.get(item.id)?.photos || []).find((p: any) => p?.url === item.photoUrl);
    return smallPhotoUrl(shown) || item.photoUrl;
  };
  const copies = (item: any) => {
    const count = Number(item.quantity) || 1;
    if (item.giftCard) return count > 1 ? c("trackCopies", { count }) : "";
    return count > 1 ? c("trackCopies", { count }) : item.variantName ? "" : c("trackOneCopy");
  };
  const shipRow = view.nothingShips ? null : view.method === "pickup" ? "trackPickup" : view.method === "local_delivery" ? "trackLocalDelivery" : "summaryShipping";

  return (
    <div data-studio-target="copy:Order tracking|style:trackingPage" data-studio-label="Order tracking: the order">
      <div {...regionProps("trackingSummary")}>
        <h1 ref={headingRef} tabIndex={-1} className="fm-track-title outline-none">{view.headline}</h1>
        {active && view.lead && <p {...regionProps("trackingShipping")} className="fm-track-lead">{view.lead}</p>}
      </div>
      {!active && (
        <div {...regionProps("trackingStatusBanner")} role="status">
          <p className="fm-track-lead max-w-2xl">{payment.message}</p>
          {payment.canRecheck && (
            <button type="button" onClick={payment.recheck} disabled={payment.checking} className="fm-track-btn mt-6">
              {payment.checking && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {c("trackRecheck")}
            </button>
          )}
        </div>
      )}

      <div className="fm-track-grid">
        <div className="fm-track-main">
          {waiting.length > 0 && (
            <p {...regionProps("trackingPreorder")} role="note" className="fm-track-notice">
              {shipDateOf(waiting) ? c("trackPreorder", { date: formatReleaseDate(shipDateOf(waiting)) }) : c("trackPreorderTba")}
            </p>
          )}
          {view.steps.length > 0 && (
            <section {...regionProps("trackingTimeline")} aria-label={c("trackTimeline")}>
              <ol className="fm-track-steps">
                {view.steps.map((step, i) => (
                  <li key={i} data-state={step.state} aria-current={step.state === "now" ? "step" : undefined}>
                    <span className="fm-track-mark">{step.state === "done" && <Check />}</span>
                    <div className="min-w-0">
                      <p className="fm-track-step-name">{step.name}{step.state === "done" && <span className="sr-only"> {c("trackStepDone")}</span>}</p>
                      {step.note && <p className="fm-track-step-note">{step.note}</p>}
                    </div>
                    {step.at && <time className="fm-track-when" dateTime={step.at}>{dayMonth(step.at, "short")}</time>}
                  </li>
                ))}
              </ol>
            </section>
          )}
          {active && follow && view.step < 3 && (
            <a {...regionProps("trackingFollow")} href={follow} target="_blank" rel="noopener noreferrer" className="fm-track-btn fm-track-go">
              {carrier ? c("trackShipment", { carrier }) : c("trackShipmentPlain")}
            </a>
          )}
          {active && map && (
            <a {...regionProps("trackingMap")} href={map} target="_blank" rel="noopener noreferrer" className="fm-track-btn fm-track-go">{c("trackOpenMap")}</a>
          )}
          {showDownloads && (
            <section {...regionProps("trackingDownloads")}>
              <h2 className="fm-track-h2">{c("trackDigitalTitle")}</h2>
              <p className="fm-track-small mt-1 mb-5">{c("trackDigitalText")}</p>
              <div className="fm-track-facts">
                {downloads.items.map(item => (
                  <div key={`${item.itemId}|${item.variantId}`} className="fm-track-fact">
                    <div className="min-w-0"><p className="fm-track-line-title">{item.title}</p><p className="fm-track-line-meta">{c("trackDigitalFormat")}</p></div>
                    <button type="button" onClick={() => downloads.open(item.itemId, item.variantId)} className="fm-track-btn fm-track-btn-small shrink-0" aria-label={`${c("trackDownload")}: ${item.title}`}>{c("trackDownload")}</button>
                  </div>
                ))}
              </div>
              {downloads.notice && <div className="fm-track-notice mt-4" data-tone="danger" role="alert"><p>{downloads.notice}</p></div>}
            </section>
          )}
          {showFacts && (
            <div className="fm-track-facts">
              {order.trackingNumber && (
                <div {...regionProps("trackingShipment")} className="fm-track-fact">
                  <div className="min-w-0"><p className="fm-track-fact-name">{c("trackNumberLabel")}</p><p className="fm-track-fact-value" translate="no">{order.trackingNumber}</p></div>
                  <CopyLink value={String(order.trackingNumber)} words={{ copy: c("trackCopy"), copied: c("trackCopied") }} />
                </div>
              )}
              {goingTo && <Fact name={c("trackShipTo")}><address className="not-italic">{[order.customer?.name, goingTo].filter(Boolean).join(", ")}</address></Fact>}
              {place && view.method !== "shipping" && (
                <div {...regionProps("trackingFulfillment")} className="contents">
                  {view.method === "pickup" && (place.name || addressLine(place.address)) && <Fact name={c("trackWhere")}><address className="not-italic">{[place.name, addressLine(place.address)].filter(Boolean).join(", ")}</address></Fact>}
                  {place.hours && <Fact name={c("trackFulfillmentHours")}>{place.hours}</Fact>}
                  {place.estimate && view.step < 2 && <Fact name={c("trackFulfillmentEstimate")}>{place.estimate}</Fact>}
                  {place.instructions && <Fact name={c("trackFulfillmentInstructions")}><span className="whitespace-pre-wrap">{place.instructions}</span></Fact>}
                </div>
              )}
            </div>
          )}
        </div>

        <aside {...regionProps("trackingItems")} className="fm-track-box fm-track-side">
          <div>
            <h2 className="fm-track-h2">{c("trackFound")}</h2>
            <p className="fm-track-small mt-1" translate="no">{order.orderId || order.id}</p>
          </div>
          <ul className="fm-track-lines">
            {items.map((item, i) => {
              const notes = orderLineNotes(item, c, "track");
              const wait = view.step < 2 && order.paymentStatus === "paid" ? linePreorderNote(item, c) : "";
              const meta = [item.variantName, copies(item)].filter(Boolean).join(", ");
              return (
                <li key={i} className="fm-track-line">
                  {photo(item) ? <img src={photo(item)} alt="" loading="lazy" decoding="async" className="fm-track-cover" /> : <span className="fm-track-cover" aria-hidden="true" />}
                  <div className="min-w-0">
                    <p className="fm-track-line-title">{item.title}</p>
                    {meta && <p className="fm-track-line-meta">{meta}</p>}
                    {notes.length > 0 && <div {...regionProps("trackingLineDetails")}>{notes.map((note, n) => <p key={n} className="fm-track-line-meta">{note}</p>)}</div>}
                    {wait && <p className="fm-track-line-meta">{wait}</p>}
                  </div>
                  <span className="fm-track-price" translate="no">{money(Number(item.price || 0) * Number(item.quantity || 0))}</span>
                </li>
              );
            })}
          </ul>
          <dl className="fm-track-ledger">
            {order.subtotal != null && <><dt>{c("trackBooks")}</dt><dd translate="no">{money(order.subtotal)}</dd></>}
            {order.discount > 0 && <><dt>{c("summaryDiscount")}</dt><dd translate="no">-{money(order.discount)}</dd></>}
            {shipRow && order.shipping != null && <><dt>{c(shipRow)}</dt><dd translate="no">{order.shipping > 0 ? money(order.shipping) : c("coFree")}</dd></>}
            {order.tax > 0 && <><dt>{c("summaryTax")}</dt><dd translate="no">{money(order.tax)}</dd></>}
            {(order.giftCardRedemptions || []).map((card: any, i: number) => (
              <div key={i} className="contents"><dt>{c("coGiftCardSummary", { last4: card.last4 })}</dt><dd translate="no">-{money(Number(card.minor || 0) / 100)}</dd></div>
            ))}
          </dl>
          <div className="fm-track-total">
            <span className="fm-track-total-label">{c(view.totalLabel)}</span>
            <p className="fm-track-total-amount" translate="no">{orderChargedTotal(order, formatPrice)}</p>
          </div>
        </aside>

        <div {...regionProps("trackingHeader")} className="fm-track-links">
          {requests}
          {view.sent && String(policies?.returns || "").trim() && <Link to={`/page/${policySlug("returns")}`} className="fm-track-link">{policyTitle(design, "returns")}</Link>}
          <button type="button" onClick={onAnother} className="fm-track-link">{c("trackAnother")}</button>
          {!active && <p {...regionProps("trackingHelp")} className="fm-track-small basis-full pt-2">{c("trackHelp")}</p>}
        </div>
      </div>
    </div>
  );
}
