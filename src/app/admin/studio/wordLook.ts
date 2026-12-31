// What the bar above the words on the page writes (textBridge.ts). Three homes, by whose words they are: a section's own, the
// shop's own words (header, footer, bag), or words that are a whole part of a page, which keep their look in the same settings
// their panel shows. Pure.
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { isWordSize, mergeWordStyle, wordStyleCss } from "../../features/site/wordStyles";
import { storefrontOverridesCss } from "../../features/site/StorefrontOverrides";
import { layerDesign, surfaceChain, writeDesignValue } from "../../features/site/designModel";
import { resolveSectionSharedBlocks } from "../../features/site/sharedBlocks";
import { applyWordStyle, type InlineTextSchema } from "./inlineText";
import { findSectionOwner } from "./studioWorkflow";

export type WordHome = { how: "section" | "site" | "region"; key: string; sectionId?: string; blockId?: string | null };
export type WordPatch = { size?: unknown; phoneSize?: unknown; bold?: boolean | null; italic?: boolean | null; color?: string | null };

const REGIONS = new Set(REGION_GROUPS.flatMap(g => g.regions.map(r => r.id)));

/** What the page said about the words, checked: it is a message, not something to trust. */
export function readWordHome(d: any): WordHome | null {
  if (typeof d?.key !== "string" || !/^[\w-]+$/.test(d.key)) return null;
  if (d.how === "section") return typeof d.sectionId === "string" ? { how: "section", key: d.key, sectionId: d.sectionId, blockId: typeof d.blockId === "string" ? d.blockId : null } : null;
  if (d.how === "region") return REGIONS.has(d.key) ? { how: "region", key: d.key } : null;
  return d.how === "site" ? { how: "site", key: d.key } : null;
}

export function writeWordLook(design: any, home: WordHome, patch: WordPatch, schema: Pick<InlineTextSchema, "sectionFields" | "blockFields" | "blocksKey">): any {
  if (!patch || typeof patch !== "object") return design;
  if (home.how === "section") return applyWordStyle(design, { sectionId: home.sectionId!, blockId: home.blockId, key: home.key, patch }, schema);
  if (home.how === "site") return writeDesignValue(design, "siteWords", mergeWordStyle(design.siteWords, home.key, patch as Record<string, unknown>), "all");
  const values: [string, unknown][] = [];
  if ("size" in patch) values.push(["Scale", isWordSize(patch.size) && patch.size !== "M" ? patch.size : undefined]);
  if ("phoneSize" in patch) values.push(["MobileScale", isWordSize(patch.phoneSize) ? patch.phoneSize : undefined]);
  if ("bold" in patch) values.push(["Weight", patch.bold == null ? undefined : patch.bold ? "700" : "400"]);
  if ("italic" in patch) values.push(["Italic", patch.italic ?? undefined]);
  if ("color" in patch) values.push(["Color", /^#[0-9a-f]{6}$/i.test(String(patch.color)) ? patch.color : undefined]);
  return values.reduce((d, [suffix, value]) => writeDesignValue(d, `regions.${home.key}${suffix}`, value, "all"), design);
}

/** The rules the page draws these words with, sent on their own because the page waits for typing to end before it redraws. */
export function wordLookCss(design: any, home: WordHome, surface: string): { sheet: string; css: string } | null {
  if (home.how !== "section") return { sheet: "site", css: storefrontOverridesCss(layerDesign(design, ...surfaceChain(surface).map(id => design?.[id]))) };
  const owner = findSectionOwner(design, home.sectionId!);
  return owner ? { sheet: home.sectionId!, css: wordStyleCss(home.sectionId!, resolveSectionSharedBlocks(owner.section.settings, design.sharedBlocks || [])) } : null;
}
