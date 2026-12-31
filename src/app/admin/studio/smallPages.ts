// The pages whose one built-in part is made of pieces (artists, bookshops, account, tracking, wishlist, page not found): their layouts, their pieces
// as an owner sees them, and what each choice writes. One entry per page; StudioPagePart.tsx draws them all. Pure.
import { layerDesign, writeDesignValue } from "../../features/site/designModel";
import { ARTIST_LAYOUTS, ARTISTS_LAYOUTS } from "../../features/site/artistLayouts";
import { regionValue, regionVisible } from "../../features/site/storefrontRegions";
import { COPY_SCHEMA, type CopyField } from "../../features/site/storeCopySchema";
import { MISSING_LAYOUTS, PHOTO_KEEPS, PHOTO_LAYOUTS, SHORT_LAYOUTS } from "../../features/site/smallPageLook";
import { OWN_SCHEME_ID, type OwnColours } from "../../features/site/colorSchemes";
import type { PlaceColours } from "./partColours";
import { TRADE_CARDS, TRADE_LISTS, TRADE_ORDER_BOXES } from "../../features/site/trade/tradeStyle";
import type { ElementRef } from "./elementCatalog";

export type PageRegion = { id: string; label: string };
type Choice = { /** Kept on this page alone, not for the whole shop. */ own?: boolean; key: string; label: string; options: readonly { id: string; label: string }[] };
export type PagePiece = {
  id: string; name: string; hint?: string;
  /** Its places on the page, each with room, size and colour of its own; the first one is outlined while the piece is open. */
  regions?: PageRegion[];
  /** The page needs it: no eye. */
  fixed?: boolean;
  words?: RegExp;
  /** A setting that shows or hides it, for a piece that isn't a place of its own. */
  shows?: string;
  /** Settings opened right here instead of behind a row. */
  fields?: readonly string[];
  /** The moment of the page this piece is on (tradePreview.ts, previewStep.ts): the preview shows it. */
  step?: string;
  choice?: Choice;
  /** Only drawn in these layouts. */
  layouts?: readonly string[];
};
export type SmallPage = {
  title: string; hint?: string; copy: string; words: RegExp; pieces: PagePiece[]; piecesTitle: string;
  layout: Choice & { step?: string };
  /** Said under the layouts while one with a photo is picked. */
  photoNote?: string;
  /** The page can have colours of its own (smallPageLook.ts). */
  colours?: boolean;
  /** Settings listed under More: whole groups of Theme settings, or single ones. */
  more?: readonly string[];
  /** Which words of the group are this page's, when it shares the group with others. */
  only?: RegExp;
  /** Books in a row, in the layouts that have rows. */
  columns?: { region: string; usual: (layout: string) => number; layouts: readonly string[] };
  /** Parts of the page with a name of their own that belong to a piece. */
  labels?: Record<string, string>;
};

const one = (id: string, label: string): PageRegion[] => [{ id, label }];
const PHOTO: PagePiece = { id: "photo", name: "Photo", hint: "It fills its place on the page, so a photo with some room around its subject works best.", fixed: true, fields: ["smallPagePhotoUrl", "smallPagePhotoAlt"], layouts: PHOTO_LAYOUTS,
  choice: { own: true, key: "smallPagePhotoKeep", label: "What stays in sight", options: PHOTO_KEEPS } };
