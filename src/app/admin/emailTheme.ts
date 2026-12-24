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
// The checkout's order box, mailed: white page, one plain typeface, a black button, a ruled order box with
// an accent offset shadow and ruled rows under it. "dark" draws the same on black with white rules.
// Built from tables with inline styles so Gmail, Apple Mail and Outlook keep the layout.
const escText = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Whites here are #fefefe, not #ffffff: risoize turns white text to ink for the classic accent buttons.
const slipPalette = (theme) => {
  const p = risoPalette(theme);
  return theme === "dark"
    ? { ...p, page: "#000000", card: "#0d0d0d", sunken: "#0d0d0d", text: "#fefefe", rule: "#fefefe", subtle: "#a9a9a9", hair: "#444444", onRule: "#000000" }
    : { ...p, page: "#ffffff", card: "#ffffff", sunken: "#f4f4f4", text: "#0b0b0b", rule: "#0b0b0b", subtle: "#5c5c5c", hair: "#d4d4d4", onRule: "#fefefe" };
};
const slipType = (size, line, color, extra = "") => `font-family:${FONT_BODY};font-size:${size}px;line-height:${line}px;color:${color};${extra}`;

// The words the slip look starts with, for the emails that have their own. An email still holding the older default
// words (or none) gets these; words the owner wrote are never touched. The classic look keeps the older words.
const SLIP_WORDS = {
  order_confirmation: {
    headline: "Thank you, {{first_name}}", body: "Your order is in.", buttonText: "Track your order", signoff: "",
    boxTitle: "Your order", packTitle: "We pack your books", packText: "You get another email when they leave us.",
    arriveTitle: "They arrive", arriveText: "Usually {{days}} business days after they ship.", goingTitle: "Going to",
  },
  shipping_confirmation: {
    headline: "On its way, {{first_name}}", body: "Your books left us on {{ship_date}}.", buttonText: "Follow your parcel", signoff: "",
    boxTitle: "In this parcel", arriveText: "Usually {{days}} business days from the day they left.", goingTitle: "Going to",
  },
};
const OLD_WORDS = {
  order_confirmation: { body: "Hi {{customer_name}}, Thank you for your purchase! We've received your order and are preparing it for shipment. We will send you another email when it has shipped.", buttonText: "View your order" },
  shipping_confirmation: { body: "Hi {{customer_name}}, Good news! Your order {{order_id}} has shipped with {{tracking_carrier}} and is on its way. Tracking number: {{tracking_number}} Use the button below to follow your parcel on the carrier's website.", buttonText: "Track your shipment" },
};
const OLD_SIGNOFF = /^(thanks|best),?\s*(the )?lyricalmyrical (team|books)$/i;
const oneLine = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
function slipWords(templateId, template) {
  const fresh = SLIP_WORDS[templateId];
  if (!fresh) return template || {};
  const old = OLD_WORDS[templateId];
  const out = { ...fresh, ...Object.fromEntries(Object.entries(template || {}).filter(([k, v]) => v !== undefined && (v !== "" || ["body", "buttonText", "signoff"].includes(k)))) };
  for (const key of ["body", "buttonText"]) if (oneLine(out[key]) === old[key]) out[key] = fresh[key];
  if (OLD_SIGNOFF.test(oneLine(out.signoff))) out.signoff = fresh.signoff;
  return out;
}
// "Thank you, {{first_name}}" without a name reads "Thank you".
const slipHeadline = (text) => oneLine(text).replace(/\s+([,.!?])/g, "$1").replace(/,+$/, "").replace(/,([.!?])/g, "$1");
const slipFirstName = (name) => oneLine(name).split(" ")[0] || "";
// "3-7" reads "3 to 7", and one day is "1 business day".
const slipDays = (text, days) => (/^1$/.test(oneLine(days)) ? String(text).replace(/business days/i, "business day") : String(text))
  .replace(/\{\{\s*days\s*\}\}/g, () => oneLine(days).replace(/^(\d+)\s*[-–]\s*(\d+)$/, "$1 to $2"));

