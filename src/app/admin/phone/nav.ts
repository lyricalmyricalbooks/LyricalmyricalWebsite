// Moving around the phone app. The address bar is the truth: going forward is a new address, the phone's own Back button
// (or the arrow) goes back one, and an open sheet is one Back step too. Screens under the top one stay mounted, so a list
// is where you left it.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { placeFromHash, rises, type Place } from "./phoneRoute";

export type Layer = { id: number; hash: string; place: Place; move: string; leaving?: boolean };
export type SheetSpec = { title: string; node: ReactNode };
export type Nav = {
  top: Layer; layers: Layer[]; sheet: SheetSpec | null;
  /** Opens a screen by address. `swap` puts it in place of the one on screen. */ go: (hash: string, swap?: boolean) => void;
  back: () => void;
  openSheet: (s: SheetSpec) => void;
  /** Changes the open sheet in place (a step in it). */ setSheet: (s: SheetSpec) => void;
  /** Closes the sheet, then does the next thing. */ closeSheet: (then?: () => void) => void;
};

const SLIDE_MS = 360;
const KEEP = 7;
const urlFor = (hash: string) => window.location.pathname + window.location.search + hash;
const sheetMark = () => (window.history.state as { phSheet?: boolean } | null)?.phSheet === true;

/** `ask`: resolves false to stay (unsaved work on a page of settings). `locked`: an editor is open over the phone app. */
export function usePhoneNav({ locked, mustAsk, ask }: { locked: () => boolean; mustAsk: () => boolean; ask: () => Promise<boolean> }): Nav {
  const ids = useRef(0);
  const first = useMemo<Layer>(() => ({ id: 0, hash: window.location.hash, place: placeFromHash(window.location.hash) || placeFromHash("")!, move: "" }), []);
  const [layers, setLayers] = useState<Layer[]>([first]);
  const [sheet, setSheetState] = useState<SheetSpec | null>(null);
  const now = useRef(layers); now.current = layers;
  const sheetOpen = useRef(false);
  const after = useRef<(() => void) | undefined>(undefined);
  const swapping = useRef(false);
  const leaving = useRef(false);
  const guard = useRef({ locked, mustAsk, ask }); guard.current = { locked, mustAsk, ask };

  const shown = (list: Layer[]) => list.filter((l) => !l.leaving);

  const arrive = useCallback((hash: string) => {
    const place = placeFromHash(hash);
    if (!place) return;
    const list = shown(now.current), top = list[list.length - 1], under = list[list.length - 2];
    if (top && top.hash === hash) return;
    const swap = swapping.current; swapping.current = false;
    const isBack = !swap && under?.hash === hash;
    let next: Layer[];
    if (isBack) next = [...list.slice(0, -2), { ...under, move: rises(top.place) ? "down" : "pop" }, { ...top, leaving: true, move: `out-${rises(top.place) ? "down" : "pop"}` }];
    else {
      const layer: Layer = { id: ++ids.current, hash, place, move: swap ? "fade" : rises(place) ? "up" : "push" };
      next = swap ? [...list.slice(0, -1), layer] : [...list.slice(-KEEP, -1), { ...top, move: rises(place) ? "out-up" : "out-push" }, layer];
    }
    now.current = next;
    setLayers(next);
    if (isBack) window.setTimeout(() => setLayers((l) => { const kept = l.filter((x) => x.id !== top.id || !x.leaving); now.current = kept; return kept; }), SLIDE_MS);
  }, []);

  useEffect(() => {
    const read = () => {
      if (sheetOpen.current && !sheetMark()) {
        sheetOpen.current = false; setSheetState(null);
        const then = after.current; after.current = undefined;
        then?.();
      }
      if (guard.current.locked()) return;
      const hash = window.location.hash, list = shown(now.current), top = list[list.length - 1];
      // The owner already said to leave: that screen is still up, so its changes still count as unsaved.
      const agreed = leaving.current; leaving.current = false;
      if (top && hash !== top.hash && !agreed && guard.current.mustAsk()) {
        // Unsaved changes on that screen: stay on it, and go only once the owner says so.
        window.history.pushState(null, "", urlFor(top.hash));
        void guard.current.ask().then((ok) => { if (ok) { swapping.current = leaving.current = true; window.location.hash = hash || "#overview"; } });
        return;
      }
      arrive(hash);
    };
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => { window.removeEventListener("hashchange", read); window.removeEventListener("popstate", read); };
  }, [arrive]);

  const closeSheet = useCallback((then?: () => void) => {
    if (!sheetOpen.current) { then?.(); return; }
    after.current = then;
    if (sheetMark()) window.history.back();
    else { sheetOpen.current = false; setSheetState(null); after.current = undefined; then?.(); }
  }, []);

  const go = useCallback((hash: string, swap = false) => closeSheet(() => {
    if (window.location.hash === hash) return;
    swapping.current = swap;
    if (swap) { window.history.replaceState(null, "", urlFor(hash)); window.dispatchEvent(new PopStateEvent("popstate")); }
    else window.location.hash = hash;
  }), [closeSheet]);

  const back = useCallback(() => closeSheet(() => {
    if (shown(now.current).length > 1) window.history.back();
    else go("#overview", true);
  }), [closeSheet, go]);

  const openSheet = useCallback((s: SheetSpec) => {
    setSheetState(s);
    if (sheetOpen.current) return;
    sheetOpen.current = true;
    window.history.pushState({ phSheet: true }, "", urlFor(window.location.hash));
  }, []);

  const list = shown(layers);
  return { top: list[list.length - 1], layers, sheet, go, back, openSheet, setSheet: setSheetState, closeSheet };
}
