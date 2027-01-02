import { useState, useEffect, useMemo, useRef, lazy, Suspense } from "react";
import { markOwnerDeviceOnSignIn, SHOP_OWNER_EMAIL } from "../lib/ownerDevice";
// `m` + the app-wide LazyMotion (domAnimation): the full `motion` component would pull layout/drag code into the shop's first load.
import { m, AnimatePresence } from "motion/react";
import {
  LogOut, History, Globe, Menu, HelpCircle, Sun, Moon, ChevronDown, Smartphone,
} from "lucide-react";

import { Login } from "./Login";
import { BookCatalog } from "./BookCatalog";
import { ordersNeedingWork, refreshOrdersCache } from "./Orders";
import { NEW_DISCOUNT_EVENT } from "./discountState";
import { AdminAlerts } from "./AdminAlerts.tsx";
import { shopErrorAlert, shopErrorRows } from "./shopErrors";
import { connectionsAlert, type HealthRecord } from "./connections";
import { backupAlert, buildAdminAlerts, checkFailedAlert, inventoryLinkAlerts, settingsAlerts, type AdminAlert, type AlertRoute } from "./adminAlerts";
import { inventoryLinkApi } from "./inventoryLinkApi";
import { inventoryLinkView, setInventoryLink, type AppBookEntry } from "./appSwitch";
import { AppSwitcher, AppSwitchPill, useWebsiteTabName } from "./AppSwitcher";
import { getOrdersCached, peekOrders, setOrdersLoader } from "./ordersCache";
import { anyDirty, useBeforeUnloadWhenDirty } from "./settingsDirty";
import { adminApi } from "./api";
import { scrubSavedSecrets } from "./privateKeys";
import toast from "react-hot-toast";
import {
  AppShell, Sidebar, Topbar, PageHeader, Breadcrumbs, PrimaryButton, SecondaryButton,
  IconButton, Dialog, ToastProvider, Tabs, SyncChip, useOnline, LoadingState, PageSkeleton, useConfirm, PageAlertsSlot, PageWarningsSlot, RailHost, FlatSubTabs,
} from "./riso/components";
import { GlobalSearch, ActivityLogDialog, ShopStatusMenu, DrawerAccount } from "./riso/shellParts";
import { WhatsNew } from "./WhatsNew";
import { AssistantButton } from "./assistant/AssistantButton";
import { loadAssistant, useAssistant, waitingChanges } from "./assistant/assistantStore";
import { assistantTitle } from "./assistant/assistantView";
import { AdminPageBoundary } from "./AdminPageBoundary";
import type { BookTab } from "./BookEditor";
import { parseStudioLocation, type StudioLocation, type StudioReturn } from "../lib/studioLocation";
import { BackToDesigner, OnYourWebsite, showCard } from "./OnYourWebsite";
import { readPlace } from "./websiteLinks";
import { useAdminAppManifest } from "./adminApp";
import { isHelpShortcut } from "./riso/helpShortcut";
import { NAV, OVERVIEW_TAB_EVENT, PAGE_COPY, RAILS, SETTINGS_COPY, pageEyebrow } from "./riso/nav";
import { type AdminRoute, OVERVIEW_HASH_EVENT, adminDocumentTitle, hashForRoute, keepsSubTab, routeFromHash, sameSection, searchFromHash, settingsPageOf, subTabFromSlug, subTabPage } from "./adminRoute";
import { StudioWorkspace } from "./studio/StudioWorkspace";
import { fetchDesignerSoon } from "./studio/fetchDesigner";
import { usePhone } from "./usePhone";
import { followAdmin } from "./phone/phoneRoute";

// Studio is large, so its editor comes in its own chunk, beside the draft (studio/fetchDesigner.ts).
// Heavy admin pages have their own chunks. The page in the address bar starts downloading at once (not after sign-in is
// checked), the everyday ones once the first page has settled, so a click never waits for a download.
const PAGE_CODE = {
  overview: () => import("./overview/AnalyticsDashboard"),
  orders: () => import("./OrdersDesk.tsx"),
  inventory: () => import("./Inventory"),
  customers: () => import("./Customers"),
  bookshops: () => import("./Bookshops"),
  messages: () => import("./Messages"),
  reviews: () => import("./ReviewsModeration"),
  launches: () => import("./launches/Launches"),
  discounts: () => import("./Discounts"),
  giftCards: () => import("./GiftCards"),
  seo: () => import("./seo/SeoPage"),
  linkPage: () => import("./linkpage/LinkPageEditor"),
  settings: () => import("./ShopSettings"),
  design: () => import("./DesignPage"),
};
const PRELOAD_AFTER_MS = 2500;
const preload = (page: keyof typeof PAGE_CODE) => PAGE_CODE[page]().then(() => {}, () => {}); // a failure is the click's to report
const BookEditor = lazy(() => import("./BookEditor").then(m => ({ default: m.BookEditor })));
const Launches = lazy(() => PAGE_CODE.launches().then(m => ({ default: m.Launches })));
const Discounts = lazy(() => PAGE_CODE.discounts().then(m => ({ default: m.Discounts })));
const SeoPage = lazy(() => PAGE_CODE.seo().then(m => ({ default: m.SeoPage })));
const GiftCards = lazy(() => PAGE_CODE.giftCards().then(m => ({ default: m.GiftCards })));
const LinkPageEditor = lazy(() => PAGE_CODE.linkPage().then(m => ({ default: m.LinkPageEditor })));
const Customers = lazy(() => PAGE_CODE.customers().then(m => ({ default: m.Customers })));
const Bookshops = lazy(() => PAGE_CODE.bookshops().then(m => ({ default: m.Bookshops })));
const Inventory = lazy(() => PAGE_CODE.inventory().then(m => ({ default: m.Inventory })));
const OrdersDesk = lazy(() => PAGE_CODE.orders().then(m => ({ default: m.OrdersDesk })));
const AnalyticsDashboard = lazy(() => PAGE_CODE.overview().then(m => ({ default: m.AnalyticsDashboard })));
const ShopSettings = lazy(() => PAGE_CODE.settings().then(m => ({ default: m.ShopSettings })));
const ReviewsModeration = lazy(PAGE_CODE.reviews);
const DesignPage = lazy(() => PAGE_CODE.design().then(m => ({ default: m.DesignPage })));
const Messages = lazy(PAGE_CODE.messages);
const AssistantPage = lazy(() => import("./assistant/AssistantPage").then(m => ({ default: m.AssistantPage })));
const AssistantHeaderActions = lazy(() => import("./assistant/AssistantPage").then(m => ({ default: m.AssistantHeaderActions })));
const PhoneAdmin = lazy(() => import("./phone/PhoneAdmin").then(m => ({ default: m.PhoneAdmin })));
const AssistantPanel = lazy(() => import("./assistant/AssistantPanel").then(m => ({ default: m.AssistantPanel })));

// Every shared orders load also refreshes the Orders list memory (its instant return and "Ship orders").
setOrdersLoader((scope) => refreshOrdersCache({ incremental: true, scope }));
// Alerts and badges: checked every 5 minutes while the admin is on screen; an orders copy under 4.5 minutes old
// (the Orders desk refreshes it every minute) is reused, an older one is read again.
const ALERT_CHECK_MS = 5 * 60 * 1000;
const ALERT_ORDERS_MAX_AGE_MS = 4.5 * 60 * 1000;

const openSite = () => {
  const adminIdx = window.location.pathname.toLowerCase().indexOf("/admin");
  const basePath = adminIdx !== -1 ? window.location.pathname.substring(0, adminIdx) : "";
  window.open(window.location.origin + basePath + "/", "_blank", "noopener");
};

// The page in the address bar when the admin first opens (reload, Back, a copied or emailed link).
function readBootRoute() {
  const hash = window.location.hash;
  const studio = parseStudioLocation(hash);
  if (studio) return { tab: "settings", settingsTab: "designer", studio };
  return { ...(routeFromHash(hash) || { tab: "overview" }), studio: null as StudioLocation | null };
}

