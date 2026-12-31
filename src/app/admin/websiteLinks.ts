// What the website's admin and Studio have in common. ONE list, read in both directions:
//   Studio → admin   a setting's page says where the thing itself is kept, with a button that goes there (studio/AdminLink.tsx)
//   admin → Studio   a page lists where it shows on the website, each line opening that exact setting (OnYourWebsite.tsx)
// Pure, and never imports Studio: websiteLinks.test.ts checks that every admin page and every setting in it exists.
import { routeFromHash, subTabPage, SUB_TABS } from "./adminRoute";
import type { SettingAddress, StudioLocation } from "../lib/studioLocation";

/** Somewhere on the website: a Studio setting (`group/topic`, or `group/topic/key` for one exact setting), or a whole page. */
type Shown = { label: string; /** Listed in the admin only: that page of Studio is mostly about something else. */ quiet?: true } & ({ at: SettingAddress } | { to: StudioLocation });
export type WebsiteConnection = {
  /** The admin's own address without its "#", then "@" and the card to go to: `settings/general/details@gs-policies`. */
  place: string;
  /** In Studio: what is kept there, and the button. */
  says: string; button: string;
  /** The same while one book's page is shown in Studio: the button opens that book. */
  one?: { says: string; button: string };
  shown: Shown[];
};

export const WEBSITE_LINKS: WebsiteConnection[] = [
  { place: "catalog", says: "The prices themselves are set on each book.", button: "Open Books", one: { says: "The price itself is set on the book.", button: "Open this book" }, shown: [
    { at: "products/price", label: "Prices on book cards" },
    { at: "productCard/price", label: "Price and stock on a book’s page" },
    { at: "products/card", label: "Book cards", quiet: true },
    { at: "productPage/photos", label: "Photos on a book’s page", quiet: true },
  ] },
  { place: "catalog", says: "The words themselves are written on each book.", button: "Open Books", one: { says: "The words themselves are written on the book.", button: "Open this book" }, shown: [
    { at: "productCard/description", label: "Description on a book’s page" },
    { at: "productPage/details", label: "Details on a book’s page" },
  ] },
  { place: "inventory", says: "How many you have is kept in Inventory.", button: "Open Inventory", shown: [
    { at: "products/soldOut", label: "“Sold out” on book cards" },
    { at: "products/tags/lowStockCardThreshold", label: "“Only a few left” on book cards", quiet: true },
    { at: "productPage/under/lowStockProductThreshold", label: "“Only a few left” on a book’s page", quiet: true },
    { at: "catalog/order/soldOutLast", label: "Sold out goes last", quiet: true },
  ] },
  { place: "launches", says: "Launch dates, and who is waiting, are in Launches.", button: "Open Launches", shown: [
    { at: "productPage/launches", label: "Countdowns and waiting lists" },
    { at: "productCard/alert", label: "“Notify me” box" },
    { at: "labels/others", label: "“Pre-order” and “Coming soon” labels", quiet: true },
  ] },
  { place: "discounts", says: "Codes, sales and their dates are made in Discounts.", button: "Open Discounts", shown: [
    { at: "labels/sale", label: "“Sale” label" },
    { at: "checkout/codes", label: "Discount box at checkout" },
    { at: "cartDrawer/extras/cartDrawerShowDiscountCode", label: "Discount code in the bag", quiet: true },
    { at: "productPage/launches/showPdpSaleCountdown", label: "Sale countdown", quiet: true },
  ] },
  { place: "gift-cards", says: "Gift cards are in Gift cards.", button: "Open Gift cards", shown: [
    { at: "checkout/codes/showCheckoutGiftCardBox", label: "Gift card box at checkout", quiet: true },
  ] },
  { place: "reviews", says: "Reviews are checked in Reviews.", button: "Open Reviews", shown: [
    { at: "products/lines/showCardRating", label: "Stars on book cards", quiet: true },
  ] },
  { place: "customers", says: "Everyone who signs up is in Customers.", button: "Open Customers", shown: [
    { at: "footer/signup", label: "Newsletter box" },
    { at: "accounts/accounts", label: "Signing in on your website" },
  ] },
  { place: "bookshops", says: "The bookshops, and their prices, are in Bookshops.", button: "Open Bookshops", shown: [
    { to: { templateId: "tradePage", leftTab: "sections" }, label: "Bookshops page" },
    { at: "bookshops/layout", label: "How the Bookshops page is laid out" },
    { at: "footer/links/showFooterBookshops", label: "Bookshops link in the footer", quiet: true },
  ] },
  { place: "seo", says: "What Google shows for your shop is in SEO.", button: "Open SEO", shown: [
    { at: "logo/elsewhere", label: "Browser tab icon and shared picture" },
    { to: { words: "site", leftTab: "text" }, label: "Name and description on Google" },
  ] },
  { place: "link-page", says: "The links themselves are in Link page.", button: "Open Link page", shown: [
    { to: { templateId: "linkPage", leftTab: "sections" }, label: "Link page on your website" },
  ] },
  { place: "orders", says: "The orders themselves are in Orders.", button: "Open Orders", shown: [
    { to: { templateId: "cartPage", after: "paid", leftTab: "sections" }, label: "Thank-you page after paying" },
    { at: "trackingPage/box", label: "Order tracking page" },
  ] },

  { place: "settings/shipping", says: "Prices and delivery places are set in Shipping.", button: "Open Shipping", shown: [
    { at: "productPage/delivery", label: "Delivery and pickup on a book’s page" },
    { at: "cartDrawer/freeShip", label: "Free shipping bar in the bag" },
    { at: "checkout/notes/hideCheckoutFreeShipNudge", label: "Free shipping line at checkout", quiet: true },
    { at: "checkout/fields/checkoutPinnedCountries", label: "Countries shown first at checkout", quiet: true },
  ] },
  { place: "settings/payments", says: "The ways to pay you take are set in Payments.", button: "Open Payments", shown: [
    { at: "productCard/paying", label: "Ways to pay on a book’s page" },
    { at: "checkout/ways", label: "Ways to pay at checkout" },
    { at: "footer/payment", label: "Payment icons in the footer" },
  ] },
  { place: "settings/taxes", says: "Tax is set in Taxes.", button: "Open Taxes", shown: [
    { at: "productPage/under/showPdpTaxNote", label: "Tax and shipping line on a book’s page", quiet: true },
  ] },
  { place: "settings/general", says: "Opening and closing your shop is in Settings.", button: "Open or close your shop", shown: [
    { at: "elements/soon", label: "Coming-soon page" },
  ] },
  { place: "settings/general/details@gs-identity", says: "Your email and address are set in Settings.", button: "Change your details", shown: [
    { at: "footer/shows", label: "Contact details in the footer" },
  ] },
  { place: "settings/general/details@gs-policies", says: "Your policies are written in Settings.", button: "Open your policies", shown: [
    { at: "productPage/tabs/showPdpPolicyTab", label: "Shipping and returns on a book’s page", quiet: true },
    { at: "checkout/choices/requireCheckoutTerms", label: "“I agree” before paying", quiet: true },
    { at: "footer/hide/hideFooterPolicies", label: "Policy links in the footer", quiet: true },
  ] },
];