// The ruled rows under the box: what happens next, or where the parcel is. words = slipWords(...).
// about = { days, terms, address: "one line", place: { method: "pickup" | "local_delivery", name, lines }, digital, carrier, number }
function slipSteps(templateId, words, about = {}) {
  const arrives = about.days ? slipDays(words.arriveText, about.days) : oneLine(about.terms);
  const going = about.address ? [[words.goingTitle, [about.address]]] : [];
  if (templateId === "shipping_confirmation") {
    const parcel = [about.carrier, about.number].filter(Boolean).join(", ");
    return [...(parcel || arrives ? [[parcel || words.headline.split(",")[0], arrives ? [arrives] : []]] : []), ...going];
  }
  if (about.digital) return [];
  if (about.place) {
    const ready = about.place.method === "pickup" ? "You get another email when they are ready to pick up." : "You get another email on the day we bring them.";
    return [[words.packTitle, [ready]], [about.place.name, about.place.lines || []], ...(about.place.method === "pickup" ? [] : going)];
  }
  return [[words.packTitle, [words.packText]], ...(arrives ? [[words.arriveTitle, [arrives]]] : []), ...going];
}

// One solid button that Outlook still draws (the colour sits on the table cell, not only the link). Full width on phones.
function slipButton(href, label, accent, theme) {
  const p = slipPalette(theme);
  return `<table role="presentation" class="sl-wide" cellpadding="0" cellspacing="0" border="0" style="margin:30px 0 0;border-collapse:separate;"><tr><td class="sl-btn" align="center" bgcolor="${p.rule}" style="background:${p.rule};text-align:center;"><a href="${href}" style="display:block;padding:18px 34px;text-decoration:none;${slipType(13, 18, p.onRule, "font-weight:800;letter-spacing:0.14em;text-transform:uppercase;")}">${label}</a></td></tr></table>`;
}

// The order box. Every value is plain text (escaped here); covers must be https images.
// slip = { title, number, date, lines: [{ title, sub, price, image }], ledger: [[label, value]], total: [label, value],
//          tracking: [label, number], strip: [left, right] }
function slipBox(slip, { accent = "", theme = "light" } = {}) {
  if (!slip) return "";
  const p = slipPalette(theme);
  const a = risoAccent(accent);
  const rows = [];
  const row = (inner, style = "") => rows.push(`<tr><td class="sl-in" style="padding:0 26px;${style}">${inner}</td></tr>`);
  const pair = (left, right, lStyle, rStyle) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="${lStyle}">${left}</td><td align="right" style="text-align:right;white-space:nowrap;padding-left:12px;${rStyle}">${right}</td></tr></table>`;
  const sub = [slip.number, slip.date].filter(Boolean).join(", ");
  row(`<div style="${slipType(22, 28, p.text, "font-weight:500;")}">${escText(slip.title || "Your order")}</div>${sub ? `<div class="sl-mute" style="${slipType(14, 18, p.subtle, "padding-top:4px;")}">${escText(sub)}</div>` : ""}`, "padding-top:26px;");
  if (slip.tracking && slip.tracking[1]) row(`<div class="sl-mute" style="${slipType(14, 18, p.subtle)}">${escText(slip.tracking[0] || "Tracking number")}</div><div style="${slipType(17, 24, p.text, "font-weight:600;word-break:break-all;")}">${escText(slip.tracking[1])}</div>`, "padding-top:18px;");
  const lines = (Array.isArray(slip.lines) ? slip.lines : []).filter(Boolean);
  const covers = lines.some((l) => safeLogoUrl(l.image));
  for (const l of lines) {
    const img = safeLogoUrl(l.image);
    const cover = covers ? `<td width="70" style="width:70px;padding:0 16px 0 0;vertical-align:middle;">${img ? `<img src="${img}" width="70" alt="" class="sl-cov" style="display:block;width:70px;height:auto;border:0;" />` : `<div class="sl-sunk" style="width:70px;height:91px;background:${p.sunken};"></div>`}</td>` : "";
    row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cover}`
      + `<td style="vertical-align:middle;"><div style="${slipType(16, 20, p.text, "font-weight:600;")}">${escText(l.title)}</div>${l.sub ? `<div class="sl-mute" style="${slipType(14, 18, p.subtle, "padding-top:4px;")}">${escText(l.sub)}</div>` : ""}</td>`
      + `${l.price ? `<td align="right" style="vertical-align:middle;text-align:right;white-space:nowrap;padding-left:12px;${slipType(15, 20, p.text)}">${escText(l.price)}</td>` : ""}</tr></table>`, "padding-top:22px;");
  }
  const ledger = (Array.isArray(slip.ledger) ? slip.ledger : []).filter((e) => e && e[1] !== undefined && e[1] !== "");
  if (ledger.length) row(ledger.map(([label, value]) => pair(`<span class="sl-mute" style="color:${p.subtle};">${escText(label)}</span>`, escText(value), `padding:5px 0;${slipType(15, 20, p.subtle)}`, `padding:5px 0;${slipType(15, 20, p.text)}`)).join(""), "padding-top:17px;");
  if (slip.total && slip.total[1]) row(`<div class="sl-hair" style="border-top:1px solid ${p.hair};font-size:0;line-height:0;height:16px;">&nbsp;</div>${pair(escText(slip.total[0] || "Total"), escText(slip.total[1]), `vertical-align:bottom;${slipType(16, 28, p.text, "font-weight:600;")}`, `vertical-align:bottom;${slipType(30, 34, p.text)}`)}`, "padding-top:17px;");
  const strip = (Array.isArray(slip.strip) ? slip.strip : []).filter(Boolean).join(", ");
  if (strip && strip !== slip.total?.[0]) row(`<div style="${slipType(15, 20, p.text, "font-weight:600;")}">${escText(strip)}</div>`, "padding-top:20px;");
  rows.push(`<tr><td style="height:26px;line-height:26px;font-size:0;">&nbsp;</td></tr>`);
  return `<table role="presentation" class="sl-rule sl-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:32px 0 0;border:2px solid ${p.rule};border-collapse:separate;background:${p.card};box-shadow:6px 6px 0 ${a};">${rows.join("")}</table>`;
}

