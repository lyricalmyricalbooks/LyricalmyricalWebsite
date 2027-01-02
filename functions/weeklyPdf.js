// The PDFs of the shop's figures: "weekly highlights", attached to the Monday summary email, and the month report,
// attached to the first one of a month and downloaded from Visitors. Two pages, the same drawing for both (figures and
// words from weeklySummary.js weeklyHighlights). Written by hand with the PDF's built-in Helvetica
// fonts, so it needs no package and no network. Pure: buildWeeklyPdf(highlights) → Buffer.
const zlib = require("zlib");
const { sourceLabel } = require("./shared/sourceWords");
const { peopleLine } = require("./weeklySummary");

// The admin's own colours in daylight (src/app/admin/look: white tiles on warm paper, ink, soft tints), as PDF 0–1 RGB.
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const C = {
  paper: hex("#efede8"), card: hex("#ffffff"), ink: hex("#1f1e1b"), muted: hex("#67635b"),
  hair: hex("#e4e1da"), sky: hex("#b0dcff"), mint: hex("#a9e8c6"), lilac: hex("#f0c7f9"), apricot: hex("#ffcca2"),
  onInk: hex("#efede8"), onInkMuted: hex("#c9c5bb"), up: hex("#17653c"), down: hex("#834b14"),
};

// Helvetica / Helvetica-Bold advance widths (1/1000 em) for ASCII 32–126; anything else counts as 556.
const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const WIDE = { "—": 1000, "–": 556, "•": 350, "·": 278, "›": 333, "…": 1000 };

