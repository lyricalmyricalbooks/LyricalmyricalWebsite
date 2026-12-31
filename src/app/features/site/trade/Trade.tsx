// The bookshops' trade page (/trade): sign in, ask for access, order at trade prices, by card or on an invoice.
// functions/trade.js decides everything that matters (who may order, prices, stock, terms); this page shows it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { auth } from "../../../../lib/firebase";
import { tradeDeliveries, type TradeDelivery } from "../../../../shared/localFulfillment";
import { inEditorPreview } from "../../../lib/trackingGuard";
import { useSEO } from "../../../lib/seo";
import { PartPage } from "../../../components/PageStack";
import { GlobalSections } from "../../../components/sectionRender";
import { getCopy } from "../storeCopy";
import { StoreChrome } from "../StoreChrome";
import { StorefrontThemeStyle } from "../StorefrontThemeStyle";
import { useSiteData } from "../useSiteData";
import { TradeAsk, TradeWait } from "./TradeAsk";
import { TradeCheck } from "./TradeCheck";
import { TradeDone } from "./TradeDone";
import { TradeList } from "./TradeList";
import { ActionButton, booksWord, type Copy } from "./TradeParts";
import { TradeSignIn } from "./TradeSignIn";
import { tradeApi, TradeApiError } from "./tradeApi";
import { bagItems, bagLines, EMPTY_ADDRESS, errorKey, fitBag, orderAgain, type TradeAccount, type TradeBag, type TradeOrderRow, type TradeQuote, type TradeReceipt } from "./tradePage";
import { TRADE_CSS, tradeFrame } from "./tradeStyle";
import { PREVIEW_STEPS, sampleAccount, sampleDeliveries, sampleQuote, SAMPLE_BAG_SIZE, type PreviewStep } from "./tradePreview";

type View = "list" | "check" | "done" | "orders";
const RECEIPT = "fm_trade_receipt";
const bagName = (email: string) => `fm_trade_bag:${email}`;
const store = {
  read<T>(where: () => Storage, key: string): T | null { try { return JSON.parse(where().getItem(key) || "null"); } catch { return null; } },
  write(where: () => Storage, key: string, value: unknown) { try { if (value == null) where().removeItem(key); else where().setItem(key, JSON.stringify(value)); } catch { /* storage blocked: nothing is kept */ } },
};
const local = () => localStorage, session = () => sessionStorage;

export default function TradePage() {
  return <StoreChrome surface="tradePage"><main className="contents"><TradeContent /></main></StoreChrome>;
}

function TradeContent() {
  const preview = inEditorPreview();
  const { settings, books } = useSiteData();
  const design = settings?.design;
  const c = useCallback<Copy>((key, vars) => getCopy(design, key, vars), [design]);
  useSEO({ title: c("tradeTitle"), description: c("tradeSeoDescription"), noindex: true });

  return (
    <div data-fm-store data-studio-target="style:bookshops|copy:Bookshops page|style:colors" data-studio-label="Bookshops page" className="fm-page text-white flex flex-1 flex-col">
      <StorefrontThemeStyle design={design} />
      <style>{TRADE_CSS}</style>
      <PartPage design={design} surface="tradePage" part="trade" books={books}>
        {preview ? <TradePreview c={c} design={design} books={books} local={settings?.localFulfillment} /> : <TradeLive c={c} settings={settings} />}
      </PartPage>
      <GlobalSections design={design} books={books} />
    </div>
  );
}

const Waiting = ({ c }: { c: Copy }) => <div className="fm-trade" style={{ display: "grid", placeItems: "center", minHeight: "50vh" }}><Loader2 size={26} className="animate-spin" role="status" aria-label={c("tradeLoading")} style={{ color: "var(--accent)" }} /></div>;

