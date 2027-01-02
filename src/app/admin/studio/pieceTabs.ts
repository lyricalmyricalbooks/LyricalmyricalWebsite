// The settings behind one piece of the header or the footer (Studio › Header and menu, Studio › Footer): the same Theme settings and Text & labels fields
// as everywhere else, picked here by name so each shows beside the thing it changes. Pure.
import type { PickedField } from "./elementCatalog";
import { COPY_SCHEMA, type CopyField } from "../../features/site/storeCopySchema";
import { STYLE_GROUPS } from "./styleSchema";

/** `first`: shown at the top of the piece. `more`: listed under it by thing. `words`: its Text & labels, from `copy`. */
export type PieceSettings = { first: string[]; more: RegExp; words?: RegExp; copy?: string | string[] };
export const PIECE_SETTINGS: Record<string, PieceSettings> = {
  main: { first: [], more: /^(headerStyle|stickyHeader|headerFloating|transparentHeader|hideHeaderLine|headerLineColor|logoPosition|navAroundLogo|categoryColor\d|phoneCompactHeader|phoneHeaderBagOnly|phoneNameSide|hideAdminLink|showStoreChromeOnUtilityPages|catalogHeader)/ },
  announcement: { first: ["announcementText"], more: /^announcement/, words: /^announce/, copy: "Header" },
  logo: { first: ["logoUrl", "logoHeight"], more: /^(logo(?!Position)|wordmark|catalogMasthead)/ },
  links: { first: [], more: /^(nav(?!ShopLink|LinkTransform|AroundLogo)|headerMenuPanel|showSecondaryNavigation|showMobileNavigation|mobileNavTab|classicPhoneMenu|phoneMenu(?!FullScreen)|showSocialInMobileMenu|catalogNav)/ },
  search: { first: [], more: /^search/, words: /^search(?!Placeholder)/, copy: "Search & filters" },
  bag: { first: ["cartLabel"], more: /^catalogCart/, words: /^ariaCart$/, copy: "Header" },
  button: { first: ["headerButtonLink"], more: /^$/ },
  // The shop page's books (shopPanel.ts, StudioShopPart.tsx).
  shopMain: { first: [], more: /^(catalogGridGap|catalogStateInUrl|soldOutLast)$/ },
  shopTitle: { first: ["catalogHeading", "showCatalogCount", "showCollectionBreadcrumbs"], more: /^catalogHeading./ },
  shopCategories: { first: ["shopFilterBarInStock", "shopFilterBarCounts", "categoryChipShowCounts"], more: /^shopFilterBar(Font|BorderColor|ActiveColor)$/, words: /^(catalogAllCategories|filterInStock)$/, copy: ["Catalog & empty states", "Search & filters"] },
  shopFilter: { first: [], more: /^$/, words: /^(filter(?!BarAria|InStock$)|sort_)/, copy: "Search & filters" },
  shopCards: { first: [], more: /^(productCardStyle|productHoverEffect|photoOutline|imageAspectRatio|showCardHoverPhoto|placeholderImageUrl|catalogImage(Fit|Focal)|catalogTitleTransform|(showCard|card)(?!PriceLayout)|showPriceOnHover|catalogPriceStyle|product(CTA|Price|Title(?!Size))|catalogCardRuleWidth|showQuick|quickView|soldOut(?!Last)|showSoldOut|badge|low(?!StockProduct)|showCollectionMeta|show(Sale|New|Preorder|ComingSoon(?!Signup))|saleBadge|newBadge)/ },
  shopMore: { first: ["catalogPageSize", "catalogAutoLoad"], more: /^$/, words: /^catalog(ShowMore|ShowingCount)/, copy: "Catalog & empty states" },
  // The book page's photos and buying (bookPanel.ts, StudioBookPart.tsx), and the rows under them.
  bookMain: { first: [], more: /^(productAlignment|elementSchemes\.buyCard|pdpCard|pdpRuledRows|pdpShowBack|pdpShowBreadcrumb|pdpMeta|pdpSticky)/, words: /^(pdpCrumb|pdpBreadcrumbAria|backToCatalog|book(Loading|NotFound|Return)$)/, copy: "Product page" },
  bookPhotos: { first: ["productImageAspect", "productImageMaxWidth", "showPhotoLightbox"], more: /^(productImage(?!Layout)|productPhotoOutline|productBorderRadius|pdpThumb|pdpPhoto|pdpShowCaption|showZoom|showPdpMagnifier|pdpMagnifier|showProductVideos|pdpViewer|showAmbientGlow|glowIntensity)/, words: /^(pdpCaption|pdpPhotosAria|ariaGoTo|bookPhotoAlt|bookVideoLabel|aria(Prev|Next|Enlarge|Close)Photo|ariaPhotoViewer|onlyLeft|soldOutLabel)/, copy: "Product page" },
  bookTag: { first: ["pdpTagStyle"], more: /^$/, words: /^categoryFallback$/, copy: "Product page" },
  bookHeading: { first: ["pdpTitleFont", "pdpTitleSize", "pdpTitleCase"], more: /^(pdpTitle|productTitleSize|productSubtitleWeight)/ },
  bookPrice: { first: ["pdpShowStock", "showPdpTaxNote"], more: /^(pdpPrice|pdpStock|lowStockProductThreshold|(showP|p)dp(Sale|Release)Countdown)/, words: /^(pdp(InStock|Backorder|Preorder|Release|ComingSoon|Sale|TaxNote)|saveAmount|saleBadgePercent|priceOnRequest)/, copy: "Product page" },
  bookFormats: { first: ["pdpEditionBoxes", "pdpEditionPicker", "pdpChipShowPrice"], more: /^pdpChip/, words: /^(bookFormatLabel|pdpEdition)/, copy: "Product page" },
  bookBoxSet: { first: [], more: /^$/, words: /^pdpBoxSet/, copy: "Product page" },
  bookAddOns: { first: [], more: /^pdpField/, words: /^pdpAddOn/, copy: "Product page" },
  bookGiftCard: { first: [], more: /^pdpField/, words: /^pdpGift/, copy: "Product page" },
  bookBuy: { first: ["showQtyStepper", "showPdpWishlist", "showSocialShare", "pdpShowBuyNow"], more: /^(productCta|pdpSolidAdd|pdpShip|showPdp(ShipBy|Pickup|InBag|AskQuestion|PaymentIcons|FreeShipping|EarlyAccess)|pdpEarly|showComingSoonSignup)/, words: /^(addToBagWithPrice|preorderButton|comingSoon(Button|Alert)|pdpEarly|pdp(PaymentIcons|InBag|FreeShip|ShipBy|Pickup|Ask|BuyNow)|book(Added|Share|LinkCopied)|addToBagFailed|ariaQty|wishlist)/, copy: "Product page" },
  bookBackInStock: { first: [], more: /^pdpAlert/, words: /^alert/, copy: "Product page" },
  bookDetails: { first: ["productDetailsLayout", "pdpDetailsPlacement", "showPdpArtistBio", "showPdpPolicyTab"], more: /^(productDescriptionStyle|pdpTab|pdpPanel|pdpSpecs|showSpecs|showPdp(EditionDetails|ArtistLinks)|pdpDesc|pdpRuled(Text|EveryLine))/, words: /^(tab[A-Z]|spec[A-Z]|pdpPolicy|pdpDetailsAria|pdpDescription|productDescriptionLabel|noDescription)/, copy: "Product page" },
  bookBundle: { first: ["productBundleLayout"], more: /^$/, words: /^bundle/, copy: "Product page" },
  bookRelated: { first: ["relatedInStock", "relatedShowArtist", "relatedByArtist"], more: /^$/, words: /^related/, copy: "Product page" },
  bookReviews: { first: [], more: /^$/, words: /^reviews/, copy: "Reviews" },
  bookRecent: { first: ["recentlyViewedCount"], more: /^$/, words: /^recentlyViewed/, copy: "Collection & wishlist pages" },
  // The footer's pieces (footerPanel.ts, StudioFooterPart.tsx).
  ftrMain: { first: [], more: /^(footer(Bg|Columns|Layout|NavigationLayout|PaddingY|LinksSpace|TextSize|TextColor|HeadingColor|LinkHoverColor|DividerColor|Halftone.|Accent|GiantSize|Name(Fit|Last)|BigName|CardRadius|Photo)|showFooter(Dividers|AccentLine)|hideRecentlyViewed)/ },
  ftrBrand: { first: ["footerLogo"], more: /^(footer(Logo|Brand|Name(Size|Color))|showFooterBrandDivider)/ },
  ftrSignup: { first: [], more: /^footerSignup./, words: /^newsletter(Loading|Success|Error)$/, copy: "Newsletter" },
  ftrLinks: { first: [], more: /^footer(LinksAlign|ColumnGap|LinkGap|GroupHeadingsAccent)$/ },
  ftrContact: { first: [], more: /^$/, words: /^footer(LocationHeading|LinkContact|EmailAria)$/, copy: "Footer" },
  ftrSmall: { first: [], more: /^(showFooterAdminLink|showPoweredBy|footerBarPaddingY)$/, words: /^footerAdmin$/, copy: "Footer" },
  ftrSocial: { first: ["social.instagram", "social.twitter", "social.facebook", "social.tiktok"], more: /^footerSocial/, words: /^footer(Instagram|Facebook|Twitter|Tiktok)Aria$/, copy: "Footer" },
  ftrPayment: { first: [], more: /^footerPaymentIcon/ },
  ftrPolicies: { first: ["showFooterLegalHeading"], more: /^$/, words: /^(footerLegalHeading|policyTitle)/, copy: "Footer" },
  ftrCurrency: { first: [], more: /^$/, words: /^footerCurrency/, copy: "Footer" },
  ftrTop: { first: ["backToTopPosition"], more: /^$/ },
};
/** The same for the footer: its layout, what each layout asks under its picture, the pieces' eyes and the link groups. */
export const FOOTER_BUTTONS = /^(footer(Design|PictureSide|PaperColor|MovingSpeed|Halftone|Signup|ShowEmail)|hideNewsletter|hideFooter(Brand|Links|Policies)|showFooter(Hours|Location|Currency|Collections|Artists|Bookshops|Explore|Connect)|showSocialInFooter|showPaymentBadges|showBackToTop)$/;
/** Settings the panel's own pictures and buttons write, so they are not listed a second time. */
export const HEADER_BUTTONS = /^(headerLayout|headerName|headerCategoryColours|headerBarLook|showHeaderHours|headerOnPhoto|showAnnouncement|navShopLink|navLinkTransform|mobileNavStyle|phoneMenuFullScreen|headerActionsAsWords|headerSearch|showHeaderButton|showSocialInHeader|headerBg$|headerColor$|hide(MenuLinks|HeaderSearch|HeaderWishlist|HeaderAccount|CurrencySelector|ThemeToggle|CartButton))/;

