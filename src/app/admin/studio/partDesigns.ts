// What a part is for (31 December 2026). Add asks what the part should do, then shows ready designs for it. A design is a kind of
// section with some of its own settings filled in, so what is added is an ordinary section, edited like every other. Pure.
export const PART_KINDS = [
  { id: "sell", label: "Show your books" },
  { id: "open", label: "Open the page" },
  { id: "story", label: "Tell your story" },
  { id: "photos", label: "Show photos and video" },
  { id: "announce", label: "Announce something" },
  { id: "trust", label: "Share kind words" },
  { id: "answers", label: "Answer questions" },
  { id: "touch", label: "Stay in touch" },
  { id: "build", label: "Build your own" },
] as const;
export type PartKind = (typeof PART_KINDS)[number]["id"];

/** Every kind of section, most wanted first within its kind. A kind missing here shows under Build your own (the test lists them all). */
const KIND_OF: Record<string, PartKind> = {
  ProductShowcaseGridSection: "sell", LookbookSection: "sell", BookSpotlightSection: "sell", FeaturedCollectionSection: "sell", FeaturedProductSection: "sell", CollectionListSection: "sell",
  PublicationsGridSection: "sell", StaffNotesTableSection: "sell", PricingTableSection: "sell", ProductCoverCarouselSection: "sell", ProductGridHeaderSection: "sell", StickyAddToBagSection: "sell",
  PhotoOpeningSection: "open", PhotomontageSection: "open", ImageBannerSection: "open", HeroSection: "open", SlideshowSection: "open", VideoHeroSection: "open",
  BigIntroSection: "story", StorySection: "story", ImageWithTextSection: "story", TeamSection: "story", TextContentSection: "story", RichTextSection: "story", FeatureGridSection: "story", MulticolumnSection: "story", BlogPostsSection: "story", PageContentSection: "story",
  GallerySection: "photos", ImageCollageSection: "photos", VideoSection: "photos",
  ColourBandSection: "announce", DatesSection: "announce", PromoStripSection: "announce", MarqueeSection: "announce", CountdownSection: "announce", EphemeraRowSection: "announce",
  PraiseQuotesSection: "trust", TestimonialsSection: "trust", LogoListSection: "trust", StatsCounterSection: "trust",
  FAQSection: "answers", StepsSection: "answers", TableSection: "answers", CollapsibleSection: "answers",
  QuestionFormSection: "touch", StockistsSection: "touch", ContactFormSection: "touch", NewsletterSection: "touch", MapSection: "touch", NewsletterPopupSection: "touch",
  RowSection: "build", CompositionSection: "build", CustomHTMLSection: "build",
};
const ORDER = Object.keys(KIND_OF);
export const partKind = (type: string): PartKind => KIND_OF[type] || "build";

/** Names that say what the part shows, where the list's own name is a designer's word. */
const NAMES: Record<string, string> = {
  ProductShowcaseGridSection: "Books in a grid", BookSpotlightSection: "One book, large", FeaturedCollectionSection: "Books from a collection", FeaturedProductSection: "One book with a button", CollectionListSection: "Your collections",
  PublicationsGridSection: "Publications grid", StaffNotesTableSection: "Staff picks", PricingTableSection: "Prices side by side", ProductCoverCarouselSection: "Covers to swipe", ProductGridHeaderSection: "Books under a large title", StickyAddToBagSection: "Bar that stays: Add to bag",
  PhotoOpeningSection: "Words on a photo", ImageBannerSection: "Photo banner", HeroSection: "Headline over a photo", VideoHeroSection: "Headline over a video",
  ImageWithTextSection: "Photo beside words", StorySection: "Story in columns", TextContentSection: "A heading and words", RichTextSection: "Formatted text", FeatureGridSection: "Short points side by side", MulticolumnSection: "Columns", BlogPostsSection: "News", PageContentSection: "This page's own text",
  GallerySection: "Photo grid", ImageCollageSection: "Collage", ColourBandSection: "One band of colour", PromoStripSection: "Slim strip", MarqueeSection: "Moving words", EphemeraRowSection: "Small notes in a row",
  PraiseQuotesSection: "What the press says", TestimonialsSection: "What readers say", LogoListSection: "Logos", StatsCounterSection: "Numbers", FAQSection: "Questions and answers", CollapsibleSection: "Rows that fold",
  StockistsSection: "Where to find your books", ContactFormSection: "Contact form", NewsletterSection: "Email sign-up", NewsletterPopupSection: "Email sign-up window", RowSection: "A row of anything", CompositionSection: "Free layout", CustomHTMLSection: "Your own code",
};

