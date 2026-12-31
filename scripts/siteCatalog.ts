// Everything about the website the owner can change in Studio and Notifications, as plain data for the Assistant on the
// server: every word, every look setting, every kind of section with its fields, every email. Taken from the very lists
// Studio draws its panels from, so a new control is known to the Assistant as soon as it exists.
// `pnpm run build:catalog` writes functions/assistantSiteCatalog.json; scripts/siteCatalog.test.ts fails while it is stale.
import { COPY_SCHEMA } from "../src/app/features/site/storeCopySchema";
import { STATIC_SURFACES } from "../src/app/features/site/designModel";
import { SECTION_GROUPS } from "../src/app/features/site/sectionGroups";
import { REGION_DEVICES, REGION_GROUPS, regionKey } from "../src/app/features/site/storefrontRegions";
import { STYLE_GROUPS } from "../src/app/admin/studio/styleSchema";
import { sectionStyleFields } from "../src/app/admin/studio/sectionStyleSchema";
import { DEFAULT_SETTINGS, TAB_META } from "../src/app/admin/emailDefaults";
import { SLIP_HEADLINES } from "../src/app/admin/emailPreviewData";
import { PLACEHOLDERS } from "../src/app/admin/emailTemplateChecks";
import { getBlockFields, getBlocksKey, getSectionFields, PAGE_TEMPLATES, SECTION_REGISTRY } from "../src/app/admin/ThemeEditorExtensions";

/** Code that runs in a shopper's browser is pasted by the owner, never written by the Assistant. */
const CODE_KEYS = new Set(["customHeadHtml", "customFooterScripts", "customCss"]);

/** One control, in few letters: the file is read by the server only. Functions (when a field shows) can't be stored. */
const field = (f: any) => ({
  key: f.key, label: f.label, kind: f.kind,
  ...(f.min !== undefined ? { min: f.min } : {}), ...(f.max !== undefined ? { max: f.max } : {}), ...(f.suffix ? { suffix: f.suffix } : {}),
  ...(Array.isArray(f.options) ? { options: f.options.map((o: any) => (typeof o === "string" ? [o, o] : [o.value, o.label])) } : {}),
  ...(f.defaultValue !== undefined ? { value: f.defaultValue } : {}), ...(f.itemLabel ? { itemLabel: f.itemLabel } : {}), ...(f.itemFields ? { itemFields: f.itemFields } : {}),
});
const usable = (f: any) => f.kind !== "html" && !CODE_KEYS.has(f.key);

export function siteCatalog() {
  const style = STYLE_GROUPS.flatMap((g: any) => g.fields.filter((f: any) => usable(f) && !f.key.startsWith("regions.")).map((f: any) => ({ ...field(f), group: g.title })));
  // Fine-tuning is the same dozen controls for every part of the shop and every screen: kept once, spelled out by the server.
  const all = new Map(STYLE_GROUPS.flatMap((g: any) => g.fields).map((f: any) => [f.key, f]));
  const parts = REGION_GROUPS.flatMap(g => g.regions.map(r => ({ id: r.id, label: r.label, group: g.title })));
  const seen = new Map<string, any>();
  const suffixes: Record<string, string[]> = {};
  for (const part of parts) {
    for (const f of all.values()) {
      const m = /^regions\.(.+)$/.exec(f.key);
      if (!m || !m[1].startsWith(part.id)) continue;
      const suffix = m[1].slice(part.id.length);
      if (!/^[A-Z]/.test(suffix) || /^(Tablet|Mobile)/.test(suffix) || f.key !== `regions.${regionKey(part.id, suffix)}`) continue;
      if (parts.some(p => p.id !== part.id && p.id.startsWith(part.id) && m[1].startsWith(p.id) && /^[A-Z]/.test(m[1].slice(p.id.length)) && all.get(f.key)?.label.startsWith(`${p.label} · `))) continue;
      if (!seen.has(suffix)) seen.set(suffix, { ...field({ ...f, key: suffix, label: f.label.replace(/^.* · /, "") }) });
      (suffixes[part.id] ||= []).push(suffix);
    }
  }
  const common = [...seen.keys()];
  return {
    words: COPY_SCHEMA.flatMap((g: any) => g.fields.map((f: any) => ({ key: f.key, label: f.label, group: g.group, value: f.default ?? "", ...(f.multiline ? { long: true } : {}) }))),
    style,
    fine: { controls: Object.fromEntries(seen), devices: REGION_DEVICES, parts: parts.map(p => ({ ...p, without: common.filter(s => !suffixes[p.id]?.includes(s)) })) },
    pages: PAGE_TEMPLATES.map(t => ({ id: t.id, label: t.label })), surfaces: STATIC_SURFACES,
    everyPage: SECTION_GROUPS.map(g => ({ id: g.key, label: g.label })),
    sections: SECTION_REGISTRY.map((s: any) => ({
      type: s.type, label: s.label, about: s.description, group: s.category, defaults: s.defaults, ...(s.bestIn?.template ? { onlyFor: s.bestIn.template } : {}),
      fields: getSectionFields(s.type).filter(usable).map(field),
      ...(s.blockType ? { items: { key: getBlocksKey(s.type), type: s.blockType, label: s.blockLabel || "item", defaults: s.blockDefaults || {}, fields: getBlockFields(s.type).filter(usable).map(field) } } : {}),
    })),
    sectionLook: sectionStyleFields().filter(usable).map((f: any) => ({ ...field(f), group: f.group })),
    emails: Object.entries(TAB_META).map(([id, { label }]) => {
      const { enabled, delayDays, ...words } = (DEFAULT_SETTINGS as any)[id];
      return { id, label, words: { ...words, headline: SLIP_HEADLINES[id] || "" }, on: enabled !== false, ...(delayDays ? { delayDays } : {}), blanks: (PLACEHOLDERS as any)[id] || [] };
    }),
    emailLook: { brandColor: DEFAULT_SETTINGS.brand.brandColor, emailTheme: DEFAULT_SETTINGS.brand.emailTheme, emailStyle: DEFAULT_SETTINGS.brand.emailStyle },
  };
}

/** The file as it is committed: one entry a line, so a change to one control is a one-line difference. */
export const catalogText = () => {
  const c: any = siteCatalog();
  const list = (rows: any[]) => `[\n${rows.map(r => JSON.stringify(r)).join(",\n")}\n]`;
  return `{\n${Object.entries(c).map(([k, v]) => `${JSON.stringify(k)}: ${Array.isArray(v) && typeof v[0] === "object" ? list(v) : JSON.stringify(v)}`).join(",\n")}\n}\n`;
};
