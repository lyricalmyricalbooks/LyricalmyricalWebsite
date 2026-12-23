// Changes inside one big document: the shop's design and settings (settings/website), its emails, its shipping rates. A
// change is still a line with an old and a new value (assistantActions.js), but it says where inside the document it sits:
//
//   path  ["design", "heroPage", "sections", "#<id>", "settings", "title"]   map keys, and "#id" for one entry of a list
//         [..., "@order"]                                                    the order of a list, as its entries' ids
//   []                                                                        the whole document, made or taken away
//   A list entry added is null → the entry (with `place`, and `made` when the list was made for it), one taken out is the
//   entry → null.
//
// Everything under ["design", …] also exists in Studio's private working copy (themes/workspace). A change is made in
// both, or the next Publish would undo it. Where that copy already holds something else, the owner is in the middle of
// changing it there: the line is refused, never written over.
"use strict";
const same = (a, b) => canonical(a ?? null) === canonical(b ?? null);
/** Firestore gives map keys back in an order of its own, so two equal entries may be spelled differently. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().filter((k) => value[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
  return JSON.stringify(value ?? null);
}
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const copy = (v) => (v === undefined ? undefined : structuredClone(v));
const SITE = "settings/website", WORKSPACE = "themes/workspace";
const IN_STUDIO = "It has a change in Studio that isn't published yet.";

/** What a list entry is called: its id, a redirect's old address, a tax rate's place, or its position in an older list. */
const idOf = (entry, index) => (plain(entry) ? String(entry.id ?? entry.from ?? (entry.rate !== undefined && entry.country !== undefined ? `${entry.country}|${entry.region || ""}` : `legacy-section-${index}`)) : `legacy-section-${index}`);
const find = (list, step) => list.findIndex((entry, i) => idOf(entry, i) === step.slice(1));

/** The value there, null when nothing is set, undefined when what holds it is gone. */
function readPath(root, path) {
  let at = root;
  for (let i = 0; i < path.length; i += 1) {
    const step = path[i];
    if (step === "@order") return Array.isArray(at) ? at.map(idOf) : null;
    if (step.startsWith("#")) {
      const found = Array.isArray(at) ? find(at, step) : -1;
      if (found < 0) return i === path.length - 1 ? null : undefined;
      at = at[found];
      continue;
    }
    if (!plain(at) || !Object.hasOwn(at, step) || at[step] == null) return path.slice(i + 1).some((s) => s.startsWith("#") && s !== path.at(-1)) ? undefined : null;
    at = at[step];
  }
  return at ?? null;
}

