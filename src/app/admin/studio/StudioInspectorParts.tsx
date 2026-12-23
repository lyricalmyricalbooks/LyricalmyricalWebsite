import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Link2, Monitor, Smartphone, Tablet, TextAlignCenter, TextAlignEnd, TextAlignStart, Unlink2 } from "lucide-react";
import { StudioMark } from "./studioMarks";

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
            <StudioMark words={r.title} />
            <strong>{r.title}</strong>
            <span>{r.changed ? `${r.changed} changed` : `${r.count} settings`}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The shop's own colours as one-click picks above a colour field (the full colour picker stays under them). */
export function SwatchRow({ value, swatches, onPick, label }: {
  value: unknown; swatches: { color: string; name: string }[]; onPick: (color: string) => void; label: string;
}) {
  const current = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!swatches.length) return null;
  return (
    <div className="studio-swatches" role="group" aria-label={`${label}: shop colours`}>
      {swatches.map(s => (
        <button key={s.color} type="button" className="studio-swatch" style={{ "--swatch": s.color } as CSSProperties} title={s.name}
          aria-label={`${s.name} (${s.color})`} aria-pressed={current === s.color.toLowerCase()} onClick={() => onPick(s.color)} />
      ))}
    </div>
  );
}

/** A number setting as a slider with its value beside it (text size). Empty means "not set". */
export function SizeSlider({ label, value, min, max, step = 1, suffix = "", onChange, inherited }: {
  label: string; value: number | undefined; min: number; max: number; step?: number; suffix?: string;
  onChange: (value: number | undefined) => void; inherited?: boolean;
}) {
  const shown = typeof value === "number" && Number.isFinite(value) ? value : undefined;
  return (
    <div className="studio-size">
      <input type="range" aria-label={label} min={min} max={max} step={step} value={shown ?? min} data-inherited={shown === undefined || inherited || undefined}
        onChange={e => onChange(Number(e.target.value))} />
      <input type="number" aria-label={`${label} (${suffix || "number"})`} min={min} max={max} step={step} value={shown ?? ""} placeholder="Auto"
        onChange={e => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />
      {suffix && <span aria-hidden="true">{suffix}</span>}
    </div>
  );
}

const SIDE_NAMES = ["top", "right", "bottom", "left"] as const;
type Side = (typeof SIDE_NAMES)[number];

/** Padding on four sides as one box: type a side, or link them so one number sets all four. */
export function SpacingBox({ values, inherited, keys, onChange, label = "Spacing" }: {
  /** The part's own values (empty = follows the larger screen, the page-wide value or the layout). */
  values: Record<Side, number | undefined>;
  /** What an empty side draws, shown greyed in the box. */
  inherited: Record<Side, number | undefined>;
  keys: Record<Side, string>;
  onChange: (sides: Side[], value: number | undefined) => void; label?: string;
}) {
  const same = SIDE_NAMES.every(s => values[s] === values.top);
  const [linked, setLinked] = useState(same);
  const set = (side: Side, raw: string) => {
    const v = raw === "" ? undefined : Math.max(0, Number(raw));
    onChange(linked ? [...SIDE_NAMES] : [side], v);
  };
  return (
    <div className="studio-spacing" role="group" aria-label={label}>
      {SIDE_NAMES.map(side => (
        <label key={side} className={`studio-spacing-${side}`} data-style-key={keys[side]}>
          <span className="rp-sr-only">{label} {side}</span>
          <input type="number" min={0} max={240} inputMode="numeric" value={values[side] ?? ""} placeholder={inherited[side] === undefined ? "–" : String(inherited[side])}
            onChange={e => set(side, e.target.value)} />
        </label>
      ))}
      <button type="button" className="studio-spacing-link" aria-pressed={linked} onClick={() => setLinked(l => !l)}
        aria-label={linked ? "Sides linked: one number sets all four. Click to set each side." : "Set all four sides together"}
        title={linked ? "Linked: one number sets all four sides" : "Link the four sides"}>
        {linked ? <Link2 size={14} aria-hidden="true" /> : <Unlink2 size={14} aria-hidden="true" />}
      </button>
    </div>
  );
}

/** Left / centre / right as three buttons; clicking the chosen one again goes back to the layout's own. */
export function AlignButtons({ value, onChange, label }: { value: unknown; onChange: (value: string | undefined) => void; label: string }) {
  const current = value === "centre" ? "center" : value;
  const items = [["left", TextAlignStart, "Left"], ["center", TextAlignCenter, "Centre"], ["right", TextAlignEnd, "Right"]] as const;
  return (
    <div className="studio-align" role="group" aria-label={label}>
      {items.map(([v, Icon, name]) => (
        <button key={v} type="button" aria-pressed={current === v} onClick={() => onChange(current === v ? undefined : v)}>
          <Icon size={14} aria-hidden="true" /> {name}
        </button>
      ))}
    </div>
  );
}

/** Everything else for the part, one click away. Opens by itself when Find anything jumps to a field inside. */
export function AllSettings({ count, keys, focusKey, children }: {
  count: number; keys: string[]; focusKey?: { key: string; nonce: number } | null; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (focusKey && keys.includes(focusKey.key)) setOpen(true); }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!count) return null;
  return (
    <section className="studio-all-settings">
      <button type="button" className="studio-all-settings-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span>All settings</span><small>{count} more</small>
        {open ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
      </button>
      {open && <div className="studio-all-settings-body">{children}</div>}
    </section>
  );
}
