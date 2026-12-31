import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions } from "./assistantActions.js";
import { automaticFooter, lookAt, topBar, INSTAGRAM } from "./assistantSetup.js";
import { findSettings } from "./assistantSite.js";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW } from "./assistantTasks.js";
import { automaticFooterItems } from "../src/app/features/site/footerNavigation";
import { buildNavItems } from "../src/app/features/site/navItems";
import { DEFAULT_SOCIAL } from "../src/app/features/site/constants";

const GONE = new (class FieldDelete {})();
const design = {
  categories: [{ id: "all", name: "PUBLICATIONS" }, { id: "photo", name: "Photobooks" }, { id: "zines", name: "Zines" }],
  heroPage: { sections: [
    { id: "s1", type: "ImageBannerSection", visible: true, settings: { title: "Winter list", body: "New books" } },
    { id: "s2", type: "FAQSection", visible: true, settings: { title: "Questions", items: [{ id: "q1", question: "Do you ship?", answer: "Yes" }, { id: "q2", question: "Returns?", answer: "30 days" }] } },
  ] },
  announcementText: "Free postage in December",
};
const SITE = { design, info: { name: "The press", email: "owner@example.com" }, taxes: { collect: true, rates: [{ country: "Canada", region: "", rate: "5" }, { country: "Canada", region: "Ontario", rate: "13" }] } };
const GENERAL = { name: "General", zones: [
  { id: "ca", name: "Canada", countries: ["CA"], rates: [{ id: "std", name: "Standard", type: "order", base: 12, additional: 0, enabled: true }] },
  { id: "us", name: "United States", countries: ["US"], rates: [{ id: "usa", name: "Tracked", type: "flat", base: 18, additional: 4, enabled: true }] },
] };
const PAGES = { "pages/about": { ...SHOP["pages/about"], showInNav: true }, "pages/press": { title: "Press", slug: "press", status: "published", order: 2, showInFooter: true, body: "<p>x</p>" }, "pages/later": { title: "Later", slug: "later", status: "draft", order: 3, body: "" } };

