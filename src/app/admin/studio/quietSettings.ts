// Settings another choice has taken over (31 December 2026; the idea comes from the Colophon designer). A layout can decide
// something itself: with the rising dots on, one ink colours the whole footer. The setting then changed nothing and looked
// broken. The designer says in one line what decides it, and offers the way back where there is one. Found by trying every
// setting under each layout (`AUDIT_WITH` in scripts/studio-control-audit.mjs). A setting that only makes sense with another
// one is hidden instead (styleSchema.ts › visibleWhen). Pure.
import { elementScheme, type ElementSchemeTarget } from "../../features/site/colorSchemes";
import { FOOTER_SHAPES } from "../../features/site/footerShapes";
import { footerHalftoneOn } from "../../features/site/footerStyle";
import { chosenHeaderLayout, headerLayout, HEADER_SHAPES } from "../../features/site/headerLayout";
import { shopPageLayout } from "../../features/site/shopPage";

type Way = { key: string; value: any; label: string };
export type Quiet = { id: string; say: string; way?: Way };
/** `look` is the design as the shop pages draw it: a value kept on the shop page wins over the one for every page. */
type Rule = { id: string; match: RegExp; when: (look: any) => boolean; say: string; way?: Way };

const has = (list: readonly string[], value: string) => list.includes(value);
const header = (...layouts: string[]) => (d: any) => has(layouts, headerLayout(d));
const footer = (...designs: string[]) => (d: any) => has(designs, d.footerDesign || "");
const shop = (...layouts: string[]) => (d: any) => has(layouts, shopPageLayout(d));
const follows = (part: ElementSchemeTarget) => (d: any) => Boolean(elementScheme(d, part));
const ownColours = (part: ElementSchemeTarget): Way => ({ key: `elementSchemes.${part}`, value: undefined, label: "Use these colours instead" });
const shapedHeader = header(...HEADER_SHAPES), shapedFooter = footer(...FOOTER_SHAPES);
const PLAIN_FOOTER: Way = { key: "footerDesign", value: "", label: "Use your usual footer" };
const PLAIN_GRID: Way = { key: "shopPageLayout", value: "", label: "Show a plain grid" };
const FOOTER_COLOURS = /^(footer(Bg|TextColor|HeadingColor|LinkHoverColor|DividerColor|NameColor|SocialHoverColor|PaymentIconColor)|regions\.footer(Panel(Tablet|Mobile)?Background|(Brand|Links|Legal|Bottom|Admin)(Tablet|Mobile)?Color))$/;

