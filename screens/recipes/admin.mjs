// Written steps to the screens that pressing around doesn't find: each one presses buttons by their own words, on the
// practice records. A step is a button's (or menu row's) name, or a function for anything else. `only` means "record what
// this leaves open and don't press further". When a label changes on a screen, its recipe shows up in missed.json.
const press = async (page, name) => {
  const by = typeof name === "string" ? { name, exact: true } : { name };
  await page.getByRole("button", by).or(page.getByRole("menuitem", by)).or(page.getByRole("tab", by)).or(page.getByRole("radio", by)).filter({ visible: true }).first().click({ timeout: 4000 });
};
const run = (...steps) => async (page, { settle }) => {
  for (const s of steps) { if (typeof s === "function") await s(page); else await press(page, s); await settle(); }
};
const recipe = (page, name, ...steps) => ({ page, name, only: true, do: run(...steps) });

const ship = (name, ...steps) => recipe("settings/shipping", name, "Edit Prints", ...steps);
const nth = (name, i) => (page) => page.getByRole("button", { name, exact: true }).nth(i).click();
const type = (label, text) => (page) => page.getByLabel(label).filter({ visible: true }).first().fill(text);

// The book editor, on the sample books: the second one has photos, a box set and a download file.
const book = (name, title, ...steps) => recipe("catalog", name, `Edit ${title}`, (p) => p.waitForTimeout(1500), ...steps);
const tab = (name) => (page) => page.getByRole("dialog").getByRole("tab", { name: new RegExp(`^${name}`) }).or(page.getByRole("dialog").locator("button").filter({ hasText: new RegExp(`^${name}`) })).first().click();
const pressed = (name, i = 0) => (page) => page.getByRole("dialog").getByRole("button", { name }).nth(i).click({ timeout: 4000 });

const order = (name, id, ...steps) => recipe(`orders/${id}`, name, ...steps);
const more = (name, id, item) => order(name, id, "More order actions", item);
const board = (name, ...steps) => recipe("overview", name, "Everything", first(/^Your widgets/), (p) => p.locator(".rp-wb-boardtoggle").click({ timeout: 4000 }), ...steps);
const first = (name) => (page) => page.getByRole("button", { name }).filter({ visible: true }).first().click({ timeout: 4000 });
const nth2 = (name) => (page) => page.getByRole("button", { name }).filter({ visible: true }).nth(1).click({ timeout: 4000 });
const row = (name) => (page) => page.getByRole("menuitem", { name }).click({ timeout: 4000 });
const last = (name) => (page) => page.getByRole("button", { name }).filter({ visible: true }).last().click({ timeout: 4000 });
const tick = (name) => (page) => page.getByRole("checkbox", { name }).filter({ visible: true }).first().check();
const bulk = (name, ...steps) => recipe("catalog", name, "List", tick("Select The Salt Road"), tick("Select Winter Ledger"), ...steps);

