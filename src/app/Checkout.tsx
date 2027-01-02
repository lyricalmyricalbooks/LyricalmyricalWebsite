import { PartPage } from "./components/PageStack";
import { readCartDestination, prefillCartAddress } from "./features/site/cartDestination";
import { orderAcquisition } from "./lib/visitSource";
import { regionProps } from "./features/site/storefrontRegions";
import { consentAllows } from "./lib/consent";
import { liveCheckoutRates } from "./features/site/canadaPostRates";
import { resolveSurfaceDesign } from "./features/site/surfaceDesign";
import { applyFavicon } from "./features/site/favicon";
import React, { useState, useEffect, useMemo, useReducer, useRef } from "react";
import { Link } from "react-router";
import { useCart, catalogUnitPrice, repriceCart } from "./CartContext";
import { withBundleStock } from "./features/site/bundleStock";
import { shippableBagTotal } from "./features/site/freeShipThreshold";
import { sameOrderLines } from "./features/site/orderLines";
import { amountIn, totalNeedsConfirming } from "./features/site/orderMoney";
import { cardAttemptKey, intentIdOf, mayHaveGoneThrough, paymentSettled, reusableCardOrder, type PendingCardOrder } from "./features/site/cardAttempt";
import { POLICY_KEYS, policySlug, policyTitle } from "./features/site/policyPages";
import { ChevronLeft, X, AlertCircle, Package, CheckCircle2, Loader2, Lock } from "lucide-react";
import { adminApi } from "./admin/api";
import { publicApi } from "./lib/publicApi";
import { abandonedCartApi, funnelApi } from "./lib/commerce";
import { ga4Items, ga4Once } from "./lib/ga4";
import { functionFetch } from "./lib/functionsBase";
import { useSEO } from "./lib/seo";
import { useCurrency } from "./CurrencyContext";
import { quoteShipping, parseWeightGrams } from "./features/site/shippingEngine";
import { GlobalSections } from "./components/sectionRender";
import { onAuthStateChanged, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { doc, getDoc, collection } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { AppVerificationError } from "../lib/appVerification";
import { StorefrontThemeStyle } from "./features/site/StorefrontThemeStyle";
import { accountsEnabled } from "./features/site/customerAccounts";
import { getCopy, CopyError, copyErrorText } from "./features/site/storeCopy";
import { DEFAULT_SETTINGS } from "./features/site/constants";
import { subscribePreview } from "./features/site/previewTab";
import { CHECKOUT_ATTEMPT_KEY, orderAccessHeaders, rememberOrderAccess, savedOrderAccess } from "./lib/orderAccessClient";
import { StripeCardForm, type StripeCardFormHandle } from "./features/site/StripeCardForm";
import { StripePaymentSection } from "./features/site/StripePaymentSection";
import { isStripePublishableKey, stripeCheckoutState, createCheckoutSubmission, onPageRestored } from "./features/site/stripeLifecycle";
import { checkoutFlow, confirmationView, initialFlow, readReturn, stripeTookPayment } from "./features/site/checkoutFlow";
import { checkoutDetailProblems, detailInputId, expressWalletEnabled, type DetailField } from "./features/site/checkoutDetails";
import { keepDetails, restoreDetails } from "./features/site/checkoutDraft";
import { createLatestGuard, signalWithTimeout, RATES_TIMEOUT_MS } from "./features/site/latestRequest";
import { liveRatesAddressReady, shouldRefetchRates } from "./features/site/liveRateRequest";
import { holdLimitsFrom, holdWarnings } from "./features/site/holdLimits";
import { freeShippingGap } from "./features/site/checkoutNudges";
import { guessCountryName, parsePinned } from "./features/site/countryPicker";
import { activeTaxRates, matchTaxRate } from "./features/site/taxRate";
import { provinceFromPostal, cleanRegion, regionsFor } from "./features/site/postalRegion";
import { readSiteCache } from "./features/site/siteCache";
import { loadCatalog } from "./features/site/loadCatalog";
import { withShownPhotos } from "./features/site/shownPhotos.mjs";
import { currentStorefrontData, fetchStorefrontDataFile, shippingProfilesFrom } from "./features/site/storefrontDataFile";
import { quoteLocalFulfillment } from "./features/site/localFulfillment";
import { catalogFulfillmentItems, discountedPhysicalSubtotal, chosenFrom, stillOffered, type ChosenOption } from "./features/site/checkoutFulfillment";
import { bagPreorder } from "./features/site/preorder";
import { discountAmountFor, discountableItems, pickAutomaticDiscount } from "./features/site/discountMath";
import { expandDiscountCategories } from "./features/site/discountCategories";
import { clearSharedDiscount, sharedDiscount } from "./features/site/sharedDiscount";
import { bagNote, orderNoteBoxOn, rememberBagNote } from "./features/site/bagNote";
import { reportClientError } from "./lib/errorReport";
import { checkoutFailureText, faultDetail, isShopFault, saveOrder } from "./features/site/checkoutFault";
import { isGiftCardProduct, bundleComponents, bundleWeightGrams } from "./features/site/promotions";
import { isLiveBook } from "./features/site/liveBook";
import { previewSampleCart, PREVIEW_ORDER_ID, afterPayingFrom, previewLanding, previewSampleOrder, shownOrderNumber } from "./features/site/previewSampleCart";
import { FIELDS_LINE, checkoutTrouble, troubleFrom } from "./features/site/previewCheckoutTrouble";
import { inEditorPreview } from "./lib/trackingGuard";
import { bestFirst, type FulfillmentSelection } from "./features/site/FulfillmentMethodPicker";
import { smallPhotoUrl } from "./features/site/photoSources";
import { googleFontHref } from "./features/site/fonts";
import { checkoutLabelsAbove, checkoutMarker, checkoutPayBarOn, checkoutPayTabs, checkoutSlipCss, checkoutSlipFontNames, splitBrand } from "./features/site/checkoutSlipStyle";

import { LabelsAbove } from "./features/site/CheckoutFields";
import { CheckoutAddressStep, type CheckoutCustomer } from "./features/site/CheckoutAddressStep";
import { CheckoutDeliveryStep } from "./features/site/CheckoutDeliveryStep";
import { CheckoutPaymentStep } from "./features/site/CheckoutPaymentStep";
import { CheckoutOrderSummary } from "./features/site/CheckoutOrderSummary";
import { CheckoutThanks } from "./features/site/CheckoutThanks";

// ─── Main component ───────────────────────────────────────────────────────────

// Practical email check before any order is created: something@domain.tld, no spaces.
// Stripe and PayPal refuse charges below about 50 cents in CAD, USD and EUR.
const MIN_CARD_CHARGE = 0.5;


// This tab's last unpaid checkout attempt. Sent with the next attempt so the server can free
// the stock that attempt was holding (only if it is still unpaid), or refuse when it was already paid. The order's
// private key goes with it, so a shopper who corrected their email is still recognised as the same one.
const ATTEMPT_KEY = CHECKOUT_ATTEMPT_KEY;
function previousAttempt(): string | undefined {
  try { return sessionStorage.getItem(ATTEMPT_KEY) || undefined; } catch { return undefined; }
}
function previousAttemptFields(orderId = previousAttempt()) {
  return orderId ? { previousOrderId: orderId, previousOrderKey: savedOrderAccess(orderId) } : {};
}
function rememberAttempt(orderId: string) {
  try { sessionStorage.setItem(ATTEMPT_KEY, orderId); } catch { /* storage blocked */ }
}
// The attempt became an order (paid, paying or placed): a later purchase in this tab is a new one,
// not a retry the server should compare with it.
function forgetAttempt(orderId: string) {
  try { if (sessionStorage.getItem(ATTEMPT_KEY) === orderId) sessionStorage.removeItem(ATTEMPT_KEY); } catch { /* storage blocked */ }
}
// A browser that blocks site data throws on any storage access: that must never stop a sale
// (Pay showed "Checkout failed" every time) or the bag recovery.
const storeOf = (area: "sessionStorage" | "localStorage") => ({
  get: (key: string): string | null => { try { return window[area].getItem(key); } catch { return null; } },
  set: (key: string, value: string) => { try { window[area].setItem(key, value); } catch { /* storage blocked */ } },
  remove: (key: string) => { try { window[area].removeItem(key); } catch { /* storage blocked */ } },
});
const safeSession = storeOf("sessionStorage");
const safeLocal = storeOf("localStorage");

export function Checkout() {
  const { cart: shopperCart, cartTotal: shopperTotal, cartCount: shopperCount, clearCart, setCart: setShopperCart } = useCart();
  const paypalConfirmedAmount = useRef<{ amount: number; currency: string } | null>(null);
  const { currency, formatPrice, convertPrice } = useCurrency();

  const [isApplying, setIsApplying]     = useState(false);
  // Form → paying → confirming (features/site/checkoutFlow.ts); the page only draws it.
  const [flow, dispatchFlow] = useReducer(checkoutFlow, initialFlow);
  const isCompleting = flow.step === "paying";
  const submitPurchase = useRef(createCheckoutSubmission());
  const purchaseNavigating = useRef(false);
  const serverSaysFree = useRef(false);
  // Starts from the bag's note (Style › Cart drawer › Order note box) and keeps it in step.
  const [orderNote, setOrderNoteState] = useState(() => bagNote());
  const setOrderNote = (value: string) => setOrderNoteState(rememberBagNote(value));
  // Style › Checkout › policy tick box (off by default): Pay and the express wallet wait for it.
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsError, setTermsError] = useState(false);
  // Per-field problems found when the shopper pressed Pay (cleared as each is fixed).
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<DetailField, string>>>({});
  const ratesGuard = useRef(createLatestGuard());
  // Announced inline message (replaces alert()); tone drives colour, glyph + words carry the meaning.
  const [notice, setNotice] = useState<null | { tone: "error" | "info"; text: string; about?: "fields" | "card" | "terms" | "delivery" }>(null);
  // Once the problem is fixed its message goes too, so a red box never sits above a form that is right.
  const clearNotice = (about: "fields" | "card" | "terms" | "delivery") => setNotice(prev => (prev?.about === about ? null : prev));

  const [discountCode, setDiscountCode]       = useState("");
  // Hidden behind a "Have a code?" link so shoppers without one don't leave to hunt for one.
  const [discountOpen, setDiscountOpen]       = useState(false);
  const [noteOpen, setNoteOpen]               = useState(false);
  // Order summary on phones starts collapsed unless Studio says otherwise.
  const [summaryOpen, setSummaryOpen]         = useState(false);
  // A payment problem can appear while the shopper is at the phone Pay bar: bring the message into view.
  const noticeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = noticeRef.current;
    if (notice?.tone !== "error" || !el || typeof window === "undefined") return;
    const box = el.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight - 160) el.scrollIntoView({ block: "center" });
  }, [notice]);
  const [appliedDiscount, setAppliedDiscount] = useState<any>(null);
  const [discountError, setDiscountError]     = useState("");
  // Automatic offers (Discounts › Automatic) — the server applies the same choice when no code is used.
  const [autoOffers, setAutoOffers] = useState<any[]>([]);
  // Gift cards typed into checkout's "Gift card" box (balances as last checked; the server re-checks).
  const [giftCards, setGiftCards] = useState<Array<{ code: string; last4: string; balanceMinor: number }>>([]);
  const [giftCardOpen, setGiftCardOpen] = useState(false);
  const [giftCardInput, setGiftCardInput] = useState("");
  const [giftCardError, setGiftCardError] = useState("");
  const [giftCardApplying, setGiftCardApplying] = useState(false);
  const [shippoRatesLoading, setShippoRatesLoading] = useState(false);
  // Bumped when the server refuses Pay because the shown rates aren't the carrier's current ones.
  const [ratesRefresh, setRatesRefresh] = useState(0);


  const cartDestination = useRef(readCartDestination());
  const initialCountry = useRef(cartDestination.current?.country || guessCountryName() || "Canada");
  const [customer, setCustomer] = useState<CheckoutCustomer>(() => restoreDetails({
    name: "", email: "", phone: "",
    address: { street: "", unit: "", city: "", state: "", zip: cartDestination.current?.postalCode || "", country: initialCountry.current },
    billingAddress: { state: "", country: "Canada" }
  }, cartDestination.current, safeSession));
  // Typed earlier in this tab: a signed-in shopper's saved profile only fills what is still empty.
  const detailsRestored = useRef(Boolean(customer.name || customer.address.street));

  const [taxCost, setTaxCost] = useState(0);
  const [shippingProfiles, setShippingProfiles] = useState<any[]>([]);
  const [taxRates, setTaxRates] = useState<any[]>([]);
  // Reuse the storefront's same-session snapshot immediately. Checkout still
  // refreshes in the background, but returning to/from it no longer waits for
  // duplicate settings and catalog reads before it can paint.
  const cachedSite = useMemo(() => readSiteCache(), []);
  const [books, setBooks] = useState<any[]>(() => cachedSite?.books || []);
  // Prices, stock and shipping are only trusted once checkout has read the live catalog itself.
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "failed">("loading");
  // Studio preview with an empty bag: one display-only sample book (never saved), so checkout's
  // look, words and Cart sections can be edited. Shoppers always get their real bag.
  const previewSample = useMemo(() => inEditorPreview() && shopperCart.length === 0
    ? previewSampleCart(books.length ? books : (window as any).__studioPreviewState?.books || []) : [], [shopperCart.length, books]);
  const cart = previewSample.length ? previewSample : shopperCart;
  const cartTotal = previewSample.length ? previewSample.reduce((sum, item) => sum + item.price * item.quantity, 0) : shopperTotal;
  const cartCount = previewSample.length ? previewSample.length : shopperCount;
  const setCart: typeof setShopperCart = previewSample.length ? () => {} : setShopperCart;
  const cartRef = useRef(cart);
  cartRef.current = cart;
  const cartRestoreDone = useRef(false);
  const [settings, setSettings] = useState<any>(() => cachedSite?.settings || null);
  // Until the saved settings arrive (or if they never do) checkout wears the Riso Noir defaults.
  const checkoutDesign = resolveSurfaceDesign(settings?.design ?? DEFAULT_SETTINGS.design, "/checkout");
  const checkoutPolicies = POLICY_KEYS.filter(k => Boolean(String((settings as any)?.policies?.[k] || "").trim()));
  // Only with a policy to agree to; a ticked box needs no reminder.
  const termsRequired = Boolean(checkoutDesign.requireCheckoutTerms) && checkoutPolicies.length > 0;
  useEffect(() => { if (termsAccepted) { setTermsError(false); clearNotice("terms"); } }, [termsAccepted]);
  // Going back to the bag or reloading must not empty the form (this tab only; never card details).
  useEffect(() => { if (!previewSample.length) keepDetails(customer, cartDestination.current, cart.length > 0, safeSession); }, [customer, cart.length, previewSample.length]);
  useEffect(() => { if (settings?.design?.checkoutSummaryOpenOnPhones) setSummaryOpen(true); }, [settings?.design?.checkoutSummaryOpenOnPhones]);
  const c = (key: string, vars?: Record<string, string | number>) => getCopy(checkoutDesign, key, vars);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("stripe");
  const [successOrder, setSuccessOrder] = useState<any>(null);
  // Stripe card form shown on this page; a failed attempt keeps its order +
  // PaymentIntent so retrying with the same bag doesn't create another order.
  const cardFormRef = useRef<StripeCardFormHandle>(null);
  const [cardState, setCardState] = useState<"loading" | "ready" | "error">("loading");
  const [cardFormAttempt, setCardFormAttempt] = useState(0);
  const [inlineAttemptStarted, setInlineAttemptStarted] = useState(false);
  const pendingCardOrder = useRef<PendingCardOrder | null>(null);
  const stripePublicKey: string = (settings?.payments?.testMode
    ? settings?.payments?.stripe?.testPublicKey
    : settings?.payments?.stripe?.publicKey) || "";
  // Stripe fields stay inline regardless of older saved redirect settings.
  const pinnedCountryCodes = useMemo(() => parsePinned(checkoutDesign.checkoutPinnedCountries || undefined), [checkoutDesign.checkoutPinnedCountries]);
  const stripeKeyValid = isStripePublishableKey(stripePublicKey, Boolean(settings?.payments?.testMode));
  const stripeRoute = stripeCheckoutState({
    keyValid: stripeKeyValid,
    cardState,
    paymentStarted: inlineAttemptStarted,
  });
  const useCardForm = stripeRoute.inline;

  const [currentUser, setCurrentUser] = useState<any>(null);

  // ⚡ Bolt: Cache book catalog in an O(1) Map to prevent O(N * M)
  // nested lookups during checkout cart and discount iteration.
  const booksMap = useMemo(() => {
    const map = new Map<string, any>();
    books.forEach(b => map.set(b.id, b));
    return map;
  }, [books]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setCurrentUser(u);
      if (u) {
        try {
          const profRef = doc(db, "customers", u.uid);
          const profSnap = await getDoc(profRef);
          if (profSnap.exists()) {
            const data = profSnap.data();
            setCustomer(prev => detailsRestored.current ? ({
              ...prev,
              name: prev.name || data.name || u.displayName || "",
              email: u.email || prev.email,
              phone: prev.phone || data.phone || "",
              address: prev.address.street ? prev.address : prefillCartAddress(prev.address, { ...data.defaultAddress, state: cleanRegion(data.defaultAddress?.state) }, cartDestination.current)
            }) : ({
              name: data.name || u.displayName || prev.name,
              email: u.email || prev.email,
              phone: data.phone || prev.phone,
              billingAddress: prev.billingAddress,
              address: prefillCartAddress(prev.address, { ...data.defaultAddress, state: cleanRegion(data.defaultAddress?.state) }, cartDestination.current)
            }));
          } else {
            setCustomer(prev => ({
              ...prev,
              name: u.displayName || prev.name,
              email: u.email || prev.email,
            }));
          }
        } catch (err) {
          console.warn("Prefill customer address failed:", err);
        }
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.warn("Checkout login failed:", err);
      // Closing the pop-up is the shopper's own choice, not an error.
      if (err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request") return;
      setNotice({ tone: "error", text: c("coGoogleSignInError") });
    }
  };

  useEffect(() => {
    async function loadFulfillmentSettings() {
      try {
        // The catalog file on Hosting when the catalog marker proves nothing changed since its snapshot (the same
        // check the shop makes, so it equals a Firestore read now); otherwise the live Firestore reads. The server
        // still prices every payment and checkout confirms a changed total before charging.
        const file = await currentStorefrontData(fetchStorefrontDataFile, publicApi.getCatalogVersion, { fresh: true });
        const [profiles, siteSettings, bookList] = file ? await Promise.all([
          shippingProfilesFrom(file) || adminApi.getShippingProfiles(),
          publicApi.publicSettingsFrom(file.settings as any),
          file.books as any[],
        ]) : await Promise.all([
          adminApi.getShippingProfiles(),
          adminApi.getPublicSettings() as Promise<any>,
          // Same ID-ordered reader as the shop, so books saved without createdAt are not missing here.
          loadCatalog((size, cursor) => adminApi.getStorefrontBooks(size, cursor))
        ]);
        setShippingProfiles(profiles);
        setTaxRates(activeTaxRates(siteSettings));
        setBooks((bookList as any[]).map(withShownPhotos));
        setCatalogState("ready");
        const preview = new URLSearchParams(window.location.search).get("preview") === "true";
        const design = preview ? (window as any).__studioPreviewDesign || siteSettings?.design : siteSettings?.design;
        setSettings({ ...siteSettings, design: resolveSurfaceDesign(design, "/checkout") });
        applyFavicon(design);
        // The payment method follows the loaded settings (effect below), keeping the shopper's own choice.
      } catch (err) {
        console.error("Failed to load checkout settings", err);
        setCatalogState("failed");
      }
    }
    loadFulfillmentSettings();
  }, []);

  // Once the payment settings are known, a method the shop doesn't offer (e.g. the "stripe" default in a
  // PayPal- or manual-only shop) gives way to the first one it does; a valid choice is never overridden.
  useEffect(() => {
    const payments = settings?.payments;
    if (!payments) return;
    const offered = [
      ...(payments.stripe?.connected ? ["stripe"] : []),
      ...(payments.paypal?.connected ? ["paypal"] : []),
      ...(Array.isArray(payments.manualMethods) ? payments.manualMethods : []).filter((m: any) => m?.enabled).map((m: any) => `manual_${m.id}`),
    ];
    if (offered.length && !offered.includes(selectedPaymentMethod)) setSelectedPaymentMethod(offered[0]);
  }, [settings?.payments, selectedPaymentMethod]);

  // Preview only replaces appearance; fulfillment and payment settings stay server-sourced.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("preview") !== "true") return;
    const stop = subscribePreview((preview) => setSettings((current: any) => ({ ...current, design: resolveSurfaceDesign(preview.design, "/checkout") })));
    window.parent.postMessage({ type: "PREVIEW_READY" }, window.location.origin);
    return stop;
  }, []);

  // Recover cart if cartId query parameter is present in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCartId = params.get("cartId");
    if (!urlCartId || catalogState !== "ready" || cartRestoreDone.current) return;
    // Restore once, then drop cartId from the address so a reload keeps the shopper's current bag.
    cartRestoreDone.current = true;
    params.delete("cartId");
    window.history.replaceState(null, "", `${window.location.pathname}${params.toString() ? `?${params}` : ""}${window.location.hash}`);

    (async () => {
      try {
        const cartRef = doc(db, "abandoned-carts", urlCartId);
        const cartSnap = await getDoc(cartRef);
        if (cartSnap.exists()) {
          const cartData = cartSnap.data();
          if (cartData.recovered) {
            console.log("Cart already recovered");
            return;
          }

          // Prefill customer details
          if (cartData.customer) {
            setCustomer(prev => ({
              ...prev,
              name: cartData.customer.name || prev.name,
              email: cartData.customer.email || cartData.email || prev.email,
              phone: cartData.customer.phone || prev.phone,
              address: prefillCartAddress(prev.address, { ...cartData.customer.address, state: cleanRegion(cartData.customer.address?.state) }, cartDestination.current)
            }));
          } else if (cartData.email) {
            setCustomer(prev => ({
              ...prev,
              email: cartData.email,
            }));
          }

          // Save cart ID in sessionStorage to keep updating it and resolve it later
          safeSession.set("fm_checkout_cart_id", urlCartId);
          recoveryCartRef.current = urlCartId;

          // Restore cart items
          const localBooksMap = new Map(books.map(b => [b.id, b]));
          const restoredItems = (cartData.items || []).map((item: any) => {
            const matchedBook = localBooksMap.get(item.id);
            if (matchedBook) {
              const photoUrl = smallPhotoUrl(matchedBook.photos?.[0]);
              const shippingProfileId = matchedBook.shippingProfileId || "";

              let variantName = item.variantName || "";
              let stripePriceId = item.stripePriceId || "";
              let price = item.price;

              if (item.variantId) {
                const matchedVariant = matchedBook.variants?.find((v: any) => v.id === item.variantId);
                if (matchedVariant) {
                  variantName = matchedVariant.name;
                  price = catalogUnitPrice(matchedBook, matchedVariant);
                  if (matchedVariant.stripePriceId) stripePriceId = matchedVariant.stripePriceId;
                }
              } else {
                price = catalogUnitPrice(matchedBook);
                if (matchedBook.stripePriceId) stripePriceId = matchedBook.stripePriceId;
              }

              return {
                id: item.id,
                variantId: item.variantId || undefined,
                variantName: variantName || undefined,
                title: item.title || matchedBook.title,
                price: Number.isFinite(price) ? price : item.price,
                quantity: item.qty || item.quantity || 1,
                photoUrl: item.photoUrl || photoUrl,
                stripePriceId: stripePriceId || undefined,
                shippingProfileId: item.shippingProfileId || shippingProfileId,
              };
            }
            return {
              id: item.id,
              variantId: item.variantId || undefined,
              variantName: item.variantName || undefined,
              title: item.title,
              price: item.price,
              quantity: item.qty || item.quantity || 1,
              photoUrl: item.photoUrl || "",
              stripePriceId: item.stripePriceId || undefined,
              shippingProfileId: item.shippingProfileId || "",
            };
          });

          // The reminder link on the device that left the bag: the bag is still here, with its
          // inscriptions, extras and gift-card recipients (the saved copy keeps none of those), so keep it.
          const bagStillHere = restoredItems.every((saved: any) => cart.some(line => line.id === saved.id && (line.variantId || "") === (saved.variantId || "")));
          if (restoredItems.length > 0 && !bagStillHere) {
            setCart(restoredItems);
          }
        }
      } catch (err) {
        console.error("Failed to recover cart:", err);
      }
    })();
  }, [catalogState, books]);

  // A bag saved days ago may hold old prices or books that sold out: bring it in line with
  // the catalog the server will charge from, and say what changed.
  useEffect(() => {
    if (catalogState !== "ready" || !cart.length) return;
    // Box sets get the stock their parts allow, the same caps the bag and the server use: with the
    // raw catalog (box sets saved untracked) this and the bag's check undid each other forever.
    const next = repriceCart(cart, withBundleStock(books, books));
    if (!next.changed) return;
    setCart(next.cart);
    if (next.removed.length || next.repriced.length || next.reduced.length) {
      setNotice({ tone: "info", text: c("coBagUpdated", { items: [...new Set([...next.removed, ...next.repriced, ...next.reduced])].join(", ") }) });
    }
  }, [catalogState, books, cart]);

  useEffect(() => {
    if (catalogState !== "ready") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await functionFetch("validateDiscountCode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "automaticDiscounts" }),
        });
        const data = res.ok ? await res.json() : null;
        if (!cancelled && Array.isArray(data?.discounts)) setAutoOffers(data.discounts.map((offer: any) => expandDiscountCategories(offer, settings?.design?.categories)));
      } catch {
        // No offers shown; the server still prices the order.
      }
    })();
    return () => { cancelled = true; };
  }, [catalogState, settings?.design?.categories]);

  // The starting country comes from the browser language (guessCountryName). No lookup sends the shopper's IP to a third party.

  const validateDiscountRestrictions = (discount: any, email: string, cartItems: any[], catalogMap: Map<string, any>, currentCartCount: number, currentCartTotal: number) => {
    // 1. Min quantity / min order amount
    // ⚡ Bolt: Replace O(N) array iteration with O(1) memoized cart count context value
    const totalQty = currentCartCount;
    if (discount.minQuantity && totalQty < discount.minQuantity) {
      throw new CopyError(checkoutDesign, "coErrMinItems", { count: discount.minQuantity });
    }
    // ⚡ Bolt: Replace O(N) array iteration with O(1) memoized cart total context value
    const itemsSubtotal = currentCartTotal;
    if (discount.minOrderAmount && itemsSubtotal < Number(discount.minOrderAmount)) {
      throw new CopyError(checkoutDesign, "coErrMinOrder", { amount: formatPrice(Number(discount.minOrderAmount)) });
    }

    // 2. Email domain / email list
    const hasEmailRestrictions = discount.restrictedToCustomers || (discount.allowedCustomerEmails && discount.allowedCustomerEmails.trim()) || 
                                  (discount.allowedEmailDomains && discount.allowedEmailDomains.trim());
    if (hasEmailRestrictions && !email.trim()) {
      throw new CopyError(checkoutDesign, "coErrNeedEmail");
    }

    if (email.trim()) {
      const lowerEmail = email.trim().toLowerCase();
      
      // Check specific customer emails
      if (discount.allowedCustomerEmails && discount.allowedCustomerEmails.trim()) {
        const allowedEmails = discount.allowedCustomerEmails.split(",")
          .map((e: string) => e.trim().toLowerCase())
          .filter(Boolean);
        if (allowedEmails.length > 0 && !allowedEmails.includes(lowerEmail)) {
          throw new CopyError(checkoutDesign, "coErrVipEmails");
        }
      }

      // Check email domains
      if (discount.allowedEmailDomains && discount.allowedEmailDomains.trim()) {
        const allowedDomains = discount.allowedEmailDomains.split(",")
          .map((d: string) => d.trim().toLowerCase())
          .filter(Boolean);
        const matchesDomain = allowedDomains.some((domain: string) => {
          if (domain.startsWith(".")) {
            return lowerEmail.endsWith(domain);
          } else {
            return lowerEmail.endsWith("@" + domain) || lowerEmail.endsWith("." + domain);
          }
        });
        if (allowedDomains.length > 0 && !matchesDomain) {
          throw new CopyError(checkoutDesign, "coErrEmailDomains", { domains: discount.allowedEmailDomains });
        }
      }
    }

    // 3. Product / Category targeting
    if (discount.appliesTo === "categories") {
      const selectedCats = new Set(discount.selectedCategories || []);
      const hasMatchingCategory = cartItems.some(item => {
        const catalogBook = catalogMap.get(item.id);
        const bookCats = catalogBook && Array.isArray(catalogBook.categories) ? catalogBook.categories : [];
        return bookCats.some((cat: string) => selectedCats.has(cat));
      });
      if (!hasMatchingCategory) {
        throw new CopyError(checkoutDesign, "coErrCategories", { categories: (discount.selectedCategories || []).join(", ") });
      }
    } else if (discount.appliesTo === "products") {
      const selectedProds = new Set(discount.selectedProducts || []);
      const hasMatchingProduct = cartItems.some(item => selectedProds.has(item.id));
      if (!hasMatchingProduct) {
        throw new CopyError(checkoutDesign, "coErrProducts");
      }
    }

    // 4. BOGO & Tiered specific checks
    if (discount.type === "bogo") {
      const buyQty = Number(discount.buyQuantity) || 1;
      const getQty = Number(discount.getQuantity) || 1;
      const requiredUnits = buyQty + getQty;

      // ⚡ Bolt: Convert constraints to O(1) Sets outside the loop
      const bogoCats = new Set(discount.selectedCategories || []);
      const bogoProds = new Set(discount.selectedProducts || []);

      // Filter qualifying items
      const qualItems = cartItems.filter(item => {
        if (discount.appliesTo === "all" || discount.appliesTo === "catalog") return true;
        if (discount.appliesTo === "categories") {
          const catalogBook = catalogMap.get(item.id);
          const bookCats = catalogBook && Array.isArray(catalogBook.categories) ? catalogBook.categories : [];
          return bookCats.some((cat: string) => bogoCats.has(cat));
        }
        if (discount.appliesTo === "products") {
          return bogoProds.has(item.id);
        }
        return false;
      });

      const totalQualUnits = qualItems.reduce((sum, item) => sum + item.quantity, 0);
      if (totalQualUnits < requiredUnits) {
        throw new CopyError(checkoutDesign, "coErrBogo", { count: requiredUnits });
      }
    }

    if (discount.type === "tiered") {
      const tiers = discount.tiers || [];
      if (!Array.isArray(tiers) || tiers.length === 0) {
        throw new CopyError(checkoutDesign, "coErrTiered");
      }

      // ⚡ Bolt: Convert constraints to O(1) Sets outside the loop
      const tierCats = new Set(discount.selectedCategories || []);
      const tierProds = new Set(discount.selectedProducts || []);

      // Calculate qualifying subtotal
      const qualifyingSubtotal = cartItems.reduce((sum, item) => {
        if (discount.appliesTo === "all" || discount.appliesTo === "catalog") return sum + item.quantity * item.price;
        let qualifies = false;
        if (discount.appliesTo === "categories") {
          const catalogBook = catalogMap.get(item.id);
          const bookCats = catalogBook && Array.isArray(catalogBook.categories) ? catalogBook.categories : [];
          qualifies = bookCats.some((cat: string) => tierCats.has(cat));
        } else if (discount.appliesTo === "products") {
          qualifies = tierProds.has(item.id);
        }
        return qualifies ? sum + item.quantity * item.price : sum;
      }, 0);

      const lowestMinSpend = Math.min(...tiers.map(t => Number(t.minSpend)));
      if (qualifyingSubtotal < lowestMinSpend) {
        throw new CopyError(checkoutDesign, "coErrMinSpend", { amount: formatPrice(lowestMinSpend) });
      }
    }
  };

  const [availableRates, setAvailableRates] = useState<any[]>([]);
  // The physical free gift (if any) for the shipping quotes below; set once the discount is known.
  const freeGiftRef = useRef<null | { id: string; variantId?: string; price: number; quantity: number; shippingProfileId: string | null; weightGrams: number | null }>(null);
  const [fulfillmentSelection, setFulfillmentSelection] = useState<FulfillmentSelection>({ method: "shipping", optionId: "" });

  const shippingItemsForCart = () => cart.map((item) => {
    const book: any = booksMap.get(item.id);
    const variant = item.variantId ? (book?.variants || []).find((v: any) => v.id === item.variantId) : null;
    return {
      price: item.price,
      quantity: item.quantity,
      shippingProfileId: book?.shippingProfileId || null,
      weightGrams: parseWeightGrams(variant?.weight) ?? parseWeightGrams(book?.weight) ?? bundleWeightGrams(book, booksMap),
    };
  });

  const catalogItems = useMemo(() => catalogFulfillmentItems(cart, booksMap), [cart, booksMap]);

  // Same arithmetic as the server (one shared copy, src/shared/discountMath.ts):
  // gift cards are never discounted; a code replaces automatic offers; a free gift is a line
  // whose price is the discount.
  const booksById = useMemo(() => Object.fromEntries(booksMap), [booksMap]);
  const pricedLines = useMemo(() => cart.map(item => ({ ...item, giftCard: isGiftCardProduct(booksMap.get(item.id)) })), [cart, booksMap]);
  const discountableLines = useMemo(() => discountableItems(pricedLines), [pricedLines]);
  // Codes count only what they can discount (gift cards in the bag never qualify).
  const discountableTotal = useMemo(() => discountableLines.reduce((sum, item) => sum + item.price * item.quantity, 0), [discountableLines]);
  const discountableCount = useMemo(() => discountableLines.reduce((sum, item) => sum + item.quantity, 0), [discountableLines]);
  const giftCardLinesTotal = useMemo(() => pricedLines.filter(item => item.giftCard).reduce((sum, item) => sum + item.price * item.quantity, 0), [pricedLines]);
  const giftOffer = (offer: any) => {
    const book = booksMap.get(offer?.giftBookId);
    const variant = offer?.giftVariantId ? (book?.variants || []).find((v: any) => v.id === offer.giftVariantId) : undefined;
    if (!book || !isLiveBook(book) || isGiftCardProduct(book) || bundleComponents(book).length || (offer.giftVariantId && !variant)) return null;
    if (!offer.giftVariantId && Array.isArray(book.variants) && book.variants.length) return null;
    if (book.trackInventory && !book.allowBackorder) {
      const inBag = cart.filter(i => i.id === book.id && (i.variantId || "") === (offer.giftVariantId || "")).reduce((sum, i) => sum + i.quantity, 0);
      const stock = Number(variant ? (variant.stock ?? variant.stockLevel) : book.stockLevel) || 0;
      if (stock < inBag + 1) return null;
    }
    const price = catalogUnitPrice(book, variant);
    return Number.isFinite(price) && price >= 0 ? { book, variant, price } : null;
  };
  const autoPick = useMemo(() => pickAutomaticDiscount(autoOffers.filter(offer => !offer.restricted), discountableLines, booksById, offer => giftOffer(offer)?.price ?? NaN),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autoOffers, discountableLines, booksById, cart]);
  const roundCents = (value: number) => Math.round((Number(value) || 0) * 100) / 100;
  const codeDiscountAmount = useMemo(() => {
    if (!appliedDiscount) return 0;
    try {
      return roundCents(discountAmountFor(appliedDiscount, discountableLines, booksById, { giftPrice: giftOffer(appliedDiscount)?.price }));
    } catch {
      return 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedDiscount, discountableLines, booksById]);
  // The discount that will be charged: the shopper's code, else the best automatic offer.
  const activeDiscount = appliedDiscount || autoPick?.discount || null;
  const discountAmount = appliedDiscount ? codeDiscountAmount : roundCents(autoPick?.amount || 0);
  const autoBeatsCode = Boolean(appliedDiscount && autoPick && !autoPick.freeShipping && roundCents(autoPick.amount) > codeDiscountAmount);
  const freeGift = useMemo(() => {
    if (activeDiscount?.type !== "gift") return null;
    const found = giftOffer(activeDiscount);
    return found ? { id: found.book.id, variantId: found.variant?.id, title: found.book.title || "", variantName: found.variant?.name, price: found.price, photoUrl: found.variant?.photoUrl || smallPhotoUrl(found.book.photos?.[0]) } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDiscount, booksMap, cart]);
  const freeGiftPrice = freeGift?.price || 0;
  {
    const giftItem = freeGift && catalogFulfillmentItems([{ id: freeGift.id, variantId: freeGift.variantId, price: freeGift.price, quantity: 1 }], booksMap)?.[0];
    const giftBook = freeGift ? booksMap.get(freeGift.id) : null;
    const giftVariant = freeGift?.variantId ? (giftBook?.variants || []).find((v: any) => v.id === freeGift.variantId) : null;
    freeGiftRef.current = giftItem?.physical ? { id: freeGift!.id, variantId: freeGift!.variantId, price: freeGift!.price, quantity: 1, shippingProfileId: giftBook?.shippingProfileId || null, weightGrams: parseWeightGrams(giftVariant?.weight) ?? parseWeightGrams(giftBook?.weight) } : null;
  }
  // Lines that are taxed and shipped like the server's: gift cards out, the free gift in.
  const taxLines = useMemo(() => {
    if (!catalogItems) return null;
    const own = catalogItems.filter(item => !isGiftCardProduct(booksMap.get(item.id)));
    const gift = freeGift ? catalogFulfillmentItems([{ id: freeGift.id, variantId: freeGift.variantId, price: freeGift.price, quantity: 1, promoGift: true }], booksMap) : [];
    return [...own, ...(gift || [])];
  }, [catalogItems, freeGift, booksMap]);

  // "Add CA$X more for free shipping" — only when the real shipping rules would
  // actually make this delivery free at that total (checked with the same engine).
  const freeShipNudge = useMemo(() => {
    if (checkoutDesign.hideCheckoutFreeShipNudge || cart.length === 0 || shippingProfiles.length === 0) return null;
    const selected = availableRates.find(r => r.id === fulfillmentSelection.optionId || r.name === fulfillmentSelection.optionId);
    if (fulfillmentSelection.method !== "shipping" || !selected || selected.price === 0) return null;
    const candidates = new Set<number>();
    shippingProfiles.forEach((p: any) => {
      if (Number(p.freeShippingOver) > 0) candidates.add(Number(p.freeShippingOver));
      (p.zones || []).forEach((z: any) => (z.rates || []).forEach((r: any) => { if (Number(r.freeOver) > 0) candidates.add(Number(r.freeOver)); }));
    });
    const country = customer.address.country || "Canada";
    // Shipping is quoted on printed lines only (as on the server): e-books and gift cards in the
    // bag must not count toward free shipping, or the hint promises what checkout won't give.
    const all = shippingItemsForCart();
    const base = catalogItems ? all.filter((_, i) => catalogItems[i]?.physical) : all;
    if (!base.length) return null;
    const shippable = shippableBagTotal(catalogItems, cartTotal);
    for (const t of [...candidates].filter(t => t > shippable).sort((a, b) => a - b).slice(0, 6)) {
      const gap = freeShippingGap(shippable, t);
      if (!gap) continue;
      const probe = [...base, { price: gap, quantity: 1, shippingProfileId: base[0]?.shippingProfileId || null, weightGrams: 0 }];
      const quotes = quoteShipping(probe, { country }, shippingProfiles);
      const same = quotes.find(q => q.name === selected.name);
      if ((same ? same.price : quotes[0]?.price) === 0) return { gap, threshold: t };
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, cartTotal, catalogItems, shippingProfiles, availableRates, fulfillmentSelection, customer.address.country, checkoutDesign.hideCheckoutFreeShipNudge]);

  const calculateStaticProfileRates = () => {
    if (cart.length === 0 || shippingProfiles.length === 0) {
      setAvailableRates([]);
      return;
    }
    // Same engine the server uses to charge the order (parity-tested); weights
    // come from the catalog so weight-based rates quote identically.
    const items = shippingItemsForCart();
    const physical = catalogItems?.filter(item => item.physical) || [];
    const physicalIds = new Set(physical.map(item => `${item.id}:${item.variantId || ""}`));
    const shippableItems = items.filter((item, index) => physicalIds.has(`${cart[index].id}:${cart[index].variantId || ""}`));
    // A physical free gift travels in the parcel too (the server weighs it the same way).
    if (freeGiftRef.current) shippableItems.push(freeGiftRef.current);
    const quotes = quoteShipping(shippableItems, { country: customer.address.country || "Canada" }, shippingProfiles).filter(q => q.type !== "pickup");
    setAvailableRates(quotes.map((q) => ({ id: q.id, name: q.name, price: q.price, deliveryDays: q.deliveryDays })));
  };

  useEffect(() => {
    const addr = customer.address;
    // The backend decides whether this destination is opted into live rates.
    // Countries outside that allowlist return no live rates and follow the
    // regular profile/zone path below.
    // E-books only: nothing to ship, so no carrier quote (the server charges $0 too).
    if (catalogItems && !catalogItems.some(item => item.physical)) {
      setAvailableRates([]);
      return;
    }
    // Same address boxes as Pay needs (no state outside Canada/US): the server prices live rates for
    // any such address, so profile rates shown for it would be refused at Pay.
    if (!liveRatesAddressReady(addr) || cart.length === 0) {
      calculateStaticProfileRates();
      return;
    }
    // Pay waits from now, not only once the request starts after the pause below: a rate picked
    // during that pause would be a stale or profile rate the server refuses.
    setShippoRatesLoading(true);

    // Only the newest request may change the quotes or the loading state: an older answer for a
    // previous address is dropped, and a carrier that never answers is given up on.
    const ticket = ratesGuard.current.next();
    const request = signalWithTimeout(RATES_TIMEOUT_MS);
    const delayDebounce = setTimeout(async () => {
      setShippoRatesLoading(true);
      try {
        const res = await functionFetch("getShippoRates", {
          signal: request.signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            address: {
              street: addr.street.trim(),
              unit: addr.unit.trim(),
              city: addr.city.trim(),
              state: addr.state.trim(),
              zip: addr.zip.trim(),
              country: addr.country || "Canada",
              name: customer.name || "Customer"
            },
            // Only the books that travel: e-books add no parcel weight.
            items: [...cart
              .filter(i => !catalogItems || catalogItems.some(item => item.physical && item.id === i.id && (item.variantId || "") === (i.variantId || "")))
              .map(i => ({ id: i.id, quantity: i.quantity, variantId: i.variantId })),
              ...(freeGiftRef.current ? [{ id: freeGiftRef.current.id, quantity: 1, variantId: freeGiftRef.current.variantId }] : [])]
          })
        });

        if (!ratesGuard.current.isCurrent(ticket)) return;
        if (res.ok) {
          const data = await res.json();
          if (!ratesGuard.current.isCurrent(ticket)) return;
          const liveRates = Array.isArray(data.rates) ? liveCheckoutRates(data.rates) : [];
          if (liveRates.length > 0) {
            setAvailableRates(liveRates.map((rate: any) => ({ ...rate, id: rate.name })));
            setShippoRatesLoading(false);
            return;
          }
        }
      } catch (err) {
        if (!ratesGuard.current.isCurrent(ticket)) return;
        console.error("Failed to fetch Shippo rates:", err);
      } finally {
        request.done();
        if (ratesGuard.current.isCurrent(ticket)) setShippoRatesLoading(false);
      }

      // Fallback (also after a timeout): the shop's own profile rates.
      if (ratesGuard.current.isCurrent(ticket)) calculateStaticProfileRates();
    }, 1500);

    return () => {
      clearTimeout(delayDebounce);
      request.done();
      ratesGuard.current.invalidate();
      request.abort();
      setShippoRatesLoading(false);
    };
  }, [customer.address.street, customer.address.unit, customer.address.city, customer.address.state, customer.address.zip, customer.address.country, cart, shippingProfiles, cartTotal, catalogItems, freeGift?.id, ratesRefresh]);


  useEffect(() => {
    if (fulfillmentSelection.method === "shipping" && fulfillmentSelection.optionId
      && !availableRates.some(rate => rate.id === fulfillmentSelection.optionId || rate.name === fulfillmentSelection.optionId)) {
      setFulfillmentSelection(current => ({ ...current, optionId: "" }));
    }
  }, [availableRates, fulfillmentSelection]);

  // Re-validate discount whenever email or cart changes
  useEffect(() => {
    if (appliedDiscount && books.length > 0) {
      try {
        validateDiscountRestrictions(appliedDiscount, customer.email, discountableLines, booksMap, discountableCount, discountableTotal);
      } catch (err: any) {
        setAppliedDiscount(null);
        setDiscountError(copyErrorText(err, checkoutDesign, "coDiscountInvalid"));
      }
    }
  }, [customer.email, cart, books, appliedDiscount]);
 

  const physicalItems = useMemo(() => taxLines?.filter(item => item.physical) || [], [taxLines]);
  // Pre-ordered printed books hold the parcel until the latest release (src/shared/preorder.ts).
  const preorderShip = useMemo(() => bagPreorder(cart.filter(i => !catalogItems || catalogItems.some(ci => ci.id === i.id && (ci.variantId || "") === (i.variantId || "") && ci.physical))), [cart, catalogItems]);
  // Known to be e-books only (not just "catalog still loading").
  const digitalOnly = Boolean(catalogItems && catalogItems.length && !physicalItems.length);
  const availableFulfillmentMethods = useMemo<FulfillmentSelection["method"][]>(() => {
    if (!physicalItems.length) return [];
    const methods: FulfillmentSelection["method"][] = ["shipping"];
    if (settings?.localFulfillment?.enabled && settings.localFulfillment.pickupLocations?.some((location: any) => location.enabled)) methods.push("pickup");
    if (settings?.localFulfillment?.enabled && settings.localFulfillment.deliveryZones?.some((zone: any) => zone.enabled)) methods.push("local_delivery");
    return methods;
  }, [physicalItems.length, settings?.localFulfillment]);
  // A pickup limited to an area (e.g. Toronto, "M") needs the shopper's address to check eligibility.
  const pickupNeedsAddress = !!settings?.localFulfillment?.pickupLocations?.some((location: any) => location.enabled && Array.isArray(location.postalPrefixes) && location.postalPrefixes.length);
  const physicalSubtotalAfterDiscount = useMemo(() => taxLines
    ? discountedPhysicalSubtotal(taxLines, discountAmount, activeDiscount, booksMap)
    : 0, [taxLines, discountAmount, activeDiscount, booksMap]);
  const localQuotes = useMemo(() => catalogItems && physicalItems.length
    ? quoteLocalFulfillment(settings?.localFulfillment, customer.address, physicalSubtotalAfterDiscount, physicalItems)
    : [], [catalogItems, physicalItems, settings?.localFulfillment, customer.address, physicalSubtotalAfterDiscount]);

  // A changed cart, address, discount, or service configuration invalidates a
  // previously chosen price. Keep the intended method so the shopper can review it.
  const quoteContext = JSON.stringify([
    cart.map(item => [item.id, item.variantId, item.quantity, item.price]),
    fulfillmentSelection.method === "pickup" ? null : [customer.address.street, customer.address.unit, customer.address.city, customer.address.state, customer.address.zip, customer.address.country],
    // A discount can change what local delivery costs, never a shipping rate (a free gift can: it travels too).
    fulfillmentSelection.method === "shipping" ? freeGift?.id : discountAmount,
    settings?.localFulfillment,
  ]);
  // Remembered with the method it was computed for: switching between pickup and shipping is
  // the shopper making a choice, not a price change, so it must not clear the option just picked.
  const previousQuoteContext = useRef<{ method: string; context: string } | null>(null);
  // What the shopper picked and the price they saw. Offered again at that price, it stays picked; at any other price
  // they choose again.
  const chosenOption = useRef<ChosenOption | null>(null);
  useEffect(() => {
    const prev = previousQuoteContext.current;
    if (prev && prev.method === fulfillmentSelection.method && prev.context !== quoteContext && fulfillmentSelection.optionId
      && !(fulfillmentSelection.method !== "shipping" && stillOffered(chosenOption.current, fulfillmentSelection.method, localQuotes))) {
      setFulfillmentSelection(current => ({ ...current, optionId: "" }));
    }
    previousQuoteContext.current = { method: fulfillmentSelection.method, context: quoteContext };
  }, [quoteContext, fulfillmentSelection.method]);

  // Until the shopper picks a rate themselves, keep the best current quote
  // selected (typing the address replaces the quotes and clears the old pick).
  // Once they choose, a later address or cart change leaves the selection empty
  // so a different price is never swapped in behind their explicit choice.
  const shopperChoseShipping = useRef(false);
  const selectFulfillment = (value: FulfillmentSelection) => {
    // Only a picked shipping rate counts; switching tabs (e.g. to local delivery) is not a choice.
    if (value.method === "shipping" && value.optionId) shopperChoseShipping.current = true;
    const offered = value.method === "shipping" ? availableRates : localQuotes.filter(quote => quote.method === value.method);
    chosenOption.current = chosenFrom(value, offered);
    setFulfillmentSelection(value);
  };
  useEffect(() => {
    if (availableRates.length && fulfillmentSelection.method === "shipping" && !fulfillmentSelection.optionId && !shopperChoseShipping.current) {
      const cheapest = [...availableRates].sort(bestFirst)[0];
      setFulfillmentSelection(current => ({ ...current, optionId: cheapest.id || cheapest.name }));
    }
  }, [availableRates, fulfillmentSelection]);
  // New rates for a corrected address: the shopper's own pick comes back when it still costs the same.
  useEffect(() => {
    if (fulfillmentSelection.method !== "shipping" || fulfillmentSelection.optionId || shippoRatesLoading) return;
    const kept = stillOffered(chosenOption.current, "shipping", availableRates);
    if (kept) setFulfillmentSelection({ method: "shipping", optionId: kept });
  }, [availableRates, fulfillmentSelection, shippoRatesLoading]);

  useEffect(() => {
    // Same matching as the server's charge, so the tax shown is the tax paid.
    const rateFor = (address: any) => matchTaxRate(taxRates, address?.country, address?.state);
    const taxable = Math.max(0, cartTotal - giftCardLinesTotal + freeGiftPrice - discountAmount);
    if (fulfillmentSelection.method === "pickup") {
      const pickup = localQuotes.find(quote => quote.id === fulfillmentSelection.optionId && quote.method === "pickup");
      const physicalTaxable = Math.min(taxable, physicalSubtotalAfterDiscount);
      const digitalTaxable = Math.max(0, taxable - physicalTaxable);
      const physicalRate = rateFor(pickup?.address);
      // Area-limited pickup already has the shopper's address, so no separate billing box is shown.
      const digitalRate = rateFor(pickupNeedsAddress && !customer.billingAddress.state ? customer.address : customer.billingAddress);
      setTaxCost(physicalTaxable * (Number(physicalRate?.rate || 0) / 100) + digitalTaxable * (Number(digitalRate?.rate || 0) / 100));
      return;
    }
    const matchedTaxRate = rateFor(customer.address);
    setTaxCost(taxable * (Number(matchedTaxRate?.rate || 0) / 100));
  }, [customer.address.country, customer.address.state, customer.billingAddress.country, customer.billingAddress.state, fulfillmentSelection, localQuotes, physicalSubtotalAfterDiscount, cartTotal, appliedDiscount, taxRates, discountAmount, giftCardLinesTotal, freeGiftPrice]);

  const applyDiscount = async () => {
    // Pasted codes often carry spaces; the server trims too.
    const code = discountCode.trim();
    // Enter in the box bypasses the disabled Apply button: one check at a time.
    if (!code || isApplying) return;
    setIsApplying(true);
    setDiscountError("");
    try {
      // A refused code reads as invalid/expired; a request that never got an answer (offline, 5xx,
      // busy) says the code couldn't be checked, so the shopper isn't told a good code is bad.
      const response = await functionFetch("validateDiscountCode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      }).catch((err: unknown) => { throw err instanceof AppVerificationError ? err : new CopyError(checkoutDesign, "coDiscountUnavailable"); });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new CopyError(checkoutDesign, response.status >= 500 || response.status === 429 ? "coDiscountUnavailable" : "coDiscountExpired");
      const discount = expandDiscountCategories(data.discount, settings?.design?.categories);
      validateDiscountRestrictions(discount, customer.email, discountableLines, booksMap, discountableCount, discountableTotal);
      setAppliedDiscount(discount);
    } catch (err: any) {
      setDiscountError(copyErrorText(err, checkoutDesign, "coDiscountExpired"));
      setAppliedDiscount(null);
    } finally {
      setIsApplying(false);
    }
  };

  // Checkout's "Gift card" box: checks the balance now; the server re-checks and holds it at payment.
  const applyGiftCard = async () => {
    const code = giftCardInput.trim().toUpperCase();
    if (!code || giftCardApplying) return;
    if (giftCards.length >= 5) { setGiftCardError(c("coGiftCardTooMany")); return; }
    setGiftCardApplying(true);
    setGiftCardError("");
    try {
      const res = await functionFetch("validateDiscountCode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "giftCardBalance", code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data?.balanceMinor !== "number") {
        setGiftCardError(typeof data?.error === "string" && data.error ? data.error : c("coGiftCardInvalid"));
        return;
      }
      setGiftCards(current => current.some(card => card.last4 === data.last4 && card.code.replace(/[^A-Z0-9]/g, "") === code.replace(/[^A-Z0-9]/g, ""))
        ? current : [...current, { code, last4: String(data.last4 || ""), balanceMinor: data.balanceMinor }]);
      setGiftCardInput("");
    } catch {
      setGiftCardError(c("coGiftCardInvalid"));
    } finally {
      setGiftCardApplying(false);
    }
  };

  // A shared discount link (?discount=CODE) fills the box once, then checks it like a typed code;
  // the existing applied/refused messages are all the shopper sees. The server re-checks at payment.
  const sharedCode = useRef<"idle" | "filled" | "done">("idle");
  useEffect(() => {
    if (sharedCode.current !== "idle" || catalogState !== "ready" || !settings || appliedDiscount) return;
    const code = sharedDiscount();
    if (!code) return;
    sharedCode.current = "filled";
    setDiscountCode(code);
  }, [catalogState, settings, appliedDiscount]);
  useEffect(() => {
    if (sharedCode.current !== "filled" || !discountCode || discountCode !== sharedDiscount()) return;
    sharedCode.current = "done";
    clearSharedDiscount();
    void applyDiscount();
  }, [discountCode]);

  const removeDiscount = () => {
    setAppliedDiscount(null);
    setDiscountCode("");
    setDiscountError("");
  };



  const isFreeShipping  = appliedDiscount ? appliedDiscount.type === "freeship" : Boolean(autoPick?.freeShipping);
  const selectedShippingQuote = availableRates.find(rate => rate.id === fulfillmentSelection.optionId || rate.name === fulfillmentSelection.optionId);
  const selectedLocalQuote = localQuotes.find(quote => quote.id === fulfillmentSelection.optionId && quote.method === fulfillmentSelection.method);
  const shippingCost = !physicalItems.length ? 0 : fulfillmentSelection.method === "shipping" ? Number(selectedShippingQuote?.price || 0) : Number(selectedLocalQuote?.price || 0);
  const finalShipping   = isFreeShipping ? 0 : shippingCost;
  const itemsSubtotal   = cartTotal + freeGiftPrice;
  const beforeGiftCards = itemsSubtotal - discountAmount + finalShipping + taxCost;
  // Gift cards pay what is left, never other gift cards in the bag (same split as the server).
  const giftCardUse = useMemo(() => {
    let left = Math.max(0, Math.round((beforeGiftCards - giftCardLinesTotal) * 100));
    return giftCards.map(card => {
      const minor = Math.min(left, Math.max(0, card.balanceMinor));
      left -= minor;
      return { ...card, minor };
    });
  }, [giftCards, beforeGiftCards, giftCardLinesTotal]);
  const giftCardAmount = giftCardUse.reduce((sum, card) => sum + card.minor, 0) / 100;
  const finalTotal      = Math.round((beforeGiftCards - giftCardAmount) * 100) / 100;
  // The server priced the order differently (a price moved while the page was open) and the next Pay charges its amount:
  // Pay and the total show that amount until the shopper changes something that is priced again.
  const [serverTotal, setServerTotal] = useState<{ minor: number; currency: string } | null>(null);
  useEffect(() => { setServerTotal(null); }, [finalTotal, currency, cart, selectedPaymentMethod]);
  const totalText = serverTotal ? amountIn(serverTotal.minor / 100, serverTotal.currency) : formatPrice(finalTotal);
  // Tax is a real figure (even CA$0.00) once the tax rules are loaded and the address it
  // depends on names a country and, where it has a list, a recognised province/state.
  const taxAddressKnown = (address: any) => {
    const country = String(address?.country || "").trim();
    if (!country) return false;
    const regions = regionsFor(country);
    const state = String(address?.state || "").trim().toLowerCase();
    return !regions || regions.some(([code, name]) => code.toLowerCase() === state || name.toLowerCase() === state);
  };
  // Pickup: books are taxed at the chosen location, so nothing is known until one is picked;
  // any e-books in the bag also need the billing address.
  const pickupQuote = fulfillmentSelection.method === "pickup" ? localQuotes.find(quote => quote.id === fulfillmentSelection.optionId && quote.method === "pickup") : undefined;
  const taxKnown = catalogState === "ready" && (fulfillmentSelection.method === "pickup"
    ? !!pickupQuote && taxAddressKnown(pickupQuote.address) && (physicalSubtotalAfterDiscount >= Math.max(0, cartTotal - discountAmount) || taxAddressKnown(pickupNeedsAddress && !customer.billingAddress.state ? customer.address : customer.billingAddress))
    : taxAddressKnown(customer.address));

  useSEO({ title: flow.step === "confirming" ? c("coOrderNumber", { number: flow.orderId }) : c("seoCheckoutTitle"), description: c("seoCheckoutDescription") });

  // Track funnel + abandoned cart on email entry
  // Google Analytics checkout steps share one shape: the bag's CAD value and its books (CartContext prices are CAD).
  const ga4Bag = () => ({
    currency: "CAD",
    value: Math.round(cartRef.current.reduce((s: number, i: any) => s + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0) * 100) / 100,
    items: ga4Items(cartRef.current),
  });
  const ga4Day = () => new Date().toISOString().slice(0, 10);
  useEffect(() => {
    funnelApi.trackCheckoutStart();
    if (cartRef.current.length) ga4Once(`begin_checkout_${ga4Day()}`, "begin_checkout", ga4Bag());
    if (typeof window !== "undefined" && window.location.search.includes("preview=true")) {
      window.parent.postMessage({ type: "PREVIEW_READY" }, "*");
    }
  }, []);

  // The saved bag's id for this visit, also kept here so blocked storage doesn't make a new one each time.
  const recoveryCartRef = useRef<string | null>(null);
  // The saved bag's id, read the same way everywhere (the order's cartId, marking it recovered),
  // so a paying shopper with blocked storage never gets a "you left something" email.
  const currentCartId = () => safeSession.get("fm_checkout_cart_id") || recoveryCartRef.current;
  useEffect(() => {
    // The cookie banner lists cart reminders under Marketing: a shopper who declined gets none.
    // The Studio preview never saves a cart (its bag may be the display-only sample).
    if (inEditorPreview() || !customer.email || !customer.email.includes("@") || cart.length === 0 || !consentAllows("marketing")) return;
    const t = setTimeout(() => {
      let recoveryCartId = currentCartId();
      if (!recoveryCartId) {
        const newRef = doc(collection(db, "abandoned-carts"));
        recoveryCartId = newRef.id;
        safeSession.set("fm_checkout_cart_id", recoveryCartId);
      }
      recoveryCartRef.current = recoveryCartId;

      abandonedCartApi.upsert(recoveryCartId, {
        email: customer.email,
        items: cart.map(i => ({
          id: i.id,
          variantId: i.variantId || "",
          variantName: i.variantName || "",
          title: i.title,
          price: i.price,
          quantity: i.quantity,
          photoUrl: i.photoUrl || "",
          stripePriceId: i.stripePriceId || "",
          stockLimit: i.stockLimit ?? null,
          shippingProfileId: i.shippingProfileId || ""
        })),
        subtotal: cartTotal,
        customer,
      });
    }, 1500);
    return () => clearTimeout(t);
  }, [customer.email, cart, cartTotal]);

  // Fill an empty (or "Please select") state/province from the postal code.
  useEffect(() => {
    const current = cleanRegion(customer.address.state);
    if (current) return;
    const guess = provinceFromPostal(customer.address.country, customer.address.zip);
    if (guess || current !== customer.address.state) {
      setCustomer(prev => ({ ...prev, address: { ...prev.address, state: guess } }));
    }
  }, [customer.address.zip, customer.address.country, customer.address.state]);

  // A server "Discount code error: …" reply means only the code is the problem.
  const discountRejection = (data: any) => {
    const message = typeof data?.error === "string" ? data.error : "";
    if (data?.code === "gift_card_rejected") {
      return Object.assign(new Error(message), { giftCardRejected: true, reason: message.replace(/^Gift card error:\s*/i, "") || c("coGiftCardInvalid") });
    }
    if (data?.code === "nothing_to_charge") return Object.assign(new CopyError(checkoutDesign, "coGiftCardCovers"), { nothingToCharge: true });
    if (!/^Discount code error:/i.test(message)) return null;
    return Object.assign(new Error(message), { discountRejected: true, reason: message.replace(/^Discount code error:\s*/i, "") });
  };

  // A 400 from checkout carries the server's reason (stock, edition, delivery): show it.
  const serverRefusal = (response: Response, data: any) => {
    const message = typeof data?.error === "string" ? data.error.trim() : "";
    // The shopper's earlier attempt already took their money: show that order instead of charging again.
    if (response.status === 409 && data?.code === "previous_attempt_paid" && typeof data.previousOrderId === "string" && data.previousOrderId) {
      return Object.assign(new CopyError(checkoutDesign, "coPreviousPaid"), { previousPaidOrderId: data.previousOrderId as string });
    }
    // 429: too many tries in a few minutes. Its own words, not "the card payment couldn't be started".
    if (response.status !== 400 && response.status !== 409 && response.status !== 429) return null;
    // The shown rates were profile rates (the browser's carrier request failed or timed out) or old
    // carrier rates: fetch the carrier's rates again and make the shopper pick from them.
    if (shouldRefetchRates(data)) {
      chosenOption.current = null;
      setFulfillmentSelection(current => (current.method === "shipping" ? { ...current, optionId: "" } : current));
      setRatesRefresh(n => n + 1);
    }
    // Per-shopper hold cap (functions/stockHolds.js HOLD_LIMITS): the shop's own words.
    if (data?.code === "hold_limit") return new CopyError(checkoutDesign, "coHoldLimit");
    // Settings › General › Store status › Maintenance: the server refuses every new checkout.
    if (data?.code === "store_closed") return new CopyError(checkoutDesign, "coStoreClosed");
    return message ?new CopyError(checkoutDesign, "coServerRefused", { reason: message }) : null;
  };

  const needsDeliveryAddress = !digitalOnly && (fulfillmentSelection.method !== "pickup" || pickupNeedsAddress);
  // Live: the express wallet waits on it, and Pay lists it field by field.
  const detailProblems = useMemo(() => checkoutDetailProblems({
    name: customer.name, email: customer.email, address: customer.address, digitalOnly, needsDeliveryAddress,
  }), [customer.name, customer.email, customer.address, digitalOnly, needsDeliveryAddress]);
  // Bags the server will refuse at Pay (functions/stockHolds.js caps): say so before the card is typed.
  const holdIssues = useMemo(
    () => (catalogState === "ready" ? holdWarnings(cart, booksMap, holdLimitsFrom(settings)) : []),
    [cart, booksMap, settings?.stockHolds, catalogState],
  );
  // Studio: checkout with something wrong, as the preview's address asks (previewCheckoutTrouble.ts). Shoppers never get it.
  const [troubleState, setTroubleState] = useState(() => (inEditorPreview() ? troubleFrom(window.location.search) : null));
  useEffect(() => {
    if (!inEditorPreview()) return;
    const turn = () => { setNotice(null); setTroubleState(troubleFrom(window.location.search)); };
    window.addEventListener("popstate", turn);
    return () => window.removeEventListener("popstate", turn);
  }, []);
  const trouble = checkoutTrouble(troubleState, checkoutDesign, { amount: formatPrice(cartTotal), title: cart[0]?.title || "" });
  const bagShown = cart.length > 0;
  useEffect(() => {
    if (!troubleState || !bagShown) return;
    const field = troubleState === FIELDS_LINE ? undefined : Object.keys(trouble?.fields || {})[0] as DetailField | undefined;
    const find = () => field ? document.getElementById(detailInputId(field)) : [...document.querySelectorAll<HTMLElement>("[data-code-problem], [data-store-region=checkoutHoldWarning]"), noticeRef.current].find(el => el?.offsetParent);
    const show = () => find()?.scrollIntoView({ block: "center" });
    show();
    // Delivery prices and the card form arrive a moment later and push the message down: follow it until the page settles.
    const grown = new ResizeObserver(show), settled = window.setTimeout(() => grown.disconnect(), 4000);
    grown.observe(document.querySelector("main") || document.body);
    return () => { grown.disconnect(); window.clearTimeout(settled); };
  }, [troubleState, bagShown]); // eslint-disable-line react-hooks/exhaustive-deps
  // A field's message goes away as soon as it is fixed.
  useEffect(() => {
    setFieldErrors(prev => {
      const keys = Object.keys(prev) as DetailField[];
      if (!keys.length) return prev;
      const open = new Set(detailProblems.map(problem => problem.field));
      const kept = keys.filter(key => open.has(key));
      return kept.length === keys.length ? prev : Object.fromEntries(kept.map(key => [key, prev[key]]));
    });
    if (!detailProblems.length) clearNotice("fields");
  }, [detailProblems]);
  useEffect(() => { if (fulfillmentSelection.optionId) clearNotice("delivery"); }, [fulfillmentSelection.optionId]);
  // Leaving a box that is filled in wrongly says so there and then; an empty one waits for Pay.
  const checkField = (field: DetailField) => {
    const problem = detailProblems.find(p => p.field === field);
    const value = field === "email" ? customer.email : customer.address.zip;
    if (problem && value.trim()) setFieldErrors(prev => ({ ...prev, [field]: c(problem.copyKey) }));
  };
  // Names every field that needs fixing next to its box, then moves to the first (a mistyped
  // email means no confirmation and no e-book link).
  const showDetailProblems = () => {
    setFieldErrors(Object.fromEntries(detailProblems.map(problem => [problem.field, c(problem.copyKey)])));
    setNotice({ tone: "error", text: c("coErrShippingFields"), about: "fields" });
    const first = detailProblems[0].field;
    setTimeout(() => document.getElementById(detailInputId(first))?.focus(), 0);
  };

  // Overview › Marketing & traffic › "Where checkout loses people": how far each shopper got (once per step and session).
  const emailTyped = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(customer.email || "").trim());
  // Only once the address is complete: before that the rates are a placeholder estimate every shopper "sees".
  const deliveryPriceShown = cart.length > 0 && detailProblems.length === 0 && (digitalOnly || availableRates.length > 0 || localQuotes.length > 0);
  useEffect(() => { if (cart.length > 0 && emailTyped) void funnelApi.trackCheckoutStep("email"); }, [emailTyped, cart.length]);
  useEffect(() => { if (cart.length > 0 && detailProblems.length === 0) void funnelApi.trackCheckoutStep("address"); }, [detailProblems.length, cart.length]);
  useEffect(() => { if (deliveryPriceShown) void funnelApi.trackCheckoutStep("delivery"); }, [deliveryPriceShown]);
  // Which country's delivery price was seen, and then paid for: who delivery puts off.
  // Kept once seen, so someone who then picks it up in person still counts as having paid.
  const postedTo = deliveryPriceShown && !digitalOnly && availableRates.length > 0 && fulfillmentSelection.method === "shipping" ? customer.address.country : "";
  const deliverySeenRef = useRef("");
  useEffect(() => { if (postedTo) { deliverySeenRef.current = postedTo; void funnelApi.trackDelivery(postedTo, "seen"); } }, [postedTo]);
  // Google Analytics "add_shipping_info": the address is complete and a way to get the books is picked (once a day).
  useEffect(() => {
    if (!deliveryPriceShown || !cartRef.current.length || (!digitalOnly && !fulfillmentSelection.optionId)) return;
    ga4Once(`add_shipping_info_${ga4Day()}`, "add_shipping_info", { ...ga4Bag(), shipping_tier: digitalOnly ? "digital" : fulfillmentSelection.method });
  }, [deliveryPriceShown, digitalOnly, fulfillmentSelection.optionId, fulfillmentSelection.method]);

  const completePurchase = async () => {
    void funnelApi.trackCheckoutStep("pay");
    if (deliverySeenRef.current) void funnelApi.trackDelivery(deliverySeenRef.current, "pay");
    if (cartRef.current.length) ga4Once(`add_payment_info_${ga4Day()}`, "add_payment_info", { ...ga4Bag(), payment_type: String(selectedPaymentMethod || "").slice(0, 40) });
    if (catalogState !== "ready") {
      setNotice({ tone: "error", text: c(catalogState === "failed" ? "coCatalogFailed" : "coCatalogLoading") });
      return;
    }
    if (finalTotal > 0 && !selectedPaymentMethod.startsWith("manual_") && convertPrice(finalTotal) < MIN_CARD_CHARGE) {
      setNotice({ tone: "error", text: c("coBelowMinimum", { amount: amountIn(MIN_CARD_CHARGE, currency) }) });
      return;
    }
    if (selectedPaymentMethod === "stripe" && !stripeRoute.canPay && finalTotal > 0) {
      setNotice({ tone: "error", text: c("coStripeLoadError") });
      return;
    }
    const validBilling = fulfillmentSelection.method !== "pickup" || pickupNeedsAddress || [customer.billingAddress.country, customer.billingAddress.state].every(value => String(value || "").trim());
    const selectedOptionExists = !physicalItems.length || (fulfillmentSelection.method === "shipping"
      ? availableRates.some(rate => rate.id === fulfillmentSelection.optionId || rate.name === fulfillmentSelection.optionId)
      : localQuotes.some(quote => quote.id === fulfillmentSelection.optionId && quote.method === fulfillmentSelection.method));
    if (detailProblems.length) {
      void funnelApi.trackCheckoutStep("fields");
      showDetailProblems();
      return;
    }
    setFieldErrors({});
    if (termsRequired && !termsAccepted) {
      setTermsError(true);
      setNotice({ tone: "error", text: c("coErrTerms"), about: "terms" });
      setTimeout(() => document.getElementById("checkout-terms")?.focus(), 0);
      return;
    }
    if (!validBilling) {
      setNotice({ tone: "error", text: c("coErrPickupBillingFields") });
      return;
    }
    if (!selectedOptionExists) {
      setNotice({ tone: "error", text: c("coFulfillmentReview"), about: "delivery" });
      return;
    }
    setNotice(null);
    const payingByCardForm = useCardForm && selectedPaymentMethod === "stripe" && finalTotal > 0;
    if (payingByCardForm) {
      const cardError = (await cardFormRef.current?.validate()) ?? (cardFormRef.current ? null : c("coStripeLoadError"));
      if (cardError) {
        setNotice({ tone: "error", text: cardError, about: "card" });
        return;
      }
    }
    try {
      // Carrier address verification applies to shipped orders. Pickup has no
      // shipping address, and local delivery uses its configured postal zone.
      let addressVerified = fulfillmentSelection.method !== "shipping" || digitalOnly;
      let addressError = "";
      const valResponse = fulfillmentSelection.method === "shipping" && !digitalOnly ? await functionFetch("validateAddress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: {
            name: customer.name,
            street: customer.address.street,
            unit: customer.address.unit,
            city: customer.address.city,
            state: customer.address.state,
            zip: customer.address.zip,
            country: customer.address.country
          }
        })
      }).catch(() => null) : null;
      if (fulfillmentSelection.method === "shipping" && !digitalOnly && (!valResponse || !valResponse.ok)) {
        // The address checker is down or busy: take the order and flag the address for the
        // shop to confirm, rather than turning the shopper away.
        addressVerified = false;
        addressError = "verification_unavailable";
      } else if (valResponse) {
        const valData = await valResponse.json();
        // If verification is temporarily unavailable, publisher review remains required.
        addressVerified = valData.isValid === true && valData.unverified !== true;
        addressError = addressVerified ? "" : (valData.messages || []).map((m: any) => m.text).join(", ").slice(0, 2000);
      }

      const isManual = selectedPaymentMethod.startsWith("manual_");
      let manualMethod = null;
      if (isManual) {
        const manualId = selectedPaymentMethod.replace("manual_", "");
        manualMethod = (settings?.payments?.manualMethods || []).find((m: any) => m.id === manualId);
      }

      const referralSource = safeSession.get("referral_source");
      // Campaign tags, referring page and landing page (lib/visitSource.ts); null when nothing was recorded.
      const acquisition = orderAcquisition();

      const checkoutCartId = currentCartId();
      const orderData = {
        // Lowercased so Account › My orders (matched on the sign-in email) finds it.
        customer: { ...customer, email: String(customer.email || "").trim().toLowerCase() },
        // Lets the server stop the abandoned-cart email once this order is paid.
        ...(checkoutCartId ? { cartId: checkoutCartId } : {}),
        customerId: currentUser?.uid || null,
        referralSource: (referralSource || "direct").slice(0, 200),
        ...(acquisition ? { acquisition } : {}),
        ...(orderNoteBoxOn(checkoutDesign) && orderNote.trim() ? { orderNote: orderNote.trim().slice(0, 500) } : {}),
        addressVerified,
        addressError,
        items: cart.map(item => ({
          id: item.id,
          variantId: item.variantId || null,
          variantName: item.variantName || null,
          title: item.title,
          price: item.price,
          quantity: item.quantity,
          photoUrl: item.photoUrl,
          stripePriceId: item.stripePriceId || null,
          shippingProfileId: item.shippingProfileId || null,
          // The server re-prices extras from the catalog; only their ids and wording are used.
          ...(item.addOns?.length ? { addOns: item.addOns.map(addOn => ({ id: addOn.id, ...(addOn.text ? { text: addOn.text } : {}) })) } : {}),
          ...(item.giftCardDetails ? { giftCardDetails: item.giftCardDetails } : {}),
          ...(item.earlyPass ? { earlyPass: item.earlyPass } : {}),
        })),
        ...(giftCards.length ? { giftCards: giftCards.map(card => ({ code: card.code })) } : {}),
        subtotal: itemsSubtotal,
        discount: discountAmount,
        shipping: finalShipping,
        shippingMethod: fulfillmentSelection.method === "shipping" ? (selectedShippingQuote?.name || null) : null,
        ...(physicalItems.length ? { fulfillmentSelection } : {}),
        tax: taxCost,
        total: finalTotal,
        status: "pending_payment",
        paymentStatus: "unpaid",
        // Manual-payment orders never use this: the server builds them (createManualLocalOrder).
        paymentMethod: selectedPaymentMethod === "paypal" ? "PayPal" : "Stripe",
        paymentInstructions: "",
        testMode: settings?.payments?.testMode || false,
        appliedDiscount: appliedDiscount
          ? { id: appliedDiscount.id, code: appliedDiscount.code, type: appliedDiscount.type, value: appliedDiscount.value }
          : null,
        metadata: { userAgent: navigator.userAgent, platform: "web" }
      };
      
      // Save customer email in localStorage to recover cart on payment success landing
      safeLocal.set("last_customer_email", customer.email);
      
      // The code is part of the key: removing a refused code must make a fresh order, even when the total is unchanged.
      const cardKey = cardAttemptKey({ items: orderData.items, total: orderData.total, customer: orderData.customer, currency, fulfillmentSelection, discountCode: orderData.appliedDiscount?.code || null, giftCardCodes: giftCards.map(card => card.code), orderNote: (orderData as any).orderNote, addressVerified });
      // Same bag = same order; its PaymentIntent only while the server's holds are still alive.
      const reuse = payingByCardForm ? reusableCardOrder(pendingCardOrder.current, cardKey) : null;
      let orderId: string;

      // Gift cards are taken when the payment is confirmed: a manual payment (days later) can't use them.
      if (isManual && giftCards.length && finalTotal > 0) {
        setNotice({ tone: "error", text: c("coGiftCardManual") });
        return;
      }

      // A $0 order (100% discount, free e-book) has nothing to charge: the server prices it
      // and completes it only when its own total is zero.
      // The server said gift cards (or an offer only it could see) cover everything: complete without a card.
      if (finalTotal === 0 || serverSaysFree.current) {
        serverSaysFree.current = false;
        const freeOrderId = await saveOrder(() => adminApi.createOrder({ ...orderData, paymentMethod: "Free" }), checkoutDesign);
        const response = await functionFetch("createStripeCheckoutSession", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "completeFreeOrder", orderId: freeOrderId, ...previousAttemptFields(), currency: currency.toLowerCase() }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw discountRejection(result) || serverRefusal(response, result) || new CopyError(checkoutDesign, "coFreeOrderError");
        purchaseNavigating.current = true;
        window.location.href = `${window.location.origin}${import.meta.env.BASE_URL}checkout?success=true&order_id=${encodeURIComponent(freeOrderId)}`;
        return;
      }

      // Every manual-payment order is created by Functions from a whitelisted draft
      // and the current server catalog/config. No client totals can reach it.
      if (isManual) {
        const response = await functionFetch("createStripeCheckoutSession", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "createManualLocalOrder",
            manualMethodId: manualMethod?.id,
            ...previousAttemptFields(),
            currency: currency.toLowerCase(),
            orderDraft: {
              customer,
              items: cart.map(item => ({ id: item.id, variantId: item.variantId || null, quantity: item.quantity,
                ...(item.addOns?.length ? { addOns: item.addOns.map(addOn => ({ id: addOn.id, ...(addOn.text ? { text: addOn.text } : {}) })) } : {}),
                ...(item.giftCardDetails ? { giftCardDetails: item.giftCardDetails } : {}),
                ...(item.earlyPass ? { earlyPass: item.earlyPass } : {}) })),
              ...(physicalItems.length ? { fulfillmentSelection } : {}),
              ...(orderData.shippingMethod ? { shippingMethod: orderData.shippingMethod } : {}),
              ...(checkoutCartId ? { cartId: checkoutCartId } : {}),
              referralSource: orderData.referralSource,
              ...(acquisition ? { acquisition } : {}),
              ...(appliedDiscount?.code ? { appliedDiscount: { code: appliedDiscount.code } } : {}),
              ...(orderNoteBoxOn(checkoutDesign) && orderNote.trim() ? { orderNote: orderNote.trim().slice(0, 500) } : {}),
            },
          }),
        });
        const result = await response.json();
        if (!response.ok || !result.orderId) throw discountRejection(result) || serverRefusal(response, result) || new CopyError(checkoutDesign, "coManualOrderError");
        orderId = result.orderId;
        if (result.trackingKey) rememberOrderAccess(orderId, result.trackingKey);
      } else {
        orderId = reuse ? reuse.orderId : await saveOrder(() => adminApi.createOrder(orderData), checkoutDesign);
      }
      // The order this attempt replaces (named once, below), then this one for the next retry.
      const supersededOrderId = previousAttempt();
      rememberAttempt(orderId);

      if (isManual) {
        purchaseNavigating.current = true;
        window.location.href = `${window.location.origin}${import.meta.env.BASE_URL}checkout?success=true&order_id=${orderId}&manual=true`;
        return;
      }

      if (selectedPaymentMethod === "paypal") {
        const returnUrl = `${window.location.origin}${import.meta.env.BASE_URL}checkout`;
        const paypalResponse = await functionFetch("createPayPalOrder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, currency: currency.toLowerCase(), returnUrl, ...previousAttemptFields(supersededOrderId || "") }),
        });
        const paypalData = await paypalResponse.json();
        if (!paypalResponse.ok) throw discountRejection(paypalData) || serverRefusal(paypalResponse, paypalData) || new CopyError(checkoutDesign, "coPaypalError");
        if (!paypalData.approvalUrl) throw new CopyError(checkoutDesign, "coErrPaypalUrl");
        // Same safeguard as the card form: if the server priced the order differently from the total on
        // screen (live catalog or exchange rate moved), say so before PayPal shows another amount.
        // Pressing PayPal again with that same amount confirms it.
        const paypalMinor = Number(paypalData.amount);
        if (Number.isFinite(paypalMinor) && paypalMinor > 0) {
          const paypalCurrency = String(paypalData.currency || currency).toLowerCase();
          const seen = paypalConfirmedAmount.current;
          const shownMinor = Math.round(convertPrice(finalTotal) * 100);
          if (totalNeedsConfirming(paypalMinor, shownMinor, paypalCurrency) && !(seen && seen.amount === paypalMinor && seen.currency === paypalCurrency)) {
            paypalConfirmedAmount.current = { amount: paypalMinor, currency: paypalCurrency };
            setNotice({ tone: "error", text: c("coTotalChanged", { amount: amountIn(paypalMinor / 100, paypalCurrency) }) });
            return;
          }
        }
        purchaseNavigating.current = true;
        window.location.href = paypalData.approvalUrl;
        return;
      }

      // Tell the backend exactly where this checkout page lives. On GitHub
      // Pages the site sits under a sub-path, so origin alone is not enough
      // for Stripe's success/cancel redirects.
      const returnUrl = `${window.location.origin}${import.meta.env.BASE_URL}checkout`;

      const successUrl = `${returnUrl}?success=true&order_id=${encodeURIComponent(orderId)}`;

      if (payingByCardForm) {
        // Lock recovery before requesting an intent: even a lost response may
        // have created a payment. Do not offer a competing hosted route.
        setInlineAttemptStarted(true);
        let clientSecret = reuse?.clientSecret || "";
        let intentAmount = reuse?.clientSecret ? reuse.amount : undefined;
        let intentCurrency = reuse?.clientSecret ? reuse.currency : undefined;
        // Remember the order before asking for a payment, so a retry reuses it instead of
        // leaving another unpaid order behind.
        pendingCardOrder.current = reuse?.clientSecret ? reuse : { key: cardKey, orderId, clientSecret: "", createdAt: Date.now() };
        // A reused order whose PaymentIntent has aged out may already be paid (a confirm whose answer never
        // reached this tab). Ask before creating another payment, and open the order if it went through.
        if (!clientSecret && reuse) {
          const statusRes = await functionFetch("createStripeCheckoutSession", {
            method: "POST",
            headers: await orderAccessHeaders(orderId),
            body: JSON.stringify({ action: "status", orderId }),
          }).catch(() => null);
          const statusData = statusRes && statusRes.ok ? await statusRes.json().catch(() => null) : null;
          if (paymentSettled(statusData?.status)) {
            pendingCardOrder.current = null;
            purchaseNavigating.current = true;
            window.location.href = successUrl;
            return;
          }
        }
        if (!clientSecret) {
          const intentResponse = await functionFetch("createStripeCheckoutSession", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId, currency: currency.toLowerCase(), returnUrl, paymentElement: true, ...previousAttemptFields(supersededOrderId || "") }),
          });
          const intentData = await intentResponse.json();
          if (!intentResponse.ok || !intentData.clientSecret) {
            // Nothing was created, so the card form may be reloaded or retried.
            setInlineAttemptStarted(false);
            throw discountRejection(intentData) || serverRefusal(intentResponse, intentData) || new CopyError(checkoutDesign, "coStripeError");
          }
          const madeAttempt: PendingCardOrder = { key: cardKey, orderId, clientSecret: intentData.clientSecret, createdAt: Date.now(), amount: Number(intentData.amount), currency: String(intentData.currency || currency).toLowerCase() };
          // The shop switched test/live mode after this page loaded: the card form's key
          // can't confirm the server's payment. Stop before charging; a reload fixes it.
          const formMode = /^pk_live_/.test(String(stripePublicKey || "")) ? "live" : /^pk_test_/.test(String(stripePublicKey || "")) ? "test" : null;
          if (intentData.stripeMode && formMode && intentData.stripeMode !== formMode) throw new CopyError(checkoutDesign, "coStripeError");
          clientSecret = intentData.clientSecret;
          intentAmount = madeAttempt.amount;
          intentCurrency = madeAttempt.currency;
          pendingCardOrder.current = madeAttempt;
        }
        // The server prices from the live catalog. If its amount differs from the total on Pay, a kept payment's too, stop
        // before charging so the shopper confirms the real amount. Small gaps are rounding (the server rounds per line) or
        // today's exchange rate; only a real difference stops here. The order and payment are kept, so pressing Pay again
        // confirms the amount shown in the message instead of starting over.
        const shownMinor = serverTotal?.minor ?? Math.round(convertPrice(finalTotal) * 100);
        const dueCurrency = intentCurrency || currency;
        if (Number(intentAmount) > 0 && totalNeedsConfirming(Number(intentAmount), shownMinor, dueCurrency)) {
          setInlineAttemptStarted(false);
          setServerTotal({ minor: Number(intentAmount), currency: dueCurrency });
          setNotice({ tone: "error", text: c("coTotalChanged", { amount: amountIn(Number(intentAmount) / 100, dueCurrency) }) });
          return;
        }
        // Stripe confirms only when the card form's amount is exactly the PaymentIntent's (the
        // server rounds per line, so the screen total can be a few cents off).
        if (Number(intentAmount) > 0) cardFormRef.current!.setAmount(Number(intentAmount), intentCurrency || currency);
        const result = await cardFormRef.current!.confirm(clientSecret, successUrl);
        if (result.error) {
          cardFormRef.current?.releaseAmount();
          // A payment that fails for a reason other than the card (already paid in another tab, a lost
          // connection) may have gone through: ask the server before inviting another try.
          if (mayHaveGoneThrough(result.errorType)) {
            const statusRes = await functionFetch("createStripeCheckoutSession", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "status", orderId, paymentIntentId: intentIdOf(clientSecret) }),
            }).catch(() => null);
            const statusData = statusRes && statusRes.ok ? await statusRes.json().catch(() => null) : null;
            if (paymentSettled(statusData?.status)) {
              pendingCardOrder.current = null;
              purchaseNavigating.current = true;
              window.location.href = `${successUrl}&payment_intent=${encodeURIComponent(intentIdOf(clientSecret))}`;
              return;
            }
          }
          // Not confirmed: the kept order/intent is reused by the next Pay, so a failed form may be reloaded.
          setInlineAttemptStarted(false);
          void funnelApi.trackCheckoutStep("declined");
          setNotice({ tone: "error", text: result.error, about: "card" });
          return;
        }
        pendingCardOrder.current = null;
        purchaseNavigating.current = true;
        window.location.href = `${successUrl}&payment_intent=${encodeURIComponent(result.paymentIntentId || "")}`;
        return;
      }

    } catch (err: any) {
      // No payment was confirmed on this path (pendingCardOrder still remembers the order for the retry),
      // so "Reload payment form" may be offered again if the card form fails.
      setInlineAttemptStarted(false);
      cardFormRef.current?.releaseAmount();
      if (err?.previousPaidOrderId) {
        // Never charge twice: open the earlier, paid order's confirmation instead.
        pendingCardOrder.current = null;
        purchaseNavigating.current = true;
        window.location.href = `${window.location.origin}${import.meta.env.BASE_URL}checkout?success=true&order_id=${encodeURIComponent(err.previousPaidOrderId)}&previous_paid=true`;
        return;
      }
      if (err?.nothingToCharge) {
        // Pressing Pay again places the order with nothing to charge (the server checks its own total).
        serverSaysFree.current = true;
        setNotice({ tone: "info", text: c("coGiftCardCovers") });
        return;
      }
      if (err?.giftCardRejected) {
        // The server refused a gift card (used up, disabled…): take the cards off so the shopper can retry.
        setGiftCards([]);
        setGiftCardOpen(true);
        setGiftCardError(err.reason);
        setNotice({ tone: "error", text: c("coGiftCardRejected", { reason: err.reason }) });
        return;
      }
      if (err?.discountRejected) {
        // The server refused the code (expired, already used, wrong email…): take it off
        // so the next attempt can go through, and say why next to the code box.
        setAppliedDiscount(null);
        setDiscountOpen(true);
        setDiscountError(err.reason);
        setNotice({ tone: "error", text: c("coDiscountRejected", { reason: err.reason }) });
        return;
      }
      void funnelApi.trackCheckoutStep("failed");
      // Caught here, so the shop's error watch never sees it unless told: the owner gets an alert (admin/shopErrors.ts).
      if (isShopFault(err)) reportClientError("script", faultDetail(err), "checkout");
      setNotice({ tone: "error", text: checkoutFailureText(err, checkoutDesign) });
    }
  };

  // The Studio preview runs the real checkout: never create an order or a payment from it.
  const handleCompletePurchase = () => (typeof window !== "undefined" && window.location.search.includes("preview=true"))
    ? setNotice({ tone: "info", text: c("coPreviewNoPay") })
    : submitPurchase.current(async () => {
    dispatchFlow({ type: "pay" });
    try {
      await completePurchase();
      return purchaseNavigating.current;
    } finally {
      dispatchFlow({ type: "payEnded", leaving: purchaseNavigating.current });
    }
  });

  // Browser Back from PayPal restores this page (state intact) with Pay still locked for the
  // navigation that never finished: unlock it.
  useEffect(() => onPageRestored(window, () => {
    purchaseNavigating.current = false;
    submitPurchase.current.reset();
    dispatchFlow({ type: "restored" });
  }), []);

  useEffect(() => {
    const landing = readReturn(window.location.search, window.location.pathname);
    if (!landing.landing) {
      if (landing.canceled) setNotice({ tone: "info", text: c("coPaymentCanceled") });
      return;
    }

    let cancelled = false;
    const { orderId: oid, stripeSessionId, stripeIntentId, settledUrl, paypal: isPayPalReturn, manual: isManualReturn, previousPaid: isPreviousPaid } = landing;
    // Studio's sample order: the thank-you page with nothing read, charged or cleared, before any of a real return's steps.
    if (oid === PREVIEW_ORDER_ID && inEditorPreview()) {
      const show = () => {
        if (readReturn(window.location.search, window.location.pathname).orderId !== PREVIEW_ORDER_ID) return;
        const as = afterPayingFrom(window.location.search);
        setSuccessOrder(previewSampleOrder((window as any).__studioPreviewState?.books || [], as));
        previewLanding(as).forEach(dispatchFlow);
      };
      show();
      // Studio turns from one of these pages to another in place, without loading the shop again.
      window.addEventListener("popstate", show);
      return () => window.removeEventListener("popstate", show);
    }
    // Drop the one-time return flags so a refresh doesn't replay this landing. A PayPal return keeps its token in the
    // URL until the capture has run, so a refresh mid-capture retries it instead of losing the payment.
    if (!isPayPalReturn) window.history.replaceState(null, "", settledUrl);
    dispatchFlow({ type: "landed", orderId: oid, manual: isManualReturn, previousPaid: isPreviousPaid });

    // Orders aren't publicly readable: the server returns this one for the email it was placed with.
    const lookupEmail = (() => { try { return localStorage.getItem("last_customer_email") || ""; } catch { return ""; } })();
    (async () => {
      try {
        if (isManualReturn) {
          const order: any = await adminApi.getPublicOrder(oid, { email: lookupEmail }).catch(() => null);
          if (cancelled) return;
          if (order) setSuccessOrder(order);
          clearCart();
          forgetAttempt(oid);
          const email = order?.customer?.email || safeLocal.get("last_customer_email") || "";
          const recoveryCartId = currentCartId() || `active_${email.toLowerCase()}`;
          abandonedCartApi.markRecovered(recoveryCartId);
          safeSession.remove("fm_checkout_cart_id"); recoveryCartRef.current = null;
          return;
        }
        if (stripeSessionId.startsWith("cs_") || stripeIntentId.startsWith("pi_")) {
          // Ask Stripe whether this session was actually completed. "open" means
          // the shopper came back without paying — send them back to the form.
          const statusRes = await functionFetch("createStripeCheckoutSession", {
            method: "POST",
            headers: await orderAccessHeaders(oid),
            body: JSON.stringify({ action: "status", orderId: oid, sessionId: stripeSessionId, paymentIntentId: stripeIntentId }),
          }).catch(() => null);
          const statusData = statusRes && statusRes.ok ? await statusRes.json() : null;
          if (cancelled) return;
          dispatchFlow({ type: "stripeStatus", status: statusData?.status });
          if (statusData?.status === "open" || statusData?.status === "expired") {
            window.history.replaceState(null, "", window.location.pathname);
            setNotice({ tone: "info", text: c("coPaymentNotFinished") });
            return;
          }
          // Stripe took the payment (or a bank debit is under way): the bag is bought, even if the webhook is still on
          // its way. A debit can still fail, so it is not "paid".
          if (stripeTookPayment(statusData?.status)) {
            clearCart();
            forgetAttempt(oid);
          }
        }
        if (isPayPalReturn) {
          const paypalOrderId = landing.paypalToken;
          const captureResponse = paypalOrderId ? await functionFetch("capturePayPalOrder", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: oid, paypalOrderId }),
          }).catch(() => null) : null;
          if (cancelled) return;
          if (!captureResponse || !captureResponse.ok) {
            // No money was taken: never show the "thank you / payment went through" screen.
            window.history.replaceState(null, "", window.location.pathname);
            dispatchFlow({ type: "paypalFailed" });
            setNotice({ tone: "error", text: c(paypalOrderId ? "coPaypalCaptureError" : "coErrPaypalToken") });
            return;
          }
          window.history.replaceState(null, "", settledUrl);
        }

        // Firestore is authoritative. URL flags and the capture HTTP response
        // never confirm payment on their own; wait for the paid order update.
        for (let attempt = 0; attempt < 12 && !cancelled; attempt++) {
          const order: any = await adminApi.getPublicOrder(oid, { email: lookupEmail }).catch(() => null);
          if (cancelled) return;
          if (order) setSuccessOrder(order);
          dispatchFlow({ type: "orderSeen", paymentStatus: order?.paymentStatus });
          if (order?.paymentStatus === "paid") {
            forgetAttempt(oid);
            // After "your earlier payment already went through", a bag of different books is a new
            // purchase in progress: leave it alone and don't count the old order's purchase again.
            if (isPreviousPaid && !sameOrderLines(cartRef.current, order.items)) return;
            clearCart();
            funnelApi.trackPurchase(oid, order);
            const email = order.customer?.email || safeLocal.get("last_customer_email") || "";
            const recoveryCartId = currentCartId() || `active_${email.toLowerCase()}`;
            abandonedCartApi.markRecovered(recoveryCartId);
            safeSession.remove("fm_checkout_cart_id"); recoveryCartRef.current = null;
            return;
          }
          if (order?.paymentStatus === "pending") {
            clearCart();
            forgetAttempt(oid);
            funnelApi.trackPurchase(oid, order);
            const email = order.customer?.email || safeLocal.get("last_customer_email") || "";
            const recoveryCartId = currentCartId() || `active_${email.toLowerCase()}`;
            abandonedCartApi.markRecovered(recoveryCartId);
            safeSession.remove("fm_checkout_cart_id"); recoveryCartRef.current = null;
            return;
          }
          await new Promise(resolve => setTimeout(resolve, 2500));
        }
        if (!cancelled) dispatchFlow({ type: "gaveUp" });
      } catch (err) {
        if (!cancelled) dispatchFlow({ type: "gaveUp" });
        console.error("Failed to confirm payment on success landing", err);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  // The sample order's books: read after it was shown.
  useEffect(() => {
    if (successOrder?.sample && !successOrder.items.length && books.length) setSuccessOrder(previewSampleOrder(books, afterPayingFrom(window.location.search)));
  }, [successOrder, books]);

  // ── Success screen ──────────────────────────────────────────────────────────
  if (flow.step === "confirming") {
    return <CheckoutThanks c={c} design={checkoutDesign} view={confirmationView(flow, successOrder)} order={successOrder} orderNumber={shownOrderNumber(successOrder, flow.orderId)} previousPaid={flow.previousPaid}
      email={successOrder?.customer?.email || customer.email || ""} offerAccount={!currentUser && accountsEnabled(checkoutDesign)} booksMap={booksMap} formatPrice={formatPrice} shopEmail={settings?.info?.email || ""} />;
  }

  // ── Empty cart ──────────────────────────────────────────────────────────────
  if (cart.length === 0 || trouble?.empty) {
    return (
      <div data-fm-store data-studio-target="copy:Checkout|style:checkout" data-studio-label="Checkout" data-fm-checkout className="h-screen fm-surface text-white flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
        <StorefrontThemeStyle design={checkoutDesign} />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(var(--accent-rgb,232,64,42),0.08)_0%,transparent_70%)] pointer-events-none" />
        {/* The empty bag is the page's main content (a landmark, so screen readers can jump to it). */}
        <main {...regionProps("checkoutEmpty")} className="relative z-10 flex flex-col items-center">
          <div className="w-20 h-20 rounded-[1.5rem] bg-white/5 border border-white/10 flex items-center justify-center mb-8">
            <Package size={36} className="text-white/20" strokeWidth={1} />
          </div>
          <p className="text-[9px] font-black tracking-[0.5em] text-white/20 uppercase mb-4">{c("coEmptyEyebrow")}</p>
          {/* The page's only heading, so it is its level-one heading (aria-level keeps the tag and its look). */}
          <h2 aria-level={1} className="text-4xl font-black tracking-tighter uppercase italic text-white mb-12">{c("coEmptyTitle")}</h2>
          {/* The bag emptied itself here (everything sold out or came off sale): say why. */}
          {notice && <p role="status" className="max-w-sm -mt-6 mb-10 text-sm leading-relaxed opacity-70">{notice.text}</p>}
          <Link to="/"
            className="fm-active px-10 py-4 rounded-2xl text-[10px] font-black tracking-[0.3em] uppercase hover:bg-white/90 transition-all active:scale-95">
            {c("coEmptyButton")}
          </Link>
        </main>
      </div>
    );
  }

  // ── Main checkout ───────────────────────────────────────────────────────────
  const hasStripe = Boolean(settings?.payments?.stripe?.connected);
  const hasPaypal = Boolean(settings?.payments?.paypal?.connected);
  const configuredManualMethods = settings?.payments?.manualMethods;
  const enabledManualMethods = (Array.isArray(configuredManualMethods) ? configuredManualMethods : []).filter((method: any) => method.enabled);
  // Physical books with no delivery option chosen yet: the total isn't final, so don't present one.
  const needsDeliveryChoice = physicalItems.length > 0 && !(fulfillmentSelection.method === "shipping" ? selectedShippingQuote : selectedLocalQuote);
  const showTotalOnPay = !checkoutDesign.hidePayButtonTotal && cart.length > 0 && !needsDeliveryChoice;
  const nothingToPay = finalTotal <= 0 && cart.length > 0 && !needsDeliveryChoice && catalogState === "ready";
  const payLabel = nothingToPay ? c("coPlaceOrder") : selectedPaymentMethod === "stripe" ? c("coPay") : selectedPaymentMethod === "paypal" ? c("coPayPal") : c("coPlaceOrder");
  const payTotal = showTotalOnPay && !nothingToPay ? totalText : "";
  // The Pay button's words with the live total kept out of page translation (a translated number stops updating).
  const TOTAL_SLOT = "\u0000";
  // A greyed button with an old price looks broken: say what it waits for.
  const ratesPending = shippoRatesLoading && !digitalOnly && physicalItems.length > 0 && fulfillmentSelection.method === "shipping";
  const barWords = ratesPending ? c("coPayWait") : selectedPaymentMethod === "stripe" && payTotal ? c("coPayWithTotal", { total: TOTAL_SLOT }) : (payTotal ? `${payLabel} ${TOTAL_SLOT}` : payLabel);
  const barParts = barWords.split(TOTAL_SLOT);
  const barLabel = barParts.length > 1
    ? <>{barParts[0]}<span translate="no">{payTotal}</span>{barParts.slice(1).join(payTotal)}</>
    : barWords;
  // Also waits while carrier rates load (the picker shows the loading words), instead of "choose an option".
  const payDisabled = isCompleting || catalogState !== "ready" || ratesPending || (finalTotal > 0 && selectedPaymentMethod === "stripe" && !stripeRoute.canPay) || (finalTotal > 0 && !hasStripe && !hasPaypal && enabledManualMethods.length === 0);
  const labelsAbove = checkoutLabelsAbove(checkoutDesign);
  const payTabs = checkoutPayTabs(checkoutDesign);
  const payBar = checkoutPayBarOn(checkoutDesign);
  const slipNumbers = checkoutDesign.checkoutSlipNumbers ?? false;
  const [brandLead, brandLast] = splitBrand(c("coBrand"));
  const showShipTo = fulfillmentSelection.method !== "pickup" || pickupNeedsAddress;
  const sectionOrder = ["contact", ...(showShipTo ? ["shipTo"] : []), ...(digitalOnly ? [] : ["delivery"]), "pay"];
  const mark = (key: string) => checkoutMarker(checkoutDesign, sectionOrder.indexOf(key));
  const itemCount = c(cartCount === 1 ? "coItemCountOne" : "coItemCountMany", { count: cartCount });
  const slipDate = new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const discountBoxOn = checkoutDesign.showCheckoutDiscountBox !== false || Boolean(appliedDiscount) || Boolean(discountCode) || Boolean(trouble?.code);
  const giftCardBoxOn = checkoutDesign.showCheckoutGiftCardBox !== false || Boolean(trouble?.giftCard);
  const noteBoxOn = orderNoteBoxOn(checkoutDesign);
  const policyLinks = checkoutPolicies.map((k, i) => (
    <span key={k}>
      {i > 0 && (i === checkoutPolicies.length - 1 ? ` ${c("coPolicyAnd")} ` : ", ")}
      <Link to={`/page/${policySlug(k)}`} target="_blank" rel="noopener" className="underline underline-offset-2">{policyTitle(checkoutDesign, k)}</Link>
    </span>
  ));

  // The line under Pay: the terms first, then the other policies the shop has written.
  const POLICY_WORDS = { terms: "coPayTermsLink", shipping: "coPayShippingLink", returns: "coPayReturnsLink", privacy: "coPayPrivacyLink" } as const;
  const policyWord = (k: keyof typeof POLICY_WORDS) => <Link to={`/page/${policySlug(k)}`} target="_blank" rel="noopener">{c(POLICY_WORDS[k])}</Link>;
  const otherPolicies = checkoutPolicies.filter(k => k !== "terms");
  const payFine = checkoutPolicies.length > 0 && <>
    {checkoutPolicies.includes("terms") && <>{c("coPayTerms")} {policyWord("terms")}. </>}
    {otherPolicies.length > 0 && <>{c("coPaySee")}{" "}
      {otherPolicies.map((k, i) => <React.Fragment key={k}>{i > 0 && (i === otherPolicies.length - 1 ? ` ${c("coPolicyAnd")} ` : ", ")}{policyWord(k)}</React.Fragment>)}.</>}
  </>;

  // The discount and gift card boxes and the order note: in the order box on computers, in the Pay section on phones and tablets.
  const codeBoxes = (
    <>
      {/* Hidden in Studio, the box still appears for a code already in play (a shared discount link or an applied code), so the shopper can always see and remove it. */}
      {discountBoxOn && (
        <div {...regionProps("checkoutDiscount")}>
          {!(checkoutDesign.openCheckoutDiscountBox || discountOpen || appliedDiscount || discountCode || trouble?.code) ? (
            <button type="button" onClick={() => setDiscountOpen(true)} data-studio-target="copy:Checkout" data-studio-label="Discount code link" className="fm-co-link">
              {c("coHaveCode")}
            </button>
          ) : (
            <div className="fm-co-code-row">
              <input
                type="text"
                value={discountCode}
                autoFocus={discountOpen && !discountCode}
                onChange={e => setDiscountCode(e.target.value.toUpperCase())}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); applyDiscount(); } }}
                placeholder={c("coDiscount")}
                aria-label={c("coDiscount")}
                disabled={Boolean(appliedDiscount)}
                // Locked while a code is being checked, so a late answer can't apply to a different code.
                readOnly={isApplying}
                aria-busy={isApplying}
                autoComplete="off"
                className="fm-co-input"
              />
              {appliedDiscount ? (
                <button type="button" onClick={removeDiscount} className="fm-co-btn-outline" aria-label={c("coDiscountRemove")}><X size={16} /></button>
              ) : (
                <button type="button" onClick={applyDiscount} disabled={isApplying || !discountCode} className="fm-co-btn-outline">
                  {isApplying ? <Loader2 size={16} className="animate-spin" /> : c("coApply")}
                </button>
              )}
            </div>
          )}
          {(discountError || trouble?.code) && <p role="alert" data-code-problem className="fm-co-error flex items-center gap-1.5"><AlertCircle size={14} className="shrink-0" />{discountError || trouble?.code}</p>}
          {appliedDiscount && <p className="fm-co-good mt-2 flex items-center gap-1.5 text-sm font-medium"><CheckCircle2 size={13} />{c("coDiscountApplied", { code: appliedDiscount.code })}</p>}
        </div>
      )}
      {autoBeatsCode && checkoutDesign.showCheckoutAutoDiscountHint !== false && (
        <div role="note" className="fm-co-box text-xs" data-studio-target="style:checkout|copy:Checkout" data-studio-label="Automatic offer hint">
          <p>{c("coAutoBetter", { title: autoPick?.discount?.title || "" })}</p>
          <button type="button" onClick={removeDiscount} className="mt-1.5 font-semibold underline underline-offset-4">{c("coAutoBetterRemove", { title: autoPick?.discount?.title || "" })}</button>
        </div>
      )}
      {giftCardBoxOn && (
        <div {...regionProps("checkoutGiftCard")}>
          {!(giftCardOpen || giftCards.length || giftCardInput || trouble?.giftCard) ? (
            <button type="button" onClick={() => setGiftCardOpen(true)} className="fm-co-link">
              {c("coGiftCardOpen")}
            </button>
          ) : (
            <>
              <div className="fm-co-code-row">
                <input
                  type="text"
                  value={giftCardInput}
                  autoFocus={giftCardOpen && !giftCardInput}
                  onChange={e => setGiftCardInput(e.target.value.toUpperCase())}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); applyGiftCard(); } }}
                  readOnly={giftCardApplying}
                  aria-busy={giftCardApplying}
                  placeholder={c("coGiftCardLabel")}
                  aria-label={c("coGiftCardLabel")}
                  autoComplete="off"
                  spellCheck={false}
                  className="fm-co-input"
                />
                <button type="button" onClick={applyGiftCard} disabled={giftCardApplying || !giftCardInput.trim()} className="fm-co-btn-outline">
                  {giftCardApplying ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /><span className="sr-only">{c("coGiftCardApplying")}</span></> : c("coGiftCardApply")}
                </button>
              </div>
              {(giftCardError || trouble?.giftCard) && <p role="alert" data-code-problem className="fm-co-error flex items-center gap-1.5"><AlertCircle size={14} className="shrink-0" />{giftCardError || trouble?.giftCard}</p>}
              {giftCards.map(card => (
                <p key={card.code} className="mt-2 flex items-center justify-between gap-2 text-xs font-medium" style={{ color: "var(--success)" }}>
                  <span className="flex items-center gap-1.5"><CheckCircle2 size={13} />{c("coGiftCardApplied", { last4: card.last4, balance: formatPrice(card.balanceMinor / 100) })}</span>
                  <button type="button" onClick={() => setGiftCards(current => current.filter(other => other.code !== card.code))} aria-label={c("coGiftCardRemoveAria", { last4: card.last4 })} className="underline underline-offset-4">{c("coGiftCardRemove")}</button>
                </p>
              ))}
              {giftCards.length > 0 && selectedPaymentMethod.startsWith("manual_") && finalTotal > 0 && (
                <p role="note" className="mt-2 text-xs">{c("coGiftCardManual")}</p>
              )}
            </>
          )}
        </div>
      )}
      {noteBoxOn && (
        <div data-studio-target="style:checkout|copy:Checkout" data-studio-label="Order note">
          {!(noteOpen || orderNote) ? (
            <button type="button" onClick={() => setNoteOpen(true)} className="fm-co-link">{c("coOrderNoteAdd")}</button>
          ) : (
            // Drawn twice (order box and, on phones, the Pay section), so the label wraps its box instead of naming an id.
            <label className="fm-co-field">
              <span className="fm-co-label fm-co-mono">{c("coOrderNote")}</span>
              {c("coOrderNoteHelp") && <span className="fm-co-note">{c("coOrderNoteHelp")}</span>}
              <textarea autoFocus={noteOpen && !orderNote} value={orderNote} onChange={e => setOrderNote(e.target.value.slice(0, 500))} maxLength={500} rows={3} className="fm-co-input" />
            </label>
          )}
        </div>
      )}
    </>
  );
  const hasCodeBoxes = discountBoxOn || giftCardBoxOn || noteBoxOn;

  return (
    <div data-fm-store data-studio-target="copy:Checkout|style:checkout" data-studio-label="Checkout" data-fm-checkout data-paybar={payBar ? "on" : "off"} className="fm-co min-h-screen bg-white font-sans text-slate-900 selection:bg-sky-100">
      <StorefrontThemeStyle design={checkoutDesign} />
      {checkoutSlipFontNames(checkoutDesign).map(name => <link key={name} rel="stylesheet" href={googleFontHref(name)} />)}
      <style>{checkoutSlipCss(checkoutDesign)}</style>
      {settings?.payments?.testMode && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-center text-sm font-medium text-amber-900">
          {c("coTestMode")}
        </div>
      )}

      <header {...regionProps("checkoutHeader")} className="fm-co-header">
        <Link to="/cart" className="fm-co-back fm-co-mono">
          <ChevronLeft size={16} aria-hidden="true" />
          <span className="fm-co-back-text">{c("coReturn")}</span>
        </Link>
        <Link to="/" className="fm-co-brand">
          {(checkoutDesign.checkoutBrandAccent ?? true) && brandLead ? <>{brandLead} <span className="fm-co-brand-accent">{brandLast}</span></> : c("coBrand")}
        </Link>
        <div className="fm-co-secure fm-co-mono">
          <Lock size={14} aria-hidden="true" />
          <span className="fm-co-secure-text">{c("coSecure")}</span>
        </div>
      </header>

      <PartPage design={checkoutDesign} surface="cartPage" part="checkout">
      <div className="fm-co-grid">
        <main {...regionProps("checkoutForm")} className="min-w-0">
          <LabelsAbove.Provider value={labelsAbove}>
          <form noValidate onSubmit={e => { e.preventDefault(); void handleCompletePurchase(); }}
            // Enter in a text box must not start a payment (implicit submission); only the Pay button does.
            onKeyDown={e => {
              const el = e.target as HTMLElement;
              if (e.key === "Enter" && el.tagName === "INPUT" && !["submit", "button", "checkbox", "radio", "image", "reset"].includes((el as HTMLInputElement).type)) e.preventDefault();
            }}
            id="fm-checkout-form" className="fm-co-form">
            {(checkoutDesign.checkoutShowPageTitle ?? true) && <h1 {...regionProps("checkoutPageTitle")} className="fm-co-title">{c("coPageTitle")}</h1>}
            {checkoutDesign.showCheckoutProgress && (
              <div {...regionProps("checkoutProgress")} className="fm-co-mono fm-co-muted flex items-center gap-2" aria-label={c("coProgressAria")}>
                <span style={{ color: "var(--accent)" }}>{c("coStepInfo")}</span>
                <span aria-hidden="true">›</span>
                <span>{c("coStepShipping")}</span>
                <span aria-hidden="true">›</span>
                <span>{c("coStepPayment")}</span>
              </div>
            )}

            <CheckoutAddressStep c={c} mark={mark} checkoutDesign={checkoutDesign} currentUser={currentUser} handleGoogleLogin={handleGoogleLogin} customer={customer} setCustomer={setCustomer}
              fieldErrors={trouble?.fields || fieldErrors} checkField={checkField} labelsAbove={labelsAbove} pinnedCountryCodes={pinnedCountryCodes} showShipTo={showShipTo} digitalOnly={digitalOnly} />

            {!digitalOnly && (
            <CheckoutDeliveryStep c={c} mark={mark} checkoutDesign={checkoutDesign} physicalItems={physicalItems} fulfillmentSelection={fulfillmentSelection} selectFulfillment={selectFulfillment}
              availableRates={availableRates} localQuotes={localQuotes} availableFulfillmentMethods={availableFulfillmentMethods} shippoRatesLoading={shippoRatesLoading} formatPrice={formatPrice}
              pickupNeedsAddress={pickupNeedsAddress} labelsAbove={labelsAbove} pinnedCountryCodes={pinnedCountryCodes} customer={customer} setCustomer={setCustomer} selectedLocalQuote={selectedLocalQuote} />
            )}

            <CheckoutPaymentStep c={c} mark={mark} checkoutDesign={checkoutDesign} needsDeliveryChoice={needsDeliveryChoice} formatPrice={formatPrice} finalTotal={finalTotal}
              payTabs={payTabs} hasStripe={hasStripe} hasPaypal={hasPaypal} isCompleting={isCompleting} selectedPaymentMethod={selectedPaymentMethod} setSelectedPaymentMethod={setSelectedPaymentMethod}
              enabledManualMethods={enabledManualMethods} hasCodeBoxes={hasCodeBoxes} codeBoxes={codeBoxes} holdIssues={trouble?.holds || holdIssues} notice={trouble?.notice || (nothingToPay && notice?.about === "card" ? null : notice)} noticeRef={noticeRef} catalogState={catalogState}
              termsRequired={termsRequired} termsAccepted={termsAccepted} setTermsAccepted={setTermsAccepted} termsError={termsError} policyLinks={policyLinks}
              payFine={payFine} payDisabled={payDisabled} payLabel={barLabel} nothingToPay={nothingToPay}
              stripeOption={hasStripe && (
              <StripePaymentSection
                design={checkoutDesign}
                tabs={payTabs}
                only={!hasPaypal && enabledManualMethods.length === 0}
                selected={selectedPaymentMethod === "stripe"}
                configured={useCardForm}
                canRetry={stripeRoute.canRetry}
                busy={isCompleting}
                onSelect={() => setSelectedPaymentMethod("stripe")}
                onRetry={() => {
                  if (inlineAttemptStarted || isCompleting) return;
                  setCardState("loading");
                  setCardFormAttempt(attempt => attempt + 1);
                  setNotice(null);
                }}
              >
                <StripeCardForm
                  key={cardFormAttempt}
                  ref={cardFormRef}
                  publishableKey={stripePublicKey}
                  amountCents={Math.round(convertPrice(finalTotal) * 100)}
                  currency={currency}
                  loadingText={c("coStripeLoading")}
                  errorText={c("coStripeLoadError")}
                  validationText={c("coCardValidationError")}
                  paymentErrorText={c("coCardPaymentError")}
                  onStateChange={setCardState}
                  expressText={c("coExpressCheckout")}
                  orText={c("coOr")}
                  expressWaitText={detailProblems.length > 0 ? c("coExpressWait") : ""}
                  onExpressBlocked={() => { if (detailProblems.length > 0 && !isCompleting) showDetailProblems(); }}
                  onEdit={() => clearNotice("card")}
                  showExpress={!checkoutDesign.hideCheckoutExpressWallets}
                  expressEnabled={expressWalletEnabled({ isCompleting, canPay: stripeRoute.canPay, needsDeliveryChoice, catalogReady: catalogState === "ready", total: finalTotal, problems: detailProblems, termsAccepted: !termsRequired || termsAccepted })}
                  onExpressConfirm={async () => { await handleCompletePurchase(); return purchaseNavigating.current; }}
                  fontName={checkoutDesign.checkoutFieldFont || checkoutDesign.checkoutFont || checkoutDesign.font || checkoutDesign.bodyFont || undefined}
                  fieldBackground={checkoutDesign.checkoutFieldBg || undefined}
                  fieldText={checkoutDesign.checkoutFieldText || undefined}
                  fieldBorder={checkoutDesign.checkoutFieldBorder || undefined}
                  accentColor={checkoutDesign.checkoutAccentColor || undefined}
                  fieldRadius={checkoutDesign.checkoutInputRadius}
                />
              </StripePaymentSection>
              )} />

            {checkoutDesign.showCheckoutTrustRow && (
              <footer data-studio-target="copy:Checkout|style:checkout" data-studio-label="Trust badges" className="fm-co-mono fm-co-muted flex flex-wrap justify-center gap-x-6 gap-y-2 border-t pt-6" style={{ borderColor: "var(--co-rule)" }}>
                <span>{c("coTrust1")}</span>
                <span>{c("coTrust2")}</span>
                <span>{c("coTrust3")}</span>
              </footer>
            )}
          </form>
          </LabelsAbove.Provider>
        </main>

        <CheckoutOrderSummary c={c} checkoutDesign={checkoutDesign} cart={cart} booksMap={booksMap} summaryOpen={summaryOpen} setSummaryOpen={setSummaryOpen}
          itemCount={itemCount} slipDate={slipDate} slipNumbers={slipNumbers} formatPrice={formatPrice} freeGift={freeGift} preorderShip={preorderShip}
          hasCodeBoxes={hasCodeBoxes} codeBoxes={codeBoxes} itemsSubtotal={itemsSubtotal} discountAmount={discountAmount} appliedDiscount={appliedDiscount} autoPick={autoPick}
          needsDeliveryChoice={needsDeliveryChoice} isFreeShipping={isFreeShipping} shippingCost={shippingCost}
          finalShipping={finalShipping} taxCost={taxCost} taxKnown={taxKnown} collectsTax={taxRates.length > 0} giftCardUse={giftCardUse} freeShipNudge={freeShipNudge} cartTotal={cartTotal} totalText={totalText} />
      </div>
      </PartPage>

      {payBar && (
        // Outside <main>, so it is its own named landmark (named by its Text & labels line) for screen readers.
        <aside {...regionProps("checkoutPayBar")} aria-label={c("coPayBarLabel")} className="fm-co-paybar">
          <button type="submit" form="fm-checkout-form" disabled={payDisabled} className="fm-co-paybtn">
            {isCompleting ? <><Loader2 size={20} className="animate-spin" aria-hidden="true" /> {c("coProcessing")}</> : <span>{barLabel}</span>}
          </button>
        </aside>
      )}

      <GlobalSections design={checkoutDesign} />
    </div>
  );
}
