// @vitest-environment jsdom
// Promote › Launches: nothing opens, sells or emails anyone without the owner's press, and each page says what will happen first.
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { launchesAnswer } from "../../../../scripts/admin-shots/launches.mjs";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
vi.mock("firebase/firestore", () => ({ doc: () => ({}), getDoc: async () => ({ data: () => undefined }) }));
vi.mock("../api", () => ({ adminApi: { recordAuditLog: async () => {}, getAllBooks: async () => [{ id: "new", title: "New Book", status: "draft" }, { id: "card", title: "Gift card", productType: "giftCard" }, { id: "soon", title: "Soon", comingSoon: true }] } }));
const asked: any[] = [];
vi.mock("../../lib/functionsBase", () => ({ functionFetch: async (_name: string, init: any) => { const ask = JSON.parse(init.body); asked.push(ask); return { ok: true, json: async () => structuredClone(launchesAnswer(ask)) }; } }));
import { Launches } from "./Launches";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, box: HTMLElement;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const button = (name: RegExp) => [...document.querySelectorAll("button")].filter((b) => name.test(b.textContent || "")).at(-1)!;
const press = async (name: RegExp) => { await act(async () => { button(name).click(); }); await settle(); };
const ops = () => asked.map((a) => a.op);
async function show(openId?: string) {
  await act(async () => { root.render(<Launches openId={openId} onOpen={() => {}} />); });
  await settle();
}
beforeEach(() => { asked.length = 0; box = document.createElement("div"); document.body.replaceChildren(box); root = createRoot(box); });
afterEach(async () => { await act(async () => root.unmount()); });

it("lists what is coming and what is out", async () => {
  await show();
  expect(box.textContent).toContain("Next launchLow Tide");
  expect(box.textContent).toContain("64 waiting");
  expect(box.textContent).toContain("CA$1,284 first day");
});
it("plans a launch only for a book that can have one", async () => {
  await show(); await press(/Plan a launch/);
  expect([...document.querySelectorAll(".ln-books strong")].map((e) => e.textContent)).toEqual(["New Book"]);
});
it("asks before opening early buying, and says how many readers get an email", async () => {
  await show("glass-orchard");
  await press(/^Open early buying$/);
  expect(document.body.textContent).toMatch(/18 of them get an email now/);
  expect(ops()).not.toContain("open");
  await press(/^Open early buying$/);
  expect(ops()).toContain("open");
  expect(box.textContent).toContain("Early buying is open");
});
it("puts it on sale only from its own question", async () => {
  await show("low-tide"); await press(/^Put it on sale$/);
  expect(document.body.textContent).toMatch(/The 28 readers still waiting get the “Out now” email/);
  expect(ops()).not.toContain("release");
});
it("sends the one reminder on a press, and says so after", async () => {
  await show("salt-road"); await press(/Send one reminder/);
  expect(ops()).not.toContain("remind");
  await press(/^Send it$/);
  expect(ops().filter((o) => o === "remind")).toHaveLength(1);
  expect(box.textContent).toMatch(/reminder is on its way to 29/i);
  expect(button(/Send one reminder/)).toBeUndefined();
});
it("a draft has no early buying to open, only the way to publish it", async () => {
  await show("quiet-hours");
  expect(button(/^Publish the book$/)).toBeTruthy();
  expect(button(/^Put it on sale$/)).toBeUndefined();
});
