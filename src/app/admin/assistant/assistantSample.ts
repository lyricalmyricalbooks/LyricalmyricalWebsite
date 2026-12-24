// Local development only: `/admin?debug=true&sample=assistant` (or `sample=assistant-setup`) fills the Assistant with a
// made-up shop, so its screens can be seen without signing in. Dashboard loads this file only under `import.meta.env.DEV`.
import { setAssistantBackend, type Change, type Entry, type Goal, type Hushed, type JobInput, type Lesson, type NoteItem, type Plan, type PracticeResult, type Rule, type Status } from "./assistantApi";

const at = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3600_000).toISOString();
const line = (product: string, field: string, from: any, to: any, over = {}) => ({ productId: product, variantId: "", field, from, to, label: field === "retailPrice" ? "Price" : field, product, ...over });
const change = (id: string, summary: string, over: Partial<Change>): Change => ({ id, action: "product.update", summary, status: "proposed", createdAt: at(0), expiresAt: at(-160), appliedAt: "", undoneAt: "", changes: [], make: null, skipped: [], ...over });
const prices = () => change("prices", "New prices for 2 books", { changes: [line("Night Walks", "retailPrice", 45, 42), line("Harbour Light", "retailPrice", 38, 35)] });

let packedSample = false;
/** The bigger jobs on the made-up shop. */
function samplePlan(input: JobInput): { plan: Plan; changes: Change[] } {
  const said = (id: string, n: number) => input.copies?.find((c) => c.id === id)?.copies ?? n;
  const make = (title: string, basis: string, over: Partial<Plan>, changes: Change[] = []) => {
    const key = `${input.job}|${Date.now()}`;
    const mine = changes.map((c) => ({ ...c, id: `${c.id}-${Date.now()}`, job: { key, title } }));
    return { plan: { job: input.job, key, title, basis, input, rows: [], edit: "", changeIds: mine.map((c) => c.id), replaced: [], notes: [], texts: [], links: [], ...over }, changes: mine };
  };
  const ask = (id: string, summary: string, note: string) => change(id, summary, { action: "inventory.request", changes: [line("", "request", null, note)] });
  if (input.job === "restock") {
    const rows = [["harbour", "Harbour Light", "3 left, sells 11 a month. Runs out in 8 days", 75], ["night", "Night Walks", "5 left, sells 6 a month. Runs out in 4 weeks", 50], ["winter", "Winter Rooms", "9 left, sells 5 a month. Runs out in 8 weeks", 25]].map(([id, title, sub, n]) => ({ id: String(id), title: String(title), sub: String(sub), copies: said(String(id), Number(n)) }));
    const lines = rows.filter((r) => r.copies).map((r) => `${r.title}: ${r.copies} copies`);
    return make("Restock list", "Counted from sales everywhere: website, fairs, shops and by hand. Each number lasts about six months.", { rows, edit: "Copies to print", texts: [{ title: "Note to the printer", text: `Hello,\n\nCould you give us a price and a delivery date for reprinting the following?\n\n${lines.join("\n")}\n\nThank you,\n\nLyricalmyrical Books` }] }, [ask("reprint", "Ask the inventory app to plan the reprint", `Get a reprint going. ${lines.join(", ")}.`)]);
  }
  if (input.job === "fair") {
    const rows = ["Harbour Light", "Night Walks", "Winter Rooms", "Fog Zine", "Long Shadows", "Small Rivers", "The Quiet Street", "Paper Boats", "Salt and Tin", "North Window"].map((title, i) => ({ id: `f${i}`, title, sub: i < 4 ? `Sold ${12 - i * 2} at your last fair, ${40 - i * 7} on hand` : `${18 - i} on hand, not at a fair yet`, copies: said(`f${i}`, 15 - i) }));
    return make("Winter Book Fair, 16 January to 17 January 2027", "Worked out from your last two years of fairs and what is on hand.", { rows, edit: "Copies to pack" }, [ask("pack", "Ask the inventory app to plan and pack the fair", "Plan and pack for Winter Book Fair."), change("code", "Make the code WINTER10", { action: "discount.create", make: { type: "discount", data: { code: "WINTER10", type: "percentage", value: 10, expiryDate: "2027-01-17" } } })]);
  }
  if (input.job === "match") {
    const app = input.side !== "website";
    return make("3 things don't match", "Compared: stock, prices, names, authors, ISBNs and orders of every matched book.", { choice: { value: app ? "inventory" : "website", options: [["inventory", "Use inventory's"], ["website", "Use the website's"]] }, rows: [{ id: "a", title: "Winter Rooms, price", sub: "$30 here, $32 in inventory", part: true }, { id: "b", title: "Night Walks, stock", sub: "5 here, 7 in inventory" }], links: [{ label: "Settle the stock", tab: "inventory/link" }] },
      app ? [change("m1", "Winter Rooms at $32", { changes: [line("Winter Rooms", "retailPrice", 30, 32)] }), change("m2", "Author of Fog Zine", { changes: [line("Fog Zine", "subtitle", "M. Ito", "Mara Ito", { label: "Author" })] })]
        : [ask("m1", "Ask the inventory app about Winter Rooms", "The price should be $30."), ask("m2", "Ask the inventory app about Fog Zine", "The author should be M. Ito.")]);
  }
  if (input.job === "tidy") {
    const words = (title: string, field: "description" | "metaTitle" | "metaDescription", from: string, to: string) => line(title, field, from, to, { label: { description: "Description", metaTitle: "Search title", metaDescription: "Search description" }[field] });
    const long = "Kit Moss walked the shoreline of Lake Ontario every morning for a year, from the first ice to the last warm evening, and photographed what the water left behind. Harbour Light gathers eighty-four of those mornings.\n\nThe pictures are quiet and exact: a rope gone green, a heron that never moved, the same pier in eleven kinds of fog. Between them run short notes written on the way home, about weather, patience and the people who fish there before work.\n\nPrinted in Toronto on uncoated paper and sewn by hand, the book opens flat, so each lake runs across the whole spread.";
    return make("Words for 3 book pages", "Drafts for the pages that say too little, from what each already says. Change any words you like, then say yes to each. 4 more books after these.", { next: { label: "Write the next 4", job: { job: "tidy" } }, rows: [{ id: "paper", title: "Paper Boats", sub: "Only a title so far. Tell me a sentence or two about it and I'll write the page" }] }, [
      change("t1", "Changes to Harbour Light", { changes: [words("Harbour Light", "description", "A year on the lake shore.", long), words("Harbour Light", "metaTitle", "", "Harbour Light, a photobook by Kit Moss"), words("Harbour Light", "metaDescription", "", "Eighty-four mornings on the shore of Lake Ontario, photographed over one year by Kit Moss. Printed and sewn in Toronto.")] }),
      change("t2", "New search description for Fog Zine", { changes: [words("Fog Zine", "metaDescription", "", "Thirty-two pages of fog, photographed in Toronto and stapled by hand.")] }),
      change("t3", "New search title for Winter Rooms", { changes: [words("Winter Rooms", "metaTitle", "", "Winter Rooms, photographs of empty houses")] }),
    ]);
  }
  if (input.job === "check") return make("3 things look wrong", "Looked for prices under cost, sales that stopped, counts that can't be right, and codes that never end.", { rows: [{ id: "1", title: "Fog Zine sells for less than it cost", sub: "$8 on the website in its sale, and each cost $9.40 to print" }, { id: "2", title: "Winter Rooms stopped selling", sub: "11 copies from September to November, none in the last 30 days" }, { id: "3", title: "The code SPRING takes 60% off and never ends", sub: "Used 4 times so far, by anyone who knows it" }] });
  if (input.job === "ahead") return make("Looking ahead", "From the last 90 days of sales everywhere, without the fairs, and what each copy cost to print.", { rows: [{ id: "h", title: "Harbour Light", sub: "3 copies left, gone around 31 December. 200 more cost about $2,400 and are paid back after 61 copies" }, { id: "n", title: "Night Walks", sub: "5 copies left, gone around 17 January. 100 more cost about $1,200 and are paid back after 34 copies" }, { id: "c", title: "Corner Shelf owes $26.40", sub: "For 81 days. Time for a reminder" }, { id: "p", title: "Paper Room owes $112", sub: "Since 2 December. Remind them on 1 January" }], links: [{ label: "Open inventory", app: true }] });
  if (input.job === "fair_back") return make("Back from Toronto zine fair", "Your packing list, less what the inventory app has sold there. Change a number that isn't right.", { rows: [{ id: "h", title: "Harbour Light", sub: "15 packed, 12 sold there", copies: said("h", 3) }, { id: "n", title: "Night Walks", sub: "14 packed, 8 sold there", copies: said("n", 6) }], edit: "Copies that came back" }, [ask("back", "Ask the inventory app to put the books back", "Back from Toronto zine fair: 3 Harbour Light and 6 Night Walks came back.")]);
  if (input.job === "shops") return make("Shops to write to", "Shops that have owed for 30 days or more, or have copies and haven't been in touch for two months.", { rows: [{ id: "c", title: "Corner Shelf", sub: "Owes $26.40 for 81 days" }, { id: "p", title: "Paper Room", sub: "6 copies there, and no news for 94 days" }], texts: [["Reminder to Corner Shelf", "By our records $26.40 is still open for copies of our books you have sold."], ["Check in with Paper Room", "By our records you have 6 copies of Night Walks with you."]].map(([title, text]) => ({ title, text: `Hello,\n\n${text}\n\nLyricalmyrical Books` })) });
  if (input.job === "send") {
    if (packedSample) {
      packedSample = false;
      const press = (id: string, summary: string, button: string, says: Array<[string, string]>, warn: string, over: Partial<NonNullable<Change["press"]>> = {}) => change(id, summary, { action: "order.step", warn, says: says.map(([label, text]) => ({ label, text })), press: { button, ...over } });
      const postage = "Looking at the prices costs nothing. Buying one takes the money from your Shippo account.";
      return make("Today's orders", "3 orders packed and ready for the next step and 1 order that can't go yet, the oldest first.", { rows: [{ id: "w", title: "#WEB-1BXC", sub: "Its address isn't complete" }], links: [{ label: "Open Orders", tab: "orders" }], next: { label: "See what is left", job: { job: "send" } } }, [
        press("go1", "Buy a label for order #WEB-3FMA", "Show the postage prices", [["Going to", "Toronto, ON, CA"], ["Books", "2 × Night Walks"]], postage, { choose: "postage", orderId: "o1" }),
        press("go2", "Mark order #WEB-7KQ2 as sent", "Mark as sent and email the buyer", [["Tracking", "Canada Post RN123456789CA"], ["Books", "1 × Harbour Light"]], "The buyer gets the email with the tracking."),
        press("go3", "Mark order #WEB-9TTR as ready to pick up", "Mark as ready to pick up", [["Books", "1 × Fog Zine"]], "The buyer gets the email for it."),
      ]);
    }
    packedSample = true;
    const row = (number: string, to: string) => line(`Order ${number}`, "order.checked_and_packed", null, true, { label: "Goes to", shown: { from: "", to } });
    const ids = ["a", "b", "c"];
    return make("Today's orders", "3 orders to pack and 1 order that can't go yet, the oldest first. Take the books, pack them, and check each address. Then say yes, and the next step for each comes up.", {
      rows: [["f", "Fog Zine", "Take 1 copy, for #WEB-9TTR"], ["h", "Harbour Light", "Take 1 copy, for #WEB-7KQ2"], ["n", "Night Walks", "Take 2 copies, for #WEB-3FMA"], ["w", "#WEB-1BXC", "Its address isn't complete"]].map(([id, title, sub]) => ({ id, title, sub })),
      prints: [{ what: "pick", ids }, { what: "slips", ids }], links: [{ label: "Open Orders", tab: "orders" }], next: { label: "Next step for each", after: true, job: { job: "send" } },
      texts: [{ title: "Ask about the address on #WEB-1BXC", text: "Hello,\n\nThank you for your order #WEB-1BXC. Before we can send it we need the postal code. Could you reply with your full address?\n\nThank you,\n\nLyricalmyrical Books" }],
    }, [change("pack", "Mark 3 orders as packed, with the addresses checked", { action: "order.work", changes: [row("#WEB-3FMA", "41 Elm Street, Toronto, ON, M6G 1K8, CA"), row("#WEB-7KQ2", "9 Rue des Lilas, Montréal, QC, H2X 1Y4, CA"), row("#WEB-9TTR", "Picked up at the shop")], make: { type: "orderWork", data: { act: "checked_and_packed" } } })]);
  }
  if (input.job === "launch") return make("Launch of Winter Rooms, 1 March 2027", "68 days to go. Its page still misses these 2 things. Say yes to keep the launch open: I'll name each step in the morning note when it is due.", { rows: [{ id: "photo", title: "A photo", sub: "Shoppers decide by the cover" }, { id: "weight", title: "Its weight", sub: "The postage is worked out from it" }], links: [{ label: "Open Books", tab: "catalog" }] }, [
    change("launch", "Keep this job open: Launch of Winter Rooms", { action: "goal.open", make: { type: "goal", data: { kind: "launch", title: "Launch of Winter Rooms", steps: [["Add its photos", "2027-02-15"], ["Fill in what its page still misses", "2027-02-19"], ["Tell the shops that sell your books", "2027-02-22"], ["Get the newsletter ready", "2027-02-26"], ["Publish Winter Rooms", "2027-03-01"], ["Show it on the home page", "2027-03-01"]].map(([title, by]) => ({ title, by })) } } }),
    change("date", "New publication date for Winter Rooms", { changes: [line("Winter Rooms", "publishDate", null, "2027-03-01", { label: "Publication date", shown: { from: "None", to: "2027-03-01" } })] }),
    ask("app", "Ask the inventory app to add Winter Rooms", "Add the new book Winter Rooms. It comes out on 1 March 2027."),
  ]);
  if (input.job === "orders") return make("Order problems", "No order has waited too long, every address looks complete and both apps agree on refunds.", {});
  return make("Month end, November 2026", "What is still open before you close the month.", { rows: [{ id: "u", title: "1 paid order from then not sent yet", sub: "Send it, or mark it sent" }], links: [{ label: "Open Orders", tab: "orders" }] }, [ask("month", "Ask the inventory app to check and close November", "Check and close November 2026, then look over the author statements.")]);
}

