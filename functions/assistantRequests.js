// Requests the website's Assistant leaves in the inventory app (docs/INVENTORY_LINK.md › Requests between the Assistants).
// A request changes nothing there: it is a card in that app's Approvals, marked "From the website", and only the owner's
// yes in that app does anything. The app checks it again against its own records first.
"use strict";

const MAX_WORDS = 300;
const MAX_LIST = 1500;
const WHAT = {
  price: { label: "Price", field: "retailPrice", edit: "listPrice", area: "catalog" },
  title: { label: "Name", field: "title", edit: "title", area: "catalog" },
  isbn: { label: "ISBN", field: "isbn", edit: "isbn", area: "catalog" },
  stock: { label: "Stock", field: "request", area: "stock" },
  fair: { label: "Fair", field: "request", area: "fair" },
  book: { label: "New book", field: "request", area: "book" },
  reprint: { label: "Reprint", field: "request", area: "stock" },
  month: { label: "Month end", field: "request", area: "close" },
  other: { label: "To do", field: "request", area: "" },
};
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const ABOUT_A_BOOK = ["price", "title", "isbn", "stock"];
/** An inventory app price is in the book's own currency, kept as a code or a symbol ("USD", "CA$"). */
const priced = (book, value) => (value === null || /^(|cad|ca\$|c\$|\$)$/i.test(String(book.currency || "").trim()) ? value : `${value} ${book.currency}`);

/** A packing list, kept to books the app has: [{ id, copies }]. */
const packOf = (pack, books) => (Array.isArray(pack) ? pack : []).slice(0, 200)
  .filter((p) => books.some((b) => b.id === p?.id) && Number.isInteger(p.copies) && p.copies >= 0 && p.copies <= 100000).map(({ id, copies }) => ({ id, copies }));

/** What would be asked. A job (assistantJobs.js) may add `pack` and `draft`; the AI's own tool has neither. `refuse` throws the plain words the owner reads. */
async function planRequest({ requests, refuse }, input) {
  if (!requests) refuse("The inventory app isn't connected here.");
  const what = Object.hasOwn(WHAT, input.what) ? WHAT[input.what] : refuse("That can't be asked of the inventory app.");
  const note = text(input.note, input.what === "reprint" ? MAX_LIST : MAX_WORDS);
  const id = text(input.inventoryId, 120);
  let books;
  try { books = await requests.books(); } catch { refuse("The inventory app couldn't be reached just now. Try again in a minute."); }
  const book = id ? books.find((b) => b.id === id) || refuse("The inventory app has no such book.") : null;
  if (!book && ABOUT_A_BOOK.includes(input.what)) refuse("Say which of the inventory app's books this is about.");
  const line = { productId: book?.id || "", variantId: "", label: what.label, product: book?.title || "" };
  if (!what.edit) {
    if (!note) refuse("Say what the inventory app should look at.");
    const pack = input.what === "fair" ? packOf(input.pack, books) : [];
    const draft = String(input.draft || "").trim().slice(0, 2500);
    return { lines: [{ ...line, field: "request", from: null, to: note }], request: { area: what.area, bookId: line.productId, reason: note, ...(pack.length ? { pack } : {}), ...(draft ? { draft } : {}) } };
  }
  let value = text(input.value, 200);
  if (input.what === "price") {
    value = Math.round(Number(input.value) * 100) / 100;
    if (!(value > 0) || value > 1000000) refuse("Give a price above 0.");
  } else if (!value) refuse(`Give the new ${what.label === "Name" ? "name" : what.label}.`);
  const now = input.what === "price" ? book.price : input.what === "title" ? book.title : book.isbn || null;
  if (now === value) return { lines: [] };
  const show = (v) => (input.what === "price" ? priced(book, v) : v);
  return {
    lines: [{ ...line, field: what.field, from: show(now ?? null), to: show(value) }],
    request: {
      area: what.area, bookId: book.id, reason: note || `Change ${what.label === "ISBN" ? "the ISBN" : `the ${what.label.toLowerCase()}`} of ${book.title}.`,
      edits: [{ target: "book", id: book.id, bookId: book.id, field: what.edit, value: String(value), was: now === null || now === undefined ? "" : String(now) }],
    },
  };
}