/** A place's page, open sub tab and card. */
export function readPlace(place: string): { hash: string; page: string; subTab?: string; anchor?: string } | null {
  const [address, anchor] = place.split("@"), hash = `#${address}`, route = routeFromHash(hash);
  return route && { hash, page: subTabPage(route), subTab: route.subTab, ...(anchor ? { anchor } : {}) };
}

const TOPIC = new Map(WEBSITE_LINKS.flatMap((c) => c.shown.flatMap((s) => ("at" in s && !s.quiet ? [[s.at as string, c] as const] : []))));

/** Where the things on one page of Studio's settings are kept: `topics` holds the `group/topic` of every setting on it.
 *  Only when most of them agree, so a page about many things never points at one. */
export function keptIn(topics: readonly (string | undefined)[]): WebsiteConnection | null {
  const counts = new Map<WebsiteConnection, number>();
  for (const at of topics) { const c = at ? TOPIC.get(at) : undefined; if (c) counts.set(c, (counts.get(c) || 0) + 1); }
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best && best[1] * 2 > topics.length ? best[0] : null;
}

/** The same connection while one book's page is shown: it leads to that book, not to the whole list. */
export const forBook = (c: WebsiteConnection | null, bookId?: string): WebsiteConnection | null =>
  c?.one && bookId ? { ...c, ...c.one, place: `catalog/book/${encodeURIComponent(bookId)}` } : c;

/** One line of "On your website": where in Studio it goes. */
export type WebsiteLink = { label: string; to: StudioLocation };

/** Where an admin page shows on the website, in the order of the list. A page split into sub tabs lists what the open one holds. */
export const shownOnWebsite = (page: string, subTab?: string): WebsiteLink[] =>
  WEBSITE_LINKS.filter((c) => { const at = readPlace(c.place); return at?.page === page && (at.subTab || SUB_TABS[page]?.[0][1]) === (subTab || SUB_TABS[page]?.[0][1]); })
    .flatMap((c) => c.shown.map((s) => ({ label: s.label, to: "at" in s ? { setting: s.at } : s.to })));

/** One of the shop's categories, as Studio keeps them. */
type CategoryLike = { name?: string; slug?: string };
type BookLike = { slug?: string; status?: string; variants?: unknown; description?: unknown; isOnSale?: unknown };

