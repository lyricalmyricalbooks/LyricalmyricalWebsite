// The settings behind one piece of the header (Studio › Header and menu): the same Theme settings and Text & labels fields
// as everywhere else, picked here by name so each shows beside the thing it changes. Pure.
import type { PickedField } from "./elementCatalog";
import { COPY_SCHEMA, type CopyField } from "../../features/site/storeCopy";
import { STYLE_GROUPS } from "./styleSchema";

/** `first`: shown at the top of the piece. `more`: listed under it by thing. `words`: its Text & labels, from `copy`. */
export type PieceSettings = { first: string[]; more: RegExp; words?: RegExp; copy?: string };
export const PIECE_SETTINGS: Record<string, PieceSettings> = {
  main: { first: [], more: /^(headerStyle|stickyHeader|headerFloating|transparentHeader|hideHeaderLine|headerLineColor|logoPosition|navAroundLogo|categoryColor\d|phoneCompactHeader|phoneHeaderBagOnly|phoneNameSide|hideAdminLink|showStoreChromeOnUtilityPages|catalogHeader)/ },
  announcement: { first: ["announcementText"], more: /^announcement/, words: /^announce/, copy: "Header" },
  logo: { first: ["logoUrl", "logoHeight"], more: /^(logo(?!Position)|wordmark|catalogMasthead)/ },
  links: { first: [], more: /^(nav(?!ShopLink|LinkTransform|AroundLogo)|headerMenuPanel|showSecondaryNavigation|showMobileNavigation|mobileNavTab|classicPhoneMenu|phoneMenu(?!FullScreen)|showSocialInMobileMenu|catalogNav)/ },
  search: { first: [], more: /^search/, words: /^search(?!Placeholder)/, copy: "Search & filters" },
  bag: { first: ["cartLabel"], more: /^catalogCart/, words: /^ariaCart$/, copy: "Header" },
  button: { first: ["headerButtonLink"], more: /^$/ },
};
/** Settings the panel's own pictures and buttons write, so they are not listed a second time. */
export const HEADER_BUTTONS = /^(headerLayout|headerName|headerCategoryColours|headerBarLook|showHeaderHours|headerOnPhoto|showAnnouncement|navShopLink|navLinkTransform|mobileNavStyle|phoneMenuFullScreen|headerActionsAsWords|headerSearch|showHeaderButton|showSocialInHeader|headerBg$|headerColor$|hide(MenuLinks|HeaderSearch|HeaderWishlist|HeaderAccount|CurrencySelector|ThemeToggle|CartButton))/;

/** Said short where the piece's own panel already says what it is about; Theme settings keeps the full names. */
const SHORT: Record<string, string> = {
  announcementText: "Words", logoUrl: "Picture", logoHeight: "Picture height", cartLabel: "Word", headerButtonLink: "Where it goes",
};
const FIELDS: PickedField[] = STYLE_GROUPS.flatMap(group => group.fields.filter(f => !f.key.startsWith("regions.")).map(field => ({ group, field })));

export function pieceFields(id: string): { first: PickedField[]; more: PickedField[] } {
  const spec = PIECE_SETTINGS[id];
  if (!spec) return { first: [], more: [] };
  const seen = new Set<string>();
  const take = (x: PickedField) => !seen.has(x.field.key) && !!seen.add(x.field.key);
  const first = spec.first.flatMap(key => FIELDS.filter(x => x.field.key === key).slice(0, 1)).filter(take)
    .map(x => (SHORT[x.field.key] ? { ...x, field: { ...x.field, label: SHORT[x.field.key], short: undefined, nested: undefined } } : x));
  return { first, more: FIELDS.filter(x => spec.more.test(x.field.key) && take(x)) };
}

/** The piece's words, by name: a piece is often not on the page being previewed. */
export function pieceCopy(id: string): CopyField[] {
  const spec = PIECE_SETTINGS[id];
  return spec?.words ? COPY_SCHEMA.filter(g => g.group === spec.copy).flatMap(g => g.fields).filter(f => spec.words!.test(f.key)) : [];
}
