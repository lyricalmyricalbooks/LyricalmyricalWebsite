// Links that open the Design studio at a particular place: `/admin#designer?t=productPage&b=night-pages&tab=style`.
// Used by What's new and the book editor.

/** One page of settings under Look (`group/topic`), or one exact setting on it (`group/topic/key`). */
export type SettingAddress = `${string}/${string}`;
/** One of the two menus, or its link to one address. */
export type MenuAddress = "top" | "bottom" | `${"top" | "bottom"}:/${string}`;

export type StudioLocation = {
  templateId?: string; showGlobal?: boolean; productSlug?: string; collectionSlug?: string;
  leftTab?: "sections" | "style" | "text" | "menus" | "pages" | "media" | "themes"; device?: "desktop" | "tablet" | "mobile";
  /** Text & labels › Site & sharing, on the home page's Google title and description. */ words?: "site";
  /** Open one page of settings, or one exact setting on it (`o=checkout/ways`): where an admin page shows on the website. */
  setting?: SettingAddress;
  /** One of the two menus (`m=top`), or its link to one address (`m=top:/page/about`). */
  menu?: MenuAddress;
  /** One piece of the footer (`f=contact`). */
  footer?: string;
  /** One of Studio's tools opened over the page (`w=versions`). */
  tool?: "versions" | "plan" | "brand" | "check";
  /** Checkout, turned to the page shown after paying (`p=paid`). */
  after?: "paid";
};

/** Where Studio was when one of its buttons opened another page of the admin, and that page's name for "Back to designer". */
export type StudioReturn = { location: StudioLocation; label: string };

const TABS = new Set(["sections", "style", "text", "menus", "pages", "media", "themes"]);
// The old Shared layout tab became Page layout's Header / Footer groups (Studio 2.0 · 1.5).
const RETIRED_TABS: Record<string, StudioLocation["leftTab"]> = { shared: "sections" };
const DEVICES = new Set(["desktop", "tablet", "mobile"]);
const TOOLS = new Set(["versions", "plan", "brand", "check"]);
const TEMPLATE = /^(heroPage|storefront|productPage|collectionPage|cartPage|page|page404|wishlistPage|accountPage|trackingPage|tradePage|linkPage|artistPage|artistsPage|page:[\w-]{1,120})$/;
const SLUG = /^[\w-]{1,160}$/;
const SETTING = /^[a-z]\w{0,40}\/[a-z][\w-]{0,40}(\/[a-z][\w.]{0,80})?$/i;
const MENU = /^(top|bottom)(:\/[\w\-./%?=&#]{0,200})?$/;

/** Read `#designer?…` (or just its query). Unknown or malformed values are ignored. */
export function parseStudioLocation(hashOrQuery: string): StudioLocation | null {
  const m = hashOrQuery.match(/^#?designer(?:\?(.*))?$/) || (hashOrQuery.startsWith("?") ? [hashOrQuery, hashOrQuery.slice(1)] : null);
  if (!m) return null;
  const q = new URLSearchParams(m[1] || "");
  const loc: StudioLocation = {};
  const t = q.get("t"); if (t && TEMPLATE.test(t)) loc.templateId = t;
  if (q.get("g") === "1") loc.showGlobal = true;
  const b = q.get("b"); if (b && SLUG.test(b)) { loc.productSlug = b; loc.templateId ??= "productPage"; }
  const c = q.get("c"); if (c && SLUG.test(c)) { loc.collectionSlug = c; loc.templateId ??= "collectionPage"; }
  const tab = q.get("tab"); if (tab && TABS.has(tab)) loc.leftTab = tab as StudioLocation["leftTab"]; else if (tab && RETIRED_TABS[tab]) loc.leftTab = RETIRED_TABS[tab];
  const d = q.get("d"); if (d && DEVICES.has(d)) loc.device = d as StudioLocation["device"];
  if (q.get("words") === "site") loc.words = "site";
  const o = q.get("o"); if (o && SETTING.test(o)) { loc.setting = o as SettingAddress; loc.leftTab = "style"; }
  const menu = q.get("m"); if (menu && MENU.test(menu)) { loc.menu = menu as MenuAddress; loc.leftTab = "sections"; }
  const f = q.get("f"); if (f && /^[a-z]\w{0,40}$/i.test(f)) { loc.footer = f; loc.leftTab = "sections"; }
  const w = q.get("w"); if (w && TOOLS.has(w)) loc.tool = w as StudioLocation["tool"];
  if (q.get("p") === "paid" && (loc.templateId ??= "cartPage") === "cartPage") loc.after = "paid";
  return loc;
}

export function studioHash(loc: StudioLocation): string {
  const q = new URLSearchParams();
  if (loc.templateId) q.set("t", loc.templateId);
  if (loc.showGlobal) q.set("g", "1");
  if (loc.productSlug) q.set("b", loc.productSlug);
  if (loc.collectionSlug) q.set("c", loc.collectionSlug);
  if (loc.leftTab) q.set("tab", loc.leftTab);
  if (loc.device) q.set("d", loc.device);
  if (loc.words) q.set("words", loc.words);
  if (loc.setting) q.set("o", loc.setting);
  if (loc.menu) q.set("m", loc.menu);
  if (loc.footer) q.set("f", loc.footer);
  if (loc.tool) q.set("w", loc.tool);
  if (loc.after) q.set("p", loc.after);
  const query = q.toString();
  return `#designer${query ? "?" + query : ""}`;
}

/** The Studio location matching a storefront address. */
export function locationForPath(pathname: string, base = "/"): StudioLocation {
  const path = "/" + pathname.slice(base.length).replace(/^\/+/, "");
  const decode = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/books\/([^/]+)/))) return { templateId: "productPage", productSlug: decode(m[1]) };
  if ((m = path.match(/^\/collections\/([^/]+)/))) return { templateId: "collectionPage", collectionSlug: decode(m[1]) };
  if ((m = path.match(/^\/page\/([^/]+)/))) return { templateId: `page:${decode(m[1])}` };
  if (path === "/checkout") return { templateId: "cartPage" };
  if (path === "/wishlist") return { templateId: "wishlistPage" };
  if (path.startsWith("/account")) return { templateId: "accountPage" };
  if (path === "/track") return { templateId: "trackingPage" };
  if (path === "/trade") return { templateId: "tradePage" };
  if (path === "/links") return { templateId: "linkPage" };
  if (path === "/artists") return { templateId: "artistsPage" };
  if (path.startsWith("/artists/")) return { templateId: "artistPage" };
  return { templateId: "heroPage" };
}
