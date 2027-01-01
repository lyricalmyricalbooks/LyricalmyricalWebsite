// Reads something once for a screen and keeps the last answer, so coming back shows it at once while it is read again.
import { useCallback, useEffect, useState } from "react";

const kept = new Map<string, unknown>();
/** `null` until the first answer; `failed` only when there is nothing to show. */
export function useLoad<T>(key: string, read: () => Promise<T>) {
  const [data, setData] = useState<T | null>(() => (kept.get(key) as T) ?? null);
  const [failed, setFailed] = useState(false);
  const again = useCallback(async () => {
    setFailed(false);
    try { const v = await read(); kept.set(key, v); setData(v); return v; }
    catch { if (!kept.has(key)) setFailed(true); return null; }
  }, [key]);
  useEffect(() => { void again(); }, [again]);
  /** Shows a change before it is read back. */
  const put = useCallback((v: T) => { kept.set(key, v); setData(v); }, [key]);
  return { data, failed: failed && !data, again, put };
}
/** Signing out. */
export const forgetLoads = () => kept.clear();
/** Something changed elsewhere: this is read afresh the next time it is shown. */
export const forgetLoad = (key: string) => { kept.delete(key); };
