
  import { createRoot } from "react-dom/client";
  import App from "./app/App.tsx";
  import "./styles/index.css";
  import { rememberPreviewSnapshot, startPreviewTab } from "./app/features/site/previewTab";
  import { captureSharedDiscount } from "./app/features/site/sharedDiscount";
  import { takeMovedState } from "./app/features/site/movedState";
  import { installTranslateSafeDom } from "./app/lib/translateSafeDom";
  import { arrivedPrerendered, keepPrerenderedPage } from "./app/lib/prerenderedPage";
  import { preloadSiteData } from "./app/features/site/useSiteData";
  import { loadFrameShapes } from "./app/features/site/frameShapes";
  import { readSiteCache } from "./app/features/site/siteCache";
  import { takeOwnerDeviceLink } from "./app/lib/ownerDevice";
  import { listenShopSignals } from "./app/lib/shopSignals";
  import { installErrorReporting } from "./app/lib/errorReport";
  import { installStaleBuildRecovery } from "./app/lib/staleBuild";
  import { ErrorBoundary } from "./app/components/ErrorBoundary";

  // A shopper's browser that hits an error tells the shop (Settings › General › Tools & records › Shop errors).
  installErrorReporting();
  // A page left open across a deploy reloads once into the new build instead of failing to open the next page.
  installStaleBuildRecovery();

  // Shoppers may translate the page with Google Translate: keep React from crashing on the translated text.
  installTranslateSafeDom();

  // Arriving from the old GitHub Pages address: take the bag/wishlist/order key it handed over, tidy the address.
  takeMovedState();
  // Studio preview: keep the newest unsaved snapshot for pages that mount later (no-op for shoppers).
  rememberPreviewSnapshot();
  // Studio › "Preview in new tab": receive the unsaved draft (no-op for shoppers).
  startPreviewTab();
  // Settings › General › Your own visits: `?owner-device=on` leaves this browser out of the shop's numbers.
  takeOwnerDeviceLink();
  // Per-book bag and wishlist counts, and real page speed, for Overview › Dig deeper (lib/commerce.ts decides what counts).
  listenShopSignals();
  // Its own small file, so no page waits for it: what was drawn before it arrives is still reported to it.
  const firstPage = window.location.pathname;
  void import("./app/lib/pageSpeed").then(m => m.watchPageSpeed(firstPage)).catch(() => { /* this visit's speed isn't counted */ });
  // Admin › Discounts › Copy share link: remember ?discount=CODE for checkout and tidy the address.
  captureSharedDiscount();

  // Landing on a server-rendered page: keep showing it while the app loads, and start reading the shop data now.
  keepPrerenderedPage(document.getElementById("root"));
  if (arrivedPrerendered()) preloadSiteData()?.catch(() => {});
  // This tab already knows the design (a reload): fetch the header and footer it draws alongside the page.
  void loadFrameShapes(readSiteCache()?.settings?.design);
  if (/\/links\/?$/.test(window.location.pathname)) void import("./app/lib/linkPageTap").then(m => m.watchLinkPage(), () => {});

  // The outermost guard: an error in the shop's providers (bag, currency, theme) shows a reload button, not a blank page.
  createRoot(document.getElementById("root")!).render(<ErrorBoundary bare><App /></ErrorBoundary>);
  
