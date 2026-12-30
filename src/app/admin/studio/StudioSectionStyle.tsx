import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SectionFieldEditor } from "../ThemeEditorExtensions";
import { uploadStudioImage } from "./mediaUpload";
import { sectionStyleValue, type SectionStyleField, type SectionTab } from "./sectionStyleSchema";

const ADVANCED_GROUPS = new Set(["Boxes & lines", "Effects", "Motion", "Custom code (advanced)"]);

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

/** The owner gave this section its own value. */
export const sectionStyleSet = (f: Pick<SectionStyleField, "key" | "kind">, settings: Record<string, any>) => {
  const value = settings[f.key];
  return value !== undefined && value !== "" && (f.kind !== "toggle" || Boolean(value));
};

/** One look or layout setting of a section, with its Reset. */
export function SectionStyleRow({ field: f, settings, onPatch }: { field: SectionStyleField; settings: Record<string, any>; onPatch: (patch: Record<string, any>) => void }) {
  const value = settings[f.key], set = sectionStyleSet(f, settings);
  return <div className="studio-field" data-section-style-key={f.key} data-studio-field-overridden={set ? "true" : undefined}>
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
}

/** One tab of a section's look and layout settings, grouped under collapsible accordions. */
export function StudioSectionStyle({ fields, tab, settings, search, changedOnly = false, onPatch }: {
  fields: SectionStyleField[]; tab: SectionTab; settings: Record<string, any>; search: string; changedOnly?: boolean;
  onPatch: (patch: Record<string, any>) => void;
}) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const q = search.trim().toLowerCase();
  const isSet = (f: SectionStyleField) => sectionStyleSet(f, settings);
  const shown = fields.filter(f => f.tab === tab && (!q || `${f.label} ${f.group} ${f.key}`.toLowerCase().includes(q)) && (!changedOnly || isSet(f)));
  const groups = [...new Set(shown.map(f => f.group))];
  if (!shown.length) return (q || changedOnly) ? <p className="studio-hint">{changedOnly && !q ? "No custom settings in this tab yet." : "No matching settings."}</p> : null;
  return <>{groups.map(group => {
    const groupFields = shown.filter(f => f.group === group);
    const customCount = groupFields.filter(isSet).length;
    const expanded = Boolean(q || changedOnly || (openGroups[group] ?? (!ADVANCED_GROUPS.has(group) || customCount > 0)));
    return (
      <section key={group} className="studio-style-accordion" data-studio-style-group={group}>
        <button type="button" className="studio-style-accordion-head" aria-expanded={expanded}
          onClick={() => setOpenGroups(s => ({ ...s, [group]: !expanded }))}>
          {expanded ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
          <span>{group}</span>
          {customCount > 0 && <small className="studio-style-accordion-count">{customCount} set</small>}
        </button>
        {expanded && <div className="studio-style-accordion-body">
          {groupFields.map(f => <SectionStyleRow key={f.key} field={f} settings={settings} onPatch={onPatch} />)}
        </div>}
      </section>
    );
  })}</>;
}
