// The designer asks the page inside it to show one book sold out, on sale… (productSamples.ts, 31 December 2026).
// The message counts only in a preview page framed by the designer: never on the shop, in the View website tab or in a shared
// preview link. The code that makes the samples is loaded when the first one is asked for, so shoppers never get it.
import { useMemo, useSyncExternalStore } from "react";

type Samples = typeof import("./productSamples");
type Shown = { name: Parameters<Samples["sampleProduct"]>[1]; make: Samples } | null;
let shown: Shown = null;
let asked = 0;
const listeners = new Set<() => void>();
const say = (next: Shown) => { shown = next; listeners.forEach(fn => fn()); };

/** Takes the designer's message (previewTab.ts `listen` calls this for every message). True when it was one. */
export function takeSampleMessage(event: MessageEvent, win: Window): boolean {
  if (event.data?.type !== "PRODUCT_SAMPLE") return false;
  if (win.parent === win || event.source !== win.parent || event.origin !== win.location.origin || new URLSearchParams(win.location.search).get("preview") !== "true") return true;
  const turn = ++asked, name = event.data.sample;
  if (!name) { if (shown) say(null); return true; }
  void import("./productSamples").then(make => { if (turn === asked) say(make.isProductSample(name) ? { name, make } : null); }).catch(() => {});
  return true;
}

/** The sample on the page now, or null. */
export const sampleShown = (): string | null => shown?.name ?? null;

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const useShown = () => useSyncExternalStore(subscribe, () => shown, () => null);

/** The bag drawn empty, while the designer styles its "Empty bag" settings. */
export const useSampleEmptyBag = (): boolean => useShown()?.name === "emptyBag";

/** The shop's cards, the first ones as samples while the designer asks for it. */
export function useSampleCards<T>(items: T[]): T[] {
  const on = useShown();
  return useMemo(() => (on ? on.make.sampleCards(items, on.name) : items), [items, on]);
}
/** The book on its own page, and the name of the sample it shows ("" for the real thing). */
export function useSampleProduct<T>(book: T, books: any[]): [T, string] {
  const on = useShown();
  return useMemo(() => (on && book ? [on.make.sampleProduct(book, on.name, undefined, books), on.name] : [book, ""]), [book, books, on]);
}
