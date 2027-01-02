// What a look switches on by itself. A design that never chose one of these settings gets its look's answer; any
// saved choice, off included, wins. Filled in where the shop reads its design (useSiteData) and shown as the
// controls' starting position in Studio. It is never written into the saved design.
// Julian picked the Riso Noir ones on 2 January 2027 ("Do the 6 improvements").

const RISO_NOIR: Record<string, unknown> = {
  relatedInStock: true,
  relatedShowArtist: true,
  pdpEditionBoxes: true,
  pdpSolidAdd: true,
  pdpThumbsPhone: "row",
  cartDrawerLoudCheckout: true,
  cartDrawerEmptyPicks: true,
  showRescueBooks: true,
  mobileNavStyle: "icon",
  phoneMenuWord: true,
  phoneMenuFullScreen: true,
  phoneMenuFoldSubs: true,
  phoneMenuLinkSize: 30,
  phoneMenuLines: true,
  phoneMenuMore: true,
  phoneMenuHighlight: "/page/open-call",
};
const NONE: Record<string, unknown> = {};

export const themeDefaults = (design: any): Record<string, unknown> =>
  design?.themeLibraryPreset === "lyricalmyrical-riso-noir" ? RISO_NOIR : NONE;

/** The design with its look's answers under everything it chose itself. The same object when there is nothing to add. */
export function withThemeDefaults<T>(design: T): T {
  const missing = Object.entries(themeDefaults(design)).filter(([key]) => (design as any)[key] === undefined);
  return missing.length ? { ...design, ...Object.fromEntries(missing) } : design;
}
