import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const adminApi = vi.hoisted(() => ({ deleteOrders: vi.fn(), giftCardAdmin: vi.fn(), getBook: vi.fn(), updateBook: vi.fn(), getSettings: vi.fn(), saveThemeVersion: vi.fn(), getCanadaPostLabelRates: vi.fn() }));
const theme = vi.hoisted(() => ({ openWorkspace: vi.fn(), publishDesign: vi.fn() }));
const emailFunction = vi.hoisted(() => vi.fn());
vi.mock("../api", () => ({ adminApi }));
vi.mock("../themeStore", () => theme);
vi.mock("../notificationApi", () => ({ emailFunction }));
import { doPress, postagePrices, PRESSES } from "./presses";

beforeEach(() => { for (const f of [...Object.values(adminApi), ...Object.values(theme), emailFunction]) f.mockReset(); });

describe("what a named button does", () => {
  it("has a line here for everything the server can hand over, and nothing else", () => {
    const server = ["Press", "Upkeep", "Trade"].map((f) => readFileSync(`functions/assistant${f}.js`, "utf8")).join("\n");
    const acts = new Set([...server.matchAll(/\b(?:act: |option\()"(\w+)"/g)].map((m) => m[1]));
    expect(Object.keys(PRESSES).sort()).toEqual([...acts].sort());
  });
  it("does nothing it doesn't know", async () => {
    expect(await doPress("constructor", {})).toMatchObject({ ok: false, sure: true });
  });
  it("says why an order wasn't deleted", async () => {
    adminApi.deleteOrders.mockResolvedValue({ deleted: 0, refused: [{ id: "1", reason: "it was paid" }] });
    expect(await doPress("deleteOrder", { orderId: "1" })).toMatchObject({ ok: false, sure: true, problem: expect.stringContaining("it was paid") });
  });
  it("marks a new gift card, shows its code, and never calls a failure certain", async () => {
    adminApi.giftCardAdmin.mockResolvedValue({ code: "LM-AAAA" });
    const args = { op: "issue", payload: { amountMinor: 5000, sendEmail: false }, mark: "From the Assistant (x)" };
    expect((await doPress("giftCard", args) as any).text).toContain("LM-AAAA");
    expect(adminApi.giftCardAdmin).toHaveBeenCalledWith("issue", { amountMinor: 5000, sendEmail: false, note: "From the Assistant (x)" });
    adminApi.giftCardAdmin.mockRejectedValue(new Error("Something odd."));
    expect(await doPress("giftCard", args)).toMatchObject({ ok: false, sure: false });
  });
  it("changes only whether a book shows, against the book as it stands", async () => {
    const live = { id: "w", title: "Winter Rooms", status: "draft", retailPrice: 30 };
    adminApi.getBook.mockResolvedValue(live);
    await doPress("book", { bookId: "w", do: "publish" });
    expect(adminApi.updateBook).toHaveBeenCalledWith("w", { title: "Winter Rooms", status: "published" }, live);
  });
  it("won't publish a design that moved since", async () => {
    theme.openWorkspace.mockResolvedValue({ rev: 5, draft: {} });
    expect(await doPress("design", { rev: 4 })).toMatchObject({ ok: false, sure: true });
    expect(theme.publishDesign).not.toHaveBeenCalled();
  });
  it("counts the emails that really went", async () => {
    emailFunction.mockResolvedValueOnce({ status: "sent" }).mockResolvedValueOnce({ status: "failed", error: "No such address." });
    expect(await doPress("emails", { stop: false, ids: ["a", "b"] })).toMatchObject({ ok: true, text: "1 of 2 went out. The rest still wait." });
    emailFunction.mockResolvedValue({ status: "failed", error: "No such address." });
    expect(await doPress("emails", { stop: false, ids: ["a"] })).toMatchObject({ ok: false, problem: expect.stringContaining("No such address.") });
  });
  it("lists postage cheapest first", async () => {
    adminApi.getCanadaPostLabelRates.mockResolvedValue({ shipmentId: "s", rates: [{ id: "b", name: "Express", amount: "21.5", currency: "CAD", estimatedDays: 1 }, { id: "a", soldService: "Regular", amount: "14", currency: "CAD", estimatedDays: 4 }] });
    expect(await postagePrices("1")).toEqual([{ id: "a", shipmentId: "s", name: "Regular", when: "About 4 days", price: "CA$14.00" }, { id: "b", shipmentId: "s", name: "Express", when: "About 1 day", price: "CA$21.50" }]);
  });
});
