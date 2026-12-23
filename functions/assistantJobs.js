// The Assistant's bigger jobs (approved 22 December 2026, step 5): the owner asks once and gets the whole plan, across
// both apps, with a yes for each part. The AI only picks the job and passes on what the owner said; every fact, number
// and draft here is worked out by code (assistantJobMath.js, assistantMatch.js). Nothing is sent, paid, published or
// closed: a plan ends in prepared changes, requests to the inventory app and drafts to copy.
//
//   build(input) → { job, key, title, basis, rows: [{ id, title, sub, copies?, part? }], edit, choice, requests, texts: [{ title,
//                    text }], links: [{ label, tab } | { label, app }], input }
//   A fair's plan also opens a job that stays open until the books are counted back in (assistantGoals.js).
//   `prints` = papers to print, `next` = the job that follows. Whole days of work (send, launch) are in assistantDays.js.
//   planJob(input, …) proposes those requests (assistantActions.js) and returns the plan with its change ids.
const { shopDate } = require("./shared/preorder");
const { addressMissing } = require("./shared/addressRules");
const { isPhysicalItem } = require("./shared/localFulfillment");
const { clearedToShip } = require("./shared/tradeOrder");
const { websiteOrderNumber } = require("./inventoryLink");
const { readFacts, label } = require("./assistantInventory");
const { rulesOf, numbersFrom } = require("./assistantRules");
const { restockRows, fairRows, shopRows, plural, copiesOf, dayNo } = require("./assistantJobMath");
const { differences, fixFor } = require("./assistantMatch");
const { createGoals, fairSteps } = require("./assistantGoals");
const { lasts, reprint, moneyComing } = require("./assistantAhead");
const { inventoryTrouble, websiteTrouble, together, stillLoud } = require("./assistantTrouble");
const { toTidy, lackWords, draftFor, AT_ONCE, REST } = require("./assistantTidy");
const { dayJobs } = require("./assistantDays");
const { Refused } = require("./assistantActions");

