// Every single word, colour, switch and number of the website that the Assistant can find and change: what Studio calls
// words, style, fine-tuning and section fields, the shop's own settings, and the words of its emails. (Plan approved 23
// December 2026, steps 5 and 6; docs/agent-notes/assistant.md.)
//
//   findSettings(ctx, { words })   → up to 30 { key, what, now, … } to choose from
//   "site.set"  { items: [{ key, value, page? }] }
//
// What exists comes from assistantSiteCatalog.json, made out of Studio's own lists (scripts/siteCatalog.ts), and the
// SETTINGS below. Left out on purpose: code pasted into the shop, keys, sign-ins, who can open the admin.
"use strict";
const catalog = require("./assistantSiteCatalog.json");
const { shopDate } = require("./shared/preorder");
const { SITE, plain, readPath, sheet } = require("./assistantPaths");
const { collectionsOf, pageHtml, pageWords } = require("./assistantRecords");

const NOTICES = "settings/notifications";
const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;
const FOUND = 30, MOST = 40;
const fold = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const short = (value, max = 300) => { const s = String(value ?? ""); return s.length > max ? `${s.slice(0, max)}…` : s; };

const PAYS = "This changes what customers pay from their next order.";
const at = (key, group, label, kind, path, over = {}) => ({ key: `setting.${key}`, group, label, kind, at: SITE, path, ...over });
const POLICY = { shipping: "Shipping policy", returns: "Returns policy", privacy: "Privacy policy", terms: "Terms of service", legal: "Legal notice" };
/** The shop's own settings (Settings and Notifications in the admin). `max` counts letters, `least`/`most` are numbers. */
const SETTINGS = [
  at("name", "Shop details", "Shop name", "text", ["info", "name"], { max: 120, needed: true }),
  at("description", "Shop details", "Shop description, for search results", "text", ["info", "description"], { max: 150 }),
  at("email", "Shop details", "Email address shoppers see", "email", ["info", "email"], { needed: true }),
  at("phone", "Shop details", "Phone number", "text", ["location", "phone"], { max: 40 }),
  at("street", "Shop details", "Shop address: street", "text", ["location", "street"], { max: 200 }),
  at("city", "Shop details", "Shop address: city", "text", ["location", "city"], { max: 100 }),
  at("state", "Shop details", "Shop address: province", "text", ["location", "state"], { max: 60 }),
  at("zip", "Shop details", "Shop address: postal code", "text", ["location", "zip"], { max: 20 }),
  at("country", "Shop details", "Shop address: country", "text", ["location", "country"], { max: 60 }),
  ...Object.entries(POLICY).map(([id, label]) => at(`policy.${id}`, "Store policies", label, "long", ["policies", id], { max: 20000, policy: true })),
  at("paused", "Shop open or closed", "Pause the shop (no one can check out)", "toggle", ["maintenance", "enabled"], { warn: { true: "While this is on, nobody can buy anything." } }),
  at("pausedMessage", "Shop open or closed", "Message while the shop is paused", "text", ["maintenance", "message"], { max: 500 }),
  at("underConstruction", "Shop open or closed", "Under construction page in place of the whole website", "toggle", ["design", "showUnderConstruction"], { warn: { true: "While this is on, nobody can see the shop." } }),
  at("holdPerBook", "Checkout limits", "Most copies of one book one shopper can have waiting at checkout", "number", ["stockHolds", "perBook"], { least: 1, most: 99, value: 10, whole: true }),
  at("holdUnits", "Checkout limits", "Most copies in all one shopper can have waiting at checkout", "number", ["stockHolds", "units"], { least: 1, most: 2000, value: 50, whole: true }),
  at("holdOrders", "Checkout limits", "Most open checkouts for one shopper", "number", ["stockHolds", "orders"], { least: 1, most: 50, value: 3, whole: true }),
  at("lowStock", "Stock", "Low stock warning in the admin at this many copies", "number", ["inventory", "lowStockThreshold"], { least: 0, most: 1000, value: 5, whole: true }),
  at("collectTax", "Taxes", "Charge sales tax", "toggle", ["taxes", "collect"], { value: true, warn: { any: PAYS } }),
  at("pickupOn", "Pickup and local delivery", "Offer pickup and local delivery", "toggle", ["localFulfillment", "enabled"], { value: false, warn: { any: "This changes the delivery choices customers see at checkout." } }),
  at("emailName", "Emails", "Name on the shop's emails", "text", ["communications", "fromName"], { max: 80, bare: true }),
  at("emailReplyTo", "Emails", "Where replies to the shop's emails go", "email", ["communications", "replyTo"]),
  { key: "email.brandColor", group: "Emails", label: "Colour of the emails", kind: "color", at: NOTICES, path: ["brand", "brandColor"], value: catalog.emailLook.brandColor },
  { key: "email.emailTheme", group: "Emails", label: "Light or dark emails", kind: "select", options: [["light", "Light"], ["dark", "Dark"]], at: NOTICES, path: ["brand", "emailTheme"], value: catalog.emailLook.emailTheme },
  { key: "email.emailStyle", group: "Emails", label: "Shape of the emails", kind: "select", options: [["classic", "Classic"], ["slip", "Order slip"]], at: NOTICES, path: ["brand", "emailStyle"], value: catalog.emailLook.emailStyle },
  { key: "email.logoUrl", group: "Emails", label: "Logo in the emails", kind: "image", at: NOTICES, path: ["brand", "logoUrl"], alone: true },
  ...[["newOrder", "New order", true], ["shipped", "Order sent", true], ["dailyOrderDigest", "Daily list of orders", false], ["weeklySummary", "Weekly summary", false]]
    .map(([id, label, value]) => ({ key: `alert.${id}`, group: "Emails to you", label, kind: "toggle", at: NOTICES, path: ["shopAlerts", id], value })),
  ...catalog.emails.flatMap(({ id, label, words, on, delayDays, blanks }) => [
    ...Object.entries({ subject: ["Subject", 200], headline: ["Headline", 120], body: ["Words", 5000], buttonText: ["Button", 60], signoff: ["Sign-off", 500] })
      .filter(([f]) => words[f] || f !== "headline").map(([f, [name, max]]) => ({ key: `email.${id}.${f}`, group: `Email: ${label}`, label: name, kind: f === "body" || f === "signoff" ? "long" : "text", max, value: words[f] || "", at: NOTICES, path: [id, f], blanks, needed: f === "subject" || f === "body" })),
    { key: `email.${id}.enabled`, group: `Email: ${label}`, label: "Send this email", kind: "toggle", value: on, at: NOTICES, path: [id, "enabled"] },
    ...(delayDays ? [{ key: `email.${id}.delayDays`, group: `Email: ${label}`, label: "Days to wait before it is sent", kind: "number", least: 1, most: 120, whole: true, value: delayDays, at: NOTICES, path: [id, "delayDays"] }] : []),
  ]),
];

