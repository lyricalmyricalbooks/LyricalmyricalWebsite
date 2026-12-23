// The rest of the admin's buttons, for the Assistant: Studio's versions, themes, plans and preview links, the link with
// the inventory app, files, and looking after the shop. Same promise as assistantPress.js, whose frame these go through:
// nothing here changes anything, each step only works out one named button from the shop as it stands, and the owner's press
// does it through that screen's own call (src/app/admin/assistant/pressesUpkeep.ts has a line for each `act`).
//
//   design.step  { do, name?, newName?, day?, time?, endDay?, endTime?, days? }
//   link.step    { do, bookId?, editionId?, inventoryId?, field?, day? }
//   shop.step    { do, … }     see SHOP
//   shop.file    { do: library|book_photo|book_video|book_file, bookId?, editionId?, alt? }   the owner picks the file on the card
//
// A refusal names what there is, so a wrong name can be put right. A preview link's address is never in one.
"use strict";
const { openMatches, detailDifferences, detailSignature, linkedForApp, linkableEditions } = require("./inventoryLink");
const { shopDate } = require("./shared/preorder");

const DESIGN = ["save_version", "keep_version", "let_go_version", "rename_version", "delete_version", "save_theme", "rename_theme", "copy_theme", "delete_theme", "plan_publish", "plan_campaign", "cancel_plan", "end_campaign", "make_preview_link", "stop_preview_link"];
const LINK = ["accept_matches", "leave_matches", "match_book", "unmatch_book", "leave_app_books", "bring_back_app_books", "copy_detail", "keep_detail", "check_details", "auto_stock_on", "auto_stock_off", "rehearsal_on", "rehearsal_off", "send_sales_from", "sync_now", "copy_stock"];
const SHOP = ["copy_book", "add_book_field", "rename_book_field", "remove_book_field", "delete_review", "delete_test_orders", "close_privacy_request", "copy_shipping_rates", "save_parcel", "delete_parcel", "live_rates_on", "live_rates_off", "live_rates_countries", "live_rates_extra", "check_everything", "clear_errors", "back_up", "restore_backup", "reset_visit_counts", "tell_google", "send_week_summary", "add_sales_note", "delete_sales_note", "add_board", "show_board", "rename_board", "delete_board"];
const FILES = ["library", "book_photo", "book_video", "book_file"];
const FIELD_KINDS = ["text", "multiline", "number", "date", "url", "image"];
const BOARDS = { desk: "Daily desk", everything: "Everything", money: "Money", marketing: "Marketing", visitors: "Visitors", stock: "Stock", launch: "Launch week" };
const LISTS = ["design_versions", "themes", "design_plans", "preview_links", "match_suggestions", "app_books", "details_that_differ", "book_fields", "parcels", "backups", "shop_errors", "sales_notes", "overview_boards"];
const DETAILS = { title: "Title", author: "Author", isbn: "ISBN", price: "Price" };

const fold = (v) => String(v || "").normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase().replace(/\s+/g, " ");
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const row = (label, words) => ({ label, text: String(words) });
const plainText = (value, max) => String(value ?? "").trim().slice(0, max);
const isoOf = (v) => (typeof v?.toDate === "function" ? v.toDate().toISOString() : String(v || ""));
const dayIn = (v) => isoOf(v).slice(0, 10) || "a day not kept";
const parsed = (snap) => { try { return JSON.parse(snap.data()?.data || "null"); } catch { return null; } };
const versionName = (v) => plainText(v.name || v.label, 80) || "Unnamed";