/** `check` and `ahead` open from a button or the note only: asked in words, their answers come from the look-ups. */
const AI_JOBS = ["restock", "orders", "fair", "fair_back", "new_book", "shops", "month", "match", "tidy", "send", "launch"];
/** These end in buttons that can't be undone, so they are only laid out on the website itself, from the owner's own words. */
const WITH_BUTTONS = ["send", "launch"];
const JOBS = [...AI_JOBS, "check", "ahead"];
const MAX_BOOKS = 200;
const MAX_ORDERS = 2000;
const MAX_ROWS = 40;
const MAX_STEPS = 10;
const MAX_DRAFTS = 8;
const WAITED_LONG = 5; // days
const SIGNED = "Lyricalmyrical Books";
const DONE = ["shipped", "out_for_delivery", "delivered", "collected"];
const ORDER_FIELDS = ["paymentStatus", "tradeInvoice", "isTest", "status", "fulfillmentStatus", "createdAt", "items", "customer.address", "fulfillmentSelection.method", "fulfillment.method"];
const BOXES = { street: "the street address", city: "the city", country: "the country", state: "the province or state", zip: "the postal code" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SIGN = { CAD: "$", USD: "US$", EUR: "€", GBP: "£" };

const refuse = (message) => { throw new Refused(message); };
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const listOf = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const money = ({ amount, currency }) => `${SIGN[currency] ?? `${currency} `}${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
const dayOf = (value) => { const day = text(value, 10); try { return isDay(day) ? day : ""; } catch { return ""; } };
const longDay = (day) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
const monthName = (month) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const letter = (...lines) => ["Hello,", ...lines, SIGNED].join("\n\n");

/** What was asked for, in one tidy shape: it is kept with the plan, so a changed number can plan it again. */
function tidy(input) {
  const job = JOBS.includes(input?.job) ? input.job : refuse("That isn't one of the jobs I know.");
  const copies = Array.isArray(input.copies) ? input.copies.slice(0, MAX_BOOKS).filter((c) => c && Number.isInteger(c.copies) && c.copies >= 0 && c.copies <= 100000).map((c) => ({ id: text(c.id, 200), copies: c.copies })) : [];
  const only = (Array.isArray(input.only) ? input.only : []).slice(0, MAX_BOOKS).map((id) => text(id, 200)).filter(Boolean);
  const out = { job, ...(only.length ? { only } : {}), ...(copies.length ? { copies } : {}) };
  const keep = (names, max) => names.forEach((name) => { const value = text(input[name], max); if (value) out[name] = value; });
  if (job === "fair") {
    keep(["fair"], 80); keep(["code"], 40);
    for (const name of ["from", "to"]) if (dayOf(input[name])) out[name] = dayOf(input[name]);
    if (Number(input.codePercent) > 0) out.codePercent = Number(input.codePercent);
  }
  if (job === "fair_back") keep(["fair"], 80);
  if (job === "launch") { keep(["book"], 200); keep(["day"], 10); }
  if (job === "new_book") {
    keep(["title", "author"], 200); keep(["searchTitle"], 120); keep(["searchDescription"], 320);
    if (String(input.description || "").trim()) out.description = String(input.description).trim().slice(0, 10000);
    for (const name of ["price", "stock"]) if (input[name] !== undefined && input[name] !== null && input[name] !== "") out[name] = Number(input[name]);
  }
  if (job === "month" && /^\d{4}-(0[1-9]|1[0-2])$/.test(text(input.month, 7))) out.month = text(input.month, 7);
  if (job === "match" && input.side === "website") out.side = "website";
  return out;
}

/**
 * deps: { db, store (inventoryLinkStore), now, own (adminSecrets/assistant, for the owner's rules), ask } `ask(request)` =
 * the AI behind the month's limit; only tidying the book pages writes with it.
 */
function createJobs({ db, store, now = () => new Date(), own = {}, ask = null }) {
  const today = () => shopDate(now());
  const numbers = numbersFrom(rulesOf(own));
  const once = (fn) => { let kept; return () => (kept = kept || fn()); };
  const linkState = once(async () => { const snap = await db.collection("systemStatus").doc("inventoryLink").get(); return snap.exists ? snap.data() || {} : {}; });
  const shopBooks = once(async () => (await db.collection("books").limit(400).get()).docs.map((doc) => [doc.id, doc.data()]));
  const catalog = once(async () => {
    try { return (await store.readCatalog()).slice(0, MAX_BOOKS); } catch { return refuse("The inventory app couldn't be reached just now. Try again in a minute."); }
  });

  /** Every inventory book as the sums need it. One whose records can't be read is named, never counted as nothing. */
  const facts = once(async () => {
    const all = await catalog(), found = await readFacts(store, all);
    if (all.length && !found.books.length) refuse("The inventory app's sales couldn't be read just now. Try again in a minute.");
    return found;
  });
  const missing = (unread) => (unread.length ? ` ${listOf(unread.slice(0, 3))}${unread.length > 3 ? ` and ${unread.length - 3} more` : ""} couldn't be read, so ${unread.length === 1 ? "it isn't" : "they aren't"} counted.` : "");

  /** Inventory ids for what the owner or the AI named: an inventory id, a website book or a title. */
  async function idsOf(names) {
    if (!names.length) return [];
    const [books, state] = await Promise.all([catalog(), linkState()]);
    const found = new Set();
    for (const name of names) {
      const same = books.filter((b) => b.id === name || String(b.title).trim().toLowerCase() === name.toLowerCase());
      const linked = Object.values(state.links?.[name] || {}).filter((id) => books.some((b) => b.id === id));
      const ids = same.length ? same.map((b) => b.id) : linked;
      if (!ids.length) refuse("One of those books isn't in the inventory app, so it can't be planned there.");
      ids.forEach((id) => found.add(id));
    }
    return [...found];
  }
  async function copiesFor(input) {
    const out = {};
    for (const { id, copies } of input.copies || []) for (const real of await idsOf([id])) out[real] = copies;
    return out;
  }

  async function restock(input) {
    const [{ books, unread }, only, copies] = await Promise.all([facts(), idsOf(input.only || []), copiesFor(input)]);
    const rows = restockRows(books, { today: today(), low: numbers.low, only: [...new Set([...only, ...(only.length ? Object.keys(copies) : [])])], copies }).slice(0, MAX_ROWS);
    const order = rows.filter((r) => r.copies > 0);
    const lines = order.map((r) => `${r.title}: ${copiesOf(r.copies)}`);
    const note = letter("Could you give us a price and a delivery date for reprinting the following?", lines.join("\n"), "The files are the same as last time unless we tell you otherwise.", "Thank you,");
    return {
      title: "Restock list", rows, edit: rows.length ? "Copies to print" : "",
      basis: (rows.length ? "Counted from sales everywhere: website, fairs, shops and by hand. Each number lasts about six months." : "Nothing runs out in the next two months at the pace it sells.") + missing(unread),
      requests: order.length ? [{ action: "inventory.request", what: "reprint", ...(order.length === 1 ? { inventoryId: order[0].id } : {}), note: `Get a reprint going. ${lines.join(", ")}.`, draft: note }] : [],
      texts: order.length ? [{ title: "Note to the printer", text: note }] : [],
    };
  }

  async function orders() {
    const [snap, refunds] = await Promise.all([
      db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select(...ORDER_FIELDS).get(),
      store.refundsWaiting ? store.refundsWaiting().catch((err) => { console.warn("assistantJobs: refunds unread:", err?.message || err); return null; }) : null,
    ]);
    const rows = [], texts = [];
    for (const doc of [...snap.docs].sort((a, b) => String(a.data().createdAt || "").localeCompare(String(b.data().createdAt || "")))) {
      const order = doc.data();
      if (!clearedToShip(order) || order.isTest === true || DONE.includes(order.fulfillmentStatus) || ["completed", "cancelled"].includes(order.status)) continue;
      const at = Date.parse(order.createdAt || ""), number = websiteOrderNumber(doc.id);
      const waited = Number.isFinite(at) ? dayNo(today()) - dayNo(shopDate(new Date(at))) : 0;
      const items = (Array.isArray(order.items) ? order.items : []).filter(Boolean);
      if (items.length && !items.some((item) => isPhysicalItem(item) && item.productType !== "giftCard")) continue; // nothing to post
      const method = order.fulfillmentSelection?.method || order.fulfillment?.method || "shipping";
      // Only which boxes are empty is looked at; the address itself never leaves this function.
      const boxes = method === "pickup" ? [] : addressMissing(order.customer?.address).map((box) => BOXES[box]);
      const preorder = items.some((item) => item.preorder === true);
      if (boxes.length) {
        rows.push({ id: doc.id, title: number, sub: `Its address is missing ${listOf(boxes)}` });
        texts.push({ title: `Ask about the address on ${number}`, text: letter(`Thank you for your order ${number}. Before we can send it we need ${listOf(boxes)}. Could you reply with your full address?`, "Thank you,") });
      } else if (waited >= WAITED_LONG && !preorder) {
        rows.push({ id: doc.id, title: number, sub: `${order.paymentStatus === "paid" ? "Paid" : "Ordered on invoice"} ${plural(waited, "day")} ago and not sent yet` });
        texts.push({ title: `Say sorry for the wait on ${number}`, text: letter(`Your order ${number} is taking a little longer than we planned. We're sorry for the wait. We'll write again as soon as it is on its way.`, "Thank you for your patience,") });
      }
    }
    const late = (refunds || []).filter((r) => now().getTime() - Date.parse(r.since || "") > 86400000 || !r.since);
    late.forEach((r) => rows.push({ id: `refund-${r.orderId}`, title: websiteOrderNumber(r.orderId), sub: "Refunded here, but the inventory app hasn't recorded it" }));
    return {
      title: "Order problems", rows: rows.slice(0, MAX_ROWS),
      basis: (rows.length ? `Paid orders waiting ${WAITED_LONG} days or more, addresses with something missing, and refunds only one app knows about.` : "No order has waited too long, every address looks complete and both apps agree on refunds.")
        + (refunds ? "" : " The inventory app couldn't be reached, so refunds aren't checked."),
      requests: [], texts: texts.slice(0, MAX_DRAFTS),
      links: [...(texts.length ? [{ label: "Open Orders", tab: "orders" }] : []), ...(late.length ? [{ label: "Record the refunds in inventory", app: true }] : [])],
    };
  }

  async function fair(input) {
    if (!input.fair) refuse("Say which fair it is, and its days if you know them.");
    if (input.from && input.to && input.to < input.from) refuse("The fair's last day must be on or after its first.");
    if (input.to || input.from ? (input.to || input.from) < today() : false) refuse("That fair is already over.");
    const [{ books, unread }, only, copies] = await Promise.all([facts(), idsOf(input.only || []), copiesFor(input)]);
    const rows = fairRows(books, { today: today(), only: [...new Set([...only, ...(only.length ? Object.keys(copies) : [])])], copies }).slice(0, MAX_ROWS);
    const pack = rows.filter((r) => r.copies > 0).map(({ id, copies: n }) => ({ id, copies: n }));
    const total = pack.reduce((sum, p) => sum + p.copies, 0);
    const name = /\b(?:fair|market|festival|show|expo)\b/i.test(input.fair) ? input.fair : `${input.fair} fair`;
    const days = !input.from ? "" : !input.to || input.to === input.from ? `, ${longDay(input.from)}` : `, ${longDay(input.from)} to ${longDay(input.to)}`;
    const off = input.codePercent, wantsCode = !!(off || input.code);
    if (wantsCode && !(off > 0 && off <= 100)) refuse("Say how many percent the fair's code takes off.");
    const word = input.fair.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").split(" ").find((w) => !/^(?:the|a|la|le|les)$/i.test(w)) || "FAIR";
    return {
      title: `${name[0].toUpperCase()}${name.slice(1)}${days}`, rows, edit: rows.length ? "Copies to pack" : "",
      basis: (rows.length ? "Worked out from your last two years of fairs and what is on hand." : "There are no books on hand to pack.") + missing(unread),
      requests: [
        { action: "inventory.request", what: "fair", note: `Plan and pack for ${name}${days}.${total ? ` ${copiesOf(total)} of ${plural(pack.length, "book")}.` : ""}`, pack },
        { action: "goal.open", kind: "fair", key: `fair|${input.fair.toLowerCase()}`.slice(0, 200), title: `${name[0].toUpperCase()}${name.slice(1)}`, from: input.from || "", to: input.to || input.from || "", pack: rows.filter((r) => r.copies > 0).map((r) => ({ id: r.id, title: r.title, copies: r.copies })),
          steps: fairSteps({ fair: input.fair, from: input.from, to: input.to, today: today(), packed: total > 0 }) },
        ...(wantsCode ? [{ action: "discount.create", code: input.code || `${word.slice(0, 20)}${off}`, type: "percentage", value: off, ...(input.from ? { startDate: input.from } : {}), ...(input.to || input.from ? { expiryDate: input.to || input.from } : {}) }] : []),
      ],
      texts: [],
    };
  }

  /** After a fair: what left with it against what the app says sold there. A different count becomes a stock note. */
  async function fairBack(input) {
    const goal = await createGoals({ db, now, refuse }).packingList(input.fair);
    if (!goal) refuse(input.fair ? "I don't have a packing list for that fair. I keep one from the moment you say yes to a fair's plan." : "I don't have a fair's packing list yet. I keep one from the moment you say yes to a fair's plan.");
    const [{ books, unread }, counted] = await Promise.all([facts(), copiesFor(input)]);
    const from = goal.from || goal.createdAt.slice(0, 10), last = goal.to || today(), until = last < today() ? last : today();
    const rows = goal.pack.map((p) => {
      const book = books.find((b) => b.id === p.id);
      const sold = book ? book.sales.filter((s) => s.fair && s.date >= from && s.date <= until).reduce((n, s) => n + s.copies, 0) : null;
      const expected = sold === null ? null : Math.max(0, p.copies - sold);
      return { id: p.id, title: book?.title || p.title, copies: Object.hasOwn(counted, p.id) ? counted[p.id] : expected, expected, sold, sub: sold === null ? `${p.copies} packed. Its sales couldn't be read` : `${p.copies} packed, ${sold} sold there` };
    });
    const off = rows.filter((r) => Object.hasOwn(counted, r.id) && r.expected !== null && r.copies !== r.expected);
    const nothing = rows.every((r) => !r.sold);
    return {
      title: `Back from ${goal.title}`, rows: rows.map(({ expected, sold, ...r }) => r), edit: "Copies that came back",
      basis: (nothing ? "No sales are recorded for this fair yet. Record them in the inventory app first, then count." : "What should be back, from the packing list and the sales recorded there. Change a number that doesn't match your count.") + missing(unread),
      requests: off.map((r) => ({ action: "inventory.request", what: "stock", inventoryId: r.id, note: `${r.copies} of ${r.title} came back from ${goal.title}. By the packing list and the sales it should be ${r.expected}, so ${copiesOf(Math.abs(r.expected - r.copies))} ${r.copies < r.expected ? "are missing: a sale not recorded, or lost" : "too many: a sale recorded twice, or more packed"}.` })),
      texts: [], links: nothing ? [{ label: "Record the sales", app: true }] : [], about: goal.title,
    };
  }

  /** Everything that looks wrong in either app, but for what the owner asked not to hear about. */
  async function check() {
    const [books, state, codes, { books: read, unread }] = await Promise.all([shopBooks(), linkState(), db.collection("discounts").limit(200).get(), facts()]);
    const found = stillLoud(together(inventoryTrouble(read, today()), websiteTrouble({ books, codes: codes.docs.map((d) => d.data()), appBooks: read, links: state.links || {}, now: now() })), own);
    const web = found.some((t) => t.action.tab), app = found.some((t) => t.action.app);
    return {
      title: found.length ? `${plural(found.length, "thing looks", "things look")} wrong` : "Nothing looks wrong", rows: found.slice(0, MAX_ROWS).map((t) => ({ id: t.key, title: t.title, sub: t.sub })),
      basis: "Checked: prices against printing costs, sales that stopped, counts that can't be right, dates, photos and codes." + missing(unread),
      requests: [], texts: [], links: [...(web ? [{ label: "Open Books", tab: "catalog" }] : []), ...(app ? [{ label: "Open inventory", app: true }] : [])],
    };
  }

  /** The months ahead: which books run out and when, whether printing more pays, and what shops still owe. */
  async function ahead() {
    const { books, unread } = await facts(), day = today();
    const running = books.map((b) => ({ b, l: lasts(b, day) })).filter(({ l }) => l.runsOut && l.days <= 365).sort((x, y) => x.l.days - y.l.days).slice(0, 12).map(({ b, l }) => {
      const again = b.unitCost ? reprint(b, { copies: 100, today: day }) : null;
      const pays = again?.paidBackBy ? ` 100 more would cost about ${money({ amount: again.cost, currency: b.currency })} and be earned back around ${longDay(again.paidBackBy)}.` : "";
      return { id: b.id, title: b.title, sub: `${copiesOf(l.onHand)} left, gone around ${longDay(l.runsOut)}.${pays}` };
    });
    const { shops: owing, totals } = moneyComing(books, { today: day, remind: numbers.remind });
    const due = owing.slice(0, 12).map((r) => ({ id: `owes-${r.shop}-${r.currency}`, title: `${r.shop} owes ${money({ amount: r.owes, currency: r.currency })}`, sub: r.remindNow ? `For ${plural(r.owedForDays, "day")}. Time for a reminder` : r.remindOn ? `Since ${longDay(r.since)}. Remind them from ${longDay(r.remindOn)}` : "The day of the sale isn't known" }));
    return {
      title: "Looking ahead", rows: [...running, ...due],
      basis: (running.length ? `${plural(running.length, "book runs", "books run")} out within a year at the pace ${running.length === 1 ? "it sells" : "they sell"}.` : "No book runs out within a year at the pace it sells.") + (totals.length ? ` Shops still owe ${listOf(totals.map(money))}.` : " No shop owes you anything.") + missing(unread),
      requests: [], texts: [],
    };
  }

  /** Book pages without words, with a draft for each, a few at a time. A draft made before keeps waiting beside the new ones. */
  async function tidyPages(input) {
    const [books, before, settings] = await Promise.all([shopBooks(), db.collection("assistantChanges").where("job.key", "==", "tidy").limit(400).get(), db.collection("adminSecrets").doc("ai").get()]);
    // How the owner asked the AI writer to sound, in Settings.
    const voice = settings.exists ? text(settings.data()?.voice, 2000) : "";
    const at = now().getTime();
    const left = new Set(before.docs.map((d) => d.data()).filter((c) => (c.status === "proposed" ? Date.parse(c.expiresAt) > at : c.status === "dismissed" && at - Date.parse(c.createdAt) < REST)).flatMap((c) => c.lines.map((l) => l.productId)));
    const all = toTidy(books, { only: input.only, left });
    const some = all.filter((r) => !r.mute).slice(0, AT_ONCE), mute = all.filter((r) => r.mute);
    if (some.length && !ask) refuse("Ask for this in the website's own Assistant.");
    const deadline = Date.now() + 100000;
    const drafts = await Promise.all(some.map(async (r) => {
      try { return { r, set: await draftFor(r, { ask, voice, deadline, now: Date.now }) }; } catch (err) { if (!err?.friendly || err.rest) throw err; return { r, set: null }; }
    }));
    const failed = drafts.filter((d) => !d.set).map((d) => d.r);
    const more = all.length - mute.length - some.length;
    return {
      title: some.length ? `Words for ${plural(some.length, "book page")}` : mute.length ? "These pages need a word from you" : "Every book page has its words",
      basis: (some.length ? "Drafts for the pages that say too little, from what each already says. Change any words you like, then say yes to each." : mute.length ? "There is nothing on them to write from yet." : left.size ? "The ones still waiting for your yes are beside the chat." : "Checked: descriptions, search titles and search descriptions.")
        + (more > 0 ? ` ${plural(more, "more book")} after these.` : ""),
      rows: [
        ...some.filter((r) => !failed.includes(r)).map((r) => ({ id: r.id, title: r.title, sub: lackWords(r.lacks) })),
        ...failed.map((r) => ({ id: r.id, title: r.title, sub: "The draft didn't come out right. Ask again for this one" })),
        ...mute.slice(0, 8).map((r) => ({ id: r.id, title: r.title, sub: "Only a title so far. Tell me a sentence or two about it and I'll write the page" })),
      ],
      requests: drafts.filter((d) => d.set).map(({ r, set }) => ({ action: "product.update", items: [{ productId: r.id, set }], row: r.id })),
      texts: [], keeps: true, ...(more > 0 && !input.only ? { next: { label: `Write the next ${Math.min(more, AT_ONCE)}`, job: { job: "tidy" } } } : {}),
    };
  }

  async function newBook(input) {
    if (!input.title) refuse("Say what the book is called.");
    const said = [input.author && `by ${input.author}`, input.price > 0 && `$${input.price}`, input.stock > 0 && copiesOf(input.stock)].filter(Boolean);
    return {
      title: `New book: ${input.title}`, rows: [],
      basis: "The page stays hidden until you publish it. Add its photos there; their descriptions can be written once they are in.",
      requests: [
        { action: "product.draft", title: input.title, author: input.author, description: input.description, metaTitle: input.searchTitle, metaDescription: input.searchDescription, ...(input.price === undefined ? {} : { price: input.price }), ...(input.stock === undefined ? {} : { stock: input.stock }) },
        { action: "inventory.request", what: "book", note: `Add the new book ${input.title}${said.length ? `, ${said.join(", ")}` : ""}.` },
      ],
      texts: [], links: [{ label: "Open Books", tab: "catalog" }],
    };
  }

  const shopWords = (row) => {
    const owes = row.owes.map(money).join(" and ");
    if (row.late) return { sub: `Owes ${owes}${row.owedFor === null ? "" : ` for ${plural(row.owedFor, "day")}`}`, title: `Reminder to ${row.shop}`, text: letter(`I hope all is well at ${row.shop}. By our records ${owes} is still open for copies of our books you have sold${row.since ? `, the oldest from ${longDay(row.since)}` : ""}. Could you let us know when we can expect it? If it is already on its way, thank you, and please ignore this.`, "With thanks,") };
    const titles = [...new Set(row.titles)];
    return { sub: `${copiesOf(row.copies)} there${row.quietFor === null ? "" : `, and no news for ${plural(row.quietFor, "day")}`}${owes ? `. Owes ${owes}` : ""}`, title: `Check in with ${row.shop}`, text: letter(`I hope all is well at ${row.shop}. By our records you have ${copiesOf(row.copies)} of ${titles.length > 4 ? "our books" : listOf(titles)} with you. Could you tell us how many have sold, and whether you would like more?`, "With thanks,") };
  };
  async function shops(input) {
    const { books, unread } = await facts();
    const rows = shopRows(books, { today: today(), remind: numbers.remind, only: (input.only || []).map((s) => s.toLowerCase()) }).slice(0, MAX_ROWS);
    const words = rows.map(shopWords);
    return {
      title: "Shops to write to", rows: rows.map((r, i) => ({ id: r.shop, title: r.shop, sub: words[i].sub })),
      basis: (rows.length ? `Shops that have owed for ${numbers.remind} days or more, or have copies and haven't been in touch for two months.` : "No shop owes you for long, and none has gone quiet.") + missing(unread),
      requests: [], texts: words.slice(0, MAX_DRAFTS).map(({ title, text: t }) => ({ title, text: t })),
    };
  }

  async function month(input) {
    const day = today(), last = new Date(`${day.slice(0, 7)}-01T12:00:00Z`);
    last.setUTCDate(0);
    const which = input.month || last.toISOString().slice(0, 7);
    if (which > day.slice(0, 7)) refuse("That month hasn't started yet.");
    const [snap, state, { books, unread }] = await Promise.all([
      db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select(...ORDER_FIELDS.slice(0, 6)).get(), linkState(), facts(),
    ]);
    const unsent = snap.docs.map((d) => d.data()).filter((o) => clearedToShip(o) && o.isTest !== true && !DONE.includes(o.fulfillmentStatus) && !["completed", "cancelled"].includes(o.status)
      && Number.isFinite(Date.parse(o.createdAt || "")) && shopDate(new Date(Date.parse(o.createdAt))).slice(0, 7) <= which).length;
    const pending = Number(state.pendingImport?.count) || 0;
    const owing = shopRows(books, { today: day, remind: numbers.remind }).filter((r) => r.late);
    const rows = [
      ...(which === day.slice(0, 7) ? [{ id: "running", title: `${monthName(which)} isn't over yet`, sub: "Sales can still come in until its last day" }] : []),
      ...(pending ? [{ id: "pending", title: `${plural(pending, "website order")} to add to the inventory app`, sub: "It adds them by itself when you open it" }] : []),
      ...(unsent ? [{ id: "unsent", title: `${plural(unsent, "paid order")} from then not sent yet`, sub: "Get them out, or mark them sent" }] : []),
      ...(owing.length ? [{ id: "owing", title: `${plural(owing.length, "shop still owes", "shops still owe")} you`, sub: listOf(owing.slice(0, 3).map((r) => r.shop)) + (owing.length > 3 ? ` and ${owing.length - 3} more` : "") }] : []),
      ...(state.app?.todo?.items || []).filter((i) => i?.title && Number(i.count) !== 0).slice(0, 10).map((i, n) => ({ id: `todo-${n}`, title: label(i.title, 200), sub: "In the inventory app" })),
    ];
    return {
      title: `Month end, ${monthName(which)}`, rows,
      basis: (rows.length ? "What is still open before you close the month." : "Nothing is missing. You can close the month.") + missing(unread),
      requests: [{ action: "inventory.request", what: "month", note: `Check and close ${monthName(which)}, then look over the author statements.` }],
      texts: owing.slice(0, MAX_DRAFTS).map(shopWords).map(({ title, text: t }) => ({ title, text: t })), month: which,
      ...(unsent ? { next: { label: unsent === 1 ? "Get that order out" : "Get those orders out", job: { job: "send" } } } : {}),
    };
  }

  async function match(input) {
    const [state, books, appBooks] = await Promise.all([linkState(), shopBooks(), catalog()]);
    const all = differences({ state, books, appBooks, at: now().getTime() });
    const side = input.side || "inventory", byId = new Map(books);
    const details = all.filter((d) => d.kind === "detail");
    const fixes = details.flatMap((d) => { const fix = fixFor(d.diff, side, byId.get(d.diff.bookId)); return fix ? [{ ...fix, row: d.id }] : []; });
    return {
      title: all.length ? `${plural(all.length, "thing doesn't", "things don't")} match` : "Everything matches", rows: all.slice(0, MAX_ROWS).map(({ id, title, sub }) => ({ id, title, sub })),
      basis: all.length ? "Compared: stock, prices, names, authors, ISBNs and orders of every matched book." : "Stock, prices, names, authors, ISBNs and orders agree in both apps.",
      ...(details.length ? { choice: { value: side, options: [["inventory", "Use inventory's"], ["website", "Use the website's"]] } } : {}),
      requests: fixes, texts: [],
      links: [...(all.length ? [{ label: all.some((d) => d.kind === "stock") ? "Settle the stock" : "Leave some as they are", tab: "inventory/link" }] : []), ...(all.some((d) => d.kind === "orders") ? [{ label: "Open inventory", app: true }] : [])],
    };
  }

  const MAKE = { ...dayJobs({ db, now, refuse, text, plural, copiesOf, listOf, letter, longDay, isDay: (v) => !!dayOf(v), shopBooks, linkState }), restock, orders, fair, fair_back: fairBack, check, ahead, new_book: newBook, shops, month, match, tidy: tidyPages };
  return {
    async build(raw) {
      const input = tidy(raw);
      const plan = await MAKE[input.job](input);
      const about = input.fair || input.title || plan.month || plan.about || "";
      delete plan.about;
      return { job: input.job, key: `${input.job}${about ? `|${about.toLowerCase()}` : ""}`.slice(0, 200), edit: "", links: [], ...plan, input };
    },
  };
}

