// Everything in the admin that can change something, read from the code itself, so a new button can't be added without
// deciding whether the Assistant can do it (scripts/everyButton.test.ts, scripts/everyButton.map.mjs).
//
// A "way to change something" is one call that writes to the shop: a Firestore, Storage or Auth write, or a call to the
// shop's server. It is named by its file and the function around it: "api › refundOrder", "Messages › remove".
import ts from "@typescript/typescript6";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WRITES = new Set(["setDoc", "updateDoc", "addDoc", "deleteDoc", "writeBatch", "runTransaction", "uploadBytes", "uploadBytesResumable", "uploadString", "deleteObject", "functionFetch", "fetch", "signOut", "signInWithPopup"]);
const SKIP = /\.test\.tsx?$|\.d\.ts$|Fixture|fixture|[Ss]ample\.ts$|\/updates\//;

function* sources(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const at = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sources(at);
    else if (/\.tsx?$/.test(entry.name) && !SKIP.test(at)) yield at;
  }
}

/** The name of the outermost function a call sits in: a component's own handler counts by its handler. */
function around(node, isComponentFile) {
  const names = [];
  for (let n = node.parent; n; n = n.parent) {
    if (!ts.isFunctionLike(n)) continue;
    const named = n.name?.getText() || (n.parent && (ts.isVariableDeclaration(n.parent) || ts.isPropertyAssignment(n.parent) || ts.isPropertyDeclaration(n.parent)) ? n.parent.name.getText() : "")
      || (n.parent && ts.isCallExpression(n.parent) && ts.isVariableDeclaration(n.parent.parent) ? n.parent.parent.name.getText() : "");
    if (named) names.push(named);
  }
  if (!names.length) return "(on load)";
  const outer = names.at(-1);
  return isComponentFile && names.length > 1 && /^[A-Z]/.test(outer) ? names.at(-2) : outer;
}

/** One server call often holds many buttons: each of its own named steps counts, "step › dispatch". */
function stepsIn(root) {
  const read = (file) => readFileSync(path.join(root, file), "utf8");
  const quoted = (words) => [...words.matchAll(/"([\w-]+)"/g)].map((m) => m[1]);
  const between = (file, pattern) => {
    const found = pattern.exec(read(file));
    if (!found) throw new Error(`${file} changed shape: tell scripts/everyButton.mjs where its steps are named.`);
    return quoted(found[1]);
  };
  const steps = [
    ...between("admin/api.ts", /fulfillmentAction: async \(id: string, action: ([^,]+),/).map((s) => `order › ${s}`),
    ...between("../shared/giftCardActions.ts", /giftCardOp = oneOf\(\[([^\]]+)\]/).map((s) => `gift card › ${s}`),
    ...between("admin/inventoryLinkApi.ts", /type LinkOp = ([^;]+);/).map((s) => `inventory link › ${s}`),
    ...[...read("admin/ReturnWorkbench.tsx").matchAll(/\brun\("(\w+)"\)/g)].map((m) => `return › ${m[1]}`),
  ];
  for (const file of ["backupCalls.ts", "healthCheck.ts", "GmailSendingCard.tsx", "NotificationEditor.tsx", "emailSettings.ts", "googleAnalytics.ts"]) {
    for (const [, action, op] of read(`admin/${file}`).matchAll(/\{\s*action: "(\w+)"(?:, op: "(\w+)")?/g)) steps.push(`server › ${action}${op ? ` ${op}` : ""}`);
  }
  return steps;
}

/** Everything in the admin that changes something: `root` is src/app. Shopper pages aren't the owner's buttons. */
export function everyButton(root = "src/app") {
  const calls = waysToChange(root).filter((name) => /^(admin|lib\/reviews)/.test(name));
  return [...new Set([...calls, ...stepsIn(root)])].sort();
}

/** What is wrong with the map: buttons it leaves out, lines about none, one said twice, abilities there are none of. */
export function problems(found, { LOOKS, BY, OWN, NOT_YET, UNUSED }, abilities) {
  const lists = [LOOKS, UNUSED, ...[BY, OWN, NOT_YET].flatMap((group) => Object.values(group))].flat();
  return {
    missing: found.filter((name) => !lists.includes(name)),
    gone: lists.filter((name) => !found.includes(name)),
    twice: lists.filter((name, i) => lists.indexOf(name) !== i),
    unable: Object.keys(BY).filter((name) => !abilities.includes(name)),
  };
}

export function waysToChange(root = "src/app") {
  const found = new Set();
  for (const file of sources(root)) {
    const words = readFileSync(file, "utf8");
    if (![...WRITES].some((w) => words.includes(`${w}(`) || words.includes(`${w}<`))) continue;
    const tree = ts.createSourceFile(file, words, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const name = path.relative(root, file).replace(/\\/g, "/").replace(/\.tsx?$/, "");
    const visit = (node) => {
      if (ts.isCallExpression(node) && WRITES.has(ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : node.expression.getText(tree))) found.add(`${name} › ${around(node, file.endsWith("x"))}`);
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return [...found].sort();
}

// node scripts/everyButton.mjs: how far it is, and what the Assistant can't do yet.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const map = await import("./everyButton.map.mjs"), count = (group) => Object.values(group).flat().length;
  console.log(`${everyButton().length} ways to change something: the Assistant does ${count(map.BY)}, ${count(map.OWN)} are always the owner's own, ${count(map.NOT_YET)} it can't do yet.`);
  for (const [where, names] of Object.entries(map.NOT_YET)) console.log(`\n${where}\n  ${names.join("\n  ")}`);
}