export const BOOK_BUTTONS = /^(addToBagLabel|product(ImageLayout|ContentPosition)|pdpShowTag|showBackInStock|showBundleWidget|showRelatedProducts)$/;

/** Said short where the piece's own panel already says what it is about; Theme settings keeps the full names. */
const SHORT: Record<string, string> = {
  announcementText: "Words", logoUrl: "Picture", logoHeight: "Picture height", cartLabel: "Word", headerButtonLink: "Where it goes",
  catalogHeading: "Title", showCatalogCount: "Say how many books there are", showCollectionBreadcrumbs: "Path above a category’s name", shopFilterBarInStock: "In stock button", shopFilterBarCounts: "How many books each one finds", categoryChipShowCounts: "How many books each one finds",
  catalogPageSize: "Books before the button", catalogAutoLoad: "Load the next ones by themselves",
  productImageAspect: "Photo shape", productImageMaxWidth: "Photo size", showPhotoLightbox: "Click a photo to enlarge it", pdpTagStyle: "Style", pdpTitleFont: "Font", pdpTitleSize: "Size (0 fits it by itself)", pdpTitleCase: "Capitals",
  pdpShowStock: "Say if it is in stock", showPdpTaxNote: "Tax and shipping line", pdpEditionPicker: "How shoppers pick one", pdpChipShowPrice: "The price on each",
  showQtyStepper: "Quantity buttons", showPdpWishlist: "Heart to save it", showSocialShare: "Share button", pdpShowBuyNow: "“Buy it now” button",
  productDetailsLayout: "Shown as", pdpDetailsPlacement: "Where they sit", showPdpArtistBio: "About the artist", showPdpPolicyTab: "Shipping and returns",
  productBundleLayout: "Style", relatedByArtist: "Books by the same artist first", recentlyViewedCount: "How many books",
  footerLogo: "Logo or name", showFooterLegalHeading: "Heading before them", backToTopPosition: "Corner",
};
const FIELDS: PickedField[] = STYLE_GROUPS.flatMap(group => group.fields.filter(f => !f.key.startsWith("regions.")).map(field => ({ group, field })));

