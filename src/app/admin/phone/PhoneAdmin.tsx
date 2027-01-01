// The website's admin as a phone app: Today, Orders, Books and People on a floating dock, and Pack one tap away. Dashboard
// shows it instead of its desktop shell below 768px (README.md). It reads and changes the shop through the same code as
// the desktop pages; a page without a phone screen yet is shown as it is, in the phone app's frame.
import "./phone.css";
import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { anyDirty } from "../settingsDirty";
import { hashForRoute, type AdminRoute } from "../adminRoute";
import { useOnline } from "../riso/components";
import { Ic, type IconName } from "./icons";
import { Btn, PageTop, PhoneContext, Screen, SheetHost, Waiting, cx, usePh, type PhoneApp, type PhoneBridge, type ToastOpts } from "./kit";
import { usePhoneNav, type Layer } from "./nav";
import { forgetPhoneData, loadBooks, useOrderRefresh, useOrders } from "./phoneData";
import { TAB_HASH, tabOf, type TabId } from "./phoneRoute";
import { toPack } from "./orderWork";
import { Today } from "./Today";
import { OrdersScreen } from "./OrdersScreen";
import { OrderScreen } from "./OrderScreen";
import { Pack } from "./Pack";
import { Counter } from "./Counter";
import { BooksScreen } from "./BooksScreen";
import { BookScreen } from "./BookScreen";
import { People } from "./People";
import { Message } from "./Message";
import { Reader } from "./Reader";
import { Find } from "./Find";
import { More } from "./More";
import { forgetPeople } from "./peopleData";
import { forgetLoads } from "./useLoad";
import { Waits } from "./Waits";
import { Waitlist } from "./Waitlist";
import { Discount, DiscountEdit, Discounts } from "./Discounts";
import { GiftCard, GiftCards, GiftNew } from "./GiftCards";

export type ScreenProps = { arg: string };
/** Screens opened less often come in a file of their own (moreScreens), fetched the first time one of them is opened. */
const part = <M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M) => lazy(() => load().then((m) => ({ default: m[name] as ComponentType<ScreenProps> })));
const more = () => import("./moreScreens");
const SCREENS: Record<string, ComponentType<ScreenProps>> = {
  today: Today,
  orders: OrdersScreen,
  order: OrderScreen,
  "order-all": part(more, "OrderMore"),
  "order-return": part(more, "OrderReturn"),
  pack: Pack,
  counter: Counter,
  books: BooksScreen,
  book: BookScreen,
  "book-edit": part(more, "BookEdit"),
  "book-new": part(more, "BookNew"),
  activity: part(more, "Activity"),
  people: People,
  message: Message,
  reader: Reader,
  find: Find,
  more: More,
  waiting: Waits,
  waitlist: Waitlist,
  discounts: Discounts,
  discount: Discount,
  "discount-edit": DiscountEdit,
  gifts: GiftCards,
  gift: GiftCard,
  "gift-new": GiftNew,
  set: part(more, "Settings"),
  "set-state": part(more, "ShopState"),
  "set-shop": part(more, "ShopDetails"),
  "set-policies": part(more, "Policies"),
  "set-limits": part(more, "Limits"),
  "set-links": part(more, "Links"),
  "set-ai": part(more, "AiWriting"),
  "set-privacy": part(more, "PrivacyAsks"),
  "set-backups": part(more, "Backups"),
  "set-errors": part(more, "ShopErrors"),
  "set-visits": part(more, "Counting"),
  post: part(more, "Postage"),
  "post-new": part(more, "PostageNew"),
  "post-profile": part(more, "PostageProfile"),
  "post-zone": part(more, "PostageZone"),
  "post-rate": part(more, "PostageRate"),
  "post-try": part(more, "PostageTry"),
  labels: part(more, "Labels"),
  box: part(more, "Box"),
  pickup: part(more, "Pickup"),
  "pickup-place": part(more, "PickupPlace"),
  "pickup-zone": part(more, "PickupZone"),
  pay: part(more, "Payments"),
  "pay-stripe": part(more, "Stripe"),
  "pay-hand": part(more, "PayByHand"),
  "pay-icons": part(more, "PayIcons"),
  "pay-test": part(more, "TestSale"),
  taxes: part(more, "Taxes"),
  tax: part(more, "Tax"),
  emails: part(more, "Emails"),
  email: part(more, "Email"),
  sender: part(more, "EmailSender"),
  sent: part(more, "EmailsSent"),
  shops: part(more, "Bookshops"),
  shop: part(more, "Bookshop"),
  "shop-new": part(more, "BookshopNew"),
  launches: part(more, "Launches"),
  launch: part(more, "Launch"),
  "launch-new": part(more, "LaunchNew"),
  stock: part(more, "Stock"),
  "stock-one": part(more, "StockOne"),
  receive: part(more, "Receive"),
  numbers: part(more, "Numbers"),
  google: part(more, "OnGoogle"),
  look: part(more, "Look"),
  links: part(more, "LinkPageScreen"),
  assistant: part(more, "Assistant"),
  "assistant-yes": part(more, "AssistantYes"),
  "assistant-jobs": part(more, "AssistantJobs"),
  "assistant-record": part(more, "AssistantRecord"),
  "assistant-entry": part(more, "AssistantEntry"),
  "assistant-week": part(more, "AssistantWeek"),
  "assistant-rules": part(more, "AssistantRules"),
  "assistant-settings": part(more, "AssistantSettings"),
};
const TABS: Array<[TabId, string, IconName]> = [["today", "Today", "today"], ["orders", "Orders", "bag"], ["books", "Books", "books"], ["people", "People", "people"]];

