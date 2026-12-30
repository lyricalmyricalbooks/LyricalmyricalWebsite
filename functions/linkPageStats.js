// The link page (/links, Promote › Link page): how many people opened it and what they tapped. Plain counts by the shop's
// own (Toronto) day, nothing about who.
//
//   linkPageStats/{YYYY-MM-DD}   { day, visits, taps, cards: { <card id>: taps }, books: { <book id>: taps } }, written and read only here
//
// Orders are the shop's own records, which the admin already has: admin/linkpage/linkPageResults.ts adds those.
"use strict";
const { LINK_RESULT_DAYS, cleanLinkPage, isLinkCardId } = require("./shared/linkPage");
const { shopDate } = require("./shared/preorder");

const DAY = 86_400_000;
const isBookId = (id) => typeof id === "string" && /^[A-Za-z0-9][\w-]{0,119}$/.test(id);
const ROBOT = /bot\b|bot\/|crawl|spider|slurp|preview|externalhit|facebookcatalog|embedly|headless|lighthouse|monitor|curl|wget|python/i;

function linkPageStats({ db, requireAdmin, hitLimit, LIMITS, increment, now = () => Date.now(), log = console }) {
  const days = () => db.collection("linkPageStats");
  /** Public. Always answers 200, so a count that fails never shows as an error in a shopper's browser. */
  async function hit(req, res) {
    res.set("Cache-Control", "private, no-store");
    const done = (counted) => res.status(200).json({ ok: true, counted });
    const agent = String(req.headers?.["user-agent"] || ""), { kind, card, book } = req.body || {};
    if (ROBOT.test(agent) || !(kind === "visit" || (kind === "tap" && isLinkCardId(card)))) return done(false);
    try {
      if (!(await hitLimit(db, "linkPage", req, LIMITS.linkPage))) return done(false);
      // Only while the page is on, and only cards that are on it, so nobody can fill the record with made-up names.
      const page = cleanLinkPage((await db.collection("settings").doc("website").get()).data()?.linkPage);
      const tapped = kind === "tap" ? page.cards.find((c) => c.id === card) : null;
      if (!page.on || (kind === "tap" && !tapped)) return done(false);
      const known = tapped?.kind === "products" && isBookId(book) && (await db.collection("books").doc(book).get()).exists;
      const day = shopDate(new Date(now()));
      await days().doc(day).set({ day, ...(kind === "visit" ? { visits: increment(1) } : { taps: increment(1), cards: { [card]: increment(1) }, ...(known ? { books: { [book]: increment(1) } } : {}) }) }, { merge: true });
      return done(true);
    } catch (error) {
      log.error(`A link page ${kind} wasn't counted: ${error?.message || error}`);
      return done(false);
    }
  }
  /** The owner's last four weeks. */
  async function results(req, res) {
    if (!(await requireAdmin(req, res))) return;
    try {
      const first = shopDate(new Date(now() - (LINK_RESULT_DAYS - 1) * DAY));
      const snap = await days().where("day", ">=", first).limit(LINK_RESULT_DAYS + 2).get();
      res.status(200).json({ ok: true, days: snap.docs.map((d) => d.data()).map(({ day, visits = 0, taps = 0, cards = {}, books = {} }) => ({ day, visits, taps, cards, books })) });
    } catch (error) {
      log.error("The link page's numbers couldn't be read:", error?.message || error);
      res.status(500).json({ error: "These numbers couldn't be loaded. Please try again." });
    }
  }
  return { hit, results };
}

module.exports = { linkPageStats };
