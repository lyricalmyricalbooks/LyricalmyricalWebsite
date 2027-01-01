// What every settings screen starts from: the shop's stored settings, and saving one part of them through the Dashboard's own
// saveSection, so a change made here is the same change a computer makes.
import { useState, type ReactNode } from "react";
import { useSettingsDirty } from "../../settingsDirty";
import { Failed, PageTop, Screen, Waiting, usePh } from "../kit";

/** Draws a screen once the settings are read. `close`: it rises from the bottom. */
export function Saved({ title, close, children }: { title: string; close?: boolean; children: (saved: any) => ReactNode }) {
  const ph = usePh(), { saved, settingsFailed, loadSettings } = ph.admin;
  if (!saved) return <Screen top={<PageTop title={title} close={close} />}>{settingsFailed ? <Failed what="Your settings" retry={loadSettings} /> : <Waiting label="Loading your settings" />}</Screen>;
  return <>{children(saved)}</>;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/**
 * Some parts of the settings being changed on one screen. `save` keeps only the parts that changed, one after another, and
 * stops at the first that fails (saveSection has then already said why).
 */
export function useParts<T extends Record<string, any>>(key: string, start: T) {
  const ph = usePh(), [draft, setDraft] = useState<T>(() => JSON.parse(JSON.stringify(start))), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const changed = Object.keys(draft).filter((k) => !same(draft[k] ?? null, start[k] ?? null));
  useSettingsDirty(`phone-${key}`, changed.length > 0 && !busy && !done);
  const save = async (said = "Saved"): Promise<boolean> => {
    setBusy(true);
    try {
      for (const k of changed) if (!(await ph.admin.saveSection(k, { [k]: draft[k] }))) return false;
      ph.toast(said); return true;
    } finally { setBusy(false); }
  };
  /** Saves, then goes back. */
  const saveAndLeave = async (said?: string) => { if (await save(said)) { setDone(true); window.setTimeout(ph.back, 0); } };
  const set = (part: keyof T, patch: any) => setDraft((d) => ({ ...d, [part]: { ...d[part], ...patch } }));
  return { draft, set, setDraft, dirty: changed.length > 0, busy, save, saveAndLeave };
}
/** One part saved straight away, from a switch or a choice. */
export function useSaveNow() {
  const ph = usePh(), [busy, setBusy] = useState(false);
  const now = async (part: string, next: any, said: string) => { setBusy(true); try { const ok = await ph.admin.saveSection(part, { [part]: next }); if (ok) ph.toast(said); return ok; } finally { setBusy(false); } };
  return { busy, now };
}
