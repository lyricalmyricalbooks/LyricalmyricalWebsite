// Pages that arrive finished (from Colophon's designer, 31 December 2026): All pages › Add a page shows them as pictures. Each is
// the page's own words at the top, then ordinary parts, all in the website's own look. The words say what to write, never facts
// about the shop, and the page is a draft, so shoppers never meet them by accident. Pure; drawn by StudioAddPage.tsx.
import { PAGE_STARTERS, pageFromStarter } from "./pageStarters";
import { readySection, type ShopPhoto } from "./readySection";
import type { Section } from "./studioModel";

type Part = [designId: string, settings?: Record<string, any>];
export type FinishedPage = {
  id: string; label: string; summary: string; title: string; slug: string;
  /** Words in the web address of a page that already does this job. */
  like: RegExp;
  /** The words under the page's title. */
  body: string;
  showInNav: boolean;
  parts: Part[];
};

const p = (...lines: string[]) => lines.map(t => `<p>${t}</p>`).join("");
/** Every part starts at the left, where the page's own words do. */
const IN_LINE = { containerWidth: "page", align: "left" };
/** A form beside its heading, so it lines up too. */
const form = (more: Record<string, any>): Part => ["QuestionFormSection~beside", { ...IN_LINE, ...more }];
const top = (pageLayout: string, more: Record<string, any> = {}): Part => ["PageContentSection", { pageLayout, ...more }];

export const FINISHED_PAGES: FinishedPage[] = [
  { id: "about", label: "About", summary: "Who you are and how you work", title: "About", slug: "about", showInNav: true, like: /about/,
    body: p("Say who you are and what you publish, in two or three sentences.", "Then say why you started. One true detail is worth more than ten fine words."),
    parts: [top("side"),
      ["MulticolumnSection", { ...IN_LINE, title: "How we make books", columns: 3, items: [
        { title: "Choosing", body: "Say what makes you want to publish a project.", imageUrl: "" }, { title: "Making", body: "Say who edits, designs and prints your books.", imageUrl: "" }, { title: "Sending out", body: "Say how a book reaches its readers.", imageUrl: "" }] }],
      ["ImageWithTextSection~words-left", { containerWidth: "page", eyebrow: "", title: "Where we work", body: "Describe the place your books are made, and who you would meet there.", ctaText: "See the books", ctaUrl: "/" }]] },
  { id: "contact", label: "Contact", summary: "How to reach you, with a form", title: "Contact", slug: "contact", showInNav: true, like: /contact/,
    body: p("Say how to reach you and how soon you reply.", "Add your address and opening hours if people can visit."),
    parts: [top("poster"), form({ title: "Write to us", subtitle: "Say who reads the messages.", formName: "Contact", items: [{ label: "What is it about?", kind: "choice", options: "An order\nCarrying your books", required: "yes" }] })] },
  { id: "questions", label: "Questions", summary: "Answers people can open and close", title: "Questions", slug: "questions", showInNav: false, like: /question|faq|help/,
    body: p("Say what people can find here, in one line."),
    parts: [top("big"), ["FAQSection", { containerWidth: "page", title: "Before you ask", items: [
      { question: "How long does delivery take?", answer: "Say how long an order usually takes to arrive." },
      { question: "Where do you send to?", answer: "List the countries you send to." },
      { question: "Can I send a book back?", answer: "Say how many days people have, and who pays for the postage." },
      { question: "What if a book arrives damaged?", answer: "Say what to send you, and what you do about it." },
      { question: "Are the books signed or numbered?", answer: "Say which editions are, and where that is written." },
      { question: "Can my shop carry your books?", answer: "Say how a bookshop gets started with you." }] }],
      form({ title: "Still have a question?", subtitle: "Say how soon you reply.", formName: "Questions", items: [{ label: "Your order number, if you have one", kind: "short" }] })] },
  { id: "shipping", label: "Shipping and returns", summary: "Times, costs and how returns work", title: "Shipping and returns", slug: "shipping-returns", showInNav: false, like: /shipping|delivery|returns/,
    body: p("Say in one or two lines how you send orders, and what happens if something isn't right."),
    parts: [top("big"),
      ["TableSection", { ...IN_LINE, title: "Delivery times", columns: "3", look: "lines", h1: "Where", h2: "How long", h3: "Cost", note: "Say where the parcels leave from.", items: [
        { c1: "In your country", c2: "0 to 0 days", c3: "$0" }, { c1: "Nearby countries", c2: "0 to 0 days", c3: "$0" }, { c1: "Everywhere else", c2: "0 to 0 days", c3: "$0" }] }],
      ["FAQSection", { containerWidth: "page", title: "Returns", items: [
        { question: "How long you have", answer: "Say how many days people have to send something back." },
        { question: "How to send it back", answer: "Say where to send it, and who pays for the postage." },
        { question: "When you get your money back", answer: "Say how soon you refund, and how." },
        { question: "Damaged or lost parcels", answer: "Say what to send you, and what you do about it." }] }]] },
  { id: "stockists", label: "Where to find our books", summary: "Bookshops and fairs, by region", title: "Where to find our books", slug: "where-to-find-our-books", showInNav: false, like: /stockist|where-to|bookshops|shops/,
    body: p("Say where people can see your books in person."),
    parts: [top("wide"),
      ["StockistsSection", { ...IN_LINE, title: "Bookshops", items: [
        { name: "Name of the shop", address: "Street address", town: "Town", region: "First region" }, { name: "Another shop", address: "Street address", town: "Town", region: "First region" }, { name: "A third shop", address: "Street address", town: "Town", region: "First region" },
        { name: "A shop further away", address: "Street address", town: "Town", region: "Second region" }, { name: "One more shop", address: "Street address", town: "Town", region: "Second region" }] }],
      ["ImageWithTextSection", { containerWidth: "page", eyebrow: "", title: "Carry our books in your shop", body: "Say who you like to work with, the smallest order, and how to start.", ctaText: "Write to us", ctaUrl: "/page/contact" }]] },
  { id: "submissions", label: "Submissions", summary: "What you look for, with a form", title: "Submissions", slug: "submissions", showInNav: true, like: /submission|open-call/,
    body: p("Say what kind of work you publish, and what you don't take."),
    parts: [top("side", { layoutImageSide: "right" }),
      ["MulticolumnSection", { ...IN_LINE, title: "How it works", columns: 3, items: [
        { title: "Send it", body: "Say what to send, and in which format.", imageUrl: "" }, { title: "We read it", body: "Say who reads it and how long that takes.", imageUrl: "" }, { title: "You hear from us", body: "Say whether you reply to everyone.", imageUrl: "" }] }],
      form({ title: "Tell us about your project", subtitle: "Say what happens after someone sends this.", formName: "Submissions", messageLabel: "Your project in a few sentences", items: [
        { label: "What is it?", kind: "choice", options: "A photobook\nAn artist's book\nA zine", required: "yes" }, { label: "Link to pictures of the work", kind: "short", required: "yes" }] })] },
  { id: "press", label: "Press", summary: "What reviewers and journalists need", title: "Press", slug: "press", showInNav: false, like: /press|media/,
    body: p("Say who reviewers should write to, and how soon you reply.", "Say whether you send review copies."),
    parts: [top("poster", { layoutImageSide: "right" }),
      ["PraiseQuotesSection~grid", { ...IN_LINE, title: "What has been written", items: [
        { quote: "Paste one sentence from a review.", source: "Who wrote it", publication: "Where" }, { quote: "Paste a second one here.", source: "Who wrote it", publication: "Where" }, { quote: "And one more, if you have it.", source: "Who wrote it", publication: "Where" }] }],
      form({ title: "Ask for a review copy", subtitle: "Say who you send copies to.", formName: "Press", items: [{ label: "Which book?", kind: "short", required: "yes" }, { label: "Where will the review appear?", kind: "short" }] })] },
];

