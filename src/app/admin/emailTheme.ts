// @ts-nocheck — mirror of the CommonJS server module (functions/emailTheme.js).
// Riso Press look for every email the shop sends: cream paper, ink text, flare-red
// accent with INK text (never white), square corners, 2px ink rules, Anton / Archivo /
// DM Mono with web-safe fallbacks. Admin-preview mirror of functions/emailTheme.js —
// emailTheme.parity.test.ts keeps the two identical.

// "light" = newsprint (cream paper, ink text); "dark" = Riso Noir (black, white text).
// Chosen in Settings › Notifications › Email branding › Email theme.
const RISO_THEMES = {
  light: { paper: "#faf6ec", card: "#ffffff", sunken: "#f0e9da", ink: "#100f0d", text: "#100f0d", muted: "#3e3a34", subtle: "#5f5950", hair: "#d9d0bd", rule: "#100f0d", accentText: "#b4271a", success: "#0a6b47" },
  dark: { paper: "#000000", card: "#100f0d", sunken: "#1c1a17", ink: "#100f0d", text: "#faf6ec", muted: "#d9d0bd", subtle: "#9b9386", hair: "#3e3a34", rule: "#faf6ec", accentText: "#ff6b55", success: "#3ccf91" },
};
const RISO = { ...RISO_THEMES.light, accent: "#e8402a" };
const risoPalette = (theme) => RISO_THEMES[theme === "dark" ? "dark" : "light"];
const LEGACY_DEFAULT_ACCENT = /^#7c3aed$/i;
const FONT_DISPLAY = "'Anton', Impact, 'Arial Narrow Bold', sans-serif";
const FONT_BODY = "'Archivo', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const FONT_MONO = "'DM Mono', 'Courier New', Courier, monospace";

// Only a #hex colour reaches the CSS; anything else (a typo, a stray quote) falls back to flare red.
function risoAccent(brandColor) {
  const c = String(brandColor || "").trim();
  return !/^#[0-9a-f]{3,8}$/i.test(c) || LEGACY_DEFAULT_ACCENT.test(c) ? RISO.accent : c;
}

// The email logo: an https address only, with quotes escaped so it can't break the email.
function safeLogoUrl(url) {
  const u = String(url || "").trim();
  return /^https:\/\/[^\s<>]+$/i.test(u) ? u.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;") : "";
}

function risoButton(href, label, accent, theme) {
  const p = risoPalette(theme);
  return `<div style="margin:28px 0;"><a href="${href}" style="display:inline-block;background:${risoAccent(accent)};color:${RISO.ink};border:2px solid ${p.rule};box-shadow:3px 3px 0 ${p.rule};padding:12px 26px;text-decoration:none;font-family:${FONT_MONO};font-size:12px;font-weight:500;letter-spacing:0.14em;text-transform:uppercase;">${label}</a></div>`;
}

