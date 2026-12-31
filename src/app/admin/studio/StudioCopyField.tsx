import { createContext, useContext, useId } from "react";
import { RotateCcw } from "lucide-react";
import { getCopyTemplate, shopCopyFallback } from "../../features/site/storeCopy";
import { type CopyField } from "../../features/site/storeCopySchema";
import { StudioAiRewrite } from "./StudioAiRewrite";

/**
 * The {words} in a default that the shop fills in (an order count, an email…). Listed under the box
 * when the field's own hint doesn't already explain them, so they aren't deleted or misspelt.
 */
export function copyPlaceholders(field: CopyField): string[] {
  const found = [...new Set((String(field.default ?? "").match(/\{[a-zA-Z_]+\}/g) || []))];
  return found.filter(token => !(field.hint || "").includes(token));
}

/** Lets a note under a word open the Studio control that overrides it (set by StudioEditor; absent = note text only). */
export const CopyTargetContext = createContext<((target: string, label?: string) => void) | null>(null);

/** Studio › Style › Product page layout › Add-to-bag text (`addToBagLabel`) wins over the Text & labels word on the product page. */
export function addToBagOverride(design: any): boolean {
  return [design, design?.storefront, design?.productPage].some(d => typeof d?.addToBagLabel === "string" && d.addToBagLabel.trim() !== "");
}

/** The word as shoppers read it now: the owner's own, else the shop's, else the default. */
export function shownCopy(design: any, settings: any, key: string): string {
  const own = design.copy?.[key];
  return typeof own === "string" ? own : shopCopyFallback(settings, key) ?? getCopyTemplate(design, key);
}

/** Missing copy inherits its default; a deliberately empty string remains empty. */
export function StudioCopyField({ field, name, design, settings, onChange, aiWhere }: {
  field: CopyField;
  /** Its short name under a heading that already says the rest (wordTopics.ts). Without it: the whole label. */
  name?: string;
  design: any; onChange: (value: string | undefined) => void;
  /** The Text & labels group, told to the AI when the owner chooses Rewrite with AI (3.0 phase 8). */
  aiWhere?: string;
  /** Published shop settings, for defaults that come from the shop's own text (`shopCopyFallback`). */
  settings?: any;
}) {
  const id = useId();
  const openTarget = useContext(CopyTargetContext);
  const override = design.copy?.[field.key];
  const customized = typeof override === "string";
  const Tag = field.multiline ? "textarea" : "input";
  const shown = shownCopy(design, settings, field.key);
  const tokens = copyPlaceholders(field);
  return <div data-copy-key={field.key} className="studio-copy-field">
    <div className="studio-copy-head">
      <label htmlFor={id} title={name && name !== field.label ? field.label : undefined}>{name || field.label}</label>
      {customized && (
        <button
          type="button"
          className="studio-reset-inline"
          onClick={() => onChange(undefined)}
          aria-label={`Reset to default: ${field.label}`}
          title="Changed from default — click to reset"
        >
          <span className="studio-override-dot" aria-hidden="true" />
          <RotateCcw size={12} aria-hidden="true" />
        </button>
      )}
    </div>
    <Tag id={id} value={shown} rows={field.multiline ? 3 : undefined}
      onChange={e => onChange(e.target.value)} />
    {customized && override === "" && (
      <small className="studio-copy-blank-note">This label is left blank on purpose.</small>
    )}
    <div className="studio-copy-ai-wrap" data-multiline={field.multiline ? "true" : undefined}>
      <StudioAiRewrite kind={field.multiline ? "textarea" : "text"} label={field.label} where={aiWhere ? `Text & labels › ${aiWhere}` : "Text & labels"} value={shown} onChange={onChange} />
    </div>
    {field.hint && <p className="studio-hint">{field.hint}</p>}
    {field.key === "addToBagLabel" && addToBagOverride(design) && <p className="studio-hint" data-copy-override-note>
      Theme settings › Product page › Add-to-bag text is set and wins. Clear it there to use these words.
      {openTarget && <> <button type="button" className="studio-reset" onClick={() => openTarget("style:productPage", "Book page · photos & layout")}>Open Add-to-bag text</button></>}
    </p>}
    {tokens.length > 0 && <div className="studio-copy-tokens" data-copy-tokens>
      <span>Fill-in tokens:</span>
      {tokens.map((tok) => (
        <button
          key={tok}
          type="button"
          className="studio-token-chip"
          title={`Insert ${tok}`}
          onClick={() => onChange(shown.includes(tok) ? shown : `${shown}${shown ? " " : ""}${tok}`)}
        >
          {tok}
        </button>
      ))}
    </div>}
  </div>;
}
