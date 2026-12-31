import { PartPage } from "../../components/PageStack";
import { digitalEntries, downloadBookIds, UNREADABLE_BOOK, type DigitalEntry } from "./digitalLine";
import { publicApi } from "../../lib/publicApi";
import { orderAccessHeaders, rememberOrderAccess, savedOrderAccess } from "../../lib/orderAccessClient";
import { useSEO } from "../../lib/seo";
import { regionProps } from "./storefrontRegions";
import { normalizeOrderNumber } from "./orderNumber";
import { useState, useEffect, useMemo, useRef } from "react";
import { Loader2 } from "lucide-react";
import { trackingCss } from "./trackingStyle";
import { TrackedOrder } from "./TrackedOrder";
import { inSmallPageColours, smallPagePhoto, smallPageStyle } from "./smallPageLook";
import { BesidePhoto } from "./SmallPagePhoto";
import { inStudioPreview, sampleTrackedOrder } from "./trackingSample";
import { m } from "motion/react";
import { functionUrl, functionFetch } from "../../lib/functionsBase";
import { leaveLaunchList, newsletterLinkAction } from "./newsletterSignup";
import { useCurrency } from "../../CurrencyContext";
import { useSiteData } from "./useSiteData";
import { StoreChrome } from "./StoreChrome";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { getCopy, CopyError, copyErrorText } from "./storeCopy";
import { GlobalSections } from "../../components/sectionRender";
import { orderStage } from "./orderStatus";
import { OrderRequestBox, PrivacyRequestBox } from "./OrderRequests";

/** Order tracking, inside the one shop header and footer (Studio 2.0 · 2.1). */
export default function OrderTracking() {
  return <StoreChrome surface="trackingPage"><main className="contents"><OrderTrackingContent /></main></StoreChrome>;
}