const RULES: Rule[] = [
  // The footer's colours.
  { id: "footer-dots", match: FOOTER_COLOURS, when: d => footerHalftoneOn(d) && !elementScheme(d, "footer"),
    say: "The rising dots print your whole footer in one ink, so this colour isn't used.", way: { key: "footerHalftone", value: "off", label: "Turn the dots off" } },
  { id: "footer-set", match: /^footer(Bg|TextColor|HeadingColor|LinkHoverColor|DividerColor|AccentColor|NameColor|SocialHoverColor|PaymentIconColor)$/, when: follows("footer"), say: "Your footer follows a colour set you picked for it.", way: ownColours("footer") },
  // The header's.
  { id: "header-set", match: /^(headerBg|headerColor|logoColor)$/, when: follows("header"), say: "Your header follows a colour set you picked for it.", way: ownColours("header") },
  // The other parts that can follow a set.
  { id: "cards-set", match: /^(productTitleColor|productPriceColor)$/, when: follows("cards"), say: "Your book cards follow a colour set you picked for them.", way: ownColours("cards") },
  { id: "buy-set", match: /^pdp(Card(Bg|BorderColor|ShadowColor)|Chip(TextColor|BorderColor|ActiveBg|ActiveText)|TitleColor|PriceColor)$/, when: follows("buyCard"), say: "This card follows a colour set you picked for it.", way: ownColours("buyCard") },
  { id: "bag-set", match: /^cartDrawer(Bg|Text|Muted|Surface|Border|EdgeColor|ShadowColor)$/, when: follows("cartDrawer"), say: "Your bag follows a colour set you picked for it.", way: ownColours("cartDrawer") },
  { id: "checkout-solid", match: /^cartDrawer(CheckoutShadow|ShowCheckoutArrow)$/, when: d => d.cartDrawerLoudCheckout === true,
    say: "The solid Checkout button shows the total, with no shadow or arrow.", way: { key: "cartDrawerLoudCheckout", value: false, label: "Use the plain button instead" } },

  // Where the header's layout puts the logo and the links.
  { id: "logo-placed", match: /^logoPosition$/, when: header("split", "rail", "centered", "market", "own", ...HEADER_SHAPES), say: "Your header's layout decides where the logo goes. Pick another layout to move it." },
  { id: "links-hidden", match: /^(navLink(Color|Size|Weight|Spacing|ActiveColor|Opacity|Transform)|navCentred|navPlacement|navLineMode|navFlatSubcategories)$/, when: header("minimal"),
    say: "Your links are behind the Menu button. This is for links in a row, so pick another layout to use it." },
  { id: "links-placed", match: /^navPlacement$/, when: header("classic", "centered", "market", ...HEADER_SHAPES), say: "Your header's layout decides where the links go. Pick another layout to move them." },
  { id: "links-placed", match: /^navCentred$/, when: header("classic", "split", "centered", ...HEADER_SHAPES), say: "Your header's layout decides where the links go. Pick another layout to move them." },
  { id: "links-fit", match: /^navLineMode$/, when: header("classic", "rail", ...HEADER_SHAPES), say: "Your header's layout makes room for the links itself." },
  { id: "links-shape", match: /^(navGap|navLink(ActiveColor|Opacity))$/, when: shapedHeader, say: "Your header's layout draws the links its own way. Pick another layout to use this." },
  { id: "links-shape", match: /^navGap$/, when: header("classic"), say: "Your header's layout draws the links its own way. Pick another layout to use this." },
  { id: "links-shape", match: /^navLinkColor$/, when: header("dock"), say: "Your header's layout draws the links its own way. Pick another layout to use this." },
  { id: "name-shape", match: /^wordmarkSize$/, when: header("classic", ...HEADER_SHAPES), say: "Your header's layout sets how large your name is. Pick another layout to use this size." },
  { id: "phone-shape", match: /^(showMobileNavigation|mobileNavStyle|mobileNavTabSize)$/, when: header("minimal", ...HEADER_SHAPES), say: "Your header's layout has its own menu on phones. Pick another layout to use this." },
  { id: "photo-shape", match: /^transparentHeader$/, when: header("rail", ...HEADER_SHAPES), say: "Your header's layout doesn't lie over the photo. Pick another layout to use this." },
  { id: "stays-shape", match: /^stickyHeader$/, when: header("dock", "notice"), say: "Your header's layout decides whether it stays on the screen." },
  { id: "classic-row", match: /^(phoneHeaderBagOnly|headerActionsAsWords|navFlatSubcategories)$/, when: d => chosenHeaderLayout(d) === "classic", say: "Your header's layout has its own links and bag. Pick another layout to use this." },

  // What the six footers that are built differently place themselves, then what the others leave out.
  { id: "footer-shape", match: /^(footerNavigationLayout|showFooterLegalHeading|footerColumns|footerLinksAlign|footerBarPaddingY|showFooter(Dividers|AccentLine|BrandDivider)|footer(AccentLineWidth|AccentColor|GroupHeadingsAccent|BrandAlign|BrandVAlign|BrandCenterMobile|SocialBoxes|SocialPlace|SocialHoverColor|NameSize|NameSizeMobile|NameColor|LinkHoverColor))$/,
    when: shapedFooter, say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^footerHeadingColor$/, when: footer("links", "moving", "ticket", "tiles"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^footerDividerColor$/, when: footer("picture", "ticket", "tiles"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^footerColumnGap$/, when: footer("ticket", "tiles", "line", "sides"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^footerLinkGap$/, when: footer("links", "line"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^(footerBarPaddingY|showFooterDividers|footerBrandCenterMobile)$/, when: footer("signup", "sides"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^footerBrandAlign$/, when: footer("signup"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^showFooterBrandDivider$/, when: footer("card", "centred", "line", "signup", "sides"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-shape", match: /^(showFooterAccentLine|footerAccentLineWidth)$/, when: footer("card"), say: "Your footer's layout decides this itself.", way: PLAIN_FOOTER },
  { id: "footer-email", match: /^footerShowEmail$/, when: footer("contact"), say: "Your email is already large in this footer." },
  { id: "footer-logo-side", match: /^(footerBrandVAlign|footerBrandCenterMobile)$/, when: d => d.footerBrandAlign === "start",
    say: "This is for a logo in the middle of its space. Yours is at the side.", way: { key: "footerBrandAlign", value: "center", label: "Put it in the middle" } },

  // How the shop page shows the books.
  { id: "shop-gap", match: /^catalogGridGap$/, when: shop("list", "ruled", "wall", "band", "rows", "line", "halves"), say: "Your shop page's layout sets the space between the books.", way: PLAIN_GRID },
  { id: "shop-line", match: /^catalogCardRuleWidth$/, when: shop("list", "ruled", "wall", "band", "rows", "line", "halves"), say: "Your shop page's layout draws its own lines.", way: PLAIN_GRID },
  { id: "shop-shape", match: /^imageAspectRatio$/, when: shop("wall", "band", "rows", "line", "halves"), say: "Your shop page's layout sets the shape of the photos.", way: PLAIN_GRID },
  { id: "shop-words", match: /^(cardTitleSize|cardTitleSizeMobile)$/, when: shop("list", "rows", "halves"), say: "Your shop page's layout sets how large the titles are.", way: PLAIN_GRID },
  { id: "shop-words", match: /^(cardTitlePhoneMin|cardPriceSize|cardPriceSizeMobile)$/, when: shop("rows"), say: "Your shop page's layout sets how large the words are.", way: PLAIN_GRID },
  { id: "shop-price", match: /^(cardPriceLayout|cardPriceStackPhone)$/, when: shop("list", "halves"), say: "Your shop page's layout decides where the price goes.", way: PLAIN_GRID },
  { id: "shop-colour", match: /^(productTitleColor|productPriceColor)$/, when: shop("band"), say: "On colour bands the words take a colour that can be read on each band.", way: PLAIN_GRID },

  // How wide the pages are.
  { id: "width-full", match: /^(contentWidthMode|containerWidth)$/, when: d => d.fullWidth === true, say: "Your pages use the whole screen now.", way: { key: "fullWidth", value: false, label: "Set a width instead" } },
  { id: "width-margins", match: /^containerWidth$/, when: d => d.contentWidthMode === "margins", say: "Your pages are set by their side margins now.", way: { key: "contentWidthMode", value: "fixed", label: "Use a set width" } },
  { id: "width-fixed", match: /^contentSideMargin$/, when: d => d.fullWidth !== true && d.contentWidthMode !== "margins", say: "Your pages have a set width now.", way: { key: "contentWidthMode", value: "margins", label: "Use side margins" } },

  // Letters, cards and the book page.
  { id: "logo-words", match: /^(logoHeight|logoTint)$/, when: d => d.wordmarkStyle === "two-part" || !d.logoUrl, say: "This is for a logo picture. Your name is written in words." },
  { id: "corners-all", match: /^cardRadius$/, when: d => Boolean(d.radiusScale) && d.radiusScale !== "none", say: "The corners for your whole website decide this now." },
  { id: "cards-no-box", match: /^cardRadius$/, when: d => Boolean(d.productCardStyle) && d.productCardStyle !== "card", say: "This rounds the box around a book. Yours have no box." },
  { id: "details-sections", match: /^(showPdpArtistBio|showPdpPolicyTab|pdpTabOrder\d)$/, when: d => d.productDetailsLayout === "sections",
    say: "This is for details in tabs. Yours are one under another.", way: { key: "productDetailsLayout", value: "tabs", label: "Use tabs" } },
];

const lookOf = (design: any) => (design?.storefront && typeof design.storefront === "object" ? { ...design, ...Object.fromEntries(Object.entries(design.storefront).filter(([, v]) => v !== undefined)) } : design || {});
/** What decides `key` right now in place of the setting itself, or null when the setting works. */
export function quietSetting(key: string, design: any): Quiet | null {
  const look = lookOf(design), rule = RULES.find(r => r.match.test(key) && r.when(look));
  return rule ? { id: rule.id, say: rule.say, ...(rule.way && { way: rule.way }) } : null;
}
/** A note that fits several settings of one list is said once, beside the first of them (drawn in a <style> by the designer). */
export const QUIET_ONCE_CSS = [...new Set(RULES.map(r => r.id))].map(id => `.studio-field[data-quiet="${id}"] ~ .studio-field[data-quiet="${id}"] [data-quiet-note]`).join(",") + "{display:none}";
/** Every setting a way back writes: each must be a real setting (quietSettings.test.ts). */
export const QUIET_WAYS = RULES.flatMap(r => (r.way ? [r.way] : []));
