// Reads something once for a screen and keeps the last answer, so coming back shows it at once while it is read again.
import { useCallback, useEffect, useState } from "react";

const kept = new Map<string, unknown>();
/** Screens under the top one stay mounted: every one that shows this is told when it is read or changed again. */
const ears = new Map<string, Set<(v: any) => void>>();
const keep = (key: string, v: unknown) => { kept.set(key, v); ears.get(key)?.forEach((f) => f(v)); };
/** `null` until the first answer; `failed` only when there is nothing to show. */
export function useLoad<T>(key: string, read: () => Promise<T>) {
  const [data, setData] = useState<T | null>(() => (kept.get(key) as T) ?? null);
  const [failed, setFailed] = useState(false);
  const again = useCallback(async () => {
    setFailed(false);
    try { const v = await read(); setData(v); keep(key, v); return v; }
    catch { if (!kept.has(key)) setFailed(true); return null; }
  }, [key]);
  useEffect(() => {
    const mine = ears.get(key) || new Set(); ears.set(key, mine); mine.add(setData);
    return () => { mine.delete(setData); };
  }, [key]);
  useEffect(() => { void again(); }, [again]);
  /** Shows a change before it is read back. */
  const put = useCallback((v: T) => { setData(v); keep(key, v); }, [key]);
  return { data, failed: failed && !data, again, put };
}
const others = new Set<() => void>();
/** A screen that keeps its answers elsewhere says how to drop them. */
export const alsoForget = (forget: () => void) => { others.add(forget); };
/** Signing out: nothing that was read stays in the page. */
export const forgetLoads = () => { kept.clear(); others.forEach((f) => f()); };
/** Something changed elsewhere: this is read afresh the next time it is shown. */
export const forgetLoad = (key: string) => { kept.delete(key); };