/** The pages Add a page offers: the ones the website has no page for yet come first. */
export function finishedPagesFor(pages: { slug?: string }[]): (FinishedPage & { have: boolean })[] {
  const offer = FINISHED_PAGES.map(f => ({ ...f, have: pages.some(x => f.like.test(x.slug || "")) }));
  return [...offer.filter(f => !f.have), ...offer.filter(f => f.have)];
}

/** The page itself (a draft with a web address no other page has) and its parts. */
export function finishedPage(page: FinishedPage, photos: ShopPhoto[], pages: { slug?: string }[]) {
  // Each kind of page starts at another photo, and the same photo never shows twice on a page.
  let next = FINISHED_PAGES.findIndex(f => f.id === page.id) * 2;
  const parts: Section[] = page.parts.map(([id, more]) => {
    const part = readySection(id), type = part.type, settings: Record<string, any> = { ...part.settings, ...more };
    const wants = type === "ImageWithTextSection" ? ["imageUrl", "imageAlt"] : type === "PageContentSection" && /poster|side|wide/.test(settings.pageLayout) ? ["layoutImage", "layoutImageAlt"] : null;
    const photo = wants && photos.length ? photos[next++ % photos.length] : null;
    return { ...part, settings: { ...settings, ...(photo ? { [wants![0]]: photo.url, [wants![1]]: photo.alt } : {}) } };
  });
  return { page: pageFromStarter({ ...PAGE_STARTERS[0], id: page.id, title: page.title, slug: page.slug, body: page.body, showInNav: page.showInNav, showInFooter: true }, pages), parts };
}

const wordsIn = (value: unknown): string[] => typeof value === "string" ? value.split(/<[^>]*>|\n/).map(t => t.trim()).filter(Boolean)
  : value && typeof value === "object" ? Object.values(value).flatMap(wordsIn) : [];
const SAMPLES = new Set(FINISHED_PAGES.flatMap(f => [...wordsIn(f.body), ...f.parts.flatMap(([, more]) => wordsIn(more))])
  .filter(t => /^(Say|List|Describe|Then say|Add your|Paste|And one more)\b|^(Name of the shop|Street address|Who wrote it|0 to 0 days|Another shop|A third shop|A shop further away|One more shop)$/.test(t)));
/** How many of a finished page's sample words are still on it: asked before the page goes online. */
export const samplesLeft = (page: { body?: string }, sections: Section[]): number =>
  [...wordsIn(page.body), ...sections.filter(s => s.visible !== false).flatMap(s => wordsIn(s.settings))].filter(t => SAMPLES.has(t)).length;
