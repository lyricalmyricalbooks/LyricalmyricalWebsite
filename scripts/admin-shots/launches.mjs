// Made-up answers for Promote › Launches in the admin screenshots. Shapes: src/app/admin/launches/launchesApi.ts.
// Pages: launches, launches/glass-orchard (ready to open), launches/low-tide (open), launches/blue-hour (early buying off),
// launches/quiet-hours (a draft), launches/salt-road (how it went). --query=launches=none shows the page before the first launch.
const ago = (days, h = 10) => { const d = new Date(Date.now() - days * 864e5); d.setHours(h, 12, 0, 0); return d.toISOString(); };
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const cover = (title, author, bg, ink, art) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="${bg}"/>${art}<text x="24" y="52" font-family="Georgia" font-size="32" fill="${ink}">${title}</text><text x="24" y="376" font-family="Georgia" font-size="16" fill="${ink}">${author}</text></svg>`)}`;
const BOOKS = {
  "glass-orchard": ["Glass Orchard", "L. Byrne", "#20483d", "#f6e7c6", '<circle cx="190" cy="200" r="74" fill="#e8743b"/><circle cx="110" cy="250" r="56" fill="#f0b64a"/>'],
  "low-tide": ["Low Tide", "P. Moreau", "#dfe7ee", "#22364d", '<path d="M0 230q75-40 150 0t150 0v170H0z" fill="#4d7ea8"/><path d="M0 280q75-40 150 0t150 0v120H0z" fill="#22364d"/>'],
  "blue-hour": ["Blue Hour", "N. Haddad", "#1d2f6f", "#fff", '<circle cx="150" cy="210" r="86" fill="#7fa0ff"/>'],
  "quiet-hours": ["Quiet Hours", "D. Osei", "", "", ""],
  "salt-road": ["The Salt Road", "M. Okafor", "#f3ede0", "#7a2d1c", '<path d="M150 110l110 200H40z" fill="#c4583a"/>'],
  "night-ferry": ["Night Ferry", "A. Duarte", "#121212", "#ffd36b", '<rect x="60" y="180" width="180" height="60" fill="#ffd36b"/>'],
};
const row = (id) => { const [title, author, bg, ink, art] = BOOKS[id]; return { id, title, author, slug: id, photo: bg ? cover(title, author, bg, ink, art) : "" }; };
const weeks = (...n) => n.map((x, i) => ({ from: ago((n.length - i) * 7), n: x }));
const NAMES = ["Maya Laurent", "Jon Takeda", "Priya Nair", "", "Leo Brandt", "Ada Kim", "Sofia Conti", "Theo Marsh", "", "Noor Aziz"];
const people = (n, first) => Array.from({ length: n }, (_, i) => { const name = NAMES[i % 10] && (i < 10 ? NAMES[i] : `${NAMES[i % 10].split(" ")[0]} ${"BCDFGHKLMN"[Math.floor(i / 10)]}.`); return { email: `${(name || "reader").toLowerCase().replace(/[^a-z]+/g, ".")}${i}@example.com`, name, joinedAt: ago(i * 0.45), first: first && i % 4 === 0 }; });
const early = (patch) => ({ on: true, who: "best", first: 20, picked: [], keep: 40, max: 2, open: false, openedAt: "", copies: 60, reach: { mailed: 18, others: 3, names: ["Maya Laurent", "Leo Brandt", "Noor Aziz"] }, sent: 0, left: 0, bought: { people: 0, onList: 0, copies: 0 }, ...patch });
const ONE = {
  "glass-orchard": { date: day(30), weeks: weeks(9, 14, 17, 24), people: people(64, true), early: early() },
  "low-tide": { date: day(6), weeks: weeks(4, 6, 11, 10), people: people(31, true), early: early({ open: true, openedAt: ago(1, 9), sent: 14, left: 4, bought: { people: 7, onList: 3, copies: 9 } }) },
  "blue-hour": { date: "", weeks: weeks(0, 2, 1, 3), people: people(6), early: early({ on: false }) },
  "quiet-hours": { date: day(75), draft: true, weeks: weeks(0, 0, 0, 0), people: [], early: early({ on: false, copies: null }) },
  "salt-road": { launchedAt: ago(9), people: people(52, true), reminder: null, results: { over: true, money: 1284, copies: 41, orders: 34, left: 23, waiting: 29, hours: [7, 5, 3, 2, 3, 1, 1, 2, 4, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0],
    early: { who: "best", first: 20, of: 21, people: 9, money: 396 }, list: { of: 52, people: 14, money: 504 }, others: { people: 11, money: 384 } } },
  "night-ferry": { launchedAt: ago(0, 8), people: [], reminder: null, results: { over: false, money: 0, copies: 0, orders: 0, left: null, waiting: 0, hours: Array(12).fill(0), early: null, list: { of: 0, people: 0, money: 0 }, others: { people: 0, money: 0 } } },
};
const one = (id) => { const l = ONE[id]; return { ...row(id), upcoming: !l.results, draft: false, date: "", launchedAt: "", weeks: [], early: null, results: null, reminder: null, ...l }; };

export function launchesAnswer(ask, query = "") {
  if (ask.op === "one") return ONE[ask.id] ? one(ask.id) : { error: "That book isn't on your website any more." };
  if (ask.op === "find") return { people: people(6).filter((p) => p.name) };
  if (ask.op === "plan") { const { on, who, first, picked, keep, max } = ask; Object.assign(ONE[ask.id].early, { on, who, first, picked, keep, max }, who === "list" ? { reach: { mailed: ONE[ask.id].people.length, others: 0, names: ["Maya Laurent", "Jon Takeda", "Priya Nair"] } } : {}); return { ok: true }; }
  if (ask.op === "open") { Object.assign(ONE[ask.id].early, { open: true, openedAt: new Date().toISOString(), left: 18 }); return { ok: true }; }
  if (ask.op === "remind") { ONE[ask.id].reminder = { askedAt: new Date().toISOString(), expected: 29, left: 29 }; return { ok: true }; }
  if (ask.op !== "list") return { ok: true };
  if (/launches=none/.test(query)) return { upcoming: [], past: [], weeks: weeks(0, 0, 0, 0) };
  return {
    upcoming: ["low-tide", "glass-orchard", "quiet-hours", "blue-hour"].map((id) => { const l = one(id); return { ...row(id), date: l.date, waiting: l.people.length, draft: l.draft, open: l.early.open, early: l.early.on ? { who: "best", people: 21 } : null }; }),
    past: ["night-ferry", "salt-road"].map((id) => ({ ...row(id), launchedAt: ONE[id].launchedAt, waited: ONE[id].people.length, firstDay: ONE[id].results.money })), weeks: weeks(13, 22, 29, 37),
  };
}
