// Made-up Google Analytics and BigQuery answers for the admin screenshots, so every Overview widget can be judged full.
// Shapes: Ga4Report in src/app/admin/googleAnalytics.ts and JourneyAnswer in src/app/admin/bigQueryJourneys.ts.
const wave = (i, base, swing) => Math.round(base + swing * Math.sin(i / 3) + ((i * 37) % 11));
const days = (from, to) => { const out = []; for (let t = Date.parse(from); t <= Date.parse(to) && out.length < 800; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10)); return out; };
const STEP_NAMES = ["session_start", "view_item", "add_to_cart", "begin_checkout", "purchase"];
const book = (slug) => `/books/${slug}`;

export function gaAnswer(range, slugs) {
  const [a, b, c, d, e] = [...slugs, "salt-road", "night-ferry", "low-tide", "blue-hour", "winter-ledger"].map(book);
  const cur = days(range.startDate, range.endDate), prev = days(range.prevStartDate, range.prevEndDate), k = Math.max(1, cur.length / 30);
  const n = (x) => Math.round(x * k);
  const visits = (sessions, rate = 0.58) => ({ sessions: n(sessions), engagedSessions: n(sessions * rate), engagementRate: rate, activeUsers: n(sessions * 0.8) });
  const totals = (x) => ({ activeUsers: n(1840 * x), newUsers: n(1390 * x), sessions: n(2310 * x), engagedSessions: n(1350 * x), engagementRate: 0.584, averageSessionDuration: 96 * x, screenPageViews: n(6980 * x), sessionsPerUser: 1.26 });
  const actions = (x) => Object.fromEntries([["scroll", 2140, 1010], ["view_item", 1620, 890], ["add_to_wishlist", 88, 71], ["search", 236, 164], ["add_to_cart", 204, 151], ["click", 142, 118], ["file_download", 12, 11], ["share", 21, 19]].map(([key, ev, people]) => [key, { eventCount: n(ev * x), activeUsers: n(people * x) }]));
  const site = "https://lyricalmyricalbooks.com";
  const report = {
    totals: { current: totals(1), previous: totals(0.86) },
    byDate: { current: cur.map((date, i) => ({ date, activeUsers: wave(i, 58, 18), sessions: wave(i, 74, 22), screenPageViews: wave(i, 226, 60) })), previous: prev.map((date, i) => ({ date, activeUsers: wave(i + 4, 50, 14), sessions: wave(i + 4, 63, 18), screenPageViews: wave(i + 4, 190, 50) })) },
    channels: [["Organic Search", 890, 0.66], ["Direct", 612, 0.51], ["Organic Social", 438, 0.47], ["Email", 214, 0.74], ["Referral", 156, 0.62]].map(([sessionDefaultChannelGroup, s, r]) => ({ sessionDefaultChannelGroup, ...visits(s, r) })),
    sources: [["google", "organic", 812, 0.66], ["(direct)", "(none)", 612, 0.51], ["instagram.com", "referral", 340, 0.46], ["newsletter", "email", 214, 0.74], ["chatgpt.com", "referral", 96, 0.71], ["bing", "organic", 78, 0.6], ["perplexity.ai", "referral", 22, 0.7], ["photobookstore.example", "referral", 64, 0.68]].map(([sessionSource, sessionMedium, s, r]) => ({ sessionSource, sessionMedium, ...visits(s, r) })),
    landing: [["/", 940, 0.55], [a, 412, 0.68], [b, 268, 0.61], ["/artists", 121, 0.57], [c, 98, 0.71], ["/page/about", 64, 0.44]].map(([landingPage, s, r]) => ({ landingPage, ...visits(s, r) })),
    countries: [["Canada", 812], ["United States", 446], ["Italy", 201], ["United Kingdom", 138], ["Germany", 92], ["France", 61], ["Japan", 34]].map(([country, u]) => ({ country, activeUsers: n(u), sessions: n(u * 1.25) })),
    devices: [["mobile", 1090], ["desktop", 690], ["tablet", 60]].map(([deviceCategory, u]) => ({ deviceCategory, activeUsers: n(u), sessions: n(u * 1.25) })),
    pages: [["/", 1980], [a, 940], [b, 612], [c, 388], ["/artists", 301], [d, 244], ["/cart", 198], ["/page/about", 121]].map(([pagePath, v]) => ({ pagePath, screenPageViews: n(v), activeUsers: n(v * 0.7) })),
    visitorType: [{ newVsReturning: "new", activeUsers: n(1390), sessions: n(1480), engagementRate: 0.52 }, { newVsReturning: "returning", activeUsers: n(450), sessions: n(830), engagementRate: 0.71 }],
    campaigns: [["winter-books", "newsletter", "email", 148], ["art-book-fair", "instagram", "social", 96]].map(([sessionCampaignName, sessionSource, sessionMedium, s]) => ({ sessionCampaignName, sessionSource, sessionMedium, ...visits(s, 0.7) })),
    events: { current: { view_item: n(1620), add_to_cart: n(204), begin_checkout: n(92), purchase: n(41) }, previous: { view_item: n(1390), add_to_cart: n(171), begin_checkout: n(80), purchase: n(33) } },
    activeNow: 6,
    pageTime: [["/", 1980, 41], [a, 940, 118], [b, 612, 96], [c, 388, 142], ["/artists", 301, 52], [d, 244, 77], [e, 190, 88], ["/page/about", 121, 64]].map(([pagePath, v, secs]) => ({ pagePath, screenPageViews: n(v), activeUsers: n(v * 0.7), userEngagementDuration: n(v * secs * 0.7) })),
    when: [...Array(7).keys()].flatMap((w) => [...Array(24).keys()].map((h) => { const v = h < 7 ? (h * w) % 3 : Math.round(9 + 8 * Math.sin((h - 9) / 3.2) + (w === 0 || w === 6 ? 5 : 0) + ((h * 7 + w * 5) % 6)); return { dayOfWeek: String(w), hour: String(h).padStart(2, "0"), activeUsers: n(Math.max(0, v)), sessions: n(Math.max(0, v * 1.2)) }; })),
    actions: { current: actions(1), previous: actions(0.84) },
    pageActions: [["/", "scroll", 720], [a, "scroll", 510], [b, "scroll", 260], [c, "scroll", 221], ["/artists", "scroll", 90], [d, "scroll", 84], [a, "add_to_cart", 74], [b, "add_to_cart", 38], [c, "add_to_cart", 41], [d, "add_to_cart", 9]].map(([pagePath, eventName, v]) => ({ pagePath, eventName, eventCount: n(v) })),
    outbound: [["instagram.com", 62], ["torontoartbookfair.example", 31], ["vimeo.com", 22], ["photobookstore.example", 14], ["maps.google.com", 9]].map(([linkDomain, v]) => ({ linkDomain, eventCount: n(v), activeUsers: n(v * 0.8) })),
    realtimePages: [["Lyricalmyrical Books", 3], ["The Hound", 2], ["Artists", 1]].map(([unifiedScreenName, u]) => ({ unifiedScreenName, activeUsers: u, screenPageViews: u * 3 })),
    realtimeMinutes: [...Array(30).keys()].map((minutesAgo) => ({ minutesAgo, activeUsers: (minutesAgo * 7) % 5 })),
    moves: [["", "/", 980], [`${site}/`, a, 402], [`${site}/`, b, 231], [`${site}/`, "/artists", 148], [`${site}${a}`, "/cart", 96], [`${site}${a}`, "/", 121], [`${site}${b}`, "/cart", 44], [`${site}/artists`, c, 71], ["https://www.instagram.com/", a, 162], [`${site}/cart`, "/checkout", 92], [`${site}/`, c, 118], ["https://www.google.com/", b, 140]].map(([pageReferrer, pagePath, v]) => ({ pageReferrer, pagePath, screenPageViews: n(v) })),
    landingPaths: [["/", "Organic Search", 520, 330, 1900, 14], ["/", "Direct", 420, 214, 1240, 11], [a, "Organic Social", 260, 118, 480, 5], [a, "Email", 152, 121, 560, 8], [b, "Organic Search", 268, 163, 610, 3], ["/artists", "Organic Search", 121, 69, 330, 1], [c, "Referral", 98, 70, 270, 2]].map(([landingPage, sessionDefaultChannelGroup, s, g, v, p]) => ({ landingPage, sessionDefaultChannelGroup, sessions: n(s), engagedSessions: n(g), screenPageViews: n(v), ecommercePurchases: n(p) })),
    lists: [["Shop grid", 9200, 910], ["You may also like", 2400, 286], ["Recently viewed", 610, 122], ["Search results", 480, 131], ["New this season", 1800, 97]].map(([itemListName, v, c2]) => ({ itemListName, itemsViewedInList: n(v), itemsClickedInList: n(c2) })),
    deviceSteps: [["mobile", [1090, 520, 74, 28, 9]], ["desktop", [690, 402, 88, 52, 29]], ["tablet", [60, 31, 5, 3, 1]]].flatMap(([deviceCategory, steps]) => ["session_start", "view_item", "add_to_cart", "begin_checkout", "purchase"].map((eventName, i) => ({ deviceCategory, eventName, activeUsers: n(steps[i]) }))),
    newEvents: [["nav_click", 842], ["pdp_interact", 1130], ["page_not_found", 37], ["filter_use", 164], ["view_cart", 318], ["scroll_depth", 2900]].map(([eventName, v]) => ({ eventName, eventCount: n(v) })),
    sourcePages: [["google", [[a, 260], ["/", 214], [b, 168], [c, 70]]], ["(direct)", [["/", 402], ["/artists", 61], [a, 48]]], ["instagram.com", [[a, 160], ["/links", 88], [b, 41]]], ["newsletter", [[a, 118], ["/", 44]]], ["chatgpt.com", [[b, 44], ["/", 21]]], ["photobookstore.example", [[c, 48]]]].flatMap(([sessionSource, rows]) => rows.map(([landingPage, v]) => ({ sessionSource, landingPage, activeUsers: n(v) }))),
    sourceSteps: [["google", [690, 402, 61, 30, 15]], ["(direct)", [520, 260, 48, 27, 13]], ["instagram.com", [290, 150, 11, 4, 1]], ["newsletter", [180, 121, 31, 17, 9]], ["chatgpt.com", [82, 51, 6, 2, 1]]].flatMap(([sessionSource, steps]) => STEP_NAMES.map((eventName, i) => ({ sessionSource, eventName, activeUsers: n(steps[i]) }))),
    countrySteps: [["Canada", [812, 470, 92, 52, 27]], ["United States", [446, 231, 38, 16, 7]], ["Italy", [201, 118, 22, 9, 3]], ["United Kingdom", [138, 66, 9, 3, 0]]].flatMap(([country, steps]) => STEP_NAMES.map((eventName, i) => ({ country, eventName, activeUsers: n(steps[i]) }))),
    firstSources: [["google", 702], ["(direct)", 480], ["instagram.com", 402], ["newsletter", 120], ["chatgpt.com", 74]].map(([firstUserSource, v]) => ({ firstUserSource, activeUsers: n(v) })),
    bookSources: [["google", [310, 140, 90, 40, 22]], ["instagram.com", [180, 36, 12, 70, 9]], ["(direct)", [96, 61, 40, 31, 12]], ["newsletter", [82, 12, 44, 8, 30]], ["photobookstore.example", [0, 0, 31, 0, 4]]].flatMap(([sessionSource, v]) => [a, b, c, d, e].map((pagePath, i) => ({ sessionSource, pagePath, activeUsers: n(v[i]) })).filter((r) => r.activeUsers)),
    lately: Array.from({ length: 57 }, (_, i) => ({ date: new Date(Date.now() - i * 864e5).toISOString().slice(0, 10).replace(/-/g, ""), activeUsers: 50 + (i * 7) % 23 })),
    notFound: [["/shop/old-zine", "https://www.google.com/", 14], ["/collections/sale", "", 9], ["/books/the-hound-2nd", `${site}/artists`, 6], ["/blog", "https://photobookstore.example/", 5], ["/contact-us", "", 3]].map(([pagePath, pageReferrer, v]) => ({ pagePath, pageReferrer, eventCount: n(v) })),
    bagPeeks: [["/", "view_cart", 88], [a, "view_cart", 121], [b, "view_cart", 61], [c, "view_cart", 48], ["/", "begin_checkout", 14], [a, "begin_checkout", 41], [b, "begin_checkout", 13], [c, "begin_checkout", 19]].map(([pagePath, eventName, v]) => ({ pagePath, eventName, eventCount: n(v) })),
    navClicks: [["header", "Shop", 312], ["header", "Artists", 141], ["header", "About", 64], ["footer", "Shipping", 58], ["footer", "Contact", 41], ["footer", "Stockists", 22], ["mobile", "Shop", 131], ["mobile", "Artists", 48], ["mobile", "Track my order", 25]].map(([menu, link, v]) => ({ "customEvent:menu": menu, "customEvent:link_text": link, eventCount: n(v) })),
    pdpActions: [["photo", a, 310], ["photo", b, 164], ["tab", a, 142], ["edition", c, 88], ["zoom", a, 121], ["share", b, 18], ["wishlist", a, 52], ["reviews", c, 41]].map(([action, pagePath, v]) => ({ "customEvent:action": action, pagePath, eventCount: n(v) })),
    pdpTabs: [["details", 88], ["shipping", 61], ["description", 32]].map(([tab, v]) => ({ "customEvent:tab": tab, eventCount: n(v) })),
    filters: [["format", "photobook", 58], ["format", "zine", 31], ["in_stock", "true", 40], ["price", "under-30", 22], ["sort", "newest", 13]].map(([filter, value, v]) => ({ "customEvent:filter": filter, "customEvent:value": value, eventCount: n(v) })),
    scrollDepth: [["/", 1200, 720, 410], [a, 720, 590, 430], [b, 402, 260, 141], [c, 301, 262, 214], ["/artists", 170, 96, 60]].flatMap(([pagePath, ...v]) => [50, 75, 100].map((percent, i) => ({ "customEvent:percent": String(percent), pagePath, eventCount: n(v[i]) }))),
    refusedReports: [],
  };
  return { connected: true, propertyId: "123456789", activeNow: 6, streamIds: ["G-EXAMPLE00"], report };
}