const OWN_LAYOUT = { key: "smallPageLayout", label: "Layout", own: true };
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
  accountPage: {
    title: "Account page", hint: "Where a reader signs in, and what they find inside.", copy: "Customer account", words: /^$/, piecesTitle: "Pieces, in the order a reader meets them",
    layout: { ...OWN_LAYOUT, options: SHORT_LAYOUTS, step: "signin" }, colours: true, more: ["accounts"], labels: { "Photo on this page": "photo" },
    photoNote: "Beside the sign-in, the photo goes once someone has signed in. On top, it stays.",
    pieces: [
      PHOTO,
      { id: "signin", name: "Sign in", step: "signin", fixed: true, regions: [{ id: "accountLogin", label: "The card" }, { id: "accountIntro", label: "Heading and line" }], words: /^account(Title|Subtitle|SignInLabel|EmailPlaceholder|MagicLink|EmailHint|Or|Google|BackToStore)$/ },
      { id: "sent", name: "Sign-in link sent", hint: "Shown after someone asks for a link, or opens it on another phone or computer.", fixed: true, words: /^account(CheckInbox|ResendLink|UseDifferentEmail|ConfirmEmail)/ },
      { id: "bar", name: "Bar at the top", step: "account", fixed: true, regions: one("accountHeader", "The bar"), words: /^account(Storefront|Portal|SignOut)$/ },
      { id: "name", name: "Reader's name", step: "account", regions: one("accountProfile", "The card") },
      { id: "cards", name: "Three cards", hint: "Wishlist, orders and where their books go.", step: "account", words: /^account(Wishlist|Saved|Orders|Transacted|Shipping|Unconfigured|Manage|Close)$/,
        regions: [{ id: "accountVitals", label: "All three" }, { id: "accountSaved", label: "Wishlist" }, { id: "accountOrders", label: "Orders" }, { id: "accountAddress", label: "Address" }] },
      { id: "address", name: "Address form", hint: "Opens from the address card.", step: "account", fixed: true, regions: one("accountAddressForm", "The form"), words: /^account(AddressTitle|Abort|Cancel|Field.*|PhonePlaceholder|StreetPlaceholder|SaveAddress)$/ },
      { id: "orders", name: "Orders", step: "account", fixed: true,
        regions: [{ id: "accountHistory", label: "The list" }, { id: "accountTrackOrder", label: "Track link" }, { id: "accountBuyAgain", label: "Buy again button" }, { id: "accountDownloads", label: "Downloads" }, { id: "accountLineDetails", label: "Lines under a book" }, { id: "accountShipment", label: "Tracking number" }],
        words: /^(account(History.*|Digital.*|Ebook|Download|Items|AddOn.*|GiftCard.*|FreeGift|BoxSetIncludes|Dispatch|ShipTo|LogisticsFee|Delivered|Cancelled|AwaitingPayment|TrackOrder|BuyAgain|Unfulfilled|Shipped|Processing|Paid|Unpaid|OnInvoice|Refunded|PartiallyRefunded|TrackPackage|BookCount.*)|carrierLabel|trackingCodeLabel)$/ },
      { id: "messages", name: "Short messages", hint: "Shown for a moment when something is saved or goes wrong, and when accounts are turned off.", fixed: true, words: /^account(SignInError|MagicLinkError|GoogleError|SignedInLink|LinkSent|SignedIn|AddressSaved|AddressError|DownloadError|BuyAgain(Done|Some|None)|Off.*)$/ },
      { id: "glow", name: "Soft glow", hint: "Two faint patches of colour behind the page.", regions: one("accountGlow", "The glow") },
    ],
  },
  trackingPage: {
    title: "Order tracking", hint: "The form that finds an order, then the order itself. The order you see is made up.", copy: "Order tracking", words: /^$/, piecesTitle: "Pieces, top to bottom",
    layout: { ...OWN_LAYOUT, options: SHORT_LAYOUTS }, colours: true, more: ["trackingPage", "showPrivacyRequestForm"], labels: { "Photo on this page": "photo" },
    photoNote: "Beside the form, the photo goes once an order is found. On top, it stays.",
    pieces: [
      PHOTO,
      { id: "find", name: "Find an order", fixed: true, regions: [{ id: "trackingForm", label: "The form" }, { id: "trackingIntro", label: "Heading and line" }], words: /^track(Title|Subtitle|OrderLabel|OrderPlaceholder|EmailLabel|EmailPlaceholder|Submit|Loading|LinkSent)$/ },
      { id: "where", name: "Where the order is", fixed: true, regions: [{ id: "trackingSummary", label: "Heading" }, { id: "trackingShipping", label: "Line under it" }], words: /^track(Head|Lead[A-Z]|ExpectedDays)/ },
      { id: "steps", name: "Steps", regions: one("trackingTimeline", "The steps"), words: /^track(Timeline|Step)/ },
      { id: "parcel", name: "Parcel, pickup or delivery", fixed: true,
        regions: [{ id: "trackingShipment", label: "Tracking number" }, { id: "trackingFollow", label: "Button to the carrier" }, { id: "trackingFulfillment", label: "Pickup and delivery" }, { id: "trackingMap", label: "Map button" }, { id: "trackingPreorder", label: "Pre-order line" }],
        words: /^track(Preorder|Pickup|Where|OpenMap|LocalDelivery|Collected|ReadyForDelivery|OutForDelivery|Fulfillment|Carrier|Shipment|NumberLabel|Copy$|Copied|ShipTo)/ },
      { id: "box", name: "Your order", fixed: true, regions: [{ id: "trackingItems", label: "The box" }, { id: "trackingLineDetails", label: "Lines under a book" }], words: /^(track(Found|OneCopy|Copies|Books|AddOn|GiftCard|FreeGift|BoxSet|Paid|Unpaid|OnInvoice)|qtyLine|summary)/ },
      { id: "downloads", name: "Downloads", hint: "For orders with an e-book.", fixed: true, regions: one("trackingDownloads", "The list"), words: /^track(Digital|Download$)/ },
      { id: "notice", name: "Payment, cancelled or refunded", hint: "Shown only on orders like that.", fixed: true, regions: [{ id: "trackingStatusBanner", label: "The notice" }, { id: "trackingHelp", label: "Help line" }], words: /^track(Recheck|AwaitingWebhook|StillUnpaid|AwaitingPayment|CancelledBanner|RefundedBanner|Help)/ },
      { id: "asks", name: "Ask to cancel or return", regions: one("trackingRequests", "The form"), words: /^track(Req|Return)/ },
      { id: "links", name: "Links under the order", fixed: true, regions: one("trackingHeader", "The links"), words: /^trackAnother$/ },
      { id: "privacy", name: "“Your data” form", hint: "On when you turn it on under More.", fixed: true, regions: one("trackingPrivacy", "The form"), words: /^trackPrivacy/ },
      { id: "email", name: "Private link by email", hint: "What the email with a reader's own tracking link says.", fixed: true, words: /^trackLinkEmail/ },
      { id: "messages", name: "Short messages", hint: "When an order isn't found, and after a click in one of your emails.", fixed: true, words: /^track(Err|DownloadError|Unsub|Leave|NewsConfirm)/ },
    ],
  },
  wishlistPage: {
    title: "Wishlist", copy: "Collection & wishlist pages", only: /^wishlist/, words: /^$/, piecesTitle: "Pieces, top to bottom",
    layout: { ...OWN_LAYOUT, options: SHORT_LAYOUTS, step: "empty" }, colours: true, more: ["showWishlistShare"], labels: { "Photo on this page": "photo", "Card title & price": "books" },
    photoNote: "Beside the words, the photo shows while the list is empty. On top, it stays.",
    pieces: [
      PHOTO,
      { id: "bar", name: "Bar at the top", regions: [{ id: "wishlistHeader", label: "The bar" }, { id: "wishlistTitle", label: "Title" }, { id: "wishlistCount", label: "How many books" }], words: /^wishlist(Title|Count)$/ },
      { id: "empty", name: "Empty list", hint: "Before a reader has saved a book.", step: "empty", regions: one("wishlistEmpty", "The words"), words: /^wishlist(Empty|Browse)$/ },
      { id: "books", name: "Saved books", step: "books", regions: [{ id: "wishlistGrid", label: "All of them" }, { id: "wishlistPhoto", label: "Covers" }, { id: "wishlistActions", label: "Buttons" }], words: /^wishlist(Add|AddAria|RemoveAria)$/ },
      { id: "share", name: "Sharing the list", hint: "On when you turn it on under More.", step: "books", regions: one("wishlistShareBar", "The bar"), words: /^wishlist(Share|SaveShared|AddAll)/ },
    ],
  },
  page404: {
    title: "Page not found", hint: "What a reader sees when a link leads nowhere.", copy: "Custom pages & 404", only: /^notFound/, words: /^$/, piecesTitle: "Pieces, top to bottom",
    layout: { ...OWN_LAYOUT, options: MISSING_LAYOUTS }, colours: true, labels: { "Photo on this page": "photo", "Not-found layout": "main", "Way back to the shop": "back" },
    pieces: [
      PHOTO,
      { id: "number", name: "Number", regions: one("notFoundCode", "The number"), words: /^notFoundCode$/, layouts: ["", "right", "left", "behind"] },
      { id: "heading", name: "Message", regions: one("notFoundHeading", "The message"), words: /^notFoundTitle$/ },
      { id: "back", name: "Way back to the shop", shows: "showNotFoundBack", words: /^notFoundBack$/ },
    ],
  },
};