const requestSummary = (plan) => {
  const [line] = plan.lines;
  const about = line.productId ? line.product : "";
  if (line.field === "retailPrice") return `Ask the inventory app: new price for ${about}`;
  if (line.field === "title") return `Ask the inventory app: new name for ${about}`;
  if (line.field === "isbn") return `Ask the inventory app: ISBN for ${about}`;
  if (line.label === "Fair") return "Ask the inventory app to plan a fair";
  if (line.label === "Reprint") return "Ask the inventory app to get a reprint going";
  if (line.label === "Month end") return "Ask the inventory app to open the month end";
  if (line.label === "New book") return "Ask the inventory app to add a book";
  return `Ask the inventory app${about ? ` about ${about}` : ""}`;
};

const deskId = (changeId) => `website-${changeId}`;
/** The record the app's agent keeps for it (lyrical-inventory src/agent/desk.js, kind "work"). */
function deskRecord(changeId, record, at) {
  const { area, bookId, reason, edits, pack, draft } = record.request;
  return {
    id: deskId(changeId), kind: "work", name: "From the website", status: "open", from: "website", updated: Date.parse(at), askedAt: at,
    step: { area: area || "other", bookId, reason, draft: draft || "", ...(pack ? { pack } : {}) }, summary: reason, ...(edits ? { edits } : {}),
  };
}

/**
 * What became of a request, from the app's record of it. One about a price, name or ISBN becomes a change to look at
 * there (`batchId`), so the owner's real answer is that change's own record.
 */
function answerOf({ row, batch, receipt } = {}) {
  if (!row) return "waiting";
  if (row.status === "rejected") return "no";
  if (row.status === "postponed") return "later";
  if (row.status !== "reviewed") return "waiting";
  if (!row.batchId) return row.edits ? "seen" : "done";
  if (receipt?.status === "Saved locally") return "done";
  if (receipt && receipt.status !== "Executing") return "seen";
  return batch?.status === "dismissed" ? "no" : "waiting";
}

/** `store` = inventoryLinkStore. `uid()` = the owner's sign-in in the inventory app, known once Claude was used there. */
function createRequests({ store, uid }) {
  const NOT_READY = "The inventory app isn't ready for requests yet. Open its Assistant once, with the agent switched on, then try again.";
  return {
    books: () => store.readCatalog(),
    async send(changeId, record, at, refuse) {
      const owner = await uid();
      if (!owner) refuse(NOT_READY);
      try {
        if (!(await store.deskInUse(owner))) refuse(NOT_READY);
        await store.leaveDeskRequest(owner, deskRecord(changeId, record, at));
      } catch (err) {
        if (err?.refused) throw err;
        console.warn("assistantRequests: could not leave a request:", err?.message || err);
        refuse("The inventory app couldn't be reached just now. Try again in a minute.");
      }
    },
    /** False once the owner has answered it there. */
    async withdraw(changeId) {
      const owner = await uid();
      return owner ? store.withdrawDeskRequest(owner, deskId(changeId)) : false;
    },
    /** { changeId: "waiting" | "later" | "no" | "seen" | "done" }; empty when the app can't be reached. */
    async answers(changeIds) {
      if (!changeIds.length) return {};
      try {
        const owner = await uid();
        if (!owner) return {};
        const rows = await store.readDeskRequests(owner, changeIds.map(deskId));
        return Object.fromEntries(changeIds.map((id) => [id, answerOf(rows[deskId(id)])]));
      } catch { return {}; }
    },
  };
}

module.exports = { planRequest, requestSummary, createRequests, deskRecord, answerOf };
