// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getAllBooks: vi.fn(async () => []), getPages: vi.fn(async () => [{ id: "a", slug: "about", title: "About", status: "published" }]), saveLinkPage: vi.fn(async (p: any) => p), linkPageCounts: vi.fn(async () => ({ days: [] })) }));
const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("react-hot-toast", () => ({ default: toasts }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../mediaApi", () => ({ mediaApi: { list: async () => [] } }));
vi.mock("../ordersCache", () => ({ getOrdersCached: async () => [] }));
vi.mock("./LinkPhone", () => ({ LinkPhone: () => null }));
import { LinkPageEditor } from "./LinkPageEditor";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLElement;
const settings = { design: {}, linkPage: { on: false, cards: [{ id: "link-1", kind: "link", title: "Visit", to: "/", until: "2027-02-28" }, { id: "link-2", kind: "link", title: "About", to: "/page/about" }] } };
beforeEach(async () => {
  vi.clearAllMocks();
  el = document.createElement("div");
  document.body.appendChild(el);
  root = createRoot(el);
  await act(async () => root.render(<LinkPageEditor settings={settings} loading={false} onSaved={() => {}} />));
});
afterEach(async () => { await act(async () => root.unmount()); el.remove(); });

const press = async (b: Element | null | undefined) => { expect(b).toBeTruthy(); await act(async () => (b as HTMLElement).click()); };
const named = (name: RegExp) => [...document.querySelectorAll("button")].find(b => name.test(b.getAttribute("aria-label") || b.textContent || ""));
const heads = () => [...el.querySelectorAll(".lkp-open")];
const lastDay = () => [...el.querySelectorAll('[data-id="link-1"] label')].find(l => /Last day/.test(l.textContent!))?.closest("div")?.querySelector("input") as HTMLInputElement;
const type = async (box: HTMLInputElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, value);
  box.dispatchEvent(new Event("input", { bubbles: true }));
});

it("keeps a half-typed day when its card is closed, and won't save around it", async () => {
  await press(heads()[0]);
  await type(lastDay(), "Marc");
  await press(heads()[1]);
  await press(named(/^Move About up$/));
  await press(named(/^Save/));
  expect(api.saveLinkPage).not.toHaveBeenCalled();
  expect(toasts.error).toHaveBeenCalled();
  expect(el.querySelector('[data-id="link-1"] .lkp-open')?.getAttribute("aria-expanded")).toBe("true");
  expect(lastDay().value).toBe("Marc");
  await type(lastDay(), "March 5, 2027");
  await press(named(/^Save/));
  expect(api.saveLinkPage.mock.calls[0][0].cards[1]).toMatchObject({ id: "link-1", until: "2027-03-05" });
});

it("never gives a new card the id of one that was removed", async () => {
  await press(heads()[1]);
  await press(named(/Take it off/));
  await press(named(/^Add something/));
  await press([...document.querySelectorAll(".lkp-kinds button")].at(-1));
  const ids = [...el.querySelectorAll("[data-id]")].map(n => n.getAttribute("data-id"));
  expect(ids).toHaveLength(2);
  expect(ids).not.toContain("link-2");
});
