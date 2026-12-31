// What All pages shows (from Colophon's designer, 31 December 2026): every page of the website as one card, grouped by where
// a shopper meets it, with what is waiting to be published. Pure.
import { getSections } from "./studioModel";
import type { PickerOption } from "./templatePicker";

export type PageStatus = "changed" | "look" | "hidden" | "live";
export type PageCard = { id: string; label: string; option: PickerOption; templateId: string; pageSlug?: string; status: PageStatus };
export type PageGroup = { id: "shop" | "pages" | "after"; label: string; cards: PageCard[] };

type Template = { id: string; label: string; pageSlug?: string };
type Page = { slug: string; title?: string; status?: string };

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Where shoppers find books; what comes with buying one, and the page nobody means to open, are apart. */
const WITH_AN_ORDER = new Set(["cartPage", "wishlistPage", "accountPage", "trackingPage", "page404"]);

export function allPages(input: {
  templates: Template[]; options: PickerOption[]; pages: Page[]; draft: any; live: any; productSlug?: string; collectionSlug?: string;
}): PageGroup[] {
  const { templates, options, pages, draft, live } = input;
  // Anything no page owns (colours, fonts, the menu) shows on every page.
  const own = new Set(templates.flatMap(t => [t.id, t.id.split("~")[0]]).concat("pageSections", "templates", "altTemplates"));
  const lookChanged = [...new Set([...Object.keys(draft || {}), ...Object.keys(live || {})])].some(k => !own.has(k) && !same(draft?.[k], live?.[k]));
  const status = (t: Template, page?: Page): PageStatus => {
    if (page && page.status === "draft") return "hidden";
    // Home shows the shop page while its own opening is off.
    const id = t.id === "heroPage" && draft?.showHero === false ? "storefront" : t.id, target = { kind: "template", id } as const;
    if (!same(getSections(draft, target), getSections(live, target)) || !same(draft?.[id], live?.[id])) return "changed";
    return lookChanged ? "look" : "live";
  };
  const optionFor = (t: Template) => options.find(o => o.templateId === t.id && (!o.productSlug || o.productSlug === input.productSlug) && (!o.collectionSlug || o.collectionSlug === input.collectionSlug)) || options.find(o => o.templateId === t.id);
  const groups: Record<PageGroup["id"], PageCard[]> = { shop: [], pages: [], after: [] };
  for (const t of templates) {
    // The shared layout of custom pages is a setting, not a page: it is found by searching.
    const option = t.id === "page" ? undefined : optionFor(t);
    if (!option) continue;
    const page = t.pageSlug ? pages.find(p => p.slug === t.pageSlug) : undefined;
    const group = t.pageSlug ? "pages" : WITH_AN_ORDER.has(t.id) ? "after" : "shop";
    groups[group].push({ id: t.id, label: pageName(t.id, page?.title || t.label), option, templateId: t.id, pageSlug: t.pageSlug, status: status(t, page) });
  }
  // A book page with its own template stays beside the usual one.
  groups.shop.sort((a, b) => rank(a.id) - rank(b.id));
  const labels: Record<PageGroup["id"], string> = { shop: "Your shop", pages: "Your own pages", after: "Buying, accounts and the rest" };
  return (["shop", "pages", "after"] as const).map(id => ({ id, label: labels[id], cards: groups[id] })).filter(g => g.cards.length || g.id === "pages");
}

const ORDER = ["heroPage", "storefront", "collectionPage", "productPage", "artistsPage", "artistPage", "tradePage", "linkPage"];
const rank = (id: string) => { const at = ORDER.indexOf(id.split("~")[0]); return at < 0 ? ORDER.length : at; };

/** A page's name as a shop owner says it. */
const NAMES: Record<string, string> = { heroPage: "Home page", storefront: "Shop page", productPage: "Book page", collectionPage: "Category page", page404: "Page not found" };
export const pageName = (templateId: string | undefined, label: string) => (templateId && NAMES[templateId]) || label;

export const STATUS_WORDS: Record<PageStatus, string> = { changed: "Changes not published", look: "New look not published", hidden: "Not published", live: "Published" };
