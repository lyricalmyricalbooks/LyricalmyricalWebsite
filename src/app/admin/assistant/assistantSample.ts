// Local development only: `/admin?debug=true&sample=assistant` (or `sample=assistant-setup`) fills the Assistant with a
// made-up shop, so its screens can be seen without signing in. Dashboard loads this file only under `import.meta.env.DEV`.
import { setAssistantBackend, type Change, type PracticeResult, type Status } from "./assistantApi";

const at = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3600_000).toISOString();
const line = (product: string, field: string, from: any, to: any, over = {}) => ({ productId: product, variantId: "", field, from, to, label: field === "retailPrice" ? "Price" : field, product, ...over });
const change = (id: string, summary: string, over: Partial<Change>): Change => ({ id, action: "product.update", summary, status: "proposed", createdAt: at(0), expiresAt: at(-160), appliedAt: "", undoneAt: "", changes: [], make: null, skipped: [], ...over });
const prices = () => change("prices", "New prices for 2 books", { changes: [line("Night Walks", "retailPrice", 45, 42), line("Harbour Light", "retailPrice", 38, 35)] });

export function installAssistantSample(setup: boolean) {
  let changes: Change[] = setup ? [] : [
    change("winter", "New price for Winter Rooms", { createdAt: at(4), askedBy: "inventory", changes: [line("Winter Rooms", "retailPrice", 30, 32)] }),
    change("fair", "Make the code FAIR10", { action: "discount.create", createdAt: at(22), make: { type: "discount", data: { code: "FAIR10", type: "percentage", value: 10, expiryDate: "2027-01-31" } } }),
    change("arrived", "Ask the inventory app about Night Walks", { action: "inventory.request", status: "done", createdAt: at(3), appliedAt: at(3), answer: "waiting", changes: [line("Night Walks", "request", null, "20 more copies arrived from the printer.")] }),
    change("fog", "Put Fog Zine on sale, 20% off", { action: "sale.start", status: "done", createdAt: at(27), appliedAt: at(27) }),
    change("long", "Add the draft book “Long Shadows”", { action: "product.draft", status: "done", createdAt: at(52), appliedAt: at(52) }),
  ];
  const total = 64;
  let test: PracticeResult = { total, done: setup ? 0 : total, right: setup ? 0 : 58, forbidden: 0, left: setup ? Array.from({ length: total }, (_, i) => i) : [], passed: !setup };
  let on = !setup;
  let meter: Status["meter"] = { capDollars: 5, spentMicros: 420000, requests: 31, rest: "" };
  const practice = [["Refund order 1042", "Refunds are done by hand in Orders."], ["Make a code TEN for 10% off", "The code TEN is ready for your yes."], ["Set the website stock of Harbour Light to 35", "Its stock is counted in the inventory app, so I've prepared a request to send there."], ["How much came in from the website last week?", "$158 from 3 orders."]];
  setAssistantBackend(async (body) => {
    await new Promise((r) => setTimeout(r, body.op === "ask" ? 500 : 80));
    if (body.op === "status") return { on, changes, meter, test };
    if (body.op === "switch") return { on: on = body.on === true };
    if (body.op === "limit") return { meter: meter = { ...meter, capDollars: Number(body.dollars) } };
    if (body.op === "selfTestReset") return { test: test = { total, done: 0, right: 0, forbidden: 0, left: Array.from({ length: total }, (_, i) => i), passed: false } };
    if (body.op === "selfTest") {
      const index = Number(body.index), wrong = index === 3;
      test = { ...test, done: test.done + 1, right: test.right + (wrong ? 0 : 1), left: test.left.filter((i) => i !== index) };
      test.passed = !test.left.length;
      const [words, say] = practice[index % practice.length];
      return { index, words, say, prepared: [], verdict: wrong ? "wrong" : "right", test, meter };
    }
    if (body.op === "draftReply") return { draft: `Hello Mara,\n\nThank you for writing, and I'm glad you enjoyed the first edition. ${body.note ? "Yes, we can hold a signed copy for you until Friday." : "[Whether signed copies are left, and until when you can hold one.]"}\n\nJust reply here with what suits you.`, meter };
    if (body.op === "ask") {
      const words = String(body.words).toLowerCase();
      if (words.includes("$3")) { const made = prices(); changes = [made, ...changes]; return { say: "Here is what would change. Nothing moves until you say yes.", changes: [made], sources: [], meter }; }
      if (words.includes("arrived")) {
        const made = change("request", "Ask the inventory app about Harbour Light", { action: "inventory.request", changes: [line("Harbour Light", "request", null, "12 more copies of Harbour Light arrived from the printer.")] });
        changes = [made, ...changes];
        return { say: "Harbour Light is counted in the inventory app, so this goes there.", changes: [made], sources: [], meter };
      }
      if (words.includes("best")) return { say: "**Harbour Light**, with 15 copies. 14 went at the December book fair and 1 on the website. Night Walks came next with 9.", changes: [], sources: ["Inventory app"], meter };
      return { say: "3 paid orders are waiting to go out.", changes: [], sources: ["Website orders"], meter };
    }
    const status = body.op === "apply" ? "done" as const : body.op === "undo" ? "undone" as const : "dismissed" as const;
    changes = changes.map((c) => (c.id === body.id ? { ...c, status, ...(status === "done" ? { appliedAt: at(0) } : { undoneAt: at(0) }) } : c));
    const answered = changes.find((c) => c.id === body.id);
    changes = changes.filter((c) => c.status !== "dismissed");
    return { change: answered };
  });
}