export const pieceField = (key: string): PickedField | undefined => FIELDS.find(x => x.field.key === key);

/** With the design, only the settings that do something in it: one for another layout would open an empty page. */
export function pieceFields(id: string, look?: any): { first: PickedField[]; more: PickedField[] } {
  const spec = PIECE_SETTINGS[id];
  if (!spec) return { first: [], more: [] };
  const seen = new Set<string>();
  const take = (x: PickedField) => !seen.has(x.field.key) && !!seen.add(x.field.key);
  const first = spec.first.flatMap(key => FIELDS.filter(x => x.field.key === key).slice(0, 1)).filter(take)
    .map(x => (SHORT[x.field.key] ? { ...x, field: { ...x.field, label: SHORT[x.field.key], short: undefined, nested: undefined } } : x));
  return { first, more: FIELDS.filter(x => spec.more.test(x.field.key) && (!look || !x.field.visibleWhen || x.field.visibleWhen(look)) && take(x)) };
}

/** The piece's words, by name: a piece is often not on the page being previewed. */
export function pieceCopy(id: string): CopyField[] {
  const spec = PIECE_SETTINGS[id];
  return spec?.words ? COPY_SCHEMA.filter(g => [spec.copy].flat().includes(g.group)).flatMap(g => g.fields).filter(f => spec.words!.test(f.key)) : [];
}
