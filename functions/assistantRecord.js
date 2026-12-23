// The Assistant's record: one entry for everything it was asked and did, in `assistantRecord/{id}`, for the owner to look
// back on. What each look-up answered is kept beside it in `assistantLooks/{id}` for a month, so an answer the owner marks
// wrong can be asked again exactly as it was (assistantPractice.js). No rule in firestore.rules: server only.
// Emails, phone numbers and addresses the owner typed are taken out before anything is written. Look-ups never hold any.
//
//   { at, kind: "question"|"request"|"reply"|"practice", from: "website"|"inventory", words, say, looked: [plain names],
//     changeIds, ai, costMicros, wrong?: { at, wanted }, did?: what the inventory app prepared, as it wrote it down }
const { withoutDetails } = require("./assistantReply");

const RECORDS = "assistantRecord";
const LOOKS = "assistantLooks";
const LOOKS_DAYS = 30;
const MAX_LOOKS_CHARS = 700000; // a Firestore document holds 1 MB
const PAGE = 30;
const SEARCH_BACK = 400;

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const clean = (value, max) => withoutDetails(text(value, max));
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(String(value || ""));

function createRecord({ db, now = () => new Date() }) {
  const ref = (id) => db.collection(RECORDS).doc(id);
  const view = (id, r) => ({
    id, at: r.at, kind: r.kind, from: r.from, words: r.words, say: r.say, looked: r.looked || [], changeIds: r.changeIds || [],
    ai: r.ai || "", costMicros: r.costMicros || 0, wrong: r.wrong || null, did: r.did || [],
  });

  /** Writes one entry. A record that can't be written never costs the owner their answer: "" comes back instead. */
  async function keep(entry, looks = null) {
    try {
      const at = now().toISOString();
      const doc = db.collection(RECORDS).doc();
      await doc.set({
        at, kind: entry.kind, from: entry.from || "website", words: clean(entry.words, 1500), say: clean(entry.say, 4000),
        looked: entry.looked || [], changeIds: entry.changeIds || [], ai: entry.ai || "", costMicros: Math.round(entry.costMicros || 0),
      });
      if (looks) {
        const kept = JSON.stringify(looks.results);
        await db.collection(LOOKS).doc(doc.id).set({
          at, keep: false, history: (looks.history || []).map((turn) => ({ role: turn.role, text: clean(turn.text, 2000) })),
          ...(looks.given ? { given: looks.given } : {}),
          results: kept.length <= MAX_LOOKS_CHARS ? kept : "[]",
        });
      }
      return doc.id;
    } catch (err) {
      console.warn("assistantRecord: could not write an entry:", err?.message || err);
      return "";
    }
  }

  /** A plan whose numbers the owner changed: its entry now says what it became. "" when there is no such entry. */
  async function amend(id, { say, changeIds }) {
    if (!isId(id) || !(await ref(id).get()).exists) return "";
    await ref(id).set({ say: clean(say, 4000), changeIds }, { merge: true });
    return id;
  }

  /**
   * One entry from the inventory app, under that app's own key, so telling it again only updates it. Its words are cut to
   * size and cleaned like any other; nothing in it is ever acted on.
   */
  async function keepFromInventory(entry) {
    const key = String(entry?.key || "");
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(key) || !["question", "request", "practice"].includes(entry.kind)) return "";
    const id = `inv-${key}`;
    const some = (list, max) => (Array.isArray(list) ? list.slice(0, max) : []);
    const did = some(entry.did, 10).map((d) => ({
      summary: clean(d?.summary, 200), status: ["done", "undone", "no", "waiting"].includes(d?.status) ? d.status : "waiting", answeredAt: text(d?.answeredAt, 30),
      rows: some(d?.rows, 20).map((r) => ({ label: clean(r?.label, 120), from: clean(r?.from, 300), to: clean(r?.to, 300) })),
    })).filter((d) => d.summary);
    const said = Date.parse(entry.at);
    const at = new Date(Number.isFinite(said) ? Math.min(said, now().getTime()) : now().getTime()).toISOString();
    await ref(id).set({
      at, kind: entry.kind, from: "inventory", words: clean(entry.words, 1500), say: clean(entry.say, 4000), looked: some(entry.looked, 8).map((l) => clean(l, 60)).filter(Boolean),
      changeIds: [], ai: clean(entry.ai, 40), costMicros: Math.max(0, Math.round(Number(entry.costMicros) || 0)), did,
      // Marked wrong, or taken back, over there. It is that app's practice question, so nothing is learnt from it here.
      wrong: entry.kind === "question" && clean(entry.wrong?.wanted, 500) ? { at: text(entry.wrong.at, 30), wanted: clean(entry.wrong.wanted, 500) } : null,
    }, { merge: true });
    return id;
  }

  async function read(id) {
    if (!isId(id)) return null;
    const snap = await ref(id).get();
    return snap.exists ? view(id, snap.data()) : null;
  }
  async function looksOf(id) {
    const snap = await db.collection(LOOKS).doc(id).get();
    if (!snap.exists) return null;
    const { at, history, results, given = null } = snap.data();
    return { at, given, history: history || [], results: JSON.parse(results || "[]") };
  }

  /** Newest first. `words` searches the last few hundred entries; `before` = the last entry's time, for the next page. */
  async function list({ words = "", kind = "", before = "" } = {}) {
    const needle = text(words, 100).toLowerCase();
    const looking = !!(needle || kind);
    let query = db.collection(RECORDS).orderBy("at", "desc");
    if (before) query = query.startAfter(text(before, 40));
    const snap = await query.limit(looking ? SEARCH_BACK : PAGE + 1).get();
    const all = snap.docs.map((d) => view(d.id, d.data()));
    const found = all.filter((r) => (!kind || r.kind === kind || (kind === "wrong" && r.wrong)) && (!needle || `${r.words}\n${r.say}\n${JSON.stringify(r.did)}`.toLowerCase().includes(needle)));
    return { entries: found.slice(0, PAGE), more: found.length > PAGE };
  }

  async function markWrong(id, wanted) {
    await ref(id).set({ wrong: { at: now().toISOString(), wanted } }, { merge: true });
    await db.collection(LOOKS).doc(id).set({ keep: true }, { merge: true });
  }
  async function unmark(id) {
    await ref(id).set({ wrong: null }, { merge: true });
    await db.collection(LOOKS).doc(id).set({ keep: false }, { merge: true });
  }

  /** Forgets what month-old look-ups answered, apart from the ones a practice question is made of. */
  /**
   * Forgets look-ups older than a month, once a day (09:00-09:20 UTC; `anyTime` for a tidy-up asked for now). The
   * practice calls it every 15 minutes, and the look-ups a correction keeps come back in every query, so tidying each
   * time read the same documents 96 times a day. The window is wider than 15 minutes so a late turn still lands in it.
   */
  async function prune({ anyTime = false } = {}) {
    const at = now();
    if (!anyTime && !(at.getUTCHours() === 9 && at.getUTCMinutes() < 20)) return;
    const old = new Date(at.getTime() - LOOKS_DAYS * 86400000).toISOString();
    const snap = await db.collection(LOOKS).where("at", "<", old).limit(150).get();
    await Promise.all(snap.docs.filter((d) => !d.data().keep).map((d) => db.collection(LOOKS).doc(d.id).delete()));
  }

  return { keep, amend, keepFromInventory, read, looksOf, list, markWrong, unmark, prune };
}

module.exports = { createRecord, clean };
