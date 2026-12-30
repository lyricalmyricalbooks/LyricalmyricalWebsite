// GENERATED from src/shared/linkPage.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isLinkCardId = exports.cardsShownOn = exports.cardDays = exports.LINK_RESULT_DAYS = exports.NEWEST_PRODUCTS = exports.LINK_WORDS = exports.MAX_CARD_ITEMS = exports.EASY_LINK_CARDS = exports.MAX_LINK_CARDS = exports.LINK_PATH = exports.LINK_CARD_KINDS = void 0;
exports.linkCardTo = linkCardTo;
exports.readLinkInput = readLinkInput;
exports.linkPageDayState = linkPageDayState;
exports.linkCard = linkCard;
exports.cleanLinkPage = cleanLinkPage;
exports.newLinkCard = newLinkCard;
exports.starterLinkPage = starterLinkPage;
exports.movedCard = movedCard;
// The link page (/links): one page for the shop's Instagram bio (plan of 30 December 2026). The owner builds it at
// Promote › Link page; it is kept in the public settings/website `linkPage`, written only by adminApi.saveLinkPage.
// A card holds the owner's words and picks, never a price or a stock count: the page reads those from the shop each time
// it opens. One copy for the shop, the admin, the build scripts and the server (functions/shared/linkPage.js).
const preorder_1 = require("./preorder");
exports.LINK_CARD_KINDS = ["top", "products", "signup", "link"];
exports.LINK_PATH = "/links";
exports.MAX_LINK_CARDS = 24;
/** Taps thin out after this many, so the editor says so once. */
exports.EASY_LINK_CARDS = 7;
exports.MAX_CARD_ITEMS = 12;
exports.LINK_WORDS = { title: 60, note: 200, button: 24 };
/** How many books show when the owner picked none. */
exports.NEWEST_PRODUCTS = 4;
/** The page's results cover this many days, today included. */
exports.LINK_RESULT_DAYS = 28;
const line = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const day = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "");
const photo = (v) => { const url = line(v, 2000); return /^(https:\/\/|\/(?![/\\]))/.test(url) ? url : ""; };
/** A card's address made safe: a page of the shop, a secure website or an email address; "" for anything else. */
function linkCardTo(value) {
    const raw = typeof value === "string" ? value.trim() : "";
    if (!raw || raw.length > 400)
        return "";
    // "//evil.example" and "/\evil.example" leave the shop, whatever they look like; the admin is nobody's destination.
    if (raw.startsWith("/"))
        return /^\/(?![/\\])[^\s\\]*$/.test(raw) && !/^\/(admin|links)(?:[/?#]|$)/i.test(raw) ? raw : "";
    if (/^mailto:[^\s@?]+@[^\s@?]+\.[^\s@?]+$/i.test(raw))
        return raw;
    try {
        const url = new URL(raw);
        // No user name or password in front of the address: that is how a scam link looks like somebody else's.
        return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password ? url.href : "";
    }
    catch {
        return "";
    }
}
/** What the owner typed or pasted, as an address `linkCardTo` accepts: "example.com" gets its https, the shop's own address loses its front. */
function readLinkInput(typed, siteUrl) {
    const raw = typed.trim();
    if (!raw)
        return "";
    const bare = (v) => v.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
    const site = bare(siteUrl), given = raw.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
    if (site && given.toLowerCase().startsWith(site.toLowerCase()) && /^([/?#]|$)/.test(given.slice(site.length))) {
        const rest = given.slice(site.length);
        return linkCardTo(rest.startsWith("/") ? rest : `/${rest}`);
    }
    if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(raw))
        return linkCardTo(`mailto:${raw}`);
    if (/^http:\/\//i.test(raw))
        return linkCardTo(raw.replace(/^http:/i, "https:"));
    return linkCardTo(/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("/") ? raw : `https://${raw}`);
}
/** Whether a card's days have come, are now, or are over. `today` is the shop's own day; both days count. */
const cardDays = (card, today) => card.until && today > card.until ? "over" : card.from && today < card.from ? "soon" : "now";
exports.cardDays = cardDays;
/** The cards a visitor may see today: switched on, and within their days. */
const cardsShownOn = (page, today = (0, preorder_1.shopDate)()) => page.cards.filter(card => !card.off && (0, exports.cardDays)(card, today) === "now");
exports.cardsShownOn = cardsShownOn;
/** Changes when a card starts or ends by itself, so the ready-drawn page is drawn again that day; "" while the page is off. */
function linkPageDayState(raw, today = (0, preorder_1.shopDate)()) {
    const page = cleanLinkPage(raw);
    return page.on ? page.cards.map(card => `${card.id}:${(0, exports.cardDays)(card, today)}`).join(",") : "";
}
const isLinkCardId = (id) => typeof id === "string" && /^[a-z][\w-]{0,39}$/i.test(id);
exports.isLinkCardId = isLinkCardId;
/** One saved card, cleaned; null when it isn't one. */
function linkCard(raw, index = 0) {
    if (!raw || typeof raw !== "object" || !exports.LINK_CARD_KINDS.includes(raw.kind))
        return null;
    const own = photo(raw.photo);
    return {
        id: (0, exports.isLinkCardId)(raw.id) ? raw.id : `card-${index + 1}`, kind: raw.kind,
        title: line(raw.title, exports.LINK_WORDS.title), note: line(raw.note, exports.LINK_WORDS.note),
        photo: own, photoMedia: own && raw.photoMedia && typeof raw.photoMedia === "object" ? raw.photoMedia : null,
        to: linkCardTo(raw.to), button: line(raw.button, exports.LINK_WORDS.button),
        items: [...new Set((Array.isArray(raw.items) ? raw.items : []).filter((i) => typeof i === "string" && !!i && i.length <= 120))].slice(0, exports.MAX_CARD_ITEMS),
        from: day(raw.from), until: day(raw.until), off: raw.off === true,
    };
}
/** The saved page, cleaned: what the admin saves and the website draws. */
function cleanLinkPage(raw) {
    const r = raw && typeof raw === "object" ? raw : {};
    const cards = [], seen = new Set();
    for (const [i, one] of (Array.isArray(r.cards) ? r.cards : []).entries()) {
        const card = linkCard(one, i);
        if (!card || cards.length >= exports.MAX_LINK_CARDS)
            continue;
        while (seen.has(card.id))
            card.id = `${card.id.slice(0, 36)}-${cards.length + 1}`;
        seen.add(card.id);
        cards.push(card);
    }
    return { on: r.on === true, cards };
}
/** A new, empty card. */
function newLinkCard(kind, taken = [], more = {}) {
    const used = new Set(taken);
    let n = 1;
    while (used.has(`${kind}-${n}`))
        n += 1;
    return { id: `${kind}-${n}`, kind, title: "", note: "", photo: "", photoMedia: null, to: "", button: "", items: [], from: "", until: "", off: false, ...more };
}
const OPEN_CALL_ENDS = "2027-02-28";
const lastPicture = (html) => photo([...String(html || "").matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/gi)].pop()?.[1]?.replace(/&amp;/g, "&"));
/** The page the owner starts with, filled in from the shop and switched off. Only pages that are published get a link. */
function starterLinkPage(pages, today = (0, preorder_1.shopDate)()) {
    const page = (slug) => (pages || []).find(p => p?.slug === slug && (!p.status || p.status === "published"));
    const cards = [];
    const add = (kind, more = {}) => cards.push(newLinkCard(kind, cards.map(c => c.id), more));
    const call = page("open-call");
    if (call && today <= OPEN_CALL_ENDS) {
        add("top", {
            title: "Open Call: Collective Book #2", note: "Free to enter, open to everyone. Deadline February 28.", button: "How to submit",
            to: "/page/open-call", photo: lastPicture(call.body), until: OPEN_CALL_ENDS,
        });
    }
    add("products");
    add("signup");
    add("link", { title: "Visit the shop", to: "/" });
    for (const [slug, title] of [["stockists", "Where to find our books"], ["book-fairs", "Art book fairs"], ["submissions", "Submit a project"]]) {
        if (page(slug))
            add("link", { title, to: `/page/${slug}` });
    }
    return { on: false, cards };
}
/** The cards with one moved up (-1) or down (1). */
function movedCard(cards, id, by) {
    const at = cards.findIndex(c => c.id === id), to = at + by;
    if (at < 0 || to < 0 || to >= cards.length)
        return cards;
    const next = [...cards];
    [next[at], next[to]] = [next[to], next[at]];
    return next;
}
