// The pages whose one built-in part is made of pieces (Artist page, All artists, Bookshops page): their layouts, their pieces
// as an owner sees them, and what each choice writes. One entry per page; StudioPagePart.tsx draws them all. Pure.
import { layerDesign, writeDesignValue } from "../../features/site/designModel";
import { ARTIST_LAYOUTS, ARTISTS_LAYOUTS } from "../../features/site/artistLayouts";
import { regionValue, regionVisible } from "../../features/site/storefrontRegions";
import { COPY_SCHEMA, type CopyField } from "../../features/site/storeCopySchema";
import { TRADE_CARDS, TRADE_LISTS, TRADE_ORDER_BOXES } from "../../features/site/trade/tradeStyle";
import type { ElementRef } from "./elementCatalog";

export type PageRegion = { id: string; label: string };
type Choice = { key: string; label: string; options: readonly { id: string; label: string }[] };
export type PagePiece = {
  id: string; name: string; hint?: string;
  /** Its places on the page, each with room, size and colour of its own; the first one is outlined while the piece is open. */
  regions?: PageRegion[];
  /** The page needs it: no eye. */
  fixed?: boolean;
  words?: RegExp;
  /** The Bookshops page shows one screen at a time: the one this piece is on (tradePreview.ts). */
  step?: string;
  choice?: Choice;
  /** Only drawn in these layouts. */
  layouts?: readonly string[];
};
export type SmallPage = {
  title: string; hint?: string; copy: string; words: RegExp; pieces: PagePiece[]; piecesTitle: string;
  layout: Choice & { step?: string };
  /** Books in a row, in the layouts that have rows. */
  columns?: { region: string; usual: (layout: string) => number; layouts: readonly string[] };
  /** Parts of the page with a name of their own that belong to a piece. */
  labels?: Record<string, string>;
};

const one = (id: string, label: string): PageRegion[] => [{ id, label }];
const BOOK_REGIONS = [{ id: "artistBooks", label: "All of them" }, { id: "artistPhoto", label: "Covers" }];

