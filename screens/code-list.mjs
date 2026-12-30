// The full list, read from the code: every pop-up, menu, fold, question box and view a React app can draw.
// Each one is named by where it is written (file, component, title), never by line number, so the name survives edits.
import fs from "node:fs";
import path from "node:path";

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};
const isTest = (f) => /\.(test|spec|bench)\.[jt]sx?$/.test(f);

/** Words of a title as written: a plain string, a template (its gaps become *), or both sides of a choice. */
function words(ts, node) {
  if (!node) return [];
  if (ts.isJsxExpression(node)) return words(ts, node.expression);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return [node.head.text + node.templateSpans.map((s) => "*" + s.literal.text).join("")];
  if (ts.isConditionalExpression(node)) return [...words(ts, node.whenTrue), ...words(ts, node.whenFalse)];
  if (ts.isParenthesizedExpression(node)) return words(ts, node.expression);
  if (ts.isBinaryExpression(node)) return [...words(ts, node.left), ...words(ts, node.right)];
  return ["*"];
}
const slug = (s) => s.replace(/\s+/g, " ").trim().slice(0, 60);

/** The list a `.map` draws this from, when there is one. */
function mappedOver(ts, node) {
  for (let n = node.parent; n; n = n.parent) if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "map") return n.expression.expression;
  return null;
}

/** Reads the names in a list of tabs as written: ids or words, through `.map`, `.filter`, spreads and named constants. */
function constants(ts, sources) {
  const byFile = new Map(), anywhere = new Map();
  for (const [file, sf] of sources) {
    const own = new Map();
    const visit = (n) => {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) { own.set(n.name.text, n.initializer); anywhere.set(n.name.text, [file, n.initializer]); }
      ts.forEachChild(n, visit);
    };
    visit(sf);
    byFile.set(file, own);
  }
  const read = (file, node, depth = 0) => {
    if (!node || depth > 16) return [];
    const go = (n, f = file) => read(f, n, depth + 1);
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return go(node.expression);
    if (ts.isSpreadElement(node)) return go(node.expression);
    if (ts.isConditionalExpression(node)) return [...go(node.whenTrue), ...go(node.whenFalse)];
    if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap((e) => (ts.isArrayLiteralExpression(e) ? go(e.elements[0]) : go(e)));
    if (ts.isObjectLiteralExpression(node)) {
      const id = node.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === "id");
      return id ? go(id.initializer) : [];
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const on = go(node.expression.expression);
      if (on.length) return on;
      // `ids.map((id) => ({ id, … }))` over something built while running: nothing to read.
      return [];
    }
    if (ts.isIdentifier(node)) {
      const own = byFile.get(file)?.get(node.text);
      if (own) return go(own);
      const far = anywhere.get(node.text);
      return far ? go(far[1], far[0]) : [];
    }
    return [];
  };
  return { read };
}

/**
 * @param ts      the TypeScript library with a JavaScript interface (typescript6 in our apps)
 * @param root    folder the names are relative to
 * @param dirs    folders under root to read
 * @param look    { popups, menus, folds: tag names; kit: files that only define shared parts; skip: files to leave out }
 */
