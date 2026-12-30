// Launches (Promote › Launches): readers join a list for a book that isn't on sale yet, some of them can buy it first, and
// everyone on the list hears when it is out. A launch is a Coming soon book; its list is the book page's own sign-ups
// (`stockAlerts`, BackInStockForm.tsx), so everyone who signed up before this page existed is already here.
//
//   launches/{bookId}                 { bookId, title, plan (earlyAccess.js), launchedAt, waited, early, firstDay, reminder }
//   launchPeople/{bookId}__{hash}     { bookId, email, joinedAt, launch, remind }: who was waiting when it went on sale.
//                                     Sign-ups are deleted as each "Out now" email goes, so they are kept here first.
//                                     `launch` is that release's own time: a book launched twice never mixes its lists.
//   launchGuests                      who can buy early (earlyAccess.js).
// All three are the server's alone; privacy export and erase cover the people.
//
// Nothing opens by itself: early buying, going on sale and the one reminder each wait for the owner's press. The press only
// writes what was decided; the `onLaunchWritten` trigger sends the emails, and backInStockSweep (every 15 minutes) finishes any the
// day's allowance (emailThrottle.js `launchMail`) held back.
"use strict";
const crypto = require("node:crypto");
const { CUSTOMER_FIELDS, readersFrom } = require("./bestReaders");
const { EMAIL, GUESTS, ID, MAX_GUESTS, PLANS, cleanPlan, copiesOf, earlyAction, earlyBuyers, earlyOf, guestId, lower, orderCounts, passFor, usualKeep } = require("./earlyAccess");
const { DAY, RESULT_FIELDS, resultsOf, startOf, stillWaiting } = require("./launchResults");
const { purchaseProblem } = require("./paymentGuards");
const { readStockPools } = require("./stockPools");
const { releaseDateOf, shopDate } = require("./shared/preorder");

const PEOPLE = "launchPeople";
const MAX_PEOPLE = 5000;
const MAX_ORDERS = 20000;
const MAX_PAST = 24;
const WEEKS = 4;
const REMIND_DAYS = 60; // a list of thousands takes weeks at the day's allowance
const PRESS_MS = 5 * 60000; // longer than the function may run
const STUCK_MS = 15 * 60000;
const SEND_BATCH = 5;

const TEAM = "Warmly,\nThe Lyricalmyrical Team";
const LAUNCH_TEMPLATES = {
  launch_joined: {
    subject: "You're on the list for {{item_title}}",
    body: "{{items_table}}\n\n{{item_title}} comes out {{launch_date}}. We'll write to you when it does.",
    buttonText: "See the book", signoff: TEAM, enabled: true,
  },
  launch_early: {
    subject: "You can buy {{item_title}} first",
    body: "{{items_table}}\n\nHi {{customer_name}},\n\n{{item_title}} is yours to buy today, before it opens to everyone.",
    buttonText: "Buy it now", signoff: TEAM, enabled: true,
  },
  launch_out: {
    subject: "Out now: {{item_title}}",
    body: "{{items_table}}\n\nYou asked us to tell you about {{item_title}}. You can buy it now.",
    buttonText: "See the book", signoff: TEAM, enabled: true,
  },
  launch_reminder: {
    subject: "{{item_title}} is out",
    body: "{{items_table}}\n\nYou asked us about {{item_title}} before it came out. There are still copies if you'd like one.",
    buttonText: "See the book", signoff: TEAM, enabled: true,
  },
};

const isoOf = v => (v && typeof v.toMillis === "function" ? new Date(v.toMillis()).toISOString() : String(v || ""));
const titleOf = book => String(book?.title || "").slice(0, 200);
const authorOf = book => String(book?.subtitle || "").trim() || String(book?.authorName || "").trim();
const photoOf = book => (Array.isArray(book?.photos) ? book.photos : []).find(p => p && p.hidden !== true && p.url && p.type !== "video")?.url || "";
const live = book => !!book && book.isTest !== true && (!book.status || book.status === "published");

