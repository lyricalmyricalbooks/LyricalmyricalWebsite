import { expect, test } from "vitest";
import { judge } from "./compare.mjs";

const view = (file, extra = {}) => ({ file, colours: ["rgb(1, 1, 1)"], fonts: ["Old"], corners: ["8px"], tokens: {}, ...extra });
const tokens = (colour) => ({ "--rp-ink": { kind: "colour", value: colour } });
const shots = (screens) => ({ screens: screens.map(([name, v]) => ({ key: name, name, views: { day: v } })) });

test("a skipped pop-up is caught: it didn't change and still shows the old colour", () => {
  const before = shots([["orders", view("a", { tokens: tokens("rgb(1, 1, 1)") })], ["orders › Refund", view("b", { tokens: tokens("rgb(1, 1, 1)") })]]);
  const after = shots([["orders", view("c", { colours: ["rgb(2, 2, 2)"], tokens: tokens("rgb(2, 2, 2)") })], ["orders › Refund", view("b", { tokens: tokens("rgb(2, 2, 2)") })]]);
  const r = judge(before, after, { same: (a, b) => a === b });
  expect(r.unchanged).toEqual(["orders › Refund"]);
  expect(r.old).toEqual([{ name: "orders › Refund", left: ["colour rgb(1, 1, 1)"] }]);
});

test("a written reason settles a screen, scope leaves the others out, and a screen that vanished is named", () => {
  const before = shots([["orders", view("a")], ["orders › Refund", view("b")], ["catalog", view("c")]]);
  const after = shots([["orders", view("a")]]);
  const r = judge(before, after, { scope: ["orders"], reviewed: { orders: "kept on purpose" }, same: (a, b) => a === b });
  expect([r.unchanged, r.old, r.missing]).toEqual([[], [], ["orders › Refund"]]);
  expect(judge(before, after, { scope: ["orders"], reviewed: { orders: "kept", "orders › Refund": "now called Give money back" }, same: (a, b) => a === b }).missing).toEqual([]);
});

test("a pop-up that was never photographed stays open until someone says why", () => {
  const map = { screens: [] }, never = [{ id: "popup:A.tsx#A/Dialog", kind: "popup" }, { id: "view:A.tsx#B", kind: "view" }];
  const r = judge(map, map, { same: () => true, never });
  expect(r.unseen).toEqual(["popup:A.tsx#A/Dialog"]);
  expect(judge(map, map, { same: () => true, never, reviewed: { "popup:A.tsx#A/Dialog": "looked" } }).unseen).toEqual([]);
});

test("a scope takes in the pages behind it, and a picture that failed or went missing stays open", () => {
  const shot = (name, views) => ({ key: name, name, views: Object.fromEntries(views.map((v) => [v, { file: `${name}-${v}`, colours: [], fonts: [], corners: [], tokens: {} }])) });
  const before = { screens: [shot("orders/o1 › Refund", ["day", "phone"]), shot("ordersheet", ["day"])], lost: [{ name: "orders › Help" }, { name: "reviews › Pin" }] };
  const after = { screens: [shot("orders/o1 › Refund", ["day"])] };
  const r = judge(before, after, { scope: ["orders"], same: () => false });
  expect(r.rows.map((x) => x.name)).toEqual(["orders/o1 › Refund"]);
  expect(r.dropped).toEqual(["orders/o1 › Refund: phone", "orders › Help: no picture was taken before"]);
});

test("a scope takes in a screen named for what it does, by the page it is reached from", () => {
  const before = { screens: [{ key: "r", name: "refund an order", page: "orders/o1262", views: { day: view("a") } }] };
  const r = judge(before, { screens: [] }, { scope: ["orders"], same: () => true });
  expect(r.missing).toEqual(["refund an order"]);
});
