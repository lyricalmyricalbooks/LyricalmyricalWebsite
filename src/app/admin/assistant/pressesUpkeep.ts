// The browser's half of functions/assistantUpkeep.js: Studio's versions, themes, plans and preview links, the link with the
// inventory app, files, and looking after the shop. As in presses.ts, each line is that screen's own call and decides
// nothing. What a line changes it reads afresh first, so a change made meanwhile on the screen is never written over.
import type { PressLine } from "./presses";
import type { TemplateId } from "../overview/overviewBoard";

type Args = Record<string, any>;
const api = async () => (await import("../api")).adminApi;
const link = async () => (await import("../inventoryLinkApi")).inventoryLinkApi;
const newId = () => crypto.randomUUID();
const books = (n: number) => `${n} ${n === 1 ? "book" : "books"}`;
const MOVED = "The design changed in Studio since this was prepared, so nothing was done. Ask again.";

async function workspace() {
  const [admin, store] = [await api(), await import("../themeStore")];
  return { admin, store, own: await store.openWorkspace(await admin.getSettings()) };
}
/** The design a plan, a version or a preview link holds: a saved theme, or Studio's draft exactly as it was when asked. */
async function designOf({ themeId, rev }: Args) {
  const { admin, own } = await workspace();
  if (themeId) {
    const theme = own.savedThemes.find((t) => t.id === themeId);
    if (!theme) throw new Error("That saved theme isn't there any more.");
    return { admin, design: theme.design, name: String(theme.name) };
  }
  if (own.rev !== rev) throw new Error(MOVED);
  return { admin, design: own.draft, name: "Unpublished design" };
}
/** Only so many versions can be kept for good; the store says so with a code of its own. */
const kept = async <T>(work: Promise<T>) => {
  try { return await work; }
  catch (err: any) { throw String(err?.message).includes("THEME_PINNED_LIMIT") ? new Error("No more versions can be kept for good. Let one go first.") : err; }
};
/** A bring-up-to-date of the two apps ends well, or says what is in the way. */
const runEnd = (run: any) => {
  if (run?.busy) throw new Error("The two apps are being brought up to date right now. Try again in a minute.");
  if (run?.connection?.ok === false) throw new Error("The inventory app couldn't be reached. Look at Settings, Inventory app.");
};

async function boards(change: (kit: typeof import("../overview/overviewBoard"), store: import("../overview/overviewBoard").BoardStore) => import("../overview/overviewBoard").BoardStore) {
  const [kit, kept] = await Promise.all([import("../overview/overviewBoard"), import("../overview/overviewBoardStore")]);
  const now = (await kept.readRemoteBoards()) || kept.readLocalBoards() || kit.normalizeStore(null);
  const next = change(kit, now);
  if (next === now) throw new Error("That board isn't there any more.");
  await kept.writeRemoteBoards(next);
  kept.writeLocalBoards(next);
}
/** One more picture or video at the end of a book's own. */
async function addToBook(bookId: string, alt: string, upload: () => Promise<Args>) {
  const admin = await api(), entry = { ...(await upload()), id: newId(), altText: alt }, loaded = await admin.getBook(bookId);
  if (!loaded) throw new Error("The book isn't there any more.");
  await admin.updateBook(bookId, { title: loaded.title, photos: [...(loaded.photos || []), entry] }, loaded);
}
const needed = (file?: File) => { if (!file) throw new Error("Choose the file first."); return file; };