/** What there is, newest first, without the designs themselves (each is big). Only the shop's own words: a preview link's secret address stays here. */
const KEPT = {
  design_versions: async ({ db, get }) => (await get(db.collection("theme-versions").orderBy("createdAt", "desc").select("name", "label", "kind", "pinned", "createdAt").limit(200))).docs.map((d) => ({ ...d.data(), id: d.id })).filter((v) => v.id !== "draft-latest"),
  themes: async ({ db, get }) => (await get(db.collection("savedThemes").select("name", "savedAt").limit(50))).docs.map((d) => ({ ...d.data(), id: d.id })),
  design_plans: async ({ db, get }) => (await get(db.collection("themeSchedule").select("name", "kind", "status", "startAt", "endAt").limit(200))).docs.map((d) => ({ ...d.data(), id: d.id })).filter((p) => ["scheduled", "live"].includes(p.status)),
  preview_links: async ({ db, get, now }) => (await get(db.collection("previewTokens").select("name", "createdAt", "expiresAt").limit(200))).docs.map((d) => ({ ...d.data(), id: d.id })).filter((p) => Date.parse(isoOf(p.expiresAt)) > now.getTime()),
  book_fields: async ({ db, get }) => (await get(db.collection("settings").doc("bookFields"))).data()?.fields || [],
  parcels: async ({ db, get }) => (await get(db.collection("settings").doc("parcelPresets"))).data()?.presets || [],
  shop_errors: async ({ db, get }) => (await get(db.collection("clientErrors").orderBy("lastSeenAt", "desc").limit(50))).docs.map((d) => ({ ...d.data(), id: d.id })),
  sales_notes: async ({ db, get }) => { const list = parsed(await get(db.collection("adminPrefs").doc("overviewNotes"))); return Array.isArray(list) ? list : []; },
  overview_boards: async ({ db, get }) => { const store = parsed(await get(db.collection("adminPrefs").doc("overviewBoard"))); return (store?.boards || []).map((b) => ({ ...b, open: b.id === store.activeId })); },
};
const linkState = async ({ db, get }) => (await get(db.collection("systemStatus").doc("inventoryLink"))).data() || {};
const matchesOf = (state) => openMatches(state.newMatches?.items, state.links || {}, state.ignoredMatches || {});
/** The differences found at the last check that are still true of the website's own book. */
async function differencesOf(ctx, state) {
  const found = (state.detailDiffs?.items || []).filter((d) => d && d.id);
  if (!found.length) return [];
  const books = (await ctx.get(ctx.db.collection("books").limit(1000))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const apps = [...new Set(found.map((d) => d.inventoryBookId))].map((id) => Object.assign({ id }, ...found.filter((d) => d.inventoryBookId === id).map((d) => ({ [d.field]: d.app }))));
  const still = new Set(detailDifferences(linkedForApp(books, state.links || {}), apps, state.keptDetails || {}).map((d) => `${d.id}${detailSignature(d)}`));
  return found.filter((d) => still.has(`${d.id}${detailSignature(d)}`));
}
const titleOf = (m) => [plainText(m.title || m.bookId, 120), plainText(m.edition, 60)].filter(Boolean).join(", ");
const appTitleOf = (m) => plainText(m.inventoryTitle || m.inventoryBookId, 120);

/** The look-up: what each list holds, in plain facts. */
async function keptList(ctx, input = {}) {
  const what = input.what;
  if (!LISTS.includes(what)) return { refused: `Ask for one of: ${LISTS.join(", ")}.` };
  if (what === "backups") {
    const b = (await ctx.get(ctx.db.collection("systemStatus").doc("backup"))).data() || {};
    return { lastGood: isoOf(b.lastSuccessAt).slice(0, 16) || "never", ...(b.lastError ? { lastProblem: plainText(b.lastError, 200) } : {}), kept: "One for each day. Any day still kept can be put back." };
  }
  if (["match_suggestions", "app_books", "details_that_differ"].includes(what)) {
    const state = await linkState(ctx);
    if (what === "match_suggestions") return { suggestions: matchesOf(state).slice(0, 50).map((m) => ({ website: titleOf(m), inventoryApp: appTitleOf(m), bookId: m.bookId, inventoryId: m.inventoryBookId })) };
    if (what === "app_books") return { onlyInTheInventoryApp: (state.appOnlyBooks?.items || []).slice(0, 100).map((b) => ({ inventoryId: b.id, title: plainText(b.title, 120) })), leftOut: Object.keys(state.ignoredAppBooks || {}).length };
    return { differ: (await differencesOf(ctx, state)).slice(0, 100).map((d) => ({ bookId: d.bookId, detail: d.field, website: d.shop, inventoryApp: d.app })), checked: String(state.detailDiffs?.at || "").slice(0, 10) || "not yet" };
  }
  const all = await KEPT[what](ctx);
  const facts = {
    design_versions: (v) => ({ name: versionName(v), day: dayIn(v.createdAt), kept: v.pinned === true }),
    themes: (t) => ({ name: plainText(t.name, 60), day: dayIn(t.savedAt) }),
    design_plans: (p) => ({ name: plainText(p.name, 80), starts: isoOf(p.startAt).slice(0, 16), ...(p.endAt ? { ends: isoOf(p.endAt).slice(0, 16) } : {}), state: p.status === "live" ? "running now" : "waiting" }),
    preview_links: (p) => ({ name: plainText(p.name, 80), worksUntil: dayIn(p.expiresAt) }),
    book_fields: (f) => ({ name: f.label, kind: f.kind }),
    parcels: (p) => ({ name: p.name, cm: [p.parcel?.length, p.parcel?.width, p.parcel?.height].filter(Boolean).join(" x ") }),
    shop_errors: (e) => ({ page: plainText(e.lastPath, 120), lastSeen: dayIn(e.lastSeenAt), times: Number(e.count) || 1 }),
    sales_notes: (n) => ({ day: n.day, text: plainText(n.text, 80) }),
    overview_boards: (b) => ({ name: plainText(b.name, 60), open: b.open }),
  }[what];
  return { [what]: all.slice(0, 60).map(facts), count: all.length };
}

/** `kit` = assistantActions.js's own helpers. */
function upkeepActions({ refuse, text, isId, day }) {
  /** The one that is meant: its exact name first, then a part of it. A refusal says what there is. */
  const pick = (list, said, nameOf, kind) => {
    const names = () => (list.length ? `There is: ${list.slice(0, 12).map(nameOf).join("; ")}.` : "There are none.");
    if (!list.length) refuse(`There is no ${kind}.`);
    const want = fold(said);
    if (!want) return list.length === 1 ? list[0] : refuse(`Say which ${kind}. ${names()}`);
    const exact = list.filter((x) => fold(nameOf(x)) === want), found = exact.length ? exact : list.filter((x) => fold(nameOf(x)).includes(want));
    if (found.length === 1) return found[0];
    return refuse(found.length ? `More than one ${kind} fits that name. ${names()}` : `I can't find that ${kind}. ${names()}`);
  };
  const need = (value, max, ask) => text(value, max) || refuse(ask);
  const dayWords = (ymd) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const dateWords = (ymd) => dayWords(ymd).replace(/^\w+, /, "");
  const clock = (value, otherwise) => { const said = text(value, 5) || otherwise; return /^([01]\d|2[0-3]):[0-5]\d$/.test(said) ? said : refuse("Give the time as 09:00."); };
  const bookOf = async ({ db, get }, id) => {
    if (!isId(text(id, 128))) refuse("Say which book.");
    const snap = await get(db.collection("books").doc(id));
    return snap.exists ? { ...snap.data(), id: snap.id } : refuse("There's no such book.");
  };
  const draftOf = async ({ db, get }) => { const own = (await get(db.collection("themes").doc("workspace"))).data(); return own?.draft ? own : refuse("Studio has no draft yet. Open Studio once first."); };

  /* ── The website's design ── */
  /** The design a plan or a preview link shows: a saved theme by name, or what is in Studio now. */
  const designOf = async (ctx, name) => {
    if (text(name, 80)) { const t = pick(await KEPT.themes(ctx), name, (x) => x.name || "", "saved theme"); return { themeId: t.id, says: `The saved theme ${t.name}`, state: t.savedAt || "" }; }
    const own = await draftOf(ctx);
    return { rev: Number(own.rev) || 0, says: "The design in Studio as it is now", state: Number(own.rev) || 0 };
  };
  const version = async (ctx, r) => pick(await KEPT.design_versions(ctx), r.name, versionName, "version of the design");
  const theme = async (ctx, r) => pick(await KEPT.themes(ctx), r.name, (t) => t.name || "", "saved theme");
  const plan = async (ctx, r, status, kind) => pick((await KEPT.design_plans(ctx)).filter((p) => p.status === status), r.name, (p) => p.name || "", kind);
  const DESIGN_STEPS = {
    save_version: async (ctx, r) => { const own = await draftOf(ctx), name = need(r.name, 80, "Give this version a name."); return { act: "saveVersion", button: "Keep this version", summary: `Keep the design as it is now, called ${name}`, says: [row("Name", name), row("Holds", "The design in Studio as it is now")], args: { name, rev: Number(own.rev) || 0 }, state: 0 }; },
    keep_version: async (ctx, r) => { const v = await version(ctx, r); if (v.pinned) refuse("It is already kept for good."); return { act: "changeVersion", button: `Keep ${versionName(v)} for good`, summary: `Keep the version ${versionName(v)} for good`, says: [row("From", dayIn(v.createdAt))], args: { id: v.id, patch: { pinned: true } }, state: false }; },
    let_go_version: async (ctx, r) => { const v = await version(ctx, r); if (!v.pinned) refuse("It isn't kept for good."); return { act: "changeVersion", button: "Stop keeping it for good", summary: `Stop keeping the version ${versionName(v)} for good`, says: [row("From", dayIn(v.createdAt))], warn: "It goes by itself once 30 newer versions are there.", args: { id: v.id, patch: { pinned: false } }, state: true }; },
    rename_version: async (ctx, r) => { const v = await version(ctx, r), name = need(r.newName, 80, "Give its new name."); return { act: "changeVersion", button: "Rename it", summary: `Rename the version ${versionName(v)} to ${name}`, says: [row("New name", name)], args: { id: v.id, patch: { name } }, state: versionName(v) }; },
    delete_version: async (ctx, r) => { const v = await version(ctx, r); return { act: "deleteVersion", button: `Delete ${versionName(v)}`, summary: `Delete the version ${versionName(v)}`, says: [row("From", dayIn(v.createdAt))], warn: "You can't go back to it any more. The website itself doesn't change.", args: { id: v.id }, state: v.pinned === true }; },
    save_theme: async (ctx, r) => {
      const own = await draftOf(ctx), name = need(r.name, 60, "Give the theme a name."), all = await KEPT.themes(ctx), same = all.find((t) => fold(t.name) === fold(name));
      if (!same && all.length >= 10) refuse("There are 10 saved themes, which is the most. Delete one first.");
      return { act: "saveTheme", button: same ? `Replace ${same.name}` : "Save it as a theme", summary: `Save the design in Studio as the theme ${name}`, says: [row("Name", name)], warn: same ? "The theme that has this name now is replaced for good." : "", args: { name, rev: Number(own.rev) || 0 }, state: same?.id || "" };
    },
    rename_theme: async (ctx, r) => { const t = await theme(ctx, r), name = need(r.newName, 60, "Give its new name."); if ((await KEPT.themes(ctx)).some((x) => x.id !== t.id && fold(x.name) === fold(name))) refuse("Another theme already has that name."); return { act: "changeTheme", button: "Rename it", summary: `Rename the theme ${t.name} to ${name}`, says: [row("New name", name)], args: { id: t.id, do: "rename", name }, state: t.name }; },
    copy_theme: async (ctx, r) => { const t = await theme(ctx, r); if ((await KEPT.themes(ctx)).length >= 10) refuse("There are 10 saved themes, which is the most. Delete one first."); return { act: "changeTheme", button: `Copy ${t.name}`, summary: `Make a copy of the theme ${t.name}`, says: [], args: { id: t.id, do: "copy" }, state: t.name }; },
    delete_theme: async (ctx, r) => { const t = await theme(ctx, r); return { act: "changeTheme", button: `Delete ${t.name}`, summary: `Delete the saved theme ${t.name}`, says: [row("Saved", dayIn(t.savedAt))], warn: "It is gone for good. The website itself doesn't change.", args: { id: t.id, do: "delete" }, state: t.name }; },
    plan_publish: (ctx, r) => planned(ctx, r, "publish"),
    plan_campaign: (ctx, r) => planned(ctx, r, "campaign"),
    cancel_plan: async (ctx, r) => { const p = await plan(ctx, r, "scheduled", "planned design"); return { act: "cancelPlan", button: `Cancel ${p.name}`, summary: `Cancel the planned design ${p.name}`, says: [row("Would have started", isoOf(p.startAt).slice(0, 10))], args: { id: p.id }, state: isoOf(p.startAt) }; },
    end_campaign: async (ctx, r) => { const p = await plan(ctx, r, "live", "design campaign running now"); if (p.kind !== "campaign") refuse("That design was published for good, so there is nothing to switch back."); return { act: "endCampaign", button: `End ${p.name} now`, summary: `End the design campaign ${p.name}`, says: [row("Then", "The design from before comes back, within 15 minutes")], args: { id: p.id }, state: isoOf(p.endAt) }; },
    make_preview_link: async (ctx, r) => {
      const days = r.days === undefined ? 7 : Number(r.days);
      if (!(Number.isInteger(days) && days >= 1 && days <= 30)) refuse("A preview link can work for 1 to 30 days.");
      const design = await designOf(ctx, r.name);
      return { act: "makePreview", button: "Make the link", summary: `Make a preview link that works for ${plural(days, "day")}`, says: [row("Shows", design.says)], warn: "Anyone who has the link can see the design until it stops.", args: { days, themeId: design.themeId || "", rev: design.rev ?? null }, state: design.state };
    },
    stop_preview_link: async (ctx, r) => { const p = pick(await KEPT.preview_links(ctx), r.name, (x) => x.name || "", "preview link"); return { act: "stopPreview", button: "Stop this link", summary: `Stop the preview link of ${text(p.name, 80)}`, says: [row("Would have worked until", dayIn(p.expiresAt))], warn: "Whoever has it can't open it any more.", args: { token: p.id }, state: isoOf(p.expiresAt) }; },
  };
  async function planned(ctx, r, kind) {
    const start = day(r.day);
    if (!start) refuse("Say which day it should start.");
    const startLocal = `${start}T${clock(r.time, "09:00")}`, campaign = kind === "campaign", end = campaign ? day(r.endDay) : "";
    if (campaign && !end) refuse("Say which day it should end. The design from before then comes back by itself.");
    const endLocal = campaign ? `${end}T${clock(r.endTime, "23:45")}` : "";
    if (start < shopDate(ctx.now)) refuse("That day has gone by.");
    if (campaign && endLocal <= startLocal) refuse("It has to end after it starts.");
    const design = await designOf(ctx, r.name), name = text(r.newName, 80) || (design.themeId ? design.says.replace("The saved theme ", "") : `Design for ${dayWords(start)}`);
    return {
      act: "planDesign", button: campaign ? "Plan this campaign" : `Publish it on ${dayWords(start)}`, summary: `${campaign ? "Plan the design campaign" : "Plan to publish the design"} ${name}`,
      says: [row("Design", design.says), row("Starts", `${dayWords(start)}, ${startLocal.slice(11)} Toronto time`), ...(campaign ? [row("Ends", `${dayWords(end)}, ${endLocal.slice(11)}, and the design from before comes back`)] : [])],
      warn: "Shoppers see it by itself when the time comes. You can cancel it until then.",
      args: { kind, name, startLocal, endLocal, themeId: design.themeId || "", rev: design.rev ?? null }, state: design.state,
    };
  }

  /* ── The link with the inventory app ── */
  const matchFor = (state, r) => {
    const all = matchesOf(state);
    if (!all.length) refuse("No matches are waiting for you.");
    const chosen = r.bookId ? all.filter((m) => m.bookId === r.bookId) : all;
    return chosen.length ? chosen.slice(0, 50) : refuse("No match is suggested for that book.");
  };
  const differenceFor = async (ctx, state, r) => {
    const all = await differencesOf(ctx, state), of = all.filter((d) => d.bookId === r.bookId && (!r.field || d.field === r.field));
    if (!of.length) refuse(all.length ? "Nothing differs for that book." : "Nothing differs between the two apps, as far as the last check knows.");
    if (of.length > 1) refuse(`More than one detail differs for that book: ${of.map((d) => d.field).join(", ")}. Say which.`);
    return of[0];
  };
  const both = (d) => [row("Detail", DETAILS[d.field] || d.field), row("On the website", d.shop || "Nothing"), row("In the inventory app", d.app || "Nothing")];
  const option = (act, button, summary, says, warn, args) => ({ act, button, summary, says, warn, args });
  const LINK_STEPS = {
    accept_matches: async (ctx, r, state) => { const list = matchFor(state, r); return option("acceptMatches", list.length === 1 ? "Match this book" : `Match ${list.length} books`, `Match ${plural(list.length, "book")} to the inventory app`, list.map((m) => row(titleOf(m), appTitleOf(m))), "From then on the inventory app's count is the one shoppers buy from.", { keys: list.map((m) => m.key) }); },
    leave_matches: async (ctx, r, state) => { const list = matchFor(state, r); return option("ignoreMatches", list.length === 1 ? "These aren't the same book" : `Leave out these ${list.length}`, `Leave out ${plural(list.length, "suggested match", "suggested matches")}`, list.map((m) => row(titleOf(m), appTitleOf(m))), "They aren't suggested again.", { matches: list.map((m) => ({ key: m.key, inventoryBookId: m.inventoryBookId })) }); },
    match_book: async (ctx, r, state) => {
      const b = await bookOf(ctx, r.bookId), app = text(r.inventoryId, 200) || refuse("Say which book in the inventory app.");
      const edition = text(r.editionId, 128) || null, spot = linkableEditions([b]).find((e) => (e.variantId || null) === edition);
      if (!spot) refuse((b.variants || []).length ? "Say which edition of it." : "Only printed books can be matched.");
      const now = state.links?.[b.id]?.[edition || "_"];
      if (now) refuse(now === app ? "They are already matched." : "It is matched to another book in the inventory app. Unmatch it first.");
      if (Object.values(state.links || {}).some((e) => Object.values(e || {}).includes(app))) refuse("That book in the inventory app is already matched to another one here.");
      const known = [...(state.appBookIndex?.items || []), ...(state.appOnlyBooks?.items || [])].find((x) => x.id === app);
      return option("matchBook", "Match these two", `Match ${text(b.title, 120)} to the inventory app`, [row("On the website", text(b.title, 120)), row("In the inventory app", known ? text(known.title, 120) : app)], "From then on the inventory app's count is the one shoppers buy from.", { bookId: b.id, inventoryBookId: app, variantId: edition });
    },
    unmatch_book: async (ctx, r, state) => {
      const b = await bookOf(ctx, r.bookId), own = state.links?.[b.id];
      if (!own || !Object.keys(own).length) refuse("That book isn't matched.");
      const edition = text(r.editionId, 128), key = edition || (Object.keys(own).length === 1 ? Object.keys(own)[0] : refuse("Say which edition of it."));
      if (!own[key]) refuse("That edition isn't matched.");
      return option("unmatchBook", "Unmatch this book", `Unmatch ${text(b.title, 120)} from the inventory app`, [row("Its stock", "Stays as it is, and you count it here from then on")], "The inventory app no longer hears about its website sales.", { bookId: b.id, key, inventoryBookId: own[key] });
    },
    leave_app_books: async (ctx, r, state) => { const list = (state.appOnlyBooks?.items || []).filter((b) => !state.ignoredAppBooks?.[b.id] && (!r.inventoryId || b.id === r.inventoryId)).slice(0, 100); if (!list.length) refuse("No such book is waiting to be added."); return option("leaveAppBooks", `Don't add ${list.length === 1 ? "it" : `these ${list.length}`}`, `Leave ${plural(list.length, "book")} of the inventory app off the website`, list.slice(0, 20).map((b) => row("Book", text(b.title, 120))), "They aren't suggested again until you bring them back.", { ids: list.map((b) => b.id), on: true }); },
    bring_back_app_books: async (ctx, r, state) => { const ids = Object.keys(state.ignoredAppBooks || {}).filter((id) => !r.inventoryId || id === r.inventoryId).slice(0, 100); if (!ids.length) refuse("No book was left out."); return option("leaveAppBooks", `Suggest ${ids.length === 1 ? "it" : `these ${ids.length}`} again`, `Suggest ${plural(ids.length, "left-out book")} again`, ids.slice(0, 20).map((id) => row("Book", text((state.appBookIndex?.items || []).find((b) => b.id === id)?.title, 120) || id)), "", { ids, on: false }); },
    copy_detail: async (ctx, r, state) => { const d = await differenceFor(ctx, state, r), b = await bookOf(ctx, d.bookId); if (!d.app) refuse("The inventory app has nothing to copy for it."); return option("copyDetail", `Use ${d.app}`.slice(0, 80), `Copy the ${(DETAILS[d.field] || d.field).toLowerCase()} of ${text(b.title, 120)} from the inventory app`, both(d), "Shoppers see it right away.", { id: d.id, signature: detailSignature(d) }); },
    keep_detail: async (ctx, r, state) => { const d = await differenceFor(ctx, state, r), b = await bookOf(ctx, d.bookId); return option("keepDetail", "Leave them different", `Leave the ${(DETAILS[d.field] || d.field).toLowerCase()} of ${text(b.title, 120)} different in the two apps`, both(d), "It isn't mentioned again unless one of them changes.", { id: d.id, signature: detailSignature(d) }); },
    check_details: async () => option("checkDetails", "Check both apps now", "Compare every book's details in the two apps", [], "", {}),
    auto_stock_on: async (ctx, r, state) => { if (state.autoSync) refuse("It is already on."); if (!state.firstApplyAt) refuse("Copy the stock numbers over once first."); return option("linkOption", "Keep the stock the same by itself", "Switch on automatic stock from the inventory app", [], "The website's stock then follows the inventory app without asking.", { autoSync: true }); },
    auto_stock_off: async (ctx, r, state) => { if (!state.autoSync) refuse("It is already off."); return option("linkOption", "Switch automatic stock off", "Switch off automatic stock from the inventory app", [], "The website can then sell a copy that already went elsewhere.", { autoSync: false }); },
    rehearsal_on: async () => option("linkOption", "Practise for 24 hours", "Practise with test orders on the link with the inventory app", [], "", { rehearsal: true }),
    rehearsal_off: async (ctx, r, state) => { if (!state.rehearsalUntil) refuse("It isn't practising."); return option("linkOption", "Stop practising", "Stop practising with test orders on the link with the inventory app", [], "", { rehearsal: false }); },
    send_sales_from: async (ctx, r, state) => {
      const from = day(r.day);
      if (!from) refuse("Say from which day.");
      if (from > shopDate(ctx.now)) refuse("The first day can't be in the future.");
      if (state.startDay && from >= state.startDay) refuse(`Website sales are already sent from ${state.startDay}. Only an earlier day is possible.`);
      return option("sendSalesFrom", `Send every sale since ${dateWords(from)}`, `Send website sales to the inventory app from ${dateWords(from)}`, [row("Sent now from", state.startDay || "Not yet")], "Orders that were sent can't be taken back out of the inventory app from here.", { day: from });
    },
    sync_now: async (ctx, r, state) => { if (!state.startDay && !state.firstApplyAt) refuse("The link isn't set up yet."); return option("syncNow", "Bring both apps up to date", "Bring the two apps up to date now", [row("Last time", String(state.lastRunAt || "").slice(0, 16).replace("T", " ") || "Not yet")], "", {}); },
    copy_stock: async (ctx, r, state) => { if (!Object.keys(state.links || {}).length) refuse("No book is matched yet."); return option("copyStock", "Copy the stock numbers over", "Copy the inventory app's stock numbers to the website", [row("Books matched", Object.keys(state.links).length)], "The website's own count of those books is replaced. Readers waiting for one that is back get their email.", {}); },
  };

  /* ── Looking after the shop ── */
  const parcelNumber = (value, label) => { const n = Number(value); return n > 0 && n <= 300 ? String(n) : refuse(`Give the ${label} in centimetres.`); };
  const shippo = async ({ db, get }) => (await get(db.collection("private-integrations").doc("shippo"))).data() || {};
  const regionName = (code) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch { return code; } };
  const codesOf = (list) => [...new Set((Array.isArray(list) ? list : []).map((c) => text(c, 60)).filter(Boolean).map((said) => {
    if (/^[A-Za-z]{2}$/.test(said)) return said.toUpperCase();
    for (let a = 65; a <= 90; a += 1) for (let b = 65; b <= 90; b += 1) { const code = String.fromCharCode(a, b); if (fold(regionName(code)) === fold(said)) return code; }
    return refuse(`I don't know the country ${said}.`);
  }))];
  const boardOf = async (ctx, r) => pick(await KEPT.overview_boards(ctx), r.name, (b) => b.name || "", "board on the Overview");
  const SHOP_STEPS = {
    copy_book: async (ctx, r) => { const b = await bookOf(ctx, r.bookId); return { act: "copyBook", button: `Copy ${text(b.title, 120)}`, summary: `Make a copy of ${text(b.title, 120)}`, says: [row("The copy", "Hidden, with no stock, ISBN or web address of its own")], args: { bookId: b.id }, state: b.title }; },
    add_book_field: async (ctx, r) => {
      const label = need(r.name, 80, "Say what the detail is called."), kind = r.kind === undefined ? "text" : FIELD_KINDS.includes(r.kind) ? r.kind : refuse(`The kind is one of: ${FIELD_KINDS.join(", ")}.`), all = await KEPT.book_fields(ctx);
      if (all.some((f) => fold(f.label) === fold(label))) refuse("Every book already has a detail with that name.");
      if (all.length >= 30) refuse("There are 30 extra details, which is the most.");
      return { act: "bookField", button: `Add ${label} to every book`, summary: `Add the extra detail ${label} to every book`, says: [row("Kind", { text: "Short text", multiline: "Long text", number: "Number", date: "Date", url: "Web address", image: "Picture" }[kind])], args: { do: "add", label, kind }, state: all.length };
    },
    rename_book_field: async (ctx, r) => { const f = pick(await KEPT.book_fields(ctx), r.name, (x) => x.label, "extra book detail"), label = need(r.newName, 80, "Give its new name."); return { act: "bookField", button: "Rename it", summary: `Rename the extra book detail ${f.label} to ${label}`, says: [row("New name", label)], args: { do: "rename", key: f.key, label }, state: f.label }; },
    remove_book_field: async (ctx, r) => { const f = pick(await KEPT.book_fields(ctx), r.name, (x) => x.label, "extra book detail"); return { act: "bookField", button: `Remove ${f.label}`, summary: `Remove the extra book detail ${f.label}`, says: [], warn: "Shoppers no longer see it on any book.", args: { do: "remove", key: f.key }, state: f.label }; },
    delete_review: async (ctx, r) => {
      const { db, get } = ctx, by = fold(r.name), all = (await get(db.collection("reviews").limit(1000))).docs.map((d) => ({ ...d.data(), id: d.id }));
      if (!by && !r.reviewId) refuse("Say who wrote the review.");
      const found = r.reviewId ? all.filter((x) => x.id === r.reviewId) : all.filter((x) => { const name = fold(x.authorName); return (name === by || name.split(" ").includes(by)) && (!r.bookId || x.bookId === r.bookId); });
      if (found.length !== 1) refuse(found.length ? "They wrote more than one review. Say for which book." : "I can't find a review by them.");
      const x = found[0], b = (await get(db.collection("books").doc(isId(x.bookId || "") ? x.bookId : "none"))).data();
      return { act: "deleteReview", button: "Delete this review", summary: `Delete a review of ${text(b?.title, 120) || "a book"}`, says: [row("By", text(x.authorName, 100)), row("Stars", x.rating), row("They wrote", text([x.title, x.body].filter(Boolean).join("\n\n"), 2000) || "Nothing"), row("On the website", x.status === "approved" ? "Yes" : "No")], warn: "It is gone for good. Keeping it off the website instead can be put back.", args: { reviewId: x.id }, state: x.status || "", again: { do: r.do, reviewId: x.id } };
    },
    delete_test_orders: async ({ db, get }) => { const ids = (await get(db.collection("orders").where("isTest", "==", true).limit(100))).docs.map((d) => d.id); if (!ids.length) refuse("There are no test orders."); return { act: "deleteTestOrders", button: `Delete ${plural(ids.length, "test order")}`, summary: `Delete ${plural(ids.length, "test order")}`, says: [], warn: "They are gone for good. Real orders are never touched.", args: { orderIds: ids }, state: null }; },
    close_privacy_request: async ({ db, get }, r) => {
      const email = text(r.email, 320).toLowerCase(), open = (await get(db.collection("privacyRequests").where("email", "==", email).limit(20))).docs.filter((d) => d.data().status !== "closed" && d.data().status !== "erased");
      if (!open.length) refuse("No request from them is open.");
      return { act: "closePrivacy", button: "It is dealt with", summary: "Close a person's request about their own data", says: [row("From", email), row("Asked", dayIn(open[0].data().createdAt))], warn: "Closing it doesn't send or erase anything.", args: { ids: open.map((d) => d.id) }, state: null };
    },
    copy_shipping_rates: async ({ db, get }, r) => {
      const all = (await get(db.collection("shipping-profiles").limit(100))).docs.map((d) => ({ ...d.data(), id: d.id })), from = pick(all, r.name || "general", (p) => p.name || "", "set of shipping rates"), name = need(r.newName, 100, "Give the new set of rates a name.");
      if (all.some((p) => fold(p.name) === fold(name))) refuse("There is already a set of rates with that name.");
      return { act: "copyRates", button: `Make ${name}`, summary: `Make the shipping rates ${name}`, says: [row("Starts as a copy of", from.name), row("Books that use it", "None yet")], args: { id: from.id, name }, state: from.updatedAt || "" };
    },
    save_parcel: async (ctx, r) => {
      const name = need(r.name, 60, "Give the parcel a name."), all = await KEPT.parcels(ctx), same = all.find((p) => fold(p.name) === fold(name)), size = { length: parcelNumber(r.length, "length"), width: parcelNumber(r.width, "width"), height: parcelNumber(r.height, "height") };
      if (!same && all.length >= 30) refuse("There are 30 saved parcels, which is the most. Delete one first.");
      return { act: "saveParcel", button: same ? `Replace ${same.name}` : `Save ${name}`, summary: `Save the parcel size ${name}`, says: [row("Size", `${size.length} x ${size.width} x ${size.height} cm`), ...(same ? [row("Was", `${same.parcel?.length} x ${same.parcel?.width} x ${same.parcel?.height} ${same.parcel?.distance_unit || "cm"}`)] : [])], args: { name: same?.name || name, parcel: { ...size, distance_unit: "cm", mass_unit: "g" } }, state: same ? JSON.stringify(same.parcel) : "" };
    },
    delete_parcel: async (ctx, r) => { const p = pick(await KEPT.parcels(ctx), r.name, (x) => x.name || "", "saved parcel"); return { act: "saveParcel", button: `Delete ${p.name}`, summary: `Delete the parcel size ${p.name}`, says: [], args: { name: p.name, parcel: null }, state: JSON.stringify(p.parcel || null) }; },
    live_rates_on: (ctx, r) => liveRates(ctx, r, true), live_rates_off: (ctx, r) => liveRates(ctx, r, false), live_rates_countries: (ctx, r) => liveRates(ctx, r, null), live_rates_extra: (ctx, r) => liveRates(ctx, r, null),
    check_everything: async () => ({ act: "checkHealth", button: "Check everything now", summary: "Check that everything the shop is connected to works", says: [row("Looks at", "Payments, emails, postage, backups and the link with the inventory app")], args: {}, state: null }),
    clear_errors: async (ctx) => { const all = await KEPT.shop_errors(ctx); if (!all.length) refuse("There are no shop errors."); return { act: "clearErrors", button: `Clear ${plural(all.length, "error")}`, summary: `Clear ${plural(all.length, "shop error")}`, says: [], warn: "The list is emptied. An error that is still there comes back by itself.", args: { ids: all.map((e) => e.id) }, state: null }; },
    back_up: async () => ({ act: "backUp", button: "Back up now", summary: "Make a backup of the shop now", says: [], args: {}, state: null }),
    restore_backup: async (ctx, r) => { const at = day(r.day); if (!at) refuse("Say which day's backup."); if (at > shopDate(ctx.now)) refuse("There is no backup from the future."); return { act: "restoreBackup", button: `Put the shop back to ${dateWords(at)}`, summary: `Put the shop back to its backup of ${dateWords(at)}`, says: [row("First", "Today's shop is backed up, so this can be taken back"), row("Then", "Every book, order, page and setting in that backup is written over what is there now"), row("Made since then", "Stays, unless the backup has an older copy of it")], warn: "This changes the whole shop. Keep this page open until it says it is done.", edit: { label: "Type RESTORE to go ahead", value: "", max: 7, must: "RESTORE" }, args: { day: at }, state: null }; },
    reset_visit_counts: async () => ({ act: "resetVisits", button: "Start the visit counts again", summary: "Set the shop's own visit counts back to nothing", says: [row("Orders and sales", "Stay as they are")], warn: "The visits counted until now are gone for good.", args: {}, state: null }),
    tell_google: async (ctx, r) => { const b = r.bookId ? await bookOf(ctx, r.bookId) : null; if (b && b.status !== "published") refuse("That book isn't on the website, so Google can't see it."); return { act: "tellGoogle", button: b ? "Ask Google to look at it" : "Send Google the list of pages", summary: b ? `Ask Google to look at ${text(b.title, 120)} again` : "Send Google the list of the shop's pages again", says: [], args: { bookId: b?.id || "" }, state: null }; },
    send_week_summary: async () => ({ act: "sendWeek", button: "Email me last week's summary", summary: "Email the owner the week's summary now", says: [row("Goes to", "Your own shop address")], args: {}, state: null }),
    add_sales_note: async (ctx, r) => { const words = need(r.note, 80, "Say what the note is."), at = r.day ? day(r.day) : shopDate(ctx.now); return { act: "salesNote", button: "Add this note", summary: `Add the note ${words} to the sales chart`, says: [row("Day", dateWords(at))], args: { do: "add", day: at, text: words }, state: (await KEPT.sales_notes(ctx)).length }; },
    delete_sales_note: async (ctx, r) => { const n = pick(await KEPT.sales_notes(ctx), r.note || r.name, (x) => x.text || "", "note on the sales chart"); return { act: "salesNote", button: "Delete this note", summary: `Delete the note ${n.text} from the sales chart`, says: [row("Day", n.day)], args: { do: "delete", id: n.id }, state: n.text }; },
    add_board: async (ctx, r) => { const said = fold(r.name), kind = Object.keys(BOARDS).find((k) => k === said || fold(BOARDS[k]) === said) || refuse(`A new board starts as one of: ${Object.keys(BOARDS).join(", ")}.`); if ((await KEPT.overview_boards(ctx)).length >= 12) refuse("There are 12 boards, which is the most. Delete one first."); const name = text(r.newName, 40); return { act: "board", button: "Add this board", summary: `Add a board for ${kind} to the Overview`, says: [...(name ? [row("Name", name)] : [])], args: { do: "add", kind, name }, state: null }; },
    show_board: async (ctx, r) => { const b = await boardOf(ctx, r); if (b.open) refuse("That board is already open."); return { act: "board", button: `Show ${b.name}`, summary: `Show the board ${b.name} on the Overview`, says: [], args: { do: "show", id: b.id }, state: b.name }; },
    rename_board: async (ctx, r) => { const b = await boardOf(ctx, r), name = need(r.newName, 40, "Give its new name."); return { act: "board", button: "Rename it", summary: `Rename the board ${b.name} to ${name}`, says: [], args: { do: "rename", id: b.id, name }, state: b.name }; },
    delete_board: async (ctx, r) => { const b = await boardOf(ctx, r); if ((await KEPT.overview_boards(ctx)).length < 2) refuse("It is the only board."); return { act: "board", button: `Delete ${b.name}`, summary: `Delete the board ${b.name} from the Overview`, says: [], warn: "Only the board goes. No sales or numbers are lost.", args: { do: "delete", id: b.id }, state: b.name }; },
  };
  async function liveRates(ctx, r, on) {
    const own = await shippo(ctx), now = own.dynamicRatesEnabled === true, had = Array.isArray(own.dynamicRateCountries) ? own.dynamicRateCountries : [];
    if (on !== null && on === now) refuse(`Live postage prices are already ${on ? "on" : "off"}.`);
    if (on === null && !now) refuse("Live postage prices are off. Switch them on first.");
    const countries = r.countries === undefined ? had : codesOf(r.countries), amount = r.extra === undefined ? null : Number(r.extra);
    if (r.do === "live_rates_countries" && r.countries === undefined) refuse("Say which countries.");
    if (r.do === "live_rates_extra" && !(amount >= 0 && amount <= 100)) refuse("Give an amount from $0 to $100.");
    if (on && !countries.length) refuse("Say for which countries.");
    const enabled = on ?? true, extra = amount === null ? null : { enabled: amount > 0, amount };
    return { act: "liveRates", button: on === false ? "Switch live prices off" : on ? "Switch live prices on" : "Save", summary: on === false ? "Switch off live postage prices" : `${on ? "Switch on" : "Change"} live postage prices`, says: [row("For buyers in", countries.length ? countries.map(regionName).join(", ") : "No country"), ...(extra ? [row("Added to each price", extra.enabled ? `CA$${amount.toFixed(2)}` : "Nothing")] : [])], warn: "What buyers pay for postage changes right away.", args: { enabled, countries, extra }, state: [now, had, own.liveRateExtra || null] };
  }

  /* ── Files, picked by the owner on the card ── */
  const FILE_STEPS = {
    library: async (_, r) => ({ act: "addPhoto", button: "Add it to the library", summary: "Add a photo to the shop's photo library", says: [], takes: "image", args: { alt: text(r.alt, 200) }, state: null }),
    book_photo: async (ctx, r) => { const b = await bookOf(ctx, r.bookId), n = (b.photos || []).length; if (n >= 50) refuse("That book has as many photos as it can hold."); return { act: "addBookPhoto", button: `Add it to ${text(b.title, 100)}`, summary: `Add a photo to ${text(b.title, 120)}`, says: [row("Photos now", n), row("Goes", "After the ones that are there")], warn: b.status === "published" ? "Shoppers see it right away." : "", takes: "image", args: { bookId: b.id, alt: text(r.alt, 200) }, state: n }; },
    book_video: async (ctx, r) => { const b = await bookOf(ctx, r.bookId), n = (b.photos || []).filter((p) => p?.videoUrl).length; if (n >= 5 || (b.photos || []).length >= 50) refuse("That book has as many videos as it can hold."); return { act: "addBookVideo", button: `Add it to ${text(b.title, 100)}`, summary: `Add a video to ${text(b.title, 120)}`, says: [row("Videos now", n)], warn: b.status === "published" ? "Shoppers see it right away." : "", takes: "video", args: { bookId: b.id, alt: text(r.alt, 200) }, state: (b.photos || []).length }; },
    book_file: async (ctx, r) => {
      const b = await bookOf(ctx, r.bookId), editions = (b.variants || []).filter(Boolean), v = editions.length ? editions.find((x) => x.id === r.editionId) || refuse(`Say which edition: ${editions.map((x) => x.name).join(", ")}.`) : null;
      if (v ? !v.digital : !["E-book (PDF)", "E-book (EPUB)", "Audiobook"].includes(b.format) && !b.digitalFileName) refuse("That isn't a book people download. Make it an e-book first.");
      const has = (v || b).digitalFileName;
      return { act: "addBookFile", button: has ? "Replace the file buyers get" : "Give buyers this file", summary: `${has ? "Replace" : "Add"} the file buyers of ${text(b.title, 120)} download`, says: [...(v ? [row("Edition", v.name)] : []), row("File now", has ? text(String(has).replace(/^\d+-/, ""), 120) : "None")], warn: "Everyone who bought it downloads this file from now on.", takes: "ebook", args: { bookId: b.id, editionId: v?.id || "" }, state: has || "" };
    },
  };

  const run = (steps, names, ask) => async (ctx, request) => {
    const step = names.includes(request.do) ? steps[request.do] : refuse(ask);
    const { says, state = null, ...rest } = await step(ctx, request, steps === LINK_STEPS ? await linkState(ctx) : undefined);
    return { ...rest, ...(rest.takes ? { choose: "file" } : {}), says: says.filter((s) => s.text.trim()), state };
  };
  return {
    "design.step": [run(DESIGN_STEPS, DESIGN, "Say what to do with the design."), "settings"],
    "link.step": [run(LINK_STEPS, LINK, "Say what to do with the link."), "settings"],
    "shop.step": [run(SHOP_STEPS, SHOP, "Say what to do."), "settings"],
    "shop.file": [run(FILE_STEPS, FILES, "Say where the file goes."), "catalog"],
  };
}

module.exports = { upkeepActions, keptList, DESIGN, LINK, SHOP, FILES, FIELD_KINDS, LISTS };