/** Writes into `root` itself (a copy of the document). null takes the value, or the entry, away. */
function writePath(root, path, value, place, made) {
  let at = root, holder = null;
  path.forEach((step, i) => {
    const last = i === path.length - 1, next = path[i + 1];
    if (step === "@order") {
      const rank = (entry, k) => { const n = value.indexOf(idOf(entry, k)); return n < 0 ? value.length : n; };
      const ranked = at.map((entry, k) => [rank(entry, k), k, entry]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      at.splice(0, at.length, ...ranked.map(([, , entry]) => entry));
      return;
    }
    if (step.startsWith("#")) {
      const found = find(at, step);
      if (!last) { at = at[found]; return; }
      if (value === null) {
        if (found >= 0) at.splice(found, 1);
        // The list itself was made for this entry: no list at all is not the same as an empty one (a page without its own sections).
        if (made && !at.length && holder) delete holder[path[i - 1]];
      } else if (found >= 0) at[found] = copy(value);
      else at.splice(Math.min(place ?? at.length, at.length), 0, copy(value));
      return;
    }
    if (last) { if (value === null) delete at[step]; else at[step] = copy(value); return; }
    const list = next.startsWith("#") || next === "@order";
    if (list ? !Array.isArray(at[step]) : !plain(at[step])) at[step] = list ? [] : {};
    holder = at;
    at = at[step];
  });
}

/** Only what differs, as Firestore merges it: lists whole, maps entry by entry, `deleted()` for what is gone. */
function difference(before, after, deleted) {
  const out = {};
  for (const key of new Set([...Object.keys(before || {}), ...Object.keys(after || {})])) {
    if (same(before?.[key], after?.[key])) continue;
    if (after[key] === undefined || after[key] === null) { if (before?.[key] != null) out[key] = deleted(); continue; }
    if (plain(before?.[key]) && plain(after[key])) out[key] = difference(before[key], after[key], deleted);
    else out[key] = after[key];
  }
  return out;
}

const inStudio = (line) => line.at === SITE && Array.isArray(line.path) && line.path[0] === "design";

/**
 * Tries these lines on copies of the documents, one after another so each sees the ones before it. `entries` = [{ line,
 * index }]. Returns { problems: [reason or ""], live, draft } with the copies as they would become.
 */
function tryLines(entries, { doc, draft, side, expect }) {
  const whole = entries.find((e) => !e.line.path.length);
  if (whole) {
    const fits = same(doc || null, whole.line[expect]);
    return { problems: entries.map(() => (fits ? "" : "It has changed since.")), live: fits ? copy(whole.line[side]) : doc, draft: null, whole: fits };
  }
  const live = copy(doc) || {}, working = draft ? { design: copy(draft) || {} } : null;
  const problems = new Map();
  for (const { line, index } of side === "from" ? [...entries].reverse() : entries) {
    const now = readPath(live, line.path);
    let problem = now === undefined ? "It isn't there any more." : same(now, line[expect]) ? "" : "It has changed since.";
    if (!problem && working && inStudio(line)) {
      const theirs = readPath(working, line.path);
      if (theirs === undefined || !(same(theirs, line[expect]) || same(theirs, line[side]))) problem = IN_STUDIO;
    }
    problems.set(index, problem);
    if (problem) continue;
    writePath(live, line.path, line[side], line.place, line.made);
    if (working && inStudio(line)) writePath(working, line.path, line[side], line.place, line.made);
  }
  return { problems: entries.map((e) => problems.get(e.index)), live, draft: working?.design || null };
}

/**
 * One document's part of a change, inside a transaction that has written nothing yet. `workspace` = Studio's working copy
 * (its data, or null) for lines inside the design. `together`: any line that can't be made stops them all.
 * Returns { reasons: ["" or why not, for each entry], writes }.
 */
function changeDocument(entries, { db, ref, at, doc, workspace, side, expect, together, deleted, when }) {
  const draft = workspace && plain(workspace.draft) ? workspace.draft : null;
  const tried = tryLines(entries, { doc, draft, side, expect });
  const stop = together && tried.problems.find(Boolean);
  const reasons = tried.problems.map((p) => stop || p);
  if (reasons.every(Boolean)) return { reasons, writes: [] };
  if (tried.whole) return { reasons, writes: [tried.live === null ? [ref, null, "delete"] : [ref, tried.live, "set"]] };
  return { reasons, writes: pathWrites({ db, ref, at, doc: doc || {}, live: tried.live, workspace, draft: tried.draft, deleted, when }) };
}

/** The writes that make `doc` into `live`, and Studio's working copy along with it. */
function pathWrites({ db, ref, at, doc, live, workspace, draft, deleted, when }) {
  const patch = difference(doc, live, deleted);
  const writes = [];
  if (Object.keys(patch).length) writes.push([ref, at === SITE || at === "settings/redirects" ? patch : { ...patch, updatedAt: when }, "merge"]);
  if (workspace && draft) {
    const own = difference(workspace.draft || {}, draft, deleted);
    if (Object.keys(own).length) writes.push([db.collection("themes").doc("workspace"), { draft: own, rev: (Number(workspace.rev) || 0) + 1, updatedAt: when, tabId: "assistant", action: "field" }, "merge"]);
  }
  return writes;
}

/**
 * A plan's working paper: every step of it reads what the steps before it made, and leaves one line per thing changed.
 *   await sheet.open("settings/website")      the document as it would be by now (never write into it)
 *   sheet.set(at, path, to, { label, product, show, … })
 */
function sheet({ db, get, refuse }) {
  const docs = new Map(), lines = [];
  let workspace;
  async function open(at) {
    if (!docs.has(at)) {
      const [collection, id] = at.split("/");
      const snap = await get(db.collection(collection).doc(id));
      docs.set(at, { doc: snap.exists ? copy(snap.data()) || {} : {}, there: snap.exists });
      if (at === SITE) {
        const own = await get(db.collection("themes").doc("workspace"));
        workspace = own.exists && plain(own.data()?.draft) ? { design: copy(own.data().draft) } : null;
      }
    }
    return docs.get(at).doc;
  }
  const say = (value, show, blank = "Nothing") => (value === null || value === "" ? blank : show ? show(value) : value === true ? "On" : value === false ? "Off" : String(value));
  function set(at, path, to, { label, product, show, from: shownFrom, place, quiet, field, blank } = {}) {
    const { doc } = docs.get(at);
    const value = to === undefined ? null : to;
    const from = copy(readPath(doc, path));
    if (from === undefined) refuse("It isn't there any more.");
    if (same(from, value)) return false;
    // Inside something this same plan adds: it is simply added that way.
    const holder = lines.find((l) => l.at === at && l.from === null && plain(l.to) && l.path.length < path.length && l.path.every((s, i) => s === path[i]));
    const again = lines.find((l) => l.at === at && l.path.length === path.length && l.path.every((s, i) => s === path[i]));
    if (!holder && !again && workspace && at === SITE && path[0] === "design") {
      const theirs = readPath(workspace, path);
      if (theirs === undefined || !(same(theirs, from) || same(theirs, value))) refuse(`${label || "That"} has a change in Studio that isn't published yet. Publish or discard it there first, then ask again.`);
    }
    if (place === undefined && path.at(-1).startsWith("#") && value === null) {
      const list = readPath(doc, path.slice(0, -1));
      place = Array.isArray(list) ? find(list, path.at(-1)) : undefined;
    }
    const made = path.at(-1).startsWith("#") && from === null && !Array.isArray(readPath(doc, path.slice(0, -1)));
    writePath(doc, path, value, place);
    if (workspace && path[0] === "design" && at === SITE) writePath(workspace, path, value, place);
    if (holder) { writePath(holder.to, path.slice(holder.path.length), value, place); return true; }
    if (again) {
      again.to = copy(value);
      if (again.shown) again.shown.to = say(value, show, blank);
      if (same(again.from, again.to)) lines.splice(lines.indexOf(again), 1);
      return true;
    }
    lines.push({ at, path, productId: "", variantId: "", field: field || path.join("/"), from, to: copy(value), label, product: product || "", ...(place === undefined ? {} : { place }), ...(made ? { made: true } : {}),
      ...(quiet ? { quiet: true } : { shown: { from: shownFrom === undefined ? say(from, show, blank) : shownFrom, to: say(value, show, blank) } }) });
    return true;
  }
  /** Makes a whole document (`to`), or takes it away (null). */
  async function whole(at, to, { label, product, from, show } = {}) {
    const doc = await open(at), there = docs.get(at).there;
    lines.push({ at, path: [], productId: "", variantId: "", field: at, from: there ? copy(doc) : null, to: copy(to), label, product: product || "", shown: { from: from || "Nothing", to: show || "Nothing" } });
    if (to) { docs.set(at, { doc: copy(to), there: true }); }
  }
  /** Makes the line about this read as the owner thinks of it, when what they see changed is kept in two fields. */
  function show(label, product, from, to) { const line = lines.find((l) => l.label === label && l.product === product); if (line) { delete line.quiet; line.shown = { from, to }; } }
  return { open, set, whole, show, lines, there: (at) => docs.get(at)?.there === true };
}

module.exports = { SITE, WORKSPACE, IN_STUDIO, same, plain, idOf, readPath, writePath, difference, tryLines, changeDocument, sheet, inStudio };