export default [
  recipe("settings/shipping", "delete a profile", "More for Prints", "Delete"),
  ship("delete a zone", "More for zone Canada", "Delete zone"),
  ship("delete a rate", "More for rate Standard", "Delete rate"),
  ship("a zone", "Edit zone"),
  ship("a rate", "Edit rate Standard"),
  ship("books on a profile", (p) => p.getByRole("tab", { name: /^Books/ }).or(p.locator("main button").filter({ hasText: /^Books\s*\d/ })).first().click(), /Assign|Add books|Choose books/),
  ship("leave a changed profile", "More for zone Canada", /Duplicate|Copy/, "← Shipping profiles"),
  recipe("settings/shipping", "save a profile with no prices", "Edit Unpriced", "Name & rules", (p) => p.locator("main input").first().fill("No prices yet"), /^Save changes/),
  recipe("settings/shipping", "remove the address key", "Remove"),
  recipe("settings/payments", "remove the stored Stripe live key", nth("Remove stored key", 0)),
  recipe("settings/payments", "remove the stored Stripe test key", nth("Remove stored key", 1)),
  recipe("settings/payments", "remove the stored PayPal client secret", nth("Remove stored key", 2)),
  recipe("settings/payments", "delete a payment method", "Delete e-Transfer"),
  recipe("settings/general", "delete a redirect", "Delete redirect from /old-shop"),
  recipe("settings/general", "remove old AI keys", "Remove"),
  recipe("settings/notifications", "remove the Gmail password", "Remove"),
  recipe("settings/notifications", "remove the backup key", (p) => p.locator("details").evaluateAll((all) => all.forEach((d) => { d.open = true; })), "Remove stored key"),
  book("leave a changed book", "Winter Ledger", type("Title", "Winter Ledger II"), "Close book editor, back to Books"),
  book("change a book's address", "Winter Ledger", "Change web address"),
  book("add a link to a description", "Winter Ledger", pressed("Add link")),
  book("choose a picture", "Winter Ledger", tab("Media"), "Choose from library"),
  book("a picture's menu", "Winter Ledger", tab("Media"), pressed("More for image 1")),
  book("crop a picture", "Winter Ledger", tab("Media"), pressed("More for image 1"), /Crop/),
  book("describe a picture again", "Winter Ledger", tab("Media"), pressed("Describe the cover with AI")),
  book("remove an edition", "The Salt Road", tab("Formats"), pressed(/^Remove/)),
  book("remove a download file", "Low Tide", tab("Inventory"), pressed(/^Remove$/)),
  book("stop selling a box set", "Winter Ledger", tab("Add-ons"), (p) => p.getByRole("dialog").getByRole("switch").filter({ visible: true }).first().click()),
  book("replace a search listing", "Winter Ledger", tab("SEO"), pressed("Auto-fill from book")),
  book("rewrite a search listing", "Winter Ledger", tab("SEO"), pressed("Write with AI")),
  recipe("catalog", "stock by edition", "List", "Edit stock of The Salt Road (by edition)"),
  recipe("catalog", "a title's row menu", "List", "Actions for Winter Ledger"),
  recipe("catalog", "delete from the list", "List", "Actions for Winter Ledger", /Delete/),
  more("mark an order paid", "etransfer", "Payment received — mark paid"),
  more("cancel an unpaid order", "etransfer", "Cancel unpaid order"),
  more("cancel a bookshop's order", "TRADE-7F3A19C20E", /^Cancel/),
  more("reset download limits", "ebook", "Reset download limits"),
  order("mark delivered", "o1262", "Mark delivered"),
  order("resend the shipping email", "o1262", "Resend shipping email"),
  order("remove the inventory app label", "applabel", (p) => p.locator("main summary").evaluateAll((all) => all.forEach((x) => { x.parentElement.open = true; })), first(/Remove.*label/)),
  order("close a return without a refund", "o1256", "Close return without a refund"),
  order("refund a return", "returned", async (p) => { const amount = p.locator("main .rt-actions, main .rp-card").locator("input").last(); if (await amount.count()) await amount.fill("10"); }, first(/^Refund .*restock/)),
  recipe("orders", "delete orders", "Table", tick("Select order LMB-1256"), first(/^Delete/)),
  recipe("orders", "delete test orders", "Table", (p) => p.locator("main select").first().selectOption({ index: 1 }), tick("Select order LMB-testrun"), first(/^Delete/)),
  bulk("actions for selected books", "More actions for the selected books"),
  bulk("bulk edit", first(/Bulk edit/)),
  bulk("change prices", "More actions for the selected books", /price/i),
  bulk("delete selected books", "More actions for the selected books", /^Delete/),
  bulk("review before publishing", first(/^Move to draft/)),
  recipe("catalog", "a book link that no longer works", (p) => p.evaluate(() => { location.hash = "catalog/book/gone"; })),
  recipe("discounts", "discard a changed discount", "Edit WINTER15", (p) => p.getByRole("dialog").locator("input:not([type=checkbox]):not([type=radio])").first().fill("SPRING"), "Close dialog"),
  recipe("customers", "discard a changed note", "View Mara Ellison", /Notes & tags/, (p) => p.getByRole("dialog").locator("textarea").first().fill("Prefers pickup"), "Close dialog"),
  recipe("bookshops", "pause a shop", "Harbour Books", "Pause"),
  recipe("settings/shipping", "remove a pickup location", "Add pickup location", last("Remove")),
  recipe("inventory", "back in stock", first(/^Increase stock of Night Ferry/)),
  board("rename a board", "Board actions", /^Rename this board/),
  board("new board", "Board actions", /^New board/),
  board("reset a board", "Board actions", /^Reset to/),
  board("delete a board", "Board actions", "Copy this board", "Board actions", /^Delete this board/),
  board("board actions", "Board actions"),
  board("a widget's menu", "Edit board", nth2(/^More for /)),
  board("a widget's settings", "Edit board", nth2(/^More for /), row(/^Settings/)),
  board("rename a widget", "Edit board", nth2(/^More for /), /^Rename/),
  board("a section's menu", "Edit board", last(/^More for /)),
  more("refund an order", "o1262", "Refund order"),
  more("resend the confirmation", "o1262", "Resend order confirmation"),
  more("put an order on hold", "applabel", "Place on hold"),
  order("ask before refunding", "o1262", "More order actions", "Refund order", (p) => p.getByRole("dialog").locator("input:not([type=checkbox]):not([type=radio])").first().fill("10"), first(/^Review refund/)),
  order("void an unused label", "unusedlabel", first(/^Void label/)),
  recipe("settings/payments", "add a payment method", "+ Custom"),
  recipe("settings/shipping", "a zone's menu", "Edit Prints", "More for zone Canada"),
  recipe("settings/shipping", "a rate's menu", "Edit Prints", "More for rate Standard"),
  recipe("giftCards", "export with full codes", "Export CSV", "With full codes…"),
  recipe("overview", "shop status menu", first(/Change shop status/)),
  recipe("overview", "account menu", "Account actions"),
  recipe("overview", "what's new menu", first(/^What's new/)),
  board("view options", "View options"),
  recipe("settings/general", "turn on maintenance mode", (p) => p.locator("#gs-status, main").getByRole("radio", { name: /pause|maintenance/i }).or(p.locator("main").getByRole("button", { name: /paus|maintenance/i })).first().click({ timeout: 4000 })),
];

/** Screens nothing here can bring up, and why: missed.json repeats the reason next to each. */
export const CANT_OPEN = {
  "Back in stock": "only asked when the list of waiting readers can't be read",
  "*. Change shop status": "not found at computer width: probably a phone-screen control (not checked)",
  "Account actions": "not found at computer width: probably a phone-screen control (not checked)",
  "What's new**": "not found at computer width: probably a phone-screen control (not checked)",
  "Filter & sort orders": "not found at computer width: probably a phone-screen control (not checked)",
  "Orders": "not found at computer width: probably a phone-screen control (not checked)",
  "Restore shop from backup": "needs a backup file chosen from the computer",
  "Improve the description with AI?": "the AI writer is off on the practice copy, and it must never be called",
  "Stop sending this email?": "the list of emails waiting to send comes from the server",
  "Gift card created": "the card is made by the server",
  "Gift card not found": "needs a link to a card that no longer exists",
  "Stock changed since you opened the page": "needs someone else to change stock while the page is open",
  "Start traffic counts again?": "its card isn't drawn on the practice figures",
  "Send older website orders too? or Start sending website sales?": "the inventory app link is worked by the server",
  "Unmatch all books?": "the inventory app link is worked by the server",
  "Apply these stock numbers?": "the inventory app link is worked by the server",
  "Use the app's *?": "the inventory app link is worked by the server",
  "Replace the * Stripe webhook? or Replace the Stripe webhook?": "the webhook check is done by the server",
  "Administrator menu": "not found at computer width: probably a phone-screen control (not checked)",
  "Dashboard": "not found at computer width: probably a phone-screen control (not checked)",
};
