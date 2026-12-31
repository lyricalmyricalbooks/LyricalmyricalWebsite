// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, dayOf } from "./planCalendar";
import { StudioPlan } from "./StudioPlan";
import { isoToTorontoLocal } from "./themeSchedule";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const theme = { id: "t1", name: "Autumn", savedAt: "2026-10-01T00:00:00Z", design: { autumn: 1 } };
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
function api(entries: any[] = [], lastRunAt: string | null = new Date().toISOString()) {
  return { list: vi.fn(async () => entries), add: vi.fn(async () => ({})), change: vi.fn(async () => {}), cancel: vi.fn(async () => {}), endNow: vi.fn(async () => {}),
    publishedAt: vi.fn(async () => null), status: vi.fn(async () => (lastRunAt ? { lastRunAt } : null)), design: vi.fn(async () => ({ design: { planned: 1 }, back: { before: 1 } })) };
}
async function mount(props: any) {
  const host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  const all = { onClose: vi.fn(), draft: { draft: 1 }, live: { live: 1 }, everPublished: true, savedThemes: [theme], picture: vi.fn(async () => null), onLookAround: vi.fn(),
    placeOf: (s: string) => s, onLiveChanged: vi.fn(), askConfirm: vi.fn(async () => true), say: vi.fn(), api: api(), ...props };
  await act(async () => { root!.render(h(StudioPlan, all)); });
  await settle();
  return all;
}
const button = (text: string, scope: ParentNode = document.body) => [...scope.querySelectorAll("button")].find(b => b.textContent?.trim() === text) as HTMLButtonElement;
const press = async (el: HTMLElement) => { await act(async () => el.click()); await settle(); };
const set = (el: HTMLInputElement | HTMLSelectElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
});
const times = () => [...document.querySelectorAll<HTMLInputElement>('input[type="datetime-local"]')];
const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; });

describe("Plan changes › Calendar", () => {
  it("plans a saved look that ends by itself, in the shop's own time", async () => {
    const a = api();
    await mount({ api: a, startWith: "t1" });
    expect(document.querySelector("select")!.value).toBe("theme:t1");
    await press(button("Ends by itself"));
    const start = `${days(2).slice(0, 13)}:00:00.000Z`;
    await set(times()[0], isoToTorontoLocal(start));
    await set(times()[1], isoToTorontoLocal(new Date(Date.parse(start) + 3 * 86_400_000).toISOString()));
    await press(button("Plan it"));
    expect(a.add).toHaveBeenCalledWith(expect.objectContaining({ kind: "campaign", name: "Autumn", design: { autumn: 1 }, startAt: start }));
  });
  it("shows problems instead of saving, and says when planned looks can't go live", async () => {
    const a = api([], null);
    await mount({ api: a, startWith: "" });
    expect(document.querySelector("[data-scheduler-health]")!.getAttribute("data-scheduler-health")).toBe("never");
    await set(times()[0], "2020-01-01T09:00");
    await press(button("Plan it"));
    expect(document.querySelector("[role=alert]")!.textContent).toMatch(/already passed/);
    expect(a.add).not.toHaveBeenCalled();
  });
  it("lists what's coming, on now and past, with Cancel, End now and Change", async () => {
    const a = api([
      { id: "s1", kind: "publish", name: "Winter", status: "scheduled", startAt: days(9) },
      { id: "s2", kind: "campaign", name: "Sale", status: "live", startAt: days(-3), endAt: days(4) },
      { id: "s3", kind: "campaign", name: "Spring", status: "done", startAt: "2026-04-01T14:00:00.000Z", endAt: "2026-04-10T14:00:00.000Z", note: "kept-later-publish" },
    ]);
    await mount({ api: a });
    const row = (id: string) => document.querySelector(`[data-schedule-id="${id}"]`)!;
    await press(button("Cancel", row("s1")));
    expect(a.cancel).toHaveBeenCalledWith("s1");
    await press(button("End now", row("s2")));
    expect(a.endNow).toHaveBeenCalledWith("s2");
    expect(row("s3").textContent).toContain("You published something else while it ran");
    // One that is on has started, so only its end moves.
    await press(button("Change", row("s2")));
    expect(times()[0].disabled).toBe(true);
    const end = `${days(6).slice(0, 13)}:00:00.000Z`;
    await set(times()[1], isoToTorontoLocal(end));
    await press(button("Save"));
    expect(a.change).toHaveBeenCalledWith("s2", { name: "Sale", endAt: end });
  });
  it("a day shows the look shoppers see on it, and Look around opens that look on that day", async () => {
    const a = api([{ id: "s1", kind: "campaign", name: "Sale", status: "scheduled", startAt: days(1), endAt: days(4) }]);
    const p = await mount({ api: a });
    expect(document.querySelector("[data-plan-shown]")!.getAttribute("data-plan-shown")).toBe("live");
    const day = addDays(dayOf(Date.now()), 3);
    if (!document.querySelector(`[data-plan-day="${day}"]`)) await press(document.querySelector('[aria-label="Month after"]')!);
    await press(document.querySelector(`[data-plan-day="${day}"]`)!);
    expect(document.querySelector("[data-plan-shown]")!.getAttribute("data-plan-shown")).toBe("s1");
    await press(button("Look around"));
    expect(p.onLookAround).toHaveBeenCalledWith({ planned: 1 }, expect.stringContaining("shoppers see Sale"), expect.any(Number));
  });
  it("never plans the draft in place of a saved look that is gone", async () => {
    await mount({ startWith: "removed" });
    expect(button("Plan it").disabled).toBe(true);
    expect(document.body.textContent).toContain("no longer available");
    await set(document.querySelector("select")!, "draft");
    expect(button("Plan it").disabled).toBe(false);
  });
  it("offers to try again when the plans can't be read, and says so when the sign-in has ended", async () => {
    const a = api(); a.list.mockRejectedValueOnce(new Error("offline"));
    await mount({ api: a });
    await press(button("Try again"));
    expect(document.body.textContent).toContain("Nothing planned yet");
    await act(async () => root!.unmount()); document.body.innerHTML = "";
    const off = api(); off.list.mockRejectedValue(Object.assign(new Error("x"), { code: "permission-denied" }));
    await mount({ api: off });
    expect(document.body.textContent).toContain("Sign in to the admin again");
  });
});
