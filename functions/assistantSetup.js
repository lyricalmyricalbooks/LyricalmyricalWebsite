// The parts of the website that are put together rather than set: the sections of a page, the menus, the messages at the
// top, the collections, the order of the books, old links, shipping, pickup, taxes, ways to pay by hand, and the photos'
// descriptions. (Plan approved 23 December 2026, steps 5 and 6; docs/agent-notes/assistant.md.)
//
//   lookAt(ctx, { what, page?, words? })      how it is now, each part with its id, and how to change it
//   "site.setup"  { what, page?, steps: [{ do, … }] }     all the steps or none
//
// Every step ends as one line per thing changed (assistantPaths.js), so all of it can be undone.
"use strict";
const { SITE, plain, readPath } = require("./assistantPaths");
const { planning, designFree, pageNamed, pathOfPage, kindOf, controlsOf, setControl, showIn, photoFor, linkFor, bookIds, catalog, fold, short, PAYS } = require("./assistantSite");
const { collectionsOf, pageWords } = require("./assistantRecords");
const { cleanTaxRate, taxRateProblem } = require("./shared/taxRatesEdit");
const { normalizePath, normalizeTarget, redirectProblem, MAX_REDIRECTS } = require("./shared/redirects");
const { validateLocalFulfillment } = require("./shared/localFulfillment");
const { CONTINENTS, describeZoneGeography, findCountry } = require("./shared/shippingZones");
const { RATE_TYPES, describeRateConditions, describeRatePrice, rateIssues } = require("./shared/shippingRates");
const { shopDate } = require("./shared/preorder");

const REDIRECTS = "settings/redirects", GENERAL = "general-profile", MAX_STEPS = 30, MAX_BOOK_PHOTOS = 10;
const list = (value) => (Array.isArray(value) ? value : []);
const words = (value, max) => String(value ?? "").trim().slice(0, max);
const ID = /^[\w-]{1,128}$/;

/** A number of the owner's, or a refusal. Blank = nothing set. */
function number(refuse, value, name, { least = 0, most = 100000, whole = false } = {}) {
  if (value === null || value === "") return null;
  const n = Number(String(value).replace(/[$,\s]|CA/g, ""));
  if (!Number.isFinite(n) || n < least || n > most || (whole && !Number.isInteger(n))) refuse(`${name} takes a number from ${least} to ${most}.`);
  return Math.round(n * 100) / 100;
}
function dayOf(refuse, value) {
  const said = words(value, 10);
  if (said && (!/^\d{4}-\d{2}-\d{2}$/.test(said) || Number.isNaN(Date.parse(said)))) refuse("Give dates as year-month-day.");
  return said;
}
/** Where in a list something goes: `first`, `last`, `after: id`, `before: id`. undefined = not said. */
function placeIn(refuse, ids, step) {
  if (step.first === true || step.place === "first") return 0;
  if (step.last === true || step.place === "last") return ids.length;
  const by = step.after ?? step.before;
  if (by === undefined) return undefined;
  const at = ids.indexOf(String(by));
  if (at < 0) refuse(`${short(by, 60)} isn't in that list.`);
  return step.after === undefined ? at : at + 1;
}
/** The ids with one moved, or the whole order the owner gave with anything it left out kept at the end. */
function reorder(refuse, ids, step) {
  if (Array.isArray(step.ids)) {
    const wanted = step.ids.map(String), odd = wanted.find((id) => !ids.includes(id));
    if (odd) refuse(`${short(odd, 60)} isn't in that list.`);
    return [...new Set([...wanted, ...ids])];
  }
  const id = String(step.id || ""), rest = ids.filter((i) => i !== id);
  if (rest.length === ids.length) refuse(`${short(id, 60) || "That"} isn't in that list.`);
  const to = placeIn(refuse, rest, step);
  if (to === undefined) refuse("Say where it goes: first, last, or after which one.");
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}