/** A screen that breaks says so, and the rest of the app keeps working. */
class Guard extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  componentDidCatch(error: unknown) { console.error("A phone screen failed:", error); }
  render() {
    if (!this.state.broke) return this.props.children;
    return <Screen top={<PageTop />} foot={<Btn k w onClick={() => this.setState({ broke: false })}>Try again</Btn>}><div className="card"><h2>This screen stopped working</h2><p className="sm" style={{ marginTop: 6 }}>Nothing was changed. Try it again, or go back.</p></div></Screen>;
  }
}

function Dock({ tab }: { tab?: TabId }) {
  const ph = usePh();
  const { orders } = useOrders();
  const n = useMemo(() => toPack(orders).length, [orders]);
  const at = TABS.findIndex(([id]) => id === tab);
  const last = useRef(0); if (at >= 0) last.current = at;
  const press = (id: TabId) => {
    if (id !== tab) { ph.go(TAB_HASH[id], true); return; }
    document.querySelector(".ph .scr:not(.rest):not([inert]) .bd")?.scrollTo?.({ top: 0, behavior: "smooth" });
  };
  return (
    <div className={cx("dock", !tab && "off")} inert={!tab}>
      <nav aria-label="Main">
        <i className="ind" style={{ transform: `translateX(${last.current * 100}%)` }} />
        {TABS.map(([id, label, icon]) => <a key={id} href={TAB_HASH[id]} aria-current={id === tab ? "page" : undefined} onClick={(e) => { e.preventDefault(); press(id); }}><Ic n={icon} />{label}</a>)}
      </nav>
      <button type="button" className="go" onClick={() => ph.go("#m/pack")}><Ic n="box" />Pack{n > 0 && <span className="n" aria-label={`${n} waiting`}>{n}</span>}</button>
    </div>
  );
}

type Toast = ToastOpts & { text: string; id: number };

export type PhoneAdminProps = {
  /** Dashboard's page for its current state, with its own header. */ page: ReactNode;
  /** The address of that page, so the frame shows it only once it is the one asked for. */ pageHash: string;
  /** Sets Dashboard's state to this page. */ openRoute: (route: AdminRoute) => void;
  /** An editor (a book, the page editor) is open over the phone app. */ locked: boolean;
  /** Asks about unsaved changes; true to leave. */ askToLeave: () => Promise<boolean>;
  /** Dashboard moves the phone app with this when its own state changes. */ goRef: { current: ((hash: string, swap?: boolean) => void) | null };
  bridge: PhoneBridge;
};

export function PhoneAdmin({ page, pageHash, openRoute, locked, askToLeave, goRef, bridge }: PhoneAdminProps) {
  const online = useOnline();
  const lock = useRef(locked); lock.current = locked;
  const nav = usePhoneNav({ locked: () => lock.current, mustAsk: anyDirty, ask: askToLeave });
  goRef.current = nav.go;
  useEffect(() => () => { goRef.current = null; }, []);
  useOrderRefresh();
  // The book editor closed: what it saved shows at once.
  const wasLocked = useRef(false);
  useEffect(() => { if (wasLocked.current && !locked) void loadBooks(); wasLocked.current = locked; }, [locked]);
  const [toast, setToast] = useState<Toast | null>(null);
  const [toastOn, setToastOn] = useState(false);
  const timer = useRef(0);
  const say = useCallback((text: string, opts: ToastOpts = {}) => {
    setToast({ text, ...opts, id: Date.now() }); setToastOn(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastOn(false), opts.label || opts.bad ? 6500 : 3200);
  }, []);
  useEffect(() => () => { window.clearTimeout(timer.current); forgetLoads(); forgetPhoneData(); forgetPeople(); }, []);

  const app = useMemo<PhoneApp>(() => ({ ...nav, toast: say, online, admin: bridge }), [nav, say, online, bridge]);
  const top = nav.top, tab = tabOf(top.place);
  const route = top.place.screen === "page" ? top.place.route : undefined;
  const wanted = route ? hashForRoute(route) : "";
  useLayoutEffect(() => { if (route) openRoute(route); }, [top.id]);
  const framed = !!route && pageHash === wanted;

  const draw = (l: Layer) => {
    if (l.place.screen === "page") return <PageScreen />;
    const S = SCREENS[l.place.screen] || Today;
    return <Guard><Suspense fallback={<Screen top={<PageTop />}><Waiting /></Screen>}><S arg={l.place.arg} /></Suspense></Guard>;
  };
  return (
    <PhoneContext.Provider value={app}>
      <div className="phapp">
        <div className="ph" data-rp-appearance={bridge.appearance}>
          <div className={cx("stage", nav.sheet && "open")}>
            <main className="view" id="ph-main" inert={!!nav.sheet}>
              {nav.layers.map((l) => {
                const on = l.id === top.id;
                return <div key={l.id} className={cx("layer", l.move, !on && !l.leaving && "rest", tabOf(l.place) && "dk")} inert={!on}>{draw(l)}</div>;
              })}
            </main>
            <Dock tab={nav.sheet ? undefined : tab} />
            <div className={cx("toast", toastOn && "on", toast?.bad && "err", !tab && "low")} role={toast?.bad ? "alert" : "status"} inert={!toastOn}>
              <span>{toast?.text}</span>
              {toast?.label && <button type="button" onClick={() => { setToastOn(false); toast.run?.(); }}>{toast.label}</button>}
            </div>
            <SheetHost />
          </div>
        </div>
        {route && <div className="rp phframe" data-rp-appearance={bridge.appearance}>{framed && page}</div>}
      </div>
    </PhoneContext.Provider>
  );
}

/** The frame around a page that is shown as it is: only Back; the page brings its own title. */
const PageScreen = () => <Screen top={<PageTop />} raw={<div className="fill" />} />;
