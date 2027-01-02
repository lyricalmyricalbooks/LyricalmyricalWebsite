// Text & labels, sorted by the thing the words belong to (31 December 2026, after "settings by thing"). Every group of words
// is a short list of things on the page (Stock line, Gift cards, Thank-you page); a thing opens on its own page. Inside it,
// words that share a part ("Early access · heading") sit under that part's name with the short rest as their own name, and
// words only screen readers say wait at the bottom. A word nothing matches lands in "More words", so none can disappear.
import type { TopicIcon } from "./topicSpec";

/** `first`: tried before the others (a "couldn't load" message beside words that share its start). */
export type WordTopic = { title: string; icon: TopicIcon; match: RegExp; first?: boolean; /** Heading over a run of topics, for groups with many. */ band?: string };

type Line = [title: string, icon: TopicIcon, match: RegExp, first?: "first"];
const all = (...lines: Line[]): WordTopic[] => lines.map(([title, icon, match, first]) => ({ title, icon, match, first: Boolean(first) }));
const banded = (bands: Record<string, Line[]>): WordTopic[] => Object.entries(bands).flatMap(([band, lines]) => all(...lines).map(t => ({ ...t, band })));

export const TEXT_SUBSECTIONS: Record<string, WordTopic[]> = {
  "Site & sharing": all(
    ["Shop name", "logo", /^site(Name|Lang)/],
    ["Your shop on Google", "search", /^(siteDefault|seoTopics|seoProfiles)/],
    ["Products on Google", "tag", /^seo(Return|Shipping|Handling|Book)/],
    ["Other pages on Google", "list", /^(siteTitleFormat|seo)/],
    ["Preview links", "link", /^themePreview/],
    ["Draft preview banner", "eye", /^draftPreview/],
    ["Security & site checks", "code", /^(appVerification|googleSiteVerification|bingSiteVerification)/],
  ),
  Header: all(
    ["Menu links", "menu", /^(navShopLabel|navSearch|navAdmin|\w+NavLink)$/],
    ["Phone menu", "phone", /^(navMenu|phoneMenu)/],
    ["Drop-down menus", "list", /^navDropdown/],
    ["Announcement bar", "tag", /^announce/],
    ["Button, bag & currency", "button", /^(headerButtonLabel|headerLine|headerMoreHeading|cartLabel|currencyLabel|poweredBy)$/],
    ["Icons, read aloud", "eye", /^(aria\w+|logoAlt|secondaryNavigationAria)$/],
    ["When the shop can’t load", "clock", /^catalog/],
  ),
  Footer: all(
    ["About & headings", "lines", /^footer(About|ExploreHeading|ConnectHeading|CollectionsHeading|NavHeading|Wordmark|LegalHeading)$/],
    ["Address & opening hours", "clock", /^footer(Location|Hours)/],
    ["Picture beside and Moving line", "lines", /^footer(Invite|Moving)/],
    ["Links", "link", /^(footer(Link|\w+Aria|Admin)|\w+FooterLink$)/],
    ["Policy links", "list", /^policyTitle/],
    ["Prices drop-down", "price", /^footerCurrency/],
    ["Bottom row", "layout", /^(footer(SoldBy|Copyright|CookieSettings)|backToTop)/],
  ),
  "Catalog & empty states": all(
    ["Shop page", "layout", /^(catalog|homeShopAll)/],
    ["Product cards", "card", /^card/],
    ["Quick view", "eye", /^quickView/],
  ),
  "Collection & wishlist pages": all(
    ["Category pages", "layout", /^collection/],
    ["Breadcrumbs", "link", /^breadcrumb/],
    ["Shared wishlist", "inside", /^wishlist(Shared|SaveShared|AddAll)/, "first"],
    ["Wishlist", "star", /^wishlist/],
    ["Recently viewed", "clock", /^recentlyViewed/],
  ),
  "Search & filters": banded({
    "Search": [
      ["Search window", "search", /^(filterSearch|search(Dialog|Placeholder|Close|Prompt|SeeAll))/],
      ["Before typing", "clock", /^search(NewIn|Browse|Recent|Suggestions)/],
      ["What it finds", "list", /^search(Books|Artists|Categories|Artist|Stock)/],
      ["Nothing found", "soldOut", /^search(No|Try)/],
      ["Keyboard hints", "code", /^searchKey/],
    ],
    "Filters & sorting": [
      ["Sorting", "order", /^(sort_|filterSortAria)/],
      ["Filters button & panel", "button", /^filter(Clear|Toggle|Hide|Drawer|Active|BarAria|Results|ShowAll)/],
      ["Stock, sale, author & brand", "tag", /^filter(InStock|OnSale|Author|Brand)/],
      ["Price filter", "price", /^filterPrice/],
      ["Format filter", "list", /^filterFormat/],
    ],
  }),
  "Product page": banded({
    "Buying": [
      ["Add to bag & Buy it now", "button", /^(addToBag|pdpBuyNow|bookAdded|quickAdd|ariaQty|pdpInBag|pdpOrderLimit|pdpPaymentIcons)/],
      ["Price & sale", "price", /^(pdpSale|pdpTaxNote|saveAmount|saleBadge|priceOnRequest)/],
      ["Sizes, formats & options", "list", /^(bookFormat|pdpEdition|pdpOption)/],
      ["Stock line", "soldOut", /^(pdp(InStock|Backorder|MadeToOrder|Preorder|ComingSoon)|onlyLeft)/],
      ["Shipping & pickup lines", "clock", /^(pdp(FreeShip|ShipBy|Pickup)|specDelivery)/],
      ["Extras", "inside", /^pdpAddOn/],
      ["Gift cards", "card", /^pdpGift/],
      ["Box sets", "box", /^pdpBoxSet/],
    ],
    "Before & after it’s on sale": [
      ["Pre-orders", "clock", /^(preorder|pdpRelease)/],
      ["Coming soon", "clock", /^(comingSoon|pdpLaunch)/],
      ["Early access", "star", /^pdp(Early|Wait)/],
      ["Back in stock", "mail", /^alert/],
    ],
    "The rest of the page": [
      ["Photos & breadcrumb", "photo", /^(pdpCrumb|pdpBreadcrumb|pdpCaption|pdpPhotos|aria\w*(Photo|Video)|bookPhotoAlt|bookVideoLabel|backToCatalog|categoryFallback)/],
      ["Description & tabs", "lines", /^(tab|productDescriptionLabel|pdpDescription|noDescription|pdpDetailsAria|pdpPolicy)/],
      ["Details list", "list", /^(spec|field(Yes|No|OpenFile)$)/],
      ["Ask a question", "words", /^pdpAsk/],
      ["Heart & sharing", "link", /^(wishlist|bookShare|bookLinkCopied)/],
      ["Related & bundles", "card", /^(related|bundle)/],
      ["Loading & not found", "search", /^(book(Loading|NotFound|Return)|exampleNotForSale)/],
    ],
  }),
  Reviews: banded({
    "Reading reviews": [
      ["Heading & stars", "star", /^reviews(Heading|None|Count|Verified|Featured|Helpful|Author|Reply|Star)/],
      ["Loading & empty", "clock", /^reviews(Loading|Empty|LoadError|Retry|More)/],
    ],
    "Writing one": [
      ["Write a review", "words", /^reviews/],
    ],
  }),
  Cart: banded({
    "The bag": [
      ["Heading", "lines", /^cart(Title|Count|Close|PagePicksHeading)/],
      ["Empty bag", "soldOut", /^cart(Empty|Continue)/],
      ["Products in the bag", "list", /^cart(Each|Remove|OnlyAvailable|Qty|Decrease|Increase|Preorder|AddOn|GiftCard|BoxSet|ShipBy)/],
      ["Total & Checkout button", "button", /^(cart(Subtotal|Shipping|Total|Checkout|Delivery)|expressCheckout)/],
    ],
    "Extras in the bag": [
      ["Free-shipping bar", "tag", /^cartFreeShip/],
      ["Suggestion", "card", /^cartUpsell/],
      ["Shipping cost", "price", /^cartEstimate/],
      ["Discount code", "price", /^cartCode/],
      ["Order note", "words", /^cartNote/],
      ["Terms tick box", "list", /^cartTerms/],
      ["Save for later", "star", /^cartSave/],
      ["Sale savings", "price", /^cartYouSave/],
      ["Trust badges", "tag", /^trust/],
    ],
    "Messages": [
      ["“Added to your bag”", "button", /^cartAdded/],
      ["Browser tab reminder", "layout", /^cartTabReminder/],
    ],
  }),
  Checkout: banded({
    "The page": [
      ["Top of the page", "layout", /^co(Brand|Return|Secure|Progress|Step|PageTitle)/],
      ["Section headings", "letters", /^co(Contact$|YourLocation|Delivery$|DeliveryTag|DeliveryReviewEstimate|Payment$|ShipTo$|ShipMethod)/],
      ["Order summary", "list", /^co(YourOrder$|Books$|Summary|ShowSummary|HideSummary|ItemCount|LineQty|Slip|OnlyLeft|LineIncludes|LineGiftCard|PreorderNotice|MemberPrice|FreeGift)/],
      ["Empty bag", "soldOut", /^coEmpty/],
    ],
    "Who & where": [
      ["Contact & sign in", "mail", /^co(SignIn$|SignedIn|Google|Or$|Email|Name$|Phone)/],
      ["Address boxes", "words", /^co(SavedAddress|Address$|AddressUnit|Country|City|State|Province|Zip|Postal)/],
      ["Address finder", "search", /^co(Address|EnterAddress)/],
      ["Billing address for pickup", "words", /^coBill/],
    ],
    "Shipping & pickup": [
      ["Shipping prices & dates", "price", /^co(Rates|ArrivesBy|FreeShip|TaxLater|Carrier|Estimated|DaysRange|Free$|ShipChoose|NoShipping|Duties|Packed)/],
      ["Pickup or delivery choice", "layout", /^co(Fulfillment|Pickup$|Perishable)/],
    ],
    "Paying": [
      ["Pay button", "button", /^co(Pay$|PayWithTotal|PayBarLabel|PayPal$|PlaceOrder|PayInvoice|Processing|PayWait|NothingToPay|Guarantee|Trust|SoldBy|PaymentTotalPending)/],
      ["Ways to pay", "card", /^co(Express|PaymentNote|Card$|Cards|CardBrands|PaypalOption|NoPayment|SquareNote|PrivacyNote|Stripe(Retry|Note|Loading))/],
      ["Tick boxes & policy lines", "list", /^co(PayTerms|PaySee|Pay\w+Link$|Policy|TermsAgree|DigitalConsent|NewsletterTick)/],
      ["Order note", "words", /^coOrderNote/],
      ["Discount codes", "price", /^co(HaveCode|Discount|Apply)/],
      ["Automatic offers", "tag", /^coAuto/],
      ["Gift cards", "card", /^coGiftCard/],
      ["Practice & test notices", "eye", /^co(TestMode|PracticeMode|PreviewNoPay)/],
    ],
    "After the order": [
      ["Thank-you page", "star", /^co(Thanks|Continue|OrderNumber|Success|TrackOrder|OrderConfirmed|ConfirmationSent|PreviousPaid|PaidTotal|BackToShop)/],
      ["What happens next", "order", /^co(Receipt|Pack(Title|Text)|Arrive(Title|Days|At$))/, "first"],
      ["Payment still processing", "clock", /^co(Finalizing|PaymentProcessing|Confirming)/],
      ["Paying later", "mail", /^co(OrderPlaced|PaymentInstructions|CheckEmail|Pending)/],
      ["Make an account", "mail", /^coAccount/],
    ],
    "When something goes wrong": [
      ["A box left empty", "words", /^coErr(Field|Shipping|Terms|DigitalConsent|EmailFormat|PickupBilling)/, "first"],
      ["Discount code refused", "price", /^co(Err(Min|Need|Vip|EmailDomains|Categories|Products|Bogo|Tiered)|Discount(Invalid|Expired|Unavailable|Rejected))/, "first"],
      ["Payment didn’t work", "card", /^co(Err(Paypal|NoCheckout)|(Stripe|Paypal|Card|FreeOrder|ManualOrder)\w*Error$|PaymentCanceled|PaymentNotFinished|CheckoutFailed|BelowMinimum)/, "first"],
      ["The order can’t go through", "soldOut", /^co(ServerRefused|TotalChanged|BagUpdated|Catalog|DigitalCountry|Early|HoldLimit|HoldWarning|StoreClosed|ErrAddressService|ErrOrderSave)/, "first"],
    ],
  }),
  "Order tracking": banded({
    "Finding an order": [
      ["Find your order", "search", /^track(Eyebrow|Title|Subtitle|OrderLabel|OrderPlaceholder|EmailLabel|EmailPlaceholder|Submit|Loading|Found|Back|Another|Created|Help)/],
      ["Private tracking link", "mail", /^trackLink/],
      ["Order not found", "soldOut", /^track(Err|Error$)/],
    ],
    "The order": [
      ["Top of the order", "letters", /^track(Head|Lead)/],
      ["Order progress", "order", /^track(Timeline|Step|InTransit|Shipment|Preorder)/],
      ["Payment status", "price", /^track(Recheck|AwaitingWebhook|StillUnpaid|AwaitingPayment|CancelledBanner|RefundedBanner|Paid|Unpaid|OnInvoice)/],
      ["Shipping", "clock", /^track(Logistics|Carrier|Shipping|ShipTo|Expected|Number|Cop(y|ied)$)/],
      ["Pickup & local delivery", "layout", /^track(Fulfillment|Pickup|LocalDelivery|Collected|ReadyFor|OutFor|Where|OpenMap)/],
      ["Items", "list", /^(track(Items|OneCopy|Copies|Books|AddOn|GiftCard|FreeGift|BoxSet|TotalPayable)|qtyLine|summary)/],
      ["Downloads & licence codes", "box", /^track(Digital|Download|Keys)/],
    ],
    "Cancel, return & privacy": [
      ["Ask to cancel or return", "button", /^trackReq(Heading|Cancel$|Return$|MessageLabel|SendCancel|CancelNote|Back|Receipt|Label|PaperError)/],
      ["What happened to a request", "clock", /^trackReq/],
      ["Return progress", "order", /^trackReturn/],
      ["Privacy requests", "eye", /^trackPrivacy/],
    ],
    "Pages opened from an email": [
      ["Newsletter confirmation", "mail", /^trackNews/],
      ["Unsubscribe", "mail", /^trackUnsub/],
      ["Leaving a book’s list", "mail", /^trackLeave/],
    ],
  }),
  "Customer account": banded({
    "Signing in": [
      ["Sign in", "mail", /^account(Title|SignIn|Subtitle|Email(Hint|Placeholder)|MagicLink|Or$|Google$|SignedIn)/],
      ["The link by email", "mail", /^account(CheckInbox|ResendLink|LinkSent|UseDifferent)/],
      ["Confirm your email", "mail", /^accountConfirmEmail/],
      ["Accounts turned off", "soldOut", /^accountOff/],
      ["Sign-in problems", "clock", /^account(SignIn|Google|Code\w*)Error$/, "first"],
    ],
    "The account": [
      ["Menu & first page", "menu", /^account(Storefront|Portal|SignOut|Wishlist|Saved|Orders$|Transacted|Shipping$|Greeting|OrdersMenu|BookingsMenu|Details|SeeAll|BackToStore|Part(Loading|Error)|Waiting|Suggest)/],
      ["Name & phone", "words", /^account(Name|FieldName|FieldPhone|Phone)/],
      ["Addresses", "words", /^account(Address|Abort|Cancel$|Unconfigured|Manage|Close|Field|Street|SaveAddress)/],
    ],
    "Orders": [
      ["Order list", "list", /^account(Earlier|History|BookCount)/],
      ["One order", "layout", /^account(Ordered|DeliveredOn|CollectedOn|Expected|Order(Number|More|Missing|Page)|SeeOrder|Dispatch|ShipTo|Logistics|Track)|^(carrier|trackingCode)Label$/],
      ["Items in an order", "list", /^account(Quantity|Items|AddOn|GiftCard|FreeGift|BoxSet)/],
      ["Order status", "order", /^account(Step|Delivered$|Cancelled$|Awaiting|Unfulfilled|Shipped|Processing|Refunded|PartiallyRefunded|Paid|Unpaid|OnInvoice)/],
      ["Buy again", "reuse", /^accountBuyAgain/],
      ["Downloads & library", "box", /^account(Digital|Ebook|Download|Library)/],
    ],
  }),
  "Custom pages & 404": all(
    ["Missing page (404)", "search", /^(notFound|rescue)/],
    ["Loading & errors", "clock", /^(error|page(Loading|Eyebrow|HomeLink))/],
    ["About the press", "lines", /^history/],
  ),
  "Artist pages": all(
    ["An artist’s page", "layout", /^artistPage/],
    ["All artists page", "list", /^artistsDirectory/],
    ["Artists on Google", "search", /^seoArtist/],
  ),
  "Link page": all(
    ["Page & cards", "card", /^linkPage(Description|Open|Books|Shop)$/],
    ["Email sign-up", "mail", /^linkPageSignup/],
  ),
  Sections: all(
    ["Books in a section", "card", /^section(ViewBook|QuickAdd|SoldOut|GoToCover)/],
    ["Photos & videos", "photo", /^section(NoImage|NoVideo|Gallery)/],
    ["Pop-up", "box", /^popup/],
  ),
  "Bookshops page": banded({
    "Getting in": [
      ["Signing in", "mail", /^trade(Title|SeoDescription|Intro|Google|Or$|Email|NoPassword|Inbox|SignOut)/],
      ["Confirming an email", "mail", /^tradeConfirm/],
      ["Asking for access", "words", /^trade(Ask|SignedIn|ShopName|Contact|Country|Street|Unit|City|State|Zip|Website|Tax$|TaxHint|Send)/],
      ["Waiting for a yes, or closed", "clock", /^trade(Wait|Closed)/],
    ],
    "Ordering": [
      ["Order list", "list", /^trade(List|Past|Col|Isbn|NoIsbn|InStock|Phone|Fewer|More$|CopiesOf)/],
      ["Finding a book", "search", /^trade(NoBooks|Search|NoMatch)/],
      ["Totals", "price", /^trade(YourOrder|EmptyOrder|Count|ShippingTo|Sum|Free|TaxLine|Total|Working|Continue)/],
      ["Check your order", "eye", /^trade(Check|Change)/],
      ["Shipping, pickup or drop-off", "layout", /^trade(Get|DropTo|ShipTo|UseAddress)/],
      ["Paying", "card", /^trade(Pay|Po$|Plac)/],
    ],
    "Afterwards": [
      ["Order placed", "star", /^trade(Done|Next)/],
      ["Past orders", "reuse", /^trade(Orders|Again|InvoiceDue|InvoiceLate|Paid$)/],
      ["Asking for more", "words", /^tradeMore[A-Z]/],
    ],
    "When something goes wrong": [
      ["Loading & trying again", "clock", /^trade(Loading|Retry|Error_(default|slow_down|test_mode))/, "first"],
      ["A box left empty", "words", /^tradeError_(sign_in|shop|contact|address|street|city|state|zip|country)/],
      ["The order can’t go through", "soldOut", /^tradeError_/],
    ],
  }),
  "Under construction": all(
    ["Message", "lines", /^uc(Tag|Heading|Body|Soon|Footnote|Opens|Aria)/],
    ["Buttons & email", "button", /^uc(Email|Button|Admin)/],
  ),
  "Cookie banner": all(
    ["Message", "lines", /^cookie(Aria|Tag|Heading|Body|BarText)/],
    ["Kinds of cookies", "list", /^cookie(Necessary|Analytics|Marketing)/],
    ["Buttons", "button", /^cookie(Accept|Reject|Save|Customize)/],
  ),
};

