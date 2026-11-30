import { Minus, Plus } from "lucide-react";
import { ZOOM_STEPS, type Zoom } from "./studioUiState";

/**
 * Preview zoom as one small group: − and + step through 50, 75 and 100%, and the readout between them
 * switches between Fit (the shop scaled to the space) and Real size (100%, scrolls instead of shrinking).
 */
export function ZoomControl({ zoom, fitPercent, onZoom }: { zoom: Zoom; fitPercent: number; onZoom: (zoom: Zoom) => void }) {
  const current = zoom === "fit" ? fitPercent : zoom;
  const smaller = [...ZOOM_STEPS].reverse().find(z => z < current) ?? null;
  const bigger = ZOOM_STEPS.find(z => z > current) ?? null;
  const fit = zoom === "fit";
  return (
    <div className="studio-zoom-control" role="group" aria-label="Preview zoom" data-studio-zoom={zoom}>
      <button type="button" aria-label="Zoom out" title="Zoom out" disabled={smaller === null} onClick={() => smaller !== null && onZoom(smaller)}>
        <Minus size={13} aria-hidden="true" />
      </button>
      <button type="button" className="studio-zoom-readout" onClick={() => onZoom(fit ? 100 : "fit")}
        aria-label={fit ? `Fit to screen, ${fitPercent}%. Show at real size` : `${zoom}%. Fit to screen`}
        title={fit ? "Show the shop at real size (Z)" : "Fit the shop to the space (Z)"}>
        {fit ? <><span>Fit</span> {fitPercent}%</> : `${zoom}%`}
      </button>
      <button type="button" aria-label="Zoom in" title="Zoom in" disabled={bigger === null} onClick={() => bigger !== null && onZoom(bigger)}>
        <Plus size={13} aria-hidden="true" />
      </button>
    </div>
  );
}
