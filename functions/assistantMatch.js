// What the website and the inventory app disagree on, for the morning note and the "match" job (assistantJobs.js). Pure:
// it reads only what the link between the two already keeps (`systemStatus/inventoryLink`), the website's books and the
// app's book list. A difference the owner chose to leave as it is stays out.
//   [{ id, kind: "detail"|"stock"|"orders", title, sub, diff? }]
const { linkedForApp, detailDifferences } = require("./inventoryLink");

const WORD = { title: "name", author: "author", isbn: "ISBN", price: "price" };
const OWNER_HOLDS = ["big-change", "not-derived", "now-has-editions"]; // as inventoryLinkJobs.js
const DAY = 86400000;

const money = (value) => (value ? `$${Number.isInteger(Number(value)) ? Number(value) : value}` : "");
const shown = (field, value) => (field === "price" ? money(value) : value) || (field === "price" ? "no price" : "empty");

/** `books` = [[id, book]] of the website; `appBooks` = the app's { id, title, author, isbn, price, currency }. */
function differences({ state = {}, books, appBooks, at = Date.now() }) {
  const shop = books.map(([id, book]) => ({ ...book, id }));
  const details = detailDifferences(linkedForApp(shop, state.links || {}), appBooks, state.keptDetails || {}).map((diff) => ({
    id: diff.id, kind: "detail", title: `${diff.title || "A book"}, ${WORD[diff.field]}`,
    sub: `${shown(diff.field, diff.shop)} here, ${shown(diff.field, diff.app)} in the inventory app`, diff,
  }));
  const holds = state.autoSync ? (state.lastSync?.holds || []).filter((h) => OWNER_HOLDS.includes(h?.hold)) : [];
  const stock = holds.map((h) => ({
    id: `stock|${h.bookId}|${h.variantId || ""}`, kind: "stock", title: `${h.title || "A book"}${h.edition ? `, ${h.edition}` : ""}, stock`,
    sub: h.hold === "now-has-editions" ? "It has editions now, so its stock has to be matched again"
      : Number.isFinite(h.to) ? `${h.from ?? 0} here, ${h.to} in the inventory app` : `${h.from ?? 0} here, and the inventory app hasn't worked out its count`,
  }));
  const pending = state.pendingImport || {}, since = Date.parse(pending.oldestSince || "");
  const orders = pending.count > 0 && at - since > DAY ? [{
    id: "orders", kind: "orders", title: `${pending.count} website ${pending.count === 1 ? "order isn't" : "orders aren't"} in the inventory app yet`, sub: "It adds them by itself when you open it",
  }] : [];
  return [...stock, ...orders, ...details];
}

/** The website or inventory change that settles one detail, or null when that side has nothing to give. */
function fixFor(diff, side, book) {
  if (side === "website") {
    if (!diff.shop || diff.field === "author") return null;
    return { action: "inventory.request", what: diff.field, inventoryId: diff.inventoryBookId, value: diff.shop };
  }
  if (!diff.app) return null;
  const variant = diff.variantId ? (book?.variants || []).find((v) => v?.id === diff.variantId) : null;
  const inEdition = variant && (diff.field === "price" || (diff.field === "isbn" && String(variant.isbn || "").trim()));
  const field = diff.field === "author" ? "subtitle" : diff.field;
  return { action: "product.update", asIs: true, items: [{ productId: diff.bookId, ...(inEdition ? { variantId: diff.variantId } : {}), set: { [field]: field === "price" ? Number(diff.app) : diff.app } }] };
}

module.exports = { differences, fixFor };
