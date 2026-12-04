import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./api", () => ({ adminApi: {
  getFulfillmentOrders: vi.fn(async () => [{ id: "default" }]),
  getRecentWindowOrders: vi.fn(async () => [{ id: "window" }]),
} }));

import { getOrdersCached, invalidateOrders, noteLoadedOrders, ordersComplete, peekOrders, setOrdersLoader, ORDERS_CACHE_MS } from "./ordersCache";

afterEach(() => setOrdersLoader());

describe("ordersCache", () => {
  it("shares one in-flight load and reuses it for a minute", async () => {
    const load = vi.fn(async () => [{ id: "a" }]);
    setOrdersLoader(load);
    const [x, y] = await Promise.all([getOrdersCached(), getOrdersCached()]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(x).toBe(y);
    await getOrdersCached();
    expect(load).toHaveBeenCalledTimes(1);
    await getOrdersCached({ now: Date.now() + ORDERS_CACHE_MS + 1 });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("force and invalidate load again", async () => {
    const load = vi.fn(async () => [{ id: "a" }]);
    setOrdersLoader(load);
    await getOrdersCached();
    await getOrdersCached({ force: true });
    expect(load).toHaveBeenCalledTimes(2);
    invalidateOrders();
    expect(peekOrders()).toBeNull();
    await getOrdersCached();
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("an older answer never overwrites a newer one, and failures are not cached", async () => {
    let resolveSlow: (v: any[]) => void = () => {};
    const slow = new Promise<any[]>((r) => { resolveSlow = r; });
    const load = vi.fn().mockReturnValueOnce(slow).mockResolvedValueOnce([{ id: "new" }]).mockRejectedValueOnce(new Error("x"));
    setOrdersLoader(load);
    const first = getOrdersCached();
    await getOrdersCached({ force: true });
    resolveSlow([{ id: "old" }]);
    await first;
    expect(peekOrders()).toEqual([{ id: "new" }]);
    invalidateOrders();
    await expect(getOrdersCached()).rejects.toThrow("x");
    expect(peekOrders()).toBeNull();
  });

  it("maxAgeMs sets how old a copy may be; 0 reads again", async () => {
    const load = vi.fn(async () => [{ id: "a" }]);
    setOrdersLoader(load);
    const start = Date.now();
    await getOrdersCached({ force: true });
    await getOrdersCached({ maxAgeMs: 270_000, now: start + 200_000 });
    expect(load).toHaveBeenCalledTimes(1);
    await getOrdersCached({ maxAgeMs: 270_000, now: start + 280_000 });
    expect(load).toHaveBeenCalledTimes(2);
    await getOrdersCached({ maxAgeMs: 0 });
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("orders loaded elsewhere (the Orders desk) become the shared copy", async () => {
    const load = vi.fn(async () => [{ id: "loaded" }]);
    setOrdersLoader(load);
    noteLoadedOrders([{ id: "desk" }]);
    expect(await getOrdersCached()).toEqual([{ id: "desk" }]);
    expect(load).not.toHaveBeenCalled();
    expect(peekOrders()).toEqual([{ id: "desk" }]);
  });

  it("reads the recent window by default and every order only when asked", async () => {
    expect(await getOrdersCached({ force: true })).toEqual([{ id: "window" }]);
    expect(ordersComplete()).toBe(false);
    expect(await getOrdersCached({ scope: "all" })).toEqual([{ id: "default" }]);
    expect(ordersComplete()).toBe(true);
  });

  it("a whole-history copy answers recent reads, and refreshes stay whole without reading everything again", async () => {
    const load = vi.fn(async (scope: string, previous: any[] | null) => (scope === "all" ? [{ id: "old" }, { id: "new" }] : [...(previous || []), { id: "fresh" }]));
    setOrdersLoader(load as any);
    await getOrdersCached({ scope: "all" });
    expect(load).toHaveBeenLastCalledWith("all", null);
    await getOrdersCached();
    expect(load).toHaveBeenCalledTimes(1); // the whole copy is fresh: no read
    const later = Date.now() + ORDERS_CACHE_MS + 1;
    const again = await getOrdersCached({ scope: "all", now: later });
    expect(load).toHaveBeenLastCalledWith("recent", [{ id: "old" }, { id: "new" }]); // folded in, not read again in full
    expect(again.map((o) => o.id)).toEqual(["old", "new", "fresh"]);
    expect(ordersComplete()).toBe(true);
    await getOrdersCached({ scope: "all", force: true }); // the Refresh button reads everything
    expect(load).toHaveBeenLastCalledWith("all", null);
  });

  it("a recent copy never answers a whole-history request", async () => {
    const load = vi.fn(async (scope: string) => [{ id: scope }]);
    setOrdersLoader(load as any);
    await getOrdersCached();
    expect(await getOrdersCached({ scope: "all" })).toEqual([{ id: "all" }]);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