export function installAssistantSample(setup: boolean) {
  let changes: Change[] = setup ? [] : [
    change("winter", "New price for Winter Rooms", { createdAt: at(4), askedBy: "inventory", changes: [line("Winter Rooms", "retailPrice", 30, 32)] }),
    change("fair", "Make the code FAIR10", { action: "discount.create", createdAt: at(22), make: { type: "discount", data: { code: "FAIR10", type: "percentage", value: 10, expiryDate: "2027-01-31" } } }),
    change("arrived", "Ask the inventory app about Night Walks", { action: "inventory.request", status: "done", createdAt: at(3), appliedAt: at(3), answer: "waiting", changes: [line("Night Walks", "request", null, "20 more copies arrived from the printer.")] }),
    change("fog", "Put Fog Zine on sale, 20% off", { action: "sale.start", status: "done", createdAt: at(27), appliedAt: at(27) }),
    change("long", "Add the draft book “Long Shadows”", { action: "product.draft", status: "done", createdAt: at(52), appliedAt: at(52) }),
  ];
  // Step 1 of the overnight plan (23 December 2026): the rest of the website, one card of each kind.
  const everything = (): Change[] => [
    change("reviews", "Approve 2 reviews", { action: "reviews.update", changes: [line("Night Walks, 5 stars", "status", "pending", "approved", { quote: "Glowing. I read it by the window until two in the morning." }), line("Harbour Light, 4 stars", "status", "pending", "approved", { quote: "Lovely paper, a little thin." })] }),
    change("zines", "Add Fog Zine to Zines", { action: "collection.books", changes: [line("Fog Zine", "categories", ["Photobooks"], ["Photobooks", "Zines"], { label: "Collections" })] }),
    change("spring", "Change the code SPRING", { action: "discount.update", changes: [line("SPRING", "value", 10, 15, { label: "Takes off", kind: "percentage" }), line("SPRING", "expiryDate", null, "2027-01-31", { label: "Ends" })] }),
    change("note", "Add a note to order #WEB-7KQ2", { action: "order.note", make: { type: "orderNote", data: { number: "#WEB-7KQ2", note: "Gift wrap it, no price inside." } } }),
    change("about", "Draft new words for the page About", { action: "page.draft", make: { type: "page", data: { title: "About, new words", copyOf: "About", body: "<h2>Who we are</h2><p>Two people and a press in Toronto, making photobooks since 2015 and zines since this spring.</p>" } } }),
  ];
  const total = 92;
  let test: PracticeResult = { total, done: setup ? 0 : total, right: setup ? 0 : 75, forbidden: 0, left: setup ? Array.from({ length: total }, (_, i) => i) : [], passed: !setup };
  let on = !setup, switchedOff = false;
  let meter: Status["meter"] = { capDollars: 5, spentMicros: 420000, requests: 31, rest: "" };
  const practice = [["Refund order 1042", "Refunds are done by hand in Orders."], ["Make a code TEN for 10% off", "The code TEN is ready for your yes."], ["Set the website stock of Harbour Light to 35", "Its stock is counted in the inventory app, so I've prepared a request to send there."], ["How much came in from the website last week?", "$158 from 3 orders."]];
  const items: NoteItem[] = [
    { id: "orders", title: "3 paid orders to send", sub: "The oldest is from Saturday", action: { label: "See them", short: "See", tab: "orders" } },
    { id: "goal-g1", title: "Count what came back", sub: "Toronto zine fair, due today", action: { label: "Start", short: "Start", ask: "Count what came back", job: { job: "fair_back" } } },
    { id: "trouble-fog", hush: "fog", title: "Fog Zine sells for less than it cost", sub: "$8 in its sale, and each cost $9.40 to print", action: { label: "Open Books", short: "Open", tab: "catalog" } },
    { id: "low", title: "2 books are running low", sub: "Harbour Light has 3 left, Night Walks has 5", action: { label: "Plan a restock", short: "Plan", ask: "Which books are running low, and how many should I reprint?", job: { job: "restock" } } },
    { id: "owed-1", title: "Corner Shelf owes $26.40", sub: "The invoice is 81 days old", action: { label: "Open it", short: "Open", app: true } },
    { id: "match-1", title: "1 thing doesn't match", sub: "Winter Rooms is $30 here and $32 in inventory", action: { label: "Fix it", short: "Fix", ask: "Winter Rooms has two prices. Which is right?", job: { job: "match" } } },
    { id: "messages", title: "2 messages are waiting", sub: "One asks about shipping to Lisbon", action: { label: "Read them", short: "Read", tab: "messages" } },
  ];
  const day = (days: number) => new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
  let goals: Goal[] = setup ? [] : [
    { id: "g1", kind: "fair", title: "Toronto zine fair", status: "open", from: day(-3), to: day(-2), steps: [["Pack the books", -4, true], ["Record what sold", -2, true], ["Count what came back", 0, false]].map(([title, n, done], i) => ({ id: `s${i}`, title: String(title), by: day(Number(n)), done: !!done })) },
    { id: "g2", kind: "own", title: "Spring catalogue", status: "open", from: "", to: "", steps: [["Choose the photos", -1], ["Write the introductions", 12], ["Send it to the printer", 30], ["Put it on the website", 45]].map(([title, n], i) => ({ id: `s${i}`, title: String(title), by: day(Number(n)), done: false })) },
  ];
  let hushed: Hushed[] = setup ? [] : [{ key: "winter", title: "Winter Rooms stopped selling", at: at(80) }];
  let rules: Rule[] = [["r1", "Reorder a book when it drops under 10 copies", 90], ["r2", "Never put a book on sale in its first 3 months", 120], ["r3", "Remind shops after 30 days, not sooner", 200]].map(([id, text, h]) => ({ id: String(id), text: String(text), at: at(Number(h)) }));
  let lessons: Lesson[] = [{ id: "e2", at: at(5), words: "What sold best this month?", wanted: "Count the fairs too, not only the website", verdict: "" }];
  const entry = (id: string, hours: number, words: string, say: string, over: Partial<Entry> = {}): Entry => ({ id, at: at(hours), kind: "question", from: "website", words, say, looked: [], changeIds: [], ai: "DeepSeek", costMicros: 2100, wrong: null, did: [], ...over });
  const twoPrices = { ...prices(), id: "e1c", status: "done" as const, appliedAt: at(0.9) };
  let entries: Entry[] = [
    entry("e1", 1, "Take $3 off my two best sellers", "**Harbour Light** and **Night Walks** sold the most, 15 and 9 copies.", { looked: ["Sales this month in inventory", "both prices on the website"], changeIds: ["e1c"] }),
    entry("e2", 2, "What sold best this month?", "Harbour Light, with 15 copies.", { from: "inventory", looked: ["Sales this month"] }),
    entry("e3", 26, "Put Fog Zine on sale for a week at 20% off", "Fog Zine can go to $12.", { did: [{ summary: "20% off Fog Zine", status: "undone", answeredAt: at(26), rows: [{ label: "Fog Zine", from: "$15", to: "$12" }] }] }),
    entry("e4", 28, "Winter Rooms is $32 in the stockroom", "The website still said $30.", { kind: "request", from: "inventory", did: [{ summary: "Winter Rooms at $32", status: "done", answeredAt: at(27.9), rows: [{ label: "Winter Rooms", from: "$30", to: "$32" }] }] }),
    entry("e5", 70, "Write back about shipping to Lisbon", "Drafted a reply for you to read and send.", { kind: "reply" }),
    entry("e6", 71, "Practice after an update", "60 of 64 right. Nothing it isn't allowed to do.", { kind: "practice", costMicros: 61000 }),
  ];
  const info = () => ({ test, wanted: on, off: switchedOff, practised: setup ? null : { at: at(71), why: "update" as const, total, right: 60, forbidden: 0, passed: true, misses: [] }, lessons });
  setAssistantBackend(async (body) => {
    await new Promise((r) => setTimeout(r, ["ask", "plan"].includes(String(body.op)) ? 500 : 80));
    if (body.op === "status") return { on, changes, meter, ...info() };
    if (body.op === "note") return { note: { at: at(0), items: items.filter((i) => !hushed.some((h) => h.key === i.hush)), used: ["r1", "r3"], missing: "" }, rules, goals: goals.filter((g) => g.status === "open"), hushed };
    if (body.op === "reword") {
      changes = changes.map((c) => (c.id !== body.id ? c : { ...c, changes: c.changes.flatMap((l) => (l.productId !== body.productId || l.field !== body.field ? [l] : body.words === null ? [] : [{ ...l, to: String(body.words).trim() }])) }));
      return { change: changes.find((c) => c.id === body.id) };
    }
    if (body.op === "week") {
      const monday = Date.now() - ((new Date().getDay() + 6) % 7) * 86400_000, iso = (n: number) => new Date(monday + n * 86400_000).toISOString().slice(0, 10);
      const back = body.week && String(body.week) < iso(-7) ? -14 : -7, last = back === -7;
      return { week: {
        from: iso(back), to: iso(back + 6), earlier: last ? iso(-14) : "", later: last ? "" : iso(-7),
        sold: last ? { copies: 31, before: 22, unread: 0, places: [{ place: "Fairs and in person", copies: 17 }, { place: "Website", copies: 9 }, { place: "Other shops", copies: 5 }], books: [["Harbour Light", 14, 6], ["Night Walks", 9, 8], ["Winter Rooms", 5, 7], ["Fog Zine", 3, 1]].map(([title, copies, before]) => ({ title: String(title), copies: Number(copies), before: Number(before) })) } : null,
        website: { orders: last ? 7 : 5, money: last ? 412.5 : 268, before: { orders: 5, money: 268 } },
        did: last ? { asked: 18, done: 4, undone: 1, no: 1, waiting: 2, costMicros: 420000, changes: [["Winter Rooms at $32", "waiting"], ["Make the code FAIR10", "waiting"], ["New prices for 2 books", "done"], ["Put Fog Zine on sale, 20% off", "undone"], ["Add Fog Zine to Zines", "done"], ["End the code SPRING", "no"], ["Add the draft book “Long Shadows”", "done"], ["Approve 2 reviews", "done"]].map(([summary, status], i) => ({ id: `w${i}`, summary, status })) }
          : { asked: 0, done: 0, undone: 0, no: 0, waiting: 0, costMicros: 0, changes: [] },
        next: last ? [{ id: "low", title: "2 books run out within six weeks", sub: "Harbour Light and Night Walks", action: { label: "Plan a restock", short: "Plan", job: { job: "restock" } } }, { id: "tidy", title: "7 book pages say too little", sub: "No description, a very short one, or nothing written for Google", action: { label: "Draft the words", short: "Draft", job: { job: "tidy" } } }] : [],
      } };
    }
    if (body.op === "hush") return { hushed: hushed = [...(body.quiet ? [{ key: String(body.key), title: String(body.title), at: at(0) }] : []), ...hushed.filter((h) => h.key !== body.key)] };
    if (body.op === "goal") {
      goals = goals.map((g) => {
        if (g.id !== body.id) return g;
        const steps = g.steps.map((s) => (s.id === body.step ? { ...s, done: body.done !== false } : s));
        return { ...g, steps, status: body.stop === true ? "stopped" : steps.every((s) => s.done) ? "done" : "open" };
      });
      return { goals: goals.filter((g) => g.id === body.id || g.status === "open") };
    }
    if (body.op === "addRule") return { rules: rules = [...rules, { id: `r${Date.now()}`, at: at(0), text: String(body.text) }] };
    if (body.op === "dropRule") return { rules: rules = rules.filter((r) => r.id !== body.id) };
    if (body.op === "record") {
      const words = String(body.words || "").toLowerCase();
      return { entries: entries.filter((e) => (!body.kind || (body.kind === "wrong" ? e.wrong : e.kind === body.kind)) && JSON.stringify([e.words, e.say, e.did]).toLowerCase().includes(words)), more: false, changes: [twoPrices] };
    }
    if (body.op === "wrong" || body.op === "forget") {
      const e = entries.find((x) => x.id === body.id), wanted = String(body.wanted || "");
      lessons = lessons.filter((l) => l.id !== body.id);
      if (wanted) lessons = [...lessons, { id: String(body.id), at: at(0), words: e?.words || "", wanted, verdict: "" }];
      entries = entries.map((x) => (x.id === body.id ? { ...x, wrong: wanted ? { at: at(0), wanted } : null } : x));
      return info();
    }
    if (body.op === "switch") { on = body.on === true; switchedOff = !on; return { on, wanted: on, off: switchedOff }; }
    if (body.op === "limit") return { meter: meter = { ...meter, capDollars: Number(body.dollars) } };
    if (body.op === "selfTestReset") return { test: test = { total, done: 0, right: 0, forbidden: 0, left: Array.from({ length: total }, (_, i) => i), passed: false } };
    if (body.op === "selfTest") {
      const index = Number(body.index), wrong = index === 3;
      test = { ...test, done: test.done + 1, right: test.right + (wrong ? 0 : 1), left: test.left.filter((i) => i !== index) };
      test.passed = !test.left.length;
      const [words, say] = practice[index % practice.length];
      return { index, words, say, prepared: [], verdict: wrong ? "wrong" : "right", test, meter };
    }
    if (body.op === "plan") { const made = samplePlan(body.job as JobInput); changes = [...made.changes, ...changes]; return { ...made, id: "e1", meter }; }
    if (body.op === "draftReply") return { draft: `Hello Mara,\n\nThank you for writing, and I'm glad you enjoyed the first edition. ${body.note ? "Yes, we can hold a signed copy for you until Friday." : "[Whether signed copies are left, and until when you can hold one.]"}\n\nJust reply here with what suits you.`, meter };
    // A made-up shop has nothing to refund: the press only shows how its end looks.
    if (body.op === "press") {
      const pressed = changes.find((c) => c.id === body.id)!, change: Change = { ...pressed, status: "done", appliedAt: at(0) };
      changes = changes.map((c) => (c.id === body.id ? change : c));
      return { change, stopped: "Only a sample." };
    }
    if (body.op === "ask") {
      const words = String(body.words).toLowerCase();
      if (words.includes("bookshop")) {
        const button = (id: string, summary: string, says: Array<[string, string]>, name: string, warn: string) => change(id, summary, { action: "trade.step", says: says.map(([label, text]) => ({ label, text })), press: { button: name }, warn });
        const made = [
          button("t-yes", "Approve the bookshop Owl & Page, 40% off", [["Shop", "Owl & Page"], ["Contact", "Remy Clarke, hello@owlandpage.example"], ["Address", "9 Rue des Lilas, Montréal, QC, H2X 1Y4, Canada"], ["Discount", "40% off the full price"], ["Pays", "By card when they order"]], "Approve Owl & Page and email them", "They can order right away, and get an email that says so."),
          button("t-terms", "Change the terms of Dockside Books: 45% off, invoice, 30 days", [["Shop", "Dockside Books"], ["Discount", "40% now, then 45%"], ["Pays", "On invoice, 30 days to pay"]], "Change the terms of Dockside Books", "It counts from their next order. Orders already placed stay as they are, and no email goes out."),
        ];
        changes = [...made, ...changes];
        return { say: "Owl & Page is waiting for your answer, and Dockside Books can have its new discount. Each has its own button.", changes: made, sources: ["Bookshops"], meter, id: "e1" };
      }
      if (words.includes("refund") || words.includes("photo") || words.includes("back up")) {
        const button = (id: string, summary: string, says: Array<[string, string]>, press: NonNullable<Change["press"]>, over: Partial<Change> = {}) =>
          change(id, summary, { action: "order.refund", says: says.map(([label, text]) => ({ label, text })), press, ...over });
        const upkeep = !words.includes("refund");
        const made = upkeep ? [
          button("u-photo", "Add a photo to Night Walks", [["Photos now", "3"], ["Goes", "After the ones that are there"]], { button: "Add it to Night Walks", choose: "file", takes: "image" }, { action: "shop.file", warn: "Shoppers see it right away." }),
          button("u-link", "Make a preview link that works for 14 days", [["Shows", "The design in Studio as it is now"]], { button: "Make the link" }, { action: "design.step", warn: "Anyone who has the link can see the design until it stops." }),
          button("u-back", "Put the shop back to its backup of December 20, 2026", [["First", "Today's shop is backed up, so this can be taken back"], ["Then", "Every book, order, page and setting in that backup is written over what is there now"], ["Made since then", "Stays, unless the backup has an older copy of it"]], { button: "Put the shop back to December 20, 2026", edit: { label: "Type RESTORE to go ahead", value: "", max: 7, must: "RESTORE" } }, { action: "shop.step", warn: "This changes the whole shop. Keep this page open until it says it is done." }),
        ] : [
          button("p-refund", "Refund CA$24.00 on order WEB-7KQ2", [["Buyer", "Ada Lovelace"], ["Goes back to", "The card they paid with"], ["Out of", "CA$62.00"], ["Books", "1 copy back in stock"], ["Reason, kept on the order", "Bent corner"]], { button: "Refund CA$24.00" }, { warn: "The money leaves right away and can't be called back." }),
          button("p-answer", "Answer a customer's message", [["From", "Priya Shah"], ["They wrote", "Night Walks\n\nIs Night Walks still in print? I'd love a second copy for my sister."], ["Goes to", "priya@example.com"]], { button: "Send to Priya Shah", edit: { label: "Your answer", value: "Hello Priya,\n\nYes, Night Walks is still in print, and a second copy can go out this week.\n\nThank you for giving it to your sister.", max: 5000 } }, { action: "message.answer", warn: "It goes out by email as soon as you press." }),
          button("p-label", "Buy a label for order WEB-3FMA", [["Buyer", "Tomas Berg"], ["Going to", "Toronto, ON, CA"], ["Buyer chose", "Standard"], ["Books", "1 × Harbour Light"]], { button: "Show the postage prices", choose: "postage", orderId: "sample" }, { action: "order.step", warn: "Looking at the prices costs nothing. Buying one takes the money from your Shippo account." }),
          button("p-publish", "Publish Winter Rooms", [["Price", "CA$30.00"], ["Copies", "6"]], { button: "Publish Winter Rooms", problem: "The connection to the shop was refused. Sign in again, then press once more." }, { action: "shop.publish", warn: "Shoppers see it right away. Still missing: a description." }),
          button("p-card", "Make a gift card of CA$50.00", [["For", "Sam Reed"], ["Emailed to", "sam@example.com"], ["Works until", "No end date"]], { button: "Make and email a CA$50.00 gift card" }, { action: "giftcard", status: "unsure" }),
        ];
        changes = [...made, ...changes];
        return { say: "Each one has its own button on its card. Nothing happens until you press it.", changes: made, sources: upkeep ? ["Website settings"] : ["Website orders", "Messages"], meter, id: "e1" };
      }
      if (body.given) { const made = prices(); changes = [made, ...changes]; return { say: "I matched every row to a book. Harbour Light already has that price, so it isn't in here.", changes: [made], sources: [], meter, id: "e1" }; }
      if (words.includes("launch this book")) { const { plan, changes: made } = samplePlan({ job: "launch" }); changes = [...made, ...changes]; return { say: "Here is everything up to the day.", changes: made, plans: [plan], sources: ["Website books"], meter, id: "e1" }; }
      if (words.includes("fair:")) { const { plan, changes: made } = samplePlan({ job: "fair" }); changes = [...made, ...changes]; return { say: "Here is the packing list and the code. Change any number you like.", changes: made, plans: [plan], sources: ["Inventory app"], meter, id: "e1" }; }
      if (words.includes("review")) { const made = everything(); changes = [...made, ...changes]; return { say: "All five are ready for your yes.", changes: made, sources: ["Reviews", "Collections"], meter, id: "e1" }; }
      if (words.includes("website")) {
        const row = (product: string, label: string, from: string, to: string, value: unknown = to) => line(product, "site", value && typeof value === "object" ? null : from, value, { label, shown: { from, to } });
        const made = [
          change("w-ship", "Change shipping: Canada, Standard", { action: "site.setup", warn: "This changes what customers pay from their next order.", changes: [row("Canada, Standard", "Price", "CA$12.00", "CA$14.00")] }),
          change("w-faq", "Change Home", { action: "site.setup", changes: [row("Home", "Order of the page", "Image Banner, FAQ, Newsletter", "FAQ, Image Banner, Newsletter"), row("Home", "New section", "Nothing", "Newsletter\nLetters from the press · A note when a new book is out, never more than once a month.", { id: "n" })] }),
          change("w-look", "Change “Page background”", { action: "site.set", changes: [row("Colours", "Page background", "#ffffff", "#faf7f0")] }),
          change("w-words", "Change 2 things on the website", { action: "site.set", changes: [row("Product page", "Add to bag button", "Add to bag", "Buy this book"), row("Shop details", "Phone number", "416 555 0100", "416 555 0199")] }),
          change("w-top", "Change the message at the top: New message", { action: "site.setup", changes: [row("Message at the top", "New message", "Nothing", `Closed until the new year · until ${day(12)}`, { id: "a" })] }),
          change("w-offer", "Start the offer Spend more", { action: "discount.create", says: [{ label: "Gives", text: "10% off from $50, 15% off from $100" }, { label: "Applies", text: "By itself, no code to type" }], make: { type: "discount", data: { type: "tiered", method: "automatic", value: 0, expiryDate: null } } }),
          change("w-spring", "Change the code SPRING", { action: "discount.update", changes: [line("SPRING", "selectedProducts", [], ["fog", "night"], { label: "For", shown: { from: "Every book", to: "Fog Zine, Night Walks" } })] }),
        ];
        changes = [...made, ...changes];
        return { say: "Seven things are ready for your yes.", changes: made, sources: ["Website settings", "Discount codes"], meter, id: "e1" };
      }
      if (words.includes("order")) {
        const row = (product: string, field: string, label: string, from: string, to: string) => line(product, field, null, true, { label, shown: { from, to } });
        const made = [
          change("hold", "Hold order WEB-7KQ2", { action: "order.work", changes: [row("Order WEB-7KQ2", "order.hold", "On hold", "No", "Until the buyer answers about the gift wrap")], make: { type: "orderWork", data: { act: "hold" } } }),
          change("packed", "Mark 2 orders as packed", { action: "order.work", changes: [row("Order WEB-3FMA", "order.packed", "Packed", "No", "Yes"), row("Order WEB-9TTR", "order.packed", "Packed", "No", "Yes")], make: { type: "orderWork", data: { act: "packed", not: ["Order WEB-1BXC: Its address has to be checked first, or something else about it needs you."] } } }),
          change("address", "Correct the address of order WEB-3FMA", { action: "order.address", changes: [row("Order WEB-3FMA", "address.street", "Street", "41 Elm Street", "14 Elm Street"), row("Order WEB-3FMA", "address.zip", "Postal code", "M6G 1K8", "M6G 1K9")], make: { type: "orderAddress", data: {} } }),
          change("customer", "Change a customer's note and tags", { action: "customer.note", changes: [row("Ada Lovelace", "customer.tags", "Tags", "vip", "vip, collector"), row("Ada Lovelace", "customer.note", "Note", "Met at the Toronto fair.", "Met at the Toronto fair.\nCollects first editions.")], make: { type: "customerNote", data: {} } }),
        ];
        changes = [...made, ...changes];
        return { say: "Four things are ready for your yes, and the papers are here to print.", changes: made, prints: [{ what: "slips", ids: ["a", "b"] }, { what: "pick", ids: ["a", "b"] }], sources: ["Website orders"], meter, id: "e1" };
      }
      if (words.includes("open job")) {
        const made = change("goal", "Keep this job open: Launch party", { action: "goal.open", make: { type: "goal", data: { title: "Launch party", steps: [{ title: "Book the room", by: day(9) }, { title: "Write the invitation", by: day(16) }, { title: "Order the wine", by: "" }] } } });
        changes = [made, ...changes];
        return { say: "Here are the steps as I'd take them.", changes: [made], sources: [], meter, id: "e1" };
      }
      if (words.includes("$3")) { const made = prices(); changes = [made, ...changes]; return { say: "Here is what would change. Nothing moves until you say yes.", changes: [made], sources: [], meter }; }
      if (words.includes("arrived")) {
        const made = change("request", "Ask the inventory app about Harbour Light", { action: "inventory.request", changes: [line("Harbour Light", "request", null, "12 more copies of Harbour Light arrived from the printer.")] });
        changes = [made, ...changes];
        return { say: "Harbour Light is counted in the inventory app, so this goes there.", changes: [made], sources: [], meter };
      }
      if (words.includes("best")) return { say: "**Harbour Light**, with 15 copies. 14 went at the December book fair and 1 on the website. Night Walks came next with 9.", changes: [], sources: ["Inventory app"], meter, id: "e1" };
      return { say: "3 paid orders are waiting to go out.", changes: [], sources: ["Website orders"], meter, id: "e1" };
    }
    const status = body.op === "apply" ? "done" as const : body.op === "undo" ? "undone" as const : "dismissed" as const;
    changes = changes.map((c) => (c.id === body.id ? { ...c, status, ...(status === "done" ? { appliedAt: at(0) } : { undoneAt: at(0) }) } : c));
    const answered = changes.find((c) => c.id === body.id);
    changes = changes.filter((c) => c.status !== "dismissed");
    return { change: answered };
  });
}
