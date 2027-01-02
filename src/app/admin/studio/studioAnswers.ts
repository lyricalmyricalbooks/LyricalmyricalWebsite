// What an owner types when they want to do something, not find a setting by its name: "video", "map", "questions" (a section
// to add to the page), "text too small", "square photos", "books in a row" (a known answer). Find shows these first.
import { normalizeSearchText, planQuery, type SearchEntry } from "./studioSearch";

/** Other words for a section, by its kind. */
const PART_WORDS: Record<string, string> = {
  HeroSection: "hero big photo headline opening", ImageBannerSection: "picture banner", PhotomontageSection: "collage montage pictures", VideoSection: "youtube vimeo film clip movie", VideoHeroSection: "youtube vimeo film background video",
  SlideshowSection: "slide show slider carousel rotating photos", ProductCoverCarouselSection: "slider carousel", FeatureGridSection: "features icons benefits reasons",
  MulticolumnSection: "column side by side", RowSection: "side by side layout", ImageWithTextSection: "image and text photo beside words", RichTextSection: "text paragraph write", TextContentSection: "text paragraph write about",
  FAQSection: "faqs questions q and a answers", CollapsibleSection: "accordion faq folding questions", TestimonialsSection: "testimonial customer reviews quotes", PraiseQuotesSection: "testimonials reviews quotes",
  LogoListSection: "logos as seen in brands partners press", StatsCounterSection: "statistics numbers", NewsletterSection: "mailing list signup subscribe", ContactFormSection: "contact us message enquiry get in touch",
  MapSection: "google maps directions address location find us", GallerySection: "images pictures photo grid photos", ImageCollageSection: "gallery images pictures photos", BlogPostsSection: "news journal articles",
  CountdownSection: "timer count down clock launch", PricingTableSection: "price list plans packages", MarqueeSection: "ticker banner moving", PromoStripSection: "promo banner strip offer",
  FeaturedProductSection: "featured book", BookSpotlightSection: "featured book", CollectionListSection: "collections categories tiles", FeaturedCollectionSection: "collection category books",
  ProductShowcaseGridSection: "book grid bestsellers new arrivals", ProductGridHeaderSection: "book grid", PublicationsGridSection: "book grid books", StaffNotesTableSection: "staff picks recommendations", CompositionSection: "free layout blank grid",
  PhotoOpeningSection: "hero big photo headline split cover opening", BigIntroSection: "about intro large words statement", ColourBandSection: "color banner launch news", LookbookSection: "shoppable photo dots tags outfit",
  DatesSection: "timeline schedule calendar deadline history events fairs years", StepsSection: "instructions how to guide numbered list process submit", StorySection: "history article essay columns drop cap quote margin notes long text about",
  TeamSection: "people staff about us who we are", StockistsSection: "shops stores retailers where to buy locations", TableSection: "size guide prices hours opening times chart", QuestionFormSection: "survey custom form submissions application enquiry",
  CustomHTMLSection: "custom code embed widget iframe",
};
/** What people call a section, for a search. */
export const partWords = (type: string): string => PART_WORDS[type] || "";
/** Always on their page, or added from somewhere else. */
const NOT_ADDED = new Set(["PageContentSection", "StickyAddToBagSection", "NewsletterPopupSection"]);
const SAY_ADD = /^(add|new|insert|put|create|need|want|show) /;
/** Something to take away, or a page of its own: not a section to add. */
const NOT_ASKED = /^(hide|remove|delete|move|rename|change|edit) | page$/;

/** Sections that fit what was typed: every word is in the section's name or the words for it. */
export function partsToAdd(registry: { type: string; label: string }[], query: string, max = 3): SearchEntry[] {
  const typed = normalizeSearchText(query);
  if (NOT_ASKED.test(typed)) return [];
  const asked = SAY_ADD.test(typed);
  const words = planQuery([], query).relaxed.filter(w => !["section", "part", "block", "page", "website", "home"].includes(w));
  if (!words.length || words.join("").length < 3) return [];
  const starts = (hay: string, w: string) => ` ${hay}`.includes(` ${w}`) || (w.length > 4 && w.endsWith("s") && ` ${hay}`.includes(` ${w.slice(0, -1)}`));
  const said = words.join(" ");
  return registry.flatMap(meta => {
    const own = normalizeSearchText(meta.label), other = normalizeSearchText(PART_WORDS[meta.type] || "");
    if (NOT_ADDED.has(meta.type) || !words.every(w => starts(own, w) || starts(other, w))) return [];
    const score = (own === said ? 8 : 0) + words.reduce((n, w) => n + (starts(own, w) ? 2 : 1), 0) + (` ${other} `.includes(` ${said} `) ? 3 : 0);
    const sure = asked || ` ${own} ${other} `.includes(` ${said} `);
    return [{ score, entry: { id: `part:${meta.type}`, kind: "section" as const, title: meta.label, where: "Add to this page", keywords: "", target: { type: "add" as const, section: meta.type }, ...(sure ? { bias: 1 } : {}) } }];
  }).sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title)).slice(0, max).map(x => x.entry);
}

