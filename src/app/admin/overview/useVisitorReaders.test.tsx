// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const shop = vi.hoisted(() => ({ book: { id: "a", title: "Low Tide", tags: ["poetry"] } as any }));
vi.mock("../api", () => ({ adminApi: { getBook: async () => ({ ...shop.book }), updateBook: async (_id: string, patch: any) => { shop.book = { ...shop.book, ...patch }; } } }));
import { useVisitorReaders } from "./useVisitorReaders";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe("adding a missed search to a book", () => {
  it("keeps the word added a moment ago, and only offers books on the shop", async () => {
    const books = [{ ...shop.book }, { id: "b", title: "A draft", status: "draft" }], input = { visits: { daily: [], dailyAll: [], report: null }, books, current: [], paid: [], range: { startKey: "2027-01-01" } } as any;
    let facts!: ReturnType<typeof useVisitorReaders>;
    const Probe = () => { facts = useVisitorReaders(input); return null; }, root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Probe />));
    expect(facts.findable.map((b: any) => b.id)).toEqual(["a"]);
    await act(() => facts.addWord("haiku", "a"));
    await act(() => facts.addWord("tanka", "a"));
    expect(shop.book.tags).toEqual(["poetry", "haiku", "tanka"]);
    act(() => root.unmount());
  });
});