export const MORE_WORDS = "More words";
/** The most words one topic may hold; `wordTopics.test.ts` fails on a longer one, so a list never grows into a wall again. */
export const MOST_WORDS = 20;

export type WordList<T> = { title: string; icon: TopicIcon; band?: string; fields: T[] };

/** A text group's fields split into its topics (unmatched → "More words"); one untitled list when it has none. */
export function textSubsectionsFor<T extends { key: string }>(group: { group: string; fields: T[] }): WordList<T>[] {
  const topics = TEXT_SUBSECTIONS[group.group];
  if (!topics) return [{ title: "", icon: "words", fields: group.fields }];
  const tried = [...topics.filter(t => t.first), ...topics.filter(t => !t.first)];
  const home = new Map(group.fields.map(f => [f.key, tried.find(t => t.match.test(f.key))]));
  const out: WordList<T>[] = topics.map(t => ({ title: t.title, icon: t.icon, band: t.band, fields: group.fields.filter(f => home.get(f.key) === t) })).filter(t => t.fields.length);
  const rest = group.fields.filter(f => !home.get(f.key));
  if (rest.length) out.push({ title: MORE_WORDS, icon: "words", band: topics[0].band && "Other", fields: rest });
  return out;
}

/** The topic a word is in (null when its group has no topics). */
export const topicOfWord = (group: { group: string; fields: { key: string }[] }, key: string): string | null =>
  textSubsectionsFor(group).find(t => t.fields.some(f => f.key === key))?.title || null;