/** "main" or the id of a piece. */
export type PageView = string;
export const smallPage = (surface: string): SmallPage | undefined => SMALL_PAGES[surface];
/** The page as it is drawn: its own changes over the shop's. */
export const pageLook = (design: any, surface: string): any => layerDesign(design || {}, design?.[surface]);
export const chosen = (look: any, c: Choice): string => c.options.find(o => o.id === look?.[c.key])?.id || "";
/** `photo`: the picture a photo layout starts with, so picking one shows it at once. */
export function choose(design: any, c: Choice, id: string, surface = "", photo = ""): any {
  if (!c.own) return writeDesignValue(design, c.key, id || undefined, "all");
  // A layout the shop has everywhere is only undone by a value of the page's own.
  const next = writeDesignValue(design, c.key, id || (design?.[c.key] ? "" : undefined), { surface });
  return c.key === "smallPageLayout" && needsPhoto(id) && !pageLook(design, surface).smallPagePhotoUrl && photo ? writeDesignValue(next, "smallPagePhotoUrl", photo, { surface }) : next;
}
export const needsPhoto = (layout: string): boolean => (PHOTO_LAYOUTS as readonly string[]).includes(layout);
/** A cover from the shop, for a page that has no photo yet. */
export const firstCover = (books: any[]): string => String(books.find(b => b?.status !== "draft" && b?.photos?.[0]?.url)?.photos[0].url || "");

