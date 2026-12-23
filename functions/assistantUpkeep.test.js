import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions } from "./assistantActions.js";
import { DESIGN, LINK, SHOP as SHOP_STEPS, FILES, LISTS, keptList } from "./assistantUpkeep.js";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW } from "./assistantTasks.js";

let db, actions;
const LINKED = SHOP["systemStatus/inventoryLink"];
const link = (over) => ({ "systemStatus/inventoryLink": { ...LINKED, ...over } });
const MATCH = { key: "fog|_", bookId: "fog", variantId: null, title: "Fog Zine", edition: "", inventoryBookId: "inv-fog", inventoryTitle: "Fog Zine (staples)" };
const setUp = (seed = {}) => { db = fakeDb(structuredClone({ ...SHOP, ...seed })); actions = createAssistantActions({ db, deleted: () => null, now: () => NOW }); };
const edit = (path, patch) => { const [col, id] = path.split("/"); return db.collection(col).doc(id).update(patch); };
const shop = () => JSON.stringify(Object.fromEntries(Object.entries(db.docs).filter(([p]) => !/^(assistantChanges|audit-log)\//.test(p))));
const design = (what, over) => actions.propose({ action: "design.step", do: what, ...over });
const linked = (what, over) => actions.propose({ action: "link.step", do: what, ...over });
const step = (what, over) => actions.propose({ action: "shop.step", do: what, ...over });
const file = (what, over) => actions.propose({ action: "shop.file", do: what, ...over });
const press = async (card, how) => { const { act, args, stopped } = await actions.press((await card).id, how); return stopped ? { stopped } : { act, args }; };
const told = (card) => Object.fromEntries(card.says.map((s) => [s.label, s.text]));
beforeEach(() => setUp());

it("nothing in the shop changes by putting a button up or by pressing it: the admin's own call does it", async () => {
  const before = shop();
  for (const card of [await design("save_version", { name: "A" }), await linked("copy_stock"), await step("back_up"), await file("library")]) await actions.press(card.id, { choice: { file: true } });
  expect(shop()).toBe(before);
});

it("refuses a step it doesn't know", async () => {
  for (const action of ["design.step", "link.step", "shop.step", "shop.file"]) await expect(actions.propose({ action, do: "constructor" })).rejects.toThrow("Say");
});

describe("the website's design", () => {
  it("keeps the draft as it was when asked, and stops when it changed since", async () => {
    const card = await design("save_version", { name: "Before the holidays" });
    expect(await press(card)).toEqual({ act: "saveVersion", args: { name: "Before the holidays", rev: 3 } });
    const plan = await design("plan_publish", { day: "2027-01-05" });
    await edit("themes/workspace", { rev: 4 });
    expect((await press(plan)).stopped).toBeTruthy();
  });
  it("finds a version by its name, says what there is, and keeps, renames and deletes it", async () => {
    setUp({ "theme-versions/v1": { name: "Autumn", createdAt: "2026-10-01T10:00:00.000Z" }, "theme-versions/v2": { name: "Autumn sale", pinned: true, createdAt: "2026-10-09T10:00:00.000Z" }, "theme-versions/draft-latest": { name: "Autumn draft", createdAt: "2026-10-10T10:00:00.000Z" } });
    expect((await press(design("keep_version", { name: "autumn" }))).args).toEqual({ id: "v1", patch: { pinned: true } });
    expect((await design("delete_version", { name: "Autumn sale" })).press.button).toBe("Delete Autumn sale");
    expect((await press(design("rename_version", { name: "Autumn", newName: "Fall" }))).args).toEqual({ id: "v1", patch: { name: "Fall" } });
    await expect(design("delete_version", { name: "Summer" })).rejects.toThrow("There is: Autumn");
    await expect(design("let_go_version", { name: "Autumn" })).rejects.toThrow("isn't kept");
  });
  it("saves, copies, renames and deletes a theme, saying when one is replaced", async () => {
    expect((await design("save_theme", { name: "winter look" })).warn).toContain("replaced for good");
    expect((await press(design("copy_theme", { name: "Winter" }))).args).toEqual({ id: "t1", do: "copy" });
    await expect(design("rename_theme", { name: "Winter look" })).rejects.toThrow("new name");
    expect((await design("delete_theme", {})).press.button).toBe("Delete Winter look");
  });
  it("plans a design for a day and a campaign for some days, in Toronto time, never in the past", async () => {
    const card = await design("plan_publish", { name: "Winter look", day: "2027-01-05", time: "09:00" });
    expect(card.press.button).toBe("Publish it on Tuesday, January 5, 2027");
    expect((await press(card)).args).toEqual({ kind: "publish", name: "Winter look", startLocal: "2027-01-05T09:00", endLocal: "", themeId: "t1", rev: null });
    expect((await press(design("plan_campaign", { day: "2027-01-05", endDay: "2027-01-08" }))).args).toMatchObject({ kind: "campaign", endLocal: "2027-01-08T23:45", rev: 3 });
    await expect(design("plan_publish", { day: "2026-12-01" })).rejects.toThrow("gone by");
    await expect(design("plan_campaign", { day: "2027-01-05" })).rejects.toThrow("which day it should end");
    await expect(design("plan_campaign", { day: "2027-01-05", endDay: "2027-01-04" })).rejects.toThrow("after it starts");
    await expect(design("plan_publish", { day: "2027-01-05", time: "9am" })).rejects.toThrow("09:00");
  });
  it("cancels a plan that waits and ends only a campaign that runs", async () => {
    setUp({ "themeSchedule/a": { name: "Sale look", kind: "campaign", status: "live", startAt: "2026-12-20T14:00:00.000Z", endAt: "2026-12-26T14:00:00.000Z" }, "themeSchedule/b": { name: "Spring", kind: "publish", status: "scheduled", startAt: "2027-03-01T14:00:00.000Z" } });
    expect(await press(design("cancel_plan"))).toEqual({ act: "cancelPlan", args: { id: "b" } });
    expect(await press(design("end_campaign"))).toEqual({ act: "endCampaign", args: { id: "a" } });
  });
  it("makes a preview link for up to 30 days and stops one, never telling its address", async () => {
    expect((await press(design("make_preview_link", { days: 14 }))).args).toEqual({ days: 14, themeId: "", rev: 3 });
    await expect(design("make_preview_link", { days: 31 })).rejects.toThrow("1 to 30 days");
    setUp({ "previewTokens/secret-token": { name: "Printer", expiresAt: "2027-01-01T00:00:00.000Z" }, "previewTokens/old": { name: "Old", expiresAt: "2026-01-01T00:00:00.000Z" } });
    const card = await design("stop_preview_link");
    expect(card.summary).toBe("Stop the preview link of Printer");
    expect(JSON.stringify([card.summary, card.says, await keptList({ db, get: (r) => r.get(), now: NOW }, { what: "preview_links" })])).not.toContain("secret-token");
  });
});

describe("the link with the inventory app", () => {
  it("accepts or leaves out exactly the matches on the card, and stops when they changed", async () => {
    setUp(link({ newMatches: { items: [MATCH] } }));
    const card = await linked("accept_matches");
    expect([card.press.button, told(card)["Fog Zine"]]).toEqual(["Match this book", "Fog Zine (staples)"]);
    expect((await press(linked("leave_matches"))).args).toEqual({ matches: [{ key: "fog|_", inventoryBookId: "inv-fog" }] });
    await edit("systemStatus/inventoryLink", { newMatches: { items: [{ ...MATCH, inventoryTitle: "Another fog" }] } });
    expect((await press(card)).stopped).toBeTruthy();
    await expect(linked("accept_matches", { bookId: "night" })).rejects.toThrow("No match is suggested");
  });
  it("matches two books by hand once each, and unmatches one edition", async () => {
    expect((await press(linked("match_book", { bookId: "fog", inventoryId: "inv-fog" }))).args).toEqual({ bookId: "fog", inventoryBookId: "inv-fog", variantId: null });
    await expect(linked("match_book", { bookId: "fog", inventoryId: "inv-night" })).rejects.toThrow("already matched to another one here");
    await expect(linked("match_book", { bookId: "salt", inventoryId: "inv-new" })).rejects.toThrow("which edition");
    await expect(linked("match_book", { bookId: "card", inventoryId: "inv-new" })).rejects.toThrow("Only printed books");
    expect((await press(linked("unmatch_book", { bookId: "salt" }))).args).toEqual({ bookId: "salt", key: "std", inventoryBookId: "inv-salt" });
    await expect(linked("unmatch_book", { bookId: "fog" })).rejects.toThrow("isn't matched");
  });
  it("copies or keeps a detail that still differs, and none that was put right since", async () => {
    const diff = { id: "inv-night|price", inventoryBookId: "inv-night", bookId: "night", variantId: null, field: "price", title: "Night Walks", shop: "45.00", app: "48.00" };
    setUp(link({ detailDiffs: { at: "2026-12-22", items: [diff] } }));
    const found = await keptList({ db, get: (r) => r.get(), now: NOW }, { what: "details_that_differ" });
    expect(found.differ).toEqual([{ bookId: "night", detail: "price", website: "45.00", inventoryApp: "48.00" }]);
    expect((await linked("copy_detail", { bookId: "night" })).press.button).toBe("Use 48.00");
    expect((await press(linked("keep_detail", { bookId: "night" }))).act).toBe("keepDetail");
    await edit("books/night", { retailPrice: 48 });
    await expect(linked("copy_detail", { bookId: "night" })).rejects.toThrow("Nothing differs");
  });
  it("switches automatic stock only once the first copy was made, and sends sales only from an earlier day", async () => {
    await expect(linked("auto_stock_on")).rejects.toThrow("Copy the stock numbers over once first");
    setUp(link({ firstApplyAt: "2026-12-01", startDay: "2026-12-10" }));
    expect((await press(linked("auto_stock_on"))).args).toEqual({ autoSync: true });
    expect((await press(linked("send_sales_from", { day: "2026-12-01" }))).args).toEqual({ day: "2026-12-01" });
    await expect(linked("send_sales_from", { day: "2026-12-12" })).rejects.toThrow("Only an earlier day");
  });
});

describe("looking after the shop", () => {
  it("puts a backup back only when RESTORE was typed", async () => {
    const card = await step("restore_backup", { day: "2026-12-20" });
    await expect(actions.press(card.id)).rejects.toThrow("Type RESTORE first.");
    await expect(actions.press(card.id, { words: "restore" })).rejects.toThrow("Type RESTORE first.");
    expect(await press(card, { words: "RESTORE" })).toEqual({ act: "restoreBackup", args: { day: "2026-12-20", words: "RESTORE" } });
    await expect(step("restore_backup", { day: "2027-01-01" })).rejects.toThrow("future");
  });
  it("deletes only the test orders that were on the card", async () => {
    const card = await step("delete_test_orders");
    expect([card.press.button, (await press(card)).args]).toEqual(["Delete 1 test order", { orderIds: ["7"] }]);
  });
  it("names no reader to the AI, in a review or a request about their data", async () => {
    setUp({ "privacyRequests/p": { email: "ada@example.com", createdAt: "2026-12-20T10:00:00.000Z", status: "open" } });
    for (const card of [await step("delete_review", { name: "Sam Reed" }), await step("close_privacy_request", { email: "Ada@example.com" })]) expect(card.summary).not.toMatch(/sam|reed|ada|@/i);
    await expect(step("delete_review", { name: "am" })).rejects.toThrow("can't find");
  });
  it("adds, renames and removes an extra detail of every book", async () => {
    setUp({ "settings/bookFields": { fields: [{ key: "paper", label: "Paper", kind: "text" }] } });
    expect((await press(step("add_book_field", { name: "Printer" }))).args).toEqual({ do: "add", label: "Printer", kind: "text" });
    await expect(step("add_book_field", { name: "paper" })).rejects.toThrow("already");
    await expect(step("add_book_field", { name: "Ink", kind: "colour" })).rejects.toThrow("The kind is one of");
    expect((await press(step("remove_book_field", { name: "Paper" }))).args).toEqual({ do: "remove", key: "paper" });
  });
  it("saves a parcel in whole centimetres and says what it replaces", async () => {
    const card = await step("save_parcel", { name: "zine mailer", length: 30, width: 20, height: 3 });
    expect([card.press.button, told(card).Was]).toEqual(["Replace Zine mailer", "26 x 19 x 2 cm"]);
    await expect(step("save_parcel", { name: "Tube", length: 0, width: 3, height: 3 })).rejects.toThrow("length in centimetres");
  });
  it("switches live postage on for countries by name", async () => {
    expect((await press(step("live_rates_on", { countries: ["Canada", "US"], extra: 2 }))).args).toEqual({ enabled: true, countries: ["CA", "US"], extra: { enabled: true, amount: 2 } });
    await expect(step("live_rates_on", { countries: ["Narnia"] })).rejects.toThrow("don't know the country");
    await expect(step("live_rates_off")).rejects.toThrow("already off");
  });
  it("asks Google only about a book that is on the website", async () => {
    expect((await press(step("tell_google", { bookId: "night" }))).args).toEqual({ bookId: "night" });
    await expect(step("tell_google", { bookId: "winter" })).rejects.toThrow("isn't on the website");
  });
});

describe("a file the owner picks", () => {
  it("waits for the file, and never takes the AI's word that there is one", async () => {
    const card = await file("book_photo", { bookId: "night", alt: "The cover" });
    expect(card.press).toMatchObject({ choose: "file", takes: "image", button: "Add it to Night Walks" });
    await expect(actions.press(card.id)).rejects.toThrow("Choose the file first.");
    expect(await press(card, { choice: { file: true } })).toEqual({ act: "addBookPhoto", args: { bookId: "night", alt: "The cover" } });
  });
  it("gives a download only to something people download", async () => {
    await expect(file("book_file", { bookId: "night" })).rejects.toThrow("isn't a book people download");
    await edit("books/moons", { format: "E-book (PDF)" });
    expect((await file("book_file", { bookId: "moons" })).press).toMatchObject({ takes: "ebook", button: "Give buyers this file" });
  });
});

it("every step answers with a button or a reason, and every list with facts, never with a crash", async () => {
  for (const [action, names] of [["design.step", DESIGN], ["link.step", LINK], ["shop.step", SHOP_STEPS], ["shop.file", FILES]])
    for (const what of names) await actions.propose({ action, do: what }).catch((err) => { if (!err.refused) throw new Error(`${what}: ${err.stack}`); });
  for (const what of LISTS) expect((await keptList({ db, get: (r) => r.get(), now: NOW }, { what })).refused).toBeUndefined();
  expect((await keptList({ db, get: (r) => r.get(), now: NOW }, { what: "passwords" })).refused).toContain("Ask for one of");
});
