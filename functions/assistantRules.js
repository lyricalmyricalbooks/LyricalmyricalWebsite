// The owner's standing rules for the Assistant ("reorder a book when it drops under 10 copies"), kept as they were said in
// `adminSecrets/assistant.rules` [{ id, at, text }]. The AI is told them with every question, and the two numbers the
// morning note works with (how few copies is low, after how many days a shop is reminded) are read out of them here,
// without an AI. A rule can only narrow or steer what the Assistant prepares: it can never add something it can't do.
const { Refused } = require("./assistantActions");
const { clean } = require("./assistantRecord");

const MAX_RULES = 20;
const MAX_CHARS = 200;
const LOW_COPIES = 5;
const REMIND_DAYS = 30;

const rulesOf = (own) => (Array.isArray(own?.rules) ? own.rules : []);
const ruleWords = (value) => clean(String(value ?? "").replace(/\s+/g, " "), MAX_CHARS);

/** The list with one more, or a plain refusal. The same rule said twice is kept once. */
function withRule(rules, { id, text, at }) {
  const words = ruleWords(text);
  if (!words) throw new Refused("Say what the rule is.");
  if (rules.some((r) => r.text.toLowerCase() === words.toLowerCase())) throw new Refused("It already follows that rule.");
  if (rules.length >= MAX_RULES) throw new Refused(`It follows ${MAX_RULES} rules already. Remove one first.`);
  return [...rules, { id, at, text: words }];
}

const UNDER = /\b(?:under|below|(?:fewer|less) than)\s+(\d{1,4})\b/i;
const DOWN_TO = /\b(?:down to|drops? to|gets? to|reach(?:es)?|at)\s+(\d{1,4})\b/i;
const STOCK = /\b(?:cop(?:y|ies)|stock|restock|re-?order|re-?print|running low|left)\b/i;
const OWED = /\b(?:remind|reminders?|owes?|owed|owing|unpaid|overdue|chase|invoices?)\b/i;
const AFTER = /\b(\d{1,3})\s+(day|week|month)s?\b/i;

/** { low, lowRule, remind, remindRule }: a book is low at `low` copies or fewer; the …Rule is the rule's id, "" = the usual. */
function numbersFrom(rules) {
  const out = { low: LOW_COPIES, lowRule: "", remind: REMIND_DAYS, remindRule: "" };
  for (const { id, text } of rules) {
    const under = UNDER.exec(text), downTo = DOWN_TO.exec(text), after = AFTER.exec(text);
    if (OWED.test(text) && after) {
      out.remind = Number(after[1]) * { day: 1, week: 7, month: 30 }[after[2].toLowerCase()];
      out.remindRule = id;
    } else if (STOCK.test(text) && (under || downTo)) {
      out.low = under ? Math.max(0, Number(under[1]) - 1) : Number(downTo[1]);
      out.lowRule = id;
    }
  }
  return out;
}

const settings = (db) => db.collection("adminSecrets").doc("assistant");
async function addRule({ db, now = () => new Date() }, text) {
  const ref = settings(db), at = now().toISOString();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const rules = withRule(rulesOf(snap.exists ? snap.data() : {}), { id: `r${Date.parse(at).toString(36)}`, text, at });
    tx.set(ref, { rules }, { merge: true });
    return rules;
  });
}
async function dropRule({ db }, id) {
  const ref = settings(db);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const rules = rulesOf(snap.exists ? snap.data() : {}).filter((r) => r.id !== id);
    tx.set(ref, { rules }, { merge: true });
    return rules;
  });
}

module.exports = { rulesOf, ruleWords, withRule, numbersFrom, addRule, dropRule };