const DEVICE = { desktop: ["", ""], tablet: ["Tablet", ", on a tablet"], mobile: ["Mobile", ", on a phone"] };
const styleEntry = (f) => ({ ...f, key: `look.${f.key}`, at: SITE, path: ["design", ...f.key.split(".")], look: true });
const LISTED = new Map([
  ...catalog.words.map((w) => [`words.${w.key}`, { ...w, key: `words.${w.key}`, kind: w.long ? "long" : "text", max: 2000, at: SITE, path: ["design", "copy", w.key], word: w.key }]),
  ...catalog.style.map((f) => [`look.${f.key}`, styleEntry(f)]),
  ...SETTINGS.map((s) => [s.key, s]),
]);
/** One control of one part of the shop on one screen: spelled out when asked for, 16,000 of them are never listed. */
function fineEntry(key) {
  const name = key.replace(/^look\.regions\./, "");
  const part = catalog.fine.parts.filter((p) => name.startsWith(p.id) && /^[A-Z]/.test(name.slice(p.id.length))).sort((a, b) => b.id.length - a.id.length)[0];
  if (!part) return null;
  const rest = name.slice(part.id.length);
  const device = rest.startsWith("Tablet") ? "tablet" : rest.startsWith("Mobile") ? "mobile" : "desktop";
  const suffix = rest.slice(DEVICE[device][0].length), control = catalog.fine.controls[suffix];
  if (!control || part.without.includes(suffix)) return null;
  return { ...control, key: `look.regions.${name}`, label: `${part.label}: ${control.label.toLowerCase()}${DEVICE[device][1]}`, group: part.group, at: SITE, path: ["design", "regions", name], look: true };
}
const entryFor = (key) => LISTED.get(key) || (String(key).startsWith("look.regions.") ? fineEntry(String(key)) : null);

