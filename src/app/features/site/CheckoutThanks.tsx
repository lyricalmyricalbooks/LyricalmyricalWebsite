// After the order: a thank-you with the shopper's name, what happens next in three plain steps, and the order in the
// same box as checkout's. Display only: `view` (checkoutFlow.ts confirmationView) decides what may be said, and only
// the order record's `paid` ever says "Paid".
import { m } from "motion/react";
import { Link } from "react-router";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { regionProps } from "./storefrontRegions";
import { trackLink } from "./orderStatus";
import { orderMoney, orderChargedTotal } from "./orderMoney";
import { spokenDays } from "./spokenDays";
import { bagPreorder, formatReleaseDate } from "./preorder";
import { smallPhotoUrl } from "./photoSources";
import { googleFontHref } from "./fonts";
import { checkoutSlipCss, checkoutSlipFontNames } from "./checkoutSlipStyle";
import type { confirmationView } from "./checkoutFlow";

type Copy = (key: string, vars?: Record<string, string | number>) => string;
const join = (parts: unknown[]) => parts.filter(Boolean).join(", ");

export function CheckoutThanks({ c, design, view, order, orderNumber, previousPaid, email, offerAccount, booksMap, formatPrice, shopEmail = "" }: {
  c: Copy; design: any; view: ReturnType<typeof confirmationView>; order: any; orderNumber: string; previousPaid: boolean;
  email: string; offerAccount: boolean; booksMap: Map<string, any>; formatPrice: (priceInCAD: number) => string;
  /** Where a buyer who spots a mistake writes to; no line without it. */
  shopEmail?: string;
}) {
  const paid = view.stamp === "paid";
  const items: any[] = order?.items || [];
  const firstName = String(order?.customer?.name || "").trim().split(/\s+/)[0];
  const money = (cad: number) => orderMoney(cad, order, formatPrice);
  const place = order?.fulfillment;
  const collected = place?.method === "pickup" || place?.method === "local_delivery";
  const ships = Boolean(order?.shippingMethod) && !collected;
  // Nothing about packing or arrival until the money is in (or the order is a manual one that waits for it).
  const settled = paid || view.manual;
  const address = order?.customer?.address;
  const days = order?.shippingEstimate?.days;
  const preorder = bagPreorder(items);
  const photo = (item: any) => {
    const shown = (booksMap.get(item.id)?.photos || []).find((p: any) => p?.url === item.photoUrl);
    return smallPhotoUrl(shown) || item.photoUrl;
  };
  return (
    <div data-fm-store data-studio-target="copy:Checkout|style:checkout" data-studio-label="Checkout" data-fm-checkout className="fm-co min-h-screen bg-white font-sans text-slate-900">
      <StorefrontThemeStyle design={design} />
      {checkoutSlipFontNames(design).map(name => <link key={name} rel="stylesheet" href={googleFontHref(name)} />)}
      <style>{checkoutSlipCss(design)}</style>
      <header className="fm-co-header fm-co-thanks-header" data-studio-target="copy:Checkout" data-studio-label="Order confirmation: top bar">
        <Link to="/" className="fm-co-brand">{c("coBrand")}</Link>
        <Link to="/" className="fm-co-link fm-co-mono">{c("coBackToShop")}</Link>
      </header>
      <m.main {...regionProps("checkoutSuccess")} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.3 }} className="fm-co-thanks">
        <div {...regionProps("checkoutSuccessHeader")} className="fm-co-thanks-top">
          <h1 {...regionProps("checkoutSuccessHeading")} className="fm-co-thanks-title">{firstName ? c("coThanksName", { name: firstName }) : c("coThanks")}</h1>
          <p className="fm-co-thanks-lead" role="status">{c(view.headline)}</p>
          {/* Phones and tablets: the order box is far below, so its number and total sit here too. */}
          <p className="fm-co-thanks-ref"><span>{c("coOrderNumber", { number: orderNumber })}</span>{items.length > 0 && <span translate="no">{orderChargedTotal(order, formatPrice)}</span>}</p>
          {previousPaid && <p className="fm-co-box" role="status">{c("coPreviousPaid")}</p>}
        </div>
        <div className="fm-co-thanks-grid">
          <div className="fm-co-thanks-main">
            <div className="fm-co-steps">
              {view.manual && (
                <section {...regionProps("checkoutPaymentInstructions")} className="fm-co-step">
                  <h2>{order?.paymentMethod || c("coPaymentInstructions")}</h2>
                  <p className="fm-co-pay-how">{order?.paymentInstructions || c("coCheckEmail")}</p>
                  <p>{c("coPending")}</p>
                </section>
              )}
              {view.status && (
                <section className="fm-co-step" role="status" data-studio-target="copy:Checkout" data-studio-label="Order confirmation: receipt step">
                  {/* "On its way" only once the order is confirmed; until then the line below says where the payment stands. */}
                  {view.status === "coConfirmationSent" && <h2>{c("coReceiptTitle")}</h2>}
                  <p>{c(view.status, { email })}</p>
                </section>
              )}
              {settled && ships && (
                <div {...regionProps("checkoutSuccessDelivery")}>
                  <section className="fm-co-step">
                    <h2>{c("coPackTitle")}</h2>
                    {preorder.count > 0 && <p>{preorder.shipDate ? c("coPreorderNotice", { date: formatReleaseDate(preorder.shipDate) }) : c("coPreorderNoticeTba")}</p>}
                    <p>{c("coSuccessTrackingNote")}</p>
                  </section>
                  <section className="fm-co-step">
                    <h2>{c("coArriveTitle")}</h2>
                    {days ? <p>{c("coArriveDays", { days: spokenDays(String(days), c("coDaysRange")) })}</p> : order.shippingEstimate?.terms ? <p>{order.shippingEstimate.terms}</p> : null}
                    {address?.street && <p>{c("coArriveAt", { address: join([address.street, address.unit, address.city, [address.state, String(address.zip || "").trim().replace(/\s+/g, "\u00a0")].filter(Boolean).join(" ")]) })}</p>}
                  </section>
                </div>
              )}
              {collected && (
                <section {...regionProps("checkoutFulfillment")} className="fm-co-step">
                  <h2>{place.name}</h2>
                  {place.method === "pickup" && place.address && <address>{join([place.address.street, place.address.city, place.address.state, place.address.zip, place.address.country])}</address>}
                  {place.hours && <p>{c("coFulfillmentHours")} {place.hours}</p>}
                  {place.estimate && <p>{c("coFulfillmentEstimate")} {place.estimate}</p>}
                  {place.instructions && <p className="whitespace-pre-wrap">{c("coFulfillmentInstructions")} {place.instructions}</p>}
                </section>
              )}
            </div>
            <div className="fm-co-thanks-actions">
              <Link {...regionProps("checkoutTrackOrder")} to={order ? trackLink(order) : `/track?orderId=${encodeURIComponent(orderNumber)}`} className="fm-co-act">{c("coTrackOrder")}</Link>
              <Link {...regionProps("checkoutContinue")} to="/" className="fm-co-act fm-co-act-ghost">{c("coContinue")}</Link>
            </div>
            {shopEmail && (
              <p {...regionProps("checkoutSuccessHelp")} className="fm-co-thanks-help">
                {c("coThanksHelp")} <a href={`mailto:${shopEmail}?subject=${encodeURIComponent(c("coOrderNumber", { number: orderNumber }))}`} className="fm-co-link">{shopEmail}</a>
              </p>
            )}
          </div>

          <aside {...regionProps("checkoutSuccessSummary")} className="fm-co-slip">
            <div className="fm-co-slip-head"><h2 className="fm-co-slip-title">{c("coOrderNumber", { number: orderNumber })}</h2></div>
            {items.length > 0 && (
              <>
                <div className="fm-co-lines" data-numbers="off">
                  {items.map((item, i) => (
                    <div key={`${item.id}-${item.variantId || ""}-${i}`} className="fm-co-line">
                      {photo(item) ? <img src={photo(item)} alt="" loading="lazy" decoding="async" className="fm-co-thumb" /> : <span className="fm-co-thumb" aria-hidden="true" />}
                      <div className="min-w-0">
                        <p className="fm-co-line-title">{item.title}</p>
                        {item.variantName && <p className="fm-co-line-meta">{item.variantName}</p>}
                        {item.quantity > 1 && <p className="fm-co-line-qty fm-co-mono">{c("coLineQty", { count: item.quantity })}</p>}
                      </div>
                      <span className="fm-co-line-price" translate="no">{money(Number(item.price || 0) * Number(item.quantity || 0))}</span>
                    </div>
                  ))}
                </div>
                <dl className="fm-co-ledger" style={{ paddingTop: 22 }}>
                  {order.subtotal != null && <><dt>{c("coBooks")}</dt><dd translate="no">{money(order.subtotal)}</dd></>}
                  {order.discount > 0 && <><dt>{c("summaryDiscount")}</dt><dd translate="no">-{money(order.discount)}</dd></>}
                  {(ships || collected) && order.shipping != null && <><dt>{c("summaryShipping")}</dt><dd translate="no">{order.shipping > 0 ? money(order.shipping) : c("coFree")}</dd></>}
                  {order.tax > 0 && <><dt>{c("summaryTax")}</dt><dd translate="no">{money(order.tax)}</dd></>}
                  {(order.giftCardRedemptions || []).map((card: any, i: number) => (
                    <div key={i} className="contents"><dt>{c("coGiftCardSummary", { last4: card.last4 })}</dt><dd translate="no">-{money(Number(card.minor || 0) / 100)}</dd></div>
                  ))}
                </dl>
                <div className="fm-co-total">
                  <span className="fm-co-total-label">{c(paid ? "coPaidTotal" : "summaryTotal")}</span>
                  <p className="fm-co-total-amount" translate="no">{orderChargedTotal(order, formatPrice)}</p>
                </div>
              </>
            )}
          </aside>
          {offerAccount && email && (
            <section {...regionProps("checkoutAccountOffer")} className="fm-co-account">
              <h2 className="fm-co-line-title">{c("coAccountTitle")}</h2>
              <p className="fm-co-note">{c("coAccountText", { email })}</p>
              <Link to={`/account?email=${encodeURIComponent(email)}`} className="fm-co-link">{c("coAccountButton")}</Link>
            </section>
          )}
        </div>
      </m.main>
    </div>
  );
}