// Ruled rows under the box ("We pack your books", "Going to"). facts = [[title, [lines]]].
function slipFacts(facts, { theme = "light" } = {}) {
  const p = slipPalette(theme);
  const list = (Array.isArray(facts) ? facts : []).filter((f) => f && f[0] && Array.isArray(f[1]) && (f[1].some(Boolean) || f[1].length === 0));
  if (!list.length) return "";
  const rows = list.map(([title, lines], i) => `<tr><td class="${i ? "sl-hair" : "sl-rule"}" style="padding:18px 0;border-top:${i ? `1px solid ${p.hair}` : `3px solid ${p.rule}`};"><div style="${slipType(17, 23, p.text, "font-weight:600;")}">${escText(title)}</div>${lines.some(Boolean) ? `<div class="sl-mute" style="${slipType(15, 22, p.subtle, "padding-top:3px;")}">${lines.filter(Boolean).map(escText).join("<br/>")}</div>` : ""}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:38px 0 0;">${rows}</table>`;
}

// Slip look only: the older note boxes (payment instructions, payment verified, downloads, pre-order,
// pickup) become flat ruled panels, so nothing amber, green, purple or rounded remains.
function slipize(html, theme) {
  const p = slipPalette(theme);
  const old = risoPalette(theme);
  return String(html || "")
    .replace(/border:\s*1px solid #(d97706|10b981)20;?/gi, `border:2px solid ${p.rule};`)
    .replace(/border:\s*2px solid #111;?/gi, `border:2px solid ${p.rule};`)
    .replace(/#fffbeb|#ecfdf5/gi, p.sunken)
    .replace(new RegExp(`background:\\s*${old.sunken}`, "gi"), `background:${p.sunken}`)
    .replace(/#d97706|#10b981/gi, p.text)
    .replace(/#451a03|#065f46/gi, p.text)
    .replace(new RegExp(`background:#[0-9a-f]{3,8};color:${RISO.ink};border:2px solid ${old.rule};`, "gi"), `background:${p.rule};color:${p.onRule};`)
    .split(old.accentText).join(p.text)
    .split(old.hair).join(p.hair)
    .replace(/font-size:\s*1[0-2]px/g, "font-size:13px")
    .split(FONT_MONO).join(FONT_BODY);
}

// The page around every slip email. headline and ref are plain text; inner is trusted HTML.
// footer: "customer" (reply line + shop links) or "owner" (link to the admin). orderUrl: this order's own page.
function slipLayout(inner, { headline = "", ref = "", preheader = "", logoUrl = "", accent = "", theme = "light", year = shopYear(), siteUrl = "", orderUrl = "", footer = "customer" } = {}) {
  const p = slipPalette(theme);
  const a = risoAccent(accent);
  const logo = safeLogoUrl(logoUrl);
  const web = (url) => (/^https:\/\/[^\s"'<>]+$/i.test(String(url)) ? String(url) : "");
  const site = web(siteUrl).replace(/\/+$/, "");
  const wordmark = logo
    ? `<img src="${logo}" alt="Lyricalmyrical Books" style="max-height:40px;width:auto;display:block;border:0;" />`
    : `<div class="sl-text" style="${slipType(22, 24, p.text, "text-transform:uppercase;")}">Lyricalmyrical Books</div>`;
  const link = (href, label) => `<a href="${href.replace(/&(?!amp;)/g, "&amp;")}" class="sl-text" style="color:${p.text};text-decoration:underline;">${label}</a>`;
  const links = site ? [link(`${site}/`, "Shop"), link(web(orderUrl) || `${site}/track`, "Your order"), link(`${site}/page/policy-returns`, "Returns")].join(`&nbsp;&nbsp;&nbsp;&nbsp; `) : "";
  const foot = footer === "owner"
    ? `Sent to you by your website.${site ? ` ${link(`${site}/admin`, "Open the admin")}` : ""}`
    : `Questions? Just reply to this email.${links ? `<div style="padding-top:12px;font-size:14px;line-height:22px;">${links}</div>` : ""}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="${theme === "dark" ? "dark" : "light dark"}">
<meta name="supported-color-schemes" content="${theme === "dark" ? "dark" : "light dark"}">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
  body { margin:0; padding:0; background:${p.page}; color:${p.text}; font-family:${FONT_BODY}; }
  a { color:${p.text}; }
  h2, h3, h4 { font-family:${FONT_BODY}; font-weight:600; font-size:17px !important; line-height:23px; letter-spacing:0 !important; text-transform:none !important; color:${p.text}; }
  @media screen { .sl-cov { height:91px !important; object-fit:cover; } }
  @media (max-width:520px) { .sl-pad { padding-left:20px !important; padding-right:20px !important; } .sl-in { padding-left:20px !important; padding-right:20px !important; } .sl-h { font-size:36px !important; line-height:38px !important; } .sl-wide { width:100% !important; } }${theme === "dark" ? "" : `
  @media (prefers-color-scheme: dark) { .sl-page { background:#000000 !important; } .sl-text, .sl-page p, .sl-page td, .sl-page div, .sl-page h3 { color:#ffffff !important; } .sl-page .sl-mute, .sl-page .sl-lead, .sl-page .sl-lead p { color:#a9a9a9 !important; } .sl-rule { border-color:#ffffff !important; } .sl-hair { border-color:#444444 !important; } .sl-card, .sl-sunk { background:#0d0d0d !important; } .sl-page td.sl-btn { background:#ffffff !important; } .sl-page td.sl-btn a { color:#000000 !important; } }`}
</style>
</head>
<body class="sl-page" style="margin:0;padding:0;background:${p.page};">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escText(preheader)}</div>` : ""}
<table role="presentation" class="sl-page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${p.page};"><tr><td align="center" style="padding:32px 0 36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
  <tr><td class="sl-pad" style="padding:0 40px;">
    <table role="presentation" class="sl-rule" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-bottom:2px solid ${p.rule};"><tr>
      <td style="padding:0 0 22px;vertical-align:bottom;">${wordmark}</td>
      <td align="right" class="sl-mute" style="padding:0 0 22px;vertical-align:bottom;text-align:right;white-space:nowrap;${slipType(14, 20, p.subtle)}">${ref ? escText(ref) : ""}</td>
    </tr></table>
  </td></tr>
  <tr><td class="sl-pad" style="padding:40px 40px 0;${slipType(17, 25, p.text)}">
    ${headline ? `<h1 class="sl-h sl-text" style="margin:0 0 10px;${slipType(46, 47, p.text, "font-weight:400;letter-spacing:-0.02em;text-transform:uppercase;")}">${escText(headline)}</h1>` : ""}
    ${slipize(risoize(inner, a, theme), theme)}
  </td></tr>
  <tr><td class="sl-pad" style="padding:20px 40px 0;">
    <table role="presentation" class="sl-rule" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:2px solid ${p.rule};"><tr><td style="padding:20px 0 0;${slipType(15, 22, p.text)}">${foot}<div class="sl-mute" style="${slipType(13, 20, p.subtle, "padding-top:12px;")}">&copy; ${year} Lyricalmyrical Books</div></td></tr></table>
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


export { RISO, RISO_THEMES, risoPalette, risoAccent, safeLogoUrl, risoButton, risoize, risoLayout, placeItemsTable, slipPalette, slipize, slipButton, slipBox, slipFacts, slipLayout, slipWords, slipSteps, slipHeadline, slipFirstName, SLIP_WORDS, emailLayout, shopYear };