export type PartDesign = { id: string; type: string; kind: PartKind; label: string; description: string; settings: Record<string, any> };
type Extra = [type: string, key: string, label: string, settings: Record<string, any>, kind?: PartKind];

const EXTRA: Extra[] = [
  ["ProductShowcaseGridSection", "newest", "Newest books", { productSource: "newest", productLimit: 6, title: "New books" }],
  ["ProductShowcaseGridSection", "two", "Two large books", { columnsDesktop: 2, productLimit: 2 }],
  ["LookbookSection", "slider", "Lookbook to swipe", { layout: "slider" }],
  ["PhotoOpeningSection", "card", "Words on a card", { layout: "card" }],
  ["PhotoOpeningSection", "right", "Big words, photo on the right", { layout: "right" }],
  ["PhotoOpeningSection", "left", "Big words, photo on the left", { layout: "left" }],
  ["PhotoOpeningSection", "top", "Photo first, words under", { layout: "top" }],
  ["PhotoOpeningSection", "under", "Words first, photo under", { layout: "under" }],
  ["PhotoOpeningSection", "pair", "Two photos and a headline", { layout: "pair" }],
  ["PhotoOpeningSection", "tall", "Photo that fills the screen", { layout: "over", height: "tall", place: "center-center" }],
  ["BigIntroSection", "under", "Big words, text under", { layout: "under" }],
  ["BigIntroSection", "centre", "Big words in the middle", { layout: "centre", size: "medium" }],
  ["ImageWithTextSection", "words-left", "Words beside a photo", { layout: "text-left" }],
  ["StorySection", "quote", "One big sentence and your story", { layout: "quote" }],
  ["StorySection", "notes", "Story with notes in the margin", { layout: "notes" }],
  ["DatesSection", "down", "Dates going down", { layout: "down" }],
  ["DatesSection", "list", "Dates in a list", { layout: "list" }],
  ["StepsSection", "rows", "Steps, one under the other", { layout: "rows" }],
  ["StepsSection", "cards", "Steps on cards", { layout: "cards" }],
  ["TeamSection", "round", "Team, round photos", { photoShape: "round", align: "center" }],
  ["TeamSection", "rows", "Team, one under the other", { layout: "rows" }],
  ["ImageCollageSection", "stagger", "Staggered photos", { layout: "stagger" }],
  ["ImageCollageSection", "strip", "Even strip of photos", { layout: "strip" }],
  ["LookbookSection", "photos", "Photos with your books in them", { shape: "wide" }, "photos"],
  ["ColourBandSection", "photo", "Colour and a photo", { layout: "photo" }],
  ["ColourBandSection", "two", "Two colours", { layout: "two" }],
  ["PraiseQuotesSection", "grid", "Press quotes in cards", { layout: "grid" }],
  ["TableSection", "rows", "Table with shaded rows", { look: "rows" }],
  ["TableSection", "boxes", "Table with boxes", { look: "box" }],
  ["QuestionFormSection", "beside", "Question form beside a heading", { layout: "beside" }],
  ["StockistsSection", "list", "Shops in a list", { layout: "list" }],
];

type Meta = { type: string; label: string; description: string };
export const partType = (id: string) => id.split("~")[0];
/** The settings a design starts with, on top of its section's own. */
export const designSettings = (id: string): Record<string, any> => EXTRA.find(([type, key]) => `${type}~${key}` === id)?.[3] || {};

/** Everything Add can add, most wanted first; each section's plain design comes before its others. */
export function partDesigns(registry: Meta[]): PartDesign[] {
  const at = (type: string) => { const i = ORDER.indexOf(type); return i < 0 ? ORDER.length : i; };
  return [...registry].sort((a, b) => at(a.type) - at(b.type)).flatMap(meta => [
    { id: meta.type, type: meta.type, kind: partKind(meta.type), label: NAMES[meta.type] || meta.label, description: meta.description, settings: {} },
    ...EXTRA.filter(([type]) => type === meta.type).map(([type, key, label, settings, kind]) => ({ id: `${type}~${key}`, type, kind: kind || partKind(type), label, description: meta.description, settings })),
  ]);
}

/** Designs matching a search, by kind; `wordsOf` adds what people call a section. */
export function partGroups(designs: PartDesign[], query: string, only: PartKind | null, wordsOf: (d: PartDesign) => string = () => "") {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits = designs.filter(d => (!only || d.kind === only) && words.every(w => `${d.label} ${d.description} ${wordsOf(d)}`.toLowerCase().includes(w)));
  return PART_KINDS.map(k => ({ ...k, items: hits.filter(d => d.kind === k.id) })).filter(g => g.items.length);
}