export const SMALL_PAGES: Record<string, SmallPage> = {
  artistPage: {
    title: "Artist & their books", hint: "Every artist's page looks like this one.", copy: "Artist pages", words: /^seoArtist(Title|Description)?$/, piecesTitle: "Pieces, top to bottom",
    layout: { key: "artistPageLayout", label: "Layout", options: ARTIST_LAYOUTS },
    columns: { region: "artistBooks", usual: layout => (layout === "beside" ? 2 : 4), layouts: ["", "cover", "beside", "books"] },
    labels: { "Card title & price": "books" },
    pieces: [
      { id: "path", name: "Path at the top", hint: "Shop, Artists, then the name: the way back.", regions: one("artistBreadcrumb", "The path"), words: /^artistPageCrumb/ },
      { id: "name", name: "Artist's name", regions: one("artistHeading", "The name"), fixed: true, words: /^artistPageTitle$/ },
      { id: "line", name: "Line naming the books", regions: one("artistIntro", "The line"), words: /^artistPage(Intro|ListAnd)$/ },
      { id: "about", name: "About the artist", hint: "You write this in Books: open one of their books and fill in the artist's bio.", regions: one("artistBio", "The words") },
      { id: "links", name: "Website and press", hint: "Shown for artists who have links or articles.", regions: one("artistLinks", "The links"), words: /^artistPage(Links|Press)Heading$/ },
      { id: "cover", name: "Big cover", hint: "The first photo of their newest book, at its own shape.", regions: one("artistCover", "The cover"), layouts: ["cover"] },
      { id: "booksHeading", name: "Heading over the books", regions: one("artistBooksHeading", "The heading"), words: /^artistPageBooks(Heading|Count)$/ },
      { id: "books", name: "Their books", regions: [...BOOK_REGIONS, { id: "artistPrice", label: "Prices" }] },
    ],
  },
  artistsPage: {
    title: "List of artists", copy: "Artist pages", words: /^seoArtists/, piecesTitle: "Pieces, top to bottom",
    layout: { key: "artistsPageLayout", label: "Layout", options: ARTISTS_LAYOUTS },
    columns: { region: "artistBooks", usual: () => 4, layouts: [""] },
    labels: { "Card title & price": "artists" },
    pieces: [
      { id: "path", name: "Path at the top", hint: "The way back to your shop.", regions: one("artistBreadcrumb", "The path"), words: /^artistPageCrumb/ },
      { id: "name", name: "Heading", regions: one("artistHeading", "The heading"), fixed: true, words: /^artistsDirectoryTitle$/ },
      { id: "line", name: "Line under it", regions: one("artistIntro", "The line"), words: /^artistsDirectoryIntro$/ },
      { id: "artists", name: "Artists", hint: "Every artist with a book in your shop, from A to Z.", regions: BOOK_REGIONS, words: /^artistsDirectoryEmpty$/, layouts: [""] },
      { id: "list", name: "Artists", hint: "Every artist with a book in your shop, from A to Z.", regions: one("artistList", "The list"), fixed: true, words: /^artistsDirectoryEmpty$/, layouts: ["rows", "names"] },
    ],
  },
  tradePage: {
    title: "Bookshops page", hint: "One screen at a time, in the order a bookshop meets them. Open one to see it.", copy: "Bookshops page", words: /^trade(Title|SeoDescription)$/, piecesTitle: "Screens, in order",
    layout: { key: "tradeListLayout", label: "The order list", options: TRADE_LISTS, step: "list" },
    pieces: [
      { id: "signin", name: "Sign in", step: "signin", fixed: true, regions: one("tradeSignIn", "The card"), words: /^trade(Intro|Google|Or|Email|EmailSend|NoPassword|SignOut)$/,
        choice: { key: "tradeCardPlace", label: "Where the card sits", options: TRADE_CARDS } },
      { id: "inbox", name: "Link sent", hint: "After they ask for a sign-in link.", step: "inbox", fixed: true, regions: one("tradeSignIn", "The card"), words: /^trade(Inbox|Confirm)/ },
      { id: "ask", name: "Ask for access", hint: "The form a new bookshop fills in.", step: "ask", fixed: true, regions: one("tradeAsk", "The form"), words: /^trade(AskTitle|SignedInAs|ShopName|Contact|Country|Street|Unit|City|State|Zip|Website|Tax|TaxHint|Send)$/ },
      { id: "wait", name: "Request sent", hint: "Until you say yes in the admin, under Bookshops.", step: "wait", fixed: true, regions: one("tradeWait", "The card"), words: /^tradeWait/ },
      { id: "closed", name: "Can't order", hint: "For a bookshop you have paused.", step: "closed", fixed: true, regions: one("tradeWait", "The card"), words: /^tradeClosed/ },
      { id: "list", name: "Order list", step: "list", fixed: true, regions: one("tradeBooks", "The list"), words: /^trade(List|Past$|Col|Isbn|NoIsbn|InStock|Phone|Fewer|More$|CopiesOf|NoBooks|Search|NoMatch)/ },
      { id: "order", name: "Your order", hint: "Beside the list, with the total so far.", step: "list", fixed: true, regions: one("tradeSummary", "The box"), words: /^trade(YourOrder|EmptyOrder|CountOne|CountMany|ShippingTo|Sum|Free|TaxLine|Total|Working|Continue)/,
        choice: { key: "tradeOrderBox", label: "Where it sits on a computer", options: TRADE_ORDER_BOXES } },
      { id: "check", name: "Check and pay", step: "check", fixed: true, regions: one("tradeCheck", "Address and payment"), words: /^trade(Check|Change|Get|DropTo|ShipTo|UseAddress|Pay|Po$|Plac)/ },
      { id: "done", name: "Order placed", hint: "With their past orders under it.", step: "done", fixed: true, regions: one("tradeDone", "The page"), words: /^trade(Done|Next|Orders|Again|InvoiceDue|InvoiceLate|Paid|More(Title|Text|Button))/ },
      { id: "wrong", name: "When something goes wrong", hint: "Shown only when it happens, so you won't see these on the page.", fixed: true, words: /^trade(Error|Retry|Loading)/ },
    ],
  },
};