function TradeLive({ c, settings }: { c: Copy; settings: any }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [account, setAccount] = useState<TradeAccount | null>(null);
  const [failed, setFailed] = useState("");
  const [view, setView] = useState<View>("list");
  const [bag, setBag] = useState<TradeBag>({});
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [way, setWay] = useState("ship");
  const [receipt, setReceipt] = useState<{ order: TradeReceipt; settled: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const [backProblem, setBackProblem] = useState("");
  const current = useRef("");

  const show = (next: View, note = "") => { setView(next); setNotice(note); window.scrollTo(0, 0); };
  const load = useCallback(async (who: string, first: boolean) => {
    try {
      const data = await tradeApi.me();
      // Another shop signed in on this computer meanwhile: its page loads on its own.
      if (current.current !== who) return;
      setFailed(""); setAccount(data);
      if (data.address && first) setAddress({ ...EMPTY_ADDRESS, ...data.address });
      setBag(bag => fitBag(first ? store.read<TradeBag>(local, bagName(data.email)) || {} : bag, data.books || []));
    } catch (err) {
      if (current.current !== who) return;
      console.error("Trade page failed to load:", err);
      setFailed(err instanceof TradeApiError ? err.code : "default");
    }
  }, []);
  useEffect(() => onAuthStateChanged(auth, next => {
    if (current.current !== (next?.uid || "")) { current.current = next?.uid || ""; setAccount(null); setFailed(""); setBag({}); setAddress(EMPTY_ADDRESS); setWay("ship"); setView("list"); setReceipt(null); }
    setUser(next);
    if (next) void load(next.uid, true);
  }), [load]);

  // Back from the bank's own page.
  useEffect(() => {
    if (!account || account.state !== "approved") return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("order_id"), kept = store.read<TradeReceipt>(session, RECEIPT);
    if (!id) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (!kept || kept.orderId !== id) { show("orders"); return; }
    void tradeApi.paymentStatus(id, kept.key, params.get("payment_intent") || undefined).then(status => {
      if (params.get("redirect_status") === "failed" && !["complete", "processing"].includes(status)) { setBackProblem(c("tradeError_card")); show("check"); return; }
      placed(kept, status === "complete");
    });
  }, [account?.state]); // eslint-disable-line react-hooks/exhaustive-deps
  const changeBag = (next: (bag: TradeBag) => TradeBag) => setBag(bag => {
    const after = next(bag);
    if (account) store.write(local, bagName(account.email), Object.keys(after).length ? after : null);
    return after;
  });
  const again = (order: TradeOrderRow) => {
    const { bag: next, added, missing } = orderAgain(bag, order, account?.books || []);
    changeBag(() => next);
    show("list", againWords(c, order, added, missing));
  };
  const placed = (order: TradeReceipt, settled: boolean) => {
    store.write(session, RECEIPT, null);
    changeBag(() => ({}));
    setReceipt({ order, settled }); setBackProblem("");
    show("done");
    if (user) void load(user.uid, false);
  };

  // A choice that no longer fits (a new address too far for a drop-off) falls back to shipping.
  const deliveries = useMemo(() => tradeDeliveries(settings?.localFulfillment, address), [settings?.localFulfillment, address]);
  const delivery = deliveries.find(d => d.id === way) || null;
  const { quote, working, problem } = useQuote(c, account, bag, address, delivery);
  const leave = () => void signOut(auth);

  if (user === undefined || (user && !account && !failed)) return <Waiting c={c} />;
  if (!user || failed === "sign_in") return <div {...tradeFrame(settings?.design)}><TradeSignIn c={c} notice={failed ? c("tradeError_sign_in") : ""} /></div>;
  if (!account) return (
    <div {...tradeFrame(settings?.design)}><div className="tr-card"><div className="tr-box" role="alert"><p style={{ margin: 0 }}>{c(errorKey(failed))}</p>
      <ActionButton onClick={() => { setFailed(""); void load(user.uid, true); }}>{c("tradeRetry")}</ActionButton></div></div></div>
  );
  const props = { c, account, bag };
  return (
    <div {...tradeFrame(settings?.design)}>
      {account.state === "none" ? <TradeAsk c={c} design={settings?.design} email={account.email} name={user.displayName || ""} preview={false} onSent={setAccount} onSignOut={leave} />
        : account.state !== "approved" ? <TradeWait c={c} account={account} shopEmail={settings?.info?.email || ""} onSignOut={leave} />
        : view === "check" && bagLines(bag, account.books || []).length ? (
          <TradeCheck {...props} design={settings?.design} payments={settings?.payments} address={address} onAddress={setAddress} deliveries={deliveries} delivery={delivery} onDelivery={setWay} quote={quote} working={working} quoteProblem={problem || backProblem}
            preview={false} onBack={() => show("list")} onPlaced={placed} onLeaving={order => store.write(session, RECEIPT, order)} onStale={() => void load(user.uid, false)} />
        ) : view === "done" || view === "orders" ? <TradeDone c={c} account={account} receipt={view === "done" ? receipt?.order || null : null} settled={!!receipt?.settled} onOrderBooks={() => show("list")} onAgain={again} />
        : <TradeList {...props} large={!!settings?.design?.tradeListLayout} notice={notice} city={address.city} delivery={delivery?.method} onBag={changeBag} quote={quote} working={working} problem={problem} onContinue={() => show("check")} onOrders={() => show("orders")} onSignOut={leave} />}
    </div>
  );
}

const againWords = (c: Copy, order: TradeOrderRow, added: number, missing: number) =>
  c(!added ? "tradeListAgainNone" : missing ? "tradeListAgainShort" : "tradeListAgain", { books: booksWord(c, added), order: order.po || order.id });

/** Shipping, tax and the total for the bag, from the server, a moment after the last change. */
function useQuote(c: Copy, account: TradeAccount | null, bag: TradeBag, address: typeof EMPTY_ADDRESS, delivery: TradeDelivery | null) {
  const items = useMemo(() => bagItems(bag, account?.books || []), [bag, account?.books]);
  const key = account?.state === "approved" && items.length ? JSON.stringify([items, address, delivery?.id, account.percent]) : "";
  const [result, setResult] = useState<{ key: string; quote: TradeQuote | null; problem: string }>({ key: "", quote: null, problem: "" });
  useEffect(() => {
    if (!key) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      tradeApi.quote(items, address.street ? address : undefined, delivery?.id || "ship", stop.signal)
        .then(quote => { if (!stop.signal.aborted) setResult({ key, quote, problem: "" }); })
        .catch(err => { if (!stop.signal.aborted) { console.warn("Trade quote failed:", err); setResult({ key, quote: null, problem: c(errorKey(err instanceof TradeApiError ? err.code : "")) }); } });
    }, 600);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [key, account]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = !!key && result.key === key;
  // The last total stays in place (greyed by `working`) while the next one is worked out.
  return { quote: key ? (fresh ? result.quote : null) : null, working: !!key && !fresh, problem: fresh ? result.problem : "" };
}

/** Studio's preview: every step with sample details and the shop's real books. Nothing is sent. */
function TradePreview({ c, design, books, local }: { c: Copy; design: any; books: any[]; local: any }) {
  const [step, setStep] = useState<PreviewStep>(() => (new URLSearchParams(window.location.search).get("show") as PreviewStep) || "list");
  // Opening a screen's piece in Studio shows that screen (previewBridge.ts, SHOW_STEP).
  useEffect(() => {
    const on = (e: Event) => { const next = PREVIEW_STEPS.find(([id]) => id === (e as CustomEvent).detail)?.[0]; if (next) setStep(next); };
    window.addEventListener("fm:studio-show-step", on);
    return () => window.removeEventListener("fm:studio-show-step", on);
  }, []);
  const account = useMemo(() => sampleAccount(books), [books]);
  const [bag, setBag] = useState<TradeBag | null>(null);
  const shown = bag || fitBag(Object.fromEntries((account.books || []).slice(0, SAMPLE_BAG_SIZE).map((b, i) => [`${b.id}|${b.variantId || ""}`, i + 2])), account.books || []);
  const [way, setWay] = useState("ship");
  const deliveries = sampleDeliveries(local), delivery = deliveries.find(d => d.id === way) || null;
  const quote = sampleQuote(shown, account, !delivery);
  const receipt: TradeReceipt = { orderId: "TRADE-1184", key: "", total: quote.total, pay: "invoice", dueAt: account.dueAt || "", paid: false, copies: Object.values(shown).reduce((a, b) => a + b, 0), delivery: delivery?.method };
  const nothing = () => {};
  return (
    <div {...tradeFrame(design)}>
      <div className="tr-preview">{PREVIEW_STEPS.map(([id, name]) => <button key={id} type="button" aria-pressed={step === id} onClick={() => setStep(id)}>{name}</button>)}</div>
      {step === "signin" || step === "inbox" ? <TradeSignIn key={step} c={c} preview={step} />
        : step === "ask" ? <TradeAsk c={c} design={design} email={account.email} name="" preview onSent={nothing} onSignOut={nothing} />
        : step === "wait" || step === "closed" ? <TradeWait c={c} account={{ ...account, state: step === "wait" ? "asked" : "paused" }} shopEmail="" onSignOut={nothing} />
        : step === "check" ? <TradeCheck c={c} design={design} payments={null} account={account} bag={shown} address={account.address || EMPTY_ADDRESS} onAddress={nothing} deliveries={deliveries} delivery={delivery} onDelivery={setWay} quote={quote} working={false} quoteProblem="" preview
            onBack={() => setStep("list")} onPlaced={nothing} onLeaving={nothing} onStale={nothing} />
        : step === "done" ? <TradeDone c={c} account={account} receipt={receipt} settled onOrderBooks={() => setStep("list")} onAgain={() => setStep("list")} />
        : <TradeList c={c} large={!!design?.tradeListLayout} account={account} bag={shown} notice="" city={account.address?.city || ""} delivery={delivery?.method} onBag={next => setBag(next(shown))} quote={quote} working={false} problem="" onContinue={() => setStep("check")} onOrders={() => setStep("done")} onSignOut={nothing} />}
    </div>
  );
}
