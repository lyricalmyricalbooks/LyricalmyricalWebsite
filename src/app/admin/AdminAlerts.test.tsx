// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import { AdminAlerts } from "./AdminAlerts";
import type { AdminAlert } from "./adminAlerts";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
beforeEach(() => { container = document.createElement("div"); document.body.replaceChildren(container); try { localStorage.clear(); sessionStorage.clear(); } catch {} });

const a = (id: string, tone: AdminAlert["tone"], action: AdminAlert["action"] = "orders"): AdminAlert =>
  ({ id, tone, title: `Title ${id}`, detail: `Detail ${id}`, orderIds: ["o1"], action });

const byText = (label: string) => Array.from(container.querySelectorAll("button")).find((b) => b.textContent === label);
const titles = () => Array.from(container.querySelectorAll(".rp-alert-title")).map((n) => n.textContent);

it("says everything in one line, urgent first, and opens the whole list with every action", async () => {
  const onOpenWebhook = vi.fn();
  const root = createRoot(container);
  await act(async () => root.render(<AdminAlerts alerts={[a("w1", "warning"), a("i1", "info"), a("d1", "danger", "webhook")]}
    onOpenOrder={() => {}} onOpenOrders={() => {}} onOpenWebhook={onOpenWebhook} onOpenNotifications={() => {}} />));
  expect(container.querySelector(".needs-count")!.textContent).toBe("3 things need you");
  expect(container.querySelector(".needs-text")!.textContent).toBe("Title d1, title w1, and 1 more");
  expect(titles()).toEqual([]);
  await act(async () => byText("See all")!.click());
  expect(titles()).toEqual(["Title d1", "Title w1", "Title i1"]);
  await act(async () => byText("Open webhook health")!.click());
  expect(onOpenWebhook).toHaveBeenCalled();
  // Hiding one keeps it hidden in this browser.
  await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Hide “Title d1” for now"]')!.click());
  expect(titles()).not.toContain("Title d1");
  expect(localStorage.getItem("admin-dismissed-alerts")).toContain("d1");
  await act(async () => byText("Close")!.click());
  expect(titles()).toEqual([]);
  await act(async () => root.unmount());
});

it("draws no line of its own on the Overview, only the list its row opens, and reports the count", async () => {
  const onCount = vi.fn();
  const root = createRoot(container);
  const draw = (open: boolean) => act(async () => root.render(<AdminAlerts alerts={[a("w1", "warning"), a("w2", "warning")]} quiet={{ open }} onCount={onCount}
    onOpenOrder={() => {}} onOpenOrders={() => {}} onOpenWebhook={() => {}} onOpenNotifications={() => {}} />));
  await draw(false);
  expect(onCount).toHaveBeenLastCalledWith(2);
  expect(container.textContent).toBe("");
  await draw(true);
  expect(container.querySelector(".rp-needs")).toBeNull();
  expect(titles()).toHaveLength(2);
  await act(async () => root.unmount());
});

it("opens the exact page and sub tab when the Dashboard passes onOpenRoute", async () => {
  const onOpenRoute = vi.fn(), onOpenOrders = vi.fn(), onOpenInventory = vi.fn();
  const root = createRoot(container);
  await act(async () => root.render(<AdminAlerts alerts={[a("l1", "danger", "inventory"), a("o1", "warning", "orders")]}
    onOpenOrder={() => {}} onOpenOrders={onOpenOrders} onOpenWebhook={() => {}} onOpenNotifications={() => {}} onOpenInventory={onOpenInventory} onOpenRoute={onOpenRoute} />));
  await act(async () => byText("See all")!.click());
  const button = (label: string) => Array.from(container.querySelectorAll("button")).find((b) => b.textContent === label)!;
  await act(async () => button("Open Inventory app").click());
  expect(onOpenRoute).toHaveBeenCalledWith({ tab: "inventory", subTab: "inv-link" });
  expect(onOpenInventory).not.toHaveBeenCalled();
  await act(async () => button("Review orders").click());
  expect(onOpenOrders).toHaveBeenCalled();
  await act(async () => root.unmount());
});