function OrderTrackingContent() {
  const [orderIdInput, setOrderIdInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [digitalItems, setDigitalItems] = useState<DigitalEntry[]>([]);
  const [downloadNotice, setDownloadNotice] = useState("");
  // How the shopper proved the order is theirs (email typed, or the emailed link key); requests reuse it.
  const [access, setAccess] = useState<{ email?: string; key?: string }>({});
  
  const { formatPrice } = useCurrency();
  const { settings, books } = useSiteData();
  useSEO({ title: getCopy(settings?.design, "trackTitle"), description: getCopy(settings?.design, "trackSubtitle"), noindex: true });

  // If order is already found, check if items have digital formats
  useEffect(() => {
    // A new lookup (or "Look up another order") never shows the previous order's downloads.
    setDigitalItems([]);
    setDownloadNotice("");
    if (!order) return;
    let cancelled = false;
    // ⚡ Bolt: Eliminate sequential DB reads by fetching all items in the order concurrently.
    async function checkDigitalAssets() {
      const booksById: Record<string, any> = {};
      await Promise.all(
        downloadBookIds(order).map(async (id) => {
          try {
            booksById[id] = (await publicApi.getBook(id).catch(() => null)) || UNREADABLE_BOOK;
          } catch (err) {
            console.warn("Could not retrieve book metadata for digital check", err);
          }
        })
      );
      // One download per book and edition; box-set parts included (the server checks the same).
      if (!cancelled) setDigitalItems(digitalEntries(order, booksById));
    }
    checkDigitalAssets();
    return () => { cancelled = true; };
  }, [order]);

  // The "Unsubscribe" link in reminder and newsletter emails lands here: ?unsubscribe=1&e=…&t=…
  // The newsletter confirmation link does too: ?newsletter_confirm=1&e=…&t=…
  const [unsubscribe, setUnsubscribe] = useState<"" | "working" | "done" | "failed">("");
  const [left, setLeft] = useState<"" | "working" | "done" | "failed">("");
  const [newsConfirm, setNewsConfirm] = useState<"" | "working" | "done" | "failed">("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const run = (action: "confirm" | "unsubscribe", set: (v: "working" | "done" | "failed") => void) => {
      set("working");
      newsletterLinkAction(action, params.get("e") || "", params.get("t") || "")
        .then(ok => set(ok ? "done" : "failed"))
        .catch(() => set("failed"));
    };
    // "Leave the list" in a coming book's joining email (Promote › Launches): ?leave=<book>&e=…&t=…
    const leave = params.get("leave");
    if (leave) {
      setLeft("working");
      leaveLaunchList(leave, params.get("e") || "", params.get("t") || "").then(ok => setLeft(ok ? "done" : "failed")).catch(() => setLeft("failed"));
    }
    if (params.get("unsubscribe") === "1") run("unsubscribe", setUnsubscribe);
    if (params.get("newsletter_confirm") === "1") run("confirm", setNewsConfirm);
  }, []);

  // Email links carry ?orderId=…&key=…: a matching key opens the order straight away;
  // otherwise the order number is filled in and the customer confirms their email.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linkedId = (params.get("orderId") || "").trim();
    const key = (params.get("key") || savedOrderAccess(linkedId) || "").trim();
    if (key) {
      rememberOrderAccess(linkedId, key);
      window.history.replaceState(null, "", `${window.location.pathname}?orderId=${encodeURIComponent(linkedId)}`);
    }
    if (!linkedId) return;
    setOrderIdInput(linkedId);
    if (!key) return;
    let cancelled = false;
    setLoading(true);
    publicApi.getPublicOrder(linkedId, { key })
      // A wrong or expired key says so instead of leaving a silent, empty form.
      .then((found: any) => {
        if (cancelled) return;
        if (found) { setOrder(found); setAccess({ key }); }
        else setError(getCopy(settings?.design, "trackError"));
      })
      .catch(() => { if (!cancelled) setError(getCopy(settings?.design, "trackError")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Order numbers are shown in capitals; accept them typed in any case.
  // Also returns the order number that exists, so a private link asked for with a lower-case
  // number goes to the real order instead of being "sent" to nothing.
  const findOrder = async (input: string, email: string): Promise<{ order: any; id: string }> => {
    const typed = normalizeOrderNumber(input);
    if (!typed) return { order: null, id: "" };
    const tries = typed === typed.toUpperCase() ? [typed] : [typed, typed.toUpperCase()];
    let existing = "";
    for (const id of tries) {
      try {
        const found = await publicApi.getPublicOrder(id, { email });
        if (found) return { order: found, id };
      } catch (err: any) {
        if (err?.code !== "email_mismatch") throw err;
        existing ||= id;
      }
    }
    return { order: null, id: existing || typed };
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderIdInput.trim() || !emailInput.trim()) {
      setError(getCopy(settings?.design, "trackErrFill"));
      return;
    }

    setLoading(true);
    setError("");
    setOrder(null);
    searched.current = true;

    setLinkSent(false);
    try {
      const { order: foundOrder, id: orderNumber } = await findOrder(orderIdInput, emailInput.trim());
      if (foundOrder) {
        setOrder(foundOrder);
        setAccess({ key: savedOrderAccess(foundOrder.id) });
      } else {
        const response = await functionFetch("createStripeCheckoutSession", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "trackingLink", orderId: orderNumber, email: emailInput.trim() }),
        });
        if (!response.ok) throw Object.assign(new Error("tracking_link_failed"), { code: response.status === 429 ? "too_many" : "failed" });
        setLinkSent(true);
      }
    } catch (err: any) {
      setError(copyErrorText(err, settings?.design, err?.code === "too_many" ? "trackErrTooMany" : "trackError"));
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (itemId: string, variantId = "") => {
    if (!order) return;
    if (!order.downloadToken) { setDownloadNotice(getCopy(settings?.design, "trackDownloadError")); return; }
    setDownloadNotice("");
    // The download endpoint authorizes via the secret token issued at
    // payment time, not the (guessable) customer email.
    window.open(
      `${functionUrl("downloadDigitalAsset")}?orderId=${encodeURIComponent(order.id || order.orderId)}&itemId=${encodeURIComponent(itemId)}${variantId ? `&variantId=${encodeURIComponent(variantId)}` : ""}&token=${encodeURIComponent(order.downloadToken)}`,
      "_blank"
    );
  };

  // A card payment Stripe has confirmed must never sit on "unpaid" because a webhook
  // was missed or is slow: ask the server to check with Stripe (it verifies the
  // payment itself and finishes the order), then show the fresh order.
  const [rechecking, setRechecking] = useState(false);
  const [awaitingWebhook, setAwaitingWebhook] = useState(false);
  const [recheckDone, setRecheckDone] = useState(false);
  const [recheckError, setRecheckError] = useState("");
  const orderKey = order ? (order.id || order.orderId) : "";
  const ended = ["refunded", "cancelled"].includes(String(order?.paymentStatus || "").toLowerCase()) || ["refunded", "cancelled"].includes(String(order?.status || "").toLowerCase());
  const canRecheck = Boolean(order && order.paymentStatus !== "paid" && order.paymentStatus !== "pending" && !ended
    && /stripe/i.test(String(order.paymentMethod || "")));
  const recheckPayment = async () => {
    if (!orderKey || rechecking) return;
    setRechecking(true);
    setRecheckError("");
    try {
      const response = await functionFetch("createStripeCheckoutSession", {
        method: "POST",
        headers: await orderAccessHeaders(orderKey, access.key),
        body: JSON.stringify({ action: "status", orderId: orderKey }),
      });
      if (!response.ok) throw new CopyError(settings?.design, "trackError");
      const result = await response.json();
      setAwaitingWebhook(result.awaitingWebhook === true);
      const fresh: any = await publicApi.getPublicOrder(orderKey, access);
      if (fresh) setOrder(fresh);
    } catch (err) {
      setRecheckError(copyErrorText(err, settings?.design, "trackError"));
    } finally {
      setRechecking(false);
      setRecheckDone(true);
    }
  };
  useEffect(() => {
    setAwaitingWebhook(false);
    setRecheckDone(false);
    setRecheckError("");
    if (canRecheck) recheckPayment();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);

  const c = (key: string, vars?: Record<string, string | number>) => getCopy(settings?.design, key, vars);
  const booksMap = useMemo(() => new Map<string, any>((books || []).map((book: any) => [book.id, book])), [books]);
  const stage = orderStage(order);
  const paymentMessage = recheckError || (rechecking ? c("trackRechecking")
    : c(stage === "awaiting_payment" ? (awaitingWebhook ? "trackAwaitingWebhook" : recheckDone && canRecheck ? "trackStillUnpaid" : "trackAwaitingPayment")
      : stage === "cancelled" ? "trackCancelledBanner" : "trackRefundedBanner"));

  // A found order replaces the form, so keyboard and screen-reader users are taken to its heading.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searched = useRef(false);
  useEffect(() => { if (orderKey && searched.current) headingRef.current?.focus(); }, [orderKey]);

  // In Studio there is no order to look up, so the editor shows a made-up one under the form: every part can be clicked.
  const sample = useMemo(() => (inStudioPreview() ? sampleTrackedOrder(books || []) : null), [books]);

  const message = (state: "working" | "done" | "failed", keys: [string, string, string]) => (
    <div className="fm-track-notice" data-tone={state === "failed" ? "danger" : undefined} role="status" data-studio-target="copy:Order tracking" data-studio-label="Message from an email link">
      <p>{c(state === "working" ? keys[0] : state === "done" ? keys[1] : keys[2])}</p>
    </div>
  );

  const place = smallPagePhoto(settings?.design)?.place, beside = !order && (place === "left" || place === "right");
  const notes = (unsubscribe || left || newsConfirm) && (
    <div className="space-y-4 mb-10">
      {unsubscribe && message(unsubscribe, ["trackUnsubWorking", "trackUnsubDone", "trackUnsubFailed"])}
      {left && message(left, ["trackLeaveWorking", "trackLeaveDone", "trackLeaveFailed"])}
      {newsConfirm && message(newsConfirm, ["trackNewsConfirmWorking", "trackNewsConfirmDone", "trackNewsConfirmFailed"])}
    </div>
  );
  const find = (
    <m.div {...regionProps("trackingForm")} key="find" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="fm-track-find">
      <div {...regionProps("trackingIntro")}>
        <h1 className="fm-track-title">{c("trackTitle")}</h1>
        <p className="fm-track-lead">{c("trackSubtitle")}</p>
      </div>
      <form onSubmit={handleTrack} className="fm-track-box">
        <label className="block">
          <span className="fm-track-label">{c("trackOrderLabel")}</span>
          <input type="text" required autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={c("trackOrderPlaceholder")} value={orderIdInput}
            onChange={(e) => setOrderIdInput(e.target.value)} className="fm-track-input" />
        </label>
        <label className="block">
          <span className="fm-track-label">{c("trackEmailLabel")}</span>
          <input type="email" required autoComplete="email" placeholder={c("trackEmailPlaceholder")} value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)} className="fm-track-input" />
        </label>
        {linkSent && <p role="status" className="fm-track-notice">{c("trackLinkSent")}</p>}
        {error && <div className="fm-track-notice" data-tone="danger" role="alert"><p>{error}</p></div>}
        <button type="submit" disabled={loading} className="fm-track-btn w-full">
          {loading ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> {c("trackLoading")}</> : c("trackSubmit")}
        </button>
      </form>
    </m.div>
  );

  return (
    <div data-fm-store data-studio-target="copy:Order tracking|style:trackingPage|style:smallPages" data-studio-label="Order tracking page" className="fm-track min-h-screen fm-page font-sans relative" style={smallPageStyle(settings?.design)}>
      <StorefrontThemeStyle design={settings?.design} />
      <style>{trackingCss(inSmallPageColours(settings?.design))}</style>
      <PartPage design={settings?.design} surface="trackingPage" part="tracking" books={books}>
        {beside && <BesidePhoto design={settings?.design}><div className="fm-track-page">{notes}{find}</div></BesidePhoto>}
        {(!beside || sample || settings?.design?.showPrivacyRequestForm === true) && <div className="fm-track-page">
          {!beside && notes}
          {!order ? !beside && find : (
            <m.div key="order" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <TrackedOrder order={order} design={settings?.design} policies={(settings as any)?.policies} booksMap={booksMap} formatPrice={formatPrice} headingRef={headingRef}
                payment={{ message: paymentMessage, canRecheck, checking: rechecking, recheck: recheckPayment }}
                downloads={{ items: digitalItems, open: handleDownload, notice: downloadNotice }}
                requests={<OrderRequestBox design={settings?.design} order={order} access={access} onUpdated={setOrder} />}
                onAnother={() => { setOrder(null); setOrderIdInput(""); setError(""); setLinkSent(false); window.scrollTo(0, 0); }} />
            </m.div>
          )}
          {!order && sample && (
            <div className="mt-24">
              <TrackedOrder order={sample} design={settings?.design} policies={(settings as any)?.policies} booksMap={booksMap} formatPrice={formatPrice}
                payment={{ message: "", canRecheck: false, checking: false, recheck: () => {} }} downloads={{ items: [], open: () => {}, notice: "" }}
                requests={<OrderRequestBox design={settings?.design} order={sample} access={{}} onUpdated={() => {}} />} onAnother={() => {}} />
            </div>
          )}
          {/* On/off is Theme settings › Customer accounts (showPrivacyRequestForm); the region is `required` so it has no second switch. */}
          {!order && settings?.design?.showPrivacyRequestForm === true && <PrivacyRequestBox design={settings?.design} />}
        </div>}
      </PartPage>
      <GlobalSections design={settings?.design} books={books} />
    </div>
  );
}