export const UPKEEP: Record<string, PressLine> = {
  /* ── The website's design ── */
  saveVersion: async ({ name, rev }) => { const { admin, design } = await designOf({ rev }); await kept(admin.saveThemeCheckpoint(name, design)); },
  changeVersion: async ({ id, patch }) => { await kept((await api()).updateThemeVersion(id, patch)); },
  deleteVersion: async ({ id }) => { await (await api()).deleteThemeVersion(id); },
  saveTheme: async ({ name, rev }) => {
    const { store, own } = await workspace(), kit = await import("../studio/savedThemes");
    if (own.rev !== rev) throw new Error(MOVED);
    const problem = kit.savedThemeLimitProblem(own.savedThemes, name);
    if (problem) throw new Error(problem);
    await store.saveSavedThemes(own, own.savedThemes, kit.addSavedTheme(own.savedThemes, name, own.draft));
  },
  changeTheme: async ({ id, do: what, name }) => {
    const { store, own } = await workspace(), kit = await import("../studio/savedThemes"), list = own.savedThemes;
    if (!list.some((t) => t.id === id)) throw new Error("That saved theme isn't there any more.");
    await store.saveSavedThemes(own, list, what === "rename" ? kit.renameSavedTheme(list, id, name) : what === "copy" ? kit.duplicateSavedTheme(list, id) : kit.removeSavedTheme(list, id));
  },
  planDesign: async ({ kind, name, startLocal, endLocal, ...which }) => {
    const { torontoLocalToIso, scheduleProblems } = await import("../studio/themeSchedule");
    const { admin, design } = await designOf(which), startAt = torontoLocalToIso(startLocal), endAt = kind === "campaign" ? torontoLocalToIso(endLocal) : null;
    const [problem] = scheduleProblems({ kind, startAt, endAt, startLocal, endLocal }, (await admin.listThemeSchedule()) as any);
    if (problem || !startAt) throw new Error(problem || "Choose when it should start.");
    // What is live now outside Studio's Publish, so later changes to it are kept, as in Studio's own plan.
    const live = await admin.getLiveDesign();
    await admin.addThemeSchedule({ kind, name, startAt, endAt, design, liveBase: { ...(live.categories !== undefined ? { categories: live.categories } : {}), ...(live.showUnderConstruction !== undefined ? { showUnderConstruction: live.showUnderConstruction } : {}) } });
  },
  cancelPlan: async ({ id }) => { await (await api()).cancelThemeSchedule(id); },
  endCampaign: async ({ id }) => { await (await api()).endCampaignNow(id); },
  makePreview: async ({ days, ...which }) => {
    const { admin, design, name } = await designOf(which), { previewLinkUrl } = await import("../../features/site/themePreview");
    const href = previewLinkUrl((await admin.createPreviewLink(design, name, days)).token);
    return { text: `The link is ready. Copy it to send it: ${href}`, link: { label: "Open it", href } };
  },
  stopPreview: async ({ token }) => { await (await api()).revokePreviewLink(token); },

  /* ── The link with the inventory app ── */
  acceptMatches: async ({ keys }) => {
    const { added, errors } = await (await link()).acceptMatches(keys);
    if (!added) throw new Error("None could be matched. Look at Settings, Inventory app.");
    return errors.length ? { text: `${books(added)} matched. ${errors.length} couldn't be.` } : undefined;
  },
  ignoreMatches: async ({ matches }) => { await (await link()).ignoreMatches(matches); },
  matchBook: async ({ bookId, inventoryBookId, variantId }) => { await (await link()).linkNewBook(bookId, inventoryBookId, variantId); },
  unmatchBook: async ({ bookId, key, inventoryBookId }) => {
    const app = await link(), all = await app.links(), { [key]: was, ...rest } = (all[bookId] || {}) as Record<string, string>;
    if (was !== inventoryBookId) throw new Error("Its match changed meanwhile, so nothing was done. Ask again.");
    const { [bookId]: _old, ...others } = all;
    await app.saveLinks((Object.keys(rest).length ? { ...others, [bookId]: rest } : others) as typeof all);
  },
  leaveAppBooks: async ({ ids, on }) => { const app = await link(); await (on ? app.ignoreAppBooks(ids) : app.unignoreAppBooks(ids)); },
  copyDetail: async ({ id, signature }) => { await (await link()).applyDetail(id, signature); },
  keepDetail: async ({ id, signature }) => { await (await link()).keepDetail(id, signature); },
  checkDetails: async () => {
    const n = (await (await link()).checkDetails()).detailDiffs?.items?.length || 0;
    return { text: n ? `${n} ${n === 1 ? "detail differs" : "details differ"}. Ask what differs, and I'll put up a button for each.` : "Every book reads the same in both apps." };
  },
  linkOption: async (options) => { await (await link()).setOptions(options); },
  sendSalesFrom: async ({ day }) => { runEnd((await (await link()).startSales(day)).run); },
  syncNow: async () => { runEnd((await (await link()).syncNow()).run); },
  copyStock: async () => {
    const app = await link(), { stock } = await app.preview();
    if (stock?.notReady) throw new Error("Send the website's sales to the inventory app first, so its numbers include them.");
    if (stock?.catchingUp) throw new Error("Some website sales are still being recorded, so nothing was changed. Try again in a few minutes.");
    if (!stock?.hash) throw new Error("The inventory app's numbers couldn't be read.");
    const done = (await app.apply(stock.hash)).stock;
    if (!done?.applied || done.changed || done.catchingUp) throw new Error("The numbers moved at that moment, so nothing was changed. Press again.");
    return { text: "The website now has the inventory app's numbers." };
  },

  /* ── Looking after the shop ── */
  copyBook: async ({ bookId }) => { const copy = await (await api()).duplicateBook(bookId); return { text: `${copy.title} is in Books, hidden.`, link: { label: "Open Books", href: "#catalog" } }; },
  bookField: async ({ do: what, label, kind, key }) => {
    const admin = await api(), all = await admin.getBookFields(), { fieldKeyFor } = await import("../../features/site/bookFields");
    if (what !== "add" && !all.some((f) => f.key === key)) throw new Error("That detail isn't there any more.");
    await admin.saveBookFields(what === "add" ? [...all, { key: fieldKeyFor(label, all.map((f) => f.key)), label, kind }] : what === "rename" ? all.map((f) => (f.key === key ? { ...f, label } : f)) : all.filter((f) => f.key !== key));
  },
  deleteReview: async ({ reviewId }) => { await (await import("../../lib/reviews")).reviewsApi.remove(reviewId); },
  deleteTestOrders: async ({ orderIds }) => { await (await api()).deleteTestOrders(orderIds); },
  closePrivacy: async ({ ids }) => { const admin = await api(); for (const id of ids) await admin.closePrivacyRequest(id); },
  copyRates: async ({ id, name }) => {
    const admin = await api(), all = (await admin.getShippingProfiles()) as any[], from = all.find((p) => p.id === id), { duplicateProfile } = await import("../shippingProfileStarters");
    if (!from) throw new Error("Those shipping rates aren't there any more.");
    await admin.createShippingProfile({ ...duplicateProfile(from, newId, all.map((p) => p.name)), name });
  },
  saveParcel: async ({ name, parcel }) => {
    const admin = await api(), all = (await admin.getParcelPresets()) || [], at = all.findIndex((p) => p.name === name);
    if (!parcel && at < 0) throw new Error("That parcel isn't there any more.");
    await admin.saveParcelPresets(!parcel ? all.filter((_, i) => i !== at) : at < 0 ? [...all, { name, parcel }] : all.map((p, i) => (i === at ? { ...p, parcel } : p)));
  },
  liveRates: async ({ enabled, countries, extra }) => { await (await api()).setShippoDynamicRates(enabled, countries, extra || undefined); },
  checkHealth: async () => {
    const wrong = ((await (await import("../ConnectionsCard")).checkNow())?.checks || []).filter((c) => c.state === "problem");
    return wrong.length ? { text: `${wrong.length} ${wrong.length === 1 ? "thing needs" : "things need"} you: ${wrong.map((c) => c.label).join(", ")}.`, link: { label: "Open Settings", href: "#settings" } } : { text: "Everything works." };
  },
  clearErrors: async ({ ids }) => { await (await api()).clearClientErrors(ids); },
  backUp: async () => { const end = await (await import("../backupCalls")).backupNow(); if (!end.ok) throw new Error(end.error || "The backup didn't finish."); },
  restoreBackup: async ({ day, words }) => {
    if (words !== "RESTORE") throw new Error("Type RESTORE first.");
    const [calls, kit] = await Promise.all([import("../backupCalls"), import("../backupRestore")]);
    const read = kit.parseBackupFile(await calls.fetchBackupText(day));
    if (!read.ok) throw new Error(read.error);
    const { safetyBackupDay } = await calls.restoreStart();
    let written = 0;
    try {
      for (const rows of kit.chunkRestoreRows(read.backup.documents)) { await calls.restoreBatch(rows); written += rows.length; }
      await calls.restoreFinish(read.backup.hasOrders);
    } catch (err) {
      console.warn("[assistant] restore stopped", err);
      throw new Error(`It stopped after ${written} of ${read.backup.documents.length} parts. Press again to finish it, or go back to today's backup (${safetyBackupDay}).`);
    }
    return { text: `The shop is back to ${day}. To take that back, use the backup of ${safetyBackupDay}.` };
  },
  resetVisits: async () => { await (await import("../googleAnalytics")).googleAnalyticsApi.resetTraffic(); },
  tellGoogle: async ({ bookId }) => {
    const [{ googleAnalyticsApi }, { summarizeSubmitAnswer }, { resolveProductRoutes }] = await Promise.all([import("../googleAnalytics"), import("../googleIndex"), import("../../features/site/productRoutes")]);
    const book = bookId ? resolveProductRoutes((await (await api()).getAllBooks()) as Array<{ id: string; slug?: string; title?: string }>).find((b) => b.id === bookId) : null;
    if (bookId && !book) throw new Error("The book isn't there any more.");
    const end = summarizeSubmitAnswer(await googleAnalyticsApi.searchConsoleSubmit(book ? [new URL(`${import.meta.env.BASE_URL}books/${encodeURIComponent(book.slug)}`, window.location.origin).href] : undefined));
    if (!end.ok) throw new Error(end.message);
    return { text: end.message };
  },
  sendWeek: async () => { await (await import("../notificationApi")).emailFunction({ action: "weeklySummaryNow" }); },
  salesNote: async ({ do: what, day, text, id }) => {
    const { readNotes, writeNotes } = await import("../overview/overviewNotesStore"), all = await readNotes();
    await writeNotes(what === "add" ? [...all, { id: newId(), day, text }] : all.filter((n) => n.id !== id));
  },
  board: async ({ do: what, kind, name, id }) => {
    await boards((kit, now) => (what === "add" ? kit.addBoard(now, kind as TemplateId, name || undefined) : what === "show" ? kit.selectBoard(now, id) : what === "rename" ? kit.renameBoard(now, id, name) : kit.deleteBoard(now, id)));
  },

  /* ── Files, picked by the owner on the card ── */
  addPhoto: async ({ alt }, file) => {
    const [{ uploadMediaImage }, { mediaApi }] = await Promise.all([import("../studio/mediaUpload"), import("../mediaApi")]);
    const item = await uploadMediaImage(needed(file));
    if (alt) await mediaApi.save({ ...item, alt });
  },
  addBookPhoto: async ({ bookId, alt }, file) => { const { uploadBookPhoto } = await import("../bookPhotoUpload"); await addToBook(bookId, alt, () => uploadBookPhoto(needed(file))); },
  addBookVideo: async ({ bookId, alt }, file) => {
    const { uploadBookVideo, videoProblem } = await import("../bookVideoUpload"), problem = videoProblem(needed(file));
    if (problem) throw new Error(problem);
    await addToBook(bookId, alt || file!.name.replace(/\.[^.]+$/, ""), () => uploadBookVideo(file!));
  },
  addBookFile: async ({ bookId, editionId }, file) => {
    const admin = await api(), digitalFileName = `${Date.now()}-${needed(file).name}`;
    const digitalFilePath = await admin.uploadStoragePath(file!, `digital-assets/${digitalFileName}`), loaded = await admin.getBook(bookId);
    if (!loaded || (editionId && !loaded.variants?.some((v: any) => v.id === editionId))) throw new Error("The book isn't there any more.");
    await admin.updateBook(bookId, { title: loaded.title, ...(editionId ? { variants: loaded.variants.map((v: any) => (v.id === editionId ? { ...v, digital: true, digitalFileName, digitalFilePath } : v)) } : { digitalFileName, digitalFilePath, digitalFileUrl: "" }) }, loaded);
  },
};
