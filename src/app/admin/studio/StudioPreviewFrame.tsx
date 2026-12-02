import { useEffect, useRef, useState, type ReactNode } from "react";
import { fitScale, type Zoom } from "./studioUiState";

const RULER_TICKS = [
  { width: 390, label: "Phone" },
  { width: 768, label: "Tablet" },
  { width: 1024, label: "Laptop" },
  { width: 1200, label: "Desktop" },
  { width: 1440, label: "Wide" },
] as const;

function breakpointLabel(w: number): string {
  if (w <= 767) return "Phone";
  if (w <= 1023) return "Tablet";
  return "Desktop";
}

function snapWidth(raw: number): number {
  const clamped = Math.max(320, Math.min(1920, Math.round(raw)));
  for (const t of RULER_TICKS) {
    if (Math.abs(clamped - t.width) <= 8) return t.width;
  }
  return clamped;
}

/**
 * Holds the preview iframe at the device's real width (so the shop picks the right phone/tablet
 * layout) and scales it to fit the space, or to a chosen zoom. 100% scrolls instead of shrinking.
 */
export function StudioPreviewFrame({
  deviceWidth,
  zoom,
  onFitScale,
  loading = false,
  loadingText = "",
  resizable = false,
  customWidth = null,
  onResizeWidth,
  onResetWidth,
  children,
}: {
  deviceWidth: number;
  zoom: Zoom;
  /** Told the scale Fit would use, for the zoom readout. */
  onFitScale?: (scale: number) => void;
  loading?: boolean;
  loadingText?: string;
  resizable?: boolean;
  customWidth?: number | null;
  onResizeWidth?: (width: number) => void;
  onResetWidth?: () => void;
  children: ReactNode;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [draggingWidth, setDraggingWidth] = useState<number | null>(null);
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setBox({ width: el.clientWidth, height: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const fit = fitScale(box.width - 2, deviceWidth);
  useEffect(() => { onFitScale?.(fit); }, [fit]); // eslint-disable-line react-hooks/exhaustive-deps
  const scale = zoom === "fit" ? fit : zoom / 100;
  const height = Math.max(240, box.height);

  const startResize = (side: -1 | 1) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onResizeWidth) return;
    e.preventDefault();
    const startX = e.clientX;
    const origin = deviceWidth;
    setDraggingWidth(origin);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const move = (ev: PointerEvent) => {
      const delta = (ev.clientX - startX) * side * 2;
      const next = snapWidth(origin + delta / Math.max(0.25, scale));
      setDraggingWidth(next);
      onResizeWidth(next);
    };
    const end = () => {
      setDraggingWidth(null);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  return (
    <div className="studio-preview-wrap">
      {resizable && onResizeWidth && (
        <div className="studio-ruler" data-studio-ruler role="group" aria-label="Viewport breakpoint ruler">
          <div className="studio-ruler-ticks">
            {RULER_TICKS.map((t) => (
              <button
                key={t.width}
                type="button"
                className="studio-ruler-tick"
                data-active={deviceWidth === t.width ? "true" : undefined}
                title={`Preview at ${t.width}px (${t.label})`}
                onClick={() => onResizeWidth(t.width)}
              >
                {t.width}
              </button>
            ))}
          </div>
          <span className="studio-ruler-readout" data-studio-ruler-readout>
            {draggingWidth ?? deviceWidth}px · {breakpointLabel(draggingWidth ?? deviceWidth)}
          </span>
          {customWidth != null && onResetWidth && (
            <button type="button" className="studio-ruler-reset" onClick={onResetWidth}>
              Reset
            </button>
          )}
        </div>
      )}
      <div className="studio-preview-viewport" ref={viewport} data-zoom={zoom}>
        <div className="studio-preview-stage" style={{ width: deviceWidth * scale, height }}>
          {resizable && onResizeWidth && (
            <>
              <div
                className="studio-resize-handle studio-resize-handle-left"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize preview left edge"
                title="Drag to resize preview width"
                onPointerDown={startResize(-1)}
              />
              <div
                className="studio-resize-handle studio-resize-handle-right"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize preview right edge"
                title="Drag to resize preview width"
                onPointerDown={startResize(1)}
              />
            </>
          )}
          <div
            className="studio-preview-frame"
            data-scale={scale.toFixed(3)}
            style={{
              width: deviceWidth,
              minWidth: deviceWidth,
              height: height / scale,
              transform: scale === 1 ? undefined : `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            {children}
          </div>
        </div>
      </div>
      {/* Shown from the start, until the shop page reports ready, so the canvas is never an unexplained blank. The
          status line above already announces loading, so this is for sight only. */}
      {loading && <div className="studio-preview-loading" aria-hidden="true" data-studio-preview-loading>{loadingText}</div>}
    </div>
  );
}
