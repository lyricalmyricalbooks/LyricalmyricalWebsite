import { ChevronRight, Monitor, Smartphone, Tablet } from "lucide-react";

type Device = "desktop" | "tablet" | "mobile";
const DEVICES: Device[] = ["desktop", "tablet", "mobile"];
const DEVICE_NAME: Record<Device, string> = { desktop: "Computer", tablet: "Tablet", mobile: "Phone" };
const DEVICE_ICON = { desktop: Monitor, tablet: Tablet, mobile: Smartphone } as const;

/**
 * Where a change lands, as chips under the inspector's title: every page or only this one, and the
 * screen size being previewed (a click moves to the next size). Replaces the old "Changes apply to" selects.
 */
export function ScopeChips(p: {
  scope: "all" | "page";
  onScope: (scope: "all" | "page") => void;
  pageLabel: string;
  /** The page can't hold its own value (a collection's alternate template). */
  pageDisabled?: boolean;
  device?: Device;
  onDevice?: (device: Device) => void;
}) {
  const Icon = p.device ? DEVICE_ICON[p.device] : null;
  const next = p.device ? DEVICES[(DEVICES.indexOf(p.device) + 1) % DEVICES.length] : null;
  return (
    <div className="studio-scope-chips" role="group" aria-label="Changes apply to" data-studio-scope>
      <button type="button" className="studio-chip" aria-pressed={p.scope === "all"} onClick={() => p.onScope("all")}>All pages</button>
      <button type="button" className="studio-chip" aria-pressed={p.scope === "page"} disabled={p.pageDisabled}
        title={p.pageDisabled ? "This page always follows every page" : undefined} onClick={() => p.onScope("page")}>Only {p.pageLabel}</button>
      {p.device && Icon && next && p.onDevice && (
        <button type="button" className="studio-chip studio-chip-device" onClick={() => p.onDevice!(next)}
          aria-label={`${DEVICE_NAME[p.device]} size. Switch to ${DEVICE_NAME[next]}`} title={`Editing the ${DEVICE_NAME[p.device].toLowerCase()} size. Click for ${DEVICE_NAME[next].toLowerCase()}.`}>
          <Icon size={13} aria-hidden="true" /> {DEVICE_NAME[p.device]}
        </button>
      )}
    </div>
  );
}

export type WholeSiteRow = { id: string; title: string; count: number; changed?: number };

/** Whole site: the settings that shape every page, first in the inspector when nothing is selected. */
export function WholeSiteRows({ rows, onOpen }: { rows: WholeSiteRow[]; onOpen: (id: string) => void }) {
  return (
    <ul className="studio-whole-site" aria-label="Whole site">
      {rows.map(r => (
        <li key={r.id}>
          <button type="button" onClick={() => onOpen(r.id)} data-studio-whole-site={r.id}>
            <strong>{r.title}</strong>
            <span>{r.changed ? `${r.changed} changed` : `${r.count} settings`}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
