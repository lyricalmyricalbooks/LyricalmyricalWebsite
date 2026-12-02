import { Fragment } from "react";
import { SectionFieldEditor } from "../ThemeEditorExtensions";
import { uploadStudioImage } from "./mediaUpload";
import { sectionStyleValue, type SectionStyleField, type SectionTab } from "./sectionStyleSchema";

const POSITION_MATRIX: { value: string; label: string }[] = [
  { value: "top left", label: "Top left" },
  { value: "top", label: "Top" },
  { value: "top right", label: "Top right" },
  { value: "left", label: "Left" },
  { value: "", label: "Center" },
  { value: "right", label: "Right" },
  { value: "bottom left", label: "Bottom left" },
  { value: "bottom", label: "Bottom" },
  { value: "bottom right", label: "Bottom right" },
];

const SEGMENTED_CHOICES: Record<string, { value: string; label: string }[]> = {
  btnStyle: [
    { value: "", label: "Inherit" },
    { value: "solid", label: "Solid" },
    { value: "outline", label: "Outline" },
    { value: "ghost", label: "Ghost" },
  ],
  containerWidth: [
    { value: "", label: "Inherit" },
    { value: "xs", label: "XS" },
    { value: "sm", label: "SM" },
    { value: "md", label: "MD" },
    { value: "lg", label: "LG" },
    { value: "xl", label: "XL" },
    { value: "full", label: "Full" },
  ],
  textTransform: [
    { value: "", label: "Inherit" },
    { value: "none", label: "As typed" },
    { value: "uppercase", label: "AA" },
    { value: "lowercase", label: "aa" },
    { value: "capitalize", label: "Aa" },
  ],
};

function VisualStyleHelper({
  field,
  value,
  onChange,
}: {
  field: SectionStyleField;
  value: any;
  onChange: (next: string) => void;
}) {
  const current = value ?? "";
  if (field.key === "bgImagePosition") {
    return (
      <div className="studio-pos-matrix" role="group" aria-label={`${field.label} visual grid`} data-studio-pos-matrix>
        {POSITION_MATRIX.map((cell) => (
          <button
            key={cell.label}
            type="button"
            className="studio-pos-cell"
            aria-label={`Position: ${cell.label}`}
            aria-pressed={current === cell.value}
            title={cell.label}
            onClick={() => onChange(cell.value)}
          >
            <span className="studio-pos-dot" />
          </button>
        ))}
      </div>
    );
  }
  const choices = SEGMENTED_CHOICES[field.key];
  if (!choices) return null;
  return (
    <div className="studio-seg-picker" role="group" aria-label={`${field.label} quick choices`} data-studio-seg-picker={field.key}>
      {choices.map((c) => (
        <button
          key={c.label}
          type="button"
          className="studio-seg-btn"
          aria-pressed={current === c.value}
          onClick={() => onChange(c.value)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** One tab of a section's look and layout settings, grouped under small headings. */
export function StudioSectionStyle({ fields, tab, settings, search, onPatch }: {
  fields: SectionStyleField[]; tab: SectionTab; settings: Record<string, any>; search: string;
  onPatch: (patch: Record<string, any>) => void;
}) {
  const q = search.trim().toLowerCase();
  const shown = fields.filter(f => f.tab === tab && (!q || `${f.label} ${f.group} ${f.key}`.toLowerCase().includes(q)));
  const groups = [...new Set(shown.map(f => f.group))];
  if (!shown.length) return q ? <p className="studio-hint">No matching settings.</p> : null;
  return <>{groups.map(group => <Fragment key={group}>
    <p className="studio-structure-sub">{group}</p>
    {shown.filter(f => f.group === group).map(f => {
      const value = settings[f.key];
      const set = value !== undefined && value !== "" && (f.kind !== "toggle" || Boolean(value));
      return <div key={f.key} className="studio-field" data-section-style-key={f.key} data-studio-field-overridden={set ? "true" : undefined}>
        <SectionFieldEditor field={f as any} value={value} settings={settings} onPatch={onPatch} uploadFile={uploadStudioImage}
          onChange={v => onPatch({ [f.key]: sectionStyleValue(f, v) })} />
        <VisualStyleHelper field={f} value={value} onChange={v => onPatch({ [f.key]: sectionStyleValue(f, v) })} />
        {(f.hint || set) && <div className="studio-field-status">
          <small>
            {set && <span className="studio-override-dot" data-studio-overridden="true" title="Custom value on this section — click Reset to inherit" />}
            {f.hint || "Custom value"}
          </small>
          {set && <button type="button" className="studio-reset" aria-label={`Reset ${f.label}`} onClick={() => onPatch({ [f.key]: undefined })}>Reset</button>}
        </div>}
      </div>;
    })}
  </Fragment>)}</>;
}
