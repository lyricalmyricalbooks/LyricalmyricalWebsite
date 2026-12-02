import { useRef, useState } from "react";
import { Link2, RotateCcw } from "lucide-react";
import { GAP_KEYS, PADDING_KEYS, spacingKey, type Device } from "./canvasTools";
import { fieldBounds, getSectionFields } from "../ThemeEditorExtensions";
import type { Section } from "./studioModel";

const PADDING_PRESETS = [0, 16, 32, 48, 64, 96] as const;

const SIDE_SHORT: Record<string, string> = {
  paddingTop: "Top",
  paddingBottom: "Bottom",
  paddingLeft: "Left",
  paddingRight: "Right",
};

export function StudioSpacingControls({
  section,
  device,
  onPatch,
}: {
  section: Section;
  device: Device;
  onPatch: (patch: any) => void;
}) {
  const [linkV, setLinkV] = useState(true);
  const [linkH, setLinkH] = useState(true);
  const [activeSide, setActiveSide] = useState<string>("paddingTop");
  const scrubRef = useRef<{ key: string; start: number; origin: number } | null>(null);

  const gaps = getSectionFields(section.type).filter((f) => GAP_KEYS.includes(f.key));
  const padFields = PADDING_KEYS.map((key) => ({
    baseKey: key,
    key: spacingKey(key, device),
    short: SIDE_SHORT[key] || key,
    label: key.replace(/[A-Z]/g, (m) => " " + m.toLowerCase()),
    min: 0,
    max: 240,
  }));

  const commitPadding = (baseKey: string, value: number | undefined) => {
    const k = spacingKey(baseKey, device);
    const patch: Record<string, any> = { [k]: value };
    if (linkV && (baseKey === "paddingTop" || baseKey === "paddingBottom")) {
      const twin = baseKey === "paddingTop" ? "paddingBottom" : "paddingTop";
      patch[spacingKey(twin, device)] = value;
    } else if (linkH && (baseKey === "paddingLeft" || baseKey === "paddingRight")) {
      const twin = baseKey === "paddingLeft" ? "paddingRight" : "paddingLeft";
      patch[spacingKey(twin, device)] = value;
    }
    onPatch(patch);
  };

  const applyPreset = (px: number) => {
    commitPadding(activeSide || "paddingTop", px);
  };

  const renderSide = (f: (typeof padFields)[number]) => {
    const raw = section.settings[f.key];
    const hasCustom = raw !== undefined && raw !== "";
    const inherited = device === "desktop" ? "Auto" : String(section.settings[f.baseKey] ?? "Auto");
    const isHorizontal = f.baseKey === "paddingLeft" || f.baseKey === "paddingRight";
    const startScrub = (e: React.PointerEvent<HTMLSpanElement>) => {
      e.preventDefault();
      const base = Number.isFinite(Number(raw)) ? Number(raw) : Number(section.settings[f.baseKey]) || 0;
      const start = isHorizontal ? e.clientX : e.clientY;
      scrubRef.current = { key: f.baseKey, start, origin: base };
      const targetEl = e.currentTarget;
      try { targetEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      const move = (ev: PointerEvent) => {
        if (!scrubRef.current) return;
        const delta = (isHorizontal ? ev.clientX : ev.clientY) - scrubRef.current.start;
        const step = ev.shiftKey ? 1 : 4;
        const next = Math.max(f.min, Math.min(f.max, Math.round((scrubRef.current.origin + delta) / step) * step));
        commitPadding(f.baseKey, next);
      };
      const end = () => {
        scrubRef.current = null;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
    };

    return (
      <div className={`studio-box-side studio-box-${f.short.toLowerCase()}`} data-studio-box-side={f.baseKey}>
        <span
          className="studio-box-label"
          title="Drag to adjust spacing (hold Shift for 1px)"
          onPointerDown={startScrub}
        >
          {f.short}
          {hasCustom && <span className="studio-override-dot" data-studio-overridden="true" title={`Custom ${f.label} on ${device}`} />}
        </span>
        <div className="studio-box-input-wrap">
          <input
            key={`${f.key}:${String(raw)}`}
            aria-label={`${f.label} · ${device}`}
            type="number"
            min={f.min}
            max={f.max}
            defaultValue={raw ?? ""}
            placeholder={inherited}
            onFocus={() => setActiveSide(f.baseKey)}
            onBlur={(e) => {
              const v = e.currentTarget.value;
              const value = v === "" ? undefined : Number(v);
              if (value === undefined || (Number.isFinite(value) && value >= f.min && value <= f.max)) {
                if (value !== raw) commitPadding(f.baseKey, value);
              } else {
                e.currentTarget.value = String(raw ?? "");
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
          {hasCustom && (
            <button
              type="button"
              className="studio-box-reset"
              aria-label={`Reset ${f.label} · ${device}`}
              title={`Reset ${f.label}`}
              onClick={() => onPatch({ [f.key]: undefined })}
            >
              <RotateCcw size={10} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="studio-control-card" data-studio-box-model="true">
      <div className="studio-box-head">
        <strong>Spacing · {device}</strong>
        <div className="studio-box-links">
          <button
            type="button"
            className="studio-box-link-btn"
            aria-pressed={linkV}
            data-studio-link-v
            title="Link top & bottom padding"
            onClick={() => setLinkV((v) => !v)}
          >
            <Link2 size={11} aria-hidden="true" /> T/B
          </button>
          <button
            type="button"
            className="studio-box-link-btn"
            aria-pressed={linkH}
            data-studio-link-h
            title="Link left & right padding"
            onClick={() => setLinkH((v) => !v)}
          >
            <Link2 size={11} aria-hidden="true" /> L/R
          </button>
        </div>
      </div>
      <p className="studio-hint">Drag labels or preview edges to adjust; click presets to apply.</p>

      <div className="studio-box-model">
        {renderSide(padFields[0])}
        <div className="studio-box-middle">
          {renderSide(padFields[2])}
          <div className="studio-box-center" aria-hidden="true">
            <span>Section</span>
            <small>{SIDE_SHORT[activeSide] || "Top"}</small>
          </div>
          {renderSide(padFields[3])}
        </div>
        {renderSide(padFields[1])}
      </div>

      <div className="studio-box-presets" role="group" aria-label={`Quick ${SIDE_SHORT[activeSide] || "padding"} presets`}>
        {PADDING_PRESETS.map((px) => (
          <button key={px} type="button" className="studio-box-preset" onClick={() => applyPreset(px)}>
            {px}
          </button>
        ))}
      </div>

      {gaps.length > 0 && (
        <div className="studio-box-gaps">
          {gaps.map((f) => {
            const bounds = fieldBounds(f);
            const key = spacingKey(f.key, device);
            const raw = section.settings[key];
            const hasCustom = raw !== undefined && raw !== "";
            return (
              <label key={key} className="studio-box-gap-field">
                <span>
                  {f.label}
                  {hasCustom && <span className="studio-override-dot" data-studio-overridden="true" />}
                </span>
                <div className="studio-box-input-wrap">
                  <input
                    key={`${key}:${String(raw)}`}
                    aria-label={`${f.label} · ${device}`}
                    type="number"
                    min={bounds.min ?? 0}
                    max={bounds.max ?? 240}
                    defaultValue={raw ?? ""}
                    placeholder={device === "desktop" ? "Automatic" : String(section.settings[f.key] ?? "Inherited")}
                    onBlur={(e) => {
                      const v = e.currentTarget.value;
                      const value = v === "" ? undefined : Number(v);
                      if (
                        value === undefined ||
                        (Number.isFinite(value) && value >= (bounds.min ?? 0) && value <= (bounds.max ?? 240))
                      ) {
                        onPatch({ [key]: value });
                      } else {
                        e.currentTarget.value = String(raw ?? "");
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                  />
                  {hasCustom && (
                    <button
                      type="button"
                      className="studio-box-reset"
                      aria-label={`Reset ${f.label} · ${device}`}
                      onClick={() => onPatch({ [key]: undefined })}
                    >
                      <RotateCcw size={10} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