// Re-point the older inline-styled snippets (purple buttons, rounded cards, grey
// hairlines, generic sans-serif) at the Riso palette so every email matches.
function risoize(html, accent, theme) {
  const a = risoAccent(accent);
  const p = risoPalette(theme);
  return String(html || "")
    .replace(/font-family:\s*sans-serif;?/gi, "")
    .replace(/font-family:\s*monospace;?/gi, `font-family:${FONT_MONO};`)
    .replace(/border-radius:\s*\d+px;?/gi, "border-radius:0;")
    .replace(/box-shadow:\s*0 [^;"]*;?/gi, "")
    .replace(/background(-color)?:\s*#7c3aed;\s*color:\s*#fff(fff)?;?/gi, `background:${a};color:${RISO.ink};border:2px solid ${p.rule};`)
    .replace(/#7c3aed(10|20)/gi, p.hair)
    .replace(/#7c3aed/gi, p.accentText)
    .replace(/#16a34a/gi, p.success)
    .replace(/#f8f6ff|#f3f4f6|#f9fafb/gi, p.sunken)
    .replace(/#eeeeee|#dddddd|#e5e7eb/gi, p.hair)
    .replace(/#888888|#999999|#888\b|#999\b|#6b7280/gi, p.subtle)
    .replace(/#666666|#555555|#666\b|#555\b|#4b5563/gi, p.muted)
    .replace(/#333333|#111111|#111\b|#333\b/gi, p.text)
    .replace(/(color:\s*)#fff(fff)?\b/gi, `$1${RISO.ink}`)
    .replace(/background:\s*#fff(fff)?\b/gi, `background:${p.card}`);
}

// The shop's calendar year (Toronto): the server runs on UTC, so on New Year's Eve evening the footer said next year.
const shopYear = (now = new Date()) => Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric" }).format(now));

function risoLayout(inner, { logoUrl = "", accent = "", theme = "light", year = shopYear() } = {}) {
  const a = risoAccent(accent);
  const p = risoPalette(theme);
  const logo = safeLogoUrl(logoUrl);
  const masthead = logo
    ? `<img src="${logo}" alt="Lyricalmyrical Books" style="max-height:44px;width:auto;display:block;" />`
    : `<div style="font-family:${FONT_DISPLAY};font-size:30px;line-height:1;letter-spacing:0.01em;text-transform:uppercase;color:${p.text};">Lyricalmyrical Books</div>`;
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="${theme === "dark" ? "dark" : "light"}">
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Archivo:wght@400;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  body { margin:0; padding:24px 12px; background:${p.paper}; color:${p.text}; font-family:${FONT_BODY}; font-size:15px; line-height:1.6; }
  a { color:${p.text}; }
  h1, h2, h3 { font-family:${FONT_DISPLAY}; font-weight:400; text-transform:uppercase; letter-spacing:0.01em; color:${p.text}; }
  h4 { font-family:${FONT_MONO}; font-weight:500; font-size:11px; letter-spacing:0.14em; text-transform:uppercase; color:${p.subtle}; }
  table td { font-family:${FONT_BODY}; }
</style>
</head>
<body style="margin:0;padding:24px 12px;background:${p.paper};color:${p.text};font-family:${FONT_BODY};">
  <div style="max-width:600px;margin:0 auto;background:${p.card};border:2px solid ${p.rule};box-shadow:6px 6px 0 ${p.rule};">
    <div style="height:8px;background:${a};border-bottom:2px solid ${p.rule};"></div>
    <div style="padding:28px 32px 18px;border-bottom:2px solid ${p.rule};">${masthead}</div>
    <div style="padding:28px 32px;font-size:15px;line-height:1.6;color:${p.text};">${risoize(inner, a, theme)}</div>
    <div style="padding:16px 32px;border-top:2px solid ${p.rule};background:${p.sunken};font-family:${FONT_MONO};font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:${p.subtle};">
      &copy; ${year} Lyricalmyrical Books<!--fm-footer-extra-->
    </div>
  </div>
</body>
</html>`;
}

// ── Order slip look (Settings › Notifications › Email branding › Email look) ──
// The checkout's order slip, mailed: white page, ink rules, a ruled slip with a flare offset
// shadow and a flare status strip. "dark" draws the same slip on black with paper-white rules.
// Built from tables with inline styles so Gmail, Apple Mail and Outlook keep the layout.
const escText = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slipPalette = (theme) => {
  const p = risoPalette(theme);
  return theme === "dark" ? { ...p, page: "#000000", card: "#000000", sunken: "#100f0d" } : { ...p, page: "#ffffff", card: "#ffffff", sunken: "#f6f2e8" };
};
const SLIP_TD = "padding:0;";
const monoLabel = (p, extra = "") => `font-family:${FONT_MONO};font-size:11px;line-height:1.4;font-weight:500;letter-spacing:0.12em;text-transform:uppercase;color:${p.subtle};${extra}`;

// One flare button that Outlook still draws (the colour sits on the table cell, not only the link).
function slipButton(href, label, accent, theme) {
  const p = slipPalette(theme);
  const a = risoAccent(accent);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;border-collapse:separate;"><tr><td class="sl-rule" bgcolor="${a}" style="background:${a};border:2px solid ${p.rule};box-shadow:3px 3px 0 ${p.rule};"><a href="${href}" style="display:inline-block;padding:13px 24px;color:${RISO.ink};text-decoration:none;font-family:${FONT_MONO};font-size:12px;font-weight:500;letter-spacing:0.12em;text-transform:uppercase;">${label}</a></td></tr></table>`;
}

// The slip itself. Every value is plain text (escaped here); covers must be https images.
// slip = { title, date, lines: [{ title, sub, price, image }], ledger: [[label, value]], total: [label, value],
//          tracking: [label, number], strip: [left, right] }
function slipBox(slip, { accent = "", theme = "light" } = {}) {
  if (!slip) return "";
  const p = slipPalette(theme);
  const a = risoAccent(accent);
  const rows = [];
  const row = (inner, style = "") => rows.push(`<tr><td style="${SLIP_TD}${style}">${inner}</td></tr>`);
  const pair = (left, right, lStyle, rStyle) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="${lStyle}">${left}</td><td align="right" style="text-align:right;white-space:nowrap;${rStyle}">${right}</td></tr></table>`;
  if (slip.title || slip.date) row(pair(escText(slip.title || "Order slip"), escText(slip.date || ""), monoLabel(p, `color:${p.text};padding:10px 16px;`), monoLabel(p, "padding:10px 16px;")).replace("<table ", '<table class="sl-sunk" '), `background:${p.sunken};border-bottom:2px solid ${p.rule};`);
  if (slip.tracking && slip.tracking[1]) row(`<div style="${monoLabel(p)}">${escText(slip.tracking[0] || "Tracking number")}</div><div style="font-family:${FONT_MONO};font-size:20px;line-height:1.3;font-weight:500;letter-spacing:0.04em;color:${p.text};word-break:break-all;">${escText(slip.tracking[1])}</div>`, `padding:14px 16px;border-bottom:1px solid ${p.hair};`);
  const lines = Array.isArray(slip.lines) ? slip.lines : [];
  const covers = lines.some((l) => l && safeLogoUrl(l.image));
  lines.forEach((l, i) => {
    const img = safeLogoUrl(l.image);
    const cover = covers ? `<td width="46" style="width:46px;padding:0 14px 0 0;vertical-align:middle;">${img ? `<img src="${img}" width="46" alt="" style="display:block;width:46px;height:auto;border:0;" />` : `<div style="width:46px;height:62px;background:${p.sunken};"></div>`}</td>` : "";
    row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>`
      + `<td width="30" style="width:30px;vertical-align:middle;font-family:${FONT_MONO};font-size:11px;color:${p.subtle};">${String(i + 1).padStart(2, "0")}</td>${cover}`
      + `<td style="vertical-align:middle;font-family:${FONT_BODY};"><div style="font-size:15px;line-height:1.3;font-weight:600;color:${p.text};">${escText(l.title)}</div>${l.sub ? `<div style="font-size:13px;line-height:1.45;color:${p.subtle};">${escText(l.sub)}</div>` : ""}</td>`
      + `<td align="right" style="vertical-align:middle;text-align:right;white-space:nowrap;padding-left:12px;font-family:${FONT_BODY};font-size:15px;color:${p.text};">${escText(l.price || "")}</td></tr></table>`, `padding:12px 16px;border-bottom:1px solid ${p.hair};`);
  });
  const ledger = (Array.isArray(slip.ledger) ? slip.ledger : []).filter((e) => e && e[1] !== undefined && e[1] !== "");
  if (ledger.length) row(ledger.map(([label, value]) => pair(escText(label), escText(value), `padding:3px 0;font-family:${FONT_BODY};font-size:14px;color:${p.subtle};`, `padding:3px 0;font-family:${FONT_BODY};font-size:14px;color:${p.text};`)).join(""), "padding:10px 16px;");
  if (slip.total && slip.total[1]) row(pair(escText(slip.total[0] || "Total"), escText(slip.total[1]), monoLabel(p, `color:${p.text};vertical-align:bottom;`), `font-family:${FONT_DISPLAY};font-size:32px;line-height:1;color:${p.text};vertical-align:bottom;`), `padding:14px 16px;border-top:2px solid ${p.rule};`);
  if (slip.strip && (slip.strip[0] || slip.strip[1])) row(pair(escText(slip.strip[0] || ""), escText(slip.strip[1] || ""), monoLabel(p, `color:${RISO.ink};padding:11px 16px;`), monoLabel(p, `color:${RISO.ink};padding:11px 16px;`)).replace(/<td /g, '<td class="sl-keep" '), `background:${a};`);
  return `<table role="presentation" class="sl-rule sl-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;border:2px solid ${p.rule};border-collapse:separate;background:${p.card};box-shadow:6px 6px 0 ${a};">${rows.join("")}</table>`;
}

// Labelled blocks side by side under the slip ("Ship to" / "Delivery"). facts = [[label, [lines]]].
function slipFacts(facts, { theme = "light" } = {}) {
  const p = slipPalette(theme);
  const list = (Array.isArray(facts) ? facts : []).filter((f) => f && Array.isArray(f[1]) && f[1].some(Boolean));
  if (!list.length) return "";
  const cells = list.map(([label, lines]) => `<td class="sl-col" width="${Math.floor(100 / list.length)}%" style="vertical-align:top;padding:0 16px 0 0;"><div style="${monoLabel(p)}">${escText(label)}</div><div style="font-family:${FONT_BODY};font-size:14px;line-height:1.55;color:${p.text};">${lines.filter(Boolean).map(escText).join("<br/>")}</div></td>`).join("");
  return `<table role="presentation" class="sl-rule" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0;border-top:2px solid ${p.rule};"><tr><td style="height:16px;line-height:16px;font-size:0;" colspan="${list.length}">&nbsp;</td></tr><tr>${cells}</tr></table>`;
}

// Slip look only: the older note boxes (payment instructions, payment verified, downloads, pre-order,
// pickup) become flat ruled panels on the slip's sunken paper, so nothing amber, green or rounded remains.
function slipize(html, theme) {
  const p = slipPalette(theme);
  return String(html || "")
    .replace(/border:\s*1px solid #(d97706|10b981)20;?/gi, `border:2px solid ${p.rule};`)
    .replace(/border:\s*2px solid #111;?/gi, `border:2px solid ${p.rule};`)
    .replace(/#fffbeb|#ecfdf5/gi, p.sunken)
    .replace(/#d97706|#10b981/gi, p.accentText)
    .replace(/#451a03|#065f46/gi, p.text);
}

// The page around every slip email. headline and ref are plain text; inner is trusted HTML.
// footer: "customer" (reply line + shop links) or "owner" (link to the admin).
function slipLayout(inner, { headline = "", ref = "", preheader = "", logoUrl = "", accent = "", theme = "light", year = shopYear(), siteUrl = "", footer = "customer" } = {}) {
  const p = slipPalette(theme);
  const a = risoAccent(accent);
  const logo = safeLogoUrl(logoUrl);
  const site = /^https:\/\/[^\s"'<>]+$/i.test(String(siteUrl)) ? String(siteUrl).replace(/\/+$/, "") : "";
  const wordmark = logo
    ? `<img src="${logo}" alt="Lyricalmyrical Books" style="max-height:40px;width:auto;display:block;border:0;" />`
    : `<div class="sl-text" style="font-family:${FONT_DISPLAY};font-size:22px;line-height:1;letter-spacing:0.01em;text-transform:uppercase;color:${p.text};">Lyricalmyrical Books</div>`;
  const link = (path, label) => (site ? `<a href="${site}${path}" style="color:${p.subtle};text-decoration:underline;">${label}</a>` : label);
  const foot = footer === "owner"
    ? `Sent to you by your website.${site ? ` ${link("/admin", "Open the admin")}` : ""}`
    : `Questions? Just reply to this email.<br/>Lyricalmyrical Books${site ? ` &middot; ${link("/", "Shop")} &middot; ${link("/track", "Track an order")}` : ""}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="${theme === "dark" ? "dark" : "light dark"}">
<meta name="supported-color-schemes" content="${theme === "dark" ? "dark" : "light dark"}">
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Archivo:wght@400;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  body { margin:0; padding:0; background:${p.page}; color:${p.text}; font-family:${FONT_BODY}; }
  a { color:${p.text}; }
  h2, h3 { font-family:${FONT_DISPLAY}; font-weight:400; text-transform:uppercase; letter-spacing:0.01em; color:${p.text}; }
  h4 { font-family:${FONT_MONO}; font-weight:500; font-size:11px; letter-spacing:0.12em; text-transform:uppercase; color:${p.subtle}; }
  @media (max-width:520px) { .sl-pad { padding-left:18px !important; padding-right:18px !important; } .sl-h { font-size:38px !important; } .sl-col { display:block !important; width:100% !important; padding:0 0 14px !important; } }${theme === "dark" ? "" : `
  @media (prefers-color-scheme: dark) { .sl-page { background:#000000 !important; } .sl-text, .sl-page p, .sl-page td, .sl-page div { color:#faf6ec !important; } .sl-rule { border-color:#faf6ec !important; } .sl-card { background:#000000 !important; } .sl-sunk { background:#100f0d !important; } .sl-page td.sl-keep { color:#100f0d !important; } }`}
</style>
</head>
<body class="sl-page" style="margin:0;padding:0;background:${p.page};">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escText(preheader)}</div>` : ""}
<table role="presentation" class="sl-page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${p.page};"><tr><td align="center" style="padding:28px 0 36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
  <tr><td class="sl-pad" style="padding:0 32px;">
    <table role="presentation" class="sl-rule" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-bottom:2px solid ${p.rule};"><tr>
      <td style="padding:0 0 16px;vertical-align:bottom;">${wordmark}</td>
      <td align="right" style="padding:0 0 16px;vertical-align:bottom;text-align:right;white-space:nowrap;${monoLabel(p)}">${ref ? escText(ref) : ""}</td>
    </tr></table>
  </td></tr>
  <tr><td class="sl-pad" style="padding:26px 32px 0;font-family:${FONT_BODY};font-size:16px;line-height:1.6;color:${p.text};">
    ${headline ? `<h1 class="sl-h sl-text" style="margin:0 0 14px;font-family:${FONT_DISPLAY};font-weight:400;font-size:46px;line-height:0.98;letter-spacing:0.005em;text-transform:uppercase;color:${p.text};">${escText(headline)}</h1>` : ""}
    ${slipize(risoize(inner, a, theme), theme)}
  </td></tr>
  <tr><td class="sl-pad" style="padding:36px 32px 0;">
    <table role="presentation" class="sl-rule" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:2px solid ${p.rule};"><tr><td style="padding:14px 0 0;font-family:${FONT_BODY};font-size:12px;line-height:1.7;color:${p.subtle};">${foot}<br/>&copy; ${year} Lyricalmyrical Books</td></tr></table>
  </td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

// The shell for an email, by Settings › Notifications › Email look: "slip" or today's "classic".
function emailLayout(inner, opts = {}) {
  return opts.style === "slip" ? slipLayout(inner, opts) : risoLayout(inner, opts);
}

// The order table goes where {{items_table}} sits in the (already line-broken) body; a body
// without the placeholder gets the table under the button. Never both.
function placeItemsTable(bodyHtml, tableHtml) {
  const token = /\{\{\s*items_table\s*\}\}/g;
  const table = String(tableHtml || "").replace(/\s*\n\s*/g, " ");
  if (token.test(bodyHtml)) return { body: String(bodyHtml).replace(token, () => table), after: "" };
  return { body: String(bodyHtml), after: table };
}


export { RISO, RISO_THEMES, risoPalette, risoAccent, safeLogoUrl, risoButton, risoize, risoLayout, placeItemsTable, slipPalette, slipize, slipButton, slipBox, slipFacts, slipLayout, emailLayout, shopYear };