export function codeList({ ts, root, dirs, look }) {
  const popups = new Set(look.popups), menus = new Set(look.menus), folds = new Set(["details", ...(look.folds || [])]);
  const items = new Map(), sites = {}, kit = new Set(look.kit || []);
  const files = dirs.flatMap((d) => (fs.statSync(path.join(root, d)).isDirectory() ? walk(path.join(root, d)) : [path.join(root, d)]))
    .filter((f) => /\.[jt]sx$/.test(f) && !isTest(f)).map((f) => path.relative(root, f).split(path.sep).join("/")).filter((f) => !(look.skip || []).some((s) => f.startsWith(s))).sort();
  const sources = files.map((file) => [file, ts.createSourceFile(file, fs.readFileSync(path.join(root, file), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)]);
  // The lists tabs are drawn from often sit in a plain .ts file beside the screen.
  const plain = walk(path.join(root, "src")).filter((f) => f.endsWith(".ts") && !isTest(f) && !f.includes("/updates/")).map((f) => path.relative(root, f).split(path.sep).join("/")).sort();
  const consts = constants(ts, [...sources, ...plain.map((file) => [file, ts.createSourceFile(file, fs.readFileSync(path.join(root, file), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)])]);
  for (const [file, sf] of sources) {
    const inKit = kit.has(file), counts = {};
    const name = (kind, comp, tag, title) => {
      const base = `${file}#${comp}${tag ? `/${tag}` : ""}${title ? `[${slug(title)}]` : ""}`;
      const n = (counts[base] = (counts[base] || 0) + 1);
      return n > 1 ? `${base}~${n}` : base;
    };
    const visit = (node, comp) => {
      // A component is a function with a capital letter, or a variable holding one (memo and forwardRef included).
      if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text)) comp = node.name.text;
      else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && /^[A-Z]/.test(node.name.text) && node.initializer
        && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer) || ts.isCallExpression(node.initializer))) comp = node.name.text;
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
        const tag = opening ? opening.tagName.getText(sf) : "";
        const attr = (n) => opening?.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === n)?.initializer;
        const role = words(ts, attr("role"))[0];
        const kind = popups.has(tag) || role === "dialog" || role === "alertdialog" ? "popup" : menus.has(tag) || role === "menu" || attr("aria-haspopup") ? "menu"
          : (folds.has(tag) && (tag === "details" || opening?.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === "collapsible"))) || attr("aria-expanded") ? "fold" : "";
        const titles = [...words(ts, attr("title")), ...(attr("title") ? [] : words(ts, attr("label") || attr("aria-label")))];
        const title = kind ? titles.filter((t) => t !== "*").join(" or ") : "";
        const id = name(kind, comp || "file", tag || "fragment", title);
        const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        sites[`${file}:${line + 1}:${character + 1}`] = [id, `${file}#${comp || "file"}`];
        if (!inKit && comp && !items.has(`${file}#${comp}`)) items.set(`${file}#${comp}`, { id: `${file}#${comp}`, kind: "view", file, name: comp });
        if (kind && !inKit) items.set(id, { id, kind, file, name: title || comp || file, in: comp || "" });
        // Every tab of every tab bar, by name. A bar whose tabs can't be read from the code is listed once, as a bar.
        if (!inKit && (tag === "Tabs" || tag === "TabBar" || role === "tab")) {
          const label = slug(words(ts, attr("label") || attr("aria-label")).filter((t) => t !== "*").join(" or "));
          const from = role === "tab" ? mappedOver(ts, node) : attr("tabs")?.expression;
          const names = from ? consts.read(file, from) : role === "tab" ? words(ts, attr("aria-label")).filter((t) => t !== "*") : [];
          const bar = `${file}#${comp || "file"}/tabs${label ? `[${label}]` : ""}`;
          for (const t of names.length ? names : ["?"]) {
            const tid = `${bar}:${slug(t)}`;
            if (!items.has(tid)) items.set(tid, { id: tid, kind: "tab", file, name: t, in: comp || "" });
          }
        }
      }
      // Questions asked from code: ask({ title, message }) or prompt({ title, label }).
      if (!inKit && ts.isCallExpression(node) && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0]) && /^(ask|confirm|prompt|askFor|askConfirm|askPrompt|confirmDialog|promptDialog)/i.test(node.expression.getText(sf))) {
        const get = (n) => node.arguments[0].properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === n)?.initializer;
        if (get("title") && (get("message") || get("label"))) {
          const t = words(ts, get("title"));
          const id = name("ask", comp || "file", "ask", t.join(" or "));
          items.set(id, { id, kind: "ask", file, name: t.join(" or "), titles: t, in: comp || "" });
        }
      }
      // A layer put straight on the page, and the browser's own grey boxes, are screens too.
      if (!inKit && ts.isCallExpression(node)) {
        const call = node.expression.getText(sf);
        if (/(^|\.)createPortal$/.test(call)) { const id = name("layer", comp || "file", "portal", ""); items.set(id, { id, kind: "layer", file, name: comp || file, in: comp || "" }); }
        if (/^window\.(confirm|prompt|alert)$/.test(call)) { const t = words(ts, node.arguments[0]), id = name("box", comp || "file", call, t.join(" or ")); items.set(id, { id, kind: "box", file, name: t.join(" or "), in: comp || "" }); }
      }
      ts.forEachChild(node, (c) => visit(c, comp));
    };
    visit(sf, "");
  }
  return { items: [...items.values()], sites, files };
}

/** What the code sends or prints: one line per email subject, and every file that makes a printed page. */
export function papers({ root, mail = [], mailSkip = [], print = [], printSkip = [] }) {
  const items = [];
  const files = (dirs, ext) => dirs.flatMap((d) => walk(path.join(root, d))).filter((f) => !f.includes("node_modules")).filter((f) => ext.test(f) && !isTest(f)).map((f) => path.relative(root, f).split(path.sep).join("/")).sort();
  for (const file of files(mail, /\.[cm]?[jt]s$/).filter((f) => !mailSkip.includes(f))) {
    const counts = {};
    for (const m of fs.readFileSync(path.join(root, file), "utf8").matchAll(/\bsubject:\s*(`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g)) {
      const words = slug(m[1].slice(1, -1).replace(/\$\{[^}]*\}/g, "*")) || "*", n = (counts[words] = (counts[words] || 0) + 1);
      items.push({ id: `email:${file}[${words}]${n > 1 ? `~${n}` : ""}`, kind: "email", file, name: words });
    }
  }
  for (const file of files(print, /\.([jt]sx?|css)$/).filter((f) => !printSkip.some((s) => f.startsWith(s)))) if (/window\.print|\.print\(\)|@media print/.test(fs.readFileSync(path.join(root, file), "utf8"))) items.push({ id: `print:${file}`, kind: "print", file, name: path.basename(file) });
  return items;
}