/** Known answers, best first, by the words that ask for them (spelling unified, "how do I change the" left out). */
const ANSWERS: [RegExp, string[]][] = [
  [/^(text|font|letters?|words?|writing) (size )?(too )?(small(er)?|tiny|big(ger)?|larger?|size)$|^(small(er)?|big(ger)?|larger?) (text|font|letters?|words?|writing)( size)?$|^text size$/, ["style:type:baseFontSize", "style:smallPrint:phoneMinTextSize"]],
  [/^line (spacing|height|gap)$|^space between lines$/, ["style:type:lineHeight"]],
  [/^(square|portrait|landscape|tall|wide|round)?\s?((products?|books?|covers?) )?(photos?|images?|pictures?|covers?) (shape|proportions?|ratio|square|cropped|crop|cut off|cut)$|^(square|portrait|landscape|tall|wide) ((products?|books?) )?(photos?|images?|pictures?|covers?)$|^crop (photos?|images?|pictures?|covers?)$/, ["style:products:imageAspectRatio"]],
  [/^(number |how many |more |fewer |less )?(products?|books?|items?|cards?|columns?) (many )?(per |each |across )?(row|line|across|columns?)$|^(more|fewer|number) columns?$|^columns$/, ["style:products:productColumnsDesktop", "style:products:productColumnsMobile"]],
  [/^(big(ger)?|larger?|small(er)?) ((products?|books?) )?(photos?|images?|pictures?|covers?)$|^(products?|books?) (photos?|images?|pictures?|covers?) (size|big(ger)?|larger?|small(er)?)$/, ["style:products:productColumnsDesktop", "style:productPage:productImageMaxWidth"]],
  [/^(add |new |create |another )+page$|^page (add|new)$/, ["howto:new-page", "tab:pages"]],
  [/^(delete|remove|hide|rename) page$/, ["tab:pages"]],
  [/^(about|contact|info|faq|policy|returns?|shipping)( us)? page$/, ["tab:pages", "howto:new-page"]],
  [/^undo$/, ["action:undo", "action:history"]],
  [/^(delete|remove|hide|move|copy|duplicate) (section|part|block)$/, ["howto:section-tools", "tab:sections"]],
  [/^(browser |tab )*(tab |browser )?icon$|^favicon$/, ["style:logo:faviconUrl"]],
  [/^(tiktok|facebook|instagram|twitter)( link| icon)?$/, ["style:footer:social.instagram", "style:footer:social.facebook", "style:footer:social.tiktok", "style:footer:social.twitter"]],
  [/^round(ed)? corners?$|^square corners?$|^sharp corners?$|^corners?$/, ["style:layout:cardRadius", "style:buttons:buttonRadius"]],
  [/^(sort|order|arrange|reorder|product|book|move) (of )?(the )?(products?|books?|items?|order|sort)( order)?$/, ["copy:sort_featured"]],
  [/^(hide|show|not|no|without) prices?$/, ["style:products:showCardPrice"]],
  [/^(round(ed)?|pill|square|sharp) buttons?$|^buttons? (shape|corners?|round(ed)?|radius)$/, ["style:buttons:buttonRadius"]],
  [/^(too much |too little |more |less |empty |extra |white ?)?(space|spacing|gaps?|white ?space)( between (sections?|parts?))?$/, ["style:layout:sectionGap"]],
  [/^(make )?(text |words? |letters? )?(bold(er)?|thick(er)?)( text| words?| letters?)?$/, ["style:type:bodyWeight"]],
  [/^(related|similar|recommended|other) (products?|books?|items?)$|^(you )?(may )?also like$/, ["style:productPage:showRelatedProducts", "copy:relatedHeading"]],
  [/^(add|remove|delete|hide|new) (a )?(menu|header|navigation) (link|item|page)s?$|^(add|remove|delete) (link|item|page) (to |from |in )?menu$/, ["menus:links", "menus:header-order"]],
];
export const ANSWER_IDS = [...new Set(ANSWERS.flatMap(([, ids]) => ids))];

/** The settings, places or pages that answer it, when what was typed is one of the things owners ask for. */
export function knownAnswers(index: SearchEntry[], query: string): SearchEntry[] {
  const typed = normalizeSearchText(query), words = planQuery([], query).words.join(" ");
  const ids = ANSWERS.find(([re]) => re.test(words) || re.test(typed))?.[1] || [];
  // Someone who names one of the social links gets that one first.
  const found = ids.flatMap(id => index.find(e => e.id === id) || []);
  return found.sort((a, b) => Number(typed.split(" ").some(w => w.length > 4 && b.id.endsWith(`.${w}`))) - Number(typed.split(" ").some(w => w.length > 4 && a.id.endsWith(`.${w}`))));
}