// WinAnsi bytes for the few non-Latin-1 characters the report uses; anything else not in Latin-1 loses its accent or becomes "?".
const WIN = { "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "‹": 0x8b, "›": 0x9b };
function winAnsi(text) {
  const out = [];
  for (const ch of String(text ?? "")) {
    const code = ch.codePointAt(0);
    if (WIN[ch]) out.push(WIN[ch]);
    else if ((code >= 32 && code < 127) || (code >= 0xa0 && code <= 0xff)) out.push(code);
    else {
      const base = ch.normalize("NFD")[0];
      const b = base && base.codePointAt(0);
      out.push(b >= 32 && b < 127 ? b : 63);
    }
  }
  return out;
}
const pdfString = text => `<${winAnsi(text).map(b => b.toString(16).padStart(2, "0")).join("")}>`;

function textWidth(text, size, bold = false) {
  let w = 0;
  for (const ch of String(text ?? "")) {
    const code = ch.codePointAt(0);
    w += code >= 32 && code <= 126 ? (bold ? W_BOLD : W_REG)[code - 32] : (WIDE[ch] || 556);
  }
  return (w * size) / 1000;
}
/** Shortens `text` with an ellipsis so it fits `max` points. */
function fit(text, size, max, bold = false) {
  let t = String(text ?? "");
  if (textWidth(t, size, bold) <= max) return t;
  while (t.length > 1 && textWidth(`${t}…`, size, bold) > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** `text` over at most `lines` lines of `max` points; the last one is shortened if there is more. */
function wrap(text, size, max, lines) {
  const out = [""];
  for (const word of String(text ?? "").split(/\s+/)) {
    const next = out.at(-1) ? `${out.at(-1)} ${word}` : word;
    if (textWidth(next, size) <= max || !out.at(-1) || out.length === lines) out[out.length - 1] = next;
    else out.push(word);
  }
  return out.map(line => fit(line, size, max));
}

const PAGE_W = 612, PAGE_H = 792, M = 48; // US Letter, ¾" margins
const f = n => (Math.round(n * 100) / 100).toString();

/** One page's drawing commands, in top-left coordinates (y grows downward like the screen). */
function canvas() {
  const ops = [];
  const rgb = c => c.map(f).join(" ");
  const y = v => PAGE_H - v;
  return {
    ops,
    rect(x, top, w, h, { fill, stroke, width = 1 } = {}) {
      if (fill) ops.push(`${rgb(fill)} rg`);
      if (stroke) ops.push(`${rgb(stroke)} RG ${f(width)} w`);
      ops.push(`${f(x)} ${f(y(top + h))} ${f(w)} ${f(h)} re ${fill && stroke ? "B" : fill ? "f" : "S"}`);
    },
    /** A rectangle with round corners. */
    tile(x, top, w, h, r, { fill, stroke, width = 1 }) {
      const k = Math.min(r, w / 2, h / 2), b = k * 0.4477, [l, t, e, d] = [x, y(top), x + w, y(top + h)];
      if (fill) ops.push(`${rgb(fill)} rg`);
      if (stroke) ops.push(`${rgb(stroke)} RG ${f(width)} w`);
      const c = (...n) => `${n.map(f).join(" ")} c`;
      ops.push([`${f(l + k)} ${f(t)} m`, `${f(e - k)} ${f(t)} l`, c(e - b, t, e, t - b, e, t - k), `${f(e)} ${f(d + k)} l`, c(e, d + b, e - b, d, e - k, d),
        `${f(l + k)} ${f(d)} l`, c(l + b, d, l, d + b, l, d + k), `${f(l)} ${f(t - k)} l`, c(l, t - b, l + b, t, l + k, t), fill && stroke ? "b" : fill ? "h f" : "s"].join(" "));
    },
    line(x1, y1, x2, y2, { color = C.ink, width = 1 } = {}) {
      ops.push(`${rgb(color)} RG ${f(width)} w ${f(x1)} ${f(y(y1))} m ${f(x2)} ${f(y(y2))} l S`);
    },
    /** `baseline` is the text's baseline; align left | right | center around x. */
    text(str, x, baseline, { size = 10, bold = false, color = C.ink, align = "left" } = {}) {
      const s = String(str ?? "");
      const w = textWidth(s, size, bold);
      const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
      ops.push(`BT /${bold ? "F2" : "F1"} ${f(size)} Tf ${rgb(color)} rg ${f(left)} ${f(y(baseline))} Td ${pdfString(s)} Tj ET`);
    },
  };
}

/** Assembles pages (arrays of drawing ops) into a PDF file. */
function writePdf(pages, { title = "Weekly highlights" } = {}) {
  const objects = [];
  const add = body => { objects.push(body); return objects.length; };
  const catalog = add(null), pagesObj = add(null);
  const font = name => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`);
  const f1 = font("Helvetica"), f2 = font("Helvetica-Bold");
  const kids = pages.map(ops => {
    const data = zlib.deflateSync(Buffer.from(ops.join("\n"), "latin1"));
    const content = add({ dict: `<< /Length ${data.length} /Filter /FlateDecode >>`, data });
    return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`);
  });
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objects[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  const info = add(`<< /Title ${pdfString(title)} /Producer (Lyricalmyrical Books) >>`);

  const chunks = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let offset = chunks[0].length;
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(offset);
    const parts = typeof body === "string"
      ? [Buffer.from(`${i + 1} 0 obj\n${body}\nendobj\n`, "latin1")]
      : [Buffer.from(`${i + 1} 0 obj\n${body.dict}\nstream\n`, "latin1"), body.data, Buffer.from("\nendstream\nendobj\n", "latin1")];
    parts.forEach(p => { chunks.push(p); offset += p.length; });
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map(o => `${String(o).padStart(10, "0")} 00000 n \n`)].join("");
  chunks.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${offset}\n%%EOF\n`, "latin1"));
  return Buffer.concat(chunks);
}

// ── Wording ──
const money = n => `$${(Math.round(n * 100) / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const whole = n => Math.round(n).toLocaleString("en-CA");
const keyMs = key => Date.parse(`${key}T12:00:00Z`);
const dayWords = (key, opts = { day: "numeric", month: "short" }) => new Date(keyMs(key)).toLocaleDateString("en-CA", { ...opts, timeZone: "UTC" });
/** { words, tone } for a change against the period before: tone up | down | flat. */
function delta(now, before, w) {
  if (!(before > 0)) return { words: now > 0 ? w.fresh : `Same as ${w.than}`, tone: "flat" };
  const c = ((now - before) / before) * 100;
  if (Math.abs(c) < 0.5) return { words: `Same as ${w.than}`, tone: "flat" };
  return { words: `${c > 0 ? "Up" : "Down"} ${Math.abs(c).toFixed(0)}% on ${w.than.replace(/^in /, "")}`, tone: c > 0 ? "up" : "down" };
}
const note = ({ words, tone }) => ({ note: words, tone });
const toneColor = tone => (tone === "up" ? C.up : tone === "down" ? C.down : C.muted);
const DEVICE_NAMES = { mobile: "Phones", tablet: "Tablets", desktop: "Computers" };

// ── Building blocks ──
function header(c, h, page, pages) {
  c.rect(0, 0, PAGE_W, PAGE_H, { fill: C.paper });
  c.text("Lyricalmyrical Books", M, M + 10, { size: 9, bold: true, color: C.muted });
  c.text(`Page ${page} of ${pages}`, PAGE_W - M, M + 10, { size: 9, color: C.muted, align: "right" });
  c.text(page === 1 ? h.words.name : `${h.words.name}, continued`, M, M + 44, { size: page === 1 ? 30 : 20, bold: true });
  const range = `${dayWords(h.week.start, { weekday: "long", day: "numeric", month: "long" })} to ${dayWords(h.week.end, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`;
  c.text(range, M, M + (page === 1 ? 64 : 60), { size: 11, color: C.muted });
  return M + (page === 1 ? 64 : 60);
}

function footer(c, h) {
  c.text("Test orders and your own orders are left out. Revenue is after refunds. Only shoppers who accepted analytics cookies are counted.",
    M, PAGE_H - M + 8, { size: 7.5, color: C.muted });
  c.text(`${h.people ? "Visitors come from Google Analytics; visits by day from the shop's own counter." : "Visits come from the shop's own counter."} The admin Overview has every figure in full.`,
    M, PAGE_H - M + 18, { size: 7.5, color: C.muted });
}

function sectionTitle(c, title, x, top, w) {
  c.text(fit(title, 11, w, true), x, top + 10, { size: 11, bold: true });
  return top + 20;
}

function tile(c, x, top, w, h, { label, value, note, tone = "flat" }) {
  c.tile(x, top, w, h, 10, { fill: C.card });
  c.text(fit(label, 8.5, w - 20), x + 10, top + 18, { size: 8.5, color: C.muted });
  c.text(fit(value, 20, w - 20, true), x + 10, top + 43, { size: 20, bold: true });
  if (note) c.text(fit(note, 7.3, w - 14), x + 10, top + h - 9, { size: 7.3, color: toneColor(tone) });
}

/** Paired bars a day: this period in ink, the one before in sky. A month has no room for a figure on each bar. */
function weekBars(c, x, top, w, h, { cur, prev, labels, format, empty }) {
  const max = Math.max(0, ...cur, ...prev);
  const baseY = top + h - 18;
  const chartH = h - 36;
  c.line(x, baseY, x + w, baseY, { width: 1 });
  if (!(max > 0)) {
    c.text(empty, x + w / 2, top + h / 2, { size: 9, color: C.muted, align: "center" });
    return;
  }
  [0.5, 1].forEach(t => c.line(x, baseY - chartH * t, x + w, baseY - chartH * t, { color: C.hair, width: 0.5 }));
  c.text(format(max), x, baseY - chartH - 4, { size: 7, color: C.muted });
  const crowded = labels.length > 12;
  // A longer month before keeps its last days: they set the scale too.
  const slots = [...labels, ...prev.slice(labels.length).map((_, i) => String(labels.length + i + 1))];
  const slot = w / slots.length;
  const bw = Math.min(16, slot / 3);
  slots.forEach((label, i) => {
    const mid = x + slot * i + slot / 2;
    const hp = ((prev[i] || 0) / max) * chartH, hc = ((cur[i] || 0) / max) * chartH;
    if (hp > 0) c.rect(mid - bw - 1, baseY - hp, bw, hp, { fill: C.sky });
    if (hc > 0) c.rect(mid + 1, baseY - hc, bw, hc, { fill: C.ink });
    if (cur[i] > 0 && !crowded) c.text(format(cur[i]), mid + 1 + bw / 2, baseY - hc - 3, { size: 6.5, align: "center" });
    if (!crowded || i === 0 || (i + 1) % 5 === 0) c.text(label, mid, baseY + 12, { size: 8, color: C.muted, align: "center" });
  });
}

/** Ends at `right`. */
function legend(c, right, baseline, w) {
  const was = right - textWidth(w.was, 8), now = was - 28 - textWidth(w.now, 8);
  c.tile(now - 12, baseline - 7, 8, 8, 2, { fill: C.ink });
  c.text(w.now, now, baseline, { size: 8 });
  c.tile(was - 12, baseline - 7, 8, 8, 2, { fill: C.sky });
  c.text(w.was, was, baseline, { size: 8 });
}

/** A ranked list with a share bar behind each count. rows: [{ label, value, count, note? }]. */
function rankedList(c, x, top, w, rows, { empty, rowH = 19, tint = C.sky } = {}) {
  if (!rows.length) {
    c.text(empty, x, top + 12, { size: 9, color: C.muted });
    return top + 24;
  }
  const max = Math.max(...rows.map(r => r.count)) || 1;
  const valueW = 70;
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    const barW = ((w - valueW) * r.count) / max;
    c.tile(x, y + 2, Math.max(6, barW), rowH - 5, 4, { fill: tint });
    c.text(`${i + 1}`, x + 5, y + rowH - 7, { size: 8, bold: true });
    c.text(fit(r.label, 8.5, w - valueW - 24), x + 18, y + rowH - 7, { size: 8.5 });
    c.text(r.value, x + w, y + rowH - 7, { size: 8.5, bold: true, align: "right" });
  });
  return top + rows.length * rowH + 6;
}

// ── Pages ──
function pageOne(h) {
  const c = canvas();
  let top = header(c, h, 1, 2);
  const { cur, prev, words: w, came } = h;
  const against = (now, before) => note(delta(now, before, w));
  const visits = h.traffic.cur, visitsBefore = h.traffic.prev;

  const headline = cur.orders === 0
    ? `No sales ${w.when}.`
    : `${money(cur.revenue)} from ${cur.orders} ${cur.orders === 1 ? "order" : "orders"}. ${delta(cur.revenue, prev.revenue, w).words}.`;
  c.tile(M, top + 16, PAGE_W - 2 * M, came ? 62 : 42, 12, { fill: C.ink });
  if (came) c.text(fit(peopleLine(came, cur, w.than), 15, PAGE_W - 2 * M - 32, true), M + 16, top + 41, { size: 15, bold: true, color: C.onInk });
  c.text(fit(headline, came ? 11 : 15, PAGE_W - 2 * M - 32, !came), M + 16, top + (came ? 62 : 42), { size: came ? 11 : 15, bold: !came, color: came ? C.onInkMuted : C.onInk });
  top += came ? 90 : 70;

  const gap = 10, cols = 4;
  const tw = (PAGE_W - 2 * M - gap * (cols - 1)) / cols, th = 66;
  const tiles = [
    { label: "Revenue", value: money(cur.revenue), ...against(cur.revenue, prev.revenue) },
    { label: "Orders", value: whole(cur.orders), ...against(cur.orders, prev.orders) },
    { label: "Average order", value: cur.orders ? money(cur.aov) : "—", note: prev.orders ? `${money(prev.aov)} ${w.than}` : `No orders ${w.than}` },
    { label: "Copies sold", value: whole(cur.units), ...against(cur.units, prev.units) },
    { label: "New customers", value: whole(cur.newCustomers), note: `${whole(prev.newCustomers)} ${w.than}` },
    came
      ? { label: h.people ? "Visitors" : "Visits", value: whole(came.cur), ...(came.prev > 0 ? against(came.cur, came.prev) : { note: `Not counted ${w.than}` }) }
      : { label: "Visits", value: "—", note: "Not recorded yet" },
    { label: h.people ? "Visitors who bought" : "Visits that bought", value: h.conversion === null ? "—" : `${h.conversion.toFixed(1)}%`,
      note: h.prevConversion === null ? (h.conversion === null ? "Not recorded yet" : "") : `${h.prevConversion.toFixed(1)}% ${w.than}` },
    { label: "Started checkout", value: visits.recorded ? whole(visits.checkouts) : "—",
      note: visits.recorded ? (visitsBefore.recorded ? `${whole(visitsBefore.checkouts)} ${w.than}` : "") : "Not recorded yet" },
  ];
  tiles.forEach((t, i) => tile(c, M + (i % cols) * (tw + gap), top + Math.floor(i / cols) * (th + gap), tw, th, t));
  top += 2 * th + gap + 10;

  // Each chart sits on its own white tile.
  const inner = M + 16, fullW = PAGE_W - 2 * M - 32, both = h.week.kind === "month" ? "months" : "weeks";
  const card = title => {
    c.tile(M, top, PAGE_W - 2 * M, 184, 12, { fill: C.card });
    legend(c, PAGE_W - M - 16, top + 24, w);
    return sectionTitle(c, title, inner, top + 14, fullW - 170) + 2;
  };
  weekBars(c, inner, card("Sales by day"), fullW, 146, { cur: h.revenueByDay.cur, prev: h.revenueByDay.prev, labels: h.days, format: v => `$${Math.round(v)}`, empty: `No sales in these two ${both}.` });
  top += 194;

  weekBars(c, inner, card("Visits by day"), fullW, 146, {
    cur: h.visitsByDay.cur, prev: h.visitsByDay.prev, labels: h.days, format: v => whole(v),
    empty: visits.recorded ? `No visits counted in these two ${both}.` : "Visits are not recorded yet.",
  });
  footer(c, h);
  return c.ops;
}
function pageTwo(h) {
  const c = canvas(), w = h.words;
  let top = header(c, h, 2, 2) + 16;
  const colGap = 10, pad = 14, tileW = (PAGE_W - 2 * M - colGap) / 2, colW = tileW - 2 * pad;
  const left = M + pad, right = M + tileW + colGap + pad;
  c.tile(M, top, tileW, PAGE_H - M - 8 - top, 12, { fill: C.card });
  c.tile(M + tileW + colGap, top, tileW, PAGE_H - M - 8 - top, 12, { fill: C.card });
  top += pad;

  // Left column: books.
  let l = sectionTitle(c, "Best sellers", left, top, colW);
  l = rankedList(c, left, l, colW, h.bestSellers.map(b => ({ label: b.title, value: `${whole(b.units)} ${b.units === 1 ? "copy" : "copies"}`, count: b.units })),
    { empty: `Nothing sold ${w.when}.`, tint: C.mint }) + 14;
  l = sectionTitle(c, "Most looked-at books", left, l, colW);
  l = rankedList(c, left, l, colW, h.mostViewed.map(b => ({ label: b.title, value: `${whole(b.views)} views`, count: b.views })),
    { empty: "Book views are not recorded yet.", tint: C.lilac });
  if (h.mostViewed.length) {
    const added = h.mostViewed.filter(b => b.adds > 0);
    if (added.length) c.text(fit(`Added to bag: ${added.map(b => `${b.title} (${whole(b.adds)})`).join(", ")}`, 7.5, colW), left, l + 4, { size: 7.5, color: C.muted });
    l += 16;
  }
  l += 14;
  l = sectionTitle(c, "What shoppers searched for", left, l, colW);
  l = rankedList(c, left, l, colW, h.searches.map(s => ({ label: `“${s.key}”`, value: whole(s.count), count: s.count })),
    { empty: `No searches recorded ${w.when}.` }) + 14;
  if (h.noResults.length) {
    l = sectionTitle(c, "Searches that found nothing", left, l, colW);
    rankedList(c, left, l, colW, h.noResults.map(s => ({ label: `“${s.key}”`, value: whole(s.count), count: s.count })), { tint: C.apricot });
  }

  // Right column: visitors.
  let r = sectionTitle(c, "Where visitors came from", right, top, colW);
  const sourceTotal = h.sources.reduce((s, x) => s + x.count, 0);
  r = rankedList(c, right, r, colW, h.sources.map(s => ({ label: sourceLabel(s.key), value: `${Math.round((s.count / sourceTotal) * 100)}%`, count: s.count })),
    { empty: "Visit sources are not recorded yet." }) + 14;
  r = sectionTitle(c, "Phones or computers", right, r, colW);
  const deviceTotal = h.devices.reduce((s, x) => s + x.count, 0);
  r = rankedList(c, right, r, colW, h.devices.map(d => ({ label: DEVICE_NAMES[d.key] || d.key, value: `${Math.round((d.count / deviceTotal) * 100)}%`, count: d.count })),
    { empty: "Devices are not recorded yet.", tint: C.lilac }) + 14;
  r = sectionTitle(c, "From looking to buying", right, r, colW);
  if (!h.funnel) {
    c.text("The shopper journey is not recorded yet.", right, r + 12, { size: 9, color: C.muted });
    r += 24;
  } else {
    const steps = [["Looked at a book", h.funnel.view], ["Added to bag", h.funnel.add_to_cart], ["Started checkout", h.funnel.checkout_start], ["Bought", h.funnel.purchase]];
    const max = Math.max(...steps.map(s => s[1])) || 1;
    steps.forEach(([label, n], i) => {
      const y = r + i * 30;
      c.text(label, right, y + 9, { size: 8.5 });
      c.text(whole(n), right + colW, y + 9, { size: 8.5, bold: true, align: "right" });
      c.tile(right, y + 13, colW, 8, 4, { fill: C.hair });
      if (n > 0) c.tile(right, y + 13, Math.max(6, (colW * n) / max), 8, 4, { fill: i === steps.length - 1 ? C.mint : C.sky });
    });
    r += steps.length * 30;
  }
  if (h.worth.length) {
    r = sectionTitle(c, "Worth doing", right, r + 14, colW);
    h.worth.forEach((d, i) => {
      c.text(fit(d.title, 9, colW, true), right, r + i * 34 + 9, { size: 9, bold: true });
      wrap(d.why, 8, colW, 2).forEach((line, n) => c.text(line, right, r + i * 34 + 19 + n * 9, { size: 8, color: C.muted }));
    });
  }
  footer(c, h);
  return c.ops;
}

/** The two-page PDF for weeklyHighlights() output: last week's, or a month's (monthPeriod). */
function buildWeeklyPdf(highlights) {
  const { week, words } = highlights;
  return writePdf([pageOne(highlights), pageTwo(highlights)], { title: week.kind === "month" ? `${words.name}, month report` : `${words.name}, week of ${dayWords(week.start)}` });
}

const weeklyPdfName = week => week.kind === "month" ? `lyricalmyrical-month-report-${week.start.slice(0, 7)}.pdf` : `lyricalmyrical-weekly-highlights-${week.start}.pdf`;

module.exports = { buildWeeklyPdf, weeklyPdfName, winAnsi, textWidth, fit };
