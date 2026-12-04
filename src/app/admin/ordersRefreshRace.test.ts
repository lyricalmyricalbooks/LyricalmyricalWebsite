// A whole-history read that lands while a window read is on its way must stay whole (reliability round 3 review).
import { describe, expect, it, vi } from "vitest";

const gate: { full?: (v: any[]) => void; window?: (v: any[]) => void } = {};
vi.mock("./api", () => ({
  adminApi: {
    getFulfillmentOrders: () => new Promise((r) => { gate.full = r; }),
    getRecentWindowOrders: () => new Promise((r) => { gate.window = r; }),
    getRecentFulfillmentOrders: async () => [],
  },
}));

import { refreshOrdersCache, ordersListComplete } from "./Orders";
import { getOrdersCached, ordersComplete } from "./ordersCache";

const order = (n: number) => ({ id: `o${n}`, createdAt: new Date(Date.UTC(2020, 0, 1) + n * 86_400_000).toISOString() });

describe("refreshOrdersCache", () => {
  it("never shrinks a whole history back to the window when the two reads cross", async () => {
    const recent = refreshOrdersCache();
    const all = refreshOrdersCache({ scope: "all" });
    const everything = Array.from({ length: 51 }, (_, i) => order(i));
    gate.full!(everything);
    await all;
    gate.window!([order(50)]);
    const after = await recent;
    expect(after).toHaveLength(51);
    expect(ordersListComplete()).toBe(true);
    expect(ordersComplete()).toBe(true);
    expect(await getOrdersCached({ scope: "all" })).toHaveLength(51);
  });
});