const SURFACES = catalog.surfaces;
const surfacesOf = (design) => Object.keys(design || {}).filter((k) => SURFACES.includes(k) || /^(page:|(productPage|collectionPage)~)/.test(k)).filter((k) => plain(design[k]));

/** "home", "the shop page", "About": the part of the design that page is, and its name. */
async function pageNamed({ db, get, refuse }, said, { groups = false } = {}) {
  const wanted = fold(said).replace(/^the | page$/g, "");
  const all = [...catalog.pages, ...(groups ? catalog.everyPage : [])];
  const ALSO = { homepage: "heroPage", front: "heroPage", shop: "storefront", catalog: "storefront", book: "productPage", bag: "cartPage", account: "accountPage", artist: "artistPage", artists: "artistsPage", popup: "overlaySections", "pop up": "overlaySections" };
  const own = all.find((p) => p.id === said || fold(p.label) === wanted || p.id === ALSO[wanted]);
  if (own) return { id: own.id, name: own.label, everyPage: catalog.everyPage.some((g) => g.id === own.id) };
  const pages = (await get(db.collection("pages").limit(200))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const found = pages.find((p) => p.id === said || `page:${p.slug}` === said || p.slug === said || fold(p.title) === wanted || fold(p.title) === fold(said));
  if (!found) refuse(`There's no page called ${short(said, 60)}. There is ${[...all.map((p) => p.label), ...pages.map((p) => p.title)].slice(0, 30).join(", ")}.`);
  return { id: `page:${found.slug}`, name: found.title, custom: true };
}

/** What is shown now: the setting itself, or the shop's built-in value when nothing was ever chosen. */
function valueNow(entry, docs) {
  const doc = docs[entry.at] || {};
  const own = readPath(doc, entry.path);
  if (own !== null && own !== undefined) return own;
  if (entry.word) { const older = readPath(doc, ["design", entry.word]); if (older !== null && older !== undefined) return older; if (entry.word === "footerAbout" && doc.info?.description) return doc.info.description; }
  return entry.value ?? null;
}
/** A look nobody ever chose isn't missing: the shop's design decides it. */
const blankOf = (entry) => (entry.kind === "toggle" ? "Off" : entry.look ? "The shop's usual" : "Nothing");
function showIn(entry, value) {
  if (value === null || value === undefined || value === "") return blankOf(entry);
  if (entry.kind === "toggle") return value === true ? "On" : "Off";
  if (entry.options) return entry.options.find(([v]) => String(v) === String(value))?.[1] || String(value);
  if (entry.kind === "richtext" || entry.policy) return pageWords(value);
  if (entry.kind === "image") return "A photo";
  return `${typeof value === "object" ? JSON.stringify(value) : value}${typeof value === "number" && entry.suffix ? entry.suffix : ""}`;
}

/** The owner's value as this control keeps it. Refuses, with what would do, anything it can't hold. */
async function fitted(ctx, entry, value) {
  const { refuse } = ctx;
  const name = entry.label.replace(/ \([^)]*\)$/, "");
  if (value === null || value === "") {
    if (entry.needed) refuse(`${name} can't be empty.`);
    // Empty words stay empty on purpose; any other control goes back to the shop's own choice.
    return entry.word || ["text", "textarea", "long"].includes(entry.kind) ? "" : null;
  }
  switch (entry.kind) {
    case "toggle": {
      const said = fold(value);
      if (value === true || ["true", "on", "yes", "show"].includes(said)) return true;
      if (value === false || ["false", "off", "no", "hide"].includes(said)) return false;
      return refuse(`${name} is on or off.`);
    }
    case "range": case "number": {
      const n = Number(String(value).replace(/[^\d.-]/g, "")), least = entry.min ?? entry.least, most = entry.max ?? entry.most;
      if (!/\d/.test(String(value)) || !Number.isFinite(n) || (least !== undefined && n < least) || (most !== undefined && n > most) || (entry.whole && !Number.isInteger(n))) refuse(`${name} takes a number${least !== undefined && most !== undefined ? ` from ${least} to ${most}` : ""}.`);
      return n;
    }
    case "select": {
      const found = entry.options.find(([v]) => String(v) === String(value)) || entry.options.find(([v, l]) => fold(l) === fold(value) || (fold(v) && fold(v) === fold(value)));
      if (!found) refuse(`${name} can be ${entry.options.map(([, l]) => l).slice(0, 40).join(", ")}.`);
      return found[0];
    }
    case "color": {
      const said = String(value).trim();
      if (!/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(said) && said !== "transparent") refuse(`${name} takes a colour such as #1f4d3a.`);
      return said.toLowerCase();
    }
    case "email": if (!EMAIL.test(String(value).trim())) refuse("That doesn't look like an email address."); return String(value).trim();
    case "link": return linkFor(ctx, value, name);
    case "video": if (!/^https:\/\/\S+$/i.test(String(value).trim())) refuse(`${name} takes the web address of a video, starting with https://.`); return String(value).trim();
    case "date": if (Number.isNaN(Date.parse(String(value)))) refuse(`${name} takes a day, such as 2027-01-31.`); return String(value).trim().slice(0, 16);
    case "richtext": return pageHtml(String(value).slice(0, 20000));
    case "category": {
      const found = collectionsOf(await ctx.settings()).find((c) => c.names.some((n) => fold(n) === fold(value)));
      return found ? found.name : refuse(`There's no collection called ${short(value, 60)}.`);
    }
    case "book": return (await bookIds(ctx, [value]))[0];
    case "books": return (await bookIds(ctx, Array.isArray(value) ? value : String(value).split(","))).join(", ");
    case "list": {
      if (!Array.isArray(value) || value.length > 30) refuse(`${name} takes a list.`);
      const out = [];
      for (const row of value) out.push(entry.itemFields ? Object.fromEntries(await Promise.all(entry.itemFields.map(async (f) => [f.key, f.kind === "link" && row?.[f.key] ? await linkFor(ctx, row[f.key], f.label) : short(row?.[f.key] ?? "", 500)]))) : typeof row === "string" ? row : short(row?.text ?? row?.label ?? JSON.stringify(row), 500));
      return out;
    }
    default: {
      const said = String(value).trim();
      const max = entry.max && !entry.look ? entry.max : 4000;
      if (said.length > max) refuse(`${name} can be ${max} letters at most. That is ${said.length}.`);
      if (entry.bare && /[<>"\r\n]/.test(said)) refuse(`${name} can't hold < > or quote marks.`);
      if (/<\s*(script|style|iframe)\b|javascript:/i.test(said)) refuse("Code can't be added here. Paste it by hand in Studio.");
      if (entry.blanks) {
        const wrong = [...said.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]).filter((t) => !entry.blanks.includes(t) || (t === "items_table" && !entry.key.endsWith(".body")));
        if (wrong.length) refuse(`This email can't fill in {{${wrong[0]}}} there. It can use ${entry.blanks.map((b) => `{{${b}}}`).join(", ")}.`);
      }
      return said;
    }
  }
}
async function bookIds({ db, get, refuse }, wanted) {
  const ids = [];
  for (const said of wanted.map((w) => String(w).trim()).filter(Boolean)) {
    const snap = /^[\w-]{1,128}$/.test(said) ? await get(db.collection("books").doc(said)) : null;
    if (!snap?.exists) refuse("Use the ids of books from the book list.");
    ids.push(said);
  }
  return ids;
}
/** Where a link may go: a page of the shop, a book or collection by its address, a website, an email address. */
function linkFor({ refuse }, value, name = "The link") {
  const said = String(value).trim();
  if (EMAIL.test(said)) return `mailto:${said}`;
  if (/^(\/(?!\/)\S*|https:\/\/\S+|mailto:\S+|tel:[+\d() -]+|#[\w-]*)$/i.test(said)) return said.slice(0, 500);
  return refuse(`${name} takes a page of the shop such as /collections/zines or /page/about, a web address starting with https://, or an email address.`);
}

const URLS = (item) => [...(item.variants || [])].sort((a, b) => (a.w || 0) - (b.w || 0));
/** A photo that is already in the shop: from Studio's library by its id, or a book's own by its address. */
async function photoFor({ db, get, refuse }, value) {
  const said = String(value?.id ?? value).trim();
  if (/^[\w-]{1,128}$/.test(said)) {
    const snap = await get(db.collection("media").doc(said));
    const item = snap.exists ? snap.data() : null, copies = item ? URLS(item) : [];
    if (copies.length) {
      return { url: copies.at(-1).url, name: item.alt || item.name || "a photo", focal: [item.focalX, item.focalY],
        ref: { id: said, src: copies.at(-1).url, srcset: copies.filter((v) => v.w > 0 && v.url).map((v) => ({ url: v.url, w: v.w })), ...(item.width > 0 && item.height > 0 ? { width: item.width, height: item.height } : {}), alt: String(item.alt || "").trim() } };
    }
  }
  if (/^https:\/\//.test(said)) {
    const books = (await get(db.collection("books").limit(400))).docs.map((d) => d.data());
    const owner = books.find((b) => (Array.isArray(b.photos) ? b.photos : []).some((p) => (typeof p === "string" ? p : p?.url) === said));
    if (owner) return { url: said, name: `a photo of ${owner.title}`, ref: null, focal: [] };
  }
  return refuse("Choose a photo that is already in the shop: look at the photos first. A new one is uploaded by hand.");
}

/**
 * Puts one value in one control. `base` = the path of what holds it (a page's part of the design, or a section's
 * settings) when it isn't the shop-wide place.
 */
async function setControl(ctx, paper, entry, value, { path = entry.path, product, from } = {}) {
  const doc = await paper.open(entry.at);
  const label = entry.label;
  if (entry.kind === "image" && value) {
    const photo = await photoFor(ctx, value);
    const now = readPath(doc, path);
    const changed = paper.set(entry.at, path, photo.url, { label, product, from: now ? "Another photo" : "No photo", show: () => photo.name });
    if (changed && !entry.alone) {
      const side = (suffix) => [...path.slice(0, -1), `${path.at(-1)}${suffix}`];
      paper.set(entry.at, side("__media"), photo.ref, { label, product, quiet: true });
      for (const [i, axis] of ["X", "Y"].entries()) if (readPath(doc, side(`__focal${axis}`)) !== null || (photo.focal[i] > 0 && photo.focal[i] !== 50)) paper.set(entry.at, side(`__focal${axis}`), photo.focal[i] > 0 ? Math.round(photo.focal[i]) : null, { label, product, quiet: true });
    }
    return changed;
  }
  const to = await fitted(ctx, entry, value);
  return paper.set(entry.at, path, to, { label, product, blank: blankOf(entry), show: (v) => showIn(entry, v), ...(from === undefined ? {} : { from }) });
}

/** A design that is only on for a while would take the change away with it when it ends. */
async function designFree({ db, get, now, refuse }) {
  const entries = (await get(db.collection("themeSchedule").where("status", "==", "live"))).docs.map((d) => d.data()).filter((e) => e.kind === "campaign");
  if (entries.length) refuse(`The design “${short(entries[0].name, 60)}” is on until ${entries[0].endAt ? shopDate(new Date(entries[0].endAt)) : "it is ended"}, and what is changed meanwhile goes with it. End it in Studio first, or ask again after.`);
  const next = (await get(db.collection("themeSchedule").where("status", "==", "scheduled"))).docs.map((d) => d.data()).filter((e) => e.startAt && Date.parse(e.startAt) > now.getTime()).sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  return next ? `The design “${short(next.name, 60)}” goes live on ${shopDate(new Date(next.startAt))} and was made before this change, so it won't have it.` : "";
}

/** A plan's own helpers: the settings as they are, and one working paper for all its steps. */
function planning({ db, get, now, refuse }) {
  const paper = sheet({ db, get, refuse });
  return { ctx: { db, get, now, refuse, settings: () => paper.open(SITE) }, paper };
}

async function planSet(deps, request) {
  const { ctx, paper } = planning(deps);
  const { refuse } = ctx;
  const items = Array.isArray(request.items) ? request.items : [];
  if (!items.length || items.length > MOST) refuse(`Choose between 1 and ${MOST} things to change.`);
  const warns = new Set();
  for (const item of items) {
    const key = String(item?.key || ""), value = item?.value === undefined ? "" : item.value;
    if (key.startsWith("on.")) { await setOnPage(ctx, paper, key, value); warns.add(await designFree(ctx)); continue; }
    const entry = entryFor(key);
    if (!entry) refuse(`There's nothing called ${short(key, 80)}. Use a key that find_setting gave.`);
    const design = entry.path[0] === "design" && !key.startsWith("setting.");
    if (design) warns.add(await designFree(ctx));
    const doc = await paper.open(entry.at);
    const before = valueNow(entry, { [entry.at]: doc });
    let path = entry.path, product = entry.group;
    if (item?.page) {
      if (!design) refuse(`${entry.label} is the same on every page.`);
      const page = await pageNamed(ctx, item.page);
      path = ["design", page.id, ...entry.path.slice(1)];
      product = `${entry.group}, only on ${page.name}`;
    }
    const own = item?.page ? readPath(doc, path) : null;
    const changed = await setControl(ctx, paper, entry, value, { path, product, from: showIn(entry, own ?? before) });
    // The same thing chosen for one page alone would hide the new value there.
    if (design && !item?.page) {
      const rest = entry.path.slice(1), merged = ["copy", "regions"].includes(rest[0]);
      for (const surface of surfacesOf(doc.design)) paper.set(SITE, ["design", surface, ...(merged ? rest : rest.slice(0, 1))], null, { label: entry.label, product, quiet: true });
    }
    if (changed && entry.warn) warns.add(entry.warn.any || entry.warn[String(readPath(await paper.open(entry.at), path))] || "");
    if (changed && entry.at === NOTICES && entry.key.endsWith(".enabled") && value !== true) warns.add("Customers stop getting this email.");
  }
  return { lines: paper.lines, warn: [...warns].filter(Boolean).join(" ") };
}
function setSummary({ lines }) {
  const seen = lines.filter((l) => !l.quiet), groups = [...new Set(seen.map((l) => l.product))];
  if (seen.length === 1) return `Change “${seen[0].label.replace(/ \([^)]*\)$/, "")}”`;
  return groups.length === 1 ? `Change ${seen.length} things in ${groups[0]}` : `Change ${seen.length} things on the website`;
}

// ── Fields of the sections on a page. key = on.<page>|<section>|<field>, or on.<page>|<section>|<item>|<field> ──────
const kindOf = (type) => catalog.sections.find((s) => s.type === type);
const pathOfPage = (page) => (page.everyPage ? ["design", page.id] : ["design", page.id, "sections"]);
/** The controls of a section (or of one of its items): its own and, for a section, how it looks. */
const controlsOf = (type, item) => { const kind = kindOf(type); return item ? kind?.items?.fields || [] : [...(kind?.fields || []), ...catalog.sectionLook.filter((f) => !kind?.fields.some((own) => own.key === f.key))]; };
async function setOnPage(ctx, paper, key, value) {
  const [said, sectionId, ...rest] = key.slice(3).split("|");
  const page = await pageNamed(ctx, said, { groups: true });
  const doc = await paper.open(SITE);
  const base = [...pathOfPage(page), `#${sectionId}`], section = readPath(doc, base);
  if (!section || !rest.length) ctx.refuse("That part of the page isn't there. Look at the page first.");
  const itemId = rest.length > 1 ? rest[0] : "", name = rest.at(-1), kind = kindOf(section.type);
  const control = controlsOf(section.type, itemId).find((f) => f.key === name);
  if (!control) ctx.refuse(`${kind?.label || "That part"} has no ${short(name, 60)}. It has ${controlsOf(section.type, itemId).map((f) => f.key).join(", ")}.`);
  const holder = [...base, "settings", ...(itemId ? [kind.items.key, `#${itemId}`] : [])];
  if (readPath(doc, holder) === undefined || (itemId && readPath(doc, holder) === null)) ctx.refuse("That isn't on the page any more. Look at the page first.");
  return setControl(ctx, paper, { ...control, at: SITE }, value, { path: [...holder, name], product: `${page.name}: ${section.label || kind?.label || "a section"}` });
}

/** Every word written into a section, for finding "Fall books are here" wherever it stands. */
function wordsOnPages(design, pages) {
  const out = [], names = new Map([...catalog.pages, ...catalog.everyPage].map((p) => [p.id, p.label]));
  const lists = [...surfacesOf(design).map((id) => [id, design[id].sections]), ...catalog.everyPage.map((g) => [g.id, design?.[g.id]])].filter(([, list]) => Array.isArray(list));
  for (const [id, list] of lists) {
    const page = names.get(id) || pages.find((p) => `page:${p.slug}` === id)?.title || id;
    for (const section of list.filter((s) => s?.id && s.settings)) {
      const kind = kindOf(section.type);
      const read = (record, item, prefix) => { for (const f of controlsOf(section.type, item)) if (["text", "textarea", "richtext", "link"].includes(f.kind) && typeof record[f.key] === "string" && record[f.key]) out.push({ key: `on.${id}|${section.id}|${prefix}${f.key}`, what: `${page}: ${section.label || kind.label}, ${f.label}`, now: short(f.kind === "richtext" ? pageWords(record[f.key]) : record[f.key]) }); };
      if (!kind) continue;
      read(section.settings, false, "");
      for (const item of Array.isArray(section.settings[kind.items?.key]) ? section.settings[kind.items.key] : []) if (item?.id) read(item, true, `${item.id}|`);
    }
  }
  return out;
}

const NOISE = new Set("the a an of on in to for my our is are at and or with it its change make set what does say says website page shop".split(" "));
/** The controls that fit these words best, with what each holds now. */
async function findSettings({ db, get }, { words } = {}) {
  // Studio calls the shop's main colour its accent.
  words = String(words ?? "").replace(/\b(?:main|brand|button) colou?r\b/i, "accent colour");
  const wanted = [...new Set(fold(words).split(" ").filter((w) => w.length > 1 && !NOISE.has(w)))].map((w) => w.replace(/colour/, "color").replace(/(?<=...)s$/, ""));
  if (!wanted.length) return { error: "Say what to look for, such as “add to bag button” or “returns policy”." };
  const [site, notices, pageSnap] = await Promise.all([get(db.collection("settings").doc("website")), get(db.collection("settings").doc("notifications")), get(db.collection("pages").limit(200))]);
  const docs = { [SITE]: site.exists ? site.data() || {} : {}, [NOTICES]: notices.exists ? notices.data() || {} : {} };
  const phrase = fold(words);
  const score = (name, group, now) => {
    const label = fold(name).replace(/colour/g, "color"), about = fold(group).replace(/colour/g, "color"), text = fold(short(now, 2000));
    let n = text && phrase.length > 3 && (text === phrase || ` ${text} `.includes(` ${phrase} `)) ? 12 : 0;
    if (label === phrase) n += 14;
    for (const w of wanted) n += (label.includes(w) ? 3 : 0) + (about.includes(w) ? 2 : 0) + (text.includes(w) ? 1 : 0);
    // Of two that fit as well, the one that is about nothing else comes first.
    return n && n - Math.min(1.5, label.split(" ").length / 10);
  };
  const hits = [];
  const show = (entry) => {
    const now = valueNow(entry, docs);
    return { key: entry.key, what: `${entry.group}: ${entry.label}`, now: short(showIn(entry, now)), ...(entry.options && entry.options.length <= 25 ? { choices: entry.options.map(([, l]) => l) } : {}), ...((entry.min ?? entry.least) !== undefined ? { from: entry.min ?? entry.least, to: entry.max ?? entry.most } : {}), ...(entry.kind === "color" ? { takes: "a colour such as #1f4d3a" } : entry.kind === "image" ? { takes: "a photo's id" } : {}), ...(entry.blanks ? { canFillIn: entry.blanks.map((b) => `{{${b}}}`) } : {}) };
  };
  for (const entry of LISTED.values()) {
    const points = score(entry.label, entry.group, valueNow(entry, docs));
    if (points >= 2) hits.push([points + (entry.key.startsWith("setting.") ? 3 : 0), () => show(entry)]);
  }
  const words_ = wordsOnPages(docs[SITE].design, pageSnap.docs.map((d) => d.data()));
  for (const row of words_) { const points = score(row.what, "", row.now); if (points >= 2) hits.push([points + 1, () => row]); }
  const fine = [];
  const devices = [...(wanted.some((w) => /phone|mobile/.test(w)) ? ["mobile"] : []), ...(wanted.includes("tablet") ? ["tablet"] : [])];
  for (const part of catalog.fine.parts) {
    const about = score(part.label, part.group, "");
    if (about < 2) continue;
    for (const [suffix, control] of Object.entries(catalog.fine.controls)) {
      const points = score(control.label, "", "");
      if (points && !part.without.includes(suffix)) for (const d of devices.length ? devices : ["desktop"]) fine.push([about + points - 1, () => show(fineEntry(`look.regions.${part.id}${DEVICE[d][0]}${suffix}`))]);
    }
  }
  const best = [...hits, ...fine].sort((a, b) => b[0] - a[0]).slice(0, FOUND);
  if (!best.length) return { found: [], note: "Nothing by that name. Try other words, or look_at the page itself." };
  return { found: best.map(([, make]) => make()), note: "Change these with change_setting. For adding, moving or hiding parts of a page, menus, messages, shipping, taxes or pickup use look_at." };
}

module.exports = {
  findSettings, planning, planSet, setSummary, setControl, setOnPage, designFree, pageNamed, pathOfPage, kindOf, controlsOf, surfacesOf, showIn, photoFor, linkFor, bookIds, fitted, entryFor, catalog, fold, short, PAYS, NOTICES, EMAIL, URLS,
};
