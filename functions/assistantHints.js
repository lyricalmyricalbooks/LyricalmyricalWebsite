// The Assistant sometimes picks a tool that is close to what the owner said, but not it. These are the mix-ups the practice
// found that the owner's own words settle: the tool is refused with the one that fits, so the AI puts it right in the same
// answer and the owner never sees the wrong card. Only wording that leaves no doubt belongs here.
"use strict";

const STANDING = /\b(?:always|never|from now on|remember|every ?time|whenever|each time|in (?:the )?future|going forward|as a rule|rules?|when(?:ever)?|if|don't ever|until i say|by default|usually)\b/i;
const CAME_BACK = /\b(?:came|come|brought|bring|coming|bringing) back\b|\bback from\b|\bleft ?over\b|\bunsold\b/i;
const MONEY_BACK = /\brefund|\bback\b|\breimburse|\breturn/i;

/** An edition the owner named that the inventory app doesn't count, of the book meant: { book, edition }, or null. */
function uncountedEdition(said, books, inventoryId) {
  for (const book of books) {
    const editions = book.editions || [];
    if (!editions.some((e) => e.inventoryId === inventoryId)) continue;
    const named = (e) => said.toLowerCase().includes(String(e.name || "").toLowerCase());
    const edition = editions.find((e) => !e.inventoryId && e.name && named(e));
    if (edition && !editions.some((e) => e.inventoryId === inventoryId && named(e))) return { book, edition };
  }
  return null;
}

/** Why this tool isn't what the owner asked for, said to the AI, or "". `said` = the owner's words in this conversation. */
function wrongTool(name, input, { said, books }) {
  const words = String(said || "").replace(/[’‘]/g, "'");
  if (name === "keep_rule" && !STANDING.test(words)) return "The owner didn't state a rule for you. They want something the shop already has to change: which books a code works on, its dates or its amount is change_code; anything else is change_books, change_setting or change_setup. Call that one now.";
  if (name === "refund_order" && /\bcancel/i.test(words) && !MONEY_BACK.test(words)) return "The owner said cancel, not refund. An order that was paid can't be cancelled, only refunded: say so in one sentence, name the order, and ask whether they want to refund it. Prepare nothing.";
  if (name === "ask_inventory" && input?.what === "fair" && CAME_BACK.test(words)) return "Copies that came back from a fair are plan_job with job fair_back, the fair's name, and the owner's own numbers in copies. Call that now, and nothing else.";
  if (name === "ask_inventory" && input?.what === "stock") {
    const found = uncountedEdition(words, books, input.inventoryId);
    if (found) return `The inventory app doesn't count the ${found.edition.name} edition of ${found.book.title}. Its stock is changed here: call change_books now with productId ${found.book.id}, variantId ${found.edition.id} and the new stock.`;
  }
  if (name === "plan_job" && input?.job === "launch" && /\bpre-?orders?\b/i.test(words) && !/\blaunch/i.test(words)) return "Taking pre-orders is one change to the book, not a launch: call change_books now with preorder true and its publicationDate, and nothing else.";
  return "";
}

module.exports = { wrongTool };