export function journeyAnswer(range, slugs) {
  const [a, b, c] = [...slugs, "salt-road", "night-ferry", "low-tide"].map(book);
  return { connected: true, dataset: "example.analytics_123456789", range, totals: { sessions: 2310, onePage: 980, purchases: 41 }, bytesProcessed: 4e7,
    journeys: [[["/", a], 212, 4], [["/", a, "/cart"], 96, 0], [["/", b], 88, 1], [["/", "/artists", c], 61, 2], [["/", a, "/cart", "/checkout"], 44, 19], [[a, "/"], 41, 0]].map(([steps, sessions, purchases]) => ({ steps, sessions, purchases })),
    exits: [["/", 812, 14, 0], [a, 402, 61, 0], [b, 230, 22, 0], ["/cart", 118, 118, 0], ["/checkout", 63, 63, 41], ["/artists", 58, 2, 0]].map(([path, sessions, hadBag, purchases]) => ({ path, sessions, hadBag, purchases })) };
}

/** What the shop's server answers for the figures, the SEO page and the link page (`action` of createStripeCheckoutSession).
 *  null = never answers. `query`: the switches of shoot.mjs (ga=off, climb=few, seo=fail, stats=none). */
export function shopAnswer(ask, { query = "", slugs = [], books = [] } = {}) {
  const row = (key, clicks, impressions, position) => ({ key, clicks, impressions, ctr: (clicks / impressions) * 100, position });
  const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const google = !/ga=off/.test(query);
  const json = google && ask.action === "ga4Report" ? gaAnswer(ask.range || { startDate: daysAgo(29).slice(0, 10), endDate: daysAgo(0).slice(0, 10), prevStartDate: daysAgo(59).slice(0, 10), prevEndDate: daysAgo(30).slice(0, 10) }, slugs) : google && ask.action === "bigQueryJourneys" ? journeyAnswer({ startDate: ask.startDate, endDate: ask.endDate }, slugs) : ask.action === "backups" ? { backups: [...Array(14).keys()].map((n) => ({ day: daysAgo(n).slice(0, 10), createdAt: daysAgo(n), documents: 1284 - n * 6, complete: n !== 5, downloadable: true, hasExport: true })) } : ask.action !== "searchConsole" ? { connected: false } : { connected: true, site: "example.com", report: {
    totals: { current: row("", 184, 5210, 11.4), previous: row("", 151, 4630, 12.9) },
    queries: [row("lyricalmyrical books", 68, 140, 1.2), row("photobook toronto", 31, 820, 6.1), row("risograph zine", 19, 640, 9.8), row("small press poetry canada", 14, 505, 11.3), row("signed photobook", 9, 310, 14.2), row("artist book shop", 7, 288, 16)], pages: [row("https://example.com/", 96, 1900, 5.4)] } };
  // Climb higher on Google asks with `detail`: which page each search led to, and the days before.
  const climb = /climb=(\w+)/.exec(query)?.[1];
  if (ask.detail && climb === "wait") return null; // never answered
  if (ask.detail && climb === "fail") return { status: 500, json: { error: "Google didn't answer." } };
  if (ask.detail && json.report) {
    const rows = [["italian photobook", 214, 6.2, 9.1, "books/un-fantastico-altrove"], ["photobook publisher toronto", 168, 9, 0, ""], ["canadian photojournalism book", 96, 12.1, 10.8, "books/the-hound"], ["tree planting photobook", 71, 8.3, 13, "books/cream-show"], ["las vegas zine", 44, 5.1, 7.2, "books/injured-zine"]].slice(0, climb === "none" ? 0 : climb === "few" ? 1 : 9);
    json.report.queries = [row("lyricalmyrical books", 68, 140, 1.2), ...rows.map(([words, seen, place]) => row(words, 2, seen, place))];
    json.report.queriesBefore = rows.filter((x) => x[3]).map(([words, seen, , was]) => row(words, 1, seen, was));
    json.report.pageWords = rows.map(([words, impressions, , , page]) => ({ page: `https://example.com/${page}`, words, clicks: 2, impressions }));
  }
  // Promote › SEO: `days` (each day of both periods), `visits` (page by day) and `inspect` (Google's list).
  const seo = /seo=(\w+)/.exec(query)?.[1], at = (p) => `https://lyricalmyricalbooks.com/${p}`, dayOf = (n) => daysAgo(n).slice(0, 10);
  if ((ask.days || ask.op === "inspect") && seo === "wait") return null;
  if ((ask.days || ask.op === "inspect") && seo === "fail") return { status: 500, json: { error: "Google didn't answer." } };
  if (seo === "off") return { json: { connected: false } };
  if (ask.days && json.report) {
    const from = Math.round((Date.now() - Date.parse(ask.range.prevStartDate)) / 864e5), half = (from - 2) / 2;
    json.report.days = Array.from({ length: from - 2 }, (_, i) => { const now = i >= half, k = i % half; return { day: dayOf(from - i), clicks: Math.round((now ? 4.6 + (k / half) * 3.6 : 4) + 1.6 * Math.sin(i * 1.7)), impressions: Math.round((now ? 160 + (k / half) * 60 : 165) + 28 * Math.sin(i * 1.3)) }; });
    json.report.pages = [["", 96, 1900, 5.4], ["books/un-fantastico-altrove", 9, 812, 7.1], ["books/the-hound", 31, 690, 6.2], ["books/cream-show", 17, 402, 8.8], ["books/injured-zine", 12, 344, 9.5], ["books/content-unaware", 8, 288, 12]].map(([p, ...n]) => row(at(p), ...n));
    if (seo === "none") Object.assign(json.report, { days: [], pages: [], queries: [], totals: { current: { clicks: 0, impressions: 0, ctr: 0, position: 0 }, previous: { clicks: 0, impressions: 0, ctr: 0, position: 0 } } });
  }
  if (ask.op === "visits") { json.report = undefined; json.visits = ["books/the-hound", "books/cream-show"].flatMap((p, n) => Array.from({ length: 70 }, (_, i) => ({ day: dayOf(i + 3), page: at(p), clicks: (i < 36 ? 1 : 0) + (i % (3 + n) === 0 ? 1 : 0) })).filter((v) => v.clicks)); }
  if (ask.op === "inspect") { json.report = undefined; json.results = ask.urls.map((url) => (/oltre-il-tempo|archaeology/.test(url) ? { url, verdict: "NEUTRAL", coverageState: "Discovered - currently not indexed" } : { url, verdict: "PASS", coverageState: "Submitted and indexed" })); }
  // Four weeks of the link page (--query=link=on; add stats=none for one nobody has opened yet).
  if (ask.action === "linkPageAdmin") {
    const quiet = /stats=none/.test(query), [a, b] = [books?.[0]?.id || "salt-road", books?.[1]?.id || "winter-ledger"];
    return { json: { days: quiet ? [] : [...Array(28).keys()].map((n) => ({ day: daysAgo(n).slice(0, 10), visits: 9 + (n * 7) % 11, taps: 8, cards: { "top-1": 3, "products-1": 3, "link-1": 1, "signup-1": n % 2, gone: 1 - (n % 2) }, books: { [a]: 2, [b]: 1 } })) } };
  }
  return { json };
}
