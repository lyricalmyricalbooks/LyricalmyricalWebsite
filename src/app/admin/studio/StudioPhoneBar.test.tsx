// @vitest-environment jsdom
// Studio on a phone: a part tapped on the page shows its tools first, and its settings only when asked for.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { phoneTools } from "./StudioPhoneBar";

vi.mock("firebase/firestore", () => new Proxy({}, { get: (_t, name) => name === "then" ? undefined : vi.fn() }));
vi.mock("firebase/auth", () => ({ signInWithPopup: vi.fn(), signOut: vi.fn(), onAuthStateChanged: vi.fn(), GoogleAuthProvider: class {}, signInWithCredential: vi.fn() }));
vi.mock("firebase/storage", () => ({ ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn(), getStorage: vi.fn() }));
vi.mock("firebase/database", () => ({ ref: vi.fn(), get: vi.fn() }));
vi.mock("../../../lib/firebase", () => ({ db: {}, auth: { currentUser: null }, storage: {}, googleProvider: {} }));
vi.mock("../../../lib/firebaseApp", () => ({ app: {}, db: {}, appCheck: null, authState: { loaded: true } }));
vi.mock("../../../lib/firestoreLite", () => ({ liteDb: {} }));
vi.mock("firebase/firestore/lite", () => import("firebase/firestore"));
vi.mock("../../../lib/legacyFirebase", () => ({ legacyDb: {}, legacyAuth: {} }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null, restore = () => {}, width = 390, fx: any;
const tick = (ms = 30) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const named = (name: string) => [...document.querySelectorAll<HTMLElement>("button")].find((b) => (b.dataset.name || b.getAttribute("aria-label") || b.textContent || "").trim() === name);
const press = async (name: string) => { const b = named(name); if (!b) throw new Error(`no ${name}`); await act(async () => { b.click(); }); await tick(); };
const say = async (data: any) => { const from = document.querySelector("iframe")!.contentWindow; await act(async () => { window.dispatchEvent(new MessageEvent("message", { data, origin: window.location.origin, source: from as any })); }); await tick(); };
const bar = () => document.querySelector("[data-studio-phone-bar]"), panel = () => !(document.querySelector("#studio-left") as HTMLElement).hidden;
const box = { type: "STUDIO_ELEMENT", key: "newsletter", label: "Newsletter box", target: "STYLE:newsletter", region: "newsletter" };

beforeEach(() => {
  localStorage.clear(); localStorage.setItem("studio-screen", "new");
  window.matchMedia = ((q: string) => ({ matches: width <= Number(q.match(/max-width: (\d+)px/)?.[1] || 0), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
  window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as any;
});
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; restore(); width = 390; });
async function open(at?: any) {
  const { adminApi } = await import("../api"), { StudioEditor } = await import("./StudioEditor"), { createStudioFixture, installFakeStudioApi } = await import("./fixture/fakeStudioApi");
  fx = createStudioFixture(); restore = installFakeStudioApi(adminApi as any, fx);
  const host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => { root!.render(h(StudioEditor, { settings: fx.settings, onExit: () => {}, initialLocation: at } as any)); });
  await tick(); await say({ type: "PREVIEW_READY" });
}

describe("Studio on a phone", () => {
  it("shows a tapped part's tools, opens its settings on Change, and gives the dock back", async () => {
    await open();
    expect(bar()).toBeNull(); expect(named("Parts")).toBeTruthy();
    await say(box);
    expect(panel()).toBe(false);
    expect(bar()?.textContent).toMatch(/^Newsletter boxChange.*Colours.*Space.*Look.*More$/);
    await press("Change");
    expect(bar()).toBeNull(); expect(panel()).toBe(true);
    await press("Make this taller");
    expect(document.querySelector("#studio-left[data-tall]")).toBeTruthy();
    await press("Close");
    expect(panel()).toBe(false); expect(bar()).toBeNull();
  });
  it("changes a colour from its sheet, and Undo brings it back", async () => {
    await open(); await say(box); await press("Colours");
    const undo = () => document.querySelector<HTMLButtonElement>('[aria-label^="Undo"]')!;
    expect(undo().disabled).toBe(true);
    await press("Soft");
    expect(document.querySelector("[data-studio-page-menu]")).toBeNull();
    expect(undo().disabled).toBe(false); expect(bar()).toBeTruthy();
    await act(async () => { undo().click(); }); await tick();
    expect(undo().disabled).toBe(true);
  });
  it("puts Theme actions in the dock as More, and opens a tool from a link", async () => {
    await open({ tool: "versions" });
    expect(document.querySelector("[data-studio-nav] [aria-label='Theme actions']")).toBeTruthy();
    expect(document.body.textContent).toMatch(/Version history/);
  });
  it("leaves a computer as it was: the settings open beside the page at once", async () => {
    width = 1400; await open(); await say(box);
    expect(bar()).toBeNull(); expect(panel()).toBe(true);
    expect(named("Make this taller")).toBeUndefined(); expect(document.querySelector("[data-studio-nav] [aria-label='Theme actions']")).toBeNull();
  });
});

describe("phoneTools", () => {
  const noop = () => {};
  it("takes the menu's own rows in a thumb's order, and leaves the rest under More", () => {
    const tools = phoneTools([{ label: "Change the picture", onPick: noop }, { label: "Settings", onPick: noop }, "line", { label: "Colours", items: [{ label: "Soft", onPick: noop }], across: 4 },
      { label: "Move", items: [{ label: "Up", disabled: true, onPick: noop }, { label: "Down", onPick: noop }] }, { label: "Copy", items: [{ label: "Duplicate", onPick: noop }] }, { label: "Hide", onPick: noop }, { label: "Remove", onPick: noop }]);
    expect(tools.map((t) => t.label)).toEqual(["Change", "Photo", "Colours", "Up", "Down", "Hide"]);
    expect(tools.find((t) => t.id === "Up")?.disabled).toBe(true);
    expect(tools.find((t) => t.id === "Colours")).toMatchObject({ across: 4, title: "Colours" });
  });
});