/** One book on the website: its page, then only what this book shows there, then the categories it is in. Nothing until it is published. */
export function bookOnWebsite(book: BookLike | null | undefined, categories: CategoryLike[] = [], launching = false): WebsiteLink[] {
  if (!book?.slug || book.status !== "published") return [];
  const page: StudioLocation = { templateId: "productPage", productSlug: book.slug };
  const at = (setting: SettingAddress, label: string): WebsiteLink => ({ label, to: { ...page, setting } });
  return [
    { label: "This book’s page", to: { ...page, leftTab: "sections" } },
    at("productPage/photos", "How its photos show"),
    at("productCard/price", "How its price shows"),
    ...(Array.isArray(book.variants) && book.variants.length > 1 ? [at("productCard/choices", "How its choices show")] : []),
    ...(String(book.description || "").trim() ? [at("productCard/description", "How its description shows")] : []),
    ...(book.isOnSale ? [at("labels/sale", "“Sale” label")] : []),
    ...(launching ? [at("productPage/launches", "Countdown and waiting list")] : []),
    ...categories.filter((c) => c.name && c.slug).slice(0, 2).map((c) => ({ label: `The “${c.name}” page`, to: { templateId: "collectionPage", collectionSlug: c.slug, leftTab: "sections" } as StudioLocation })),
  ];
}

/** What the person who placed an order sees on the website. */
export const ORDER_ON_WEBSITE: WebsiteLink[] = [
  { label: "Thank-you page after paying", to: { templateId: "cartPage", after: "paid", leftTab: "sections" } },
  { label: "Order tracking page", to: { templateId: "trackingPage", leftTab: "sections" } },
];

/** For Find in Studio: what the shop keeps outside it, by the words an owner would use. */
export type OutsideStudio = { place: string; label: string; where: string; words: string };
export const OUTSIDE_STUDIO: OutsideStudio[] = [
  { place: "orders", label: "Orders", where: "Orders", words: "refund return pack ship packing slip cancel order print label" },
  { place: "customers", label: "Customers", where: "Customers", words: "customer list subscribers mailing list export people" },
  { place: "bookshops", label: "Bookshops", where: "Bookshops", words: "trade prices wholesale stockists shops approve" },
  { place: "inventory", label: "Inventory", where: "Inventory", words: "stock count how many left reprint restock quantity" },
  { place: "catalog", label: "Books", where: "Books", words: "change price isbn sku author upload book add a new book book description weight" },
  { place: "launches", label: "Launches", where: "Launches", words: "waiting list release date coming soon pre-order early access" },
  { place: "discounts", label: "Discounts", where: "Discounts", words: "coupon promo code sale voucher offer put on sale black friday percent off" },
  { place: "gift-cards", label: "Gift cards", where: "Gift cards", words: "gift voucher store credit balance" },
  { place: "seo", label: "SEO", where: "SEO", words: "google search results ranking found on google" },
  { place: "link-page", label: "Link page", where: "Link page", words: "link in bio instagram link" },
  { place: "reviews", label: "Reviews", where: "Reviews", words: "approve review reply stars waiting" },
  { place: "messages", label: "Messages", where: "Messages", words: "question from a customer reply inbox contact" },
  { place: "settings/shipping/profiles", label: "Shipping prices", where: "Settings › Shipping", words: "shipping rates postage cost countries free shipping over delivery price zones" },
  { place: "settings/shipping/local", label: "Local pickup and delivery", where: "Settings › Shipping", words: "pickup collect in person local delivery" },
  { place: "settings/payments/methods", label: "Ways to pay", where: "Settings › Payments", words: "stripe paypal e-transfer cash bank card payments get paid currency" },
  { place: "settings/taxes", label: "Taxes", where: "Settings › Taxes", words: "tax sales tax hst gst pst vat rate" },
  { place: "settings/general/details@gs-identity", label: "Shop name and email", where: "Settings › General › Shop info", words: "contact email shop name publisher name description" },
  { place: "settings/general/details@gs-location", label: "Phone number and address", where: "Settings › General › Shop info", words: "telephone phone number street address postal code city location" },
  { place: "settings/general/details@gs-policies", label: "Store policies", where: "Settings › General › Shop info", words: "refund policy privacy policy terms returns shipping policy legal" },
  { place: "settings/general", label: "Open or close your shop", where: "Settings › General › Status", words: "vacation holiday closed pause maintenance under construction away" },
  { place: "settings/general/visitors@gs-analytics", label: "Google Analytics", where: "Settings › General › Visitors", words: "tracking visitors statistics clarity search console" },
  { place: "settings/general/visitors@gs-redirects", label: "Forward old addresses", where: "Settings › General › Visitors", words: "redirect old link moved page url" },
  { place: "settings/general/tools@gs-backups", label: "Backups", where: "Settings › General › Upkeep", words: "backup download export everything restore" },
  { place: "settings/notifications", label: "Emails to customers", where: "Settings › Email sender", words: "order confirmation email shipped email template notification wording of emails" },
];