// ── The sections of a page ──────────────────────────────────────────────────────────────────────────────────────
const CODE = "CustomHTMLSection";
const sectionName = (s) => s.label || kindOf(s.type)?.label || "Section";
const shown = (record, fields) => Object.fromEntries(fields.filter((f) => record?.[f.key] !== undefined && record[f.key] !== "" && record[f.key] !== null && !Array.isArray(record[f.key])).map((f) => [f.key, short(f.kind === "richtext" ? pageWords(record[f.key]) : showIn(f, record[f.key]), 240)]));
/** What something new says, for the owner to read before it is there: its words and photos, not its settings. */
const reads = (record, fields) => Object.values(shown(record, fields.filter((f) => ["text", "textarea", "richtext", "image"].includes(f.kind)))).join(" · ");
function readNew(lines) {
  for (const line of lines) {
    if (line.quiet || line.from !== null || !plain(line.to)) continue;
    const kind = kindOf(line.to.type);
    if (line.label === "New section" && kind) {
      const items = kind.items ? list(line.to.settings?.[kind.items.key]).map((item) => reads(item, kind.items.fields)) : [];
      line.shown.to = short([sectionName(line.to), reads(line.to.settings, kind.fields), ...items].filter(Boolean).join("\n"), 1500);
    } else if (line.itemOf) { line.shown.to = short(reads(line.to, kindOf(line.itemOf).items.fields) || "Nothing in it yet", 1500); delete line.itemOf; }
  }
}
const page = {
  how: `Steps: {do:"add", section:type, set:{field:value}, items:[{field:value}], after|before:id or first:true} · {do:"change", id, set:{…}} · {do:"move", id, after|before:id, or first|last:true} · {do:"hide"|"show"|"remove"|"copy", id} · {do:"add_item", id, set:{…}} · {do:"change_item"|"remove_item"|"move_item", id, item, set:{…}}. To see every field a kind of section has, look_at with words: its name.`,
  async look(ctx, { page: said, words: about }) {
    if (about) {
      const wanted = fold(about), kinds = catalog.sections.filter((s) => s.type !== CODE && (fold(`${s.label} ${s.type}`).includes(wanted) || wanted.includes(fold(s.label))));
      const list_ = (fields) => fields.map((f) => ({ field: f.key, what: f.label, ...(f.options ? { choices: f.options.slice(0, 30).map(([, l]) => l) } : f.min !== undefined ? { from: f.min, to: f.max } : { takes: f.kind }) }));
      if (kinds.length) return { kinds: kinds.slice(0, 4).map((s) => ({ section: s.type, name: s.label, about: s.about, fields: list_(s.fields), ...(s.items ? { itemFields: list_(s.items.fields) } : {}) })), alsoEverySection: list_(catalog.sectionLook).map((f) => f.field) };
    }
    if (!said) return { pages: [...catalog.pages, ...catalog.everyPage].map((p) => p.label), note: "Say which page." };
    const where = await pageNamed(ctx, said, { groups: true });
    const doc = await ctx.open(SITE), sections = list(readPath(doc, pathOfPage(where)));
    return {
      page: where.name,
      sections: sections.map((s, i) => {
        const kind = kindOf(s.type), items = kind?.items && s.settings?.[kind.items.key];
        return { id: s.id || `legacy-section-${i}`, is: s.type, name: sectionName(s), ...(s.visible === false ? { hidden: true } : {}), says: shown(s.settings, kind?.fields || []), ...(list(items).length ? { items: items.slice(0, 20).map((item, n) => ({ item: item.id || `legacy-section-${n}`, ...shown(item, kind.items.fields) })) } : {}) };
      }),
      canAdd: catalog.sections.filter((s) => s.type !== CODE && (!s.onlyFor || s.onlyFor === where.id)).map((s) => `${s.type} (${s.label})`),
    };
  },
  async plan(ctx, paper, steps, { page: said }) {
    const { refuse, newId } = ctx;
    const where = await pageNamed(ctx, said || "", { groups: true });
    const base = pathOfPage(where), doc = await paper.open(SITE), product = where.name;
    const own = plain(doc.design?.[where.id]) ? doc.design[where.id] : {};
    if (!where.everyPage && !Array.isArray(own.sections) && (Array.isArray(own.homepageSections) || (where.id === "heroPage" && Array.isArray(doc.design?.homepageSections)))) refuse(`${where.name} was made a long time ago. Open it in Studio and publish it once, then ask again.`);
    const all = () => list(readPath(doc, base));
    const find = (id) => { const found = readPath(doc, [...base, `#${id}`]); if (!found) refuse(`That section isn't on ${where.name}. Look at the page first.`); return found; };
    const fill = async (path, controls, set, about) => {
      for (const [key, value] of Object.entries(plain(set) ? set : {})) {
        const control = controls.find((f) => f.key === key);
        if (!control) refuse(`${about} has no ${short(key, 40)}. It has ${controls.map((f) => f.key).join(", ")}.`);
        await setControl(ctx, paper, { ...control, at: SITE }, value, { path: [...path, key], product: `${product}: ${about}` });
      }
    };
    const itemsOf = (section) => kindOf(section.type)?.items || refuse(`${sectionName(section)} has no list of items.`);
    const addItem = async (id, section, set) => {
      const kind = itemsOf(section), item = { ...structuredClone(kind.defaults || {}), id: newId(), ...(kind.type && !kind.defaults?.type ? { type: kind.type } : {}) };
      const path = [...base, `#${id}`, "settings", kind.key];
      paper.set(SITE, [...path, `#${item.id}`], item, { label: kind.label || "Item", product: `${product}: ${sectionName(section)}` });
      const line = paper.lines.at(-1);
      if (line.to?.id === item.id) line.itemOf = section.type;
      await fill([...path, `#${item.id}`], kind.fields, set, kind.label || "Item");
    };
    const place = async (entry, step) => {
      // A page of its own words shows them last by themselves: they become a section, so this one can stand above them.
      if (where.custom && !all().some((s) => s.type === "PageContentSection") && entry.type !== "PageContentSection") {
        const text = { id: newId(), type: "PageContentSection", visible: true, settings: structuredClone(kindOf("PageContentSection").defaults || {}) };
        paper.set(SITE, [...base, `#${text.id}`], text, { label: "Page content", product, quiet: true });
        if (placeIn(refuse, all().map((s) => s.id), step) === undefined) step = { before: text.id };
      }
      const at = placeIn(refuse, all().map((s, i) => s.id || `legacy-section-${i}`), step) ?? all().length;
      paper.set(SITE, [...base, `#${entry.id}`], entry, { label: "New section", product, place: at, show: () => sectionName(entry) });
    };
    for (const step of steps) {
      const id = String(step.id || "");
      if (step.do === "add") {
        const kind = catalog.sections.find((s) => s.type === step.section || fold(s.label) === fold(step.section));
        if (!kind) refuse(`There's no section called ${short(step.section, 60)}. There is ${catalog.sections.filter((s) => s.type !== CODE).map((s) => s.label).join(", ")}.`);
        if (kind.type === CODE) refuse("Code can't be added here. Paste it by hand in Studio.");
        if (kind.onlyFor && kind.onlyFor !== where.id) refuse(`${kind.label} only works on ${catalog.pages.find((p) => p.id === kind.onlyFor)?.label || "another page"}.`);
        const entry = { id: newId(), type: kind.type, visible: true, settings: structuredClone(kind.defaults || {}) };
        // The example items a new section starts with are for the owner to type over: the AI's own take their place.
        const given = list(step.items).filter(plain);
        if (kind.items) entry.settings[kind.items.key] = given.length ? [] : list(entry.settings[kind.items.key]).map((item) => ({ ...item, id: newId() }));
        await place(entry, step);
        await fill([...base, `#${entry.id}`, "settings"], controlsOf(kind.type), step.set, kind.label);
        for (const item of given.slice(0, 30)) await addItem(entry.id, entry, item);
        continue;
      }
      const section = find(id), path = [...base, `#${id}`], name = sectionName(section);
      if (step.do === "change") {
        if (step.name !== undefined) paper.set(SITE, [...path, "label"], words(step.name, 80) || null, { label: "Your name for it", product: `${product}: ${name}` });
        await fill([...path, "settings"], controlsOf(section.type), step.set, name);
      } else if (step.do === "hide" || step.do === "show") {
        paper.set(SITE, [...path, "visible"], step.do === "show", { label: name, product, from: section.visible === false ? "Hidden" : "Shown", show: (v) => (v === false ? "Hidden" : "Shown") });
      } else if (step.do === "remove") {
        paper.set(SITE, path, null, { label: name, product, from: "On the page" });
      } else if (step.do === "copy") {
        const entry = { ...structuredClone(section), id: newId() };
        for (const [key, value] of Object.entries(entry.settings || {})) if (Array.isArray(value) && value.length && value.every((v) => plain(v) && "id" in v)) entry.settings[key] = value.map((v) => ({ ...v, id: newId() }));
        await place(entry, step.after || step.before || step.first || step.last ? step : { after: id });
      } else if (step.do === "move") {
        moved(ctx, paper, SITE, base, all().map((s, i) => s.id || `legacy-section-${i}`), step, { label: "Order of the page", product, nameOf: (one) => sectionName(find(one)) });
      } else if (step.do === "add_item") await addItem(id, section, step.set);
      else if (["change_item", "remove_item", "move_item"].includes(step.do)) {
        const kind = itemsOf(section), items = [...path, "settings", kind.key], one = [...items, `#${step.item}`], item = readPath(doc, one);
        if (!item) refuse("That item isn't there. Look at the page first.");
        const about = `${product}: ${name}`;
        if (step.do === "change_item") await fill(one, kind.fields, step.set, name);
        else if (step.do === "remove_item") paper.set(SITE, one, null, { label: Object.values(shown(item, kind.fields))[0] || kind.label || "Item", product: about, from: "On the page" });
        else moved(ctx, paper, SITE, items, list(readPath(doc, items)).map((x, i) => x.id || `legacy-section-${i}`), { ...step, id: step.item }, { label: "Order", product: about, nameOf: (x) => Object.values(shown(readPath(doc, [...items, `#${x}`]), kind.fields))[0] || "Item" });
      } else refuse(`A page can't do “${short(step.do, 40)}”. ${page.how}`);
    }
    readNew(paper.lines);
    return designFree(ctx);
  },
  title: async (ctx, { page: said }) => (await pageNamed(ctx, said, { groups: true })).name,
};
/** The order of a list, as one line that reads as names. */
function moved({ refuse }, paper, at, path, ids, step, { label, product, nameOf }) {
  const next = reorder(refuse, ids, step), names = (all) => all.map((id) => short(nameOf(id), 40)).join(", ");
  paper.set(at, [...path, "@order"], next, { label, product, from: names(ids), show: names });
}

// ── The menus ───────────────────────────────────────────────────────────────────────────────────────────────────
const copyOf = (design, key) => design?.copy?.[key] ?? design?.[key] ?? catalog.words.find((w) => w.key === key)?.value ?? "";
const INSTAGRAM = "https://www.instagram.com/lyricalmyricalbooks"; // features/site/constants.ts DEFAULT_SOCIAL (assistantSetup.test.js)
/** What the footer shows by itself while no link of its own was ever chosen (features/site/footerNavigation.ts). */
function automaticFooter(settings, pages) {
  const d = settings.design || {}, inFooter = pages.filter((p) => p.status === "published" && (p.showInNav || p.showInFooter));
  const instagram = (d.social ?? { instagram: INSTAGRAM }).instagram;
  return [
    { id: "footer-shop", label: copyOf(d, "footerLinkShop"), type: "home", footerGroup: "explore" },
    ...(d.showFooterArtists !== false ? [{ id: "footer-artists", label: copyOf(d, "footerLinkArtists"), type: "url", value: "/artists", footerGroup: "explore" }] : []),
    { id: "footer-track", label: copyOf(d, "footerLinkTrack"), type: "url", value: "/track", footerGroup: "connect" },
    ...(d.showFooterBookshops !== false ? [{ id: "footer-trade", label: copyOf(d, "footerLinkTrade"), type: "url", value: "/trade", footerGroup: "connect" }] : []),
    ...inFooter.map((p) => ({ id: `footer-page-${p.id}`, label: p.title, type: "page", value: p.slug })),
    ...(d.showSocialInFooter !== false && instagram ? [{ id: "footer-instagram", label: copyOf(d, "footerLinkInstagram"), type: "url", value: instagram, footerGroup: "connect" }] : []),
    ...(!inFooter.some((p) => /^(contact|contact-us)$/i.test(p.slug)) && settings.info?.email ? [{ id: "footer-contact", label: copyOf(d, "footerLinkContact"), type: "url", value: `mailto:${settings.info.email}`, footerGroup: "connect" }] : []),
  ];
}
const FOOTER_WORDS = { "footer-shop": "footerLinkShop", "footer-artists": "footerLinkArtists", "footer-track": "footerLinkTrack", "footer-trade": "footerLinkTrade", "footer-instagram": "footerLinkInstagram", "footer-contact": "footerLinkContact" };
/** In a footer with groups of the owner's own, a link the shop makes keeps no words of its own unless the owner typed some. */
const byItself = (design, item) => Array.isArray(design?.footerGroups) && (item.id in FOOTER_WORDS || /^footer-(page|collection)-/.test(item.id));
const footerName = (design, item, pages) => (byItself(design, item) && FOOTER_WORDS[item.id] ? copyOf(design, FOOTER_WORDS[item.id]) : item.label)
  || pages.find((p) => item.id === `footer-page-${p.id}`)?.title || list(design?.categories).find((c) => item.id === `footer-collection-${c?.id}`)?.name || "";