// ── Names inside a topic ──────────────────────────────────────────────────────────────────────

const ALOUD = /read aloud|screen[- ]readers?|\balt text\b|accessible (name|label)/i;
/** Said by screen readers and never drawn on the page. */
export const isReadAloud = (label: string) => ALOUD.test(label);

const upperFirst = (s: string) => s.replace(/^[“"]?./, c => c.toUpperCase());
/** "Early access · heading", "Extras: total", "Field error — city empty" and "Stock line (few left)" all say: part, then its word. */
function cut(label: string): { part: string; rest: string; note?: string } | null {
  const plain = label.replace(/\s*\(([^()]*)\)/g, (all, inside) => ALOUD.test(inside) ? "" : all).replace(/,\s*read aloud$/i, "").trim();
  const mark = plain.match(/^(.+?)(?: · | — |: )(.+)$/);
  if (mark) return { part: mark[1], rest: mark[2] };
  const note = plain.match(/^(.+?)\s*\(([^()]+)\)$/);
  return note ? { part: note[1], rest: note[2], note: note[2] } : { part: plain, rest: "" };
}
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type NamedWord<T> = { field: T; /** Its short name in this set (none = the label's own short name does). */ name?: string };
export type WordSet<T> = { title?: string; aloud?: boolean; words: NamedWord<T>[] };

/**
 * A topic's words as they are drawn: the ones on their own first, then each part with two words or more under its name, then
 * what is only read aloud. A part named like the topic needs no second heading.
 */
export function wordSets<T extends { label: string }>(fields: T[], title: string): WordSet<T>[] {
  const quiet = fields.filter(f => isReadAloud(f.label)), shown = fields.filter(f => !quiet.includes(f));
  const cuts = new Map(fields.map(f => [f, cut(f.label)!]));
  const sets = (list: T[], aloud: boolean): WordSet<T>[] => {
    const count = (part: string) => list.filter(f => same(cuts.get(f)!.part, part)).length;
    const loose: WordSet<T> = { words: [], ...(aloud ? { aloud } : {}) }, parts = new Map<string, WordSet<T>>();
    for (const f of list) {
      const { part, rest, note } = cuts.get(f)!;
      if (aloud || count(part) < 2) { loose.words.push({ field: f, name: !rest ? upperFirst(part) : note && !aloud ? undefined : same(part, title) ? upperFirst(rest) : `${upperFirst(part)}: ${rest}` }); continue; }
      const own = { field: f, name: upperFirst(rest || part) };
      if (same(part, title)) { loose.words.push(own); continue; }
      const id = part.toLowerCase();
      if (!parts.has(id)) parts.set(id, { title: upperFirst(part), words: [] });
      parts.get(id)!.words.push(own);
    }
    return [loose, ...parts.values()].filter(s => s.words.length);
  };
  const drawn = sets(shown, false);
  // One heading over everything only repeats the page's own title.
  if (drawn.length === 1) delete drawn[0].title;
  return [...drawn, ...sets(quiet, true)];
}

/** What a topic says, in the shop's own words, so it is found by what is on the page: “Add to bag”, “Buy it now”. */
export function wordsHint(said: string[]): string {
  const good = [...new Set(said.map(s => s.trim()))].filter(s => /\p{L}/u.test(s) && s.length <= 24 && !/[{}]/.test(s));
  let out = "";
  for (const s of good) { const next = out ? `${out}, “${s}”` : `“${s}”`; if (next.length > 40) break; out = next; }
  return out;
}