/** "old": this phone keeps the admin's earlier phone layout instead of the phone app (phone/README.md). */
const PHONE_VIEW_KEY = "lm:phone-view";
const keepsOldPhoneView = () => { try { return localStorage.getItem(PHONE_VIEW_KEY) === "old"; } catch { return false; } };

export function Dashboard() {
  const [noBooks, setNoBooks] = useState(false);
  const online = useOnline();
  // Phones get their own app (phone/PhoneAdmin.tsx). It reads the address bar itself; this page's state follows it only
  // for the pages it shows whole, and `phoneShows` is the address of the one it asked for.
  const phone = usePhone();
  const [oldPhoneView, setOldPhoneView] = useState(keepsOldPhoneView);
  const phoneApp = phone && !oldPhoneView;
  const inPhoneApp = useRef(phoneApp); inPhoneApp.current = phoneApp;
  const phoneShows = useRef<string | null>(null), phonePage = useRef<string | null>(null), phoneGo = useRef<((hash: string, swap?: boolean) => void) | null>(null);
  const choosePhoneView = (old: boolean) => { try { if (old) localStorage.setItem(PHONE_VIEW_KEY, "old"); else localStorage.removeItem(PHONE_VIEW_KEY); } catch { /* this visit only */ } phoneShows.current = null; setOldPhoneView(old); };
  useAdminAppManifest();
  useWebsiteTabName();
  const [boot] = useState(readBootRoute);
  const [warningCount, setWarningCount] = useState(0), [warningsOpen, setWarningsOpen] = useState(false), [warningsClaimed, setWarningsClaimed] = useState(false);
  const warnings = useMemo(() => ({ count: warningCount, open: warningsOpen, toggle: () => setWarningsOpen((v) => !v), claim: setWarningsClaimed }), [warningCount, warningsOpen]);
  const [activeTab, setActiveTab] = useState(boot.tab);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editingBook, setEditingBook] = useState<any | null>(null);
  const [editorTab, setEditorTab] = useState<BookTab | undefined>(undefined);
  const [showEditor, setShowEditor] = useState(false);
  // The column beside the page that holds its section menu (calm v4); pages draw into it through `RailHost`.
  const [railEl, setRailEl] = useState<HTMLDivElement | null>(null);
  const [studioLocation, setStudioLocation] = useState<(StudioLocation & { key: number }) | null>(boot.studio ? { ...boot.studio, key: 1 } : null);
  // Studio opened this page ("Open Shipping"): the way back shows on this page only. "pending" until the page has changed.
  const [fromDesigner, setFromDesigner] = useState<(StudioReturn & { pageKey: string }) | null>(null);
  // Where Studio was opened from, so closing it returns there.
  /** Studio was opened by a link in the admin, so the address before it is one Back step away. */
  const studioStep = useRef(false);
  const beforeDesigner = useRef<{ tab: string; settingsTab: string; subTab?: string; orderId?: string; bookId?: string } | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(boot.orderId ? { id: boot.orderId } : null);
  const [openGiftCard, setOpenGiftCard] = useState<string | null>(boot.giftCardId || null);
  const [openLaunch, setOpenLaunch] = useState<string | undefined>(boot.launchId);
  const [settingsTab, setSettingsTab] = useState(boot.settingsTab || "general");
  // The open sub tab of a page split into sub tabs (General, Payments, Email sender, Shipping, Inventory), with the
  // page it belongs to: any other page shows its first tab, so leaving a page and coming back starts on its first tab.
  const [subTabState, setSubTabState] = useState<{ page: string; id?: string }>({ page: subTabPage(boot), id: boot.subTab });
  const subPage = subTabPage({ tab: activeTab, settingsTab });
  const subTab = subTabState.page === subPage ? subTabState.id : undefined;
  /** Opens a sub tab (`undefined` = the first) on the page on screen, or on `page` when a link opens another page too. */
  const openSubTab = (id: string | undefined, page: string = subPage) => setSubTabState({ page, id });
  useEffect(() => {
    if (subTabState.page !== subPage) setSubTabState({ page: subPage });
  }, [subPage]);
  const inDesigner = activeTab === "settings" && settingsTab === "designer", pageKey = `${activeTab}|${settingsTab}`;
  useEffect(() => {
    if (!fromDesigner || inDesigner) return;
    if (fromDesigner.pageKey === "pending") setFromDesigner({ ...fromDesigner, pageKey });
    else if (fromDesigner.pageKey !== pageKey) setFromDesigner(null);
  }, [pageKey, fromDesigner, inDesigner]);
  useEffect(() => {
    if (inDesigner || fromDesigner) return;
    beforeDesigner.current = { tab: activeTab, settingsTab, subTab, orderId: selectedOrder?.id, bookId: showEditor ? editingBook?.id : undefined };
  }, [inDesigner, fromDesigner, activeTab, settingsTab, subTab, selectedOrder?.id, showEditor, editingBook?.id]);
  // The hash this page last read or wrote, so its own address changes are not applied twice.
  const lastHash = useRef(window.location.hash);
  // Links from the inventory app's search: `#search=<text>` opens the admin search, `#catalog/book/<id>` a book.
  const [searchRequest, setSearchRequest] = useState<{ q: string; n: number } | null>(null);
  const [appSearch, setAppSearch] = useState<{ books: AppBookEntry[] | null; connected: boolean }>({ books: null, connected: false });
  const openBookById = useRef<(id: string) => void>(() => {});
  // The Assistant's side chat (any page but its own).
  const assistant = useAssistant();
  const [assistantOpen, setAssistantOpen] = useState(false);
  useEffect(() => { if (user) void loadAssistant(); }, [user]);
  useEffect(() => { if (boot.studio) fetchDesignerSoon(); else if (boot.tab in PAGE_CODE) void preload(boot.tab as keyof typeof PAGE_CODE); }, []);
  const signedIn = !!user;
  useEffect(() => {
    if (!signedIn || (navigator as any).connection?.saveData) return;
    let stopped = false;
    // One at a time, so they never crowd out the page being read.
    const timer = window.setTimeout(async () => {
      for (const page of Object.keys(PAGE_CODE) as (keyof typeof PAGE_CODE)[]) { if (stopped) return; await preload(page); }
    }, PRELOAD_AFTER_MS);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [signedIn]);
  const [bookLinkProblem, setBookLinkProblem] = useState<string | null>(null);
  // Back/Forward must not close the book editor or Studio underneath unsaved work.
  const takeoverOpen = useRef(false);
  takeoverOpen.current = showEditor || (activeTab === "settings" && settingsTab === "designer");
  // The admin page lives in the address bar: /admin#orders/<id>, /admin#settings/payments, /admin#designer?….
  // Reload, Back/Forward and links from emails, What's new and the book editor all open the page they name.
  useEffect(() => {
    if (!user) return;
    let started = false; // false only for the address the admin was opened with
    const openFromHash = () => {
      const hash = window.location.hash;
      if (hash === lastHash.current) return;
      const studio = parseStudioLocation(hash);
      if (takeoverOpen.current && !studio) {
        // Put the address back rather than closing an editor that may hold unsaved changes.
        history.pushState(null, "", window.location.pathname + window.location.search + lastHash.current);
        return;
      }
      const search = inPhoneApp.current ? null : searchFromHash(hash);
      if (search) {
        // Open the search over the page on screen, and put that page's address back.
        setSearchRequest({ q: search, n: Date.now() });
        history.replaceState(null, "", window.location.pathname + window.location.search + lastHash.current);
        return;
      }
      lastHash.current = hash;
      if (studio) {
        studioStep.current = started;
        setShowEditor(false);
        setStudioLocation({ ...studio, key: Date.now() });
        setActiveTab("settings");
        setSettingsTab("designer");
        return;
      }
      if (inPhoneApp.current) return; // the phone app reads the rest itself
      const route = routeFromHash(hash);
      if (!route) return;
      setShowEditor(false);
      setActiveTab(route.tab);
      if (route.settingsTab) setSettingsTab(route.settingsTab);
      setSubTabState({ page: subTabPage(route), id: route.subTab });
      setSelectedOrder(route.orderId ? { id: route.orderId } : null);
      setOpenGiftCard(route.giftCardId || null);
      setOpenLaunch(route.launchId);
      if (route.bookId) openBookById.current(route.bookId);
    };
    // The Overview names its sub tab in the address itself; remember it as seen.
    const overviewWrote = () => { lastHash.current = window.location.hash; };
    // The admin opened from one of those links (the boot route already chose the page).
    const bootSearch = searchFromHash(window.location.hash);
    if (bootSearch && !inPhoneApp.current) setSearchRequest({ q: bootSearch, n: Date.now() });
    if (boot.bookId && !inPhoneApp.current) openBookById.current(boot.bookId);
    openFromHash(); started = true;
    window.addEventListener("hashchange", openFromHash);
    window.addEventListener("popstate", openFromHash);
    window.addEventListener(OVERVIEW_HASH_EVENT, overviewWrote);
    return () => {
      window.removeEventListener("hashchange", openFromHash);
      window.removeEventListener("popstate", openFromHash);
      window.removeEventListener(OVERVIEW_HASH_EVENT, overviewWrote);
    };
  }, [user]);

  // Write the page on screen back to the address bar. A new page adds a Back step; switching
  // between orders or sub tabs, or tidying a link that already opened this page, replaces it.
  useEffect(() => {
    if (!user) return;
    const next = hashForRoute({ tab: activeTab, settingsTab, subTab, orderId: activeTab === "orders" ? selectedOrder?.id : undefined, launchId: openLaunch });
    const current = window.location.hash;
    if (phoneApp) {
      // The phone app holds the address. Only a change made in here (a link inside a page it shows) moves it.
      const asked = phoneShows.current, first = phonePage.current === null;
      phonePage.current = next;
      // Opened straight on a whole page: it was asked for before this page's own first look, which still says Overview.
      if (first && asked !== null) return;
      phoneShows.current = next;
      if (asked === null || asked === next || next === "#designer") return;
      const to = followAdmin(current, next);
      phoneGo.current?.(to.hash, to.replace);
      return;
    }
    // The Overview keeps its own sub tab after the page name (#overview/visitors/move).
    if (current === next || keepsSubTab(current, next)) { lastHash.current = current; return; }
    const currentRoute = routeFromHash(current);
    const replace = !current || sameSection(current, next)
      || (currentRoute ? hashForRoute(currentRoute) === next : !parseStudioLocation(current) || next === "#designer");
    const url = window.location.pathname + window.location.search + next;
    if (replace) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
    lastHash.current = next;
  }, [user, activeTab, settingsTab, subTab, selectedOrder?.id, openLaunch, phoneApp]);

  // Orders waiting on the publisher, shown as a badge on the Orders nav item.
  const [ordersBadge, setOrdersBadge] = useState(0);
  const bootOrdersRead = useRef(false);
  const refreshAlertsRef = useRef<() => void>(() => {});
  // Unpaid/mismatched/disputed orders etc., shown above every admin page.
  const [alerts, setAlerts] = useState<AdminAlert[]>([]);
  // Pending reviews, unread messages and open privacy requests (cheap server counts).
  const [otherBadges, setOtherBadges] = useState<{ pendingReviews: number | null; unreadMessages: number | null; openPrivacyRequests: number | null; askingShops?: number | null }>({ pendingReviews: null, unreadMessages: null, openPrivacyRequests: null });
  const [searchCustomerQuery, setSearchCustomerQuery] = useState<string | undefined>(undefined);
  // What the last check read besides the orders (Stripe webhook, email log, backup, inventory link), so opening or
  // closing an order re-counts the badge and alerts from memory without reading any of it again.
  const alertInputs = useRef<{ webhook: any; emailLog: any[]; backup: any; linkState: any; shopErrors: any[]; health: HealthRecord; failedParts: string[] } | null>(null);
  const showAlerts = (data: any[]) => {
    const inputs = alertInputs.current;
    if (!inputs) return;
    setOrdersBadge(ordersNeedingWork(data));
    const backupNote = backupAlert(inputs.backup);
    const note = checkFailedAlert(inputs.failedParts);
    const errorsNote = shopErrorAlert(shopErrorRows(inputs.shopErrors));
    const healthNote = connectionsAlert(inputs.health);
    setAlerts([...buildAdminAlerts(data, inputs.webhook, Date.now(), inputs.emailLog), ...inventoryLinkAlerts(inputs.linkState), ...(healthNote ? [healthNote] : []), ...(backupNote ? [backupNote] : []), ...(errorsNote ? [errorsNote] : []), ...(note ? [note] : [])]);
  };
  useEffect(() => {
    if (!user) return;
    let alive = true;
    let lastCheck = 0;
    bootOrdersRead.current = true;
    // `maxAgeMs`: how old a shared orders copy may be and still count (0 = read again). The Orders desk keeps that
    // copy fresh while it is open, so the 5-minute check usually needs no order reads of its own.
    const refresh = (maxAgeMs?: number) => {
      lastCheck = Date.now();
      adminApi.getAdminBadgeCounts().then((c) => { if (alive) setOtherBadges(c); }).catch(() => {});
      return getOrdersCached({ maxAgeMs })
        .then(async (data) => {
          const failedParts: string[] = [];
          const [webhook, emailLog, backup, linkState, shopErrors, health] = await Promise.all([
            adminApi.getStripeWebhookStatus({ strict: true }).catch(() => { failedParts.push("the Stripe webhook status"); return null; }),
            adminApi.getRecentEmailLog(50).catch(() => { failedParts.push("the email log"); return []; }),
            adminApi.getBackupStatus().catch(() => { failedParts.push("the backup status"); return undefined; }),
            inventoryLinkApi.state().catch(() => { failedParts.push("the inventory app link"); return null; }),
            adminApi.getClientErrors(20).catch(() => { failedParts.push("the shop errors"); return []; }),
            adminApi.getHealthStatus().catch(() => { failedParts.push("the connections check"); return null; }),
          ]);
          if (!alive) return;
          alertInputs.current = { webhook, emailLog, backup, linkState, shopErrors, health, failedParts };
          // The switcher's count; an unreadable link state keeps the last count rather than inventing one.
          if (linkState) {
            setInventoryLink(inventoryLinkView(linkState));
            setAppSearch({ books: Array.isArray(linkState.appBookIndex?.items) ? linkState.appBookIndex.items : null, connected: linkState.connection?.ok === true });
          }
          showAlerts(data);
        })
        // The orders themselves could not be read: say so instead of leaving a stale or empty list.
        .catch(() => { if (alive) setAlerts((prev) => [...prev.filter((a) => a.id !== "alerts-check-failed"), checkFailedAlert(["your orders"])!]); });
    };
    refreshAlertsRef.current = () => { void refresh(0); };
    refresh();
    // Every 5 minutes while the admin is on screen. A hidden tab reads nothing and checks on return once 5 minutes
    // have passed (the Orders desk does the same), so a tab left open in the background costs no reads.
    const check = () => { if (!document.hidden && Date.now() - lastCheck >= ALERT_CHECK_MS) void refresh(ALERT_ORDERS_MAX_AGE_MS); };
    const timer = window.setInterval(check, 60 * 1000);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user]);
  // Returning from an order re-counts from the shared copy (the order page patches it), so finished work drops
  // off the badge without re-reading orders, the email log or the status documents.
  useEffect(() => {
    if (!user || selectedOrder !== null) return;
    const data = peekOrders();
    if (data) showAlerts(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, selectedOrder === null]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [originalSettings, setOriginalSettings] = useState<any>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0);
  const [showLogs, setShowLogs] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuBtn = useRef<HTMLButtonElement>(null);
  // Opening the administrator menu moves focus to its first item (like riso ActionMenu).
  useEffect(() => {
    if (userMenuOpen) userMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [userMenuOpen]);
  const [helpOpen, setHelpOpen] = useState(false);
  // "?" opens Help & shortcuts from anywhere that isn't a text box or another pop-up window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isHelpShortcut(e, !!document.querySelector('[aria-modal="true"]'))) { e.preventDefault(); setHelpOpen(true); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // The top bar's crumb (bento shell): the page, then its tab. The Overview says which tab is open with OVERVIEW_TAB_EVENT.
  const [overviewTab, setOverviewTab] = useState("");
  useEffect(() => {
    const on = (e: Event) => setOverviewTab(String((e as CustomEvent).detail || ""));
    window.addEventListener(OVERVIEW_TAB_EVENT, on);
    return () => window.removeEventListener(OVERVIEW_TAB_EVENT, on);
  }, []);

  const [adminTheme, setAdminTheme] = useState(() => {
    // Reso is the admin's primary design, not an optional storefront skin.
    // A versioned preference moves existing installs off the legacy dark UI
    // once while still letting an administrator deliberately choose dark mode.
    return localStorage.getItem("adminThemeReso") || "light";
  });

  const toggleTheme = () => {
    const newTheme = adminTheme === "dark" ? "light" : "dark";
    setAdminTheme(newTheme);
    localStorage.setItem("adminThemeReso", newTheme);
  };

  useEffect(() => {
    // Local development only: ?debug=true shows the admin without signing in. Production builds drop it
    // (Firestore rules would refuse every read anyway, but the shell must never pretend to be signed in).
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("debug") === "true") {
      const show = () => {
        setUser({
          displayName: "Debug Admin",
          email: "lyricalmyricalbooks@gmail.com",
          photoURL: null
        });
        setLoading(false);
        loadSettings();
      };
      // &sample=overview fills the Overview with made-up figures (screenshots of its pages; nothing is written).
      if (new URLSearchParams(window.location.search).get("sample") === "overview") import("./overview/overviewSample").then(m => { m.installOverviewSample(); show(); });
      else if (new URLSearchParams(window.location.search).get("sample")?.startsWith("assistant")) {
        const setup = new URLSearchParams(window.location.search).get("sample") === "assistant-setup";
        import("./assistant/assistantSample").then(m => {
          m.installAssistantSample(setup);
          show();
          setOrdersBadge(3); setOtherBadges({ pendingReviews: 2, unreadMessages: 0, openPrivacyRequests: 0 });
        });
      }
      else show();
      return;
    }

    const unsubscribe = adminApi.onAuthStateChange((u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        // The owner's own browsers never count as shop traffic (Settings › General › Your own visits).
        if (String(u.email || "").toLowerCase() === SHOP_OWNER_EMAIL) markOwnerDeviceOnSignIn();
        loadSettings();
      }
    });
    return () => unsubscribe();
  }, []);

  const [ucSaving, setUcSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  // Settings sections register their unsaved edits (settingsDirty.ts); the tab can't close on them silently.
  useBeforeUnloadWhenDirty();
  /** True when the owner confirmed and the change was saved; false when cancelled or the save failed. */
  async function toggleUnderConstruction(on: boolean): Promise<boolean> {
    const ok = await confirm(on
      ? { title: "Close the shop for now?", message: "Shoppers will see the “under construction” wall instead of your books until you turn it off. You can keep working in the admin.", confirmLabel: "Show the wall" }
      : { title: "Open the shop?", message: "The “under construction” wall comes down and shoppers can browse and buy again straight away.", confirmLabel: "Open the shop" });
    if (!ok) return false;
    setUcSaving(true);
    try {
      await adminApi.setUnderConstruction(on);
      const patch = (d: any) => ({ ...(d || {}), showUnderConstruction: on });
      setSettings((p: any) => p && ({ ...p, design: patch(p.design), draftDesign: patch(p.draftDesign) }));
      setOriginalSettings((p: any) => p && ({ ...p, design: patch(p.design), draftDesign: patch(p.draftDesign) }));
      return true;
    } catch (e) {
      console.error(e);
      toast.error("Couldn't change the under construction wall — nothing was changed. Please try again.");
      return false;
    } finally {
      setUcSaving(false);
    }
  }

  async function loadSettings() {
    try {
      const data = await adminApi.getSettings();
      setSettings(JSON.parse(JSON.stringify(data)));
      setOriginalSettings(data);
    } catch (err) {
      console.error("Failed to load settings:", err);
    } finally {
      setSettingsLoading(false);
    }
  }

  // Returns true only when the save reached Firestore, so callers never announce a
  // save that failed.
  const saveSection = async (section: string, data: any, options: any = {}): Promise<boolean> => {
    try {
      await adminApi.updateSettings(data, options);
      // Secret keys went to the admin-only store: drop them from what's on screen and
      // mark them stored, so readiness doesn't think they're sitting in public settings.
      data = scrubSavedSecrets(data);
      if (data.design) {
        if (options.publish) {
          setSettings((prev: any) => ({ ...prev, design: data.design, draftDesign: data.design }));
        } else {
          setSettings((prev: any) => ({ ...prev, draftDesign: data.design }));
        }
      } else {
        setSettings((prev: any) => ({ ...prev, ...data }));
        // Keep the "saved" baseline in step so unsaved-change state clears after a save.
        setOriginalSettings((prev: any) => ({ ...prev, ...JSON.parse(JSON.stringify(data)) }));
      }
      return true;
    } catch (err: any) {
      console.error("Saving settings failed:", err);
      toast.error(`Couldn't save — nothing was changed. ${err?.message || ""}`.trim());
      return false;
    }
  };

  // The old whole-collection stats read was never shown; kept as a no-op for the book editor's onSave.

  // Name the browser tab after the page, so several admin tabs (and Back's history list) are told apart.
  const isSettingsPage = activeTab === "settings" || activeTab === "shipping" || activeTab === "payments";
  const settingsChild = activeTab === "shipping" || activeTab === "payments" ? activeTab : settingsPageOf(settingsTab);
  const pageTitle = isSettingsPage
    ? NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === settingsChild)?.label || "Settings"
    : (PAGE_COPY[activeTab] || PAGE_COPY.overview).title;
  useEffect(() => {
    const previous = document.title;
    document.title = adminDocumentTitle(pageTitle);
    return () => { document.title = previous; };
  }, [pageTitle]);

  // Declared before the loading/sign-in returns below: a hook after them crashes the admin on sign-in.
  // A new book's starting values and what to do once it's saved ("Add to the shop" from an inventory app book).
  const [newBookStart, setNewBookStart] = useState<{ prefill: Record<string, any>; onCreated: (id: string) => void } | null>(null);

  if (loading) {
    return (
      <div className="rp" data-rp-appearance={adminTheme === "dark" ? "dark" : "light"}>
        <div className="rp-poster" data-loading role="status" aria-live="polite">
          <div className="rp-poster-name" aria-hidden><span>Lyrical</span><span>Myrical</span><span>Books</span></div>
          <p className="rp-poster-foot">Opening the admin…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={() => {}} />;
  }

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await adminApi.logout();
    } catch (e) {
      console.error(e);
      toast.error("Couldn't log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleEditBook = (book: any, startTab?: BookTab) => {
    setEditingBook(book);
    setEditorTab(startTab);
    setShowEditor(true);
  };
  openBookById.current = (id: string) => {
    adminApi.getBook(id)
      .then((book: any) => { if (book) handleEditBook(book); else setBookLinkProblem("That book isn't on the website any more. It may have been deleted."); })
      .catch(() => setBookLinkProblem("That book couldn't be opened just now. Try the link again in a minute, or find it on this Books page."));
  };

  const handleAddBook = () => {
    setNewBookStart(null);
    setEditingBook(null);
    setShowEditor(true);
  };
  const handleAddBookFrom = (prefill: Record<string, any>, onCreated: (id: string) => void) => {
    setNewBookStart({ prefill, onCreated });
    setEditingBook(null);
    setShowEditor(true);
  };

  const appearance = adminTheme === "dark" ? "dark" : "light";

  // Leaving a Settings page with unsaved edits asks first; leaving drops those edits.
  const asksToLeave = isSettingsPage || activeTab === "linkPage";
  const leaveSettings = async (): Promise<boolean> => !asksToLeave || askUnsaved();
  /** Whatever page it is: the phone app asks on its own screens too, where no Settings page is open. */
  const askUnsaved = async (): Promise<boolean> => {
    if (!anyDirty()) return true;
    const ok = await confirm({ title: "Leave without saving?", message: "This page has changes that haven't been saved. Leaving discards them.", confirmLabel: "Leave without saving" });
    if (ok && originalSettings) setSettings(JSON.parse(JSON.stringify(originalSettings)));
    return ok;
  };
  /** Resolves true when the page changed, false when the owner chose to stay on unsaved settings. */
  const goTo = async (id: string): Promise<boolean> => {
    // Nothing unsaved: switch at once (callers such as What's new set a Settings tab right after).
    if (asksToLeave && !(id === "linkPage" && activeTab === id) && anyDirty() && !(await leaveSettings())) return false;
    setActiveTab(id);
    setShowEditor(false);
    setSelectedOrder(null);
    setOpenLaunch(undefined);
    if (id === "settings") setSettingsTab("general");
    setSidebarOpen(false);
    return true;
  };
  /** "orders", or a page's sub tab: "inventory/link". */
  const openPage = async (path: string) => {
    const [page, sub] = path.split("/");
    if (await goTo(page)) openSubTab(subTabFromSlug(page, sub), page);
  };
  // Studio (the page editor) opens over everything from the Design page and returns there.
  const openStudio = (at?: StudioLocation) => { setStudioLocation(at ? { ...at, key: Date.now() } : null); setShowEditor(false); setSelectedOrder(null); setActiveTab("settings"); setSettingsTab("designer"); };
  const openPlace = (place: string): boolean => {
    const at = readPlace(place), route = at && routeFromHash(at.hash);
    if (!route) return false;
    setShowEditor(false); setSelectedOrder(null); setSidebarOpen(false);
    setActiveTab(route.tab); setSettingsTab(route.settingsTab || "general");
    openSubTab(route.subTab, subTabPage(route));
    if (route.bookId) openBookById.current(route.bookId);
    if (at.anchor) showCard(at.anchor);
    return true;
  };
  /** A button in Studio that leads to a page of the admin; that page then has "Back to designer". */
  const openAdminFromDesigner = (place: string, from: StudioReturn) => { if (openPlace(place)) setFromDesigner({ ...from, pageKey: "pending" }); };
  /** "On your website": one exact setting or page in Studio. */
  const openDesignerAt = async (at: StudioLocation) => { if (await leaveSettings()) openStudio(at); };
  const returnToDesigner = async () => {
    if (!fromDesigner || !(await leaveSettings())) return;
    const { location } = fromDesigner;
    setFromDesigner(null); openStudio(location);
  };
  /** Closing Studio goes back to the page it was opened from, else to Design. */
  const closeStudio = () => {
    const back = beforeDesigner.current;
    setFromDesigner(null);
    if (phoneApp) {
      phoneShows.current = null; // the phone app is still where it was, under Studio
      // Its own address comes back too: the step before, or Look when Studio is what the admin was opened with.
      if (parseStudioLocation(window.location.hash)) { if (studioStep.current) window.history.back(); else phoneGo.current?.("#design", true); }
    }
    if (!back) { setSettingsTab("general"); setActiveTab("design"); return; }
    setActiveTab(back.tab); setSettingsTab(back.settingsTab);
    openSubTab(back.subTab, subTabPage(back));
    setSelectedOrder(back.orderId ? { id: back.orderId } : null);
    if (back.bookId) openBookById.current(back.bookId);
  };
  const backToDesigner = fromDesigner && fromDesigner.pageKey !== "pending" ? { label: fromDesigner.label, onClick: () => { void returnToDesigner(); } } : null;
  const goToChild = async (_parent: string, child: string) => {
    if (child !== navChild && !(await leaveSettings())) return;
    setActiveTab("settings");
    setSettingsTab(child);
    setSidebarOpen(false);
  };

  // Shipping/Payments can also be entered as top-level tabs by ShopSettings.
  const navActive = activeTab === "settings" && settingsTab === "designer" ? "design"
    : activeTab === "shipping" || activeTab === "payments" ? "settings" : activeTab === "analytics" ? "overview" : activeTab;
  // An old page id (e.g. Email sender's "communications" from older What's new shortcuts) highlights the page it opens.
  const navChild = activeTab === "shipping" || activeTab === "payments" ? activeTab : settingsPageOf(settingsTab);
  // A Settings page picked straight from the sidebar: leaves the book editor / an open order too.
  const openSettingsPage = async (child: string) => {
    if (!(isSettingsPage && child === navChild) && !(await leaveSettings())) return;
    setActiveTab("settings");
    setSettingsTab(child);
    setShowEditor(false);
    setSelectedOrder(null);
    setSidebarOpen(false);
  };

  const copy = PAGE_COPY[activeTab] || PAGE_COPY.overview;
  const childLabel = NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === navChild)?.label;
  const trail: Array<{ label: string; onClick?: () => void }> = [{ label: "Admin", onClick: () => goTo("overview") }];
  if (selectedOrder && activeTab !== "orders") {
    trail.push({ label: "Orders", onClick: () => setSelectedOrder(null) }, { label: "Order detail" });
  } else {
    trail.push({ label: copy.title });
  }
  // General › Store status writes maintenance.enabled; maintenanceMode is an older key kept as a fallback.
  const maintenanceOn = !!(originalSettings?.maintenance?.enabled || settings?.maintenanceMode);
  const initial = (user.displayName?.[0] || user.email?.[0] || "A").toUpperCase();

  const avatar = (
    <span className="rp-avatar" aria-hidden="true">
      {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : initial}
    </span>
  );

  // The administrator's own actions: the avatar menu in the top bar, and the account row at the foot of the phone drawer.
  const accountActions = [
    { key: "logs", label: "Activity logs", icon: <History size={16} aria-hidden />, run: () => setShowLogs(true) },
    { key: "site", label: "View site", icon: <Globe size={16} aria-hidden />, run: openSite },
    ...(phone && oldPhoneView ? [{ key: "phone", label: "Phone app", icon: <Smartphone size={16} aria-hidden />, run: () => choosePhoneView(false) }] : []),
    { key: "help", label: "Help & shortcuts", icon: <HelpCircle size={16} aria-hidden />, run: () => setHelpOpen(true) },
    { key: "theme", label: adminTheme === "light" ? "Dark appearance" : "Light appearance", icon: adminTheme === "light" ? <Moon size={16} aria-hidden /> : <Sun size={16} aria-hidden />, run: toggleTheme },
    { key: "logout", label: loggingOut ? "Logging out…" : "Log out", icon: <LogOut size={16} aria-hidden />, run: handleLogout, tone: "danger" as const, busy: loggingOut },
  ];
  const accountMenuItems = (close: () => void) => accountActions.map((a) => (
    <button key={a.key} role="menuitem" data-tone={a.tone} className="rp-menu-item" disabled={a.busy} aria-busy={a.busy || undefined}
      onClick={() => { if (a.key !== "logout") close(); a.run(); }}>
      {a.icon} {a.label}
    </button>
  ));
  const userName = user.displayName || user.email;

  const destinations = [
    ...NAV.filter((n) => !n.children).map((n) => ({ id: n.id, label: n.label, run: () => goTo(n.id) })),
    ...(NAV.find((n) => n.children)?.children || []).map((c) => ({
      id: `settings-${c.id}`, label: `Settings · ${c.label}`,
      run: () => { setActiveTab("settings"); setSettingsTab(c.id); setShowEditor(false); setSelectedOrder(null); },
    })),
  ];

  // The Overview draws its own bento page (`.rp-ovb`); every other page, Orders included since 12 November 2026,
  // takes the Riso redesign layer and the bento layer over it (owner chose "Overview now, others next PR").
    const settingsCopy = SETTINGS_COPY[navChild];
  const settingsAction = settingsCopy?.action;
  // Save changes in the header saves whatever the page's save bar holds (the same path as Ctrl/⌘+S).
  const saveSettings = () => {
    if (!anyDirty()) { toast("Nothing to save: every change is already saved."); return; }
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true }));
  };
  // Taxes › Download tax report: this year so far, day by day (the Overview's sales report, paid real orders only).
  const downloadTaxReport = async () => {
    try { await (await import("./taxReport")).downloadTaxReport(); } catch { toast.error("Couldn't build the tax report. Try again."); }
  };
  // Email sender › Send a test email: the Emails tab's own "Send test" box.
  const showTestEmail = () => {
    openSubTab(undefined);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const box = document.getElementById("notif-send-test");
      if (!box) { toast("Open an email below, then use Send test."); return; }
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      box.querySelector("input")?.focus({ preventScroll: true });
    }));
  };
  const settingsHeader = isSettingsPage && !selectedOrder && settingsCopy ? (
    <>
      <PageHeader
        eyebrow={pageEyebrow(NAV, "settings", navChild)}
        title={childLabel || "Settings"}
        description={settingsCopy.description}
        actions={<>
          {settingsAction && <SecondaryButton onClick={() => {
            if (settingsAction.kind === "storefront") openSite();
            else if (settingsAction.kind === "stripe") window.open("https://dashboard.stripe.com/", "_blank", "noopener");
            else if (settingsAction.kind === "label") openSubTab("carrier");
            else if (settingsAction.kind === "taxReport") void downloadTaxReport();
            else if (settingsAction.kind === "testEmail") showTestEmail();
          }}>{settingsAction.label}</SecondaryButton>}
          <PrimaryButton onClick={saveSettings}>Save changes</PrimaryButton>
        </>}
      />
      <Tabs label="Settings pages" idPrefix="settings-page-" variant="page" rail={RAILS.settings} value={navChild}
        tabs={(NAV.find((n) => n.id === "settings")?.children || []).map((c) => ({ id: c.id, label: c.label }))}
        onChange={(id) => { void goToChild("settings", id); }} />
    </>
  ) : null;
  const headerActions = activeTab === "catalog" ? !noBooks && <PrimaryButton onClick={handleAddBook}>+ New book</PrimaryButton>
    : activeTab === "discounts" ? <PrimaryButton onClick={() => window.dispatchEvent(new Event(NEW_DISCOUNT_EVENT))}>+ New discount</PrimaryButton>
    : activeTab === "bookshops" ? <PrimaryButton onClick={() => window.dispatchEvent(new Event("lm:add-bookshop"))}>Add a shop</PrimaryButton>
    : activeTab === "design" ? <>
      <SecondaryButton onClick={openSite}>Preview site</SecondaryButton>
      <PrimaryButton onClick={() => openStudio()}>Open page editor</PrimaryButton>
    </> : activeTab === "assistant" ? <Suspense fallback={null}><AssistantHeaderActions view={subTab} onView={openSubTab} /></Suspense> : undefined;

  // Pages fully built from Riso components render outside the legacy compatibility layer.
  const content = (() => {
    switch (activeTab) {
      case "overview":
      case "analytics":
        return <AnalyticsDashboard setActiveTab={(tab: string) => { if (tab === "general" || tab === "notifications" || tab === "taxes") { setSettingsTab(tab); setActiveTab("settings"); } else setActiveTab(tab); }} onEditBook={handleEditBook} booksSaved={catalogRefreshKey} />;
      case "assistant":
        return <AssistantPage view={subTab} onView={openSubTab} onOpenTab={openPage} />;
      case "catalog": return <BookCatalog onNone={setNoBooks} onEdit={handleEditBook} onAdd={handleAddBook} refreshTrigger={catalogRefreshKey} onOpenSeo={() => { void goTo("seo"); }} />;
      case "customers": return <Customers initialQuery={searchCustomerQuery} />;
      case "bookshops": return <Bookshops onChanged={() => { adminApi.getAdminBadgeCounts().then(setOtherBadges).catch(() => {}); }} />;
      case "inventory": return <Inventory onEditBook={handleEditBook} onAddBook={handleAddBookFrom} subTab={subTab} onSubTabChange={openSubTab} />;
      case "launches": return <Launches openId={openLaunch} onOpen={setOpenLaunch} />;
      case "discounts": return <Discounts />;
      case "seo": return <SeoPage onEditBook={handleEditBook} booksSaved={catalogRefreshKey} onSetUp={() => { setSettingsTab("general"); setActiveTab("settings"); }} />;
      case "giftCards": return <GiftCards openId={openGiftCard} onOpened={() => setOpenGiftCard(null)} />;
      case "linkPage": return <LinkPageEditor settings={settings} loading={settingsLoading} onSaved={(linkPage) => { setSettings((p: any) => p && ({ ...p, linkPage })); setOriginalSettings((p: any) => p && ({ ...p, linkPage })); }} />;
      case "reviews": return <ReviewsModeration />;
      case "design": return <DesignPage settings={settings} onOpenStudio={openStudio} />;
      case "messages": return <Messages onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }} onOpenCustomers={() => goTo("customers")} onAssistant={() => setAssistantOpen(true)} />;
      case "orders":
        // Inbox-style desk: list + the full order page (all Stripe sync/refund/label actions) side by side.
        return <OrdersDesk selectedId={selectedOrder?.id || null} onSelect={(id) => setSelectedOrder(id ? { id } : null)} />;
      default:
        return (
          <ShopSettings
            activeTab={activeTab === "settings" ? settingsTab : activeTab}
            setActiveTab={activeTab === "settings" ? setSettingsTab : (tab: string) => {
              if (tab === "shipping" || tab === "payments") {
                setActiveTab(tab);
              } else {
                setActiveTab("settings");
                setSettingsTab(tab);
              }
            }}
            subTab={subTab}
            onSubTabChange={openSubTab}
            settings={settings}
            setSettings={setSettings}
            originalSettings={originalSettings}
            setOriginalSettings={setOriginalSettings}
            settingsLoading={settingsLoading}
            saveSection={saveSection}
            onUnderConstruction={toggleUnderConstruction}
            onOpenOrders={() => goTo("orders")}
          />
        );
    }
  })();

  // The Overview and Launches draw their own masthead and show the alerts under it (PageAlertsSlot); every other page gets them under its PageHeader.
  // The Overview redesign (owner's handoff, 3 December 2026): its header sits beside the page list, with each page's own
  // title, so the shell's header steps aside there. Every other page gets the one-row header (calm v4).
  const ownMasthead = (activeTab === "launches" || activeTab === "overview" || activeTab === "analytics") && !selectedOrder;
  const pageAlerts = phoneApp ? null : (
    <AdminAlerts
      quiet={warningsClaimed ? { open: warningsOpen } : undefined}
      onCount={setWarningCount}
      alerts={[...settingsAlerts(originalSettings), ...alerts]}
      onOpenNotifications={() => { setActiveTab("settings"); setSettingsTab("notifications"); setShowEditor(false); setSelectedOrder(null); }}
      onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }}
      onOpenOrders={() => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder(null); }}
      onOpenWebhook={() => { setActiveTab("settings"); setSettingsTab("payments"); setShowEditor(false); setSelectedOrder(null); }}
      onOpenGeneral={() => { setActiveTab("settings"); setSettingsTab("general"); setShowEditor(false); setSelectedOrder(null); }}
      onOpenInventory={() => { setActiveTab("inventory"); setShowEditor(false); setSelectedOrder(null); }}
      onOpenRoute={(r: AlertRoute) => {
        setActiveTab(r.tab);
        if (r.settingsTab) setSettingsTab(r.settingsTab);
        openSubTab(r.subTab, subTabPage(r));
        setShowEditor(false);
        setSelectedOrder(null);
      }}
      onRetry={() => refreshAlertsRef.current()}
    />
  );

  // The page itself, with its title: inside the shell on a computer, inside the phone app's frame on a phone.
  const page = (
        <RailHost.Provider value={railEl}>
        <FlatSubTabs.Provider value={isSettingsPage}>
        <div className="rp-page" data-page={activeTab}>
        {backToDesigner && <BackToDesigner {...backToDesigner} />}
        {/* The Overview board draws its own header (title, period, layout and Edit board). */}
        {/* An open order draws its own header (customer name, one status, its actions): no "Orders" title above it. */}
        {!ownMasthead && !(selectedOrder && activeTab === "orders") && (settingsHeader || <PageHeader
          breadcrumbs={trail.length > 2 ? <Breadcrumbs trail={trail} /> : undefined}
          eyebrow={pageEyebrow(NAV, selectedOrder ? "orders" : activeTab) || undefined}
          title={selectedOrder && activeTab !== "orders" ? "Order detail" : (activeTab === "assistant" && assistantTitle(subTab)) || copy.title}
          description={selectedOrder ? undefined
            : activeTab === "reviews" && otherBadges.pendingReviews != null ? `${otherBadges.pendingReviews} waiting`
            : activeTab === "messages" && otherBadges.unreadMessages != null ? `${otherBadges.unreadMessages} unread`
            : copy.description}
          actions={headerActions}
        />)}
        {!ownMasthead && pageAlerts}
        {/* The page's section menu (calm v4): a page's own `Tabs rail` draws itself into this column. */}
        <div className="rp-page-body">
        <div className="rp-subrail-slot" ref={setRailEl} />
        {/* Feature pages still use legacy utility classes; scope the compatibility layer to them only. */}
        <div className="rp-page-main" style={{ background: "transparent", minHeight: 480 }}>
          <AnimatePresence mode="wait">
            <m.div
              key={activeTab + (selectedOrder ? "-detail" : "") + settingsTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <PageWarningsSlot.Provider value={warnings}><PageAlertsSlot.Provider value={ownMasthead ? pageAlerts : null}><AdminPageBoundary resetKey={activeTab + (selectedOrder ? "-detail" : "") + settingsTab}><Suspense fallback={<PageSkeleton label="Opening page…" />}>{content}{!selectedOrder && <OnYourWebsite page={subPage} subTab={subTab} onOpen={(at) => { void openDesignerAt(at); }} />}</Suspense></AdminPageBoundary></PageAlertsSlot.Provider></PageWarningsSlot.Provider>
            </m.div>
          </AnimatePresence>
        </div>
        </div>
        </div>
        </FlatSubTabs.Provider>
        </RailHost.Provider>
  );
  const pageHash = hashForRoute({ tab: activeTab, settingsTab, subTab, orderId: activeTab === "orders" ? selectedOrder?.id : undefined, launchId: openLaunch });
  /** The phone app asks for a whole page: this page's state becomes that page. */
  const openRouteForPhone = (route: AdminRoute) => {
    setShowEditor(false);
    setActiveTab(route.tab);
    if (route.settingsTab) setSettingsTab(route.settingsTab);
    setSubTabState({ page: subTabPage(route), id: route.subTab });
    setSelectedOrder(route.orderId ? { id: route.orderId } : null);
    setOpenGiftCard(route.giftCardId || null);
    setOpenLaunch(route.launchId);
    phoneShows.current = hashForRoute(route);
  };
  const inStudio = activeTab === "settings" && settingsTab === "designer";

  return (
    <ToastProvider>
      <Dialog open={!!bookLinkProblem} onClose={() => setBookLinkProblem(null)} title="Couldn't open that book"
        footer={<SecondaryButton data-autofocus onClick={() => setBookLinkProblem(null)}>Close</SecondaryButton>}>
        <p style={{ margin: 0 }}>{bookLinkProblem}</p>
      </Dialog>
      {phoneApp ? (
        <AdminPageBoundary label="The phone app" closeLabel="Use the earlier phone layout" onClose={() => choosePhoneView(true)}>
        <Suspense fallback={<div className="rp" data-rp-appearance={appearance}><PageSkeleton label="Opening the admin…" /></div>}>
          <PhoneAdmin page={page} pageHash={pageHash} openRoute={openRouteForPhone} locked={showEditor || inStudio} askToLeave={askUnsaved} goRef={phoneGo}
            bridge={{
              appearance, user: { name: userName || "", email: user.email || "" }, settings, badges: otherBadges,
              saved: originalSettings, settingsFailed: !settingsLoading && !originalSettings, loadSettings: () => { void loadSettings(); }, saveSection,
              alerts: [...settingsAlerts(originalSettings), ...alerts], checkAgain: () => refreshAlertsRef.current(),
              wallOn: !!settings?.design?.showUnderConstruction, checkoutPaused: maintenanceOn, setWall: toggleUnderConstruction,
              toggleTheme, signOut: () => { void handleLogout(); }, openHelp: () => setHelpOpen(true), openSite,
              openStudio: () => openStudio(), editBook: (book, tab) => handleEditBook(book, tab as BookTab | undefined), addBook: handleAddBook,
              refreshBadges: () => { adminApi.getAdminBadgeCounts().then(setOtherBadges).catch(() => {}); }, desktopView: () => choosePhoneView(true), settingsLoading,
              linkPageSaved: (linkPage) => { setSettings((p: any) => p && ({ ...p, linkPage })); setOriginalSettings((p: any) => p && ({ ...p, linkPage })); },
            }} />
        </Suspense>
        </AdminPageBoundary>
      ) : <AppShell
        appearance={appearance}
        aside={assistantOpen && assistant.status?.on && activeTab !== "assistant" && !showEditor ? (
          <Suspense fallback={null}><AssistantPanel onClose={() => setAssistantOpen(false)} onOpenTab={openPage} onFullPage={() => { setAssistantOpen(false); void goTo("assistant"); }} /></Suspense>
        ) : undefined}
        overlay={<SyncChip state={online ? null : "offline"} />}
        sidebar={
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            items={NAV.map((n) => {
              // Orders counts open cancel/return requests too (they sit in Needs attention).
              // Privacy requests are handled in Settings › General.
              const badge = n.id === "orders" ? ordersBadge : n.id === "reviews" ? otherBadges.pendingReviews
                : n.id === "messages" ? otherBadges.unreadMessages : n.id === "bookshops" ? otherBadges.askingShops : n.id === "assistant" ? waitingChanges(assistant).length : n.id === "settings" ? otherBadges.openPrivacyRequests : undefined;
              return badge === undefined ? n : { ...n, badge: badge || 0 };
            })}
            activeId={showEditor ? "catalog" : navActive}
            activeChildId={navChild}
            onSelect={(id) => { if (id === "settings") void openSettingsPage(isSettingsPage ? navChild : "general"); else void goTo(id); }}
            onSelectChild={goToChild}
            top={<AppSwitcher onSwitch={() => setSidebarOpen(false)} />}
            brand={
              <a className="rp-brand-link" href="#overview" aria-label="Lyricalmyrical website admin: go to Overview"
                onClick={(e) => { e.preventDefault(); setSidebarOpen(false); void goTo("overview"); }}>
                <span className="rp-brand-mark" aria-hidden="true">L</span>
                <span className="rp-brand-text">
                  <span className="rp-wordmark">Lyrical<em>myrical</em></span>
                  <span className="rp-wordmark-sub">Website admin</span>
                </span>
              </a>
            }
            footer={
              <>
              <WhatsNew appearance={appearance} onHistoryOpen={() => setSidebarOpen(false)} onNavigate={async (link) => { if (link.studio) { window.location.hash = link.studio; return; } if (!(await goTo(link.tab))) return; if (link.settingsTab) setSettingsTab(link.settingsTab); }} />
              <DrawerAccount avatar={avatar} name={userName} email={user.email} onViewSite={openSite}
                menuItems={(close) => accountMenuItems(() => { close(); setSidebarOpen(false); })} />
              </>
            }
          />
        }
        topbar={
          <Topbar>
            <IconButton label="Open navigation" className="rp-menu-only" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}>
              <Menu size={20} aria-hidden />
            </IconButton>
            {/* Phones: the wordmark sits in the top bar (the rail is a drawer there). */}
            <a className="rp-topbar-wordmark" href="#overview" onClick={(e) => { e.preventDefault(); void goTo("overview"); }}>Lyricalmyrical</a>
            <p className="rp-topbar-crumb" aria-hidden="true">
              {(selectedOrder ? ["Orders", "Order detail"]
                : activeTab === "settings" ? ["Settings", NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === settingsTab)?.label]
                : activeTab === "overview" ? ["Overview", overviewTab]
                : [copy.title]).filter(Boolean).map((part, i) => <span key={i}>{part}</span>)}
            </p>
            <GlobalSearch destinations={destinations} onOpenBook={handleEditBook} shortcut={!showEditor && !(activeTab === "settings" && settingsTab === "designer")}
              appBooks={appSearch.books} appConnected={appSearch.connected} request={searchRequest}
              onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }}
              onOpenCustomer={(q) => { setSearchCustomerQuery(q); goTo("customers"); }} />
            <div className="rp-topbar-actions">
              {activeTab !== "assistant" && <AssistantButton open={assistantOpen && assistant.status?.on === true}
                onClick={() => { if (assistant.status?.on) setAssistantOpen((v) => !v); else void goTo("assistant"); }} />}
              <AppSwitchPill />
              <ShopStatusMenu
                wallOn={!!settings?.design?.showUnderConstruction}
                checkoutPaused={maintenanceOn}
                busy={ucSaving}
                disabled={!settings}
                onSetWall={(on) => { void toggleUnderConstruction(on); }}
                onOpenSettings={() => { void openSettingsPage("general"); }}
              />
              <SecondaryButton className="rp-view-storefront" onClick={openSite}>View storefront ↗</SecondaryButton>
              <div className="rp-menu-wrap rp-avatar-menu" ref={userMenuRef}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setUserMenuOpen(false); }}
                onKeyDown={(e) => {
                  if (!userMenuOpen) return;
                  const items = Array.from(userMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
                  const i = items.indexOf(document.activeElement as HTMLElement);
                  if (e.key === "Escape") { setUserMenuOpen(false); userMenuBtn.current?.focus(); }
                  else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
                  else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
                }}>
                <button ref={userMenuBtn} type="button" className="rp-icon-btn rp-avatar-btn"
                  aria-label="Administrator menu" aria-haspopup="menu" aria-expanded={userMenuOpen}
                  onClick={() => setUserMenuOpen((v) => !v)}>
                  {avatar}<ChevronDown size={14} aria-hidden />
                </button>
                {userMenuOpen && (
                  <div className="rp-menu" role="menu">
                    <div className="rp-menu-label">{user.email}</div>
                    {accountMenuItems(() => setUserMenuOpen(false))}
                  </div>
                )}
              </div>
            </div>
          </Topbar>
        }
      >
        {page}
      </AppShell>}

      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Help & shortcuts" appearance={appearance}
        footer={<PrimaryButton onClick={() => setHelpOpen(false)}>Got it</PrimaryButton>}>
        <div className="rp-help">
          <h3 className="rp-help-head">Keyboard shortcuts</h3>
          <dl className="rp-help-keys">
            <dt><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd></dt><dd>Search: jump to any admin page, or open a book (title, author, ISBN, SKU), an order (number with or without #, customer email or name) or a customer.</dd>
            <dt><kbd>J</kbd> / <kbd>K</kbd></dt><dd>Orders: next / previous order.</dd>
            <dt><kbd>/</kbd></dt><dd>Orders: jump to the search box (<kbd>Esc</kbd> clears it).</dd>
            <dt><kbd>Esc</kbd></dt><dd>Close any dialog; you go back to where you were.</dd>
            <dt><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>S</kbd></dt><dd>Save: on any Settings page with unsaved changes, or the draft in Design studio (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> opens Find anything there).</dd>
            <dt><kbd>?</kbd></dt><dd>Open this help from anywhere you aren't typing.</dd>
          </dl>
          <h3 className="rp-help-head">How things work</h3>
          <ul className="rp-help-list">
            <li><strong>Payments:</strong> card (Stripe) and PayPal orders are marked paid automatically once the payment is confirmed. Cash and e-Transfer orders wait as pending: open the order › <strong>More order actions</strong> › <strong>Payment received — mark paid</strong> once the money has arrived.</li>
            <li><strong>Shop status</strong> (top bar): shows whether shoppers can buy. Open it to close the shop behind the “under construction” wall, or to open it again.</li>
            <li><strong>Design studio:</strong> changes are saved as a draft first; Publish when you're ready.</li>
            <li><strong>Bookmarks:</strong> every page, order and customer has its own address, so you can bookmark it. Reload, Back and Forward bring you to the same place.</li>
          </ul>
        </div>
      </Dialog>

      {confirmNode}
      <ActivityLogDialog open={showLogs} onClose={() => setShowLogs(false)} appearance={appearance} />

      {/* Book Editor Takeover */}
      <AnimatePresence>
        {showEditor && (
          <div className="rp rp-dialog-root rp-editor-root" data-variant="drawer" data-rp-appearance={appearance} style={{ background: "transparent" }}>
            <div className="rp-dialog-scrim" aria-hidden="true" />
            <m.div
              initial={{ opacity: 0, x: 32 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 32 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="rp-dialog rp-editor-panel"
              role="dialog" aria-modal="true" aria-label={editingBook ? "Edit book" : "New book"}
            >
              <AdminPageBoundary label="The book editor" onClose={() => setShowEditor(false)}>
              <Suspense fallback={<div className="cb-opening"><LoadingState label="Opening book editor…" /></div>}>
              <BookEditor
                book={editingBook}
                startTab={editingBook ? editorTab : undefined}
                prefill={editingBook ? null : newBookStart?.prefill}
                onCreated={editingBook ? undefined : newBookStart?.onCreated}
                back={backToDesigner?.label}
                onClose={() => { if (backToDesigner) backToDesigner.onClick(); else setShowEditor(false); }}
                onSave={(opts) => {
                  if (!opts?.stayOpen) { if (backToDesigner) backToDesigner.onClick(); else setShowEditor(false); }
                  if (activeTab === "catalog" || activeTab === "seo" || activeTab === "overview" || activeTab === "analytics") {
                    setCatalogRefreshKey(prev => prev + 1);
                  }
                }}
              />
              </Suspense>
              </AdminPageBoundary>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* Theme Editor Takeover */}
      <AnimatePresence>
        {activeTab === "settings" && settingsTab === "designer" && settings && (
          <div style={{ background: "transparent" }}>
            <m.div
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4, ease: "circOut" }}
              className="fixed inset-0 z-[200] bg-black"
            >
              <AdminPageBoundary label="Design studio" closeLabel="Close Design studio" onClose={closeStudio}
                frame={appearance}>
              <Suspense fallback={<div className="rp" data-rp-appearance={appearance} style={{ height: "100%", display: "grid", placeItems: "center" }}><LoadingState label="Opening Design studio…" /></div>}>
              <StudioWorkspace
                key={studioLocation?.key}
                initialLocation={studioLocation || undefined}
                appearance={appearance}
                settings={settings}
                onOpenAdmin={openAdminFromDesigner}
                onExit={closeStudio}
                onPersisted={(design: any, published: boolean) =>
                  setSettings((prev: any) => ({ ...prev, draftDesign: design, ...(published ? { design } : {}) }))
                }
              />
              </Suspense>
              </AdminPageBoundary>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </ToastProvider>
  );
}