let db, actions, deps;
const setUp = (seed = {}) => {
  const { "themes/workspace": _draft, ...shop } = SHOP; // This shop has a design of its own; tests that need a draft bring it.
  db = fakeDb({ ...shop, ...PAGES, "settings/website": SITE, "shipping-profiles/general-profile": GENERAL, "shipping-profiles/zines": { ...GENERAL, name: "Zines by letter post", zones: [{ ...GENERAL.zones[0], id: "zca", rates: [{ ...GENERAL.zones[0].rates[0], id: "zstd", base: 4 }] }] }, "media/m1": { name: "shelf.jpg", alt: "The studio shelf", width: 800, height: 600, variants: [{ w: 400, url: "https://example.com/s400.webp" }, { w: 800, url: "https://example.com/s800.webp" }] }, ...seed });
  actions = createAssistantActions({ db, deleted: () => GONE, now: () => NOW });
  deps = { db, get: (ref) => ref.get(), now: NOW };
};
const at = (path) => db.docs[path]?.data;
const site = () => at("settings/website");
const all = () => structuredClone(Object.fromEntries(Object.entries(db.docs).filter(([p]) => !/^(assistantChanges|audit-log)\//.test(p)).map(([p, d]) => [p, d.data])));
const seen = (plan) => plan.changes.filter((l) => !l.quiet).map((l) => [l.label, l.shown.from, l.shown.to]);
/** Without what a save stamps by itself, and without the empty holders a made value leaves behind. */
const bare = (v) => JSON.parse(JSON.stringify(v, (k, x) => (["updatedAt", "rev", "tabId", "action"].includes(k) || (x && typeof x === "object" && !Array.isArray(x) && k && !Object.keys(x).length) ? undefined : x)));
/** Proposes, applies, looks, and proves Undo puts every document back. */
async function there(request, check) {
  const before = all();
  const plan = await actions.propose(request);
  expect(all()).toEqual(before);
  const done = await actions.apply(plan.id);
  expect(done.skipped).toEqual([]);
  await check?.(plan);
  const undone = await actions.undo(plan.id);
  expect(undone.skipped).toEqual([]);
  expect(bare(bare(all()))).toEqual(bare(bare(before)));
  return plan;
}
const setup = (what, steps, more = {}) => ({ action: "site.setup", what, steps, ...more });
const set = (...items) => ({ action: "site.set", items: items.map(([key, value, page]) => ({ key, value, ...(page ? { page } : {}) })) });
const refusal = (request, words) => expect(actions.propose(request)).rejects.toThrow(words);
const orderOf = (list) => list.map((x) => x.id);
beforeEach(() => setUp());

describe("words, colours, switches and settings", () => {
  it("changes a setting, a word, a colour and an email, and Undo puts all back", async () => {
    await there(set(["setting.phone", "416 555 0100"], ["words.cartEmptyPicksAdd", "Pop it in"], ["look.primaryColor", "#1F4D3A"], ["email.brandColor", "#aa0000"]), (plan) => {
      expect(site().location.phone).toBe("416 555 0100");
      expect(site().design.copy.cartEmptyPicksAdd).toBe("Pop it in");
      expect(site().design.primaryColor).toBe("#1f4d3a");
      expect(at("settings/notifications").brand.brandColor).toBe("#aa0000");
      expect(plan.summary).toBe("Change 4 things on the website");
    });
  });
  it("finds words where they stand and changes them there", async () => {
    const { found } = await findSettings(deps, { words: "Winter list" });
    expect(found[0]).toMatchObject({ key: "on.heroPage|s1|title", now: "Winter list" });
    await there(set([found[0].key, "Spring list"]), () => expect(site().design.heroPage.sections[0].settings.title).toBe("Spring list"));
  });
  it("finds the returns policy, and says when a change touches what customers pay", async () => {
    expect((await findSettings(deps, { words: "returns policy" })).found[0].key).toBe("setting.policy.returns");
    expect((await actions.propose(set(["setting.collectTax", false]))).warn).toMatch(/customers pay/);
    expect((await actions.propose(set(["setting.phone", "1"]))).warn).toBeUndefined();
  });
  it("refuses what a control can't hold, and code", async () => {
    await refusal(set(["look.primaryColor", "greenish"]), "colour");
    await refusal(set(["setting.name", ""]), "can't be empty");
    await refusal(set(["setting.nothing", "x"]), "find_setting");
    await refusal(set(["words.cartEmptyPicksAdd", "<script>x</script>"]), "Code can't be added");
    await refusal(set(["email.shipped.body", "Hi {{password}}"]), /can't fill in|nothing called/);
  });
  it("also changes Studio's working copy, and refuses while that holds something else", async () => {
    setUp({ "themes/workspace": { draft: { ...design, primaryColor: "#000000" }, rev: 3 } });
    await refusal(set(["look.primaryColor", "#ffffff"]), "isn't published yet");
    await there(set(["on.heroPage|s1|title", "Spring"]), () => { expect(at("themes/workspace").draft.heroPage.sections[0].settings.title).toBe("Spring"); expect(at("themes/workspace").rev).toBe(4); });
  });
  it("leaves out a line that moved since it was shown", async () => {
    const plan = await actions.propose(set(["setting.phone", "1"], ["setting.city", "Toronto"]));
    await db.collection("settings").doc("website").update({ "location.phone": "2" });
    const done = await actions.apply(plan.id);
    expect(done.skipped).toMatchObject([{ reason: "It has changed since." }]);
    expect(site().location).toEqual({ phone: "2", city: "Toronto" });
  });
  it("waits while a design that ends by itself is on", async () => {
    setUp({ "themeSchedule/t": { status: "live", kind: "campaign", name: "Holiday", endAt: "2026-12-31T05:00:00.000Z" } });
    await refusal(set(["look.primaryColor", "#ffffff"]), "Holiday");
    await actions.propose(set(["setting.phone", "1"]));
  });
});

describe("a page's sections", () => {
  it("adds one filled in, moves, hides and removes, with one Undo", async () => {
    await there(setup("page", [
      { do: "add", section: "FAQSection", set: { title: "Fairs" }, items: [{ question: "Where?", answer: "Montreal" }], first: true },
      { do: "hide", id: "s1" }, { do: "remove", id: "s2" },
    ], { page: "home" }), (plan) => {
      expect(plan.changes.find((l) => l.label === "New section").shown.to).toMatch(/^FAQ\n.*Fairs[^]*\nWhere\? · Montreal$/);
      const now = site().design.heroPage.sections;
      expect(now).toHaveLength(2);
      expect(now[0]).toMatchObject({ type: "FAQSection", settings: { title: "Fairs", items: [{ question: "Where?", answer: "Montreal" }] } });
      expect(now[1].visible).toBe(false);
    });
  });
  it("moves, copies, and changes the items of one", async () => {
    await there(setup("page", [{ do: "move", id: "s2", first: true }], { page: "Home" }), (plan) => { expect(orderOf(site().design.heroPage.sections)).toEqual(["s2", "s1"]); expect(seen(plan)).toEqual([["Order of the page", "Image Banner, FAQ", "FAQ, Image Banner"]]); });
    await there(setup("page", [{ do: "copy", id: "s2" }], { page: "home" }), () => { const s = site().design.heroPage.sections; expect(s).toHaveLength(3); expect(s[2].id).not.toBe("s2"); expect(s[2].settings.items[0].id).not.toBe("q1"); });
    await there(setup("page", [{ do: "change_item", id: "s2", item: "q1", set: { answer: "Everywhere" } }, { do: "remove_item", id: "s2", item: "q2" }, { do: "add_item", id: "s2", set: { question: "Hours?", answer: "By chance" } }], { page: "home" }), () => {
      expect(site().design.heroPage.sections[1].settings.items.map((i) => i.answer)).toEqual(["Everywhere", "By chance"]);
    });
    expect((await actions.propose(setup("page", [{ do: "add_item", id: "s2", set: { question: "Hours?", answer: "By chance" } }], { page: "home" }))).changes[0].shown.to).toBe("Hours? · By chance");
    await there(setup("page", [{ do: "move_item", id: "s2", item: "q2", first: true }], { page: "home" }), () => expect(orderOf(site().design.heroPage.sections[1].settings.items)).toEqual(["q2", "q1"]));
  });
  it("keeps a page's own words when a section goes on it", async () => {
    await there(setup("page", [{ do: "add", section: "NewsletterSection" }], { page: "About" }), () => expect(site().design["page:about"].sections.map((s) => s.type)).toEqual(["NewsletterSection", "PageContentSection"]));
  });
  it("refuses code, unknown sections and fields, naming what there is", async () => {
    await refusal(setup("page", [{ do: "add", section: "CustomHTMLSection" }], { page: "home" }), "Code can't be added");
    await refusal(setup("page", [{ do: "add", section: "Rocket" }], { page: "home" }), "There is");
    await refusal(setup("page", [{ do: "change", id: "s1", set: { wings: 2 } }], { page: "home" }), "It has");
    await refusal(setup("page", [{ do: "fly" }], { page: "home" }), "Look at the page|isn't on Home".split("|")[1]);
    await refusal(setup("page", [{ do: "hide", id: "s1" }], { page: "nowhere" }), "There's no page called");
  });
  it("shows a page as it is", async () => {
    const look = await lookAt(deps, { what: "page", page: "home" });
    expect(look.sections.map((s) => [s.id, s.is])).toEqual([["s1", "ImageBannerSection"], ["s2", "FAQSection"]]);
    expect(look.sections[1].items).toHaveLength(2);
    expect(look.canAdd.join()).not.toContain("CustomHTML");
    expect((await lookAt(deps, { what: "page", words: "FAQ" })).kinds[0].itemFields.map((f) => f.field)).toContain("question");
  });
});

describe("menus", () => {
  it("shows the same top bar and footer as the shop itself", async () => {
    const pages = Object.entries(PAGES).map(([p, d]) => ({ id: p.split("/")[1], ...d }));
    const d = { ...design, categories: [...design.categories, { id: "sub", name: "Riso", parentId: "zines" }], navOrder: ["page:about", "cat:zines"] };
    expect(topBar(d, pages).map((b) => [b.key, b.name])).toEqual(buildNavItems(d.categories, pages, d.navOrder).map((b) => [b.key, b.label]));
    for (const over of [{}, { showFooterArtists: false, showSocialInFooter: false }, { social: { instagram: "https://instagram.com/x" } }, { copy: { footerLinkShop: "Books" } }]) {
      const settings = { ...SITE, design: { ...design, ...over } };
      expect(automaticFooter(settings, pages)).toEqual(automaticFooterItems(settings, pages));
    }
    expect(INSTAGRAM).toBe(DEFAULT_SOCIAL.instagram);
  });
  it("keeps the Shop link and the owner's own links where they are when the menu is one list", async () => {
    site().design.navOneList = true; site().design.navOrder = ["menu:x", "cat:zines", "shop", "page:about"];
    await there(setup("menus", [{ do: "order", menu: "top", ids: ["page:about", "cat:zines"] }]), () => expect(site().design.navOrder.slice(0, 4)).toEqual(["menu:x", "page:about", "shop", "cat:zines"]));
  });
  it("orders the bar, hides and shows, and adds, changes and removes links", async () => {
    await there(setup("menus", [{ do: "order", menu: "top", ids: ["page:about", "cat:zines"] }]), () => expect(site().design.navOrder.slice(0, 2)).toEqual(["page:about", "cat:zines"]));
    await there(setup("menus", [{ do: "hide", id: "cat:zines" }, { do: "show", id: "page:press" }]), () => { expect(site().design.categories[2].showInNav).toBe(false); expect(at("pages/press").showInNav).toBe(true); });
    await there(setup("menus", [{ do: "add_link", menu: "footer", name: "Stockists", to: "/page/press" }]), () => { const f = site().design.menus.footer; expect(f.length).toBeGreaterThan(4); expect(f.at(-1)).toMatchObject({ label: "Stockists", type: "page", value: "press" }); });
    await there(setup("menus", [{ do: "remove_link", id: "footer-artists" }, { do: "change_link", id: "footer-shop", name: "All books", to: "/collections/zines" }]), () => { const f = site().design.menus.footer; expect(orderOf(f)).not.toContain("footer-artists"); expect(f[0]).toMatchObject({ label: "All books", type: "collection", value: "Zines" }); });
    await refusal(setup("menus", [{ do: "show", id: "page:later" }]), "hidden draft");
    await refusal(setup("menus", [{ do: "add_link", name: "X", to: "/page/none" }]), "no page at");
  });
});

describe("messages, collections, order and old links", () => {
  it("adds a message with dates and keeps the one there", async () => {
    await there(setup("announcements", [{ do: "add", text: "Closed until January 4", until: "2027-01-04", first: true }]), () => expect(site().design.announcements.map((a) => a.text)).toEqual(["Closed until January 4", "Free postage in December"]));
    await there(setup("announcements", [{ do: "change", text: "Hello" }]), () => expect(site().design.announcementText).toBe("Hello"));
    await refusal(setup("announcements", [{ do: "add", text: "Old", until: "2026-12-01" }]), "passed");
  });
  it("renames a collection so its books stay in it, nests, orders and removes", async () => {
    await there(setup("collections", [{ do: "change", id: "photo", name: "Photo books", description: "Pictures" }]), () => expect(site().design.categories[1]).toMatchObject({ name: "Photo books", aliases: ["Photobooks"], description: "Pictures" }));
    await there(setup("collections", [{ do: "put_under", id: "zines", under: "photo" }]), () => expect(site().design.categories[2].parentId).toBe("photo"));
    await there(setup("collections", [{ do: "remove", id: "zines" }]), () => expect(site().design.categories).toHaveLength(2));
    await refusal(setup("collections", [{ do: "remove", id: "all" }]), "every book");
    await refusal(setup("collections", [{ do: "change", id: "photo", name: "zines" }]), "already the name");
  });
  it("puts a book first in the shop", async () => {
    await there(setup("book_order", [{ do: "move", id: "tote", first: true }]), async (plan) => { expect((await lookAt(deps, { what: "book_order" })).books[0].id).toBe("tote"); expect(seen(plan)[0][2]).toBe("Number 1"); });
  });
  it("forwards an old link", async () => {
    await there(setup("redirects", [{ do: "add", from: "/products/night-walks", to: "/books/night-walks" }]), () => expect(at("settings/redirects").items).toEqual([{ from: "/products/night-walks", to: "/books/night-walks" }]));
    await refusal(setup("redirects", [{ do: "remove", from: "/x" }]), "no old link");
    // A book named by its id gets the address its page really has; one that isn't there is never saved.
    await there(setup("redirects", [{ do: "add", from: "/old", to: "/books/night" }]), () => expect(at("settings/redirects").items).toEqual([{ from: "/old", to: "/books/night-walks" }]));
    await refusal(setup("redirects", [{ do: "add", from: "/old", to: "/books/nowhere" }]), "no book at that new address");
  });
});

describe("shipping, pickup, taxes and ways to pay", () => {
  it("changes, adds and removes rates, warning about what customers pay", async () => {
    const plan = await there(setup("shipping", [{ do: "change_rate", id: "std", price: 14.5 }, { do: "add_rate", zone: "us", name: "Express", price: 40, days: "2-3 days" }]), () => {
      const [ca, us] = at("shipping-profiles/general-profile").zones;
      expect(ca.rates[0].base).toBe(14.5); expect(us.rates[1]).toMatchObject({ name: "Express", base: 40, deliveryDays: "2-3" });
    });
    expect(plan.warn).toMatch(/customers pay/);
    expect(seen(plan)[0]).toEqual(["Price", "CA$12.00", "CA$14.50"]);
  });
  it("adds a place, a country and a whole set of rates", async () => {
    await there(setup("shipping", [{ do: "add_zone", name: "Europe", countries: ["France", "Germany"], rates: [{ name: "Tracked", price: 30 }] }]), () => expect(at("shipping-profiles/general-profile").zones[2].countries).toEqual(["FR", "DE"]));
    await there(setup("shipping", [{ do: "change_zone", id: "us", addCountries: ["Mexico"] }]), () => expect(at("shipping-profiles/general-profile").zones[1].countries).toEqual(["US", "MX"]));
    await there(setup("shipping", [{ do: "add_rates_set", name: "Heavy books" }]), () => expect(Object.values(all()).filter((d) => d.name === "Heavy books")).toHaveLength(1));
  });
  it("moves the books of a removed set to the general one", async () => {
    setUp({ "books/fog": { ...SHOP["books/fog"], shippingProfileId: "zines" } });
    await there(setup("shipping", [{ do: "remove_rates_set", id: "zines" }]), () => { expect(at("shipping-profiles/zines")).toBeUndefined(); expect(at("books/fog").shippingProfileId).toBe("general-profile"); });
  });
  it("refuses what would stop a sale", async () => {
    await refusal(setup("shipping", [{ do: "remove_rate", id: "std" }]), "nobody there could order");
    await refusal(setup("shipping", [{ do: "change_zone", id: "us", addCountries: ["Canada"] }]), "both");
    await refusal(setup("shipping", [{ do: "change_rate", id: "std", price: -2 }]), "number from 0");
    await refusal(setup("shipping", [{ do: "remove_rates_set", id: "general-profile" }]), "so it stays");
  });
  it("sets up pickup", async () => {
    await there(setup("pickup", [{ do: "add_place", name: "Studio", price: 0, street: "1 Example Street", city: "Toronto", province: "ON", postalCode: "M5V 1A1", hours: "Fridays", instructions: "Ring the bell" }]), () => expect(site().localFulfillment).toMatchObject({ enabled: true, pickupLocations: [{ name: "Studio", address: { city: "Toronto", zip: "M5V 1A1" } }] }));
  });
  it("changes, adds and removes a tax", async () => {
    await there(setup("taxes", [{ do: "set", country: "Canada", region: "Ontario", rate: "14%" }, { do: "set", country: "Canada", region: "Quebec", rate: 14.975 }]), () => expect(site().taxes.rates.map((r) => r.rate)).toEqual(["5", "14", "14.975"]));
    await there(setup("taxes", [{ do: "remove", country: "Canada", region: "Ontario" }]), () => expect(site().taxes.rates).toHaveLength(1));
    await refusal(setup("taxes", [{ do: "set", country: "Canada", rate: 400 }]), /./);
  });
  it("adds a way to pay by hand", async () => {
    await there(setup("hand_payments", [{ do: "add", name: "E-transfer", instructions: "Send it to the shop's email" }]), () => expect(site().payments.manualMethods[0]).toMatchObject({ name: "E-transfer", enabled: true, type: "custom" }));
  });
});

describe("photos", () => {
  it("describes one, puts a library photo on a book first, and on a page", async () => {
    setUp({ "books/fog": { ...SHOP["books/fog"], photos: [{ id: "p1", url: "https://example.com/1.jpg", altText: "" }, { id: "p2", url: "https://example.com/2.jpg", altText: "Back" }] } });
    await there(setup("photos", [{ do: "describe", book: "fog", photo: "p1", words: "The cover" }, { do: "describe", id: "m1", words: "Shelf of zines" }]), () => { expect(at("books/fog").photos[0].altText).toBe("The cover"); expect(at("media/m1").alt).toBe("Shelf of zines"); });
    await there(setup("photos", [{ do: "add_to_book", book: "fog", id: "m1", first: true }]), () => expect(at("books/fog").photos[0]).toMatchObject({ url: "https://example.com/s800.webp", altText: "The studio shelf" }));
    await there(setup("photos", [{ do: "move", book: "fog", photo: "p2", first: true }]), () => expect(orderOf(at("books/fog").photos)).toEqual(["p2", "p1"]));
    await there(set(["on.heroPage|s1|imageUrl", "m1"]), () => expect(site().design.heroPage.sections[0].settings.imageUrl).toBe("https://example.com/s800.webp"));
  });
});

it("every part can be looked at, and says how it is changed", async () => {
  for (const what of ["page", "menus", "announcements", "collections", "book_order", "redirects", "shipping", "pickup", "taxes", "hand_payments", "photos"]) expect((await lookAt(deps, { what })).howToChange).toMatch(/Steps/);
  expect((await lookAt(deps, { what: "secrets" })).error).toMatch(/Look at one of/);
  await refusal(setup("constructor", [{ do: "x" }]), "Say what to change");
});
