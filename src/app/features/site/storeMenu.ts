// ─────────────────────────────────────────────────────────────────────────────
// Store menus — editor-defined navigation for the header and footer.
//
// Menus are stored on design.menus = { header: MenuItem[], footer: MenuItem[] }.
// Each item links to the home page, a custom page, a collection/category, or an
// arbitrary URL, and may contain one level of children (rendered as a header
// dropdown / footer sub-links). When a menu is empty the storefront falls back
// to its previous page-derived navigation, so this is fully backwards-compatible.
// ─────────────────────────────────────────────────────────────────────────────

export type MenuLinkType = "home" | "page" | "collection" | "url";

export type MenuItem = {
  id: string;
  label: string;
  type: MenuLinkType;
  /** page slug, collection slug, or URL. Unused for "home". */
  value?: string;
  children?: MenuItem[];
  /** Footer placement (`explore`, `connect` or one of `footerGroups`) and optional visibility, edited in Studio. */
  footerGroup?: string;
  hidden?: boolean;
  /** Footer-only ("Big links"): a few words beside the link, and whether it takes the accent colour. */
  note?: string;
  strong?: boolean;
  /** Header-only: render children as a full mega-menu panel instead of a dropdown. */
  mega?: boolean;
  /** Header-only: the links under it open as photo cards; each one's own picture is its `image`. */
  photos?: boolean;
  image?: string;
  /** Mega menu featured card (optional). */
  featuredImage?: string;
  featuredTitle?: string;
  featuredLink?: string;
};

export type StoreMenus = {
  header?: MenuItem[];
  footer?: MenuItem[];
};

export const MENU_LINK_TYPES: { value: MenuLinkType; label: string }[] = [
  { value: "home", label: "Home" },
  { value: "page", label: "Page" },
  { value: "collection", label: "Collection" },
  { value: "url", label: "Custom URL" },
];

export const slugify = (s: string): string =>
  (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Normalize a custom menu URL so bare email addresses become valid mailto: links. */
export function normalizeMenuUrl(value: string): string {
  const trimmed = (value || "").trim();
  if (!trimmed) return "";
  if (/^mailto:/i.test(trimmed)) return trimmed.replace(/ /g, "%20");
  if (/^[^\s@/:\\]+@[^\s@/:\\]+\.[^\s@/:\\]+(\?.*)?$/i.test(trimmed)) {
    return `mailto:${trimmed.replace(/ /g, "%20")}`;
  }
  return trimmed;
}

/** Direct-protocol links (mailto:, tel:) must render as native <a href>, never Router <Link> or target="_blank". */
export function isDirectProtocol(href: string): boolean {
  return /^(mailto:|tel:)/i.test((href || "").trim());
}

/** Resolve a menu item to an href the storefront router understands. */
export function resolveHref(item: MenuItem): string {
  switch (item.type) {
    case "home":
      return "/";
    case "page":
      return item.value ? `/page/${item.value}` : "/";
    case "collection":
      return item.value ? `/collections/${slugify(item.value)}` : "/";
    case "url":
      return normalizeMenuUrl(item.value || "") || "#";
    default:
      return "#";
  }
}

/** External links (open in a new tab) are absolute http(s) URLs. */
export function isExternal(item: MenuItem): boolean {
  return item.type === "url" && /^https?:\/\//i.test(item.value || "");
}

export function newMenuItem(partial?: Partial<MenuItem>): MenuItem {
  return {
    id: (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `m-${Date.now()}-${Math.random().toString(36).slice(2)}`),
    label: "New link",
    type: "home",
    value: "",
    ...partial,
  };
}
