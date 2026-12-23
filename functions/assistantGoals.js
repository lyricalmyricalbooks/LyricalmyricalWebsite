// Jobs the Assistant keeps open until every step is done (docs/agent-notes/assistant.md › Jobs that stay open). One is
// opened, ticked or stopped by a prepared change like any other (assistantActions.js), so it needs the owner's yes and
// has an Undo; the owner's own ticks on the page are written straight away. The morning note says what comes next.
//
//   assistantGoals/{id} { key, kind: "fair" | "launch" | "own", title, status: "open" | "done" | "stopped", createdAt, closedAt, from, to,
//     pack: [{ id (inventory book), title, copies }], steps: [{ id, title, by ("" or a day), doneAt, do }], replaces }
//   do = { tab } an admin page | { app: true } the inventory app | { job } a bigger job | { ask } words for the chat | null
// No rule in firestore.rules: server only.
const { shopDate } = require("./shared/preorder");

const GOALS = "assistantGoals";
const MAX_STEPS = 8;
const MAX_OPEN = 20;
const LOOK_BACK = 60;
const SOON = 7; // days before a step is due that the morning note starts naming it
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(String(value || ""));
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** Small letters without accents, so Montreal finds Montréal. */
const plain = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const dayNumber = (day) => Math.round(Date.parse(`${day}T12:00:00Z`) / 86400000);
const isDay = (value) => { const at = new Date(`${value}T12:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value; };
/** A day so many days before or after another. */
const shift = (day, by) => new Date(Date.parse(`${day}T12:00:00Z`) + by * 86400000).toISOString().slice(0, 10);

/** What a fair needs, before and after, whatever the fair. `today` keeps a step from being due in the past. */
function fairSteps({ fair, from = "", to = "", today, packed }) {
  const last = to || from;
  const notPast = (day) => (day < today ? today : day);
  return [
    { title: "Pack the books", by: from ? notPast(shift(from, -1)) : "", do: { app: true } },
    { title: "Record what sold", by: last, do: { app: true } },
    ...(packed ? [{ title: "Count what came back", by: last ? shift(last, 2) : "", do: { job: { job: "fair_back", fair } } }] : []),
  ];
}

/** Steps are done in their own order: the first one not ticked is what comes next. */
const nextStep = (goal) => goal.steps.find((s) => !s.done && !s.doneAt) || null;
const view = (id, g) => ({ id, kind: g.kind, title: g.title, status: g.status, from: g.from || "", to: g.to || "", steps: g.steps.map(({ id: step, title, by, doneAt, do: act }) => ({ id: step, title, by: by || "", done: !!doneAt, do: act || null })) });
const byNext = (a, b) => (nextStep(a)?.by || "9999").localeCompare(nextStep(b)?.by || "9999");

/** The three prepared changes about such a job, for assistantActions.js. `refuse` throws the plain words the owner reads. */
function goalActions({ refuse }) {
  const readOpen = async (get, db) => (await get(db.collection(GOALS).where("status", "==", "open").limit(MAX_OPEN + 1))).docs.map((d) => ({ id: d.id, ...d.data() }));

  async function planOpen({ db, get, now }, request) {
    const title = text(request.title, 120);
    if (!title) refuse("Say what the job is.");
    const today = shopDate(now);
    const steps = (Array.isArray(request.steps) ? request.steps : []).slice(0, MAX_STEPS).map((s, i) => {
      const what = text(typeof s === "string" ? s : s?.what ?? s?.title, 160), by = text(s?.by, 10);
      if (!what) return null;
      if (by && !isDay(by)) refuse("Give each step's day as a real date.");
      if (by && by < today) refuse(`“${what}” would already be late. Give it a day from today on.`);
      const ask = text(s?.ask, 300);
      return { id: `s${i + 1}`, title: what, by, doneAt: "", do: s?.do || (ask ? { ask } : null) };
    }).filter(Boolean);
    if (!steps.length) refuse("Give the job at least one step.");
    // A fair's and a launch's come from code (assistantJobs.js): planned again, the newer one takes the older one's place.
    const fair = request.kind === "fair", planned = fair || request.kind === "launch", key = planned ? text(request.key, 200) : `own|${title.toLowerCase()}`;
    const open = await readOpen(get, db);
    if (!planned && open.some((g) => g.key === key)) refuse(`${title} is already open.`);
    if (open.length >= MAX_OPEN) refuse(`${MAX_OPEN} jobs are open already. Finish or stop one first.`);
    return { lines: [], make: { type: "goal", data: { key, kind: planned ? request.kind : "own", title, from: planned ? request.from || "" : "", to: planned ? request.to || "" : "", pack: fair ? request.pack || [] : [], steps } } };
  }

  async function planStep({ db, get }, request) {
    const snap = isId(request.jobId) ? await get(db.collection(GOALS).doc(request.jobId)) : null;
    if (!snap?.exists || snap.data().status !== "open") refuse("There's no such open job.");
    const goal = snap.data();
    if (request.stop === true) return { lines: [], make: { type: "goalStep", data: { goalId: request.jobId, title: goal.title, stop: true, done: [] } } };
    const wanted = (Array.isArray(request.done) ? request.done : []).map(String);
    const done = goal.steps.filter((s) => wanted.includes(s.id) && !s.doneAt).map(({ id, title }) => ({ id, title }));
    if (!done.length) refuse("That step is already done, or isn't one of its steps.");
    return { lines: [], make: { type: "goalStep", data: { goalId: request.jobId, title: goal.title, stop: false, done } } };
  }

  const gone = [{ product: "This job", label: "Job", reason: "It isn't there any more." }];
  return {
    actions: {
      "goal.open": { plan: planOpen, log: "settings", summary: (p) => (p.make.data.kind === "fair" ? `Keep ${p.make.data.title} open until it's counted` : `Keep this job open: ${p.make.data.title}`) },
      "goal.step": { plan: planStep, log: "settings", summary: (p) => (p.make.data.stop ? `Stop the job ${p.make.data.title}` : `Tick off ${p.make.data.done.map((s) => s.title.toLowerCase()).join(", ")}`) },
    },
    makers: {
      goal: {
        async apply({ db, tx, data, madeId, at }) {
          // The same fair planned and agreed again: the newer packing list takes the older one's place.
          const old = (await tx.get(db.collection(GOALS).where("status", "==", "open").limit(MAX_OPEN + 1))).docs.find((d) => d.data().key === data.key);
          if (old) tx.update(db.collection(GOALS).doc(old.id), { status: "stopped", closedAt: at });
          tx.set(db.collection(GOALS).doc(madeId), { ...data, status: "open", createdAt: at, closedAt: "", replaces: old?.id || "" });
        },
        async undo({ db, tx, madeId, at }) {
          const ref = db.collection(GOALS).doc(madeId), snap = await tx.get(ref);
          if (!snap.exists) return [];
          const before = snap.data().replaces ? db.collection(GOALS).doc(snap.data().replaces) : null;
          const older = before ? await tx.get(before) : null;
          tx.update(ref, { status: "stopped", closedAt: at });
          if (older?.exists) tx.update(before, { status: "open", closedAt: "" });
          return [];
        },
      },
      goalStep: {
        async apply({ db, tx, data, at }) {
          const ref = db.collection(GOALS).doc(data.goalId), snap = await tx.get(ref);
          if (!snap.exists || snap.data().status !== "open") refuse("That job isn't open any more.");
          const ids = data.done.map((s) => s.id);
          const steps = snap.data().steps.map((s) => (ids.includes(s.id) && !s.doneAt ? { ...s, doneAt: at } : s));
          const status = data.stop ? "stopped" : steps.every((s) => s.doneAt) ? "done" : "open";
          tx.update(ref, { steps, status, closedAt: status === "open" ? "" : at });
        },
        async undo({ db, tx, data }) {
          const ref = db.collection(GOALS).doc(data.goalId), snap = await tx.get(ref);
          if (!snap.exists) return gone;
          const ids = data.done.map((s) => s.id);
          tx.update(ref, { steps: snap.data().steps.map((s) => (ids.includes(s.id) ? { ...s, doneAt: "" } : s)), status: "open", closedAt: "" });
          return [];
        },
      },
    },
  };
}

