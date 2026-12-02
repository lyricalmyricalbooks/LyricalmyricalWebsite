import { useMemo } from "react";
import { auditSectionColors, collectBrandPalette } from "./tokenAudit";

export function StudioTokenGovernance({
  design,
  defaults,
  guardrails,
  onToggleGuardrails,
  onSnapColors,
}: {
  design: any;
  defaults: any;
  guardrails: boolean;
  onToggleGuardrails: (next: boolean) => void;
  onSnapColors: (palette: string[]) => void;
}) {
  const palette = useMemo(() => collectBrandPalette(design, defaults), [design, defaults]);
  const findings = useMemo(() => auditSectionColors(design, palette), [design, palette]);

  return (
    <div className="studio-token-gov" data-studio-token-gov>
      <div className="studio-control-card" data-studio-token-matrix>
        <strong>Brand colour tokens ({palette.length})</strong>
        <div className="studio-token-swatches">
          {palette.slice(0, 12).map((hex) => (
            <span key={hex} className="studio-token-chip-swatch" title={hex}>
              <span className="studio-cat-swatch" style={{ background: hex }} />
              <code>{hex}</code>
            </span>
          ))}
        </div>
        <div className="studio-toggle-row">
          <span className="studio-toggle-label">
            Brand guardrails
            <small className="studio-field-hint">Keep approved palette swatches front and center across pickers.</small>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={guardrails}
            aria-label="Brand guardrails"
            className="studio-switch"
            onClick={() => onToggleGuardrails(!guardrails)}
          >
            <span className="studio-switch-thumb" />
          </button>
        </div>
      </div>

      <div className="studio-control-card" data-studio-token-audit>
        <strong>Token audit</strong>
        {findings.length === 0 ? (
          <p className="studio-hint">All sections match your brand palette.</p>
        ) : (
          <>
            <p className="studio-hint">{findings.length} off-palette colour{findings.length === 1 ? "" : "s"} found across sections.</p>
            <ul className="studio-token-findings">
              {findings.slice(0, 4).map((f, i) => (
                <li key={`${f.sectionId}:${f.key}:${i}`}>
                  <span>{f.sectionLabel} · <code>{f.value}</code> → <code>{f.nearest}</code></span>
                </li>
              ))}
            </ul>
            <button type="button" className="studio-link-button" onClick={() => onSnapColors(palette)}>
              Snap to brand palette
            </button>
          </>
        )}
      </div>
    </div>
  );
}