/**
 * The plan with its parts prepared. deps: { jobs, propose(request, job) → change, replace(key) → ids let go }. A part that
 * is refused is named in `notes` and never stops the others.
 */
async function planJob(raw, { jobs, propose, replace = async () => [] }) {
  const { requests, month: _month, keeps, ...plan } = await jobs.build(raw);
  const replaced = keeps ? [] : await replace(plan.key);
  const changes = [], notes = [];
  for (const request of requests.slice(0, MAX_STEPS)) {
    const { row, ...change } = request;
    try {
      changes.push(await propose(change, { key: plan.key, title: plan.title }));
      // A row that is one of the parts is shown once, as that part.
      if (row) plan.rows = plan.rows.map((r) => (r.id === row ? { ...r, part: true } : r));
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      notes.push(err.message);
    }
  }
  if (requests.length > MAX_STEPS) notes.push(`${requests.length - MAX_STEPS} more after these. Ask again once they are answered.`);
  return { plan: { ...plan, changeIds: changes.map((c) => c.id), replaced, notes: [...new Set(notes)] }, changes };
}

/** The plan in words, for the record and for the AI. */
const planWords = (plan) => [`${plan.title}. ${plan.basis}`, ...plan.rows.map((r) => `- ${r.title}${r.copies === undefined || r.copies === null ? "" : `, ${copiesOf(r.copies)}`}: ${r.sub}`), ...plan.notes].join("\n");

module.exports = { createJobs, planJob, planWords, JOBS, AI_JOBS, WITH_BUTTONS };