/** Reading them, and the owner's own ticks. `refuse` as above. */
function createGoals({ db, now = () => new Date(), refuse }) {
  async function list() {
    const snap = await db.collection(GOALS).where("status", "==", "open").limit(MAX_OPEN + 1).get();
    return snap.docs.map((d) => view(d.id, d.data())).sort(byNext);
  }
  async function change(id, fn) {
    if (!isId(id)) refuse("That job isn't there.");
    return db.runTransaction(async (tx) => {
      const ref = db.collection(GOALS).doc(id), snap = await tx.get(ref);
      if (!snap.exists) refuse("That job isn't there.");
      const next = { ...snap.data(), ...fn(snap.data()) };
      tx.set(ref, next);
      return view(id, next);
    });
  }
  /** Ticks a step or takes the tick away. The last tick closes the job; taking one away opens it again. */
  const tick = (id, step, done) => change(id, (goal) => {
    if (!goal.steps.some((s) => s.id === step)) refuse("That step isn't there.");
    const at = now().toISOString();
    const steps = goal.steps.map((s) => (s.id === step ? { ...s, doneAt: done ? s.doneAt || at : "" } : s));
    const all = steps.every((s) => s.doneAt);
    return { steps, status: all ? "done" : "open", closedAt: all ? at : "" };
  });
  const stop = (id, stopped) => change(id, () => ({ status: stopped ? "stopped" : "open", closedAt: stopped ? now().toISOString() : "" }));

  /** The packing list a fair left with: the named fair's, or the latest one that has begun. null when there is none. */
  async function packingList(name) {
    const today = shopDate(now()), wanted = plain(text(name, 80));
    const snap = await db.collection(GOALS).orderBy("createdAt", "desc").limit(LOOK_BACK).get();
    const fairs = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((g) => g.kind === "fair" && g.pack?.length && g.status !== "stopped");
    const words = wanted.split(/\s+/).filter((w) => w.length > 2 && !["fair", "the", "book", "art"].includes(w));
    const fits = (g) => words.length > 0 && words.every((w) => plain(g.title).includes(w));
    const begun = (g) => (g.from || g.createdAt.slice(0, 10)) <= today;
    const newest = (a, b) => Number(b.status === "open") - Number(a.status === "open") || b.createdAt.localeCompare(a.createdAt);
    return fairs.filter((g) => begun(g) && (!words.length || fits(g))).sort(newest)[0] || null;
  }
  return { list, tick, stop, packingList };
}

