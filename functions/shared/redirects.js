// GENERATED from src/shared/redirects.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// URL redirects (Shopify "Navigation › URL redirects"): the owner maps an old address to a new one so bookmarks, search
// results and printed links keep working after a book or page is renamed. Rules live in the public, admin-written
// `settings/redirects` doc ({ items: Redirect[] }), so no new Firestore rules are needed. Pure and storefront-safe.
//
// The browser follows them (`useMissingRedirect`) only when the page the shopper asked for does not exist. Since
// 25 November 2026 Hosting also answers them as 301s (scripts/hostingRedirects.mjs), skipping every live book, page and
// sitemap address, all of /collections/ and any address with characters beyond plain URL ones (those stay browser-only).
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_REDIRECT_HOPS = exports.MAX_REDIRECTS = exports.REDIRECTS_DOC = void 0;
exports.normalizePath = normalizePath;
exports.normalizeTarget = normalizeTarget;
exports.isExternalTarget = isExternalTarget;
exports.redirectProblem = redirectProblem;
exports.cleanRedirects = cleanRedirects;
exports.findRedirect = findRedirect;
exports.parseRedirectLines = parseRedirectLines;
exports.redirectsAfterMove = redirectsAfterMove;
exports.REDIRECTS_DOC = "redirects";
exports.MAX_REDIRECTS = 500;
/** Chains followed in one visit (a → b → c); stops loops that slipped past the editor. */
exports.MAX_REDIRECT_HOPS = 5;
/** Paths the redirect list must never claim: the app's own routes. */
const RESERVED = /^\/(admin|checkout|track|trade|account|wishlist)(\/|$)/;
/** "/Books/Old-Title/?x=1#y" → "/books/old-title"; "" if it is not an on-site path. */
function normalizePath(input) {
    let s = String(input || "").trim();
    if (!s || /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith("//"))
        return "";
    s = s.replace(/[?#].*$/, "");
    if (!s.startsWith("/"))
        s = "/" + s;
    s = s.replace(/\/{2,}/g, "/").replace(/\/+$/, "");
    if (!s)
        return "/";
    try {
        s = decodeURI(s);
    }
    catch { /* keep as typed */ }
    return s.toLowerCase();
}
/** The destination as saved: an on-site path (kept as typed, with query/hash) or an https address. "" if unusable. */
function normalizeTarget(input) {
    const s = String(input || "").trim().slice(0, 500);
    if (!s || /\s/.test(s))
        return "";
    if (/^https:\/\/[^/\s]+/i.test(s))
        return s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith("//"))
        return "";
    return s.startsWith("/") ? s : "/" + s;
}
function isExternalTarget(to) { return /^https:\/\//i.test(to); }
/** Why a redirect can't be saved, in the owner's words; "" when it is fine. `others` = the rest of the list. */
function redirectProblem(item, others) {
    const from = normalizePath(item.from);
    const to = normalizeTarget(item.to);
    if (!from)
        return "The old address must be a path on this shop, like /books/old-title.";
    if (from === "/")
        return "The home page can't be redirected.";
    if (RESERVED.test(from))
        return "That address belongs to the shop itself (checkout, account, admin…) and can't be redirected.";
    if (!to)
        return "The new address must be a path on this shop (/books/new-title) or a full https:// link.";
    if (!isExternalTarget(to) && normalizePath(to) === from)
        return "The old and new address are the same.";
    if (others.some(o => normalizePath(o.from) === from))
        return "That old address already has a redirect.";
    // A loop: following the new address through the existing rules leads back to the old one.
    let at = isExternalTarget(to) ? "" : normalizePath(to);
    for (let i = 0; at && i < exports.MAX_REDIRECT_HOPS + 1; i++) {
        if (at === from)
            return "This would loop back to itself through another redirect.";
        const next = others.find(o => normalizePath(o.from) === at);
        at = next && !isExternalTarget(normalizeTarget(next.to)) ? normalizePath(next.to) : "";
    }
    return "";
}
/** The list as saved: valid, loop-free, unique old addresses, at most MAX_REDIRECTS, old addresses stored normalised. */
function cleanRedirects(list) {
    const out = [];
    for (const raw of Array.isArray(list) ? list : []) {
        if (!raw || typeof raw !== "object")
            continue;
        if (redirectProblem(raw, out))
            continue;
        out.push({ from: normalizePath(raw.from), to: normalizeTarget(raw.to) });
        if (out.length >= exports.MAX_REDIRECTS)
            break;
    }
    return out;
}
/** Where a missing page's address should go, or null. Case, trailing slash and query are ignored on the old address. */
function findRedirect(list, pathname) {
    const here = normalizePath(pathname);
    if (!here || here === "/" || !Array.isArray(list))
        return null;
    const hit = list.find(r => normalizePath(r.from) === here);
    const to = hit ? normalizeTarget(hit.to) : "";
    return to || null;
}
/** Parse a pasted list: one "old, new" (or tab-separated) pair per line; returns usable pairs and the skipped lines. */
function parseRedirectLines(text, existing) {
    const added = [];
    const skipped = [];
    for (const line of String(text || "").split(/\r?\n/)) {
        if (!line.trim())
            continue;
        if (/^\s*(from|old)\b[^/]*[,\t]/i.test(line))
            continue; // header row
        const parts = line.split(/\t|,(?=\s*(?:\/|https:\/\/))/).map(p => p.trim());
        if (parts.length < 2) {
            skipped.push({ line, why: "Needs an old and a new address separated by a comma." });
            continue;
        }
        const why = redirectProblem({ from: parts[0], to: parts[1] }, [...existing, ...added]);
        if (why)
            skipped.push({ line, why });
        else
            added.push({ from: normalizePath(parts[0]), to: normalizeTarget(parts[1]) });
    }
    return { added, skipped };
}
/**
 * The redirect list after an item moved from `oldPath` to `newPath` (a renamed page, a book's new web address), like
 * Shopify's "Create a URL redirect" box: old links forward to the new address, redirects that ended at the old address
 * now end at the new one (no chains), and a redirect away from the new address is dropped (the item lives there now).
 * Null when nothing needs saving.
 */
function redirectsAfterMove(list, oldPath, newPath) {
    const from = normalizePath(oldPath), to = normalizePath(newPath);
    if (!from || !to || from === to || from === "/")
        return null;
    let next = list
        .filter(r => normalizePath(r.from) !== to)
        .map(r => !isExternalTarget(r.to) && normalizePath(r.to) === from ? { ...r, to: newPath } : r)
        .filter(r => isExternalTarget(r.to) || normalizePath(r.from) !== normalizePath(r.to));
    const others = next.filter(r => normalizePath(r.from) !== from);
    const add = { from, to: newPath };
    if (!redirectProblem(add, others))
        next = [...others, add];
    const same = next.length === list.length && next.every((r, i) => r.from === list[i].from && r.to === list[i].to);
    return same ? null : next;
}