/** "on January 29", or "soon" while there is no date. Pure. */
function launchWhen(book) {
  const date = releaseDateOf(book);
  if (!date) return "soon";
  return `on ${new Intl.DateTimeFormat("en-CA", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`))}`;
}

/** How many joined in each of the last four weeks, this week last: [{ from, n }]. Pure. */
function joinedByWeek(dates, now) {
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({ from: new Date(now - (WEEKS - i) * 7 * DAY).toISOString(), n: 0 }));
  for (const date of dates) {
    const ago = now - Date.parse(date);
    if (ago >= 0 && ago < WEEKS * 7 * DAY) weeks[WEEKS - 1 - Math.floor(ago / (7 * DAY))].n += 1;
  }
  return weeks;
}

/** One row per person, however many times they signed up: [{ email, joinedAt }], newest first. Pure. */
function peopleOf(rows) {
  const people = new Map();
  for (const r of rows) {
    const email = lower(r.email), joinedAt = isoOf(r.joinedAt || r.createdAt);
    if (email && (!people.has(email) || joinedAt < people.get(email))) people.set(email, joinedAt);
  }
  return [...people].map(([email, joinedAt]) => ({ email, joinedAt })).sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
}

/**
 * deps: { db, requireAdmin, optOutId, signingKey(), siteLink, escapeHtml, loadNotificationSettings, compileEmailTemplate,
 *         sendEmail, claimEmailSend, footerAddress, unsubscribeToken, purposeToken, purposeTokenMatches, runInBatches,
 *         identityOf(req), allowed(req) }
 */
function launchDesk(deps) {
  const { db, optOutId, signingKey, siteLink, escapeHtml, claimEmailSend, runInBatches, now = Date.now } = deps;
  const bookRef = id => db.collection("books").doc(id);
  const launchRef = id => db.collection(PLANS).doc(id);
  const gone = { error: "This book isn't in your shop any more." };

  // ------------------------------------------------------------ the lists

  // The time a sign-up really reached the shop: the browser's own `createdAt` could say anything, and "the first 20 to join" goes by it.
  const alertRow = doc => ({ ...doc.data(), joinedAt: isoOf(doc.createTime) || isoOf(doc.data().createdAt) });
  const isWaiting = row => row.status === "waiting" || row.status === "sending";
  async function waiting(bookId = "") {
    const all = db.collection("stockAlerts");
    const snap = await (bookId ? all.where("bookId", "==", bookId) : all).limit(MAX_PEOPLE).get();
    return snap.docs.map(alertRow).filter(isWaiting);
  }
  const launchPeople = async (bookId, launchedAt) => (await db.collection(PEOPLE).where("bookId", "==", bookId).limit(MAX_PEOPLE).get()).docs.map(d => d.data()).filter(p => p.launch === launchedAt);
  const ordersSince = async from => (await db.collection("orders").where("createdAt", ">=", new Date(from).toISOString()).select(...RESULT_FIELDS).limit(MAX_ORDERS).get()).docs.map(d => d.data());
  const readers = async () => readersFrom((await db.collection("orders").select(...CUSTOMER_FIELDS).limit(MAX_ORDERS).get()).docs.map(d => d.data()), now());
  const subscribers = async () => new Set((await db.collection("newsletter").select("status").limit(MAX_ORDERS).get()).docs.filter(d => d.data().status !== "pending").map(d => lower(d.id)));
  // Map hash -> when they unsubscribed.
  const optedOut = async () => new Map((await db.collection("marketing-optout").select("at").limit(MAX_ORDERS).get()).docs.map(d => [d.id, Date.parse(d.data().at || "") || Infinity]));
  // Someone who unsubscribed and later asked about this very book wants to hear about it.
  const leftSince = (out, email, joinedAt) => { const at = out.get(optOutId(email)); return at !== undefined && !(Date.parse(joinedAt || "") > at); };

  // ------------------------------------------------------------ the emails

  const unsubscribeLine = (email, key, address) => `<p style="margin-top:28px;font-size:11px;color:#888;">${address ? `${escapeHtml(address)}<br/>` : ""}Don't want emails like this? <a href="${escapeHtml(siteLink(`/track?unsubscribe=1&e=${encodeURIComponent(lower(email))}&t=${deps.unsubscribeToken(lower(email), key)}`))}">Unsubscribe</a>.</p>`;
  const leaveLine = (bookId, email, key) => `<p style="margin-top:28px;font-size:11px;color:#888;">You asked to hear about this book. <a href="${escapeHtml(siteLink(`/track?leave=${encodeURIComponent(bookId)}&e=${encodeURIComponent(lower(email))}&t=${deps.purposeToken(email, key, `launch-leave:${bookId}`)}`))}">Leave the list</a>.</p>`;

  function mailValues(book, bookId, { name = "", pass = "" } = {}) {
    const title = titleOf(book), photo = photoOf(book);
    const url = siteLink(`/books/${encodeURIComponent(book.slug || bookId)}${pass ? `?early=${encodeURIComponent(pass)}` : ""}`);
    return {
      customer_name: String(name).trim().split(/\s+/)[0] || "there", item_title: title, launch_date: launchWhen(book), button_url: url,
      items_table: /^https:\/\//.test(photo) ? `<a href="${escapeHtml(url)}"><img src="${escapeHtml(photo)}" alt="${escapeHtml(title)}" width="180" style="display:block;width:180px;max-width:60%;height:auto;border:0;"/></a>` : "",
    };
  }
  const shopAddress = async () => deps.footerAddress((await db.collection("settings").doc("website").get()).data()?.location);

  /** "Out now", for sendRestockAlerts (index.js), which owns the sign-ups: { subject, html }. */
  const outMail = (settings, book, bookId, email, key) => deps.compileEmailTemplate("launch_out", settings, mailValues(book, bookId), unsubscribeLine(email, key, ""));

  /**
   * Someone joined a Coming soon book's list. Claimed on the sign-up itself before it goes, so a repeated trigger never writes
   * twice; past the allowance they simply get no email (the page already said they're on the list).
   */
  async function onSignup(ref) {
    const at = new Date(now()).toISOString();
    const snap = await ref.get(), alert = snap.exists ? snap.data() : null;
    const bookId = String(alert?.bookId || ""), email = lower(alert?.email);
    if (!alert || alert.status !== "waiting" || alert.joinedMailAt || !EMAIL.test(email) || !ID.test(bookId)) return false;
    const found = await bookRef(bookId).get(), book = found.exists ? found.data() : null;
    if (!live(book) || book.comingSoon !== true) return false;
    const settings = await deps.loadNotificationSettings();
    if (settings.launch_joined?.enabled === false) return false;
    const mine = await db.runTransaction(async tx => {
      const cur = await tx.get(ref);
      if (!cur.exists || cur.data().joinedMailAt) return false;
      tx.update(ref, { joinedMailAt: at });
      return true;
    });
    if (!mine || !(await claimEmailSend(db, "launchJoined", email, { failOpen: false }))) return false;
    const compiled = deps.compileEmailTemplate("launch_joined", settings, mailValues(book, bookId), leaveLine(bookId, email, await signingKey()));
    await deps.sendEmail({ queue: "launchJoined", to: email, subject: compiled.subject, html: compiled.html });
    return true;
  }

  /**
   * Sends to the rows still waiting, a few at a time. Claimed on the row first, so nobody is written to twice; past the hour's
   * or the day's allowance the rest wait for the next sweep. `field` is where the row keeps where its email stands.
   */
  async function sendRows(rows, field, { deadline, enabled, build }) {
    let sent = 0, full = false;
    await runInBatches(rows, SEND_BATCH, async row => {
      if (full) return;
      const mine = await db.runTransaction(async tx => {
        const cur = await tx.get(row.ref), d = cur.exists ? cur.data() : null;
        if (!d || !(d[field] === "waiting" || (d[field] === "sending" && !(Date.parse(d[`${field}At`] || "") > now() - STUCK_MS)))) return false;
        tx.update(row.ref, { [field]: enabled ? "sending" : "off", [`${field}At`]: new Date(now()).toISOString() });
        return enabled;
      });
      if (!mine) return;
      const mail = await build(row.data());
      if (!mail) { await row.ref.update({ [field]: "none" }); return; }
      if (!(await claimEmailSend(db, "launchMail", "", { failOpen: false }))) { full = true; await row.ref.update({ [field]: "waiting" }); return; }
      try { await deps.sendEmail({ queue: "launchMail", ...mail }); } catch (err) {
        // Both senders down: the retry queue has it, so it counts as sent. Anything else waits for the next sweep.
        if (!err?.queued) { console.error("Launch email failed:", err.message); await row.ref.update({ [field]: "waiting" }); return; }
      }
      await row.ref.update({ [field]: "sent" });
      sent += 1;
    }, { deadline });
    return sent;
  }
  const rowsWaiting = async (coll, bookId, field) => (await db.collection(coll).where("bookId", "==", bookId).where(field, "in", ["waiting", "sending"]).limit(MAX_PEOPLE).get()).docs;

  /** "You can buy it first", to everyone let in who hasn't had it yet. */
  async function sendInvites(bookId, deadline) {
    const found = await bookRef(bookId).get(), book = found.exists ? found.data() : null, early = earlyOf(book);
    if (!early) return 0;
    const rows = (await rowsWaiting(GUESTS, bookId, "mail")).filter(d => d.data().round === early.round);
    if (!rows.length) return 0;
    const [settings, key, address, out] = [await deps.loadNotificationSettings(), await signingKey(), await shopAddress(), await optedOut()];
    return sendRows(rows, "mail", { deadline, enabled: settings.launch_early?.enabled !== false, build: guest => {
      if (leftSince(out, guest.email, guest.joinedAt)) return null;
      const compiled = deps.compileEmailTemplate("launch_early", settings, mailValues(book, bookId, { name: guest.name, pass: passFor(key, bookId, early.round, optOutId(guest.email)) }), unsubscribeLine(guest.email, key, address));
      return { to: guest.email, subject: compiled.subject, html: compiled.html };
    } });
  }

  /** Who joined this launch's list, hasn't bought and may still be written to: [{ email, joinedAt }]. */
  async function remindable(record, bookId) {
    const [people, orders, out] = await Promise.all([launchPeople(bookId, record.launchedAt), ordersSince(startOf(record.launchedAt, record.early)), optedOut()]);
    const still = new Set(stillWaiting({ bookId, launchedAt: record.launchedAt, early: record.early, list: people.map(p => p.email), orders }));
    return people.filter(p => still.has(lower(p.email)) && !leftSince(out, p.email, p.joinedAt));
  }

  /** The one reminder. Whoever bought since the press, or unsubscribed, is left out at the moment it would go. */
  async function sendReminders(bookId, deadline) {
    const [found, kept] = await Promise.all([bookRef(bookId).get(), launchRef(bookId).get()]);
    const book = found.exists ? found.data() : null, record = kept.exists ? kept.data() : null;
    if (!record?.reminder?.askedAt || !record.launchedAt) return 0;
    const rows = (await rowsWaiting(PEOPLE, bookId, "remind")).filter(d => d.data().launch === record.launchedAt);
    if (!rows.length) return 0;
    if (whyNoReminder(book)) { await Promise.all(rows.map(r => r.ref.update({ remind: "none" }))); return 0; }
    const [settings, key, address, still] = [await deps.loadNotificationSettings(), await signingKey(), await shopAddress(), new Set((await remindable(record, bookId)).map(p => lower(p.email)))];
    return sendRows(rows, "remind", { deadline, enabled: settings.launch_reminder?.enabled !== false, build: person => {
      if (!still.has(lower(person.email))) return null;
      const compiled = deps.compileEmailTemplate("launch_reminder", settings, mailValues(book, bookId), unsubscribeLine(person.email, key, address));
      return { to: person.email, subject: compiled.subject, html: compiled.html };
    } });
  }

  /** `onLaunchWritten`: the owner pressed "Open early buying" or "Send one reminder". */
  async function onWritten(bookId, before, after, deadline) {
    if (after?.plan?.open === true && before?.plan?.open !== true) await sendInvites(bookId, deadline);
    if (after?.reminder?.askedAt && after.reminder.askedAt !== before?.reminder?.askedAt) await sendReminders(bookId, deadline);
  }

  /** The hourly sweep: what the allowance held back. */
  async function finishMail(deadline) {
    const [open, asked] = await Promise.all([
      db.collection(PLANS).where("plan.open", "==", true).limit(50).get(),
      db.collection(PLANS).where("reminder.askedAt", ">=", new Date(now() - REMIND_DAYS * DAY).toISOString()).limit(50).get(),
    ]);
    let sent = 0;
    for (const d of open.docs) if (now() < deadline) sent += await sendInvites(d.id, deadline).catch(err => { console.error("Launch invitations:", err.message); return 0; });
    for (const d of asked.docs) if (now() < deadline) sent += await sendReminders(d.id, deadline).catch(err => { console.error("Launch reminders:", err.message); return 0; });
    return sent;
  }

  // ------------------------------------------------------------ going on sale

  /**
   * Keeps who was waiting when a book went on sale, however it happened (this page or the book editor), and tidies the early
   * buying that led to it. Safe to run twice for the same change. `at`: when the change was made.
   */
  async function recordRelease(bookId, book, at) {
    const launchedAt = new Date(at).toISOString();
    const people = peopleOf(await waiting(bookId));
    for (let i = 0; i < people.length; i += 400) {
      const batch = db.batch();
      for (const p of people.slice(i, i + 400)) batch.set(db.collection(PEOPLE).doc(`${bookId}__${optOutId(p.email)}`), { bookId, email: p.email, joinedAt: p.joinedAt, launch: launchedAt, remind: "" });
      await batch.commit();
    }
    const kept = (await launchRef(bookId).get()).data(), again = kept?.launchedAt === launchedAt;
    if (again) return kept;
    const plan = kept?.plan?.openedAt ? { ...kept.plan, picked: [], open: false } : null;
    const record = { bookId, title: titleOf(book), launchedAt, waited: people.length, firstDay: null, reminder: null, early: plan, plan: null };
    await launchRef(bookId).set(record);
    // The book editor's own switch leaves this behind; a later launch of the same book must start from nothing.
    if (book.early) await bookRef(bookId).update({ early: null });
    return record;
  }

  /** The same, unless this release (or a later one) is kept already. Its sign-ups must not be emailed, and so deleted, before it is. */
  async function ensureRelease(bookId, book, at) {
    const kept = (await launchRef(bookId).get()).data();
    if (!(Date.parse(kept?.launchedAt || "") >= at)) await recordRelease(bookId, book, at);
  }

  /** Who the "Out now" email leaves out: they bought it early already, or unsubscribed since they joined. */
  async function skipOut(bookId) {
    const record = (await launchRef(bookId).get()).data();
    const [bought, out] = await Promise.all([record?.early?.round ? earlyBuyers(db, bookId, record.early.round) : new Set(), optedOut()]);
    return (email, joinedAt) => bought.has(lower(email)) || leftSince(out, email, joinedAt);
  }

  // ------------------------------------------------------------ the page

  const row = (id, book) => ({ id, title: titleOf(book), author: authorOf(book), slug: String(book.slug || id), photo: photoOf(book) });
  const counted = people => { const mailed = people.filter(p => p.mail); return { mailed: mailed.length, others: people.length - mailed.length, names: people.slice(0, 5).map(p => p.name || p.email) }; };

  /** Everyone this choice lets in right now: [{ email, name, mail, joinedAt }]. `mail`: they asked for it, so we may write. */
  async function peopleFor({ who, first, picked }, bookId, given = {}) {
    const [list, all] = await Promise.all([given.list || waiting(bookId).then(peopleOf), given.readers || readers()]);
    const joined = new Map(list.map(p => [p.email, p.joinedAt]));
    let emails;
    if (who === "list" || who === "first") {
      const oldest = [...list].reverse().map(p => p.email);
      emails = who === "first" ? oldest.slice(0, first) : oldest;
    } else emails = who === "picked" ? picked || [] : [...all.values()].filter(r => r.best).sort((a, b) => b.spent - a.spent).map(r => r.email);
    const [may, out] = await Promise.all([subscribers(), optedOut()]);
    return emails.filter(e => EMAIL.test(e)).slice(0, MAX_GUESTS).map(email => {
      const joinedAt = joined.get(email) || "";
      return { email, name: all.get(email)?.name || "", joinedAt, mail: (!!joinedAt || may.has(email)) && !leftSince(out, email, joinedAt) };
    }).sort((a, b) => Number(b.mail) - Number(a.mail));
  }

  async function list() {
    const at = now();
    const [coming, past, alerts] = await Promise.all([
      db.collection("books").where("comingSoon", "==", true).limit(300).get(),
      db.collection(PLANS).orderBy("launchedAt", "desc").limit(MAX_PAST).get(),
      waiting(),
    ]);
    const soon = coming.docs.filter(d => d.data().isTest !== true && d.data().status !== "archived");
    const byBook = new Map();
    for (const a of alerts) byBook.set(a.bookId, [...(byBook.get(a.bookId) || []), a]);
    const plans = new Map(soon.length ? (await db.getAll(...soon.map(d => launchRef(d.id)))).map(d => [d.id, d.exists ? d.data().plan : null]) : []);
    const joined = [];
    const upcoming = soon.map(d => {
      const book = d.data(), people = peopleOf(byBook.get(d.id) || []), plan = plans.get(d.id), open = !!earlyOf(book);
      joined.push(...people.map(p => p.joinedAt));
      return {
        ...row(d.id, book), date: releaseDateOf(book), waiting: people.length, draft: !live(book), open,
        early: plan?.on ? { who: plan.who, people: plan.expected ? plan.expected.mailed + plan.expected.others : 0 } : null,
      };
    }).sort((a, b) => Number(b.open) - Number(a.open) || (a.date || "9").localeCompare(b.date || "9") || b.waiting - a.waiting);

    const soonIds = new Set(soon.map(d => d.id));
    const done = past.docs.filter(d => d.data().launchedAt && !soonIds.has(d.id)).map(d => ({ id: d.id, ...d.data() }));
    const books = done.length ? await db.getAll(...done.map(r => bookRef(r.id))) : [];
    const rows = done.map((r, i) => ({ record: r, book: books[i]?.exists ? books[i].data() : null })).filter(r => r.book && r.book.isTest !== true && r.book.status !== "archived");
    const took = await firstDays(rows.map(r => r.record), at);
    return {
      upcoming, weeks: joinedByWeek(joined, at),
      past: rows.map(({ record, book }) => ({ ...row(record.id, book), launchedAt: record.launchedAt, waited: record.waited, firstDay: took.get(record.id) ?? 0 })),
    };
  }

  /** What each past launch took on its first day. A finished day is counted once and kept; one still running reads its orders. */
  async function firstDays(rows, at) {
    const out = new Map(), open = [];
    for (const r of rows) if (r.firstDay != null) out.set(r.id, r.firstDay); else open.push(r);
    if (!open.length) return out;
    const orders = await ordersSince(Math.min(...open.map(r => startOf(r.launchedAt, r.early))));
    for (const r of open) {
      const { money, over } = resultsOf({ bookId: r.id, launchedAt: r.launchedAt, early: r.early, list: [], orders, now: at });
      out.set(r.id, money);
      if (over) await launchRef(r.id).set({ firstDay: money }, { merge: true });
    }
    return out;
  }

  /** What early buying is set to, who it lets in, and how it is going. */
  async function showEarly(id, book, plan, given) {
    const open = earlyOf(book), copies = copiesOf(book, await readStockPools({ get: r => r.get() }, db), id);
    const choice = { who: plan?.who || "best", first: plan?.first || 20, picked: plan?.picked || [], keep: plan?.keep ?? usualKeep(copies), max: plan?.max ?? 2 };
    const guests = plan?.openedAt ? (await db.collection(GUESTS).where("bookId", "==", id).limit(MAX_GUESTS).get()).docs.map(d => d.data()).filter(g => g.round === plan.round) : [];
    const ids = [...new Set(guests.flatMap(g => Object.keys(g.orders || {})))];
    const paid = new Set(ids.length ? (await db.getAll(...ids.map(o => db.collection("orders").doc(o)))).filter(d => d.exists && orderCounts(d.data())).map(d => d.id) : []);
    const buyers = guests.filter(g => Object.keys(g.orders || {}).some(o => paid.has(o)));
    const people = plan?.openedAt ? guests : await peopleFor(choice, id, given);
    return {
      ...choice, on: plan?.on === true, open: !!open, openedAt: plan?.openedAt || "", copies,
      reach: plan?.openedAt && plan.expected ? plan.expected : counted(people),
      sent: guests.filter(g => g.mail === "sent").length, left: guests.filter(g => g.mail === "waiting" || g.mail === "sending").length,
      bought: { people: buyers.length, onList: buyers.filter(g => given.list.some(p => p.email === lower(g.email))).length, copies: buyers.reduce((n, g) => n + Object.entries(g.orders).reduce((m, [o, q]) => m + (paid.has(o) ? Number(q) || 0 : 0), 0), 0) },
      emails: people.map(p => lower(p.email)),
    };
  }

  async function one(id) {
    const [found, kept] = await Promise.all([bookRef(id).get(), launchRef(id).get()]);
    if (!found.exists) return null;
    const book = found.data(), record = kept.exists ? kept.data() : null, upcoming = book.comingSoon === true;
    if (!upcoming && !record?.launchedAt) return null;
    const all = await readers();
    const rows = peopleOf(upcoming ? await waiting(id) : await launchPeople(id, record.launchedAt));
    const early = upcoming ? await showEarly(id, book, record?.plan, { list: rows, readers: all }) : null;
    const first = new Set(early?.on ? early.emails : []);
    const people = rows.map(p => ({ ...p, name: all.get(p.email)?.name || "", first: first.has(p.email) }));
    if (early) delete early.emails;
    const base = {
      ...row(id, book), upcoming, draft: !live(book), date: releaseDateOf(book), launchedAt: upcoming ? "" : record.launchedAt,
      weeks: joinedByWeek(people.map(p => p.joinedAt), now()), people, early, reminder: upcoming ? null : record.reminder || null, results: null,
    };
    if (upcoming) return base;
    const orders = await ordersSince(startOf(record.launchedAt, record.early));
    const left = copiesOf(book, await readStockPools({ get: r => r.get() }, db), id);
    const sending = record.reminder ? (await rowsWaiting(PEOPLE, id, "remind")).length : 0;
    return {
      ...base, noReminder: whyNoReminder(book), ...(record.reminder ? { reminder: { ...record.reminder, left: sending } } : {}),
      results: resultsOf({ bookId: id, launchedAt: record.launchedAt, early: record.early, list: rows.map(p => p.email), orders, now: now(), left }),
    };
  }

  // ------------------------------------------------------------ what the owner can press

  function whyNoReminder(book) {
    if (!live(book)) return "This book isn't on your website any more.";
    if (book.comingSoon === true) return "This book is marked as coming soon again.";
    if (copiesOf(book) === 0) return "There are no copies left to sell.";
    return "";
  }

  /** "Plan a launch" and "Change the date". */
  async function start(id, body) {
    const date = String(body.date || "");
    if (date && !releaseDateOf({ publishDate: date })) return { error: "Choose a full date, or leave it empty." };
    if (date && date <= shopDate(new Date(now()))) return { error: "Choose a date that is still to come." };
    return db.runTransaction(async tx => {
      const snap = await tx.get(bookRef(id));
      if (!snap.exists) return gone;
      const book = snap.data();
      if (book.comingSoon !== true && book.preorder === true) return { error: "Readers can already pre-order this book, so it can't be a coming book too." };
      if (book.comingSoon !== true && cleanPlan({}, { ...book, comingSoon: true }) === "Early buying doesn't work for gift cards.") return { error: "A gift card can't be a coming book." };
      tx.update(snap.ref, { publishDate: date, ...(book.comingSoon === true ? {} : { comingSoon: true, preorder: false, early: null }), updatedAt: new Date(now()).toISOString() });
      return { saved: true };
    });
  }

  /** The early buying switch and its sentence. Who gets in is settled once it has opened; the two numbers can still change. */
  async function savePlan(id, body) {
    return db.runTransaction(async tx => {
      const [bookSnap, planSnap] = await Promise.all([tx.get(bookRef(id)), tx.get(launchRef(id))]);
      if (!bookSnap.exists) return gone;
      const book = bookSnap.data(), before = (planSnap.exists && planSnap.data().plan) || null, open = earlyOf(book);
      const save = plan => tx.set(launchRef(id), { bookId: id, title: titleOf(book), plan }, { merge: true });
      if (body.on !== true) {
        if (before) save({ ...before, on: false, open: false });
        if (book.early) tx.update(bookSnap.ref, { early: null });
        return { saved: true };
      }
      const wanted = cleanPlan(body, book);
      if (typeof wanted === "string") return { error: wanted };
      const settled = before?.openedAt ? { who: before.who, first: before.first, picked: before.picked } : {};
      const plan = { expected: null, openedAt: "", open: false, ...before, ...wanted, ...settled, on: true, round: before?.round || crypto.randomBytes(9).toString("hex") };
      save({ ...plan, open: !!open });
      if (open) tx.update(bookSnap.ref, { early: { round: plan.round, keep: plan.keep, max: plan.max } });
      return { saved: true };
    });
  }

  /**
   * One press at a time for a launch. Both presses below fill a list before they switch anything on, so a second tab's press
   * arriving late would put people already written to back in line. A press that died is forgotten after PRESS_MS.
   */
  async function alone(id, work) {
    const free = await db.runTransaction(async tx => {
      const cur = await tx.get(launchRef(id));
      if (cur.exists && now() - (Number(cur.data().busyAt) || 0) < PRESS_MS) return false;
      if (cur.exists) tx.update(cur.ref, { busyAt: now() });
      return true;
    });
    if (!free) return { error: "This is already being done. Give it a moment." };
    try { return await work(); } finally { await launchRef(id).update({ busyAt: 0 }).catch(() => {}); }
  }

  /** "Open early buying": writes the guest list, then lets them in. The trigger sends each their own link. */
  async function openEarly(id) {
    const [bookSnap, planSnap] = await Promise.all([bookRef(id).get(), launchRef(id).get()]);
    if (!bookSnap.exists) return gone;
    const book = bookSnap.data(), plan = planSnap.exists ? planSnap.data().plan : null;
    if (!plan?.on) return { error: "Switch on early buying first." };
    if (typeof cleanPlan(plan, book) === "string") return { error: cleanPlan(plan, book) };
    if (earlyOf(book)) return { saved: true };
    if (!live(book)) return { error: "This book is still a draft. Publish it first, so readers have a page to buy it from." };
    if (purchaseProblem({ ...book, comingSoon: false }, "any")) return { error: "This book isn't on your website yet, so nobody could buy it." };
    const copies = copiesOf(book, await readStockPools({ get: r => r.get() }, db), id);
    if (copies !== null && copies <= plan.keep) return { error: copies === 0 ? "There are no copies in stock yet. Type how many you have in the book's Inventory first." : `You have ${copies} in stock and keep ${plan.keep} for everyone else, so there are none to buy early.` };
    if (!(await shopAddress())) return { error: "Add your shop's address in Settings, General first. An email like this has to show it." };
    // Opened before and closed again: the same people, nobody written to twice.
    if (!plan.openedAt) {
      const people = await peopleFor(plan, id);
      if (!people.length) return { error: "Nobody would be let in yet. Choose other readers." };
      for (let i = 0; i < people.length; i += 400) {
        const batch = db.batch();
        for (const p of people.slice(i, i + 400)) batch.set(db.collection(GUESTS).doc(guestId(id, optOutId(p.email))), { bookId: id, round: plan.round, email: p.email, name: String(p.name || "").slice(0, 120), joinedAt: p.joinedAt, mail: p.mail ? "waiting" : "none", orders: {} });
        await batch.commit();
      }
      plan.expected = counted(people);
    }
    return db.runTransaction(async tx => {
      const [b, l] = await Promise.all([tx.get(bookRef(id)), tx.get(launchRef(id))]);
      const fresh = l.exists ? l.data().plan : null;
      if (!b.exists || b.data().comingSoon !== true || !fresh?.on || fresh.round !== plan.round) return { error: "Something changed while this was opening. Look again and press it once more." };
      tx.update(b.ref, { early: { round: fresh.round, keep: fresh.keep, max: fresh.max } });
      tx.set(l.ref, { plan: { ...fresh, open: true, openedAt: fresh.openedAt || new Date(now()).toISOString(), expected: fresh.openedAt ? fresh.expected : plan.expected } }, { merge: true });
      return { saved: true };
    });
  }

  /** "Put it on sale": the book stops being a coming book. onBookRestocked keeps the list and sends "Out now". */
  async function release(id, body) {
    const pools = await readStockPools({ get: r => r.get() }, db);
    return db.runTransaction(async tx => {
      const snap = await tx.get(bookRef(id));
      if (!snap.exists) return gone;
      const book = snap.data(), copies = copiesOf(book, pools, id), date = releaseDateOf(book);
      if (book.comingSoon !== true) return { saved: true };
      if (!live(book)) return { error: "This book is still a draft. Publish it first." };
      if (body.preorder === true && date && date <= shopDate(new Date(now()))) return { error: "Pre-orders need a date that is still to come. Change the date first." };
      if (body.preorder !== true && copies === 0) return { error: "There are no copies in stock. Type how many you have in the book's Inventory, or take pre-orders." };
      tx.update(snap.ref, {
        comingSoon: false, early: null, updatedAt: new Date(now()).toISOString(),
        // Nothing in stock yet: orders are taken all the same, until the owner turns that off in the book's Inventory.
        ...(body.preorder === true ? { preorder: true, ...(copies === 0 ? { allowBackorder: true } : {}) } : {}),
      });
      return { saved: true };
    });
  }

  /** "Send one reminder": once per launch. */
  async function remind(id) {
    const [bookSnap, planSnap] = await Promise.all([bookRef(id).get(), launchRef(id).get()]);
    const record = planSnap.exists ? planSnap.data() : null;
    if (!bookSnap.exists || !record?.launchedAt) return gone;
    if (record.reminder) return { error: "The reminder for this launch has been sent already." };
    const no = whyNoReminder(bookSnap.data());
    if (no) return { error: no };
    if (!(await shopAddress())) return { error: "Add your shop's address in Settings, General first. An email like this has to show it." };
    const people = await remindable(record, id);
    if (!people.length) return { error: "Nobody is still waiting." };
    for (let i = 0; i < people.length; i += 400) {
      const batch = db.batch();
      for (const p of people.slice(i, i + 400)) batch.update(db.collection(PEOPLE).doc(`${id}__${optOutId(p.email)}`), { remind: "waiting" });
      await batch.commit();
    }
    return db.runTransaction(async tx => {
      const cur = await tx.get(launchRef(id));
      if (cur.data()?.reminder) return { error: "The reminder for this launch has been sent already." };
      tx.set(launchRef(id), { reminder: { askedAt: new Date(now()).toISOString(), expected: people.length } }, { merge: true });
      return { saved: true };
    });
  }

  /** Readers to pick from, by a few letters of their name or address. */
  async function find(body, bookId) {
    const q = lower(body.q).slice(0, 80);
    if (q.length < 2) return { people: [] };
    const all = await readers();
    for (const p of peopleOf(await waiting(bookId))) if (!all.has(p.email)) all.set(p.email, { email: p.email, name: "", spent: 0 });
    return { people: [...all.values()].filter(r => r.email.includes(q) || lower(r.name).includes(q)).sort((a, b) => b.spent - a.spent).slice(0, 8).map(r => ({ email: r.email, name: r.name })) };
  }

  async function handleLaunches(req, res) {
    if (!(await deps.requireAdmin(req, res))) return undefined;
    const body = req.body || {}, op = String(body.op || ""), id = typeof body.id === "string" ? body.id : "";
    try {
      if (op === "list") return res.status(200).json(await list());
      if (!ID.test(id)) return res.status(404).json(gone);
      const presses = { start: () => start(id, body), plan: () => savePlan(id, body), open: () => alone(id, () => openEarly(id)), release: () => release(id, body), remind: () => alone(id, () => remind(id)) };
      if (Object.hasOwn(presses, op)) {
        const done = await presses[op]();
        return res.status(done.error ? 400 : 200).json(done);
      }
      if (op === "find") return res.status(200).json(await find(body, id));
      if (op === "who") {
        const book = (await bookRef(id).get()).data(), wanted = cleanPlan(body, book);
        return res.status(200).json(typeof wanted === "string" ? { mailed: 0, others: 0, names: [] } : counted(await peopleFor(wanted, id)));
      }
      const found = op === "one" ? await one(id) : null;
      return found ? res.status(200).json(found) : res.status(404).json(gone);
    } catch (err) {
      console.error(`launches ${op} failed:`, err);
      return res.status(500).json({ error: "That didn't work. Please try again." });
    }
  }

  // ------------------------------------------------------------ the shopper's side

  const handleLaunchEarly = earlyAction({ db, key: signingKey, identityOf: deps.identityOf, allowed: deps.allowed, optOutId });

  /** "Leave the list", from the joining email: takes this address off this book's list. The answer never says whether it was on it. */
  async function handleLaunchLeave(req, res) {
    if (!(await deps.allowed(req))) return res.status(429).json({ error: "too_many" });
    const bookId = String(req.body?.bookId || ""), email = lower(req.body?.email);
    if (!ID.test(bookId) || !EMAIL.test(email) || !deps.purposeTokenMatches(email, String(req.body?.token || ""), await signingKey(), `launch-leave:${bookId}`)) return res.status(400).json({ error: "invalid_link" });
    try {
      const found = await db.collection("stockAlerts").where("email", "==", email).limit(200).get();
      for (const doc of found.docs) if (doc.data().bookId === bookId) await doc.ref.delete();
      // After it went on sale the list is kept in launchPeople, for the reminder; an invitation not sent yet stays unsent.
      await db.collection(PEOPLE).doc(`${bookId}__${optOutId(email)}`).delete();
      const guest = db.collection(GUESTS).doc(guestId(bookId, optOutId(email)));
      await db.runTransaction(async tx => { const cur = await tx.get(guest); if (cur.exists && cur.data().mail === "waiting") tx.update(guest, { mail: "none" }); });
      return res.status(200).json({ left: true });
    } catch (err) {
      console.error("launchLeave failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }

  return { handleLaunches, handleLaunchEarly, handleLaunchLeave, ensureRelease, finishMail, onSignup, onWritten, outMail, recordRelease, sendInvites, sendReminders, skipOut };
}

module.exports = { LAUNCH_TEMPLATES, PEOPLE, joinedByWeek, launchDesk, launchWhen, peopleOf };