/** The colours of one page, in the words the pictures of "Colours" use. */
export const pageColours = (design: any, surface: string): PlaceColours => ({ scheme: pageLook(design, surface).smallPageScheme || "", own: pageLook(design, surface).smallPageColours });
export function writePageColours(design: any, surface: string, pick: { scheme: string; own?: OwnColours }): any {
  const next = writeDesignValue(design, "smallPageScheme", pick.scheme || (design?.smallPageScheme ? "" : undefined), { surface });
  return pick.scheme === OWN_SCHEME_ID && pick.own ? writeDesignValue(next, "smallPageColours", pick.own, { surface }) : next;
}

export const pagePieces = (page: SmallPage, look: any): PagePiece[] => page.pieces.filter(p => !p.layouts || p.layouts.includes(chosen(look, page.layout)));
export const findPagePiece = (page: SmallPage, id: string): PagePiece | undefined => page.pieces.find(p => p.id === id);
export const pagePieceHidden = (look: any, p: PagePiece): boolean => !p.fixed && (p.shows ? look?.[p.shows] === false : !!p.regions && !regionVisible(look, p.regions[0].id));
/** The eye. The two artist pages share their parts' names, so each page keeps its own answer. */
export const togglePagePiece = (design: any, surface: string, p: PagePiece): any =>
  p.fixed || !(p.shows || p.regions) ? design : writeDesignValue(design, p.shows || `regions.${p.regions![0].id}Visible`, pagePieceHidden(pageLook(design, surface), p), { surface });
export const pageWords = (page: SmallPage, match: RegExp | undefined): CopyField[] => (match ? COPY_SCHEMA.filter(g => g.group === page.copy).flatMap(g => g.fields).filter(f => match.test(f.key) && (!page.only || page.only.test(f.key))) : []);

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
  return own?.id || page.labels?.[el.label] || (/^(Artist page|Artists directory|Bookshops page|Account page|Order tracking page|Wishlist page)$/.test(el.label) ? "main" : null);
}