const pagesOf = async ({ db, get }) => (await get(db.collection("pages").limit(200))).docs.map((d) => ({ id: d.id, ...d.data() }));
const slugOf = (name) => fold(name).replace(/ /g, "-");
const linkSays = (item) => (item.type === "home" ? "the home page" : item.type === "page" ? `/page/${item.value}` : item.type === "collection" ? `/collections/${slugOf(item.value)}` : item.value || "nowhere");
/** The top bar as shoppers see it (features/site/navItems.ts): collections and pages in one order. */
function topBar(design, pages) {
  const cats = list(design?.categories).filter(plain), parent = (c) => cats.some((p) => p.id === c.parentId && p.id !== c.id && !cats.some((g) => g.id === p.parentId));
  const items = [
    ...cats.filter((c) => c.showInNav !== false && !parent(c)).map((c) => ({ key: `cat:${c.id}`, name: c.name, under: cats.filter((k) => k.parentId === c.id && k.showInNav !== false).map((k) => k.name) })),
    ...[...pages].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).filter((p) => p.showInNav && p.status === "published").map((p) => ({ key: `page:${p.id}`, name: p.title })),
  ];
  const order = list(design?.navOrder), rank = (k) => { const n = order.indexOf(k); return n < 0 ? 1e9 : n; };
  return order.length ? [...items].sort((a, b) => rank(a.key) - rank(b.key)) : items;
}
/** The bar's new order inside the whole menu's (`navOneList`, navItems.ts): the Shop link and the owner's own links keep their places. */
function intoWholeOrder(design, next) {
  const order = list(design?.navOrder);
  if (design?.navOneList !== true) return next;
  const moved = next.filter((k) => order.includes(k));
  let n = 0;
  return [...order.map((k) => (next.includes(k) ? moved[n++] : k)), ...next.filter((k) => !order.includes(k))];
}
const menus = {
  how: `Steps: {do:"order", menu:"top"|"extra"|"footer", ids:[first…]} · {do:"show"|"hide", id:"cat:…"|"page:…"|a link's id, menu:"footer" for a page's footer link} · {do:"add_link", menu:"extra"|"footer", name, to:"/page/about", under:id, after|before:id} · {do:"change_link", id, name, to} · {do:"remove_link", id}. The top bar is made of collections and pages; a collection goes under another with look_at collections. Extra links stand beside it.`,
  async look(ctx) {
    const doc = await ctx.open(SITE), d = doc.design || {}, pages = await pagesOf(ctx);
    const one = (item) => ({ id: item.id, name: footerName(d, item, pages), goesTo: linkSays(item), ...(item.hidden ? { hidden: true } : {}), ...(list(item.children).length ? { under: item.children.map(one) } : {}) });
    const top = topBar(d, pages), footer = list(d.menus?.footer);
    return {
      topBar: top.map(({ key, name, under }) => ({ id: key, name, ...(under?.length ? { under } : {}) })),
      notInTopBar: [...list(d.categories).filter((c) => plain(c) && c.showInNav === false).map((c) => ({ id: `cat:${c.id}`, name: c.name })), ...pages.filter((p) => p.status === "published" && !p.showInNav).map((p) => ({ id: `page:${p.id}`, name: p.title }))],
      extraLinksBesideIt: list(d.menus?.header).map(one), footer: (footer.length ? footer : automaticFooter(doc, pages)).map(one),
    };
  },
  async plan(ctx, paper, steps) {
    const { refuse, newId } = ctx;
    const doc = await paper.open(SITE), pages = await pagesOf(ctx);
    const design = () => doc.design || {};
    const NAME = { header: "Extra links in the top menu", footer: "Footer links" };
    const pathOf = (menu) => ["design", "menus", menu];
    /** The footer's own links, starting from what it shows by itself so nothing disappears. */
    const open = (menu) => { if (menu === "footer" && !list(readPath(doc, pathOf(menu))).length) paper.set(SITE, pathOf(menu), automaticFooter(doc, pages), { label: NAME.footer, product: "Footer", quiet: true }); return list(readPath(doc, pathOf(menu))); };
    const where = (id) => {
      for (const menu of ["header", "footer"]) for (const item of open(menu)) {
        if (item.id === id) return { menu, path: [...pathOf(menu), `#${id}`], item: { ...item, label: footerName(design(), item, pages) } };
        const child = list(item.children).find((c) => c.id === id);
        if (child) return { menu, path: [...pathOf(menu), `#${item.id}`, "children", `#${id}`], item: child };
      }
      return refuse("That link isn't in a menu. Look at the menus first.");
    };
    const target = (to) => {
      const said = linkFor(ctx, to), own = /^\/page\/([^/?#]+)$/.exec(said), shelf = /^\/collections\/([^/?#]+)$/.exec(said);
      if (said === "/") return { type: "home", value: "" };
      if (own) return pages.some((p) => p.slug === own[1]) ? { type: "page", value: own[1] } : refuse(`There's no page at ${said}.`);
      if (shelf) { const c = collectionsOf(doc).find((k) => slugOf(k.name) === shelf[1]); return c ? { type: "collection", value: c.name } : refuse(`There's no collection at ${said}.`); }
      return { type: "url", value: said };
    };
    for (const step of steps) {
      const id = String(step.id || ""), menu = step.menu === "footer" ? "footer" : "header";
      if (step.do === "order" && step.menu !== "footer" && step.menu !== "extra") {
        const bar = topBar(design(), pages), name = (k) => bar.find((b) => b.key === k)?.name || k, names = (all) => all.map(name).join(", ");
        paper.set(SITE, ["design", "navOrder"], intoWholeOrder(design(), reorder(refuse, bar.map((b) => b.key), step)), { label: "Order", product: "Top menu", from: names(bar.map((b) => b.key)), show: (all) => names(all.filter((k) => bar.some((b) => b.key === k))) });
      } else if (step.do === "order") {
        const items = open(menu);
        moved(ctx, paper, SITE, pathOf(menu), items.map((i) => i.id), step, { label: "Order", product: NAME[menu], nameOf: (x) => { const i = items.find((one) => one.id === x); return i ? footerName(design(), i, pages) : ""; } });
      } else if (step.do === "show" || step.do === "hide") {
        const on = step.do === "show", say = (v) => (v ? "Shown" : "Hidden");
        const [, kind, key] = /^(cat|page):(.+)$/.exec(id) || [];
        if (kind === "cat") {
          const c = readPath(doc, ["design", "categories", `#${key}`]);
          if (!c) refuse("There's no such collection. Look at the menus first.");
          paper.set(SITE, ["design", "categories", `#${key}`, "showInNav"], on, { label: c.name, product: "Top menu", from: say(c.showInNav !== false), show: say });
        } else if (kind === "page") {
          const own = pages.find((p) => p.id === key), field = step.menu === "footer" ? "showInFooter" : "showInNav";
          if (!own) refuse("There's no such page. Look at the menus first.");
          if (on && own.status !== "published") refuse(`${own.title} is still a hidden draft. Publish it in Studio, under Pages, first.`);
          await paper.open(`pages/${key}`);
          paper.set(`pages/${key}`, [field], on, { label: own.title, product: step.menu === "footer" ? "Footer" : "Top menu", from: say(own[field] === true), show: say });
        } else {
          const found = where(id);
          paper.set(SITE, [...found.path, "hidden"], on ? null : true, { label: found.item.label, product: NAME[found.menu], from: say(!found.item.hidden), show: () => say(on) });
        }
      } else if (step.do === "add_link") {
        const name = words(step.name, 80);
        if (!name) refuse("Give the link's name.");
        const holder = step.under ? where(String(step.under)) : null, path = holder ? [...holder.path, "children"] : pathOf(menu);
        const items = holder ? list(holder.item.children) : open(menu);
        const link = { id: newId(), label: name, ...target(step.to) };
        paper.set(SITE, [...path, `#${link.id}`], link, { label: "New link", product: holder ? `${NAME[holder.menu]}, under ${holder.item.label}` : NAME[menu], place: placeIn(refuse, items.map((i) => i.id), step) ?? items.length, show: (v) => `${v.label} (${linkSays(v)})` });
      } else if (step.do === "change_link") {
        const found = where(id), product = `${NAME[found.menu]}: ${found.item.label}`, auto = byItself(design(), found.item);
        if (auto && step.to !== undefined) refuse(`${found.item.label} always goes to ${linkSays(found.item)}. Hide it and add a new link instead.`);
        if (step.name !== undefined) paper.set(SITE, auto && FOOTER_WORDS[found.item.id] ? ["design", "copy", FOOTER_WORDS[found.item.id]] : [...found.path, "label"], words(step.name, 80) || refuse("Give the link's name."), { label: "Name", product });
        if (step.to !== undefined) {
          const to = target(step.to), before = linkSays(found.item);
          paper.set(SITE, [...found.path, "type"], to.type, { label: "Goes to", product, quiet: true });
          if (!paper.set(SITE, [...found.path, "value"], to.value, { label: "Goes to", product, from: before, show: () => linkSays(to) })) paper.show("Goes to", product, before, linkSays(to));
        }
      } else if (step.do === "remove_link") {
        const found = where(id);
        // One the shop makes would come straight back: it is put aside instead.
        if (byItself(design(), found.item)) paper.set(SITE, [...found.path, "hidden"], true, { label: found.item.label, product: NAME[found.menu], from: "Shown", show: () => "Hidden" });
        else paper.set(SITE, found.path, null, { label: found.item.label, product: NAME[found.menu], from: linkSays(found.item) });
      } else refuse(`The menus can't do “${short(step.do, 40)}”. ${menus.how}`);
    }
    return designFree(ctx);
  },
  title: () => "the menus",
};

// ── The messages at the very top ────────────────────────────────────────────────────────────────────────────────
const announcements = {
  how: `Steps: {do:"add", text, link, from:"YYYY-MM-DD", until:"YYYY-MM-DD", first:true} · {do:"change", id, text, link, from, until} · {do:"remove", id} · {do:"order", ids:[…]} · {do:"show_bar"|"hide_bar"}. Several take turns. from and until are the first and last day it shows.`,
  async look(ctx) {
    const d = (await ctx.open(SITE)).design || {}, own = list(d.announcements), today = shopDate(ctx.now);
    return { barShown: d.showAnnouncement !== false, messages: own.map((a) => ({ id: a.id, text: a.text, ...(a.link ? { link: a.link } : {}), ...(a.from ? { from: a.from } : {}), ...(a.until ? { until: a.until } : {}), showsToday: (!a.from || a.from <= today) && (!a.until || a.until >= today) })), ...(own.length ? {} : { oneMessage: d.announcementText || "" }) };
  },
  async plan(ctx, paper, steps) {
    const { refuse, newId, now } = ctx;
    const doc = await paper.open(SITE), path = ["design", "announcements"], product = "Message at the top";
    const says = (a) => [a.text, a.link ? `goes to ${a.link}` : "", a.from ? `from ${a.from}` : "", a.until ? `until ${a.until}` : ""].filter(Boolean).join(" · ");
    const dates = (a) => { if (a.from && a.until && a.until < a.from) refuse("The last day is before the first."); if (a.until && a.until < shopDate(now)) refuse("That last day has passed."); };
    for (const step of steps) {
      const items = list(readPath(doc, path)), id = String(step.id || "");
      const text = step.text === undefined ? undefined : words(step.text, 300), link = step.link === undefined ? undefined : step.link ? linkFor(ctx, step.link) : null;
      const days = Object.fromEntries(["from", "until"].filter((k) => step[k] !== undefined).map((k) => [k, dayOf(refuse, step[k]) || null]));
      if (step.do === "add") {
        if (!text) refuse("Give the words of the message.");
        // The bar's single older message would stop showing once there is a list: it becomes the list's first.
        const older = words(doc.design?.announcementText, 300);
        if (!items.length && older && !step.instead) { const kept = { id: newId(), text: older }; paper.set(SITE, [...path, `#${kept.id}`], kept, { label: "The message there now", product, quiet: true }); }
        const made = Object.fromEntries(Object.entries({ id: newId(), text, link, ...days }).filter(([, v]) => v));
        dates(made);
        paper.set(SITE, [...path, `#${made.id}`], made, { label: "New message", product, place: placeIn(refuse, list(readPath(doc, path)).map((a) => a.id), step) ?? list(readPath(doc, path)).length, show: says });
        if (doc.design?.showAnnouncement === false) paper.set(SITE, ["design", "showAnnouncement"], true, { label: "Bar at the top", product, from: "Hidden", show: () => "Shown" });
      } else if (step.do === "change") {
        if (!items.length && !id && text) { paper.set(SITE, ["design", "announcementText"], text, { label: "Message", product }); continue; }
        const found = items.find((a) => a.id === id) || refuse("That message isn't there. Look at them first.");
        dates({ ...found, ...days });
        for (const [field, value, label] of [["text", text === "" ? refuse("Give the words of the message.") : text, "Message"], ["link", link, "Goes to"], ["from", days.from, "First day"], ["until", days.until, "Last day"]]) if (value !== undefined) paper.set(SITE, [...path, `#${id}`, field], value, { label, product: field === "text" ? product : `${product}: ${short(found.text, 60)}` });
      } else if (step.do === "remove") {
        const found = items.find((a) => a.id === id) || refuse("That message isn't there. Look at them first.");
        paper.set(SITE, [...path, `#${id}`], null, { label: "Message", product, from: says(found) });
      } else if (step.do === "order") moved(ctx, paper, SITE, path, items.map((a) => a.id), step, { label: "Order", product, nameOf: (x) => items.find((a) => a.id === x)?.text || "" });
      else if (step.do === "show_bar" || step.do === "hide_bar") paper.set(SITE, ["design", "showAnnouncement"], step.do === "show_bar", { label: "Bar at the top", product, from: doc.design?.showAnnouncement === false ? "Hidden" : "Shown", show: (v) => (v ? "Shown" : "Hidden") });
      else refuse(`The messages can't do “${short(step.do, 40)}”. ${announcements.how}`);
    }
    return designFree(ctx);
  },
  title: () => "the message at the top",
};

// ── The collections themselves (which books are in one: assistantRecords.js) ────────────────────────────────────
const collections = {
  how: `Steps: {do:"change", id, name, description, searchTitle, searchDescription, picture:photo id} · {do:"put_under", id, under:id or null} · {do:"order", ids:[…]} · {do:"remove", id}. A new one is make_collection, its books are file_books, and in or out of the menu is look_at menus.`,
  async look(ctx) {
    const doc = await ctx.open(SITE);
    return { collections: collectionsOf(doc).map((c) => ({ id: c.id, name: c.name, description: short(c.description, 300), inMenu: c.showInNav !== false, ...(c.parentId ? { under: c.parentId } : {}), ...(c.seoTitle ? { searchTitle: c.seoTitle } : {}), ...(c.metaDescription ? { searchDescription: c.metaDescription } : {}), hasPicture: !!c.imageUrl })) };
  },
  async plan(ctx, paper, steps) {
    const { refuse } = ctx;
    const doc = await paper.open(SITE), path = ["design", "categories"];
    const all = () => list(readPath(doc, path));
    if (!all().length || all().some((c) => !plain(c) || !c.id)) refuse("The collections were made a long time ago. Open Studio, Navigation, and publish them once, then ask again.");
    for (const step of steps) {
      if (step.do === "order") { moved(ctx, paper, SITE, path, all().map((c) => c.id), step, { label: "Order", product: "Collections", nameOf: (x) => all().find((c) => c.id === x)?.name || "" }); continue; }
      const id = String(step.id || ""), found = all().find((c) => c.id === id) || refuse("There's no such collection. Look at them first.");
      const own = [...path, `#${id}`], product = found.name;
      if (step.do === "change") {
        if (step.name !== undefined) {
          const name = words(step.name, 60);
          if (!name) refuse("Give the collection's name.");
          if (all().some((c) => c.id !== id && [c.name, ...list(c.aliases)].some((n) => fold(n) === fold(name)))) refuse(`${name} is already the name of another collection, or was before.`);
          // Its books are filed under the old name, which it goes on answering to.
          if (name !== found.name) paper.set(SITE, [...own, "aliases"], [...new Set([...list(found.aliases), found.name])].filter((n) => n !== name), { label: "Name", product, quiet: true });
          paper.set(SITE, [...own, "name"], name, { label: "Name", product });
        }
        for (const [key, field, label, max] of [["description", "description", "Description", 2000], ["searchTitle", "seoTitle", "Search title", 120], ["searchDescription", "metaDescription", "Search description", 320]]) if (step[key] !== undefined) paper.set(SITE, [...own, field], words(step[key], max) || (field === "description" ? "" : null), { label, product });
        if (step.picture !== undefined) { const photo = step.picture ? await photoFor(ctx, step.picture) : null; paper.set(SITE, [...own, "imageUrl"], photo ? photo.url : "", { label: "Picture", product, from: found.imageUrl ? "Another photo" : "No photo", show: () => photo?.name || "No photo" }); }
      } else if (step.do === "put_under") {
        const to = step.under ? all().find((c) => c.id === step.under) || refuse("There's no such collection to put it under.") : null;
        if (to && (to.id === id || to.parentId)) refuse(`${to.name} can't hold another collection.`);
        if (to && all().some((c) => c.parentId === id)) refuse(`${found.name} holds collections itself, so it can't go under another.`);
        paper.set(SITE, [...own, "parentId"], to?.id || null, { label: "Stands under", product, from: all().find((c) => c.id === found.parentId)?.name || "Nothing", show: () => to?.name || "Nothing" });
      } else if (step.do === "remove") {
        if ([found.name, ...list(found.aliases)].includes("PUBLICATIONS")) refuse(`${found.name} holds every book, so it stays. It can be hidden from the menu.`);
        for (const c of all().filter((k) => k.parentId === id)) paper.set(SITE, [...path, `#${c.id}`, "parentId"], null, { label: "Stands under", product: c.name, from: found.name });
        paper.set(SITE, own, null, { label: "Collection", product, from: "On the website" });
      } else refuse(`A collection can't do “${short(step.do, 40)}”. ${collections.how}`);
    }
    return steps.some((s) => s.do === "remove") ? "Its page goes away. The books stay in the shop." : "";
  },
  title: () => "the collections",
};

// ── The order of the books in the shop ──────────────────────────────────────────────────────────────────────────
const rank = (book) => (book.sortOrder === null || book.sortOrder === undefined || book.sortOrder === "" || !Number.isFinite(Number(book.sortOrder)) ? 1e12 : Number(book.sortOrder));
const book_order = {
  how: `Steps: {do:"move", id:bookId, first:true, or last:true, or after|before:bookId} · {do:"order", ids:[the books to stand first, in order]}.`,
  async books({ db, get }) {
    const rows = (await get(db.collection("books").limit(400))).docs.map((d) => ({ id: d.id, ...d.data() })).filter((b) => b.status !== "archived");
    return rows.map((b, i) => [b, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([b]) => b);
  },
  async look(ctx) { return { books: (await this.books(ctx)).map((b, i) => ({ place: i + 1, id: b.id, title: short(b.title, 120), ...(rank(b) === 1e12 ? { notPlacedYet: true } : {}) })) }; },
  async plan(ctx, paper, steps) {
    const { refuse } = ctx;
    const books = await this.books(ctx), before = books.map((b) => b.id);
    let ids = before;
    const named = new Set();
    for (const step of steps) {
      if (!["move", "order"].includes(step.do)) refuse(`The order of the books takes other steps. ${book_order.how}`);
      ids = reorder(refuse, ids, step);
      (step.do === "order" ? step.ids : [step.id]).forEach((id) => named.add(String(id)));
    }
    if (ids.every((id, i) => id === before[i]) && books.every((b) => rank(b) < 1e12)) refuse("They already stand in that order.");
    for (const [i, id] of ids.entries()) {
      const book = books.find((b) => b.id === id);
      if (rank(book) === (i + 1) * 10) continue;
      await paper.open(`books/${id}`);
      paper.set(`books/${id}`, ["sortOrder"], (i + 1) * 10, { label: "Place in the shop", product: short(book.title, 200), ...(named.has(id) && before.indexOf(id) !== i ? { from: `Number ${before.indexOf(id) + 1}`, show: () => `Number ${i + 1}` } : { quiet: true }) });
    }
    return "";
  },
  title: () => "the order of the books",
};

// ── Old links that go somewhere new ─────────────────────────────────────────────────────────────────────────────
/** As the shop writes a book's address when it has none of its own (MainSite.tsx). */
const addressOf = (words) => String(words || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
/** A book named by its id, its own address or its title → where its page really is, so an old link never ends on nothing. */
async function bookAddress(ctx, to) {
  const [, said, rest] = /^\/books\/([^/?#]+)(.*)$/.exec(to) || [];
  if (!said) return to;
  const books = (await ctx.get(ctx.db.collection("books").limit(400))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const book = books.find((b) => b.slug === said) || books.find((b) => b.id === said) || books.find((b) => [addressOf(b.title), fold(b.title).replace(/ /g, "-")].includes(said.toLowerCase()));
  if (!book) ctx.refuse("There's no book at that new address. Give the book's id after /books/.");
  return `/books/${encodeURIComponent(book.slug || addressOf(book.title) || book.id)}${rest}`;
}
const redirects = {
  how: `Steps: {do:"add", from:"/books/old-title", to:"/books/" and the book's id, or any other address} · {do:"change", from, to} · {do:"remove", from}. A link only forwards when nothing stands at the old address any more.`,
  async look(ctx, { words: about }) {
    const items = list((await ctx.open(REDIRECTS)).items), wanted = fold(about);
    const some = items.filter((r) => !wanted || fold(`${r.from} ${r.to}`).includes(wanted));
    return { oldLinks: some.slice(0, 100), ...(some.length > 100 ? { more: some.length - 100 } : {}) };
  },
  async plan(ctx, paper, steps) {
    const { refuse } = ctx, doc = await paper.open(REDIRECTS);
    for (const step of steps) {
      const items = list(readPath(doc, ["items"])), from = normalizePath(step.from), to = step.do === "remove" ? "" : await bookAddress(ctx, normalizeTarget(step.to)), there = items.some((r) => r.from === from);
      const others = items.filter((r) => r.from !== from), product = "Old links";
      if (step.do === "remove") { if (!there) refuse(`There's no old link from ${short(step.from, 100)}.`); paper.set(REDIRECTS, ["items", `#${from}`], null, { label: from, product, from: items.find((r) => r.from === from).to }); continue; }
      if (!["add", "change"].includes(step.do)) refuse(`Old links take other steps. ${redirects.how}`);
      const wrong = redirectProblem({ from, to }, others);
      if (wrong) refuse(wrong);
      if (!there && items.length >= MAX_REDIRECTS) refuse(`There can be ${MAX_REDIRECTS} old links at most.`);
      if (there) paper.set(REDIRECTS, ["items", `#${from}`, "to"], to, { label: from, product });
      else paper.set(REDIRECTS, ["items", `#${from}`], { from, to }, { label: from, product, show: () => to });
    }
    return "";
  },
  title: () => "old links",
};

// ── Shipping ────────────────────────────────────────────────────────────────────────────────────────────────────
const RATE_NUMBERS = { base: "Price", additional: "Each extra book", perKg: "Each kilo", percent: "Percent of the books", handlingFee: "Packing", freeOver: "Free from", minPrice: "From an order of", maxPrice: "Up to an order of", minWeight: "From this many grams", maxWeight: "Up to this many grams", minItems: "From this many books", maxItems: "Up to this many books" };
/** The set of rates a place belongs to, said only when it isn't the everyday one. */
const ratesOf = (p) => (p.id === GENERAL ? "" : `${p.name}: `);
const PROFILE_NUMBERS = { freeShippingOver: "Free shipping from", handlingFee: "Packing for every order", defaultItemWeightG: "Grams a book weighs when it isn't filled in" };
const rateSays = (r) => [describeRatePrice(r).replace(/\$/g, "CA$"), describeRateConditions(r).replace(/\$/g, "CA$"), r.deliveryDays ? `${r.deliveryDays} days` : "", r.enabled === false ? "off" : ""].filter(Boolean).join(" · ");
const shipping = {
  how: `Steps: {do:"change_rate", id, name, price, additional, perKg, percent, freeOver, handlingFee, minPrice, maxPrice, minWeight, maxWeight (grams), minItems, maxItems, days:"3-7", kind:${RATE_TYPES.map((t) => t.id).join("|")}, on} · {do:"add_rate", zone:id, name, price, …} · {do:"remove_rate", id} · {do:"add_zone", profile:id, name, countries:[…], continents:[…], everywhereElse:true, rates:[{name, price, …}]} · {do:"change_zone", id, name, addCountries:[…], removeCountries:[…], everywhereElse} · {do:"remove_zone", id} · {do:"change_rates_set", id, name, freeShippingOver, handlingFee, defaultItemWeightG} · {do:"add_rates_set", name, copyOf:id} · {do:"remove_rates_set", id}. price is the whole order's, or the first book's with additional for each more. Money in CA$.`,
  async profiles({ db, get }) { return (await get(db.collection("shipping-profiles").limit(50))).docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.id === GENERAL) - (a.id === GENERAL)); },
  async look(ctx) {
    return { ratesSets: (await this.profiles(ctx)).map((p) => ({ id: p.id, name: p.name, ...(p.id === GENERAL ? { usedBy: "every book without another set" } : {}), ...Object.fromEntries(Object.keys(PROFILE_NUMBERS).filter((k) => p[k] != null).map((k) => [k, p[k]])), zones: list(p.zones).map((z) => ({ id: z.id, name: z.name, places: describeZoneGeography({ ...z, countries: list(z.countries).map((c) => findCountry(c)?.code || c) }), rates: list(z.rates).map((r) => ({ id: r.id, name: r.name, costs: rateSays(r) })) })) })) };
  },
  async plan(ctx, paper, steps) {
    const { refuse, newId, db, get } = ctx;
    const profiles = await this.profiles(ctx), touched = new Set();
    for (const p of profiles) await paper.open(`shipping-profiles/${p.id}`);
    const docOf = async (id) => paper.open(`shipping-profiles/${id}`);
    const profileOf = async (id) => { const found = id ? profiles.find((p) => p.id === id || fold(p.name) === fold(id)) : profiles.length === 1 || profiles[0]?.id === GENERAL ? profiles[0] : null; return found || refuse(`Say which set of rates: ${profiles.map((p) => p.name).join(", ")}.`); };
    const zoneOf = async (id) => { for (const p of profiles) { const z = list((await docOf(p.id)).zones).find((x) => x.id === id); if (z) return { p, z, at: `shipping-profiles/${p.id}`, path: ["zones", `#${id}`] }; } return refuse("There's no such place on the shipping list. Look at the shipping first."); };
    const rateOf = async (id) => { for (const p of profiles) for (const z of list((await docOf(p.id)).zones)) { const r = list(z.rates).find((x) => x.id === id); if (r) return { p, z, r, at: `shipping-profiles/${p.id}`, path: ["zones", `#${z.id}`, "rates", `#${id}`] }; } return refuse("There's no such shipping rate. Look at the shipping first."); };
    const rateFrom = (step, now) => {
      const out = {};
      if (step.name !== undefined) out.name = words(step.name, 80) || refuse("Give the rate's name.");
      if (step.kind !== undefined) out.type = RATE_TYPES.some((t) => t.id === step.kind) ? step.kind : refuse(`A rate is one of ${RATE_TYPES.map((t) => t.id).join(", ")}.`);
      for (const key of Object.keys(RATE_NUMBERS)) { const said = key === "base" ? step.price ?? step.base : step[key]; if (said !== undefined) out[key] = number(refuse, said, RATE_NUMBERS[key]) ?? (key === "base" || key === "additional" ? 0 : null); }
      if (step.days !== undefined) out.deliveryDays = words(step.days, 40).replace(/\s*days?$/i, "");
      if (step.on !== undefined) out.enabled = step.on === true;
      if (!now) return { id: newId(), type: "order", enabled: true, base: 0, additional: 0, deliveryDays: "", minPrice: null, maxPrice: null, ...(out.additional > 0 ? { type: "flat" } : {}), ...out };
      return out;
    };
    const countriesOf = (names) => list(names).map((n) => findCountry(n)?.code || refuse(`I don't know the country ${short(n, 60)}.`));
    const continentsOf = (names) => list(names).map((n) => CONTINENTS.find((c) => fold(c) === fold(n)) || refuse(`The parts of the world are ${CONTINENTS.join(", ")}.`));
    const nameAll = (codes) => codes.map((c) => findCountry(c)?.name || c).join(", ");
    for (const step of steps) {
      const id = String(step.id || "");
      if (step.do === "change_rate") {
        const { p, z, r, at, path } = await rateOf(id), product = `${ratesOf(p)}${z.name}, ${r.name}`, before = structuredClone(r);
        touched.add(p.id);
        for (const [field, value] of Object.entries(rateFrom(step, r))) {
          const label = { name: "Name", type: "Worked out", deliveryDays: "Days on the way", enabled: "Offered" }[field] || RATE_NUMBERS[field];
          const money = !["percent", "minWeight", "maxWeight", "minItems", "maxItems"].includes(field);
          paper.set(at, [...path, field], value, { label, product, show: (v) => (field === "type" ? RATE_TYPES.find((t) => t.id === v)?.label || v : typeof v === "number" && money ? `CA$${v.toFixed(2)}` : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v)), ...(field === "enabled" ? { from: before.enabled === false ? "No" : "Yes" } : {}) });
        }
      } else if (step.do === "add_rate") {
        const { p, z, at, path } = await zoneOf(String(step.zone || "")), made = rateFrom(step);
        if (!made.name) refuse("Give the rate's name.");
        if (step.price === undefined && step.base === undefined && !["free", "weight", "percent"].includes(made.type)) refuse("Give the rate's price.");
        touched.add(p.id);
        paper.set(at, [...path, "rates", `#${made.id}`], made, { label: "New rate", product: `${ratesOf(p)}${z.name}`, show: (v) => `${v.name}: ${rateSays(v)}` });
      } else if (step.do === "remove_rate") {
        const { p, z, r, at, path } = await rateOf(id);
        touched.add(p.id);
        paper.set(at, path, null, { label: r.name, product: `${ratesOf(p)}${z.name}`, from: rateSays(r) });
      } else if (step.do === "add_zone") {
        const p = await profileOf(step.profile), rates = list(step.rates).filter(plain).map((r) => rateFrom(r));
        const zone = { id: newId(), name: words(step.name, 80) || refuse("Give the place's name."), countries: countriesOf(step.countries), continents: continentsOf(step.continents), restOfWorld: step.everywhereElse === true, rates };
        if (rates.some((r) => !r.name)) refuse("Give each rate's name.");
        touched.add(p.id);
        paper.set(`shipping-profiles/${p.id}`, ["zones", `#${zone.id}`], zone, { label: "New place", product: p.name, show: (v) => `${v.name} (${describeZoneGeography(v)}): ${v.rates.map((r) => `${r.name}, ${rateSays(r)}`).join("; ") || "no rate yet"}` });
      } else if (step.do === "change_zone") {
        const { p, z, at, path } = await zoneOf(id), product = `${ratesOf(p)}${z.name}`;
        touched.add(p.id);
        if (step.name !== undefined) paper.set(at, [...path, "name"], words(step.name, 80) || refuse("Give the place's name."), { label: "Name", product });
        if (step.addCountries || step.removeCountries) {
          const now = [...new Set(list(z.countries).map((c) => findCountry(c)?.code || c))], out = countriesOf(step.removeCountries);
          paper.set(at, [...path, "countries"], [...new Set([...now, ...countriesOf(step.addCountries)])].filter((c) => !out.includes(c)), { label: "Countries", product, from: nameAll(now) || "None", show: (v) => nameAll(v) || "None" });
        }
        if (step.continents) paper.set(at, [...path, "continents"], continentsOf(step.continents), { label: "Parts of the world", product, from: list(z.continents).join(", ") || "None", show: (v) => v.join(", ") || "None" });
        if (step.everywhereElse !== undefined) paper.set(at, [...path, "restOfWorld"], step.everywhereElse === true, { label: "Everywhere else too", product, show: (v) => (v ? "Yes" : "No") });
      } else if (step.do === "remove_zone") {
        const { p, z, at, path } = await zoneOf(id);
        touched.add(p.id);
        paper.set(at, path, null, { label: z.name, product: p.name, from: describeZoneGeography(z) });
      } else if (step.do === "change_rates_set") {
        const p = await profileOf(id), at = `shipping-profiles/${p.id}`;
        touched.add(p.id);
        if (step.name !== undefined) paper.set(at, ["name"], words(step.name, 80) || refuse("Give its name."), { label: "Name", product: p.name });
        for (const [key, label] of Object.entries(PROFILE_NUMBERS)) if (step[key] !== undefined) paper.set(at, [key], number(refuse, step[key], label) || null, { label, product: p.name, show: (v) => (key === "defaultItemWeightG" ? `${v} g` : `CA$${Number(v).toFixed(2)}`) });
      } else if (step.do === "add_rates_set") {
        const name = words(step.name, 80) || refuse("Give its name.");
        if (profiles.some((p) => fold(p.name) === fold(name))) refuse(`There's already a set of rates called ${name}.`);
        const from = await docOf((await profileOf(step.copyOf)).id), made = newId(), stamp = ctx.now.toISOString();
        const zones = list(from.zones).map((z) => ({ ...structuredClone(z), id: newId(), rates: list(z.rates).map((r) => ({ ...structuredClone(r), id: newId() })) }));
        await paper.whole(`shipping-profiles/${made}`, { name, zones, freeShippingOver: from.freeShippingOver ?? null, handlingFee: from.handlingFee ?? null, defaultItemWeightG: from.defaultItemWeightG ?? null, createdAt: stamp, updatedAt: stamp }, { label: "New set of rates", product: name, show: `The same ${zones.length} places as ${from.name}. No book uses it yet` });
      } else if (step.do === "remove_rates_set") {
        const p = await profileOf(id);
        if (p.id === GENERAL) refuse("Every book without another set uses that one, so it stays.");
        const books = (await get(db.collection("books").where("shippingProfileId", "==", p.id))).docs;
        for (const d of books) { await paper.open(`books/${d.id}`); paper.set(`books/${d.id}`, ["shippingProfileId"], GENERAL, { label: "Shipping rates", product: short(d.data().title, 200), from: p.name, show: () => profiles.find((x) => x.id === GENERAL)?.name || "General" }); }
        await paper.whole(`shipping-profiles/${p.id}`, null, { label: "Set of rates", product: p.name, from: `${list(p.zones).length} places` });
      } else refuse(`Shipping can't do “${short(step.do, 40)}”. ${shipping.how}`);
    }
    // What the shipping screen itself would call a problem that stops a sale or gives shipping away by mistake.
    for (const id of touched) {
      const p = await docOf(id), seen = new Map();
      for (const z of list(p.zones)) {
        const rates = list(z.rates), names = rates.map((r) => fold(r.name));
        if (!rates.some((r) => r.enabled !== false && r.type !== "pickup")) refuse(`${z.name} would have no shipping rate, so nobody there could order. Give it a rate, or take the place off.`);
        const twice = rates.find((r, i) => names.indexOf(fold(r.name)) !== i);
        if (twice) refuse(`${z.name} would have two rates called ${twice.name}.`);
        const wrong = rates.map((r) => [r, rateIssues(r)[0]]).find(([, w]) => w);
        if (wrong) refuse(`${wrong[0].name}: ${wrong[1]}.`);
        if (!list(z.countries).length && !list(z.continents).length && !z.restOfWorld && !z.region) refuse(`Say which countries ${z.name} is for.`);
        for (const c of list(z.countries).map((x) => findCountry(x)?.code || x)) { if (seen.has(c)) refuse(`${findCountry(c)?.name || c} would be in both ${seen.get(c)} and ${z.name}. Take it out of one.`); seen.set(c, z.name); }
      }
    }
    return PAYS;
  },
  title: () => "shipping",
};

// ── Pickup and local delivery ───────────────────────────────────────────────────────────────────────────────────
const pickup = {
  how: `Steps: {do:"on"|"off"} · {do:"add_place", name, price, street, city, province, postalCode, instructions, hours, areas:["M"]} · {do:"add_delivery", name, price, minimum, areas:["M6G"], instructions, estimate} · {do:"change", id, any of those, on:true|false} · {do:"remove", id}. areas are the first letters of Canadian postal codes; a pickup place without areas is offered to everyone.`,
  async look(ctx) {
    const c = (await ctx.open(SITE)).localFulfillment || {}, one = ({ id, name, price, enabled, address, postalPrefixes, postalCodes, minimumSubtotal, ...rest }) => ({ id, name, price, on: enabled === true, ...(address ? { address: ["street", "city", "state", "zip"].map((k) => address[k]).filter(Boolean).join(", ") } : {}), areas: [...list(postalPrefixes), ...list(postalCodes)], ...(minimumSubtotal ? { minimum: minimumSubtotal } : {}), ...Object.fromEntries(["instructions", "hours", "estimate"].filter((k) => rest[k]).map((k) => [k, short(rest[k], 400)])) });
    return { on: c.enabled === true, pickupPlaces: list(c.pickupLocations).map(one), localDelivery: list(c.deliveryZones).map(one) };
  },
  async plan(ctx, paper, steps) {
    const { refuse, newId } = ctx, doc = await paper.open(SITE), root = "localFulfillment";
    const kinds = { pickupLocations: "Pickup place", deliveryZones: "Local delivery" };
    const upper = (v) => words(v, 10).toUpperCase().replace(/\s/g, "");
    const fields = (step, delivery) => {
      const out = {};
      if (step.name !== undefined) out.name = words(step.name, 200) || refuse("Give its name.");
      if (step.price !== undefined) out.price = number(refuse, step.price, "The price") ?? 0;
      if (step.minimum !== undefined && delivery) out.minimumSubtotal = number(refuse, step.minimum, "The smallest order") ?? 0;
      for (const k of ["instructions", "hours", "estimate"]) if (step[k] !== undefined) out[k] = words(step[k], 4000);
      if (step.areas !== undefined) { const areas = list(step.areas).map(upper).filter(Boolean); out.postalPrefixes = delivery ? areas.filter((a) => a.length <= 3) : areas; if (delivery) out.postalCodes = areas.filter((a) => a.length > 3); }
      if (step.on !== undefined) out.enabled = step.on === true;
      return out;
    };
    const address = (step, now = {}) => ({ street: "", city: "", zip: "", state: "ON", country: "CA", ...now, ...Object.fromEntries([["street", "street"], ["city", "city"], ["province", "state"], ["postalCode", "zip"]].filter(([k]) => step[k] !== undefined).map(([k, f]) => [f, words(step[k], 200)])) });
    const LABEL = { name: "Name", price: "Price", minimumSubtotal: "Smallest order", instructions: "Instructions", hours: "Hours", estimate: "How long it takes", postalPrefixes: "Postal areas", postalCodes: "Postal codes", enabled: "Offered", address: "Address" };
    const say = (field) => (v) => (field === "address" ? ["street", "city", "state", "zip"].map((k) => v[k]).filter(Boolean).join(", ") : Array.isArray(v) ? v.join(", ") || "Everywhere" : typeof v === "boolean" ? (v ? "Yes" : "No") : typeof v === "number" ? `CA$${v.toFixed(2)}` : String(v));
    if (!plain(doc[root])) paper.set(SITE, [root], { enabled: false, pickupLocations: [], deliveryZones: [] }, { label: "Pickup and local delivery", product: "Checkout", quiet: true });
    for (const step of steps) {
      if (step.do === "on" || step.do === "off") paper.set(SITE, [root, "enabled"], step.do === "on", { label: "Offered at checkout", product: "Pickup and local delivery", show: (v) => (v ? "Yes" : "No") });
      else if (step.do === "add_place" || step.do === "add_delivery") {
        const delivery = step.do === "add_delivery", key = delivery ? "deliveryZones" : "pickupLocations", own = fields(step, delivery);
        if (!own.name) refuse("Give its name.");
        const made = { id: newId(), enabled: true, price: 0, instructions: "", ...(delivery ? { minimumSubtotal: 0, postalPrefixes: [], postalCodes: [], estimate: "" } : { hours: "", address: address(step) }), ...own };
        paper.set(SITE, [root, key, `#${made.id}`], made, { label: `New ${kinds[key].toLowerCase()}`, product: "Pickup and local delivery", show: (v) => [v.name, `CA$${v.price.toFixed(2)}`, v.address ? say("address")(v.address) : "", list(v.postalPrefixes).concat(list(v.postalCodes)).join(", "), v.hours].filter(Boolean).join(" · ") });
        if (doc[root].enabled !== true) paper.set(SITE, [root, "enabled"], true, { label: "Offered at checkout", product: "Pickup and local delivery", from: "No", show: () => "Yes" });
      } else if (step.do === "change" || step.do === "remove") {
        const key = Object.keys(kinds).find((k) => list(doc[root][k]).some((x) => x.id === step.id)) || refuse("That isn't on the list. Look at the pickup first.");
        const found = doc[root][key].find((x) => x.id === step.id), path = [root, key, `#${step.id}`], product = `${kinds[key]}: ${found.name}`;
        if (step.do === "remove") { paper.set(SITE, path, null, { label: kinds[key], product: found.name, from: `CA$${Number(found.price || 0).toFixed(2)}` }); continue; }
        const own = fields(step, key === "deliveryZones");
        if (key === "pickupLocations" && ["street", "city", "province", "postalCode"].some((k) => step[k] !== undefined)) own.address = address(step, found.address || {});
        for (const [field, value] of Object.entries(own)) paper.set(SITE, [...path, field], value, { label: LABEL[field], product, show: say(field) });
      } else refuse(`Pickup can't do “${short(step.do, 40)}”. ${pickup.how}`);
    }
    const wrong = validateLocalFulfillment(doc[root]);
    if (wrong.length) refuse(wrong[0]);
    return "This changes the delivery choices and prices customers see at checkout.";
  },
  title: () => "pickup and local delivery",
};

// ── Taxes ───────────────────────────────────────────────────────────────────────────────────────────────────────
const taxes = {
  how: `Steps: {do:"set", country, region:"Ontario" (leave out for the whole country), rate:13} · {do:"remove", country, region} · {do:"on"|"off"} for charging tax at all. A province's rate is used in place of its country's, so it holds both taxes together.`,
  async look(ctx) { const t = (await ctx.open(SITE)).taxes || {}; return { charged: t.collect !== false, rates: list(t.rates).map((r) => ({ country: r.country, region: r.region || "the whole country", percent: Number(r.rate) })) }; },
  async plan(ctx, paper, steps) {
    const { refuse } = ctx, doc = await paper.open(SITE), product = "Sales tax";
    const same = (a, b) => (findCountry(a)?.code || fold(a)) === (findCountry(b)?.code || fold(b));
    for (const step of steps) {
      if (step.do === "on" || step.do === "off") { paper.set(SITE, ["taxes", "collect"], step.do === "on", { label: "Charged", product, from: doc.taxes?.collect === false ? "No" : "Yes", show: (v) => (v ? "Yes" : "No") }); continue; }
      if (!["set", "remove"].includes(step.do)) refuse(`Taxes take other steps. ${taxes.how}`);
      const rates = list(readPath(doc, ["taxes", "rates"])), country = findCountry(step.country)?.name || refuse("Say which country.");
      const region = /^(the )?(whole|entire) country$/i.test(step.region || "") ? "" : words(step.region, 80);
      const found = rates.find((r) => same(r.country, country) && fold(r.region) === fold(region)), where = [region, country].filter(Boolean).join(", ");
      const path = (r) => ["taxes", "rates", `#${r.country}|${r.region || ""}`], say = (v) => `${Number(v.rate ?? v)}%`;
      if (step.do === "remove") { if (!found) refuse(`There's no tax for ${where}.`); paper.set(SITE, path(found), null, { label: where, product, from: say(found) }); continue; }
      const draft = { country: found?.country || country, region: found ? found.region || "" : region, rate: String(step.rate ?? "").replace(/%/g, "").trim() };
      const wrong = taxRateProblem(draft, rates.filter((r) => r !== found));
      if (wrong) refuse(wrong);
      const made = cleanTaxRate(draft);
      if (found) paper.set(SITE, [...path(found), "rate"], made.rate, { label: where, product, show: say }); else paper.set(SITE, path(made), made, { label: where, product, show: say });
    }
    return PAYS;
  },
  title: () => "sales tax",
};

// ── Ways to pay by hand, such as an e-transfer ──────────────────────────────────────────────────────────────────
const hand_payments = {
  how: `Steps: {do:"add", name, instructions} · {do:"change", id, name, instructions, on:true|false} · {do:"remove", id}. The customer reads the instructions after ordering, and the owner marks the order paid by hand. Cards and PayPal are connected by the owner.`,
  async look(ctx) { return { waysToPay: list((await ctx.open(SITE)).payments?.manualMethods).map((m) => ({ id: m.id, name: m.name, instructions: m.instructions, on: m.enabled === true })) }; },
  async plan(ctx, paper, steps) {
    const { refuse, newId } = ctx, doc = await paper.open(SITE), path = ["payments", "manualMethods"], product = "Ways to pay by hand";
    for (const step of steps) {
      const items = list(readPath(doc, path)), found = items.find((m) => m.id === step.id);
      if (step.do === "add") {
        const made = { id: `manual_${newId()}`, type: "custom", name: words(step.name, 80) || refuse("Give its name."), instructions: words(step.instructions, 2000) || refuse("Give what the customer has to do to pay."), enabled: true };
        paper.set(SITE, [...path, `#${made.id}`], made, { label: "New way to pay", product, show: (v) => `${v.name}: ${v.instructions}` });
      } else if (!found) refuse("That way to pay isn't there. Look at them first.");
      else if (step.do === "remove") paper.set(SITE, [...path, `#${found.id}`], null, { label: found.name, product, from: found.instructions || "On" });
      else if (step.do === "change") {
        for (const [key, field, label, max] of [["name", "name", "Name", 80], ["instructions", "instructions", "What the customer reads", 2000]]) if (step[key] !== undefined) paper.set(SITE, [...path, `#${found.id}`, field], words(step[key], max) || refuse(`${label} can't be empty.`), { label, product: `${product}: ${found.name}` });
        if (step.on !== undefined) paper.set(SITE, [...path, `#${found.id}`, "enabled"], step.on === true, { label: "Offered at checkout", product: `${product}: ${found.name}`, from: found.enabled ? "Yes" : "No", show: (v) => (v ? "Yes" : "No") });
      } else refuse(`Ways to pay take other steps. ${hand_payments.how}`);
    }
    return "This changes how customers can pay at checkout.";
  },
  title: () => "ways to pay by hand",
};

// ── Photos already in the shop ──────────────────────────────────────────────────────────────────────────────────
const photos = {
  how: `Steps: {do:"describe", id:photo id, words} for the library · {do:"describe", book:id, photo:id, words} · {do:"order", book:id, ids:[…]} (the first is the cover) or {do:"move", book, photo:id, first:true} · {do:"add_to_book", book:id, id:a library photo's id, words, first:true} · {do:"take_off_book", book:id, photo:id}. To put a photo on a page, give its id to change_setting or look_at page. New photos are uploaded by hand.`,
  async look(ctx, { words: about }) {
    const { db, get } = ctx, wanted = fold(about);
    const [media, books] = [(await get(db.collection("media").limit(300))).docs, (await get(db.collection("books").limit(400))).docs.filter((d) => d.data().status !== "archived")];
    const fits = (said) => !wanted || wanted.split(" ").every((w) => fold(said).includes(w));
    const own = books.filter((d) => wanted && fits(d.data().title)).slice(0, 8);
    const library = media.map((d) => ({ id: d.id, name: short(d.data().name, 80), describes: short(d.data().alt, 200), shape: d.data().width > d.data().height ? "wide" : d.data().height > d.data().width ? "tall" : "square" })).filter((m) => fits(`${m.name} ${m.describes}`));
    return {
      library: library.slice(0, 60), ...(library.length > 60 ? { more: library.length - 60 } : {}),
      ...(own.length ? { ofBooks: own.map((d) => ({ book: d.id, title: d.data().title, photos: list(d.data().photos).map((p, i) => ({ photo: p?.id || `legacy-section-${i}`, address: p?.url || p, describes: p?.altText || "" })) })) } : {}),
      ...(wanted ? {} : { booksWithUndescribedPhotos: books.filter((d) => list(d.data().photos).some((p) => !words(p?.altText, 9))).slice(0, 60).map((d) => ({ book: d.id, title: d.data().title })), note: "Give words, such as a book's title, to see its photos." }),
      canSee: "Only what is written about a photo. You never see the picture itself, so never describe one from a guess: ask the owner what is on it, or use what the book's page says about it.",
    };
  },
  async plan(ctx, paper, steps) {
    const { refuse, newId, now } = ctx;
    for (const step of steps) {
      const text = step.words === undefined ? undefined : words(step.words, 300);
      if (step.do === "describe" && !step.book) {
        const id = String(step.id || "");
        if (!ID.test(id)) refuse("Say which photo.");
        const item = await paper.open(`media/${id}`);
        if (!paper.there(`media/${id}`)) refuse("That photo isn't in the library.");
        paper.set(`media/${id}`, ["alt"], text || "", { label: "Description of a photo", product: short(item.name, 80) || "Photo library" });
        continue;
      }
      const [id] = await bookIds(ctx, [step.book]), at = `books/${id || refuse("Say which book.")}`, book = await paper.open(at), all = () => list(book.photos), product = short(book.title, 200);
      const nameOf = (x) => { const n = all().findIndex((p, i) => (p?.id || `legacy-section-${i}`) === x); return all()[n]?.altText || `Photo ${n + 1}`; }, ids = () => all().map((p, i) => p?.id || `legacy-section-${i}`);
      const one = String(step.photo || "");
      if (["describe", "take_off_book"].includes(step.do) && !ids().includes(one)) refuse(`That photo isn't on ${product}. Look at its photos first.`);
      if (step.do === "describe") paper.set(at, ["photos", `#${one}`, "altText"], text || "", { label: "Description of a photo", product });
      else if (step.do === "order" || step.do === "move") moved(ctx, paper, at, ["photos"], ids(), { ...step, id: one }, { label: "Order of its photos", product, nameOf });
      else if (step.do === "add_to_book") {
        if (all().length >= MAX_BOOK_PHOTOS) refuse(`${product} already has ${MAX_BOOK_PHOTOS} photos.`);
        const photo = await photoFor(ctx, step.id), made = { id: newId(), url: photo.url, altText: text ?? photo.ref?.alt ?? "", createdAt: now.toISOString() };
        paper.set(at, ["photos", `#${made.id}`], made, { label: "New photo", product, place: placeIn(refuse, ids(), step) ?? all().length, show: () => photo.name });
      } else if (step.do === "take_off_book") {
        if (all().length === 1) refuse(`It is the only photo of ${product}.`);
        refuse("Taking a photo off a book also throws the file away, so that is done by hand on the book's page, under Photos.");
      } else refuse(`Photos take other steps. ${photos.how}`);
    }
    return "";
  },
  title: () => "photos",
};

const AREAS = { page, menus, announcements, collections, book_order, redirects, shipping, pickup, taxes, hand_payments, photos };
const WHAT = Object.keys(AREAS);

/** How a part of the website is put together now, with what can be done to it. */
async function lookAt(deps, request = {}) {
  const area = Object.hasOwn(AREAS, request.what) ? AREAS[request.what] : null;
  if (!area) return { error: `Look at one of ${WHAT.join(", ")}.` };
  const refuse = (message) => { throw Object.assign(new Error(message), { refused: true }); };
  const { ctx, paper } = planning({ ...deps, refuse });
  try { return { ...(await area.look({ ...ctx, open: paper.open }, request)), howToChange: `change_setup with what: "${request.what}"${request.what === "page" ? " and page" : ""}. ${area.how}` }; } catch (err) { if (err.refused) return { error: err.message }; throw err; }
}

async function planSetup(deps, request) {
  const { refuse, db } = deps;
  const area = Object.hasOwn(AREAS, request.what) ? AREAS[request.what] : refuse(`Say what to change: ${WHAT.join(", ")}.`);
  const steps = list(request.steps).filter(plain);
  if (!steps.length || steps.length > MAX_STEPS) refuse(`Give between 1 and ${MAX_STEPS} steps. ${area.how}`);
  const { ctx, paper } = planning(deps);
  const own = { ...ctx, newId: () => db.collection("books").doc().id };
  const warn = await area.plan(own, paper, steps, request);
  return { lines: paper.lines, ...(warn ? { warn } : {}), about: await area.title(own, request) };
}
function setupSummary({ lines, about }) {
  // A price or a name says nothing by itself: which rate it belongs to does.
  lines = about === "shipping" ? lines.map((l) => (/^New /.test(l.label) ? l : { ...l, label: l.product })) : lines;
  const seen = lines.filter((l) => !l.quiet);
  const products = new Set(seen.map((l) => l.product));
  return `Change ${about}${products.size === 1 && seen.length === 1 && seen[0].label !== "Order" && ![about, seen[0].product].some((w) => fold(w) === fold(seen[0].label)) ? `: ${short(seen[0].label, 60)}` : ""}`;
}

module.exports = { lookAt, planSetup, setupSummary, automaticFooter, topBar, INSTAGRAM, AREAS, WHAT };