const inDays = (n) => (n < 0 ? `${-n} ${n === -1 ? "day" : "days"} late` : n === 0 ? "due today" : n === 1 ? "due tomorrow" : `due in ${n} days`);
/** What comes next in the open jobs, for the morning note: due within a week, late, or with no day of its own. */
function goalItems(goals, today, most = 3) {
  return goals.map((g) => ({ g, step: nextStep(g) })).filter(({ step }) => step && (!step.by || dayNumber(step.by) - dayNumber(today) <= SOON)).slice(0, most).map(({ g, step }) => {
    const act = step.do || {}, count = g.steps.length, at = g.steps.findIndex((s) => s.id === step.id) + 1;
    const action = act.job ? { label: "Start", short: "Start", ask: step.title, job: act.job } : act.ask ? { label: "Start", short: "Start", ask: act.ask }
      : act.tab ? { label: "Open", short: "Open", tab: act.tab } : act.app ? { label: "Open inventory", short: "Open", app: true } : { label: "Mark done", short: "Done", goal: { id: g.id, step: step.id } };
    return { id: `goal-${g.id}`, title: step.title, sub: [g.title, step.by ? inDays(dayNumber(step.by) - dayNumber(today)) : count > 1 ? `step ${at} of ${count}` : ""].filter(Boolean).join(", "), action };
  });
}

module.exports = { goalActions, createGoals, goalItems, fairSteps, nextStep, view };
