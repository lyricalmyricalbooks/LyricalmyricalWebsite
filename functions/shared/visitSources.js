// GENERATED from src/shared/visitSources.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Where a visit came from: one list of sites for the shop (what is saved) and the admin (what is shown). A site is
// matched by its exact address or a subdomain of it, never by a piece of its name: "t.co" found inside "chatgpt.com"
// and "pinterest.com" counted both as Twitter until 2 January 2027. Every shopper downloads this file, so it holds only
// what saving a visit needs; the owner's words for each source are in sourceWords.ts.
Object.defineProperty(exports, "__esModule", { value: true });
exports.mediumOfSource = exports.sourceOfHost = exports.isErrand = exports.tidyHost = void 0;
exports.sourceName = sourceName;
// One site to a line: how they came (Google Analytics' words), its name, then its addresses. A word without a full
// stop is another way to write the name. The first match wins, so Gemini and Gmail stand before Google.
const SITES = `
ai chatgpt openai chatgpt.com chat.openai.com
ai gemini gemini.google.com bard.google.com com.google.android.apps.bard
ai claude claude.ai
ai perplexity perplexity.ai
ai copilot copilot.microsoft.com copilot.com
ai deepseek deepseek.com
ai grok grok.com
ai meta_ai meta.ai
ai mistral chat.mistral.ai
email shop_email
email newsletter
email email gmail outlook mail.google.com com.google.android.gm outlook.live.com outlook.office.com outlook.office365.com mail.yahoo.com mail.aol.com mail.proton.me
social instagram ig instagram.com com.instagram.android
social facebook fb facebook.com fb.com fb.me com.facebook.katana
social messenger messenger.com
social twitter x twitter.com t.co x.com com.twitter.android
social threads threads.net threads.com
social tiktok tiktok.com
social pinterest pinterest.com pinterest.ca pinterest.co.uk pinterest.fr pinterest.it pinterest.de pinterest.es pinterest.jp pin.it com.pinterest
social linkedin linkedin.com lnkd.in com.linkedin.android
social reddit reddit.com redd.it com.reddit.frontpage
social bluesky bsky bsky.app
social youtube youtube.com youtu.be com.google.android.youtube
social whatsapp whatsapp.com wa.me com.whatsapp
social link_page
organic google com.google.android.googlequicksearchbox
organic bing bing.com
organic duckduckgo duckduckgo.com com.duckduckgo.mobile.android
organic yahoo search.yahoo.com yahoo.com
organic ecosia ecosia.org
organic baidu baidu.com
organic yandex yandex.ru yandex.com ya.ru
organic qwant qwant.com
organic startpage startpage.com
organic brave search.brave.com
`.trim().split("\n").map(line => line.split(" "));
/** Google's search page in any country: google.com, google.ca, google.co.uk. Not docs.google.com or sites.google.com. */
const GOOGLE_SEARCH = /^((www|m|news|images|books|shopping)\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/;
/** Paying or signing in leaves the shop for a moment. Coming back is the same visit, not a new one from "Stripe". */
const ERRANDS = ["stripe.com", "paypal.com", "accounts.google.com", "appleid.apple.com", "firebaseapp.com"];
const within = (host, site) => host === site || host.endsWith(`.${site}`);
const tidyHost = (host) => host.trim().toLowerCase().replace(/^www\./, "");
exports.tidyHost = tidyHost;
const knownHost = (host) => SITES.find(([, , ...sites]) => sites.some(s => s.includes(".") && within(host, s)))?.[1] || (GOOGLE_SEARCH.test(host) ? "google" : "");
/** Whether a page that sent the shopper back is only the payment or sign-in step they had left for. */
const isErrand = (host) => ERRANDS.some(h => within((0, exports.tidyHost)(host), h));
exports.isErrand = isErrand;
/** The short name saved for the site a visit came from: "instagram", "chatgpt", or the site's own address. */
const sourceOfHost = (host) => knownHost((0, exports.tidyHost)(host)) || (0, exports.tidyHost)(host);
exports.sourceOfHost = sourceOfHost;
/**
 * One name for the ways a source can be written: a tag someone typed ("IG"), a full address ("chatgpt.com", as ChatGPT
 * tags its own links) or the way a daily count stores it ("linkedin com", because its keys can't hold a full stop).
 */
function sourceName(written) {
    const text = String(written ?? "").trim().toLowerCase();
    if (text === "(direct)")
        return "direct";
    return SITES.find(([, ...names]) => names.includes(text))?.[1] || knownHost((0, exports.tidyHost)(text.replace(/ /g, "."))) || text;
}
/** How they came, in the words Google Analytics uses. "" when the name says nothing about it. */
const mediumOfSource = (name) => SITES.find(s => s[1] === name)?.[0] || "";
exports.mediumOfSource = mediumOfSource;