/** "main" or the id of a piece. */
export type PageView = string;
export const smallPage = (surface: string): SmallPage | undefined => SMALL_PAGES[surface];
/** The page as it is drawn: its own changes over the shop's. */
export const pageLook = (design: any, surface: string): any => layerDesign(design || {}, design?.[surface]);
export const chosen = (look: any, c: Choice): string => c.options.find(o => o.id === look?.[c.key])?.id || "";
export const choose = (design: any, c: Choice, id: string): any => writeDesignValue(design, c.key, id || undefined, "all");

export const pagePieces = (page: SmallPage, look: any): PagePiece[] => page.pieces.filter(p => !p.layouts || p.layouts.includes(chosen(look, page.layout)));
export const findPagePiece = (page: SmallPage, id: string): PagePiece | undefined => page.pieces.find(p => p.id === id);
export const pagePieceHidden = (look: any, p: PagePiece): boolean => !p.fixed && !!p.regions && !regionVisible(look, p.regions[0].id);
/** The eye. The two artist pages share their parts' names, so each page keeps its own answer. */
export const togglePagePiece = (design: any, surface: string, p: PagePiece): any =>
  p.fixed || !p.regions ? design : writeDesignValue(design, `regions.${p.regions[0].id}Visible`, pagePieceHidden(pageLook(design, surface), p), { surface });
export const pageWords = (page: SmallPage, match: RegExp | undefined): CopyField[] => (match ? COPY_SCHEMA.filter(g => g.group === page.copy).flatMap(g => g.fields).filter(f => match.test(f.key)) : []);

/** Books in a row now: on a computer and on phones. Null where the layout has no rows. */
export function pageColumns(page: SmallPage, look: any): { computer: number; phone: number } | null {
  const c = page.columns, layout = chosen(look, page.layout);
  if (!c?.layouts.includes(layout)) return null;
  const at = (device: "desktop" | "mobile") => Math.round(Number(regionValue(look?.regions, c.region, "Columns", device)));
  return { computer: at("desktop") || c.usual(layout), phone: at("mobile") || 2 };
}
/** A computer's number reaches smaller screens too, so those get their usual one unless the owner chose otherwise. */
export function setPageColumns(design: any, surface: string, where: "computer" | "phone", count: number): any {
  const region = SMALL_PAGES[surface]?.columns?.region;
  if (!region) return design;
  const put = (d: any, device: string, n: number) => writeDesignValue(d, `regions.${region}${device}Columns`, n, { surface });
  if (where === "phone") return put(design, "Mobile", count);
  const own = pageLook(design, surface).regions || {}, empty = (v: unknown) => v == null || v === "";
  let next = put(design, "", count);
  if (empty(own[`${region}TabletColumns`])) next = put(next, "Tablet", Math.min(3, count));
  if (empty(own[`${region}MobileColumns`])) next = put(next, "Mobile", 2);
  return next;
}

/** Which view a click on the page opens; null for anything that is not a piece of this page. */
export function pageViewOf(el: Pick<ElementRef, "label" | "region" | "pageView"> | null | undefined, page: SmallPage, look: any): PageView | null {
  if (!el || el.pageView === "own") return null;
  if (el.pageView) return el.pageView;
  const own = pagePieces(page, look).find(p => p.regions?.some(r => r.id === el.region));
  return own?.id || page.labels?.[el.label] || (/^(Artist page|Artists directory|Bookshops page)$/.test(el.label) ? "main" : null);
}
