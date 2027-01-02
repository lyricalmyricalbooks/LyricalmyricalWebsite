import { themeDefaults, withThemeDefaults } from "../../features/site/themeDefaults";
import { artistDirectory } from "../../features/site/artistPages.mjs";
import { PART_TYPE, insertPoint, isPart, pageParts, withParts, withoutDefaultParts, type PagePart } from "../../features/site/pageParts";
import { DESKTOP_WIDTHS, DESKTOP_WIDTH_LABELS, WIDTH_KEYS, fillsScreen, isDesktopWidth, screenForWidth, type DesktopWidth } from "./previewWidth";
import { StudioCopyField, CopyTargetContext, shownCopy } from "./StudioCopyField";
import { exportCopyCsv, exportCopyJson, filterCopyGroupsForPage, parseCopyImport } from "./copyFilter";
import { StudioRegionBrowser } from "./StudioRegionBrowser";
import { partFieldLabel, splitFieldLabel } from "./fieldLabel";
import { partChangedCount, pasteLookWrites, readPartLook, type PartLook } from "./partLook";
import { AlignButtons, AllSettings, ScopeChips, SizeSlider, SpacingBox, SwatchRow, WholeSiteRows, type WholeSiteRow } from "./StudioInspectorParts";
import { splitEssentials } from "./essentials";
import { REGION_GROUPS, REGION_SUFFIXES, REGION_DEVICE_LABELS, regionFieldDevice, regionKey, regionValue, type RegionDevice } from "../../features/site/storefrontRegions";
import { canInlineFormat } from "./richText";
import { applyContextAction, applySpacing, contextCapabilities, GAP_KEYS, PADDING_KEYS } from "./canvasTools";
import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Sparkles,
  ArrowLeft, ChevronDown, CalendarDays, Clock, ChevronUp, Clipboard, Columns2, Copy, Eye, GripVertical, History, Monitor, Pin, Plus, Redo2, RotateCcw, Search, ShieldCheck, Smartphone,
  Download, ListChecks, PanelLeftClose, PanelLeftOpen, Tablet, Trash2, Undo2, X,
  HelpCircle, ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, Bookmark, CopyPlus, EyeOff, Image as ImageIcon, LayoutTemplate, MoveVertical, Paintbrush, Palette, SlidersHorizontal, Type,
} from "lucide-react";
import { pickPatch } from "./mediaLibrary";
import { SortableList, SortableRow } from "../dndSortable";
import { adminApi } from "../api";
import { uploadStudioImage } from "./mediaUpload";
import {
  SECTION_REGISTRY, SectionFieldEditor, buildPageTemplates, type PageTemplateMeta,
  getBlockFields, getBlocksKey, getSectionFields, fieldBounds, getSectionMeta, DEFAULT_COLOR_SCHEMES,
} from "../ThemeEditorExtensions";
import { CATEGORIES } from "../../features/site/constants";
import { designEqual } from "../../features/site/designEqual";
import { splitNavigation, buildNavItems, intoWholeOrder, moveNavItem, normalizeCategories, parentOf, reslotPages } from "../../features/site/navItems";
import { DEFAULT_COPY, getCopy } from "../../features/site/storeCopy";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";
import { formatPageTitle } from "../../lib/seo";
import { automaticFooterItems, footerGroup } from "../../features/site/footerNavigation";
import { MENU_LINK_TYPES, newMenuItem, slugify, type MenuItem } from "../../features/site/storeMenu";
import {
  commit, duplicateSection, findBlock, getSections, initHistory, insertBlockAfter, insertSection, makeSection, mapBlock, newId, normalizeDesign,
  HISTORY_LIMIT, jumpBy, patchSectionSettings, redo, removeSection, sameDesign, setSections, toggleSection, undo, undoLabel, redoLabel, moveSection,
  isPageTemplateId, resolveSharedBlocks, withPageText, type Section, type SectionTarget, type SharedBlock,
} from "./studioModel";
import { menuLinksTo, redirectsAfterRename, renamePageInMenus } from "./pageRename";
import { STATIC_SURFACES, STYLE_GROUPS, STYLE_TARGET_FIELDS, applyGlobalStyle, readStyle, regionStyleFields, schemeFieldOptions, type StyleField, type StyleGroup } from "./styleSchema";
import { StudioColorSchemes } from "./StudioColorSchemes";
import { StudioScalePreview } from "./StudioScalePreview";
import { StudioTokenGovernance } from "./StudioTokenGovernance";
import { snapSectionColorsToBrand } from "./tokenAudit";
import { BOOKSTORE_RECIPES, buildRecipeSections } from "./pageRecipes";
import { placeSticker } from "../../components/stickers";
import { applyGridMessage } from "./gridPlacement";
import { StudioAnnouncements } from "./StudioAnnouncements";
import { StudioPages } from "./StudioPages";
import { StudioCategories } from "./StudioCategories";
import { categoryNavOrder } from "./categoryManager";
import { PREVIEW_BRIDGE_SOURCE } from "./previewBridge";
import { RISO_NOIR_ID, RISO_NOIR_TOKENS } from "../../features/site/risoNoir";
import { addSavedTheme, duplicateSavedTheme, parseThemeFile, removeSavedTheme, renameSavedTheme, savedThemeLimitProblem, serializeThemeFile, themeFileName, themeNamed, type SavedTheme } from "./savedThemes";
import { PAYMENT_BADGE_OPTIONS, resolveFooterBadges } from "../../features/site/paymentBadges";
import { HOME_LAYOUT_TEMPLATES } from "./homeLayouts";
import { applyThemeKeysToSurfaces } from "../themeScope";
import { THEME_LIBRARY, PALETTES, THEME_APPLIED_KEYS } from "./themeLibrary";
import { StudioOutline, blockLabel } from "./StudioOutline";
import { StudioStructure } from "./StudioStructure";
import { headerLook, headerViewOf, LABELS_OF, type HeaderView } from "./headerPanel";
import { isShopSurface, SHOP_LABELS_OF, shopPieceList, shopViewOf, type ShopView } from "./shopPanel";
import { FOOTER_LABELS_OF, dotsOn, footerColours, footerViewOf, footerLook, writeFooterColours, type FooterView } from "./footerPanel";
import { footerSignup } from "../../features/site/footerStyle";
import { StudioFooterPart } from "./StudioFooterPart";
import { findPagePiece, firstCover, pageLook, pageViewOf, smallPage, writePageColours, type PageRegion, type PageView } from "./smallPages";
import { BOOK_LABELS_OF, bookPieceName, bookViewOf, findBookPiece, bookPieceList, isBookRow, isBookSurface, isInnerPart, type BookView } from "./bookPanel";
import { StudioBookPart } from "./StudioBookPart";
import { StudioPagePart } from "./StudioPagePart";
import { StudioShopPart } from "./StudioShopPart";
import { StudioHeaderPart } from "./StudioHeaderPart";
import { ShowPhoneBeside, StudioPhoneBeside, useRoomBeside, type PhoneBesideHandle } from "./StudioPhoneBeside";
import { WebsiteColoursProvider } from "./StudioColour";
import { StudioWordColour, type WordsAt } from "./StudioWordColour";
import { readWordHome, wordLookCss, writeWordLook, type WordHome, type WordPatch } from "./wordLook";
import { websiteColours } from "./colourMath";
import { lastPickShows } from "./lastPick";
import { QUIET_ONCE_CSS, quietSetting } from "./quietSettings";
import { colourNow, colourTiles, placeColours, writePlaceColours, type PlaceColours } from "./partColours";
import { sectionColourPatch, sectionColours, SPACES, spaceNow, spacePatch } from "./sectionLooks";
import { ColourPicture } from "./StudioColourChoice";
import { layoutPicks } from "./layoutPictures";
import { editableSchemes, newSchemeId, writeSchemes } from "./colorSchemeOps";
import { ownScheme, pageSchemes, type OwnColours } from "../../features/site/colorSchemes";
import { StudioElementInspector } from "./StudioElementInspector";
import { StudioQuickEdit, PartExtras, isShopCard, type PreviewRect, type QuickAction, type QuickColor, type QuickSize, type QuickChoice } from "./StudioQuickEdit";
import { elementTabs, type ElementRef, type PickedField } from "./elementCatalog";
import { buildPageStructure, primaryTarget, readStructure, structurePath, type PageStructure, type StructureItem } from "./pageStructure";
import { StudioInspector } from "./StudioInspector";
import { StudioPartPanel } from "./StudioPartPanel";
import { StudioPageMenu, tidyMenu, type PageMenuItem } from "./StudioPageMenu";
import { StudioPhoneBar } from "./StudioPhoneBar";
import { sectionTopicList, styleTopicsFor, topicsFor } from "./settingTopics";
import { WordPage, WordTopics } from "./StudioWordTopics";
import { textSubsectionsFor, topicOfWord } from "./wordTopics";
import { SettingValues, TopicHead, TopicList, TopicMark, TopicSettings, topicPages, topicWith, type SettingValuesNow } from "./StudioTopics";
import { StudioSearch } from "./StudioSearch.tsx";
import { KeptInAdmin } from "./AdminLink";
import { leadsTo, linksTo, menuPlaces, type MenuAt } from "./menuPlaces";
import { forBook, keptIn, OUTSIDE_STUDIO } from "../websiteLinks";
import { buildStudioIndex, contextCommands, searchedDevice, type SearchEntry } from "./studioSearch";
import { resolveProductRoutes } from "../../features/site/productRoutes";
import { groupLabel, isGroupSurface, SECTION_GROUP_KEYS, type SectionGroupKey } from "../../features/site/sectionGroups";
import { autoFitSections, autoFitRegions } from "./autoMobile";
import { createPreviewPace } from "./previewPace";
import { applyCanvasAction, applyPageStyle, buildPreviewState, deliverPreviewState, findSectionOwner, framePage, turnInFrame, moveBlockTo, moveSectionTo, PAGE_STYLE_GROUPS, PREVIEW_CHANNEL, previewRoute, samePreviewPage, sectionEntries, updateSectionsById, withDraftPage, writeSections, updateBlocks } from "./studioWorkflow";
import { sectionStyleFields, SPACING_CARD_KEYS } from "./sectionStyleSchema";
import type { OutlineActions } from "./StudioOutline";
import { useStudioPersistence } from "./useStudioPersistence";
import { friendlyError } from "./friendlyError";
import { toastDuration } from "./toastTiming";
import { ActionMenu, type MenuAction, Dialog, PrimaryButton, SecondaryButton, useConfirm, usePrompt } from "../riso/components";
import { applyInlineText, INLINE_STYLE_KEYS } from "./inlineText";
import { filterSettingGroups } from "./studioNavigation";
import { designChecks as buildDesignChecks, designSize } from "./studioChecks";
import { CATEGORY_PAGES, EXTRA_STYLE_CATEGORIES, SHOP_MAP, TEXT_BLURBS, TEXT_HEADINGS, THEME_HEADINGS, blurbFor, changedCopyCount, changedCounts, changedFields, defaultFor, isChanged, subsectionsFor } from "./settingsMap";
import { CategoryHeader, SettingsHome, SettingsSubsection, StudioQuickGuide, type HomeHeading, type PinnedSettingItem, type QuickTask } from "./StudioSettingsHome";

import { saveSavedThemes, type Workspace } from "../themeStore";
import { writeDesignValue } from "../../features/site/designModel";
import { ownFonts, ownFontsCss } from "../../features/site/ownFonts";
import { StudioOwnFonts } from "./StudioOwnFonts";
import { StudioPageOverrides, fieldPageOverride, shown as shownValue } from "./StudioPageOverrides";
import { fineTuneConflict } from "./fineTuneConflicts";
import { Group as PanelGroup, Panel, Separator, useDefaultLayout, usePanelRef, type LayoutStorage } from "react-resizable-panels";
import { RAIL_TABS, StudioRail } from "./StudioRail";
import { MediaPickerDialog, StudioMediaPanel, useMediaLibrary } from "./StudioMedia";
import { StudioHistory, versionName, type ThemeVersion } from "./StudioHistory";
import { HealthFindings, StudioHealth } from "./StudioHealth";
import { SiteHealthPanel, useSiteHealth } from "./StudioSiteHealth";
import { healthRoutes, loadSiteHistory, saveSiteHistory, siteHistoryKey, type HealthRoute, type SiteFinding } from "./siteHealth";
import { StudioWorkbench, type ChangeRow, type WorkbenchTab } from "./StudioWorkbench";
import { setupChecklist, type SetupItem } from "./setupChecklist";
import { StudioBreadcrumb } from "./StudioBreadcrumb";
import { describePlace, EMPTY_PLACES, goBack, normalizePlace, peekBack, placeCrumbs, placeKey, settlePlace, visitPlace, type Place, type PlaceHistory, type PlaceLabels } from "./placeHistory";
import { StudioThemes } from "./StudioThemes";
import { StudioSchedule } from "./StudioSchedule";
import { StudioPlan } from "./StudioPlan";
import { StudioPublish } from "./StudioPublish";
import { newProblems, pagesToCheck, publishFindings, type NewProblem, type PageCheck } from "./publishCheck";
import { designAt } from "./planCalendar";
import { POLICY_KEYS, policySlug } from "../../features/site/policyPages";
import { auditDocument, summarise, type HealthFinding } from "./healthAudit";
import { categoryOptions } from "./pickers";
import { diffDesigns, restoreItem, summariseDiff, type DiffContext, type DiffItem } from "./designDiff";
import { MediaLibraryButton, MediaPickerContext } from "./mediaPicker";
import type { UsagePlace } from "./mediaLibrary";
import { GO_SEQUENCE_MS, resolveGoKey, resolveShortcut, SHORTCUTS, type ShortcutAction } from "./shortcuts";
import { ZoomControl } from "./StudioZoomControl";
import { StudioPreviewFrame } from "./StudioPreviewFrame";
import { AllPagesButton, StudioAllPages } from "./StudioAllPages";
import { StudioAddPage } from "./StudioAddPage";
import { finishedPage, finishedPagesFor, samplesLeft, type FinishedPage } from "./finishedPages";
import { allPages, pageName, type PageCard } from "./allPages";
import type { WholePart } from "./StudioWholeSite";
import { partId } from "./wholeSite";
import { TemplatePicker } from "./TemplatePicker.tsx";
import { currentOption, pickerOptions, type PickerOption } from "./templatePicker";
import { loadUiState, saveUiState, uiStateKey, type Zoom } from "./studioUiState";
import { auth } from "../../../lib/firebase";
import type { MenuAddress, SettingAddress, StudioLocation, StudioReturn } from "../../lib/studioLocation";
import { LinkPicker, StudioPickerProvider } from "./StudioPickers";
import { StudioAddPart } from "./StudioAddPart";
import { partType } from "./partDesigns";
import { leftWaiting, partLayouts, withLayout } from "./partLayouts";
import { StudioSectionLibrary } from "./StudioSectionLibrary";
import { readySection, shopPhotos, type ShopPhoto } from "./readySection";
import { StudioLooks } from "./StudioLooks";
import { createPageCamera, PICTURE_WIDTH, type PageCamera, type Snap } from "./pageCamera";
import type { DrawDesign } from "./PagePicture";
import { StudioAiContext, type StudioAiValue } from "./StudioAiRewrite";
import { StudioBlockPicker } from "./StudioBlockPicker";
import { StudioBrandKit } from "./StudioBrandKit";
import { brandKitDesign, type BrandKitChoice } from "./brandKit";
import { BLOCK_CANDIDATE_ID, blockChoices, canPasteBlock, copyBlock, fitsAfter, pasteBlock, withBlockCandidate, type BlockChoice, type BlockClip } from "./blockLibrary";
import { bookAddOns, isBundle, isGiftCardProduct } from "../../features/site/promotions";
import { SampleOnPage, type SampleChoice } from "./settingSamples";
import type { ProductSample } from "../../features/site/productSamples";
import type { AfterPaying } from "../../features/site/previewSampleCart";
import { troubleOf } from "../../features/site/previewCheckoutTrouble";
import { afterPayingAs, previewPath, showsAfterPaying } from "./previewPaths";
import { StudioCheckoutSide } from "./StudioCheckoutSide";
import { StudioTemplateCard } from "./StudioTemplateCard";
import { StudioPageLayouts } from "./StudioPageLayouts";
import { isProductTemplate, StudioProductBlocks } from "./StudioProductBlocks";
import { sectionsSurface, ALT_BASE_LABELS, ALT_BASES, alternatesFor, altSurface, bookTemplateSurface, categoryTemplateSurface, createAlternate, deleteAlternate, isAltSurface, parseAltSurface, renameAlternate, type AltBase } from "../../features/site/templateAlternates";
import { DynamicSourcesContext } from "./StudioConnect";
import type { BookFieldDef } from "../../features/site/bookFields";
import { hasTokens, isDynamic } from "../../features/site/dynamicSources";
// Connected text (a $dyn value or {{tokens}}) opens the inspector instead of being typed over in the preview.
const isConnectedValue = (v: any) => isDynamic(v) || hasTokens(v);
import { CANDIDATE_ID, deletePreset, deleteSharedBlock, renamePreset, renameSharedBlock, withCandidate } from "./sectionLibrary";
import "./studio.css";
import "./studio-look.css";
import "./studio-screen.css";
import { StudioTopBar } from "./StudioTopBar";

type LeftTab = "sections" | "style" | "text" | "menus" | "pages" | "media" | "themes";
/** Whole site: the inspector's first rows when nothing is selected (the settings that shape every page). */
const WHOLE_SITE: [string, string][] = [["colors", "Colours"], ["type", "Fonts"], ["buttons", "Buttons"], ["layout", "Spacing & width"]];
/** `expect`: the design the toast's Undo belongs to (filled in once the change lands); see `undoAction`. */
type ToastAction = { label: string; run: () => void; expect?: { present?: any; past?: any[] } };
/** "ok" fades by itself (and waits while hovered or focused); "warn" and "err" stay until dismissed. */
type Toast = { kind: "ok" | "warn" | "err"; text: string; action?: ToastAction; id: number } | null;

function designChecks(design: any) {
  return buildDesignChecks(design, { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey });
}

/** React 19 renders `inert` from a boolean (an empty string now counts as off). */
const inertWhen = (on: boolean) => (on ? { inert: true } : {});

const DEVICE_W = { desktop: "1200px", tablet: "820px", mobile: "390px" } as const;

const SETTING_LABELS = new Map<string, string>([
  ...STYLE_GROUPS.flatMap(g => g.fields.map(f => [f.key, f.label] as [string, string])),
  ...COPY_SCHEMA.flatMap(g => g.fields.map(f => [`copy.${f.key}`, `“${f.label}” text`] as [string, string])),
]);
/** Plain name of a setting for undo labels: "Change Accent colour". */
const settingLabel = (path: string) => SETTING_LABELS.get(path) || SETTING_LABELS.get(path.split(".").pop() || "") || path.replace(/^copy\./, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

/** "heroPage.sections" → "Home › sections" for the save-conflict dialog. */
function conflictLabel(path: string, templates: { id: string; label: string }[]) {
  const [top, ...rest] = path.split(".");
  if (top === "copy" && rest[0]) return `Text & labels › ${COPY_SCHEMA.flatMap(g => g.fields).find(f => f.key === rest[0])?.label || rest[0]}`;
  const page = templates.find(t => t.id === top)?.label;
  const name = (key: string) => key === "copy" ? "Text & labels" : key === "sections" ? "sections" : SETTING_LABELS.get(key) || key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return page ? [page, ...rest.map(name)].join(" › ") : [name(top), ...rest].join(" › ");
}
/** Pseudo-category id for the "What I've changed" list (Theme settings and Text & labels). */
const CHANGED_CATEGORY = "__changed";

// ── tiny shared UI bits ────────────────────────────────────────────────────
// Calm v4 buttons (studio.css › .studio-btn): 36px, 8px corners, a thin line; primary is the red-orange accent.
const btn = "studio-btn inline-flex items-center gap-1.5 px-3 h-9 disabled:opacity-40 disabled:cursor-not-allowed";
const btnPrimary = "studio-btn studio-btn-primary inline-flex items-center gap-1.5 px-4 h-9 disabled:opacity-40 disabled:cursor-not-allowed";
const iconBtn =
  "inline-flex items-center justify-center w-9 h-9 min-w-[36px] min-h-[36px] rounded-full studio-iconbtn disabled:opacity-30";

// Clicking a region in the preview (data-studio-target) focuses the matching panel here.
type StudioFocus = { id: string | null; nonce: number };
const FocusContext = createContext<StudioFocus>({ id: null, nonce: 0 });

function Group({ id, title, hint, children, open: initial = false }: { id?: string; title: string; hint?: string; children: any; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  const focus = useContext(FocusContext);
  useEffect(() => { setOpen(initial); }, [initial]);
  useEffect(() => { if (id && focus.id === id) setOpen(true); }, [id, focus]);
  return (
    <section className="studio-group" data-studio-panel={id}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="studio-group-head">
        {title}
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div className="studio-group-body space-y-4">
          {hint && <p className="studio-hint">{hint}</p>}
          {children}
        </div>
      )}
    </section>
  );
}

/** The selected block's name for the breadcrumb (same wording as the outline). */
function selectedBlockCrumb(section: Section, blockId: string) {
  const key = getBlocksKey(section.type);
  const blocks = (section.settings?.[key] || section.settings?.blocks || []) as any[];
  const block = findBlock(blocks, blockId);
  return { label: block ? blockLabel(block, blocks.indexOf(block), getSectionMeta(section.type)?.blockLabel) : "Block" };
}

function sectionTitle(s: Section) {
  if (isPart(s)) return { label: "Built-in part", snippet: "" };
  const meta = getSectionMeta(s.type);
  const st = s.settings || {};
  const snippet = [st.title, st.heading, st.headline, st.text].find((v) => typeof v === "string" && v.trim());
  return { label: meta?.label || "Section", snippet: snippet ? String(snippet).slice(0, 40) : "" };
}

// ── Menu editor ────────────────────────────────────────────────────────────
/** Header links with sub-links: show them as a mega menu (each sub-link a column, its own sub-links
 *  underneath) with an optional featured picture card. Data shape: storeMenu.ts `mega` / `featured*`. */
function MegaMenuControls({ item, onChange }: { item: MenuItem; onChange: (n: MenuItem) => void }) {
  const set = (patch: Partial<MenuItem>) => {
    const next: any = { ...item, ...patch };
    for (const k of ["featuredImage", "featuredTitle", "featuredLink"]) if (!next[k]) delete next[k];
    if (!next.mega) delete next.mega;
    onChange(next);
  };
  return (
    <div className="studio-mega" data-studio-panel="menus:mega">
      <label className="text-xs flex gap-1 items-center">
        <input type="checkbox" checked={item.mega === true} onChange={e => set({ mega: e.target.checked })} />
        Show sub-links as a mega menu (columns)
      </label>
      {item.mega === true && (
        <div className="studio-mega-featured">
          <p className="studio-hint">Each sub-link becomes a column heading; its own sub-links are listed under it. Add a picture to show a featured card beside the columns.</p>
          <label className="studio-scheme-field">Featured picture (link to an image)
            <input value={item.featuredImage || ""} onChange={e => set({ featuredImage: e.target.value })} placeholder="https://…" />
          </label>
          <MediaLibraryButton fieldKey="featuredImage" label="Mega menu picture" onChange={url => set({ featuredImage: url })} />
          <label className="studio-scheme-field">Featured card title
            <input value={item.featuredTitle || ""} onChange={e => set({ featuredTitle: e.target.value })} />
          </label>
          <LinkPicker label="Featured card link" value={item.featuredLink || ""} onChange={v => set({ featuredLink: v })} />
        </div>
      )}
    </div>
  );
}

function MenuRow({ item, pages, footer = false, depth, onChange, onRemove, onRemoveChild, onMove }: {
  item: MenuItem; pages: any[]; footer?: boolean; depth: number; onChange: (n: MenuItem) => void; onRemove: () => void;
  onRemoveChild?: (children: MenuItem[], gone: MenuItem) => void; onMove: (d: number) => void;
}) {
  const kids = item.children || [];
  const setKids = (c: MenuItem[]) => onChange({ ...item, children: c });
  return (
    <div className={`studio-link-card space-y-2 ${depth ? "ml-4" : ""}`}>
      <div className="flex items-center gap-1">
        <input value={item.label} onChange={(e) => onChange({ ...item, label: e.target.value })} placeholder="Link text" aria-label="Link text"
          className="studio-input flex-1 min-w-0" />
        <button className={iconBtn} onClick={() => onMove(-1)} aria-label="Move up"><ChevronUp size={14} /></button>
        <button className={iconBtn} onClick={() => onMove(1)} aria-label="Move down"><ChevronDown size={14} /></button>
        <button className={iconBtn} onClick={onRemove} aria-label="Remove link"><Trash2 size={14} /></button>
      </div>
      <div className="flex gap-1">
        <select value={item.type} onChange={(e) => onChange({ ...item, type: e.target.value as any, value: "" })}
          aria-label="Link type" className="studio-input flex-none">
          {MENU_LINK_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        {item.type === "page" ? (
          <select value={item.value || ""} onChange={(e) => onChange({ ...item, value: e.target.value })}
            aria-label="Page" className="studio-input flex-1 min-w-0">
            <option value="">Choose page…</option>
            {pages.map((p) => <option key={p.slug} value={p.slug}>{p.title || p.slug}</option>)}
          </select>
        ) : item.type !== "home" ? (
          <input value={item.value || ""} onChange={(e) => onChange({ ...item, value: e.target.value })}
            placeholder={item.type === "url" ? "https://… or /path" : "collection name"} aria-label="Link target"
            className="studio-input flex-1 min-w-0" />
        ) : null}
      </div>
      {(() => {
        // A link with no words or nowhere to go still shows up and quietly opens the home page: say so here.
        const problem = !item.label?.trim() ? "Give this link some text, or remove it." :
          item.type === "page" && item.value && !pages.some(p => p.slug === item.value) ? "That page no longer exists (or its address changed). Choose a page." :
          item.type !== "home" && !String(item.value || "").trim() ? (item.type === "page" ? "Choose a page; until then this link opens the home page." : "Add where this link goes; until then it opens the home page.") : "";
        return problem ? <p role="status" className="text-[11px] font-bold text-red-700">⚠ {problem}</p> : null;
      })()}
      {footer && depth === 0 && <div className="flex items-center gap-2">
        <select aria-label="Footer link group" value={footerGroup(item)} onChange={e => onChange({ ...item, footerGroup: e.target.value as any })} className="studio-input flex-1">
          <option value="explore">Explore</option><option value="connect">Participate & connect</option>
        </select>
        <label className="text-xs flex gap-1"><input type="checkbox" checked={!item.hidden} onChange={e => onChange({ ...item, hidden: !e.target.checked })} />Show link</label>
      </div>}
      {!footer && depth === 0 && kids.length > 0 && <MegaMenuControls item={item} onChange={onChange} />}
      {depth === 0 && (
        <>
          {kids.map((k, i) => (
            <MenuRow key={k.id} item={k} pages={pages} depth={1}
              onChange={(n) => setKids(kids.map((x, j) => (j === i ? n : x)))}
              onRemove={() => onRemoveChild ? onRemoveChild(kids.filter((_, j) => j !== i), k) : setKids(kids.filter((_, j) => j !== i))}
              onMove={(d) => {
                const j = i + d;
                if (j < 0 || j >= kids.length) return;
                const c = [...kids]; [c[i], c[j]] = [c[j], c[i]]; setKids(c);
              }} />
          ))}
          <button className="text-xs font-bold text-blue-700 hover:underline" onClick={() => setKids([...kids, newMenuItem()])}>+ Add sub-link</button>
        </>
      )}
    </div>
  );
}

// ── Header bar order (categories + in-menu pages, one sequence) ────────────
function NavOrderPanel({ design, pages, onChange, onSecondaryChange }: { design: any; pages: any[]; onChange: (order: string[]) => void; onSecondaryChange: (keys: string[]) => void }) {
  const raw: any[] = Array.isArray(design.categories) ? design.categories : [...CATEGORIES];
  const cats = raw.map((c, i) => (typeof c === "string" ? { id: `cat-${i}`, name: c, description: "", showInNav: true } : c));
  const items = buildNavItems(cats, pages, design.navOrder);
  return (
    <div className="studio-nav-card" data-studio-panel="menus:header-order">
      <div className="studio-nav-card-head">
        <p className="text-sm font-bold">Header bar order</p>
        <p className="studio-hint">Drag handles or use arrows to order links; choose the bar for each page.</p>
      </div>
      {items.length === 0 && <p className="studio-hint">Nothing is set to show in the header yet.</p>}
      <SortableList items={items} getId={it => it.key} onReorder={next => onChange(next.map(it => it.key))}>
        {items.map((it, i) => (
          <SortableRow key={it.key} id={it.key} className="studio-nav-row-wrap">
            {({ handleProps }) => (
              <div className="studio-nav-row">
                <button type="button" {...handleProps} className="studio-grip" title="Drag to reorder" aria-label={`Reorder ${it.label}`}><GripVertical size={14} /></button>
                <span className="flex-1 min-w-0 truncate text-sm font-semibold">{it.label}</span>
                {it.kind === "page" ? <select aria-label={`Navigation row for ${it.label}`} className="text-xs rounded border px-1 py-1" value={splitNavigation(items, design).secondary.some(item => item.key === it.key) ? "secondary" : "primary"} onChange={(event) => {
                  const keys = splitNavigation(items, design).secondary.map(item => item.key).filter(key => key !== it.key);
                  onSecondaryChange(event.target.value === "secondary" ? [...keys, it.key] : keys);
                }}><option value="primary">Main shopping bar</option><option value="secondary">Publisher navigation</option></select> : <span className="studio-hint">Category</span>}
                <button type="button" className={iconBtn} onClick={() => onChange(moveNavItem(items, i, -1))} disabled={i === 0} aria-label={`Move ${it.label} earlier`}><ChevronUp size={14} /></button>
                <button type="button" className={iconBtn} onClick={() => onChange(moveNavItem(items, i, 1))} disabled={i === items.length - 1} aria-label={`Move ${it.label} later`}><ChevronDown size={14} /></button>
              </div>
            )}
          </SortableRow>
        ))}
      </SortableList>
    </div>
  );
}

function MenusPanel({ design, settings, pages, onChange, onRemove }: {
  design: any; settings: any; pages: any[]; onChange: (menus: any) => void;
  /** Removing a link (and its sub-links) is its own undoable step, offered back in a toast. */
  onRemove: (menus: any, label: string) => void;
}) {
  const [which, setWhich] = useState<"header" | "footer">("header");
  const focus = useContext(FocusContext);
  useEffect(() => { if (focus.id === "menus:header" || focus.id === "menus:footer") setWhich(focus.id === "menus:footer" ? "footer" : "header"); }, [focus]);
  const menus = design.menus || {};
  const items: MenuItem[] = menus[which] || [];
  // Links in groups of the owner's own are changed in the new designer, which knows the groups.
  const grouped = which === "footer" && Array.isArray(design.footerGroups);
  const set = (next: MenuItem[]) => onChange({ ...menus, [which]: next });
  const remove = (next: MenuItem[], gone: MenuItem) => onRemove({ ...menus, [which]: next }, gone.label?.trim() || "the link");
  return (
    <div className="studio-nav-card" data-studio-panel="menus:links">
      <div className="studio-segmented" role="tablist" aria-label="Menu location">
        {(["header", "footer"] as const).map((w) => (
          <button key={w} type="button" role="tab" aria-selected={which === w} aria-pressed={which === w} onClick={() => setWhich(w)}>
            {w === "header" ? "Header menu" : "Footer menu"}
          </button>
        ))}
      </div>
      {grouped ? <p className="studio-hint">Your footer links are in groups now. Change them in the new designer, under Parts › Footer › Links.</p> : <>
      <p className="studio-hint">Leave empty to use the automatic menu built from your pages. Drag or use arrows to reorder.</p>
      {which === "footer" && !items.length && <button className={btn} onClick={() => set(automaticFooterItems({ ...settings, design }, pages))}>Customize automatic footer links</button>}
      <SortableList items={items} getId={it => it.id} onReorder={set}>
        {items.map((it, i) => (
          <SortableRow key={it.id} id={it.id} className="studio-nav-row-wrap">
            {({ handleProps }) => (
              <div className="studio-nav-menu-item">
                <button type="button" {...handleProps} className="studio-grip studio-nav-menu-grip" title="Drag to reorder" aria-label={`Reorder ${it.label || "link"}`}><GripVertical size={14} /></button>
                <div className="flex-1 min-w-0">
                  <MenuRow item={it} pages={pages} footer={which === "footer"} depth={0}
                    onChange={(n) => set(items.map((x, j) => (j === i ? n : x)))}
                    onRemove={() => remove(items.filter((_, j) => j !== i), it)}
                    onRemoveChild={(next, gone) => remove(items.map((x, j) => (j === i ? { ...x, children: next } : x)), gone)}
                    onMove={(d) => {
                      const j = i + d;
                      if (j < 0 || j >= items.length) return;
                      const c = [...items]; [c[i], c[j]] = [c[j], c[i]]; set(c);
                    }} />
                </div>
              </div>
            )}
          </SortableRow>
        ))}
      </SortableList>
      {/* An empty footer menu shows the automatic links: adding one keeps them and appends the new link. */}
      <button className={btn} onClick={() => set([...(which === "footer" && !items.length ? automaticFooterItems({ ...settings, design }, pages) : items), newMenuItem()])}><Plus size={14} /> Add link</button>
      </>}
    </div>
  );
}

// ── Main editor ────────────────────────────────────────────────────────────
/** A Studio button that opens a settings panel must land on one. One whose panel never appears is a dead
 * button (the owner clicks and nothing happens): it is logged and recorded on `window.__studioDeadLinks`,
 * which the browser checks (scripts/studio-e2e.mjs) fail on. */
export function reportDeadStudioLink(target: string, panel: string) {
  console.error(`[studio] the button for "${target}" opened nothing (no panel "${panel}")`);
  const w = window as any;
  w.__studioDeadLinks = [...(w.__studioDeadLinks || []), target];
}


// Sizes are strings: react-resizable-panels v4 reads bare numbers as pixels.
// Panels keep v2's clipped overflow; each panel's own content scrolls.
const PANEL_STYLE = { overflow: "hidden" } as const;
// Blocked storage (private windows, previews) must never stop Studio from opening.
const PANEL_STORAGE: LayoutStorage = {
  getItem: (key) => { try { return window.localStorage.getItem(key); } catch { return null; } },
  setItem: (key, value) => { try { window.localStorage.setItem(key, value); } catch { /* not remembered */ } },
};

/** Which screen this browser uses: "old" is remembered, anything else is the new one. */
const SCREEN_KEY = "studio-screen";

/** What was right-clicked: a section (or one of its blocks), or a built-in part. */
type PageMenuSpot = { at: { x: number; y: number }; sectionId: string | null; blockId: string | null; element: ElementRef | null; /** The part as the page described it. */ raw: any; words: boolean; /** The picture under the pointer. */ photo: string };
/** A built-in part as the page describes it, with every text kept to a sensible length. */
const elementFrom = (d: any): ElementRef => ({ key: d.key, label: String(d.label || "").slice(0, 120), target: String(d.target || "").slice(0, 300),
  region: typeof d.region === "string" && d.region ? d.region.slice(0, 80) : undefined, ...(typeof d.piece === "string" && d.piece ? { piece: d.piece.slice(0, 80) } : {}), text: String(d.text || "").slice(0, 2000) });

/** A link to one setting shows the page that setting is seen on, unless it names a page itself. */
const pageForSetting = (at?: StudioLocation): Partial<StudioLocation> => {
  const page = at?.setting && !at.templateId ? CATEGORY_PAGES[at.setting.split("/")[0]]?.template : undefined;
  return page ? { templateId: page, showGlobal: false } : {};
};

export function StudioEditor({ settings, onExit, onPersisted, appearance = "light", workspace: openedWorkspace, initialLocation, onOpenAdmin }: {
  appearance?: "light" | "dark";
  /** Opened from a Studio link (#designer?…): start on that page/tool instead of where you left off. */
  initialLocation?: StudioLocation;
  settings: any;
  /** Private working copy opened by StudioWorkspace; without it Studio uses the legacy settings fields. */
  workspace?: Workspace;
  onExit: () => void;
  /** Opens another page of the admin (websiteLinks.ts), with where Studio was so its "Back to designer" can return there. */
  onOpenAdmin?: (place: string, from: StudioReturn) => void;
  /** Called after a successful save so the dashboard's copy of settings stays fresh. */
  onPersisted?: (design: any, published: boolean) => void;
}) {
  const defaults = useMemo(() => adminApi.getDefaultSettings().design, []);
  const [workspace] = useState<Workspace>(() => openedWorkspace ?? { draft: settings?.draftDesign ?? settings?.design, rev: 0, savedThemes: settings?.savedThemes || [] });
  const [hist, setHist] = useState(() => initHistory(normalizeDesign(settings?.draftDesign ?? settings?.design, defaults)));
  const design = hist.present;
  // What an untouched control shows: the shop's defaults, with what the chosen look switches on by itself (themeDefaults.ts).
  const shownDefaults = useMemo(() => ({ ...defaults, ...themeDefaults(design) }), [defaults, design?.themeLibraryPreset]);
  // Search titles in Pages are measured in the draft's tab-title format (Text & labels › Site & sharing).
  const pageTitleFormat = useCallback((title: string) => formatPageTitle(design, title), [design]);
  const [savedDraft, setSavedDraft] = useState<any>(design);
  const [published, setPublished] = useState<any>(() => normalizeDesign(settings?.design, defaults));
  /** The design that is live right now (settings/website). Fresh from the server, normalised like the rest. */
  const readPublished = useCallback(async () => normalizeDesign(await adminApi.getLiveDesign(), defaults), [defaults]);
  const [pages, setPages] = useState<any[]>([]);
  const [pageLoadError, setPageLoadError] = useState(false), [pagesReady, setPagesReady] = useState(false);
  const [pageBusy, setPageBusy] = useState(false);
  const [books, setBooks] = useState<any[]>([]);
  const booksRef = useRef(books); booksRef.current = books;
  /** The shop's own book photos, for the empty picture spots of a section being added. */
  const photosRef = useRef<ShopPhoto[]>([]); photosRef.current = useMemo(() => shopPhotos(books), [books]);
  // Link / book / category / page pickers search what Studio already loaded (StudioPickers.tsx).
  const pickerData = useMemo(() => ({ books, pages, categories: design?.categories || [], ownFonts: ownFonts(design) }), [books, pages, design?.categories, design?.ownFonts]); // eslint-disable-line react-hooks/exhaustive-deps
  // The page open in Studio › Pages with unsaved edits — shown in the preview only, never saved from here.
  const [draftPage, setDraftPage] = useState<any | null>(null);
  // Where you were last time (this browser): page, workspace, device, zoom.
  const uiKey = uiStateKey(import.meta.env.BASE_URL, auth.currentUser?.uid || "local-preview");
  const [remembered] = useState(() => ({ ...loadUiState(uiKey), ...(initialLocation || {}), ...pageForSetting(initialLocation), ...(initialLocation?.menu && !initialLocation.templateId ? { templateId: "heroPage" } : {}), ...(initialLocation?.templateId && !initialLocation.showGlobal ? { showGlobal: false } : {}) }));
  const [leftTab, setLeftTab] = useState<LeftTab>((remembered.leftTab as LeftTab) || "sections");
  const [templateId, setTemplateId] = useState(remembered.templateId || "heroPage");
  // Read by the preview message handler, which is not re-created on every page switch.
  const templateIdRef = useRef(templateId); templateIdRef.current = templateId;
  const [showGlobal, setShowGlobal] = useState(remembered.showGlobal === true);
  // Which shared section group Page layout edits while `showGlobal` (under the header, above the footer, pop-up).
  const [globalGroup, setGlobalGroup] = useState<SectionGroupKey>(isGroupSurface(remembered.globalGroup || "") ? remembered.globalGroup as SectionGroupKey : "globalSections");
  const [device, setDevice] = useState<keyof typeof DEVICE_W>(remembered.device || "desktop");
  const [zoom, setZoom] = useState<Zoom>(remembered.zoom ?? "fit");
  // Desktop preview screen (Laptop 1200 / Large laptop 1440 / Big monitor 1920). Widens by itself when
  // Content width or the shop header width wouldn't fit, so a wider column actually shows (previewWidth.ts).
  const [desktopWidth, setDesktopWidth] = useState<DesktopWidth>(isDesktopWidth(remembered.desktopWidth) ? remembered.desktopWidth : 1200);
  const canvasWidth = device === "desktop" ? desktopWidth : parseInt(DEVICE_W[device], 10);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 767px)").matches);
  // Panel widths are remembered per browser (react-resizable-panels v4 format; "v1" was v2's; "v3" since the
  // inspector holds every setting, 30 November 2026, so it starts wider and the page list narrower).
  const panelLayout = useDefaultLayout({ id: "studio-panels-v4", storage: PANEL_STORAGE, onlySaveAfterUserInteractions: true });
  // The side panel folds away for a bigger preview (button or \\); opening something to edit unfolds it.
  const leftPanelRef = usePanelRef();
  const [folded, setFolded] = useState({ left: false });
  const toggleFocus = () => {
    const panel = leftPanelRef.current;
    if (!panel) return;
    if (panel.isCollapsed()) panel.expand(); else panel.collapse();
  };
  // The scale "Fit" lands on, shown beside the zoom buttons.
  const [fitScale, setFitScale] = useState(1);
  useEffect(() => {
    const media = window.matchMedia?.("(max-width: 767px)");
    if (!media) return;
    const update = () => setNarrow(media.matches);
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  /** The new screen (30 December 2026): the page fills the window, one bar on top, a panel only while it is needed, and
   *  every change saves itself. "old" is the screen before it, kept until the owner is happy; remembered per browser. */
  const [screen, setScreen] = useState<"new" | "old">(() => PANEL_STORAGE.getItem(SCREEN_KEY) === "old" ? "old" : "new");
  const fresh = screen === "new";
  // A site that opens straight on the Shop page never shows its Home sections, so the designer opens on the page shoppers see. Otherwise
  // the first part added would go where nobody, the owner included, can see it.
  const homeOff = fresh && design ? design.showHero === false : null;
  useEffect(() => { if (homeOff && initialLocation?.templateId !== "heroPage") setTemplateId(id => id === "heroPage" ? "storefront" : id); }, [homeOff === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const freshRef = useRef(fresh); freshRef.current = fresh;
  const narrowRef = useRef(narrow); narrowRef.current = narrow;
  /** The tools for looking at the preview (width, zoom, vision, live shop), shown above it in the new screen on request. */
  const [viewTools, setViewTools] = useState(false);
  // On a phone the new screen shows the page as a phone has it.
  const phoneByItself = useRef(false);
  useEffect(() => {
    if (fresh && narrow) { setDevice(d => { if (d !== "mobile") phoneByItself.current = true; return "mobile"; }); }
    else if (phoneByItself.current) { phoneByItself.current = false; setDevice("desktop"); }
  }, [fresh, narrow]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  // Add section › pointing at a card: that section type, shown in the preview only (never in the draft or history).
  const [candidate, setCandidate] = useState<string | null>(null);
  // A section the AI drafted (Add section › Draft with AI), shown on the page until it is added or dropped.
  const [draftCandidate, setDraftCandidate] = useState<Section | null>(null);
  const [aiDraftOpen, setAiDraftOpen] = useState(0);
  useEffect(() => { if (adding === null) { setCandidate(null); setDraftCandidate(null); setAiDraftOpen(0); } }, [adding]);
  const [blockId, setBlockId] = useState<string | null>(null);
  const [mode, setMode] = useState<"edit" | "browse">("edit");
  // Which panel shows: the page list or a workspace ("outline"), what is open to edit ("settings"), or only the page ("preview").
  /** A phone's sheet of settings, pulled up to most of the screen. */
  const [sheetTall, setSheetTall] = useState(false);
  const [mobilePanel, setMobilePanel] = useState(() => !fresh || !initialLocation?.leftTab || initialLocation.after ? "preview" : initialLocation.leftTab === "style" || initialLocation.leftTab === "text" ? "settings" : "outline");
  // First link click swallowed in Edit mode: tell the owner once per browser how to follow links (Browse mode).
  const [linkHint, setLinkHint] = useState(false);
  const linkHintShown = useRef(false);
  useEffect(() => { if (mode !== "edit") setLinkHint(false); }, [mode]);
  useEffect(() => { if (!linkHint) return; const t = setTimeout(() => setLinkHint(false), 12000); return () => clearTimeout(t); }, [linkHint]);
  const [styleCategory, setStyleCategory] = useState<string | null>(null);
  const [textCategory, setTextCategory] = useState<string | null>(initialLocation?.words === "site" ? "Site & sharing" : null);
  // Field Find anything is jumping to, so its collapsed sub-section opens first.
  const [fieldFocus, setFieldFocus] = useState<{ key: string; nonce: number } | null>(null);
  // New screen: the thing that is open inside a category, a part's card or a text category ("style:header" › "announcement").
  const [topicAt, setTopicAt] = useState<{ at: string; id: string } | null>(null);
  const sidebarScrollRef = useRef<HTMLDivElement>(null);
  const settingsScrollRef = useRef<HTMLDivElement>(null);
  // Opening (or leaving) a category starts at its top; Find anything then scrolls to its field.
  // Each rail tab remembers how far it was scrolled; coming back through the rail puts the owner back there.
  const tabScroll = useRef<Record<string, number>>({});
  const restoreScrollFor = useRef<string | null>(null);
  // Theme settings and Text & labels scroll in the inspector; the page list on the left keeps its place.
  useEffect(() => {
    const inInspector = leftTab === "style" || leftTab === "text";
    const key = inInspector ? `inspector:${leftTab}` : leftTab;
    const back = restoreScrollFor.current === leftTab ? tabScroll.current[key] || 0 : 0;
    restoreScrollFor.current = null;
    if (inInspector) settingsScrollRef.current?.scrollTo?.({ top: back });
    else if (leftTab !== "sections") sidebarScrollRef.current?.scrollTo?.({ top: back });
  }, [styleCategory, textCategory, leftTab]);
  useEffect(() => { settingsScrollRef.current?.scrollTo?.({ top: 0 }); }, [topicAt]);
  const [styleSearch, setStyleSearch] = useState("");
  // Region clicked in the preview → a pinned "Editing: <label>" card with only that region's controls.
  const [styleFocus, setStyleFocus] = useState<{ id: string; label: string } | null>(null);
  const [focus, setFocus] = useState<StudioFocus>({ id: null, nonce: 0 });
  const [styleScope, setStyleScope] = useState<"all" | "page">("all");
  const [productSlug, setProductSlug] = useState(remembered.productSlug || "");
  const [collectionSlug, setCollectionSlug] = useState(remembered.collectionSlug || "publications");
  const [previewStatus, setPreviewStatus] = useState<"loading" | "ready" | "error">("loading");
  const [previewRevision, setPreviewRevision] = useState(0);
  const [versions, setVersions] = useState<ThemeVersion[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyPreview, setHistoryPreview] = useState<ThemeVersion | null>(null);
  // Studio › Themes › Preview: a whole theme shown in the canvas without touching the draft.
  const [themePreview, setThemePreview] = useState<{ id: string; label: string; design: any; /** The day this is what shoppers see, from the calendar. */ day?: number } | null>(null);
  const [compareLive, setCompareLive] = useState(false);
  const [splitView, setSplitView] = useState(false);
  const splitIframeRef = useRef<HTMLIFrameElement>(null);
  const [undoMenuOpen, setUndoMenuOpen] = useState(false);
  const undoMenuRef = useRef<HTMLDivElement>(null);
  const [simOpen, setSimOpen] = useState(false);
  const simMenuRef = useRef<HTMLDivElement>(null);
  const [simVision, setSimVision] = useState<"none" | "deuteranopia" | "protanopia" | "tritanopia" | "grayscale" | "low-contrast">("none");
  const [simReducedMotion, setSimReducedMotion] = useState(false);
  const [simFocusRings, setSimFocusRings] = useState(false);
  const [simThemeMode, setSimThemeMode] = useState<"default" | "light" | "dark">("default");
  const simActive = simVision !== "none" || simReducedMotion || simFocusRings || simThemeMode !== "default";
  const [textView, setTextView] = useState<"all" | "page" | "changed">("all");
  const copyImportRef = useRef<HTMLInputElement>(null);
  const [menusView, setMenusView] = useState<"all" | "links" | "order" | "categories">("all");
  useEffect(() => {
    if (focus.id === "menus:header-order") setMenusView("order");
    else if (focus.id === "menus:categories") setMenusView("categories");
    else if (focus.id === "menus:header" || focus.id === "menus:footer" || focus.id === "menus:links") setMenusView("links");
  }, [focus]);
  useEffect(() => {
    if (!undoMenuOpen) return;
    const close = (e: MouseEvent) => { if (!undoMenuRef.current?.contains(e.target as Node)) setUndoMenuOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setUndoMenuOpen(false); };
    document.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); };
  }, [undoMenuOpen]);
  useEffect(() => { if (narrow && splitView) setSplitView(false); }, [narrow, splitView]);
  // Theme actions › Schedule publishing (3.5); a saved theme can be pre-selected from Themes.
  const [schedule, setSchedule] = useState<{ themeId: string | null; /** Straight to a new plan with the draft. */ plan?: boolean; /** The moment the calendar opens on. */ day?: number } | null>(null);
  const [confirmAction, setConfirmAction] = useState<"publish" | "discard" | null>(null);
  const [checksOpen, setChecksOpen] = useState(false);
  // Flexible composition being arranged on the preview's grid (3.0 phase 3), or null.
  const [arrangeId, setArrangeId] = useState<string | null>(null);
  // Workbench (3.0 phase 1): docked under the preview on tablets and computers; remembered per browser.
  const [workbench, setWorkbench] = useState<{ open: boolean; tab: WorkbenchTab }>(() => ({ open: remembered.workbenchOpen === true, tab: remembered.workbenchTab || "setup" }));
  const [healthRun, setHealthRun] = useState(0);
  const [healthIssues, setHealthIssues] = useState<number | null>(null);
  const [phoneSeen, setPhoneSeen] = useState(remembered.phoneSeen === true);
  const [publishedNow, setPublishedNow] = useState(false);
  const [copiedSection, setCopiedSection] = useState<Section | null>(null);
  // Block library 3.0: the copied block, the section the block picker is adding to, and the block pointed at in it
  // (shown in the preview only, never in the draft or history).
  const [copiedBlock, setCopiedBlock] = useState<BlockClip | null>(null);
  // Brand kit (3.0 phase 6): the panel is open, and the choice it is showing on the canvas (preview only).
  const [brandKit, setBrandKit] = useState(false);
  const [brandChoice, setBrandChoice] = useState<BrandKitChoice | null>(null);
  useEffect(() => { if (!brandKit) setBrandChoice(null); }, [brandKit]);
  // Switching workspace closes the brand kit (and its preview); its choices are not saved until Apply.
  const brandTabRef = useRef<string | null>(null);
  const [blockPicker, setBlockPicker] = useState<string | null>(null);
  const [blockCandidate, setBlockCandidate] = useState<any>(null);
  const pickerWasOpen = useRef(false);
  useEffect(() => {
    if (blockPicker) { pickerWasOpen.current = true; return; }
    setBlockCandidate(null);
    if (!pickerWasOpen.current) return;
    pickerWasOpen.current = false;
    // The preview may still have the try-on block selected: point it back at the real selection.
    if (blockId === BLOCK_CANDIDATE_ID) setBlockId(null);
    try { iframeRef.current?.contentWindow?.postMessage({ type: "HIGHLIGHT_SECTION", instanceId: selectedId, blockId: blockId === BLOCK_CANDIDATE_ID ? null : blockId, scroll: false }, window.location.origin); } catch { /* ignore */ }
  }, [blockPicker]); // eslint-disable-line react-hooks/exhaustive-deps
  // A section's look (Style / Layout / Visibility settings) copied from the outline, to paste onto others.
  const [copiedStyle, setCopiedStyle] = useState<Record<string, any> | null>(null);
  const copiedStyleRef = useRef<Record<string, any> | null>(null);
  copiedStyleRef.current = copiedStyle;
  /** A built-in part's look, copied to paste onto another part (Copy look / Paste look). */
  const [copiedLook, setCopiedLook] = useState<{ look: PartLook; label: string; from: string } | null>(null);
  // "Move to…" dialog: sections to another page, or a block to another section.
  const [moveDialog, setMoveDialog] = useState<null | { kind: "sections"; ids: string[] } | { kind: "block"; sectionId: string; blockId: string }>(null);
  const [moveDest, setMoveDest] = useState("");
  const [findOpen, setFindOpen] = useState(false);
  const [findInitialQuery, setFindInitialQuery] = useState("");
  const openFindWith = (query = "") => { setFindInitialQuery(query); setFindOpen(true); };
  const [pinnedSettings, setPinnedSettings] = useState<string[]>(() => remembered.pinnedSettings || []);
  const [brandGuardrails, setBrandGuardrails] = useState<boolean>(() => Boolean(remembered.brandGuardrails));
  const [releaseLabel, setReleaseLabel] = useState("");
  const togglePin = (groupId: string, fieldKey: string) => {
    const id = `${groupId}:${fieldKey}`;
    setPinnedSettings(cur => cur.includes(id) ? cur.filter(x => x !== id) : [id, ...cur].slice(0, 12));
  };
  const [statusOpen, setStatusOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!statusOpen) return;
    const onDown = (e: MouseEvent) => { if (statusRef.current && !statusRef.current.contains(e.target as Node)) setStatusOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setStatusOpen(false); };
    window.addEventListener("mousedown", onDown); window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); };
  }, [statusOpen]);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [openPage, setOpenPage] = useState<{ slug: string; nonce: number } | null>(() =>
    initialLocation?.leftTab === "pages" && initialLocation.templateId?.startsWith("page:")
      ? { slug: initialLocation.templateId.slice(5), nonce: 1 }
      : null,
  );
  const [fillSeoRequest, setFillSeoRequest] = useState(0);
  const canvasSelectionRef = useRef<{sectionId: string; blockId: string | null} | null>(null);
  const inlineEditingRef = useRef(false);
  const [inlineEditing, setInlineEditing] = useState<string | null>(null);
  const afterTypingRef = useRef<(() => void) | null>(null);
  /** A top-bar press while words are being typed on the page keeps the words first, then does what was pressed. */
  const afterTyping = (run: () => void) => {
    if (!inlineEditingRef.current) { run(); return; }
    afterTypingRef.current = run;
    postPreview({ type: "FINISH_TEXT" });
    setTimeout(() => { if (afterTypingRef.current === run) { afterTypingRef.current = null; inlineEditingRef.current = false; setInlineEditing(null); run(); } }, 800);
  };
  // What the preview actually rendered (Header · Page · Footer · Pop-overs) and the part under the pointer.
  const [structure, setStructure] = useState<PageStructure | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  // A built-in part of the page (header, buy card, bag…) open in the inspector, instead of a section.
  const [selectedElement, setSelectedElement] = useState<ElementRef | null>(null);
  // A click in the preview opens quick controls beside the part and keeps the page list; More opens the panel.
  const [quickFor, setQuickFor] = useState<string | null>(null);
  const [selectionRect, setSelectionRect] = useState<PreviewRect | null>(null);
  /** New screen: the page of a part's settings to open on. */
  /** The sticker pressed on the page, so the part's settings open on it. */
  const [pickedSticker, setPickedSticker] = useState<{ id: string; section: string; nonce: number } | null>(null);
  const [partOpenAt, setPartOpenAt] = useState<{ id: string; nonce: number } | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"style" | "words" | undefined>(undefined);
  // A part's settings opened from its own inspector ("Open in Theme settings"): the inspector's Back returns to it.
  const [inspectorReturn, setInspectorReturn] = useState<ElementRef | null>(null);
  /** Settings opened from the page list (Style / Words beside a part): Back returns to the list. */
  const [listReturn, setListReturn] = useState(false);
  // Something opened to edit while the inspector is folded away: unfold it, so the click isn't lost.
  // Not on first load: a fold remembered from last time stays folded.
  const unfoldReady = useRef(false);
  useEffect(() => {
    if (!unfoldReady.current) { unfoldReady.current = true; return; }
    const opened = selectedId || selectedElement || styleFocus || leftTab === "style" || leftTab === "text";
    if (opened && leftPanelRef.current?.isCollapsed()) leftPanelRef.current.expand();
  }, [selectedId, selectedElement, styleFocus, leftTab, styleCategory, textCategory]); // eslint-disable-line react-hooks/exhaustive-deps

  const [toast, setToast] = useState<Toast>(null);
  const [askConfirm, confirmNode] = useConfirm();
  const [askText, promptNode] = usePrompt();
  // The page on a phone, beside the computer one, while the header is open (StudioPhoneBeside.tsx).
  const [phoneBeside, setPhoneBeside] = useState(remembered.phoneBeside !== false), roomBeside = useRoomBeside();
  /** All pages is open, over the page being designed; and whether it shows every page whole, side by side. */
  const [pagesOpen, setPagesOpen] = useState(false), [wholeSite, setWholeSite] = useState(remembered.wholeSite === true);
  const besideRef = useRef<PhoneBesideHandle>(null), lastState = useRef<ReturnType<typeof buildPreviewState> | null>(null);
  const latestState = useCallback(() => lastState.current, []);
  // Studio › Media (2.4): the image library, also behind every image field's "Choose from library".
  const mediaLib = useMediaLibrary();
  // "siteDefault" shows just the home page's title and description, as Find anything does for one field.
  const [copyFilter, setCopyFilter] = useState(initialLocation?.words === "site" ? "siteDefault" : "");
  const [savedThemes, setSavedThemes] = useState<SavedTheme[]>(() => (Array.isArray(settings?.savedThemes) ? settings.savedThemes : []));
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const postPreview = (message: any) => { try { iframeRef.current?.contentWindow?.postMessage(message, window.location.origin); } catch { /* preview not ready */ } };
  const designRef = useRef(design);
  designRef.current = design;

  // Alternate book/collection templates (Studio 2.8) join the page list as "Book page · Poetry".
  const altTemplates = useMemo((): PageTemplateMeta[] => ALT_BASES.flatMap(base => alternatesFor(design, base).map(t => ({
    id: altSurface(base, t.id), label: `${ALT_BASE_LABELS[base]} · ${t.name}`,
    description: `The “${t.name}” ${ALT_BASE_LABELS[base].toLowerCase()} template.`, previewMode: (base === "productPage" ? "product" : "collection") as any,
  }))), [design.alternateTemplates]); // eslint-disable-line react-hooks/exhaustive-deps
  const templates = useMemo(() => [...buildPageTemplates(pages, { includeDrafts: true }), ...altTemplates], [pages, altTemplates]);
  const template = templates.find((t) => t.id === templateId) || templates[0];
  // Collection alternates bring sections only (their page styles follow the default collection page).
  useEffect(() => { if (parseAltSurface(template.id)?.base === "collectionPage") setStyleScope("all"); }, [template.id]);
  // "This page only" belongs to the page it was chosen on. However the canvas moves to another page (page picker,
  // a followed link, Pages › Show, a section on another page, the every-page group), Studio goes back to All pages and says so.
  const scopePageRef = useRef(`${template.id}|${showGlobal}`);
  const scopeNoteBySelfRef = useRef(false);
  useEffect(() => {
    const now = `${template.id}|${showGlobal}`;
    if (scopePageRef.current === now) return;
    scopePageRef.current = now;
    if (styleScope !== "page") return;
    setStyleScope("all");
    // Back says it in its own message (one toast slot): don't replace "Back to …" with this one.
    if (scopeNoteBySelfRef.current) { scopeNoteBySelfRef.current = false; return; }
    say("ok", "Back to All pages: changes now apply to every page.");
  }, [template.id, showGlobal]);
  const target: SectionTarget = showGlobal ? { kind: "global", group: globalGroup } : { kind: "template", id: template.id };
  // A page's list holds its sections and its built-in parts (the book grid, the buy box…), in drawing order.
  const partSurface = showGlobal ? "" : template.id;
  const sections = withParts(partSurface, getSections(design, target)) as Section[];
  const sectionCount = sections.filter(s => !isPart(s)).length;
  const endAt = insertPoint(partSurface, sections);
  const selected = sections.find((s) => s.id === selectedId) || null;
  useEffect(() => {
    if (!selected) { setBlockId(null); return; }
    const blocks = selected.settings[getBlocksKey(selected.type)] || selected.settings.blocks || [];
    if (blockId && !findBlock(blocks, blockId)) setBlockId(null);
  }, [selected, blockId]);
  const colorSchemes = design.colorSchemes?.length ? design.colorSchemes : DEFAULT_COLOR_SCHEMES;
  // A page may keep its own versions of the colour sets: its parts wear those, so their pictures show those.
  const partSchemes = (showGlobal ? null : pageSchemes({ colorSchemes }, design[sectionsSurface(design, template.id)])) || colorSchemes;
  const partSchemesRef = useRef<any[]>(partSchemes); partSchemesRef.current = partSchemes;
  const surfaceIds = useMemo(
    () => [...STATIC_SURFACES, ...templates.filter((t) => t.pageSlug || isAltSurface(t.id)).map((t) => t.id)],
    [templates],
  );
  const dirtyDraft = useMemo(() => !sameDesign(design, savedDraft), [design, savedDraft]);
  const unpublished = useMemo(() => !sameDesign(design, published), [design, published]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toastSeq = useRef(0);
  // While the pointer or keyboard focus is on the message it is being read: no timer runs (a new message arriving
  // under the pointer waits too); the timer starts when both have left.
  const toastHeld = useRef({ hover: false, focus: false });
  const armToast = (id: number, ms: number) => {
    clearTimeout(toastTimer.current);
    if (toastHeld.current.hover || toastHeld.current.focus) return;
    toastTimer.current = setTimeout(() => setToast(t => (t?.id === id ? null : t)), ms);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  // A closed message can't send mouseleave/blur: forget the hold so the next message times out normally.
  useEffect(() => { if (!toast) toastHeld.current = { hover: false, focus: false }; }, [toast]);
  const say = (kind: "ok" | "warn" | "err", text: string, action?: ToastAction) => {
    const id = ++toastSeq.current;
    setToast({ kind, text, action, id });
    clearTimeout(toastTimer.current);
    if (kind === "ok") armToast(id, toastDuration(text, Boolean(action)));
  };
  const histRef = useRef(hist); histRef.current = hist;
  /** A toast's "Undo" undoes exactly the change the toast names: call it right after that `change(…)`. It records the
   *  design the change produced; if anything else has changed since (another edit, Undo/Redo), it refuses and points
   *  the owner at step-by-step Undo instead of undoing a different change. */
  const undoAction = (): ToastAction => {
    const expect: { present?: any; past?: any[] } = {};
    // Queued after the change's own update, so it sees the design that change produced.
    setHist(h => { expect.present = h.present; expect.past = h.past; return h; });
    return {
      label: "Undo", expect,
      run: () => {
        const h = histRef.current;
        // The same step may have absorbed a follow-up edit of the same field (coalescing keeps `past` as it was), e.g. the
        // rich-text editor rewriting the HTML into its own form: that is still the change this toast names.
        if (expect.present === undefined || !h.past.length || (h.present !== expect.present && h.past !== expect.past)) {
          say("err", "That change is no longer the latest one. Use Undo (Ctrl+Z) step by step, or Theme actions › Version history.");
          return;
        }
        setHist(cur => cur.present === expect.present ? undo(cur) : cur);
      },
    };
  };
  /** Toolbar / shortcut / Find Undo and Redo: a toast's Undo would no longer name the latest change, so it goes. */
  const stepHistory = (dir: "undo" | "redo") => {
    setHist(dir === "undo" ? undo : redo);
    setToast(t => t?.action?.expect ? null : t);
  };

  // Studio AI writing (3.0 phase 8): a rewrite lands through the field's own onChange, then this adds the toast.
  const aiNotifyRef = useRef<StudioAiValue["notify"]>(() => {});
  aiNotifyRef.current = (kind, text, opts) => {
    if (kind === "ok" && typeof opts?.undo === "function") { say("ok", text, { label: "Undo", run: opts.undo }); return; }
    if (kind === "ok" && opts?.undo) { say("ok", text, undoAction()); return; }
    if (opts?.needsSettings) { say("err", text, { label: "Open AI settings", run: () => window.open(`${window.location.pathname}${window.location.search}#settings/general/tools`, "_blank", "noopener") }); return; }
    say(kind, text);
  };
  const aiSiteName = getCopy(design, "siteName");
  const aiValue = useMemo<StudioAiValue>(() => ({ notify: (...args) => aiNotifyRef.current(...args), siteName: aiSiteName }), [aiSiteName]);

  // load pages + books for the preview pickers
  const loadPages = useCallback(async () => {
    setPageLoadError(false);
    try { setPages(await adminApi.getPages() || []); setPagesReady(true); }
    catch { setPageLoadError(true); say("err", "Could not load pages for Studio preview. Check your connection and retry."); }
  }, []);
  useEffect(() => {
    loadPages();
    adminApi.getCategoryBooks().then((b: any[]) => { // Same collision-safe routes as the storefront (missing or shared slugs use the book id).
    const published = resolveProductRoutes((b || []).filter(x => x.status === "published" || !x.status)); setBooks(published); setProductSlug(current => published.some(x => x.slug === current) ? current : published[0]?.slug || ""); }).catch(() => say("err", "Could not load preview products. Reopen Studio to retry."));
  }, [loadPages]);
  // Media's delete guard reads the retained versions itself (they may not be loaded in History yet).
  // Custom book fields (Books › Book fields) — offered by "Connect to a detail" in the inspector.
  const [bookFields, setBookFields] = useState<BookFieldDef[]>([]);
  useEffect(() => {
    let live = true;
    Promise.resolve(adminApi.getBookFields?.()).then(list => { if (live && Array.isArray(list)) setBookFields(list); }).catch(() => { /* none yet: built-in details still connect */ });
    return () => { live = false; };
  }, []);
  const dynamicSourcesValue = useMemo(() => ({ fields: bookFields }), [bookFields]);
  const fetchVersions = useCallback(() => adminApi.listThemeVersions() as Promise<ThemeVersion[]>, []);
  const fetchStoredDesigns = useCallback(() => adminApi.listStoredDesigns(), []);
  // Version history (3.1) and the Publish / Discard dialogs describe differences in Studio's own words.
  const diffContext = useMemo((): DiffContext => ({
    templates, sectionName: (type: string) => type === PART_TYPE ? "Built-in part" : getSectionMeta(type)?.label, sectionFields: (type: string) => getSectionFields(type),
  }), [templates]);
  const normalizeForDiff = useCallback((d: any) => normalizeDesign(d, defaults), [defaults]);
  /** The Publish / Discard lists: how many changes there are, and one line each (the first few). */
  const publishSummary = (from: any, to: any) => {
    const items = diffDesigns(normalizeForDiff(from), normalizeForDiff(to), diffContext);
    return { count: items.length, lines: summariseDiff(items) };
  };
  const publishItems = useMemo(() => fresh && confirmAction === "publish" ? diffDesigns(normalizeForDiff(published), normalizeForDiff(design), diffContext) : [], [confirmAction, published, design, normalizeForDiff, diffContext]); // eslint-disable-line react-hooks/exhaustive-deps
  const loadVersions = useCallback(async () => {
    try { setVersions(await adminApi.listThemeVersions() as ThemeVersion[]); }
    catch { say("err", "Could not load version history. Check your connection and try again."); }
  }, []);

  // Every edit is one undo step with a name ("Undo: Move Newsletter up"); typing in one field merges.
  const change = useCallback((fn: (d: any) => any, meta?: { label?: string; coalesce?: string; session?: boolean }) =>
    setHist((h) => { const next = normalizeDesign(fn(h.present), defaults); return sameDesign(next, h.present) ? h : commit(h, next, meta); }), [defaults]);
  const setList = (fn: (l: Section[]) => Section[], meta?: { label?: string; coalesce?: string }) => change((d) => setSections(d, target,
    withoutDefaultParts(partSurface, fn(withParts(partSurface, getSections(d, target)) as Section[]))), meta);
  // Adding to a custom page makes its fixed title/text a movable Page content section first (see withPageText).
  const keepPageText = (l: Section[]) => target.kind === "template" ? withPageText(l, target.id, getSectionMeta("PageContentSection")?.defaults || {}) : l;
  const pageText = sections.find(s => s.type === "PageContentSection");
  // Choosing a layout makes the page's fixed text a Page content section when it isn't one yet, then opens its settings.
  const pickPageLayout = (id: string) => {
    const own = pageText || makeSection("PageContentSection", getSectionMeta("PageContentSection")?.defaults || {});
    setList(l => patchSectionSettings(l.some(s => s.id === own.id) ? l : insertSection(l, own, insertPoint(partSurface, l)), own.id, { pageLayout: id }), { label: "Change page layout" });
    setSelectedId(own.id); setBlockId(null); setMobilePanel("settings");
  };
  // A named one-off action (a block move) gets its own undo step; typing merges into one.
  const patchSelected = (patch: Record<string, any>, meta?: { label: string; coalesce?: string }) => selectedId && setList((l) => patchSectionSettings(l, selectedId, patch),
    meta || { label: `Edit ${selected ? sectionTitle(selected).label : "section"}`, coalesce: `patch:${selectedId}:${Object.keys(patch).sort().join(",")}` });
  /** Another layout for the picked part: its words and photos move along (partLayouts.ts). */
  const selectedLayouts = useMemo(() => selected ? partLayouts(SECTION_REGISTRY, selected) : [], [selected]);
  const asLayout = (id: string): Section => withLayout(selected!, id, selectedLayouts, { shared: design.sharedBlocks, photos: photosRef.current });
  const pickLayout = (id: string) => {
    if (!selected) return;
    const next = asLayout(id), label = selectedLayouts.find(d => d.id === id)?.label || "another layout", waiting = leftWaiting(selected, next);
    setList(l => l.map(s => s.id === selected.id ? next : s), { label: `Layout: ${label}` });
    setBlockId(null);
    say("ok", waiting ? `Now showing “${label}”. It has no place for your ${waiting}, so that is kept for when you change back.` : `Now showing “${label}”. Everything in it came along.`, undoAction());
  };
  const saveSharedBlock = (id: string, name: string) => {
    if (!selected) return;
    const key = getBlocksKey(selected.type), blocks = selected.settings[key] || selected.settings.blocks || [];
    const source = findBlock(blocks, id); if (!source) return;
    const shared: SharedBlock = { id: newId(), name, sectionType: selected.type, block: { ...JSON.parse(JSON.stringify(source)), sharedBlockId: undefined }, updatedAt: new Date().toISOString() };
    change(d => {
      const nextSections = patchSectionSettings(getSections(d, target), selected.id, { [key]: mapBlock(blocks, id, b => ({ id: b.id, sharedBlockId: shared.id, grid: b.grid, responsive: b.responsive })) });
      return setSections({ ...d, sharedBlocks: [...(d.sharedBlocks || []), shared] }, target, nextSections);
    });
    say("ok", `“${name}” is now linked and reusable.`);
  };
  const insertSharedBlock = (shared: SharedBlock) => {
    if (!selected) return;
    const key = getBlocksKey(selected.type);
    patchSelected({ [key]: [...(selected.settings[key] || selected.settings.blocks || []), { id: newId(), sharedBlockId: shared.id }] });
    say("ok", `Linked “${shared.name}” to this section.`);
  };
  const patchSharedBlock = (sharedId: string, patch: Record<string, any>) => change(d => ({
    ...d,
    sharedBlocks: (d.sharedBlocks || []).map((shared: SharedBlock) => shared.id === sharedId
      ? { ...shared, block: { ...shared.block, ...patch }, updatedAt: new Date().toISOString() } : shared),
  }));
  const setStyle = (path: string, value: any) => change((d) => { const next = applyGlobalStyle(d, path, value, surfaceIds); return fresh ? lastPickShows(next, path, value) : next; }, { label: `Change ${settingLabel(path)}`, coalesce: `style:${path}` });
  /** Text & labels edits; Reset to default offers Undo, which puts the owner's own wording back. */
  const setCopy = (key: string, value: string | undefined) => {
    const prev = designRef.current.copy?.[key];
    setStyle('copy.' + key, value);
    if (value === undefined && typeof prev === "string") say("ok", "Label reset to default.", { label: "Undo", run: () => setStyle('copy.' + key, prev) });
  };
  const applyNoirLook = () => {
    change((d) => applyThemeKeysToSurfaces(d, { ...RISO_NOIR_TOKENS, themeLibraryPreset: RISO_NOIR_ID }, surfaceIds), { label: "Apply Riso Noir look" });
    say("ok", "Riso Noir applied to the draft — Publish to make it live.", undoAction());
  };
  const installNoirHome = () => {
    const tpl = HOME_LAYOUT_TEMPLATES.find((t) => t.id === RISO_NOIR_ID);
    if (!tpl) return;
    change((d) => setSections(d, { kind: "template", id: "heroPage" }, tpl.sections.map((s) =>
      makeSection(s.type, { ...(getSectionMeta(s.type)?.defaults || {}), ...(s.settings || {}) }))), { label: "Install Riso Noir home layout" });
    setTemplateId("heroPage");
    setShowGlobal(false);
    say("ok", "Noir homepage layout installed on the draft.", undoAction());
  };
  // Brand kit (3.0 phase 6): open the panel beside the preview; Apply writes every choice as one undoable change.
  const openBrandKit = () => {
    setAdding(null); setBlockPicker(null); setThemePreview(null); setHistoryPreview(null);
    setMobilePanel("outline"); setBrandKit(true);
  };
  const applyBrandKit = (choice: BrandKitChoice) => {
    setBrandKit(false);
    change((d) => brandKitDesign(d, choice, getSectionMeta), { label: "Apply brand kit" });
    if (choice.home === "starter") { setTemplateId("heroPage"); setShowGlobal(false); }
    say("ok", "Brand kit applied to the draft — Publish to make it live.", undoAction());
  };
  /** `d` with a ready-made look on every page; sections and words stay. */
  const wearLook = (d: any, theme: any) => {
    const palette = PALETTES.find((p: any) => p.id === theme.palettePreset);
    const base: Record<string, any> = {
      ...(palette ? { palettePreset: palette.id, primaryColor: palette.accent, backgroundColor: palette.bg, textColor: palette.text } : {}),
      themeStyle: "default",
    };
    for (const k of THEME_APPLIED_KEYS) if (theme[k] !== undefined) base[k] = theme[k];
    return applyThemeKeysToSurfaces(d, { ...base, ...(theme.global || {}), themeLibraryPreset: theme.id }, surfaceIds);
  };
  const applyLibraryTheme = (theme: any) => {
    change((d) => wearLook(d, theme), { label: `Apply “${theme.name}” look` });
    say("ok", `“${theme.name}” applied to the draft (sections and text kept) — Publish to make it live.`, undoAction());
  };
  // One My themes write at a time: a double-click on Duplicate would otherwise save from a stale list and leave an orphan copy.
  const themesBusyRef = useRef(false);
  const persistThemes = async (next: SavedTheme[], okText: string) => {
    if (themesBusyRef.current) { say("err", "Still saving My themes — try again in a moment."); return; }
    themesBusyRef.current = true;
    try { await saveSavedThemes(workspace, savedThemes, next); setSavedThemes(next); say("ok", okText); }
    catch (err: any) { say("err", friendlyError(err, "save your themes")); }
    finally { themesBusyRef.current = false; }
  };
  /** Saving or renaming onto another theme's name replaces that theme: ask first. */
  const confirmThemeName = async (name: string, exceptId?: string) => {
    const other = themeNamed(savedThemes, name, exceptId);
    return !other || askConfirm({ title: "Replace saved theme?", message: `“${other.name}” is already in My themes and will be replaced. This can't be undone.`, confirmLabel: "Replace theme" });
  };
  /** Adds a theme unless My themes is full (adding would silently drop the oldest one). */
  const addTheme = async (name: string, design: any, okText: string) => {
    const problem = savedThemeLimitProblem(savedThemes, name);
    if (problem) { say("err", problem); return; }
    if (!(await confirmThemeName(name))) return;
    await persistThemes(addSavedTheme(savedThemes, name, design), okText);
  };
  const saveCurrentAsTheme = async () => {
    const name = await askText({ title: "Save to My themes", label: "Theme name (it saves the whole design: style, text, menus and sections)", confirmLabel: "Save theme" });
    if (name === null) return;
    await addTheme(name, designRef.current, `Saved “${name.trim() || "Untitled theme"}” to My themes.`);
  };
  const duplicateTheme = (t: SavedTheme) => {
    const next = duplicateSavedTheme(savedThemes, t.id);
    const problem = next[0] && next[0].id !== savedThemes[0]?.id ? savedThemeLimitProblem(savedThemes, next[0].name) : null;
    if (problem) { say("err", problem); return; }
    void persistThemes(next, "Theme duplicated.");
  };
  const applySavedTheme = (t: SavedTheme) => {
    change(() => normalizeDesign(JSON.parse(JSON.stringify(t.design)), defaults), { label: `Load “${t.name}”` });
    say("ok", `“${t.name}” loaded into the draft — Publish to make it live.`, undoAction());
  };
  // Themes › Publish…: load the theme into the draft, then the usual Publish confirmation (with its summary).
  const publishSavedTheme = (t: SavedTheme) => {
    setThemePreview(null);
    applySavedTheme(t);
    setTimeout(() => setConfirmAction("publish"), 0);
  };
  useEffect(() => { if (leftTab !== "themes") setThemePreview(null); }, [leftTab]);
  useEffect(() => {
    if (brandTabRef.current !== null && brandTabRef.current !== leftTab) setBrandKit(false);
    brandTabRef.current = leftTab;
  }, [leftTab]);
  // A theme/version preview shows a different design in the canvas. Any edit to the draft (inspector,
  // canvas, undo, live sync) ends it, so the canvas never keeps showing the preview over a change.
  const previewedDesignRef = useRef(design);
  useEffect(() => {
    if (previewedDesignRef.current === design) return;
    previewedDesignRef.current = design;
    setThemePreview(null);
    setHistoryPreview(null);
  }, [design]);
  const renameTheme = async (t: SavedTheme) => {
    const name = await askText({ title: "Rename theme", label: "Theme name", defaultValue: t.name, confirmLabel: "Rename" });
    if (name === null || !name.trim()) return;
    if (!(await confirmThemeName(name, t.id))) return;
    persistThemes(renameSavedTheme(savedThemes, t.id, name), "Theme renamed.");
  };
  const exportTheme = (t: SavedTheme) => {
    const url = URL.createObjectURL(new Blob([serializeThemeFile(t)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = themeFileName(t); a.click();
    URL.revokeObjectURL(url);
  };
  const importTheme = async (file?: File | null) => {
    if (!file) return;
    const parsed = parseThemeFile(await file.text());
    if ("error" in parsed) { say("err", parsed.error); return; }
    await addTheme(parsed.name, parsed.design,
      parsed.strippedCustomCode?.length
        ? `Imported “${parsed.name}” into My themes without its custom code (${parsed.strippedCustomCode.join(", ")}). Add code yourself under Style › Custom code only if you trust it.`
        : `Imported “${parsed.name}” into My themes.`);
  };
  const riso = design.themeStyle === "riso";

  const setScopedStyle = (group: string, path: string, value: any) => {
    if (WIDTH_KEYS.has(path) && device === "desktop" && value != null) setDesktopWidth(w => screenForWidth(w, Number(value)));
    if (styleScope === "page" && PAGE_STYLE_GROUPS.has(group)) change(d => applyPageStyle(d, template.id, path, value));
    else setStyle(path, value);
  };

  /** Several settings in one undo step (the spacing box's linked sides). */
  const setScopedStyles = (group: string, paths: string[], value: any, label: string) => {
    if (styleScope === "page" && PAGE_STYLE_GROUPS.has(group)) change(d => paths.reduce((next, path) => applyPageStyle(next, template.id, path, value), d), { label });
    else change(d => paths.reduce((next, path) => applyGlobalStyle(next, path, value, surfaceIds), d), { label, coalesce: `style:${paths.join(",")}` });
  };
  /** What a style field shows: its own value, else the larger screen's, the all-pages one or the default. */
  const styleFieldValue = (g: StyleGroup, f: StyleField) => {
    const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(g.id);
    const region = REGION_GROUPS.find(group => group.id === g.id)?.regions.find(r => f.key.startsWith('regions.' + r.id));
    if (!region) return (local ? readStyle(design[template.id], f.key) : undefined) ?? readStyle(design, f.key) ?? readStyle(shownDefaults, f.key) ?? f.defaultValue;
    const values = { ...design.regions, ...(local ? design[template.id]?.regions : {}) };
    const suffix = f.key.slice(('regions.' + regionKey(region.id, "", regionFieldDevice(f.key))).length);
    return regionValue(values, region.id, suffix, regionFieldDevice(f.key)) ?? f.defaultValue;
  };

  const styleValues: SettingValuesNow = {
    value: x => styleFieldValue(x.group, x.field),
    changed: x => {
      const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(x.group.id);
      if (!local && !x.field.key.startsWith("regions.")) return isChanged(x.field, design, shownDefaults);
      const own = readStyle(local ? design[template.id] : design, x.field.key);
      return own !== undefined && own !== null && own !== "";
    },
  };
  /** A setting that can do something right now; the one Find is going to always shows. */
  const fieldApplies = (g: StyleGroup, f: StyleField) => !f.visibleWhen || fieldFocus?.key === f.key
    || f.visibleWhen({ ...shownDefaults, ...design, ...(styleScope === "page" && PAGE_STYLE_GROUPS.has(g.id) ? design[template.id] : {}) });
  /** `custom` swaps the plain control for another (a slider, swatches) and keeps the field's notes and resets. */
  const renderStyleField = (g: StyleGroup, field: StyleField, custom?: (p: { value: any; set: (v: any) => void; editor: ReactNode }) => ReactNode) => {
    const f = schemeFieldOptions(field, colorSchemes, readStyle(design, field.key));
    const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(g.id);
    if (f.visibleWhen && !styleSearch.trim() && fieldFocus?.key !== f.key) {
      const effectiveDesign = { ...shownDefaults, ...design, ...(local ? design[template.id] : {}) };
      if (!f.visibleWhen(effectiveDesign)) return null;
    }
    const region = REGION_GROUPS.find(group => group.id === g.id)?.regions.find(r => f.key.startsWith('regions.' + r.id));
    const values = { ...design.regions, ...(local ? design[template.id]?.regions : {}) };
    const own = readStyle(local ? design[template.id] : design, f.key);
    const suffix = region ? f.key.slice(('regions.' + regionKey(region.id, "", regionFieldDevice(f.key))).length) : "";
    const effective = region ? regionValue(values, region.id, suffix, regionFieldDevice(f.key))
      : (local ? readStyle(design[template.id], f.key) : undefined) ?? readStyle(design, f.key) ?? readStyle(shownDefaults, f.key);
    const differs = !region && !local && isChanged(f, design, shownDefaults);
    // All pages shows the shop-wide value; say so when the previewed page draws its own instead.
    const pageOwn = !region && !local && !showGlobal ? fieldPageOverride(design, template.id, f.key) : null;
    const tuned = region ? null : fineTuneConflict(design, f.key, "productPage");
    const quiet = tuned || local ? null : quietSetting(f.key, withThemeDefaults(design)), way = quiet?.way;
    const isPinned = pinnedSettings.includes(`${g.id}:${f.key}`);
    return (
      <div key={f.key} className="studio-field" data-style-key={f.key} data-quiet={quiet?.id} data-switch={f.kind === "toggle" ? "true" : undefined} data-changed={differs ? "true" : undefined} data-nested={f.nested ? "true" : undefined}>
        <div className="studio-field-actions">
          <button
            type="button"
            className="studio-pin-btn"
            aria-label={isPinned ? `Unpin setting: ${f.label}` : `Pin setting: ${f.label}`}
            aria-pressed={isPinned}
            title={isPinned ? "Pinned to Theme settings — click to unpin" : "Pin to Theme settings for quick access"}
            onClick={() => togglePin(g.id, f.key)}
          >
            <Pin size={11} aria-hidden="true" />
          </button>
          {differs && (
            <button
              type="button"
              className="studio-reset-inline"
              aria-label={`Reset to default: ${f.label}`}
              title="Changed from default — click to reset"
              onClick={() => setScopedStyle(g.id, f.key, defaultFor(f, shownDefaults))}
            >
              <span className="studio-override-dot" aria-hidden="true" />
              <RotateCcw size={12} aria-hidden="true" />
            </button>
          )}
        </div>
        {(() => {
          const editor = <SectionFieldEditor field={f as any} value={effective ?? f.defaultValue}
            onChange={v => setScopedStyle(g.id, f.key, v)} uploadFile={uploadStudioImage} />;
          return custom ? custom({ value: effective ?? f.defaultValue, set: v => setScopedStyle(g.id, f.key, v), editor }) : editor;
        })()}
        {(region || (local && g.id !== "smallPages")) && <div className="studio-field-status">
          {(() => {
            // Desktop is the largest screen: its own value simply goes back to the default.
            const top = region && !local && regionFieldDevice(f.key) === "desktop";
            const action = local ? "Use the all-pages value" : top ? "Reset to default" : "Use the larger screen's value";
            // An untouched desktop setting needs no note: it is simply the default.
            if (top && (own == null || own === "")) return null;
            return <>
              <small>{own != null && own !== "" ? "Custom value" : top ? "Default" : region ? "Same as the larger screen" : "Same as all pages"}</small>
              {own !== undefined && <button type="button" className="studio-reset" aria-label={`${action}: ${f.label}`}
                onClick={() => setScopedStyle(g.id, f.key, undefined)}>{action}</button>}
            </>;
          })()}
        </div>}
        {quiet && <div className="studio-field-status studio-quiet" data-quiet-note={quiet.id}>
          <small>{quiet.say}</small>
          {way && <button type="button" className="studio-reset" onClick={() => change(d => lastPickShows(writeDesignValue(d, way.key, way.value, "all"), way.key, way.value), { label: way.label })}>{way.label}</button>}
        </div>}
        {!quiet && WIDTH_KEYS.has(f.key) && !design.fullWidth && <small className="studio-field-note" data-width-note>
          {device !== "desktop" ? `Phones and tablets always use their whole screen; switch the preview to Desktop to see this width.`
            : fillsScreen(desktopWidth, Number(effective ?? f.defaultValue)) ? `This width fills the ${desktopWidth}px preview screen. Pick a wider Screen width above the preview to see it.`
            : `Preview screen: ${desktopWidth}px wide. Smaller screens show the column at their own width.`}
        </small>}
        {pageOwn && <div className="studio-field-status" data-page-own>
          <small>{template.label} uses its own value: <b>{shownValue(pageOwn.value)}</b>. The preview shows that.</small>
          <button type="button" className="studio-reset" aria-label={`Use the all-pages value on ${template.label}: ${f.label}`}
            onClick={() => change(d => writeDesignValue(d, f.key, undefined, { surface: template.id }), { label: `Use the all-pages ${settingLabel(f.key)}` })}>Use the all-pages value</button>
        </div>}
        {tuned && <div className="studio-field-status" data-fine-tune-wins>
          <small>Fine-tune one element › <b>{tuned.label}</b> sets its own value ({shownValue(tuned.value)}), which is drawn instead of this.</small>
          <button type="button" className="studio-reset" aria-label={`Clear the ${tuned.label} element setting so ${f.label} applies`}
            onClick={() => change(d => tuned.paths.reduce((next, path) => applyGlobalStyle(next, path, undefined, surfaceIds), d), { label: `Clear ${tuned.label} element setting` })}>Use this control instead</button>
        </div>}
      </div>
    );
  };

  // The shop's main colours, offered as one-click swatches on a part's colour settings.
  const shopSwatches = useMemo(() => {
    const colours = STYLE_GROUPS.find(g => g.id === "colors")?.fields.filter(f => f.kind === "color") || [];
    const seen = new Set<string>();
    return colours.flatMap(f => {
      const v = readStyle(design, f.key) ?? readStyle(shownDefaults, f.key) ?? f.defaultValue;
      if (typeof v !== "string" || !/^#[0-9a-f]{3,8}$/i.test(v.trim()) || seen.has(v.trim().toLowerCase())) return [];
      seen.add(v.trim().toLowerCase());
      return [{ color: v.trim(), name: f.label }];
    }).slice(0, 6);
  }, [design, shownDefaults]);
  const shortLabel = partFieldLabel;
  /**
   * A part's settings, essentials first (step 3): colours with the shop's swatches, a text size slider, one
   * spacing box and alignment buttons, then "All settings" with everything else. Every field stays reachable.
   */
  const renderPartFields = (all: PickedField[], withRest = true) => {
    // The inspector already names the part, so "Newsletter button · Background" reads "Background" here.
    const e = splitEssentials(all.map(x => ({ group: x.group, field: { ...x.field, label: shortLabel(x.field.label) } })));
    const label = (f: StyleField) => { const l = splitFieldLabel(shortLabel(f.label));
      return <span className="studio-essential-label">{l.title}{l.hint && <small className="studio-field-hint" data-field-hint>{l.hint}</small>}</span>; };
    const spacing = e.spacing;
    const num = (raw: any) => raw === undefined || raw === null || raw === "" || !Number.isFinite(Number(raw)) ? undefined : Number(raw);
    const sideOwn = (x: PickedField) => num(readStyle(styleScope === "page" && PAGE_STYLE_GROUPS.has(x.group.id) ? design[template.id] : design, x.field.key));
    const sideValue = (x: PickedField) => num(styleFieldValue(x.group, x.field));
    const sides = spacing && (["top", "right", "bottom", "left"] as const);
    const ownSides = spacing && sides ? Object.fromEntries(sides.map(s => [s, sideOwn(spacing[s])])) as Record<(typeof sides)[number], number | undefined> : null;
    // A part's settings are not keyed by part, so the box's own state (linked sides) starts over for each part.
    const partKey = all.map(x => x.field.key).join("|");
    const onPhoneOrTablet = spacing && regionFieldDevice(spacing.top.field.key) !== "desktop";
    return <div className="studio-essentials">
      {e.colors.map(x => renderStyleField(x.group, x.field, ({ value, set, editor }) => <>{editor}
        <SwatchRow value={value} swatches={shopSwatches} label={shortLabel(x.field.label)} onPick={set} /></>))}
      {e.size && renderStyleField(e.size.group, e.size.field, ({ value, set }) => {
        const f = e.size!.field as Extract<StyleField, { kind: "range" | "number" }>;
        const n = value === undefined || value === "" ? undefined : Number(value);
        return <>{label(f)}<SizeSlider label={shortLabel(f.label)} value={Number.isFinite(n) ? n : undefined} min={f.min} max={Math.min(f.max, 96)} step={f.step} suffix={f.suffix} onChange={set} /></>;
      })}
      {spacing && <div className="studio-field studio-spacing-field" data-style-key={spacing.top.field.key}>
        <span className="studio-essential-label">Spacing</span>
        <SpacingBox key={partKey} label="Spacing inside" values={ownSides!}
          inherited={{ top: sideValue(spacing.top), right: sideValue(spacing.right), bottom: sideValue(spacing.bottom), left: sideValue(spacing.left) }}
          keys={{ top: spacing.top.field.key, right: spacing.right.field.key, bottom: spacing.bottom.field.key, left: spacing.left.field.key }}
          onChange={(changed, v) => setScopedStyles(spacing.top.group.id, changed.map(side => spacing[side].field.key), v, "Change spacing")} />
        {Object.values(ownSides!).some(v => v !== undefined) && <div className="studio-field-status">
          <small>Custom spacing</small>
          <button type="button" className="studio-reset" onClick={() => setScopedStyles(spacing.top.group.id, sides!.map(side => spacing[side].field.key), undefined, "Clear spacing")}>
            {onPhoneOrTablet ? "Use the larger screen's value" : styleScope === "page" && PAGE_STYLE_GROUPS.has(spacing.top.group.id) ? "Use the all-pages value" : "Clear spacing"}</button>
        </div>}
      </div>}
      {e.align && renderStyleField(e.align.group, e.align.field, ({ value, set }) => <>{label(e.align!.field)}
        <AlignButtons value={value} onChange={set} label={shortLabel(e.align!.field.label)} /></>)}
      {withRest && e.rest.length > 0 && (e.colors.length || e.size || spacing || e.align
        ? <AllSettings key={partKey} count={e.rest.length} keys={e.rest.map(x => x.field.key)} focusKey={fieldFocus}>{e.rest.map(x => renderStyleField(x.group, x.field))}</AllSettings>
        : e.rest.map(x => renderStyleField(x.group, x.field)))}
    </div>;
  };

  const openRegion = (id: string, label: string, previewDevice?: RegionDevice, from: ElementRef | null = null) => {
    if (previewDevice) setDevice(previewDevice);
    setStyleSearch(""); setStyleCategory(id); setStyleFocus({ id, label });
    toSettings("style", from);
  };
  const resetRegion = (group: string, id: string, label = `Reset ${REGION_DEVICE_LABELS[device].toLowerCase()} styling`) => change(d => REGION_SUFFIXES.reduce((next, suffix) => {
    const path = 'regions.' + regionKey(id, suffix, device);
    return styleScope === "page" && PAGE_STYLE_GROUPS.has(group)
      ? applyPageStyle(next, template.id, path, undefined) : applyGlobalStyle(next, path, undefined, surfaceIds);
  }, d), { label });

  // The shop's own categories (sub-categories as "Parent › Child"), for Preview collection.
  const previewCollections = useMemo(() => {
    const cats = normalizeCategories(Array.isArray(design.categories) ? design.categories : [...CATEGORIES]);
    return cats.filter((c: any) => c?.name).map((c: any) => {
      const parent = parentOf(c, cats);
      const parentName = parent ? cats.find((p: any) => p.id === parent)?.name : "";
      return { slug: slugify(c.name), label: parentName ? `${parentName} › ${c.name}` : c.name };
    });
  }, [design.categories]);

  const pickerList = useMemo(() => pickerOptions({ templates, books, collections: previewCollections }), [templates, books, previewCollections]);
  const pickerCurrent = currentOption(pickerList, { templateId: template.id, showGlobal, productSlug, collectionSlug });
  // Choosing a page keeps the current workspace (Theme settings stays open on the new page).
  /** Add a page: All pages shows the finished pages; Blank page opens the plain form under Pages. */
  const [addingPage, setAddingPage] = useState(false), [blankAsked, setBlankAsked] = useState(0);
  useEffect(() => { if (!pagesOpen) setAddingPage(false); }, [pagesOpen]);
  const pickPage = (o: PickerOption) => {
    setPagesOpen(false);
    setSelectedId(null); setBlockId(null);
    if (o.global) { setShowGlobal(true); return; }
    setShowGlobal(false); setTemplateId(o.templateId);
    if (o.productSlug) setProductSlug(o.productSlug);
    if (o.collectionSlug) setCollectionSlug(o.collectionSlug);
  };
  useEffect(() => {
    saveUiState(uiKey, { leftTab, templateId, showGlobal, globalGroup, device, zoom, desktopWidth, productSlug, collectionSlug,
      workbenchOpen: workbench.open, workbenchTab: workbench.tab, ...(phoneSeen ? { phoneSeen } : {}), ...(pinnedSettings.length ? { pinnedSettings } : {}), ...(brandGuardrails ? { brandGuardrails } : {}), ...(phoneBeside ? {} : { phoneBeside }), ...(wholeSite ? { wholeSite } : {}) });
  }, [uiKey, leftTab, templateId, showGlobal, globalGroup, device, zoom, desktopWidth, productSlug, collectionSlug, workbench, phoneSeen, pinnedSettings, brandGuardrails, phoneBeside, wholeSite]);
  useEffect(() => { if (device === "mobile") setPhoneSeen(true); }, [device]);

  // ── preview wiring ──
  // "Custom pages" (the shared page sections) previews the custom page last shown, not always the first one,
  // so selecting a shared section on "About" keeps the canvas on About.
  const [sharedPageSlug, setSharedPageSlug] = useState<string | null>(null);
  useEffect(() => { if (template.pageSlug) setSharedPageSlug(template.pageSlug); }, [template.pageSlug]);
  // The artist shown while designing the artist page: the first one with a published book.
  const artistSlug = useMemo(() => [...artistDirectory(books).values()][0]?.slug || "", [books]);
  // Checkout: its form (null), or the page a shopper sees after paying, by how the order stands.
  const [after, setAfter] = useState<AfterPaying | null>(initialLocation?.after || null);
  // Before paying: the form as usual (null), or with something wrong, such as a card that did not go through or an empty bag.
  const [trouble, setTrouble] = useState<string | null>(null);
  useEffect(() => { if (template.id !== "cartPage") { setAfter(null); setTrouble(null); } }, [template.id]);
  const previewUrl = useMemo(() => {
    const path = previewPath(template, { productSlug, collectionSlug, artistSlug, sharedPageSlug, pages, after, trouble });
    return `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}${path.includes("?") ? "&" : "?"}preview=true`;
  }, [template.id, template.pageSlug, productSlug, collectionSlug, pages, sharedPageSlug, artistSlug, after, trouble]); // eslint-disable-line react-hooks/exhaustive-deps
  // Checkout's states turn inside the page that is already open (`turnInFrame`), so the frame keeps the address it was loaded with.
  const frameKey = framePage(previewUrl) + previewRevision, loadedAt = useRef({ key: "", url: "" });
  if (loadedAt.current.key !== frameKey) loadedAt.current = { key: frameKey, url: previewUrl };
  const frameUrl = loadedAt.current.url;
  useEffect(() => { [iframeRef, splitIframeRef].forEach(frame => turnInFrame(frame.current?.contentWindow, previewUrl)); }, [previewUrl]);
  const previewUrlRef = useRef(previewUrl); previewUrlRef.current = previewUrl;

  // ── Real pictures of the shop's own pages and parts (pageCamera.ts): Add, Look and Themes ──
  const cameraRef = useRef<PageCamera | null>(null);
  useEffect(() => () => { cameraRef.current?.dispose(); cameraRef.current = null; }, []);
  /** Pictures already taken, kept until the draft, the books, the pages or the page being designed change. */
  const pictures = useRef({ of: [] as unknown[], taken: new Map<string, Snap | null>() });
  const picturesNow = [design, books, pages, settings, previewUrl];
  if (picturesNow.some((x, i) => x !== pictures.current.of[i])) pictures.current = { of: picturesNow, taken: new Map() };
  const pictureState = useRef<(d: any) => ReturnType<typeof buildPreviewState>>(null!);
  pictureState.current = d => buildPreviewState(settings, d, withDraftPage(pages, draftPage), books);
  const camera = () => (cameraRef.current ??= createPageCamera());
  /** The page being designed, in another design. */
  const drawDesign = useCallback<DrawDesign>(async (id, d, wanted) => {
    const { taken } = pictures.current;
    if (!taken.has(id)) {
      const snap = await camera().page(previewUrl, pictureState.current(d), wanted);
      if (!wanted()) return null;
      taken.set(id, snap);
    }
    return taken.get(id) ?? null;
  }, [design, books, pages, settings, previewUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  /** A page of the website for All pages, kept until the draft, the books, the pages or the shop's details change. */
  const pagePictures = useRef({ of: [] as unknown[], taken: new Map<string, Snap | null>() });
  // The whole website shows the pages as wide as the page being designed: a computer's or a phone's.
  const wholePhone = pagesOpen && wholeSite && !narrow && device === "mobile";
  const pageOf = useCallback(async (card: PageCard, wanted: () => boolean) => {
    const of = [designRef.current, books, pages, settings];
    if (of.some((x, i) => x !== pagePictures.current.of[i])) pagePictures.current = { of, taken: new Map() };
    const { taken } = pagePictures.current, path = previewPath({ id: card.templateId, pageSlug: card.pageSlug }, { productSlug, collectionSlug, artistSlug, sharedPageSlug, pages });
    const key = wholePhone ? `phone ${path}` : path;
    if (!taken.has(key)) {
      const snap = await camera().page(`${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}${path.includes("?") ? "&" : "?"}preview=true`, pictureState.current(designRef.current), wanted, wholePhone ? 390 : undefined);
      if (!wanted()) return null;
      taken.set(key, snap);
    }
    return taken.get(key) ?? null;
  }, [books, pages, settings, productSlug, collectionSlug, artistSlug, sharedPageSlug, wholePhone, wholeSite && design]); // eslint-disable-line react-hooks/exhaustive-deps
  const previewAddress = (path: string) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}${path.includes("?") ? "&" : "?"}preview=true`;
  const addressOf = (t: { id: string; pageSlug?: string }) => previewAddress(previewPath(t, { productSlug, collectionSlug, artistSlug, sharedPageSlug, pages }));
  /** A written page that shows what all written pages share. */
  const sharedLook = (d: any) => templates.find(t => t.id.startsWith("page:") && !d[t.id]?.sections?.length) || templates.find(t => t.id.startsWith("page:"));
  /** Publish: the page the changes show most on, as it is and as it will be. */
  const publishPicture = (side: "live" | "draft", wanted: () => boolean) => {
    const live = normalizeForDiff(published), draft = normalizeForDiff(designRef.current);
    const shown = [template, ...templates.filter(t => t.id === "storefront"), ...templates].find(t => t.id !== "page" && !sameDesign(live[t.id], draft[t.id])) || (!sameDesign(live.page, draft.page) && sharedLook(draft)) || template;
    return camera().page(addressOf(shown), pictureState.current(side === "live" ? published : designRef.current), wanted);
  };
  /** What the changes make worse on the pages they touch, on a computer and a phone (publishCheck.ts). */
  const checkChanges = async (wanted: () => boolean): Promise<NewProblem[]> => {
    const live = normalizeForDiff(published), draft = normalizeForDiff(designRef.current), options = { base: import.meta.env.BASE_URL, known: healthKnown() };
    const differs = (key: string) => !sameDesign(live[key], draft[key]);
    const everywhere = [...new Set([...Object.keys(draft), ...Object.keys(live)])].some(key => differs(key) && !templates.some(t => t.id === key));
    const checks: PageCheck[] = [], shared = differs("page") ? sharedLook(draft)?.id : undefined;
    for (const t of pagesToCheck(templates.filter(t => t.id !== "page"), t => differs(t.id) || t.id === shared, everywhere)) {
      const name = pageName(t.id, t.label), label = /page$|^Page /i.test(name) ? `${name[0].toLowerCase()}${name.slice(1)}` : `${name} page`;
      for (const on of ["computer", "phone"] as const) {
        const seen = (d: any) => camera().look(addressOf(t), pictureState.current(d), on === "phone" ? 390 : PICTURE_WIDTH, (doc, win) => publishFindings(doc, win, { ...options, device: on === "phone" ? "mobile" : "desktop" }), wanted);
        const found = await seen(designRef.current);
        if (!wanted()) return [];
        if (!found) throw new Error("page not drawn");
        // The live page is only asked when the draft's has something: most changes break nothing.
        checks.push({ page: { id: t.id, label }, on, draft: found, live: found.length ? await seen(published) || [] : [] });
      }
    }
    return newProblems(checks);
  };
  /** The page being designed, in a planned look, as its parts come and go at a moment. */
  const planPicture = (d: any, at: number | undefined, wanted: () => boolean) => camera().page(previewUrl, pictureState.current(designAt(d, at)), wanted);
  /** Sections drawn by the shop, alone on its home page, in the draft's look. [] when the list was closed first. */
  const drawParts = useCallback(async (parts: Section[], wanted: () => boolean) => {
    const { taken } = pictures.current, worn = partSchemesRef.current, key = (part: Section) => `part:${JSON.stringify([part.type, part.settings, part.settings?.colorSchemeId && worn])}`;
    const missing = parts.filter(part => !taken.has(key(part))).map((part, i) => ({ part, shown: { ...part, id: `studio-picture-${i}`, visible: true } }));
    if (missing.length) {
      const home = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/?preview=true`, drawn = writeSections(designRef.current, "heroPage", missing.map(m => m.shown));
      const snaps = await camera().parts(home, pictureState.current({ ...drawn, heroPage: { ...drawn.heroPage, colorSchemes: worn }, showHero: true }), missing.map(m => m.shown.id), wanted);
      if (!wanted()) return [];
      missing.forEach(m => taken.set(key(m.part), snaps[m.shown.id] ?? null));
    }
    return parts.map(part => taken.get(key(part)) ?? null);
  }, [design, books, pages, settings]); // eslint-disable-line react-hooks/exhaustive-deps

  // Full-screen "Preview in new tab" windows listen on this channel (features/site/previewTab.ts).
  const channelRef = useRef<BroadcastChannel | null>(null);
  const tabSeenRef = useRef(false);
  const draftStatusRef = useRef<"unsaved" | "draft" | "live">("live");
  draftStatusRef.current = dirtyDraft ? "unsaved" : unpublished ? "draft" : "live";
  const sendPreviewState = useCallback(() => {
    if (inlineEditingRef.current) return;
    const current = designRef.current;
    const candidateOwner = blockCandidate && blockPicker ? findSectionOwner(current, blockPicker) : null;
    const previewDesign = compareLive ? published : (historyPreview?.design || themePreview?.design || ((candidate || draftCandidate) && adding !== null
      ? withCandidate(current, showGlobal ? globalGroup : template.id, withParts(partSurface, getSections(current, target)) as Section[], adding, candidate ? readySection(candidate, photosRef.current) : draftCandidate!)
      : candidateOwner ? withBlockCandidate(current, blockPicker!, getBlocksKey(candidateOwner.section.type), blockCandidate)
      : brandChoice ? brandKitDesign(current, brandChoice, getSectionMeta)
      : current));
    let state: ReturnType<typeof buildPreviewState>;
    try { state = buildPreviewState(settings, previewDesign, withDraftPage(pages, draftPage), books); }
    catch (err) { console.warn("[Studio] preview snapshot could not be built", err); return; }
    try {
      deliverPreviewState(iframeRef.current?.contentWindow, state, window.location.origin);
      lastState.current = state;
      besideRef.current?.show(state);
      if (splitIframeRef.current?.contentWindow) {
        deliverPreviewState(splitIframeRef.current.contentWindow, state, window.location.origin);
      }
    } catch (err) { console.warn("[Studio] preview delivery failed", err); }
    // The View website tab shows the draft itself (never an Add-section try-out, a theme being previewed or a brand-kit
    // trial) plus whether it is saved, so its banner can say so. Built only once a tab has said hello.
    if (channelRef.current && tabSeenRef.current) {
      try {
        const tabState = previewDesign === current ? state : buildPreviewState(settings, current, withDraftPage(pages, draftPage), books);
        channelRef.current.postMessage({ ...tabState, studioStatus: draftStatusRef.current });
      } catch (err) { console.warn("[Studio] preview tab delivery failed", err); }
    }
  }, [compareLive, published, historyPreview, themePreview, settings, pages, books, draftPage, candidate, draftCandidate, adding, blockCandidate, blockPicker, brandChoice, showGlobal, globalGroup, template.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const sendPreviewRef = useRef(sendPreviewState);
  sendPreviewRef.current = sendPreviewState;
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const bc = new BroadcastChannel(PREVIEW_CHANNEL);
    channelRef.current = bc;
    bc.onmessage = (e) => { if (e.data?.type === "PREVIEW_READY") { tabSeenRef.current = true; sendPreviewRef.current(); } };
    return () => { bc.close(); channelRef.current = null; };
  }, []);
  // View website shows the page as shoppers get it: no forced layout (?template=…), and Studio-only test pages
  // (the missing-page route, checkout with a sample bag, a book page with no book chosen) open the home page instead.
  const viewWebsiteUrl = useMemo(() => {
    const base = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "");
    const alt = parseAltSurface(template.id)?.base;
    const id = alt || template.id;
    const path = id === "productPage" && productSlug ? `/books/${productSlug}`
      : id === "collectionPage" && collectionSlug ? `/collections/${collectionSlug}`
      : id === "storefront" ? "/?catalog=true"
      : id === "artistPage" && artistSlug ? `/artists/${artistSlug}`
      : ["wishlistPage", "accountPage", "trackingPage", "tradePage", "linkPage", "artistsPage"].includes(id) ? ({ wishlistPage: "/wishlist", accountPage: "/account", trackingPage: "/track", tradePage: "/trade", linkPage: "/links", artistsPage: "/artists" } as Record<string, string>)[id]
      : id === "page" || template.pageSlug ? (new URL(previewUrl).pathname.replace(import.meta.env.BASE_URL.replace(/\/$/, ""), "") || "/")
      : "/";
    return `${base}${path}${path.includes("?") ? "&" : "?"}preview=true`;
  }, [template.id, template.pageSlug, productSlug, collectionSlug, previewUrl, artistSlug]);
  const openPreviewTab = () => { window.open(viewWebsiteUrl, "_blank"); };
  // Saving or publishing changes what the View website tab's banner says, even when the design itself didn't change.
  useEffect(() => { if (tabSeenRef.current) sendPreviewRef.current(); }, [dirtyDraft, unpublished]);
  // The page follows every change as it is made (previewPace.ts).
  const [pace] = useState(() => createPreviewPace(() => sendPreviewRef.current()));
  useEffect(() => { pace.start(); return () => pace.stop(); }, [pace]);
  useEffect(() => { pace.ask(); }, [design, sendPreviewState, pace]);
  // Tell the preview which strings are editable copy, so double-clicking one jumps to its field.
  const sendCopyMap = useCallback(() => {
    const items = COPY_SCHEMA.flatMap((g) => g.fields.map((f) => ({ key: f.key, group: g.group, label: f.label, multiline: Boolean(f.multiline), editable: !/[{}]/.test(designRef.current.copy?.[f.key] ?? DEFAULT_COPY[f.key] ?? ""), text: (designRef.current.copy?.[f.key] ?? DEFAULT_COPY[f.key] ?? ""), style: designRef.current.siteWords?.[f.key] })));
    try { iframeRef.current?.contentWindow?.postMessage({ type: "SET_COPY_MAP", items }, window.location.origin); } catch { /* ignore */ }
    const editable: any[] = [];
    const canvas: any[] = [];
    const scanBlocks = (section: Section, blocks: any[], linked = false) => (blocks || []).forEach((block: any) => {
      for (const field of getBlockFields(section.type)) if (["text", "textarea", "html", "richtext"].includes(field.kind)) editable.push({ sectionId: section.id, blockId: block.id, shared: linked || Boolean(block.sharedBlockId), key: field.key, label: field.label, style: block.wordStyles?.[field.key], multiline: field.kind !== "text", format: ["html", "richtext"].includes(field.kind) ? "html" : undefined, editable: !isConnectedValue(block[field.key]) && (field.kind === "text" || field.kind === "textarea" || canInlineFormat(String(block[field.key] ?? "")) && ["html", "richtext"].includes(field.kind)), text: isDynamic(block[field.key]) ? "" : String(block[field.key] ?? "") });
      canvas.push({sectionId:section.id,blockId:block.id,actions:contextCapabilities(designRef.current, section.id, block.id, getBlocksKey),gaps:[],bounds:{}});
      scanBlocks(section, block.children || [], linked || Boolean(block.sharedBlockId));
    });
    // Every section list the preview can render, including the header (under the header) and pop-up groups,
    // so their canvas toolbar and double-click text work like any other section's.
    const targets: SectionTarget[] = [{ kind: "global" }, { kind: "global", group: "headerSections" }, { kind: "global", group: "overlaySections" }, ...templates.map(t => ({ kind: "template", id: t.id }) as SectionTarget)];
    for (const target of targets) for (const section of getSections(designRef.current, target)) {
      const gaps = getSectionFields(section.type).filter(f => GAP_KEYS.includes(f.key));
      const imageField = getSectionFields(section.type).find(f => f.kind === "image");
      canvas.push({sectionId:section.id,blockId:null,actions:contextCapabilities(designRef.current,section.id,undefined,getBlocksKey),addBlock:Boolean(getSectionMeta(section.type)?.blockType),gaps:gaps.map(f=>f.key),bounds:Object.fromEntries(gaps.map(f=>[f.key,fieldBounds(f)])),colorSchemeId:section.settings.colorSchemeId || "",imageKey:imageField?.key || "bgImageUrl"});
      for (const field of getSectionFields(section.type)) if (["text", "textarea", "html", "richtext"].includes(field.kind)) editable.push({ sectionId: section.id, blockId: null, key: field.key, label: field.label, style: section.settings.wordStyles?.[field.key], multiline: field.kind !== "text", format: ["html", "richtext"].includes(field.kind) ? "html" : undefined, editable: !isConnectedValue(section.settings[field.key]) && (field.kind === "text" || field.kind === "textarea" || canInlineFormat(String(section.settings[field.key] ?? "")) && ["html", "richtext"].includes(field.kind)), text: isDynamic(section.settings[field.key]) ? "" : String(section.settings[field.key] ?? "") });
      scanBlocks(section, resolveSharedBlocks(section.settings[getBlocksKey(section.type)] || section.settings.blocks || [], designRef.current.sharedBlocks || []));
    }
    const schemes = (designRef.current.colorSchemes?.length ? designRef.current.colorSchemes : DEFAULT_COLOR_SCHEMES).map((s: any) => ({ id: s.id, name: s.name, bg: s.background || s.bg || "#faf6ec", accent: s.accent || s.buttonBg || "#e8402a" }));
    try { iframeRef.current?.contentWindow?.postMessage({ type: "SET_EDIT_MAP", items: editable }, window.location.origin); } catch { /* ignore */ }
    try { iframeRef.current?.contentWindow?.postMessage({ type: "SET_STYLE_TEXT_MAP", items: INLINE_STYLE_KEYS.map(key => ({ key, label: STYLE_GROUPS.flatMap(g => g.fields).find(f => f.key === key)?.label || key, multiline: key === "announcementText", editable: true, style: designRef.current.siteWords?.[key] })) }, window.location.origin); } catch { /* ignore */ }
    try { iframeRef.current?.contentWindow?.postMessage({type:"SET_CANVAS_MAP",items:canvas,device,schemes,hasCopiedStyle:Boolean(copiedStyleRef.current)},window.location.origin); } catch { /* ignore */ }
  }, [templates, device, copiedStyle]);
  // The edit map is a full scan of every section; run it only once typing/dragging settles, and when idle.
  useEffect(() => {
    let idle: number | undefined;
    const t = setTimeout(() => {
      const ric = (window as any).requestIdleCallback as undefined | ((cb: () => void, o?: { timeout: number }) => number);
      if (ric) idle = ric(sendCopyMap, { timeout: 1000 }); else sendCopyMap();
    }, 600);
    return () => { clearTimeout(t); if (idle !== undefined) (window as any).cancelIdleCallback?.(idle); };
  }, [design, sendCopyMap]);

  const onIframeLoad = () => {
    inlineEditingRef.current = false; setInlineEditing(null);
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) { setPreviewStatus("error"); return; }
      const s = doc.createElement("script");
      s.textContent = PREVIEW_BRIDGE_SOURCE;
      doc.head.appendChild(s);
    } catch { setPreviewStatus("error"); }
  };

  const highlight = useCallback((id: string | null, scroll = false, selectedBlock: string | null = blockId) => {
    try { iframeRef.current?.contentWindow?.postMessage({ type: "HIGHLIGHT_SECTION", instanceId: id, blockId: selectedBlock, scroll }, window.location.origin); } catch { /* ignore */ }
  }, [blockId]);
  // Add section: scroll the preview to the section being tried on the page.
  useEffect(() => {
    if (!candidate) return;
    const t = setTimeout(() => highlight(CANDIDATE_ID, true, null), 350);
    return () => clearTimeout(t);
  }, [candidate]); // eslint-disable-line react-hooks/exhaustive-deps
  // Add block: scroll the preview to the block being tried in its section (marked "Preview · not added yet").
  useEffect(() => {
    if (!blockCandidate || !blockPicker) return;
    const t = setTimeout(() => highlight(blockPicker, true, BLOCK_CANDIDATE_ID), 350);
    return () => clearTimeout(t);
  }, [blockCandidate]); // eslint-disable-line react-hooks/exhaustive-deps
  // Re-highlight right away when the selection changes, but only after edits settle when the design changes.
  useEffect(() => { canvasSelectionRef.current = null; highlight(selectedId); }, [selectedId, highlight]);
  useEffect(() => { if (selectedId) setSelectedElement(null); }, [selectedId]);
  useEffect(() => { const t = setTimeout(() => { const canvas = canvasSelectionRef.current; highlight(canvas?.sectionId || selectedId, false, canvas ? canvas.blockId : blockId); }, 250); return () => clearTimeout(t); }, [design]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!simOpen) return;
    const onDown = (e: MouseEvent) => { if (simMenuRef.current && !simMenuRef.current.contains(e.target as Node)) setSimOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSimOpen(false); };
    window.addEventListener("mousedown", onDown); window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); };
  }, [simOpen]);
  useEffect(() => {
    const msg = { type: "PREVIEW_SIMULATE", reducedMotion: simReducedMotion, focusRings: simFocusRings, themeMode: simThemeMode };
    try { iframeRef.current?.contentWindow?.postMessage(msg, window.location.origin); } catch { /* ignore */ }
    try { splitIframeRef.current?.contentWindow?.postMessage(msg, window.location.origin); } catch { /* ignore */ }
  }, [simReducedMotion, simFocusRings, simThemeMode, previewStatus, previewRevision]);
  useEffect(() => { iframeRef.current?.contentWindow?.postMessage({ type: "STUDIO_MODE", mode, clickOpens: fresh }, window.location.origin); }, [mode, fresh]);
  // A book shown sold out, on sale… while that is being styled (settingSamples.tsx). It goes only to the page being edited,
  // never into the draft or the View website tab, and stops while the owner tries the page as a shopper.
  const [askedSample, setAskedSample] = useState<ProductSample | null>(null), [samplesHidden, setSamplesHidden] = useState(false);
  const sampleNow = mode === "edit" && !historyPreview && !themePreview && !compareLive ? askedSample : null, sampleRef = useRef(sampleNow);
  sampleRef.current = sampleNow;
  useEffect(() => { postPreview({ type: "PRODUCT_SAMPLE", sample: sampleNow }); }, [sampleNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const sampleBook: any = books.find(b => b.slug === productSlug || b.id === productSlug);
  const pageKind = parseAltSurface(template.id)?.base || template.id;
  const samplePage = useMemo(() => ({ show: setAskedSample, hidden: samplesHidden, onHidden: setSamplesHidden, isOn: (key: string) => design?.[key] === true,
    away: (on: SampleChoice["on"]) => {
      const to = on === "cards" && pageKind !== "storefront" && pageKind !== "collectionPage" ? "storefront" : on === "book" && pageKind !== "productPage" && books.length > 0 ? "productPage" : "";
      return to ? () => { setShowGlobal(false); setTemplateId(to); } : undefined;
    },
    fits: ({ sample, on }: SampleChoice) => {
      if (on === "bag") return pageKind !== "cartPage";
      if (on === "cards") return pageKind === "storefront" || pageKind === "collectionPage";
      if (pageKind !== "productPage") return false;
      const many = (sampleBook?.variants?.length ?? 0) > 1;
      return sample === "choiceGone" ? many : sample === "choices" ? !many : sample === "addOns" ? !bookAddOns(sampleBook).length : sample === "giftCard" ? !isGiftCardProduct(sampleBook) : sample === "boxSet" ? !isBundle(sampleBook) && books.length > 1 : true;
    },
  }), [samplesHidden, design, pageKind, sampleBook, books.length]);
  // Arranging follows the selection: it stops when another section is chosen or Browse mode is on.
  useEffect(() => { if (arrangeId && (selectedId !== arrangeId || mode !== "edit")) setArrangeId(null); }, [selectedId, mode, arrangeId]);
  useEffect(() => {
    postPreview({ type: "GRID_ARRANGE", sectionId: arrangeId, device });
  }, [arrangeId, device, previewStatus, previewRevision]); // eslint-disable-line react-hooks/exhaustive-deps
  // A new page in the preview: its structure is re-read, and a part selected on the old page closes.
  useEffect(() => { setStructure(null); setHoverKey(null); setSelectedElement(null); }, [frameKey]);
  useEffect(() => { setPreviewStatus("loading"); const timer = setTimeout(() => setPreviewStatus(s => s === "loading" ? "error" : s), 15000); return () => clearTimeout(timer); }, [frameKey]);

  /**
   * Every setting opens in the right-hand inspector (concept A, 30 November 2026): Theme settings and
   * Text & labels show there, so whatever was selected there makes way. `from` is the part they were
   * opened from, for the inspector's Back.
   */
  const toSettings = (tab: "style" | "text", from: ElementRef | null = null) => {
    setQuickFor(null); setLeftTab(tab); setSelectedId(null); setBlockId(null); setMobilePanel("settings");
    setSelectedElement(current => { if (current) postPreview({ type: "SELECT_NODE", key: null }); return null; });
    setInspectorReturn(from); setListReturn(false);
  };
  // Open the settings behind a click-to-edit target (from the preview or the page structure).
  /** `keepElement`: called from the open part's own inspector ("Open in Theme settings"), so that part stays open. */
  const openTarget = (target: string, label = "", keepElement = false) => {
    const [kind, rest = ""] = target.split(":");
    if (fresh && kind === "menus" && rest === "header") { setLeftTab("sections"); openHeader("links", true); return; }
    if (fresh && kind === "menus" && rest === "footer") { setLeftTab("sections"); openFooter("links", true); return; }
    const tab: LeftTab | null = kind === "style" ? "style" : kind === "copy" ? "text" : kind === "menus" ? "menus" : kind === "pages" ? "pages" : null;
    if (!tab) return;
    // Settings open in the inspector, in place of the part or section selected there; opened from that
    // part's own inspector (`keepElement`), the inspector's Back returns to it.
    if (tab === "style" || tab === "text") toSettings(tab, keepElement ? selectedElement : null);
    else {
      setMobilePanel("outline"); setSelectedId(null); setBlockId(null); setLeftTab(tab);
      if (selectedElement) { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); }
    }
    if (tab === "style") { setStyleSearch(""); setStyleCategory(EXTRA_STYLE_CATEGORIES[rest] ? rest : null); }
    setStyleFocus(tab === "style" && STYLE_GROUPS.some(g => g.id === rest) ? { id: rest, label: label || (STYLE_GROUPS.find(g => g.id === rest)?.title || rest) } : null);
    if (tab === "text") { setCopyFilter(""); setTextCategory(rest); }
    const panel = kind === "menus" && (rest === "header" || rest === "footer") ? "menus:links" : tab === "style" && STYLE_GROUPS.some(g => g.id === rest) ? "style-focus" : target;
    setFocus(f => ({ id: target, nonce: f.nonce + 1 }));
    // The panel can mount a moment later (lazy tabs): look again before calling the button dead.
    const land = (tries: number) => setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-studio-panel="${CSS.escape(panel)}"]`);
      if (!el) { if (tries > 0) land(tries - 1); else reportDeadStudioLink(target, panel); return; }
      el.scrollIntoView?.({ behavior: "smooth", block: "start" });
      el.classList.add("studio-flash");
      setTimeout(() => el.classList.remove("studio-flash"), 1600);
    }, tries === 6 ? 120 : 200);
    land(6);
  };
  // Page structure rows: a built-in region opens its own controls, anything else its click-to-edit settings.
  // Open a built-in part in the inspector (Words · Style · Layout · Visibility); the preview outlines it.
  const openElement = (el: ElementRef, scroll = false) => {
    setPartOpenAt(null); setQuickFor(null); setInspectorTab(undefined); setSelectedId(null); setBlockId(null); setSelectedElement(el); setMobilePanel("settings");
    postPreview({ type: "SELECT_NODE", key: el.key, scroll });
  };
  /** "Header and menu": opens one of its views, with the matching part of the header outlined in the preview. */
  const openHeader = (view: HeaderView, scroll = false) => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const parts = flat(structure?.header || []), labels = LABELS_OF[view.startsWith("link:") ? "links" : view] || LABELS_OF.main;
    const part = labels.map(l => parts.find(i => i.label === l && !i.hidden)).find(Boolean) || parts.find(i => i.label === "Header");
    openElement({ key: part?.key || `t:header:${view}`, label: part?.label || "Header", target: part?.target || "copy:Header", view }, scroll);
  };
  /** The same for "Footer". */
  const openFooter = (view: FooterView, scroll = false) => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const parts = flat(structure?.footer || []), labels = FOOTER_LABELS_OF[/^(link:|addLink)/.test(view) ? "links" : view] || FOOTER_LABELS_OF.main;
    const part = labels.map(l => parts.find(i => i.label === l && !i.hidden)).find(Boolean) || parts.find(i => i.label === "Footer");
    openElement({ key: part?.key || "r:footerPanel", label: part?.label || "Footer", target: part?.target || "copy:Footer", footerView: view }, scroll);
  };
  // ── The two menus and what their links lead to (menuPlaces.ts) ──
  const menus = useMemo(() => menuPlaces({ design, settings, pages }), [design, settings, pages]);
  const openMenu = (at: MenuAt, key?: string) => {
    if (!fresh) { openTarget(at === "top" ? "menus:header" : "menus:footer"); return; }
    setLeftTab("sections");
    if (at === "top") openHeader(key ? `link:${key}` : "links", true); else openFooter(key ? `link:${key}` : "links", true);
  };
  // A page of the admin asked for a menu: its links are known once the page is drawn and the shop's pages are read.
  const menuToOpen = useRef(initialLocation?.menu);
  useEffect(() => {
    if (!menuToOpen.current || !structure || !(pagesReady || pageLoadError)) return;
    const [, at, to] = menuToOpen.current.match(/^(top|bottom):?(.*)$/)! as [string, MenuAt, string];
    menuToOpen.current = undefined;
    openMenu(at, to ? linksTo(menus, to).find(l => l.at === at)?.key : undefined);
  }, [structure, pagesReady, pageLoadError]); // eslint-disable-line react-hooks/exhaustive-deps
  // Back from a page of the admin that a piece of the footer opened.
  const footerToOpen = useRef(fresh ? initialLocation?.footer : undefined);
  useEffect(() => {
    if (!footerToOpen.current || !structure) return;
    const view = footerToOpen.current; footerToOpen.current = undefined;
    openFooter(view, true);
  }, [structure]); // eslint-disable-line react-hooks/exhaustive-deps
  /** A category's page in the layout shoppers see it in: the usual one, or its own. */
  const layoutOfCategory = (d: any, slug: string): string => {
    const cat = normalizeCategories(Array.isArray(d?.categories) ? d.categories : []).find((c: any) => c?.name && slugify(c.name) === slug);
    return cat ? categoryTemplateSurface(d, cat) : "collectionPage";
  };
  /** The button in a link's own settings that opens what it leads to. */
  const linkLeads = (to: string): { label: string; open: () => void } | null => {
    const lead = leadsTo(to, { pages, categories: normalizeCategories(Array.isArray(design?.categories) ? design.categories : []).map((c: any) => slugify(c?.name || "")),
      bookId: slug => books.find(b => b.slug === slug || b.id === slug)?.id });
    if (!lead) return null;
    if (lead.kind === "book") return onOpenAdmin ? { label: "Open this book", open: () => openAdmin(`catalog/book/${encodeURIComponent(lead.id)}`) } : null;
    const page = lead.kind === "own" ? lead.templateId : lead.kind === "page" ? `page:${lead.slug}` : layoutOfCategory(design, lead.slug);
    if (!templates.some(t => t.id === page) || (page === template.id && !(lead.kind === "category" && lead.slug !== collectionSlug))) return null;
    return { label: "Open this page", open: () => {
      closeElement(); setShowGlobal(false); setSelectedId(null); setBlockId(null); setLeftTab("sections");
      if (lead.kind === "category") setCollectionSlug(lead.slug);
      setTemplateId(page);
    } };
  };
  /** The same for "Books" on the shop page. */
  const openShop = (view: ShopView, scroll = false) => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const own = shopPieceList(designRef.current).find(x => x.id === view), parts = flat(structure?.main || []);
    const part = parts.find(i => own && i.target.endsWith(`|piece:${own.id}`)) || (SHOP_LABELS_OF[view] || SHOP_LABELS_OF.main).map(l => parts.find(i => i.label === l && !i.hidden)).find(Boolean);
    openElement({ key: part?.key || "t:shop", label: part?.label || "Product grid", target: part?.target || "style:catalogLayout", shopView: view }, scroll);
  };
  /** The same for "Photos and buying" on a book's page, and for the rows under it. */
  const openBook = (view: BookView, scroll = false) => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const parts = flat(structure?.main || []).filter(i => !i.hidden), type = findBookPiece(bookPieceList(designRef.current, template.id), view)?.type || view;
    const part = (BOOK_LABELS_OF[type] || []).map(l => parts.find(i => i.label === l)).find(Boolean) || parts.find(i => bookViewOf(i) === type) || parts.find(i => i.label === BOOK_LABELS_OF.main[0]);
    openElement({ key: part?.key || "t:book", label: part?.label || "Buy card", target: part?.target || "style:productCard|copy:Product page", region: part?.region || undefined, bookView: view }, scroll);
  };
  /** The same for the one part of an artist's page, the list of artists and the Bookshops page. */
  const openPagePiece = (view: PageView, scroll = false) => {
    const page = smallPage(template.id), piece = page && findPagePiece(page, view), region = piece?.regions?.[0];
    const step = piece?.step || (piece?.id === "photo" ? page?.layout.step : undefined);
    if (step) postPreview({ type: "SHOW_STEP", step });
    openElement({ key: region ? `r:${region.id}` : "t:page", label: region?.label || page?.title || "", target: page ? `copy:${page.copy}` : "", region: region?.id, pageView: view }, scroll);
  };
  /** The top of the page, once it has been drawn again: a photo across it, or large words, start there. */
  const showPageTop = () => { setTimeout(() => postPreview({ type: "SHOW_TOP" }), 450); };
  /** One place of a piece: its own room, sizes and colours, with the way back to the piece. */
  const openPageRegion = (region: PageRegion, from: PageView) => {
    const group = REGION_GROUPS.find(g => g.regions.some(r => r.id === region.id));
    openElement({ key: `r:${region.id}`, label: region.label, target: group ? `style:${group.id}` : "", region: region.id, pageView: "own", backTo: from }, true);
  };
  /** Keeps colours made for one part as a scheme every part can use. */
  const saveColoursAs = async (colours: OwnColours, use: (d: any, id: string) => any) => {
    const name = (await askText({ title: "Save these colours", label: "Name", defaultValue: "My colours", confirmLabel: "Save colours" }))?.trim();
    if (!name) return;
    const list = editableSchemes(designRef.current), id = newSchemeId(list), { id: _own, ...full } = ownScheme(colours)!;
    change(d => use(writeSchemes(d, [...list, { ...full, id, name }]), id), { label: `Save colours: ${name}` });
    say("ok", `“${name}” is now under Colours on every part.`, undoAction());
  };
  // ── Studio Health (3.3): audit the page the preview rendered ─────────────────────────────────
  /** Slugs that exist, so Health can spot links to missing books, pages and collections. */
  const healthKnown = () => ({
      books: new Set(books.flatMap((b: any) => [b.slug, b.id].filter(Boolean).map(String))),
      // Published custom pages, plus the shop policy pages (/page/policy-<key>; the footer only links the written ones).
      pages: new Set([
        ...pages.filter((p: any) => p.status === "published" || !p.status).map((p: any) => String(p.slug)),
        ...POLICY_KEYS.map(policySlug),
      ]),
      ...(Array.isArray(design.categories) && design.categories.length
        ? { collections: new Set(["publications", ...categoryOptions(design.categories).map(o => slugify(o.value))]) } : {}),
  });
  const runHealth = (): HealthFinding[] | null => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc?.body || !doc.defaultView) return null;
    try { return auditDocument(doc, doc.defaultView, { device, base: import.meta.env.BASE_URL, known: healthKnown() }); }
    catch (err) { console.warn("[Studio] health check failed", err); return null; }
  };
  /** Opens a section wherever it lives (a page or a shared group), as clicking it in the preview does. */
  const openSectionAnywhere = (sectionId: string) => {
    const owner = findSectionOwner(designRef.current, sectionId);
    if (!owner || isPart(owner.section)) return false;
    setQuickFor(null);
    if (isGroupSurface(owner.surface)) { setShowGlobal(true); setGlobalGroup(owner.surface); }
    else if (templates.some(t => t.id === owner.surface)) { setShowGlobal(false); setTemplateId(owner.surface); }
    else return false;
    setLeftTab("sections"); setSelectedElement(null); setSelectedId(sectionId); setBlockId(null); setMobilePanel("settings");
    postPreview({ type: "HIGHLIGHT_SECTION", instanceId: sectionId, blockId: null, scroll: true });
    return true;
  };
  const showFinding = (f: HealthFinding) => {
    const el = f.element as HTMLElement | null | undefined;
    if (!el || !el.isConnected) { say("err", "That part isn't on the page any more. Choose Check again."); return; }
    setChecksOpen(false);
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const previous = el.style.outline, offset = el.style.outlineOffset;
    el.style.outline = "3px solid #e8402a"; el.style.outlineOffset = "2px";
    setTimeout(() => { el.style.outline = previous; el.style.outlineOffset = offset; }, 2400);
    say("ok", `Showing: ${f.title}`, { label: "Back to Health", run: openHealth });
  };
  const fixFinding = (f: HealthFinding | SiteFinding) => {
    if (!f.owner) return;
    setChecksOpen(false);
    if (f.owner.sectionId && openSectionAnywhere(f.owner.sectionId)) return;
    openElement({ key: f.owner.key, label: f.owner.label || "This part", target: f.owner.target, region: f.owner.region || undefined }, true);
  };
  const showNewProblem = (p: NewProblem) => {
    setConfirmAction(null);
    if (p.on.length === 1) setDevice(p.on[0] === "phone" ? "mobile" : "desktop");
    setShowGlobal(false); setTemplateId(p.page.id);
    if (p.finding.owner) fixFinding(p.finding); else openParts();
  };
  // Studio Health lives in the Workbench on larger screens and in its dialog on phones (no room for a dock there).
  const openHealth = () => {
    if (narrow) { setChecksOpen(true); return; }
    setWorkbench({ open: true, tab: "health" });
    setHealthRun(n => n + 1);
  };
  const openWorkbench = (tab: WorkbenchTab) => {
    if (narrow) { if (tab === "health") setChecksOpen(true); else say("ok", "The Workbench is shown on tablets and computers. Studio Health is in Theme actions."); return; }
    setWorkbench({ open: true, tab });
    if (tab === "health") setHealthRun(n => n + 1);
  };
  // ── Check every page (3.0 phase 7): each kind of shop page in a hidden preview, using the unsaved draft ──
  const siteHistoryStore = siteHistoryKey(import.meta.env.BASE_URL, auth.currentUser?.uid || "local-preview");
  const [siteHistory] = useState(() => loadSiteHistory(siteHistoryStore));
  const previewHref = (path: string) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}${path.includes("?") ? "&" : "?"}preview=true`;
  const site = useSiteHealth({
    routes: () => healthRoutes({ design: designRef.current, books, pages, policies: settings?.policies, collections: previewCollections }),
    snapshot: () => { try { return buildPreviewState(settings, designRef.current, withDraftPage(pages, draftPage), books); } catch { return null; } },
    urlFor: previewHref, device, width: canvasWidth,
    options: () => ({ base: import.meta.env.BASE_URL, known: healthKnown() }),
    history: siteHistory, onHistory: h => saveSiteHistory(siteHistoryStore, h),
  });
  // After "Open this page", check the page again once the canvas has loaded it (and open a part waiting for it).
  const afterOpenRef = useRef<{ element?: ElementRef } | null>(null);
  useEffect(() => {
    if (previewStatus !== "ready" || !afterOpenRef.current) return;
    const pending = afterOpenRef.current; afterOpenRef.current = null;
    const t = setTimeout(() => { setHealthRun(n => n + 1); if (pending.element) openElement(pending.element, true); }, 900);
    return () => clearTimeout(t);
  }, [previewStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Shows a checked page on the canvas; false (and a new tab) when Studio has no template for it (policy pages). */
  const openHealthPage = (r: HealthRoute, then?: ElementRef) => {
    const d = designRef.current;
    const route = previewRoute(previewHref(r.path), import.meta.env.BASE_URL, { showHero: d?.showHero !== false });
    if (!route) { window.open(previewHref(r.path), "_blank"); return false; }
    // A category opens in the layout it was checked in (its own alternate, as shoppers see it).
    let templateId = route.templateId;
    if (route.collection && templateId === "collectionPage") templateId = layoutOfCategory(d, route.collection);
    if (!templates.some(t => t.id === templateId)) { window.open(previewHref(r.path), "_blank"); return false; }
    // Already on the canvas: nothing will reload, so act now (never leave a pending action for some later page).
    const here = !showGlobal && template.id === templateId && (!route.product || route.product === productSlug) && (!route.collection || route.collection === collectionSlug);
    if (here) { afterOpenRef.current = null; if (then) openElement(then, true); else setHealthRun(n => n + 1); setMobilePanel("preview"); return true; }
    afterOpenRef.current = { element: then };
    setShowGlobal(false); setSelectedId(null); setBlockId(null); setSelectedElement(null);
    setTemplateId(templateId);
    if (route.product) setProductSlug(route.product);
    if (route.collection) setCollectionSlug(route.collection);
    setMobilePanel("preview");
    return true;
  };
  // A part found on another page: a section opens wherever it lives; a built-in part needs its page on the canvas first.
  const fixSiteFinding = (f: SiteFinding, route?: HealthRoute) => {
    if (!f.owner) return;
    if (f.owner.sectionId && findSectionOwner(designRef.current, f.owner.sectionId)) { fixFinding(f); return; }
    const el: ElementRef = { key: f.owner.key, label: f.owner.label || "This part", target: f.owner.target, region: f.owner.region || undefined };
    setChecksOpen(false);
    if (route) openHealthPage(route, el); else openElement(el, true);
  };
  const runSiteHealth = () => { openHealth(); void site.start(); };
  const sitePanel = <SiteHealthPanel site={site} onOpenPage={r => { setChecksOpen(false); return openHealthPage(r); }} onFix={fixSiteFinding} />;
  // After a publish, the live design is what Health should describe: check again if its tab is showing.
  const publishedRef = useRef(published);
  useEffect(() => {
    if (publishedRef.current === published) return;
    publishedRef.current = published;
    setPublishedNow(true);
    if (workbench.open && workbench.tab === "health") setHealthRun(n => n + 1);
  }, [published]); // eslint-disable-line react-hooks/exhaustive-deps
  // The Publish confirmation says how the page in the preview checks out.
  // null = not checked yet ("Checking the page…"); "failed" = the preview couldn't be checked.
  const [publishHealthState, setPublishHealthState] = useState<ReturnType<typeof summarise> | "failed" | null>(null);
  const publishHealth = publishHealthState === "failed" ? null : publishHealthState;
  useEffect(() => {
    if (confirmAction !== "publish") { setPublishHealthState(null); return; }
    const found = runHealth();
    setPublishHealthState(found ? summarise(found) : previewStatus === "loading" ? null : "failed");
  }, [confirmAction, previewStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  const openStructureItem = (item: StructureItem) =>
    openElement({ key: item.key, label: item.label, target: item.target, region: item.region || undefined }, true);
  const closeElement = () => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setMobilePanel("preview"); };
  // "Open in Theme settings" from the element inspector: the region's own controls, else its style category.
  const openElementInTheme = (el: ElementRef) => {
    const region = el.region && REGION_GROUPS.flatMap(g => g.regions).find(r => r.id === el.region);
    if (region) { openRegion(region.id, region.label, undefined, el); return; }
    const target = primaryTarget(el.target);
    if (target) openTarget(target, el.label, true);
  };
  const regionToggleState = (id: string) => {
    const region = REGION_GROUPS.flatMap(g => g.regions).find(r => r.id === id);
    if (!region) return null;
    const values = { ...design.regions, ...(design[template.id]?.regions || {}) };
    return { visible: regionValue(values, id, "Visible", device) !== false, required: Boolean(region.required) };
  };
  // Hides or shows a built-in part at the size being previewed, on every page (Undo restores it).
  const toggleRegion = (id: string, visible: boolean) => {
    const label = REGION_GROUPS.flatMap(g => g.regions).find(r => r.id === id)?.label || id;
    change(d => applyGlobalStyle(d, `regions.${regionKey(id, "Visible", device)}`, visible ? undefined : false, surfaceIds),
      { label: `${visible ? "Show" : "Hide"} ${label} on ${REGION_DEVICE_LABELS[device].toLowerCase()}` });
  };
  const renameSection = async (id: string) => {
    const section = sections.find(x => x.id === id); if (!section) return;
    const name = await askText({ title: "Rename section", label: "Name shown in Studio (shoppers never see it). Leave empty to use the section type.", defaultValue: section.label || "", confirmLabel: "Rename" });
    if (name === null) return;
    const label = name.trim().slice(0, 80);
    setList(list => list.map(x => {
      if (x.id !== id) return x;
      const { label: _old, ...rest } = x;
      return label ? { ...rest, label } : rest;
    }), { label: label ? `Rename section to ${label}` : "Clear section name" });
  };
  // Theme settings › "Show on page": open the page where a category's part appears, then select that
  // part in the inspector once the preview has reported its structure (opening a pop-over if needed).
  // Scans keep arriving while the page loads, so it waits up to 8s; if the part never shows (switched
  // off, or it needs content first) the category's own settings open instead of a dead end.
  const pendingShow = useRef<null | { group: string; overlayOpened: boolean; until: number; timer: number }>(null);
  const categoryTitle = (id: string) => EXTRA_STYLE_CATEGORIES[id]?.title || STYLE_GROUPS.find(g => g.id === id)?.title || id;
  const showOnPage = (groupId: string) => {
    const where = CATEGORY_PAGES[groupId]; if (!where) return;
    if (pendingShow.current) window.clearTimeout(pendingShow.current.timer);
    const request = { group: groupId, overlayOpened: false, until: Date.now() + 8000, timer: 0 };
    request.timer = window.setTimeout(() => {
      if (pendingShow.current !== request) return;
      pendingShow.current = null;
      toSettings("style"); setStyleCategory(groupId);
      say("warn", `${categoryTitle(groupId)} isn't showing on this page right now — it may be switched off or need content first. Its settings are open instead.`);
    }, 8000);
    pendingShow.current = request;
    setStyleCategory(null); setStyleFocus(null); setSelectedId(null); setBlockId(null); setShowGlobal(false);
    setLeftTab("sections"); setMobilePanel("preview");
    // Already on a custom page counts as "a custom page"; otherwise switch, which reloads the preview.
    const next = where.template === "page" && template.id.startsWith("page:") ? template.id : where.template;
    if (next && next !== template.id) setTemplateId(next);
    else postPreview({ type: "SCAN_STRUCTURE" });
  };
  useEffect(() => () => { if (pendingShow.current) window.clearTimeout(pendingShow.current.timer); }, []);
  // A rail click while "Show on the page" still waits for the part: the owner has moved on, so a late find
  // mustn't pull them back to that part.
  const cancelPendingShow = () => { if (!pendingShow.current) return; window.clearTimeout(pendingShow.current.timer); pendingShow.current = null; };
  useEffect(() => {
    const want = pendingShow.current; if (!want || !structure) return;
    const all = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...all(i.children)]);
    const found = all([...structure.header, ...structure.main, ...structure.footer, ...structure.overlay, ...structure.page])
      .find(i => i.target.split("|").includes(`style:${want.group}`));
    if (found) { window.clearTimeout(want.timer); pendingShow.current = null; openStructureItem(found); return; }
    const overlay = CATEGORY_PAGES[want.group]?.overlay;
    if (overlay && !want.overlayOpened) { want.overlayOpened = true; setMode("edit"); postPreview({ type: "OPEN_OVERLAY", overlay }); }
    // Otherwise keep waiting: the page may still be loading. The timer opens the settings if it never shows.
  }, [structure]); // eslint-disable-line react-hooks/exhaustive-deps
  // Editing the Pop-up group opens the pop-up in the preview (and closes it again on leaving).
  const editingPopup = showGlobal && globalGroup === "overlaySections";
  // Opening a Theme settings category for a pop-over (Cart drawer, Pop-up window) opens it in the preview too,
  // so its controls change something the owner can see; leaving the category closes it again.
  const categoryOverlay = leftTab === "style" && styleCategory ? CATEGORY_PAGES[styleCategory]?.overlay : undefined;
  useEffect(() => {
    if (previewStatus !== "ready") return;
    if (editingPopup) { postPreview({ type: "OPEN_OVERLAY", overlay: "popup" }); return; }
    if (categoryOverlay) { postPreview({ type: "OPEN_OVERLAY", overlay: categoryOverlay }); return; }
    postPreview({ type: "OPEN_OVERLAY", overlay: "close" });
  }, [editingPopup, categoryOverlay, previewStatus, previewUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  /** New screen: what was right-clicked on the page, while its menu is open. */
  const [pageMenu, setPageMenu] = useState<PageMenuSpot | null>(null);
  const closePageMenu = useCallback(() => setPageMenu(null), []);
  /** Does what the same message from the page would do (the right-click menu's own choices). */
  const fromPageRef = useRef<(d: any) => void>(() => {});
  /** New screen, on a phone: a list of choices opened from the tools under the page. */
  const [phoneSheet, setPhoneSheet] = useState<{ title: string; items: PageMenuItem[]; across?: 2 | 4 | 5 } | null>(null);
  const closePhoneSheet = useCallback(() => setPhoneSheet(null), []);
  /**
   * Something clicked on the page: its settings open beside it. In the old screen a small box of quick choices opens there
   * first. On a phone its tools come up under the page (StudioPhoneBar.tsx), and `settings` is asked for from there.
   */
  const openPicked = (key: string, settings = false) => {
    if (freshRef.current) { setAdding(null); setBlockPicker(null); setBrandKit(false); setInspectorTab(undefined); }
    setQuickFor(freshRef.current ? null : key); setMobilePanel(freshRef.current && (settings || !narrowRef.current) ? "settings" : "preview");
  };
  /** The page waits for typing to end before it redraws, so the look of the words being typed in is sent on its own. */
  const wordHomeRef = useRef<WordHome | null>(null);
  const [wordColour, setWordColour] = useState<{ home: WordHome; label: string; value: string; at: WordsAt; nonce: number } | null>(null);
  const closeWordColour = useCallback(() => setWordColour(null), []);
  const wordLook = (home: WordHome, patch: WordPatch, coalesce: string) => {
    wordHomeRef.current = home;
    change(d => writeWordLook(d, home, patch, { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey }), { label: "Change how words look", coalesce, session: true });
  };
  useEffect(() => {
    const css = wordHomeRef.current && inlineEditingRef.current && wordLookCss(design, wordHomeRef.current, templateIdRef.current);
    if (css) postPreview({ type: "WORD_STYLE_CSS", ...css });
  }, [design]);
  // preview → editor messages
  useEffect(() => {
    const h = (e: MessageEvent) => { if (e.origin === window.location.origin && e.source === iframeRef.current?.contentWindow && e.data) fromPage(e.data); };
    const fromPage = (d: any) => {
      if (d.type === "CONTEXT_MENU" && Number.isFinite(d.x) && Number.isFinite(d.y)) {
        const frame = iframeRef.current, box = frame?.getBoundingClientRect(); if (!frame || !box) return;
        const k = box.width / (frame.clientWidth || box.width);
        setPageMenu({ at: { x: box.left + d.x * k, y: box.top + d.y * k }, sectionId: typeof d.sectionId === "string" ? d.sectionId : null, blockId: typeof d.blockId === "string" ? d.blockId : null,
          element: d.element && typeof d.element.key === "string" ? elementFrom(d.element) : null, raw: d.element, words: Boolean(d.words), photo: typeof d.photo === "string" ? d.photo : "" });
        return;
      }
      if (d.type === "PREVIEW_ERROR") say("err", `The preview hit an error: ${String(d.message).slice(0, 200)}`);
      if (d.type === "PREVIEW_READY") { setPreviewStatus("ready"); turnInFrame(iframeRef.current?.contentWindow, previewUrlRef.current); sendPreviewState(); if (sampleRef.current) postPreview({ type: "PRODUCT_SAMPLE", sample: sampleRef.current }); sendCopyMap(); highlight(selectedId); iframeRef.current?.contentWindow?.postMessage({ type: "STUDIO_MODE", mode, clickOpens: freshRef.current }, window.location.origin); }
      if (d.type === "STUDIO_ROUTE" && typeof d.href === "string") {
        const route = previewRoute(d.href, import.meta.env.BASE_URL, {
          showHero: designRef.current?.showHero !== false,
          bookTemplate: slug => bookTemplateSurface(designRef.current, booksRef.current.find(b => b.slug === slug || b.id === slug)),
        });
        // The preview reports its page on every load. The page Studio itself asked for is not a page change
        // (it keeps a chosen Home / Custom pages template); anything else (a link, a full-page load) is followed.
        const asked = samePreviewPage(d.href, previewUrlRef.current);
        // Only a real page change resets the selection: the preview also reports its route when it
        // finishes loading, which can arrive after the owner has already selected something.
        if (route && !asked && templates.some(t => t.id === route.templateId) && route.templateId !== templateIdRef.current) { setTemplateId(route.templateId); setShowGlobal(false); setSelectedId(null); setBlockId(null); }
        if (route?.templateId === "cartPage" && !asked) { setAfter(("after" in route && route.after) || null); setTrouble(("trouble" in route && route.trouble) || null); }
        if (route?.product) setProductSlug(route.product);
        if (route?.collection) setCollectionSlug(route.collection);
        sendPreviewState();
      }
      if (d.type === "KEY_COMMAND" && typeof d.key === "string") {
        const action = resolveShortcut({ key: d.key, ctrl: !!d.ctrl, meta: !!d.meta, shift: !!d.shift, alt: !!d.alt });
        if (action) shortcutRef.current(action);
        return;
      }
      if ((d.type === "STUDIO_ELEMENT" || d.type === "ELEMENT_INFO") && typeof d.key === "string") {
        const el = elementFrom(d);
        if (d.type === "STUDIO_ELEMENT") { setPartOpenAt(null); setSelectedId(null); setBlockId(null); setSelectedElement(el); setLeftTab("sections"); openPicked(`el:${el.key}`, d.settings === true); }
        else setSelectedElement(cur => cur?.key === el.key ? { ...cur, ...el, label: cur.label || el.label } : cur);
        return;
      }
      if (d.type === "STRUCTURE") { const nodes = readStructure(d.nodes); if (nodes) setStructure(buildPageStructure(nodes)); return; }
      if (d.type === "LINK_BLOCKED") {
        if (linkHintShown.current) return;
        linkHintShown.current = true;
        try { if (localStorage.getItem("lm:studio-mode-hint")) return; localStorage.setItem("lm:studio-mode-hint", "1"); } catch { /* private window: hint shows once per visit */ }
        // The new screen answers the click by opening what was clicked, so it needs no explaining.
        if (!freshRef.current) setLinkHint(true);
        return;
      }
      if (d.type === "SELECTION_RECT") { const r = d.rect; setSelectionRect(r && [r.top, r.left, r.width, r.height].every(Number.isFinite) ? r : null); return; }
      if (d.type === "NODE_HOVER") { setHoverKey(typeof d.key === "string" ? d.key : null); return; }
      if (d.type === "CANVAS_SELECT" && d.sectionId) canvasSelectionRef.current = {sectionId:d.sectionId,blockId:d.blockId || null};
      if (d.type === "SECTION_SELECT" && d.instanceId) {
        // Any section group (under the header, above the footer, pop-up) or page.
        const owner = findSectionOwner(designRef.current, d.instanceId);
        if (!owner) return;
        // The shop page's parts show on the home page too. Opening their settings goes to the shop page, which would take
        // the page away from under the words being typed: those stay, and the settings wait for the next click.
        if (inlineEditingRef.current && !isGroupSurface(owner.surface) && owner.surface !== templateIdRef.current) return;
        if (isGroupSurface(owner.surface)) { setShowGlobal(true); setGlobalGroup(owner.surface); }
        else if (templates.some(t => t.id === owner.surface)) { setShowGlobal(false); setTemplateId(owner.surface); }
        else return;
        setLeftTab("sections");
        setSelectedId(d.instanceId);
        setBlockId(typeof d.blockId === "string" ? d.blockId : null);
        setPickedSticker(typeof d.sticker === "string" ? { id: d.sticker, section: d.instanceId, nonce: Date.now() } : null);
        if (d.click) openPicked(`s:${d.instanceId}:${typeof d.blockId === "string" ? d.blockId : ""}`, d.settings === true);
        else { setQuickFor(null); setMobilePanel("settings"); }
      }
      if (d.type === "SECTION_MOVE" && d.sectionId && d.beforeId) {
        change(current => applyCanvasAction(current, d, getBlocksKey));
      }
      if (d.type === "BLOCK_MOVE_TO" && typeof d.fromSectionId === "string" && typeof d.toSectionId === "string" && typeof d.blockId === "string") {
        const result = moveBlockTo(designRef.current, { fromSectionId: d.fromSectionId, blockId: d.blockId, toSectionId: d.toSectionId, beforeId: typeof d.beforeId === "string" ? d.beforeId : null }, getBlocksKey);
        if (result.error) say("err", result.error);
        else { change(() => result.design, { label: "Move block to another section" }); setSelectedId(d.toSectionId); setBlockId(d.blockId); }
      }
      if (d.type === "BLOCK_MOVE" && d.sectionId && d.blockId && d.beforeId) {
        change(current => applyCanvasAction(current, d, getBlocksKey));
      }
      if (d.type === "INSERT_AT" && typeof d.sectionId === "string") {
        // Canvas toolbar › + Section above / below: open Add section at that spot.
        const owner = findSectionOwner(designRef.current, d.sectionId);
        if (!owner) return;
        if (isGroupSurface(owner.surface)) { setShowGlobal(true); setGlobalGroup(owner.surface); }
        else if (templates.some(t => t.id === owner.surface)) { setShowGlobal(false); setTemplateId(owner.surface); }
        else return;
        const index = owner.sections.findIndex(sec => sec.id === d.sectionId);
        setLeftTab("sections"); setSelectedId(null); setBlockId(null);
        setAdding(d.position === "before" ? Math.max(0, index) : index + 1);
        setMobilePanel("outline");
        return;
      }
      if (d.type === "ADD_BLOCK" && d.sectionId) {
        // Canvas toolbar › + Block opens the block picker for that section (Block library 3.0).
        const owner = findSectionOwner(designRef.current, d.sectionId);
        const meta = owner && getSectionMeta(owner.section.type); if (!owner || !meta?.blockType) return;
        openBlockPickerRef.current(d.sectionId);
      }
      if (d.type === "CONTEXT_ACTION" && typeof d.sectionId === "string") {
        if (d.action === "copy-style") {
          const owner = findSectionOwner(designRef.current, d.sectionId);
          if (owner) {
            setCopiedStyle(Object.fromEntries(STYLE_KEYS.filter(k => owner.section.settings[k] !== undefined).map(k => [k, JSON.parse(JSON.stringify(owner.section.settings[k]))])));
            say("ok", "Style copied. Select another section and click Paste look.");
          }
          return;
        }
        if (d.action === "paste-style") {
          const copied = copiedStyleRef.current;
          if (!copied) return;
          change(current => updateSectionsById(current, [d.sectionId], sec => {
            const settings = { ...sec.settings };
            for (const k of STYLE_KEYS) delete settings[k];
            return { ...sec, settings: { ...settings, ...JSON.parse(JSON.stringify(copied)) } };
          }), { label: "Paste style" });
          say("ok", "Style pasted.", undoAction());
          return;
        }
        change(current => applyContextAction(current, d, getBlocksKey));
        if (d.action === "delete" || d.action === "hide") { canvasSelectionRef.current = null; highlight(null,false,null); setSelectedId(null); setBlockId(null); }
        if (d.action === "delete") say("warn", d.blockId ? "Block deleted." : "Section deleted.", undoAction());
      }
      if (d.type === "QUICK_SCHEME" && typeof d.sectionId === "string") {
        const schemeId = typeof d.schemeId === "string" && d.schemeId ? d.schemeId : undefined;
        change(current => {
          const owner = findSectionOwner(current, d.sectionId);
          if (!owner) return current;
          return writeSections(current, owner.surface, patchSectionSettings(owner.sections, d.sectionId, { colorSchemeId: schemeId }));
        }, { label: "Change section colour scheme" });
      }
      if (d.type === "QUICK_IMAGE" && typeof d.sectionId === "string") {
        setQuickFor(null);
        setLeftTab("sections");
        setSelectedId(d.sectionId);
        setBlockId(null);
        setMobilePanel("settings");
      }
      if (d.type === "CANVAS_IMAGE_DROP" && typeof d.sectionId === "string" && d.buffer) {
        const fileName = typeof d.name === "string" ? d.name : "image.png";
        const mime = typeof d.mimeType === "string" && d.mimeType ? d.mimeType : "image/png";
        const file = new File([d.buffer], fileName, { type: mime });
        uploadStudioImage(file).then((url) => {
          if (!url) return;
          change(current => {
            const owner = findSectionOwner(current, d.sectionId);
            if (!owner) return current;
            const imgField = getSectionFields(owner.section.type).find(f => f.kind === "image");
            const key = imgField?.key || "bgImageUrl";
            return writeSections(current, owner.surface, patchSectionSettings(owner.sections, d.sectionId, { [key]: url }));
          }, { label: "Replace section image" });
          say("ok", "Image uploaded and applied.", undoAction());
        }).catch(() => say("err", "Couldn't upload that image."));
      }
      if ((d.type === "SPACING_COMMIT" || d.type === "SPACING_RESET") && typeof d.sectionId === "string") {
        change(current => {
          const owner = findSectionOwner(current,d.sectionId); if (!owner) return current;
          const gapFields = getSectionFields(owner.section.type).filter(f => GAP_KEYS.includes(f.key));
          const allowed = [...PADDING_KEYS,...gapFields.map(f => f.key)];
          if(d.type === "SPACING_RESET") return allowed.reduce((dd,key)=>applySpacing(dd,{...d,key,value:null},allowed),current);
          const field = gapFields.find(f => f.key === d.key);
          if(field && (d.value < fieldBounds(field).min || d.value > fieldBounds(field).max)) return current;
          return applySpacing(current,d,allowed);
        });
      }
      if (d.type === "STICKER_PLACE" && typeof d.sectionId === "string" && typeof d.stickerId === "string" && Number.isFinite(d.x) && Number.isFinite(d.y)) {
        change(current => updateSectionsById(current, [d.sectionId], x => {
          const stickers = placeSticker(x.settings?.stickers, d.stickerId, d.x, d.y, d.phone === true);
          return stickers ? { ...x, settings: { ...x.settings, stickers } } : x;
        }), { label: d.phone === true ? "Move sticker on phones" : "Move sticker" });
      }
      if (d.type === "GRID_PLACE" && typeof d.sectionId === "string" && typeof d.blockId === "string") {
        change(current => applyGridMessage(current, d, getBlocksKey, updateSectionsById), { label: d.by ? (d.by.dw || d.by.dh ? "Resize block on grid" : "Nudge block on grid") : "Place block on grid" });
      }
      if (d.type === "TEXT_EDIT_START") { inlineEditingRef.current = true; setInlineEditing(typeof d.label === "string" ? d.label : "Text"); }
      if (d.type === "TEXT_EDIT_END") {
        inlineEditingRef.current = false; setInlineEditing(null);
        // Escape: this visit's typing goes as if it never happened, without leaving a step in Undo.
        if (d.cancelled && d.session) setHist(h => h.lastKey === `typing:${d.session}` && h.past.length ? { ...undo(h), future: [], futureLabels: [], lastKey: undefined } : h);
        const next = afterTypingRef.current; afterTypingRef.current = null;
        setTimeout(() => { sendPreviewRef.current(); next?.(); }, 0);
      }
      if (d.type === "INLINE_TEXT_COMMIT") {
        const schema = {
          sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey,
          copyKeys: COPY_SCHEMA.flatMap(g => g.fields.map(f => f.key)), styleKeys: INLINE_STYLE_KEYS,
          applyStyle: (dd: any, key: string, value: string) => applyGlobalStyle(dd, key, value, surfaceIds),
        };
        // The preview only sends changed text, so an unchanged draft means the edit was refused (the
        // part moved, or that field can't be typed here): say so instead of letting the words snap back.
        if (applyInlineText(designRef.current, d, schema) === designRef.current) say("err", "That text couldn't be changed in the preview. Click the part and edit it in its settings.");
        else change(current => applyInlineText(current, d, schema), { label: `Edit ${typeof d.label === "string" && d.label ? d.label : "words"}`, coalesce: `typing:${d.session}`, session: true });
      }
      if (d.type === "WORD_STYLE") { const home = readWordHome(d); if (home) wordLook(home, d.patch, `typing:${d.session}`); return; }
      if (d.type === "WORD_COLOUR") {
        const home = readWordHome(d), frame = iframeRef.current, box = frame?.getBoundingClientRect();
        if (!home || !frame || !box || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
        const k = box.width / (frame.clientWidth || box.width);
        setWordColour({ home, label: typeof d.label === "string" ? d.label : "words", value: typeof d.now === "string" && d.now ? d.now : "#111111", at: { left: box.left + d.x * k, top: box.top + d.y * k, right: box.left + Number(d.right) * k, bottom: box.top + Number(d.bottom) * k }, nonce: Date.now() });
        return;
      }
      if (d.type === "INLINE_TEXT_UNAVAILABLE") {
        setQuickFor(null);
        if (d.sectionId) {
          const owner = findSectionOwner(designRef.current, d.sectionId);
          if (owner) { setShowGlobal(isGroupSurface(owner.surface)); if (isGroupSurface(owner.surface)) setGlobalGroup(owner.surface); else setTemplateId(owner.surface); }
          setLeftTab("sections"); setSelectedId(d.sectionId); setBlockId(d.blockId || null); setMobilePanel("settings");
        } else if (d.kind === "copy") {
          const openWords = () => { const home = freshRef.current && COPY_SCHEMA.find(g => g.fields.some(f => f.key === d.key)); if (home) { setTextView("all"); setTextCategory(home.group); } setCopyFilter(home ? "" : d.key || ""); if (d.key) setFieldFocus({ key: String(d.key), nonce: Date.now() }); toSettings("text"); };
          openWords();
          say("warn", "This text is built from a template; open Text & labels to change it.", { label: "Open Text & labels", run: openWords });
          return;
        }
        say("ok", "Formatted or templated text opens in the inspector so its structure is preserved.");
      }

    };
    fromPageRef.current = fromPage;
    window.addEventListener("message", h);
    return () => window.removeEventListener("message", h);
  }, [templates, selectedId, sendPreviewState, sendCopyMap, highlight, change, mode]);

  const { busy, failed: saveFailed, lastSaved, liveSyncPaused, saveDraft, publish, discard, recovery, recover, dismissRecovery, conflict, resolveConflict, incoming, resolveIncoming } = useStudioPersistence({
    design, savedDraft, published, setSavedDraft, setPublished, onPersisted, workspace, media: mediaLib.items, savesItself: fresh,
    // Only after a change made here: opening Studio, or a page being written, never saves by itself.
    autoSave: fresh && !draftPage && confirmAction !== "publish" && (hist.past.length > 0 || hist.future.length > 0),
    reset: (next) => { setHist(initHistory(next)); setSelectedId(null); setBlockId(null); },
    restore: next => change(() => normalizeDesign(next, defaults)), say,
    normalize: next => normalizeDesign(next, defaults),
    readPublished,
  });
  // The status pill's hover text: what it means for the shop, and when this tab last saved.
  const statusTitle = [
    fresh && saveFailed && dirtyDraft ? "Your last change couldn't be saved just now. Studio keeps trying: leave this page open. Shoppers see no change."
      : fresh && dirtyDraft ? "Saving your changes in a moment. Only you can see them until you press Publish."
      : dirtyDraft ? "Your edits are only in this browser tab until you press Save draft. The shop is unchanged."
      : unpublished ? "Your draft is saved, but shoppers still see the older design until you press Publish."
      : "Shoppers see exactly this design.",
    lastSaved ? `${lastSaved.kind === "publish" ? "Published" : "Draft saved"} at ${new Date(lastSaved.at).toLocaleTimeString()}.` : "",
  ].filter(Boolean).join(" ");
  // Set when reading the live design fails: the Publish list is then compared with an older copy.
  const [liveCheckFailed, setLiveCheckFailed] = useState(false);
  const publishNow = () => {
    const label = releaseLabel.trim(), snap = design;
    setConfirmAction(null); publish();
    if (label) { setReleaseLabel(""); void adminApi.saveThemeCheckpoint?.(label, snap).catch(() => {}); }
  };
  /** Plan changes on the new screen, over the page; Schedule publishing on the old one. */
  const openSchedule = (themeId: string | null, plan = false) => {
    if (fresh) { setPagesOpen(false); closePanel(); void refreshPublished(() => true); }
    setSchedule({ themeId, plan });
  };
  const refreshPublished = (alive: () => boolean) => readPublished().then(
    fresh => { if (alive()) { setLiveCheckFailed(false); setPublished((prev: any) => (designEqual(prev, fresh) ? prev : fresh)); } },
    () => { if (alive()) setLiveCheckFailed(true); });
  // Studio opened from a long-lived admin session: what is live may have changed (a scheduled go-live) since the page loaded.
  useEffect(() => {
    let alive = true;
    void refreshPublished(() => alive);
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The Publish / Discard questions compare against what is live right now, not what was live when Studio opened.
  useEffect(() => {
    if (!confirmAction) return;
    let alive = true;
    void refreshPublished(() => alive);
    return () => { alive = false; };
  }, [confirmAction]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirtyRef = useRef(dirtyDraft); dirtyRef.current = dirtyDraft;
  /** New screen: the last change is kept first; it only asks when that change could not be saved. */
  const leaveSaved = async (then: () => void) => {
    if (pageBusy) { say("err", "Wait for the page save to finish before leaving Studio."); return; }
    if (draftPage && !await askConfirm({ title: "Leave without saving this page?", message: "The page you are writing isn't saved yet. Everything else is kept as your draft.", confirmLabel: "Leave Studio" })) return;
    if (dirtyRef.current) {
      const result = await saveDraft();
      if (result === "conflict") return;
      if (result === "failed" && !await askConfirm({ title: "Your last changes aren't saved", message: "They couldn't be saved just now. They stay on this device, and you can pick them up again when you come back.", confirmLabel: "Leave anyway" })) return;
    }
    then();
  };
  const leaving = (then: () => void) => {
    if (fresh) { void leaveSaved(then); return; }
    if (inlineEditingRef.current) { say("err", "Finish or cancel the preview text edit before leaving Studio."); return; }
    if (pageBusy) { say("err", "Wait for the page save to finish before leaving Studio."); return; }
    if (dirtyDraft || draftPage) {
      void askConfirm({ title: "Leave without saving?", message: "You have unsaved edits. They stay recoverable on this device, but they are not saved as your draft.", confirmLabel: "Leave Studio" })
        .then(ok => { if (ok) then(); });
      return;
    }
    then();
  };
  const exit = () => leaving(onExit);

  // warn on tab close, keyboard shortcuts
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => { if (dirtyDraft || draftPage || pageBusy || inlineEditingRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirtyDraft, draftPage, pageBusy]);
  // One keyboard listener for the whole editor; the latest handlers are read through a ref, so it
  // is registered once. The preview forwards its key presses here too (KEY_COMMAND).
  // `forPanel`: a command that names the panel's section itself (Find › current selection), not a keyboard shortcut.
  // Clicking the tab you are already on keeps what you selected; changing tabs clears it and remembers each tab's scroll.
  const selectRail = (id: LeftTab) => {
    cancelPendingShow();
    const settingsTab = id === "style" || id === "text";
    if (fresh) {
      if (id !== leftTab) restoreScrollFor.current = id;
      setMode("edit"); setListReturn(false); setQuickFor(null); setStyleFocus(null); setAdding(null); setBlockPicker(null); setBrandKit(false);
      if (settingsTab) { toSettings(id); return; }
      setLeftTab(id); letGo(); setMobilePanel("outline");
      return;
    }
    // Settings opened from the page list show Layout as the active tab: Theme or Text opens its own home.
    if (!settingsTab) setListReturn(false);
    if (listReturn && settingsTab && !narrow) { setStyleFocus(null); setStyleCategory(null); setTextCategory(null); toSettings(id); return; }
    // Clicking the tab already open keeps the selection; on Theme settings it still leaves an element's focus card.
    if (id === leftTab) {
      setStyleFocus(null);
      // From Theme settings the page list stays on the left, so a section or part may have been picked since:
      // clicking the tab again brings its settings back.
      if (settingsTab && (selectedId || selectedElement)) toSettings(id);
      else if (!settingsTab && !narrow && (selectedId || selectedElement)) {
        // The side panel is showing that part's settings: the tab again goes back to the page list.
        setSelectedId(null); setBlockId(null); closeElement();
      }
      else setMobilePanel(settingsTab ? "settings" : "outline");
      return;
    }
    restoreScrollFor.current = id;
    setStyleFocus(null);
    // Theme settings and Text & labels open in the inspector, beside the page list.
    if (settingsTab) { toSettings(id); return; }
    setMobilePanel("outline");
    setLeftTab(id); setSelectedId(null); setBlockId(null); setSelectedElement(null);
  };
  /** Moves the selected section one place on its page (shortcut and the inspector's Move up / Move down). */
  const moveSelectedSection = (direction: -1 | 1) => {
    if (!selected) return;
    const index = sections.findIndex(x => x.id === selected.id), to = index + direction;
    if (index < 0 || to < 0 || to >= sections.length) return;
    setList(l => moveSection(l, index, to), { label: `Move ${sectionTitle(selected).label} ${direction < 0 ? "up" : "down"}` });
  };
  // ── The new screen's panel: only what was picked or opened, then it goes ──
  /** Lets go of whatever is picked, here and in the preview. */
  const letGo = () => {
    setSelectedId(null); setBlockId(null);
    if (selectedElement) { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); }
  };
  const closePanel = () => {
    cancelPendingShow();
    setAdding(null); setBlockPicker(null); setBrandKit(false); setStyleFocus(null); setInspectorReturn(null); letGo();
    setLeftTab("sections"); setMobilePanel("preview");
  };
  /** Parts, Add and Look; pressing the one that is open closes it. */
  const openParts = () => { if (openNow === "parts") closePanel(); else selectRail("sections"); };
  const openAdd = () => {
    if (openNow === "add") { closePanel(); return; }
    const at = selected ? sections.findIndex(x => x.id === selected.id) : -1;
    closePanel(); setAdding(at < 0 ? endAt : at + 1);
  };
  const openLook = () => {
    if (openNow === "look") { closePanel(); return; }
    setStyleCategory(null); setStyleSearch(""); selectRail("style");
  };
  /** The new screen and the old one, both on the same draft. */
  const switchScreen = async (next: "new" | "old") => {
    // The page being written lives in the Pages panel, which the other screen builds afresh.
    if (pageBusy) { say("err", "Wait for the page save to finish before changing designer."); return; }
    if (draftPage && !await askConfirm({ title: "Change designer without saving this page?", message: "The page you are writing isn't saved yet. Go back to Pages and save it to keep it. Everything else is kept as your draft.", confirmLabel: "Change without saving" })) return;
    PANEL_STORAGE.setItem(SCREEN_KEY, next);
    closePanel(); setMode("edit"); setViewTools(false); setPreviewStatus("loading"); setScreen(next);
  };
  const saveNow = () => {
    if (!dirtyDraft) say("ok", fresh ? "Everything is already saved as your draft." : "No unsaved changes to save.");
    else if (busy !== null && !fresh) say("err", "Still saving — try again in a moment.");
    else void saveDraft();
  };
  const runShortcut = (action: ShortcutAction, forPanel = false) => {
    if (busy === "discard") return;
    if (fresh && inlineEditingRef.current && action === "save") { afterTyping(() => shortcutRef.current("save")); return; }
    if (inlineEditingRef.current && ["save", "undo", "redo", "delete", "duplicate", "moveUp", "moveDown"].includes(action)) {
      if (action === "save") say("err", "Finish the text edit first: press Done (or Escape to cancel), then save.");
      return;
    }
    // A plain-text click outlines a section in the preview without opening it in the panel; the section
    // shortcuts act on the panel's section, so refuse them while the outline is on a different one.
    const outlined = canvasSelectionRef.current?.sectionId;
    if (!forPanel && outlined && outlined !== selected?.id && ["delete", "duplicate", "moveUp", "moveDown"].includes(action)) {
      say("err", "The section outlined in the preview isn't the one open in the panel. Click Edit on it first.");
      return;
    }
    const index = selected ? sections.findIndex(x => x.id === selected.id) : -1;
    switch (action) {
      case "find": setFindOpen(true); break;
      case "save":
        if (leftTab === "pages") break;
        saveNow();
        break;
      case "undo": stepHistory("undo"); break;
      case "redo": stepHistory("redo"); break;
      case "help": setShortcutsOpen(true); break;
      case "back": goBackPlace(); break;
      case "desktop": case "tablet": case "mobile": setDevice(action); break;
      case "toggleMode": setMode(m => m === "edit" ? "browse" : "edit"); break;
      case "realSize": setZoom(z => z === "fit" ? 100 : "fit"); break;
      case "focus": if (fresh) { if (panelOpen) closePanel(); else selectRail("sections"); } else if (!narrow) toggleFocus(); break;
      case "workbench":
        if (narrow) openHealth();
        else if (workbench.open) setWorkbench(w => ({ ...w, open: false }));
        else openWorkbench(workbench.tab);
        break;
      case "addSection": if (fresh) openAdd(); else { selectRail("sections"); setAdding(endAt); } break;
      case "prevSection": case "nextSection": {
        const step = action === "nextSection" ? 1 : -1;
        let to = index < 0 ? (step > 0 ? 0 : sections.length - 1) : index + step;
        while (sections[to] && isPart(sections[to])) to += step;
        if (sections[to]) openSectionAnywhere(sections[to].id);
        break;
      }
      case "deselect": if (fresh) { if (mode === "browse") setMode("edit"); else closePanel(); } else if (selectedId) { setSelectedId(null); setBlockId(null); } else if (selectedElement) closeElement(); break;
      case "delete": if (selected && !blockId) delSection(selected.id); break;
      case "duplicate": if (selected) dupSection(selected.id); break;
      case "moveUp": case "moveDown": moveSelectedSection(action === "moveUp" ? -1 : 1); break;
      default:
        if (action.startsWith("go:")) selectRail(action.slice(3) as LeftTab);
    }
  };
  const goPendingRef = useRef(0);
  const shortcutRef = useRef(runShortcut);
  shortcutRef.current = runShortcut;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = /input|textarea|select/i.test(el?.tagName || "") || !!el?.isContentEditable;
      const onControl = !!el?.closest?.("button, a[href], [role=button], [role=tab], [role=menuitem]");
      const dialogOpen = !!document.querySelector("[role=dialog][aria-modal=true], .rp-dialog-root [role=dialog]");
      // "G then a letter" opens a workspace; the second key must follow within GO_SEQUENCE_MS.
      const pendingGo = goPendingRef.current && Date.now() - goPendingRef.current < GO_SEQUENCE_MS;
      goPendingRef.current = 0;
      if (pendingGo && !typing && !dialogOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const go = resolveGoKey(e.key);
        if (go) { e.preventDefault(); shortcutRef.current(go); return; }
      }
      const action = resolveShortcut({ key: e.key, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey, alt: e.altKey, typing, dialogOpen, onControl });
      if (!action) return;
      e.preventDefault();
      if (action === "goPrefix") { goPendingRef.current = Date.now(); return; }
      shortcutRef.current(action);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // ── section actions ──
  const finishedChoices = useMemo(() => finishedPagesFor(pages), [pages]);
  /** The page as it would arrive, drawn by the shop in the draft's look. */
  const finishedPicture = async (choice: FinishedPage, wanted: () => boolean) => {
    const { page, parts } = finishedPage(choice, photosRef.current, pages);
    return camera().page(previewAddress(`/page/${page.slug}`), buildPreviewState(settings, writeSections(designRef.current, `page:${page.slug}`, parts), [...pages, page], books), wanted);
  };
  const addFinishedPage = async (choice: FinishedPage) => {
    const { page, parts } = finishedPage(choice, photosRef.current, pages);
    let made: any;
    try { made = await adminApi.createPage(page); }
    catch { say("err", "The page couldn't be added. Check your connection and try again."); return; }
    setPages(prev => [...prev, made]);
    change(d => writeSections(d, `page:${made.slug}`, parts), { label: `Add the ${choice.label} page` });
    setPagesOpen(false); closePanel();
    showPageInPreview(made.slug);
    say("ok", `Your ${choice.label} page is ready. Click any words to make them yours.`);
  };
  /** The page on screen while shoppers can't see it. */
  const hiddenPage = fresh && !showGlobal && template.pageSlug ? pages.find((x: any) => x.slug === template.pageSlug && x.status === "draft") : undefined;
  const putPageOnline = async (page: any) => {
    const left = samplesLeft(page, getSections(designRef.current, target));
    const waiting = !sameDesign(designRef.current[`page:${page.slug}`], published?.[`page:${page.slug}`]);
    const ok = await askConfirm({ title: `Put “${page.title}” online?`, confirmLabel: "Put it online", safe: true,
      message: `${left ? `Read it through first: ${left === 1 ? "1 place still says" : `${left} places still say`} what to write. ` : ""}Shoppers can open the page straight away.${waiting ? " Its design goes online when you publish." : ""}` });
    if (!ok) return;
    try { await adminApi.updatePage(page.id, { title: page.title, slug: page.slug, status: "published" }); }
    catch { say("err", "The page couldn't be put online. Check your connection and try again."); return; }
    setPages(prev => prev.map((x: any) => x.id === page.id ? { ...x, status: "published" } : x));
    say("ok", `“${page.title}” is online.`, waiting ? { label: "Publish its design", run: () => setConfirmAction("publish") } : undefined);
  };
  const addSection = (type: string) => {
    const meta = getSectionMeta(partType(type));
    const s = readySection(type, photosRef.current);
    const at = adding ?? endAt;
    setList((l) => keepPageText(insertSection(l, s, at)), { label: `Add ${meta?.label || "section"}` });
    setSelectedId(s.id);
    setAdding(null);
    setBlockId(null);
    setMobilePanel("settings");
    setTimeout(() => highlight(s.id, true), 400);
  };
  const applyRecipe = (recipeId: string) => {
    const recipe = BOOKSTORE_RECIPES.find(r => r.id === recipeId);
    const built = buildRecipeSections(recipeId, (type) => {
      const meta = getSectionMeta(type);
      return meta ? makeSection(type, meta.defaults || {}) : null;
    });
    if (!built.length) return;
    setList(() => keepPageText(built), { label: `Apply recipe: ${recipe?.label || recipeId}` });
    setSelectedId(built[0].id);
    setBlockId(null);
    say("ok", `Added ${built.length} sections from “${recipe?.label || recipeId}”.`, undoAction());
  };
  /** Add section › Draft with AI › Add to page: the drafted section, as one undoable change. */
  const addDraftedSection = (drafted: Section) => {
    const s = { ...drafted, id: newId() };
    const at = adding ?? endAt;
    setList((l) => insertSection(l, s, at), { label: `Add ${getSectionMeta(s.type)?.label || "section"} drafted with AI` });
    say("ok", "Added the section the AI drafted. Check its words before publishing.", undoAction());
    setSelectedId(s.id); setAdding(null); setBlockId(null); setMobilePanel("settings");
    setTimeout(() => highlight(s.id, true), 400);
  };
  const dupSection = (id: string) => {
    const r = duplicateSection(sections, id);
    setList(() => r.list, { label: "Duplicate section" });
    if (r.newId) { setSelectedId(r.newId); setBlockId(null); }
  };
  // Deleting is instant and undoable (toast › Undo, or Ctrl/Cmd+Z) — no confirmation pop-up.
  const delSection = (id: string) => {
    const gone = sections.find(x => x.id === id);
    setList((l) => removeSection(l, id), { label: `Delete ${gone ? sectionTitle(gone).label : "section"}` });
    if (selectedId === id) { setSelectedId(null); setBlockId(null); }
    say("warn", `Deleted ${gone ? sectionTitle(gone).label : "the section"}.`, undoAction());
  };
  // Block library 3.0: Add block (the picker), Copy block and Paste copied block. Each add is one named, undoable change.
  const openBlockPicker = (sectionId: string) => {
    setAdding(null); setLeftTab("sections"); setSelectedId(sectionId); setBlockId(null); setMobilePanel("outline"); setBlockPicker(sectionId);
  };
  const openBlockPickerRef = useRef(openBlockPicker); openBlockPickerRef.current = openBlockPicker;
  const pickerOwner = blockPicker ? findSectionOwner(design, blockPicker) : null;
  useEffect(() => { if (blockPicker && !pickerOwner) setBlockPicker(null); }, [blockPicker, pickerOwner]);
  // The picker belongs to one section on Page layout: leaving either closes it (and takes its try-on block off the page).
  useEffect(() => { if (blockPicker && (leftTab !== "sections" || selectedId !== blockPicker)) setBlockPicker(null); }, [leftTab, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  const insertBlockInto = (sectionId: string, block: any, afterId: string | null, label: string) => {
    const owner = findSectionOwner(designRef.current, sectionId); if (!owner) return;
    const key = getBlocksKey(owner.section.type);
    change(d => updateSectionsById(d, [sectionId], s => {
      const list = s.settings?.[key] || s.settings?.blocks || [];
      return { ...s, settings: { ...s.settings, [key]: afterId && findBlock(list, afterId) ? insertBlockAfter(list, afterId, block) : [...list, block] } };
    }), { label });
    setSelectedId(sectionId); setBlockId(block.id); setMobilePanel("settings"); highlight(sectionId, true, block.id);
  };
  const addBlockFromPicker = (choice: BlockChoice) => {
    const sectionId = blockPicker; setBlockPicker(null);
    if (sectionId) insertBlockInto(sectionId, choice.make(), null, choice.id === "clipboard" ? "Paste block" : `Add ${choice.label}`);
  };
  const copyBlockNow = (section: Section, id: string) => {
    const key = getBlocksKey(section.type);
    const block = findBlock(section.settings[key] || section.settings.blocks || [], id); if (!block) return;
    setCopiedBlock(copyBlock(section.type, block));
    say("ok", `Block copied. Paste it into any ${getSectionMeta(section.type)?.label || "section"} section with Paste copied block.`);
  };
  const pasteBlockNow = (section: Section, afterId: string | null) => {
    if (!canPasteBlock(copiedBlock, section.type)) {
      say("warn", copiedBlock ? `That block came from a ${getSectionMeta(copiedBlock.sectionType)?.label || "different"} section, so it only pastes into one of those.` : "Copy a block first: select it and choose Copy block.");
      return;
    }
    const linkedTo = copiedBlock!.block.sharedBlockId;
    if (linkedTo && !(designRef.current.sharedBlocks || []).some((x: SharedBlock) => x.id === linkedTo)) {
      say("warn", "The copied block was linked to a shared block that has since been deleted, so there's nothing to paste. Copy the block again.");
      return;
    }
    const block = pasteBlock([], copiedBlock!).list[0];
    const key = getBlocksKey(section.type);
    // Blocks nest 3 levels deep at most; a group pasted beside a deeply nested block goes at the end instead of losing its inner blocks.
    const fits = fitsAfter(section.settings[key] || section.settings.blocks || [], afterId, block);
    insertBlockInto(section.id, block, fits ? afterId : null, "Paste block");
    say("ok", fits ? "Block pasted." : "Block pasted at the end of the section: there it keeps all the blocks inside it (blocks nest 3 levels deep at most).", undoAction());
  };
  const pickerChoices = useMemo(() => {
    if (!pickerOwner) return [];
    const section = pickerOwner.section, meta = getSectionMeta(section.type);
    const key = getBlocksKey(section.type);
    return blockChoices(meta ? { ...meta, type: section.type } : undefined, {
      existing: section.settings?.[key] || section.settings?.blocks || [], sharedBlocks: design.sharedBlocks || [],
      clip: copiedBlock?.block.sharedBlockId && !(design.sharedBlocks || []).some((x: SharedBlock) => x.id === copiedBlock.block.sharedBlockId) ? null : copiedBlock,
      labelOf: (b, i) => blockLabel(b, i, meta?.blockLabel),
    });
  }, [pickerOwner, design.sharedBlocks, copiedBlock]);
  const pasteSection = () => {
    if (!copiedSection) return;
    const clone = duplicateSection([copiedSection], copiedSection.id).list[1];
    setList(l => keepPageText(insertSection(l, clone, insertPoint(partSurface, l))), { label: "Paste section" }); setSelectedId(clone.id); say("ok", "Section pasted onto this page.");
  };
  const saveSection = async (section: Section) => {
    const name = await askText({ title: "Save section for reuse", label: "Name", defaultValue: sectionTitle(section).label, confirmLabel: "Save section" });
    if (name === null) return;
    const preset = { id: `preset-${Date.now()}`, name: name.trim() || sectionTitle(section).label, section: JSON.parse(JSON.stringify(section)) };
    setStyle("sectionPresets", [...(design.sectionPresets || []), preset]); say("ok", "Section saved. Add it to any page from Add section › Your saved sections.");
  };
  const surfaceLabel = (surface: string) => isGroupSurface(surface) ? `Every page · ${groupLabel(surface)}` : templates.find(t => t.id === surface)?.label || surface;
  const STYLE_KEYS = useMemo(() => [...sectionStyleFields().map(f => f.key), ...SPACING_CARD_KEYS], []);
  // Where a block may move: other sections of the same kind, on any page.
  const blockDestinations = (sectionId: string) => {
    const from = findSectionOwner(design, sectionId);
    if (!from) return [];
    return sectionEntries(design).flatMap(entry => entry.sections
      .filter(s => s.id !== sectionId && s.type === from.section.type)
      .map(s => ({ value: s.id, label: `${surfaceLabel(entry.surface)} › ${sectionTitle(s).label}` })));
  };
  const outlineActions: OutlineActions = {
    copy: id => { const sec = sections.find(x => x.id === id); if (!sec) return; setCopiedSection(JSON.parse(JSON.stringify(sec))); say("ok", "Section copied. Use Paste copied section below, on this page or another."); },
    canPaste: Boolean(copiedSection),
    paste: afterId => {
      if (!copiedSection) return;
      const copy = duplicateSection([copiedSection], copiedSection.id).list[1];
      setList(l => keepPageText(insertSection(l, copy, l.findIndex(x => x.id === afterId) + 1)), { label: "Paste section" });
      setSelectedId(copy.id); setBlockId(null);
    },
    copyStyle: id => {
      const sec = sections.find(x => x.id === id); if (!sec) return;
      setCopiedStyle(Object.fromEntries(STYLE_KEYS.filter(k => sec.settings[k] !== undefined).map(k => [k, JSON.parse(JSON.stringify(sec.settings[k]))])));
      say("ok", "Style copied. Choose Paste style on another section, or on several picked sections.");
    },
    canPasteStyle: Boolean(copiedStyle),
    pasteStyle: ids => {
      if (!copiedStyle) return;
      change(d => updateSectionsById(d, ids, sec => {
        const settings = { ...sec.settings };
        for (const k of STYLE_KEYS) delete settings[k];
        return { ...sec, settings: { ...settings, ...JSON.parse(JSON.stringify(copiedStyle)) } };
      }), { label: ids.length > 1 ? `Paste style onto ${ids.length} sections` : "Paste style" });
      say("ok", ids.length > 1 ? `Style pasted onto ${ids.length} sections.` : "Style pasted.", undoAction());
    },
    moveToPage: ids => { setMoveDest(""); setMoveDialog({ kind: "sections", ids }); },
    saveForReuse: id => { const sec = sections.find(x => x.id === id); if (sec) void saveSection(sec); },
    setVisible: (ids, visible) => change(d => updateSectionsById(d, ids, sec => ({ ...sec, visible })),
      { label: `${visible ? "Show" : "Hide"} ${ids.length} section${ids.length === 1 ? "" : "s"}` }),
    remove: ids => {
      const run = () => {
        change(d => updateSectionsById(d, ids, () => null), { label: `Delete ${ids.length} section${ids.length === 1 ? "" : "s"}` });
        if (selectedId && ids.includes(selectedId)) { setSelectedId(null); setBlockId(null); }
        say("warn", `Deleted ${ids.length} section${ids.length === 1 ? "" : "s"}.`, undoAction());
      };
      // One or two sections are undone from the toast; three or more ask first.
      if (ids.length < 3) { run(); return; }
      void askConfirm({ title: `Delete ${ids.length} sections?`, message: "They will be removed from this page. You can undo this right after with the Undo button or Ctrl+Z.", confirmLabel: `Delete ${ids.length} sections` })
        .then(ok => { if (ok) run(); });
    },
    moveBlock: (sectionId, blockId) => { setMoveDest(""); setMoveDialog({ kind: "block", sectionId, blockId }); },
  };
  const confirmMove = () => {
    const dialog = moveDialog; if (!dialog || !moveDest) return;
    setMoveDialog(null);
    if (dialog.kind === "sections") {
      change(d => dialog.ids.reduce((acc, id) => moveSectionTo(acc, id, moveDest), d),
        { label: `Move ${dialog.ids.length === 1 ? "section" : `${dialog.ids.length} sections`} to ${surfaceLabel(moveDest)}` });
      if (selectedId && dialog.ids.includes(selectedId)) { setSelectedId(null); setBlockId(null); }
      say("ok", `Moved to ${surfaceLabel(moveDest)}.`, undoAction());
      return;
    }
    const result = moveBlockTo(designRef.current, { fromSectionId: dialog.sectionId, blockId: dialog.blockId, toSectionId: moveDest }, getBlocksKey);
    if (result.error) { say("err", result.error); return; }
    change(() => result.design, { label: "Move block to another section" });
    setSelectedId(moveDest); setBlockId(dialog.blockId);
    say("ok", "Block moved.", undoAction());
  };
  // ── alternate templates (2.8) ──
  const createTemplateAsk = async (base: AltBase, from: string) => {
    const name = await askText({ title: `New ${ALT_BASE_LABELS[base].toLowerCase()} template`, label: "Name (e.g. Poetry)", defaultValue: "", confirmLabel: "Create template" });
    if (name === null || !name.trim()) return;
    const made = createAlternate(designRef.current, base, name, from);
    change(() => made.design, { label: `Create template “${name.trim()}”` });
    setShowGlobal(false); setTemplateId(altSurface(base, made.id)); setSelectedId(null); setBlockId(null);
    say("ok", `Template “${name.trim()}” created from ${from === base ? "the default" : "that template"}. ${base === "productPage" ? "Pick it for books in Books › edit › Categories & tags." : "Pick it for categories in Navigation › Shop categories."}`);
  };
  const renameTemplateAsk = async (base: AltBase, id: string, current: string) => {
    const name = await askText({ title: "Rename template", label: "Name", defaultValue: current, confirmLabel: "Rename" });
    if (name === null || !name.trim()) return;
    change(d => renameAlternate(d, base, id, name), { label: "Rename template" });
  };
  const deleteTemplateNow = (base: AltBase, id: string, name: string) => {
    change(d => deleteAlternate(d, base, id), { label: `Delete template “${name}”` });
    setTemplateId(base); setSelectedId(null); setBlockId(null);
    say("warn", `Template “${name}” deleted. Anything that used it shows the default layout.`, undoAction());
  };
  /** Add section › "Add it there instead": add a section to the group or page it is made for, and go there. */
  const addSectionBestPlace = (type: string) => {
    const meta = getSectionMeta(partType(type));
    const best = meta?.bestIn;
    const s = readySection(type, photosRef.current);
    const label = { label: `Add ${meta?.label || "section"}` };
    if (best?.group) {
      const group = best.group;
      change(d => writeSections(d, group, [...(Array.isArray(d[group]) ? d[group] : []), s]), label);
      setShowGlobal(true); setGlobalGroup(group);
    } else if (best?.template && templates.some(t => t.id === best.template)) {
      const page = best.template;
      change(d => writeSections(d, page, [...(d[page]?.sections || []), s]), label);
      setShowGlobal(false); setTemplateId(page);
    } else { addSection(type); return; }
    setSelectedId(s.id); setAdding(null); setBlockId(null); setMobilePanel("settings");
    setTimeout(() => highlight(s.id, true), 600);
  };
  const renamePresetAsk = async (preset: any) => {
    const name = await askText({ title: "Rename saved section", label: "Name", defaultValue: preset.name || "", confirmLabel: "Rename" });
    if (name === null || !name.trim()) return;
    change(d => renamePreset(d, preset.id, name), { label: "Rename saved section" });
  };
  const deletePresetNow = (preset: any) => {
    change(d => deletePreset(d, preset.id), { label: "Delete saved section" });
    say("warn", `“${preset.name}” deleted from your saved sections.`, undoAction());
  };
  const renameSharedAsk = async (shared: SharedBlock) => {
    const name = await askText({ title: "Rename shared block", label: "Name", defaultValue: shared.name || "", confirmLabel: "Rename" });
    if (name === null || !name.trim()) return;
    change(d => renameSharedBlock(d, shared.id, name), { label: "Rename shared block" });
  };
  const deleteSharedNow = (shared: SharedBlock) => {
    change(d => deleteSharedBlock(d, shared.id), { label: "Delete shared block" });
    say("warn", `“${shared.name}” deleted. Where it was placed, a copy stays.`, undoAction());
  };
  const addPreset = (preset: any) => {
    const source = preset.section;
    const clone = duplicateSection([source], source.id).list[1];
    const at = adding;
    setList(l => keepPageText(insertSection(l, clone, at ?? insertPoint(partSurface, l))), { label: `Add ${preset.name || "saved section"}` }); setSelectedId(clone.id); setAdding(null); setBlockId(null);
  };

  // ── Find anything (Ctrl/Cmd+K): one search over every control, word, page, section and action ──
  // Built-in parts of the previewed page (header, buy card, bag…), so they can be found by name.
  const structureElements = useMemo(() => {
    if (!structure) return [];
    const zones: [string, StructureItem[]][] = [["Header", structure.header], ["Page", structure.main], ["Footer", structure.footer], ["Pop-ups", structure.overlay], ["Whole page", structure.page]];
    const out: { key: string; label: string; where: string; target: string }[] = [];
    const walk = (items: StructureItem[], where: string) => items.forEach(i => { out.push({ key: i.key, label: i.label, where, target: i.target }); walk(i.children, `${where} › ${i.label}`); });
    for (const [zone, items] of zones) walk(items, `This page › ${zone}`);
    return out;
  }, [structure]);
  // Built only while Find anything is open: it indexes thousands of entries, so rebuilding it on every keystroke
  // with the window closed was wasted work (Phase 4).
  const searchIndex = useMemo(() => !findOpen ? [] as ReturnType<typeof buildStudioIndex> : buildStudioIndex({
    styleGroups: [...STYLE_GROUPS, ...Object.entries(EXTRA_STYLE_CATEGORIES).map(([id, c]) => ({ id, title: c.title, hint: c.blurb, fields: [] }))],
    copySchema: COPY_SCHEMA, templates, pages,
    sectionsByTemplate: {
      __global: getSections(design, { kind: "global" }),
      headerSections: getSections(design, { kind: "global", group: "headerSections" }),
      overlaySections: getSections(design, { kind: "global", group: "overlaySections" }),
      ...Object.fromEntries(templates.map(t => [t.id, getSections(design, { kind: "template", id: t.id })])),
    },
    sectionLabel: (type: string) => getSectionMeta(type)?.label || type,
    elements: structureElements,
    books, outside: onOpenAdmin ? OUTSIDE_STUDIO : undefined,
  }), [findOpen, design, templates, pages, structureElements, books]);
  // Commands for the current selection, offered first in Find anything.
  const selectedIndex = selected ? sections.findIndex(x => x.id === selected.id) : -1;
  const paletteContext = useMemo(() => contextCommands({
    section: selected && selectedIndex >= 0 ? { id: selected.id, label: sectionTitle(selected).label, visible: selected.visible !== false, first: selectedIndex === 0, last: selectedIndex === sections.length - 1 } : undefined,
    element: selectedElement ? { label: selectedElement.label || "Page part", hasTheme: elementTabs(selectedElement, device as RegionDevice, design).styleGroups.length > 0 } : undefined,
    canPasteStyle: Boolean(copiedStyle),
    blocks: selected ? {
      takesBlocks: Boolean(getSectionMeta(selected.type)?.blockType),
      blockLabel: blockId ? selectedBlockCrumb(selected, blockId).label : undefined,
      canPaste: canPasteBlock(copiedBlock, selected.type),
    } : undefined,
  }), [selected, selectedIndex, sections.length, selectedElement, copiedStyle, copiedBlock, blockId, device, design]);
  const runContext = (id: string) => {
    const sid = selected?.id;
    switch (id) {
      case "section-duplicate": runShortcut("duplicate", true); break;
      case "section-delete": runShortcut("delete", true); break;
      case "section-up": runShortcut("moveUp", true); break;
      case "section-down": runShortcut("moveDown", true); break;
      case "section-hide": if (sid) outlineActions.setVisible([sid], false); break;
      case "section-show": if (sid) outlineActions.setVisible([sid], true); break;
      case "section-copy": if (sid) outlineActions.copy(sid); break;
      case "section-copy-style": if (sid) outlineActions.copyStyle(sid); break;
      case "block-add": if (sid) openBlockPicker(sid); break;
      case "block-copy": if (selected && blockId) copyBlockNow(selected, blockId); break;
      case "block-paste": if (selected) pasteBlockNow(selected, blockId); break;
      case "section-paste-style": if (sid) outlineActions.pasteStyle([sid]); break;
      case "section-move-page": if (sid) outlineActions.moveToPage([sid]); break;
      case "section-save": if (sid) outlineActions.saveForReuse(sid); break;
      case "element-theme": if (selectedElement) openElementInTheme(selectedElement); break;
      case "element-close": closeElement(); break;
    }
  };
  useEffect(() => { if (leftTab !== "pages") setOpenPage(null); }, [leftTab]);
  // Pages tab: the canvas follows the page being edited, so its unsaved body/title edits are visible.
  const showPageInPreview = useCallback((slug: string) => {
    setShowGlobal(false); setSelectedId(null); setBlockId(null); setTemplateId(`page:${slug}`);
  }, []);

  const flashPanel = (selector: string, focusInside = false) => setTimeout(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("studio-flash");
    setTimeout(() => el.classList.remove("studio-flash"), 1600);
    if (focusInside) el.querySelector<HTMLElement>("input, textarea, select, [role=switch], button:not(.studio-info, .studio-pin-btn)")?.focus({ preventScroll: true });
  }, 160);
  const autoFitPage = (overwrite = false) => {
    const r = autoFitSections(sections, overwrite);
    const regions = autoFitRegions({ ...design.regions, ...(target.kind === "template" ? design[target.id]?.regions : {}) }, overwrite);
    if (!r.touched && !regions.changes.length) { say("ok", "Nothing new to adjust for phones. Check the phone preview for this page."); return; }
    change(d => {
      let next = setSections(d, target, r.value);
      for (const [key, value] of Object.entries(regions.value)) {
        next = target.kind === "template" ? applyPageStyle(next, target.id, `regions.${key}`, value)
          : applyGlobalStyle(next, `regions.${key}`, value, surfaceIds);
      }
      return next;
    });
    setDevice("mobile");
    say("ok", `Auto-fitted ${r.touched} sections and ${regions.changes.length} page-part settings for phones. Check the preview; Undo (Ctrl+Z) reverts.`);
  };
  const runAction = (id: string) => {
    switch (id) {
      case "save": saveNow(); break;
      case "publish":
        if (inlineEditingRef.current) say("err", "Finish or cancel the preview text edit before publishing.");
        else if (busy !== null && !(fresh && busy === "draft")) say("err", "Still saving — try again in a moment.");
        else if (unpublished || dirtyDraft) setConfirmAction("publish"); else say("ok", "Nothing to publish — the live shop already matches this draft.");
        break;
      case "discard":
        if (inlineEditingRef.current) say("err", "Finish or cancel the preview text edit before discarding.");
        else if (busy !== null) say("err", "Still saving — try again in a moment.");
        else if (unpublished) setConfirmAction("discard"); else say("ok", "No draft changes to discard.");
        break;
      case "history": setHistoryOpen(true); loadVersions(); break;
      case "schedule": openSchedule(null); break;
      case "check": openHealth(); break;
      case "workbench-health": openWorkbench("health"); break;
      case "workbench-changes": openWorkbench("changes"); break;
      case "workbench-setup": openWorkbench("setup"); break;
      case "brand-kit": openBrandKit(); break;
      case "site-health": runSiteHealth(); break;
      case "preview-tab": openPreviewTab(); break;
      case "undo": stepHistory("undo"); break;
      case "redo": stepHistory("redo"); break;
      case "device-desktop": setDevice("desktop"); setMobilePanel("preview"); break;
      case "device-tablet": setDevice("tablet"); setMobilePanel("preview"); break;
      case "device-mobile": setDevice("mobile"); setMobilePanel("preview"); break;
      case "mode-toggle": setMode(m => m === "edit" ? "browse" : "edit"); break;
      case "autofit-page": setLeftTab("sections"); autoFitPage(false); break;
      case "add-section": setMobilePanel(fresh ? "preview" : "outline"); setLeftTab("sections"); setAdding(endAt); break;
      case "ai-draft": setMobilePanel(fresh ? "preview" : "outline"); setLeftTab("sections"); setAiDraftOpen(n => n + 1); setAdding(endAt); break;
      case "fill-page-seo": setMobilePanel("outline"); setLeftTab("pages"); setFillSeoRequest(Date.now()); break;
    }
  };
  // ── Where am I, and the way back (placeHistory.ts) ──────────────────────────────────────────
  // The place is watched from state, so every way of moving (Find, a click in the preview, Show on page, the rail,
  // the page picker, a followed link) is remembered without each call site recording it. Back restores the last one.
  const place = useMemo((): Place => normalizePlace({
    leftTab, styleCategory, textCategory, styleFocus, templateId: template.id, showGlobal, globalGroup,
    selectedId: selected?.id || null, blockId: selected ? blockId : null, element: selectedElement,
  }), [leftTab, styleCategory, textCategory, styleFocus, template.id, showGlobal, globalGroup, selected?.id, blockId, selectedElement]);
  const [placeHist, setPlaceHist] = useState<PlaceHistory>(EMPTY_PLACES);
  const restoredAt = useRef(0);
  const placeSig = placeKey(place);
  useEffect(() => {
    const now = Date.now(), restoring = now - restoredAt.current < 400;
    setPlaceHist(h => restoring ? settlePlace(h, place, now) : visitPlace(h, place, now));
  }, [placeSig]); // eslint-disable-line react-hooks/exhaustive-deps
  const placeLabels: PlaceLabels = {
    workspace: tab => sidebarTabs.find(([id]) => id === tab)?.[1] || tab,
    styleCategory: id => id === CHANGED_CATEGORY ? "What I've changed" : categoryTitle(id),
    textCategory: id => id === CHANGED_CATEGORY ? "Text I've changed" : id,
    page: p => p.showGlobal ? `Every page · ${groupLabel(p.globalGroup as SectionGroupKey)}` : templates.find(t => t.id === p.templateId)?.label || p.templateId,
    section: p => { const owner = p.selectedId ? findSectionOwner(design, p.selectedId) : null; return owner ? sectionTitle(owner.section).label : null; },
    block: p => { const owner = p.selectedId && p.blockId ? findSectionOwner(design, p.selectedId) : null; return owner && p.blockId ? selectedBlockCrumb(owner.section, p.blockId).label : null; },
  };
  /** An earlier place as it can be shown now: a section or block deleted since is taken out, a page that is gone returns null. */
  const resolvePlace = (p: Place): Place | null => {
    if (!sidebarTabs.some(([id]) => id === p.leftTab)) return null;
    if (!p.showGlobal && !templates.some(t => t.id === p.templateId)) return null;
    let next = p;
    if (p.selectedId) {
      const owner = findSectionOwner(designRef.current, p.selectedId);
      if (!owner || owner.surface !== (p.showGlobal ? p.globalGroup : p.templateId)) next = { ...next, selectedId: null, blockId: null };
      else if (p.blockId) {
        const blocks = owner.section.settings?.[getBlocksKey(owner.section.type)] || owner.section.settings?.blocks || [];
        if (!findBlock(blocks, p.blockId)) next = { ...next, blockId: null };
      }
    }
    // A page part belongs to the page it was found on; its key means nothing on another page.
    if (next.element && (next.showGlobal !== showGlobal || next.templateId !== templateIdRef.current)) next = { ...next, element: null };
    return next;
  };
  const applyPlace = (p: Place) => {
    restoredAt.current = Date.now();
    if (p.leftTab !== leftTab) restoreScrollFor.current = p.leftTab;
    setAdding(null); setBlockPicker(null);
    setLeftTab(p.leftTab as LeftTab);
    setStyleSearch(""); setCopyFilter("");
    setStyleCategory(p.styleCategory); setTextCategory(p.textCategory); setStyleFocus(p.styleFocus);
    setShowGlobal(p.showGlobal);
    if (p.showGlobal) setGlobalGroup(p.globalGroup as SectionGroupKey); else setTemplateId(p.templateId);
    setSelectedId(p.selectedId); setBlockId(p.blockId);
    setSelectedElement(p.element);
    postPreview({ type: "SELECT_NODE", key: p.element ? p.element.key : null });
    // Theme settings and Text & labels live in the inspector, so on phones they show under Edit.
    setMobilePanel(p.selectedId || p.element || p.leftTab === "style" || p.leftTab === "text" ? "settings" : "outline");
    setInspectorReturn(null);
    if (p.selectedId) setTimeout(() => highlight(p.selectedId, true, p.blockId), 350);
  };
  const goBackPlace = () => {
    if (inlineEditingRef.current) { say("err", "Finish or cancel the preview text edit first, then go back."); return; }
    const result = goBack(placeHist, resolvePlace, Date.now());
    if (!result) {
      say("ok", placeHist.back.length ? "The places you were in before are gone, so there is nowhere to go back to." : "Nothing to go back to yet. Back returns you to where you were before your last jump.");
      if (placeHist.back.length) setPlaceHist(h => ({ ...h, back: [] }));
      return;
    }
    const leavesPage = styleScope === "page" && (result.place.templateId !== template.id || Boolean(result.place.showGlobal) !== showGlobal);
    scopeNoteBySelfRef.current = leavesPage;
    applyPlace(result.place);
    setPlaceHist(result.history);
    say("ok", `Back to ${describePlace(result.place, placeLabels)}${leavesPage ? ". Editing scope is All pages again." : ""}`);
  };
  const backTarget = peekBack(placeHist);
  /** A crumb steps back out to its level (the last crumb is where you are). */
  const crumbAction = (level: ReturnType<typeof placeCrumbs>[number]["level"]): (() => void) | undefined => {
    switch (level) {
      case "workspace": return () => {
        setStyleSearch(""); setCopyFilter("");
        if (leftTab === "style") { setStyleCategory(null); setStyleFocus(null); }
        if (leftTab === "text") setTextCategory(null);
        setSelectedId(null); setBlockId(null); if (selectedElement) closeElement();
      };
      case "category": return () => { setStyleFocus(null); setSelectedId(null); setBlockId(null); if (selectedElement) closeElement(); };
      case "focus": return () => { if (selectedElement) closeElement(); };
      case "page": return () => { setSelectedId(null); setBlockId(null); if (selectedElement) closeElement(); };
      case "section": return () => setBlockId(null);
      default: return undefined;
    }
  };
  const goToResult = (entry: SearchEntry, query = "") => {
    const t = entry.target;
    if (t.type === "admin") { openAdmin(t.place); return; }
    // In the new screen a command, or another page to look at, leaves the page in full view.
    if (!fresh) setMobilePanel("outline");
    else if (t.type !== "action" && t.type !== "context") { setAdding(null); setBlockPicker(null); setBrandKit(false); setMobilePanel(t.type === "book" || t.type === "template" || t.type === "checkout" ? "preview" : "outline"); }
    if (t.type === "action") { runAction(t.id); return; }
    if (t.type === "context") { runContext(t.id); return; }
    if (t.type === "add") { setLeftTab("sections"); setSelectedElement(null); addSection(t.section); say("ok", `${getSectionMeta(t.section)?.label || "Section"} added at the end of the page.`, undoAction()); return; }
    if (t.type === "element") {
      const item = structure && [...structure.header, ...structure.main, ...structure.footer, ...structure.overlay, ...structure.page]
        .flatMap(function all(i: StructureItem): StructureItem[] { return [i, ...i.children.flatMap(all)]; }).find(i => i.key === t.key);
      if (item) { setLeftTab("sections"); openStructureItem(item); } else say("err", "That part isn't on the page in the preview any more.");
      return;
    }
    if (t.type === "checkout") {
      // The list beside the page says which of checkout's pages this is, and offers the others.
      if (fresh && !narrow) selectRail("sections"); else setLeftTab("sections");
      setSelectedId(null); setBlockId(null); setStyleFocus(null);
      if (t.state === "paid") openPaid("paid"); else openTrouble(t.state.slice("trouble:".length));
      return;
    }
    if (t.type === "book") { setSelectedId(null); setBlockId(null); setShowGlobal(false); setProductSlug(t.slug); setTemplateId("productPage"); setLeftTab("sections"); return; }
    if (t.type === "tab") {
      // "Browse Theme settings / Text & labels" means the browse home, not the last category used.
      if (t.tab === "style" || t.tab === "text") toSettings(t.tab); else setLeftTab(t.tab);
      setStyleFocus(null); setSelectedId(null); setBlockId(null);
      setStyleCategory(null); setStyleSearch(""); setTextCategory(""); setCopyFilter("");
      return;
    }
    if (t.type === "style") {
      toSettings("style"); setStyleSearch(""); setStyleCategory(t.groupId); setStyleFocus(null);
      // Search lists an element setting once (its desktop field); open it at the size being previewed.
      let key = t.key;
      const region = key ? REGION_GROUPS.find(g => g.id === t.groupId)?.regions.find(r => {
        const prefix = "regions." + regionKey(r.id, "", regionFieldDevice(key!));
        return key!.startsWith(prefix) && REGION_SUFFIXES.includes(key!.slice(prefix.length));
      }) : undefined;
      if (region && key) {
        // "…phone padding" opens the phone setting (and the phone preview); otherwise the size being previewed.
        const asked = searchedDevice(query);
        if (asked && asked !== device) setDevice(asked);
        const prefix = "regions." + regionKey(region.id, "", regionFieldDevice(key));
        key = "regions." + regionKey(region.id, key.slice(prefix.length), asked || device);
        openRegion(t.groupId, region.label);
      }
      if (key) setFieldFocus({ key, nonce: Date.now() });
      const panel = `style:${t.groupId}`;
      setFocus(f => ({ id: panel, nonce: f.nonce + 1 }));
      flashPanel(key ? `[data-style-key="${CSS.escape(key)}"]` : `[data-studio-panel="${CSS.escape(panel)}"]`, Boolean(key));
      return;
    }
    if (t.type === "copy") {
      toSettings("text"); setTextCategory(t.group);
      // The new screen opens the thing the word belongs to; the old one filters its long list.
      setCopyFilter(fresh ? "" : t.key || ""); if (fresh) setTextView("all");
      if (t.key) turnCheckout(t.key);
      if (t.key) setFieldFocus({ key: t.key, nonce: Date.now() });
      setFocus(f => ({ id: `copy:${t.group}`, nonce: f.nonce + 1 }));
      flashPanel(t.key ? `[data-copy-key="${CSS.escape(t.key)}"]` : `[data-studio-panel="${CSS.escape(`copy:${t.group}`)}"]`, Boolean(t.key));
      return;
    }
    if (t.type === "menus") { setLeftTab("menus"); setSelectedId(null); flashPanel(`[data-studio-panel="${CSS.escape(t.panel)}"]`); return; }
    if (t.type === "template") { setSelectedId(null); setBlockId(null); setShowGlobal(false); setTemplateId(t.id); setLeftTab("sections"); return; }
    if (t.type === "section") {
      if (t.templateId === "__global" || isGroupSurface(t.templateId)) { setShowGlobal(true); setGlobalGroup(t.templateId === "__global" ? "globalSections" : t.templateId as SectionGroupKey); }
      else { setShowGlobal(false); setTemplateId(t.templateId); }
      setLeftTab("sections"); setSelectedId(t.sectionId); setBlockId(null); setMobilePanel("settings");
      setTimeout(() => highlight(t.sectionId, true, null), 500);
      return;
    }
    if (t.type === "page") { setLeftTab("pages"); setOpenPage({ slug: t.slug, nonce: Date.now() }); }
  };

  // Built-in parts in the page list: open their settings and show them in the preview; the eye uses the same
  // setting Theme settings has for them.
  const openPart = (part: PagePart) => {
    postPreview({ type: "HIGHLIGHT_PART", part: part.id });
    if (fresh && part.id === "catalog") { openShop("main"); setListReturn(true); return; }
    if (fresh && isBookSurface(template.id)) { openBook(part.id === "book" ? "main" : part.id); setListReturn(true); return; }
    if (fresh && smallPage(template.id)) { openPagePiece("main"); if (smallPage(template.id)!.layout.own) showPageTop(); setListReturn(true); return; }
    openTarget(part.target, part.label);
    if (!narrow || fresh) setListReturn(true);
  };
  // ── The whole website at once (StudioWholeSite.tsx) ──
  /** A page's parts as they are drawn: its own sections, and its built-in parts, which move only within it. */
  const wholeId = (section: Section) => isPart(section) ? partId(String(section.settings?.part)) : section.id;
  /** Whose parts a page shows: a written page without any of its own shows the ones all written pages share (PageView.tsx). */
  const listOf = (d: any, surface: string) => surface.startsWith("page:") && !d?.[surface]?.sections?.length && d?.page?.sections?.length ? "page" : sectionsSurface(d, surface);
  const wholeList = (d: any, surface: string) => (withParts(surface, getSections(d, { kind: "template", id: listOf(d, surface) })) as Section[])
    .map(section => ({ section, id: wholeId(section) }));
  /** Where a page's parts are kept: Home shows the shop page while its own opening is off. */
  const partsHome = (d: any, card: PageCard) => card.templateId === "heroPage" && d?.showHero === false ? "storefront" : card.templateId;
  const wholeParts = useMemo(() => {
    const read = new Map<string, WholePart[]>();
    return (card: PageCard): WholePart[] => {
      const surface = partsHome(design, card);
      if (!read.has(surface)) read.set(surface, wholeList(design, surface).map(({ section, id }) => isPart(section)
        ? { id, stays: true, name: pageParts(surface).find(x => partId(x.id) === id)?.label || "Part" } : { id, name: sectionTitle(section).label }));
      return read.get(surface)!;
    };
  }, [design]); // eslint-disable-line react-hooks/exhaustive-deps
  /** A template without parts of its own shows the usual page's, so a part goes to the usual page. */
  const takesParts = (card: PageCard) => listOf(design, card.templateId) === card.templateId;
  // Turning to another page puts away what was open: a part of that page opens once it is the one being designed.
  const [openNext, setOpenNext] = useState<{ page: string; open: () => void } | null>(null);
  const openNextRef = useRef<Record<"part" | "header" | "footer", (part?: PagePart) => void>>(null!);
  openNextRef.current = { part: part => part && openPart(part), header: () => openHeader("main", true), footer: () => openFooter("main", true) };
  useEffect(() => {
    if (!openNext || showGlobal || template.id !== openNext.page) return;
    setOpenNext(null); openNext.open(); reveal.current = { open: openNext.open, was: structure };
  }, [openNext, template.id, showGlobal]); // eslint-disable-line react-hooks/exhaustive-deps
  // The page is still loading then: it moves to that part once it has said what is on it, unless that was closed meanwhile.
  const revealNow = useRef<(open: () => void) => void>(null!); revealNow.current = open => { if (selectedElement) open(); };
  const reveal = useRef<{ open: () => void; was: typeof structure } | null>(null);
  useEffect(() => {
    const next = reveal.current;
    if (!next || !structure || structure === next.was) return;
    // Photos and words still arriving push the part away again: it moves once they have settled.
    const timer = window.setTimeout(() => { reveal.current = null; revealNow.current(next.open); }, 700);
    return () => window.clearTimeout(timer);
  }, [structure]); // eslint-disable-line react-hooks/exhaustive-deps
  const openFromWhole = (card: PageCard, id?: string) => {
    const surface = partsHome(design, card), part = pageParts(surface).find(x => partId(x.id) === id);
    reveal.current = null;
    pickPage(surface === card.templateId ? card.option : pickerList.find(o => o.templateId === surface) || card.option); closePanel();
    if (part) setOpenNext({ page: surface, open: () => openNextRef.current.part(part) }); else if (id) openSectionAnywhere(id);
  };
  const openEdge = (card: PageCard, edge: "header" | "footer") => { pickPage(card.option); closePanel(); setOpenNext({ page: card.templateId, open: () => openNextRef.current[edge]() }); };
  const moveOnWhole = (id: string, card: PageCard, before: string | null) => {
    const surface = partsHome(designRef.current, card), own = wholeList(designRef.current, surface).find(x => x.id === id);
    const part = own?.section || findSectionOwner(designRef.current, id)?.section;
    if (!part || !takesParts(card)) return;
    const name = own && isPart(part) ? pageParts(surface).find(x => partId(x.id) === id)?.label || "Part" : sectionTitle(part).label;
    change(d => {
      const list = wholeList(d, surface), rest = withPageText(list.filter(x => x.id !== id).map(x => x.section), surface, getSectionMeta("PageContentSection")?.defaults || {});
      const next = before ? rest.findIndex(x => wholeId(x) === before) : -1, at = next < 0 ? rest.length : next;
      const from = list.some(x => x.id === id) ? d : updateSectionsById(d, [id], () => null);
      return writeSections(from, surface, withoutDefaultParts(surface, [...rest.slice(0, at), part, ...rest.slice(at)]));
    }, { label: `Move ${name} on “${card.label}”` });
    say("ok", `${name} is now on “${card.label}”.`, undoAction());
  };
  const partHidden = (part: PagePart) => !!part.hide && (readStyle(design[partSurface], part.hide.key) ?? readStyle(design, part.hide.key)) === part.hide.value;
  const togglePart = (part: PagePart) => {
    if (!part.hide) return;
    setStyle(part.hide.key, partHidden(part) ? !part.hide.value : part.hide.value);
  };

  const sidebarTabs: [LeftTab, string][] = [["sections", "Page layout"], ["style", "Theme settings"], ["text", "Text & labels"], ["menus", "Navigation"], ["pages", "Pages"], ["media", "Media"], ["themes", "Themes"]];
  const q = copyFilter.trim().toLowerCase();
  const visibleStyleGroups = filterSettingGroups(STYLE_GROUPS, styleSearch, styleCategory);
  // Theme settings home: task headings over the same categories, with "changed" counts.
  // "N changed" badges walk every Theme settings field: only while Theme settings is open (Phase 4).
  // What the inspector shows when no section or part is selected: Text & labels, else Whole site (Theme settings).
  const settingsView: "style" | "text" | null = selected || selectedElement ? null : leftTab === "text" ? "text" : "style";
  /** On a computer the one side panel shows what is open to edit in place of the page list. */
  // The section and block libraries live with the page list, so they show over whatever was open.
  const selectionKeyNow = selectedElement ? `el:${selectedElement.key}` : selected ? `s:${selected.id}:${blockId || ""}` : null;
  const leftEditing = !!(selected || selectedElement || leftTab === "style" || leftTab === "text") && adding === null && !pickerOwner && !(selectionKeyNow && quickFor === selectionKeyNow);
  const selectionKey = selectedElement ? `el:${selectedElement.key}` : selected ? `s:${selected.id}:${blockId || ""}` : null;
  const quickOpen = !!selectionKey && quickFor === selectionKey && adding === null && !pickerOwner;
  // Moving to anything else (Escape, Find, Back, another page) ends the quick controls for good.
  useEffect(() => { setQuickFor(was => was === selectionKey ? was : null); }, [selectionKey]);
  /** Theme settings' own place (a category, a part's card, a search) only counts while Theme settings is open. */
  const styleOpen = leftTab === "style";
  const styleHome = settingsView === "style" && (!styleOpen || (!styleSearch.trim() && !styleCategory && !styleFocus));
  const openStyleCategory = (id: string) => { if (!styleOpen) toSettings("style"); setStyleCategory(id); setStyleFocus(null); };
  const changed = useMemo(() => settingsView === "style" ? changedCounts(STYLE_GROUPS, design, shownDefaults) : { total: 0, byGroup: {} as Record<string, number> },
    [settingsView, design, shownDefaults]);
  const categoryPreviewFor = (id: string): { preview?: ReactNode; status?: string } => {
    if (id === "colors") {
      const swatches = ["bgColor", "surfaceColor", "textColor", "accentColor"]
        .map(k => readStyle(design, k) ?? readStyle(shownDefaults, k))
        .filter((v): v is string => typeof v === "string" && /^#/.test(v));
      if (!swatches.length) return {};
      return {
        preview: (
          <span className="studio-cat-swatches" aria-hidden="true">
            {swatches.map((hex, i) => <span key={`${hex}:${i}`} className="studio-cat-swatch" style={{ background: hex }} />)}
          </span>
        ),
      };
    }
    if (id === "type") {
      const hFont = readStyle(design, "headingFont") ?? readStyle(shownDefaults, "headingFont");
      const bFont = readStyle(design, "bodyFont") ?? readStyle(shownDefaults, "bodyFont");
      return {
        preview: <span className="studio-cat-type" style={hFont ? { fontFamily: `"${hFont}", serif` } : undefined}>Aa · {hFont || bFont || "Default"}</span>,
      };
    }
    if (id === "buttons") {
      const bg = readStyle(design, "buttonBg") ?? readStyle(shownDefaults, "buttonBg") ?? "#100f0d";
      const fg = readStyle(design, "buttonText") ?? readStyle(shownDefaults, "buttonText") ?? "#ffffff";
      const rad = readStyle(design, "buttonRadius") ?? readStyle(shownDefaults, "buttonRadius") ?? 0;
      return {
        preview: <span className="studio-cat-btn-sample" style={{ background: bg, color: fg, borderRadius: `${rad}px` }}>Button</span>,
      };
    }
    if (id === "header") {
      const parts = [design.stickyHeader ? "Sticky" : "", design.showAnnouncement ? "Announcement" : ""].filter(Boolean);
      return parts.length ? { status: parts.join(" · ") } : {};
    }
    return {};
  };
  const themeHome: HomeHeading[] = THEME_HEADINGS.map(h => ({ ...h, categories: h.groups.map(id => {
    const group = STYLE_GROUPS.find(g => g.id === id);
    const metaPreview = categoryPreviewFor(id);
    return { id, title: EXTRA_STYLE_CATEGORIES[id]?.title || group?.title || id, blurb: blurbFor(group, id), changed: changed.byGroup[id], onPage: Boolean(CATEGORY_PAGES[id]), ...metaPreview };
  }) }));
  const quickTasks: QuickTask[] = [
    { id: "qt-logo", label: "Logo", onClick: () => goToResult({ target: { type: "style", groupId: "brand", key: "logoUrl" } } as SearchEntry) },
    { id: "qt-colors", label: "Colours", onClick: () => { toSettings("style"); openStyleCategory("colors"); } },
    { id: "qt-fonts", label: "Fonts", onClick: () => { toSettings("style"); openStyleCategory("type"); } },
    { id: "qt-announce", label: "Announcement bar", onClick: () => goToResult({ target: { type: "style", groupId: "header", key: "showAnnouncement" } } as SearchEntry) },
    { id: "qt-menu", label: "Top menu", onClick: () => selectRail("menus") },
    { id: "qt-cards", label: "Book cards", onClick: () => { toSettings("style"); openStyleCategory("cards"); } },
    { id: "qt-buy", label: "Buy box", onClick: () => { toSettings("style"); openStyleCategory("productPage"); } },
    { id: "qt-footer", label: "Footer", onClick: () => { toSettings("style"); openStyleCategory("footer"); } },
  ];
  const pinnedItems: PinnedSettingItem[] = pinnedSettings.flatMap((id) => {
    const [groupId, fieldKey] = id.split(":");
    const g = STYLE_GROUPS.find(x => x.id === groupId);
    const f = g?.fields.find(x => x.key === fieldKey);
    if (!g || !f) return [];
    return [{
      id,
      label: splitFieldLabel(f.label).title,
      groupTitle: g.title,
      onOpen: () => goToResult({ target: { type: "style", groupId, key: fieldKey } } as SearchEntry),
      onUnpin: () => togglePin(groupId, fieldKey),
    }];
  });
  /** Turns to a page after paying: the one named, or the one already shown when what was opened is on all of them. */
  /** Where Studio is now, so the admin's "Back to designer" lands on the same page and the same settings. */
  const whereNow = (setting?: SettingAddress): StudioReturn => {
    const group = !selectedElement && leftTab === "style" ? STYLE_GROUPS.find(g => g.id === styleCategory) : undefined;
    const topic = group && (topicAt?.at === `style:${group.id}` ? topicAt.id : styleTopicsFor(group).length === 1 ? styleTopicsFor(group)[0].id : undefined);
    const footer = footerViewOf(selectedElement), view = selectedElement?.view || footer || "", at: MenuAt = footer ? "bottom" : "top";
    const link = view.startsWith("link:") ? menus.find(l => l.at === at && l.key === view.slice(5)) : undefined;
    return {
      location: {
        templateId: template.id, ...(template.id === "productPage" && productSlug ? { productSlug } : {}), ...(template.id === "collectionPage" ? { collectionSlug } : {}),
        ...(after ? { after: "paid" as const } : {}), device, leftTab: leftTab === "media" || leftTab === "themes" ? "sections" : leftTab,
        ...(setting ? { setting, leftTab: "style" as const } : group && topic ? { setting: `${group.id}/${topic}` as SettingAddress } : {}),
        ...(view === "links" || link ? { menu: (link?.to.startsWith("/") ? `${at}:${link.to}` : at) as MenuAddress, leftTab: "sections" as const }
          : footer && /^[a-z]\w*$/i.test(footer) ? { footer, leftTab: "sections" as const } : {}),
      },
      label: template.label,
    };
  };
  /** Another page of the admin, once the last change is kept. `setting`: the page of settings it was opened from. */
  const openAdmin = (place: string, setting?: SettingAddress) => afterTyping(() => { const from = whereNow(setting); leaving(() => onOpenAdmin?.(place, from)); });
  const shownBookId = isBookSurface(template.id) ? books.find(b => b.slug === productSlug || b.id === productSlug)?.id as string | undefined : undefined;
  const keptInAdmin = onOpenAdmin ? { find: (topics: (string | undefined)[]) => forBook(keptIn(topics), shownBookId), open: openAdmin } : null;
  // "On your website" on a page of the admin asked for one page of settings, or one setting on it.
  // A link to one of Studio's tools (the phone app's Look screen) opens it over the page.
  useEffect(() => {
    const tool = initialLocation?.tool;
    if (tool === "versions") { setHistoryOpen(true); loadVersions(); } else if (tool === "plan") openSchedule(null); else if (tool === "brand") openBrandKit(); else if (tool === "check") openHealth();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!initialLocation?.setting) return;
    const [groupId, topic, key] = initialLocation.setting.split("/");
    if (!STYLE_GROUPS.some(g => g.id === groupId)) return;
    if (key) { goToResult({ target: { type: "style", groupId, key } } as SearchEntry); return; }
    toSettings("style"); setStyleFocus(null); setStyleCategory(groupId); setTopicAt({ at: `style:${groupId}`, id: topic });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const openPaid = (as?: AfterPaying) => { if (template.id !== "cartPage") { setShowGlobal(false); setTemplateId("cartPage"); } setTrouble(null); setAfter(now => as || now || "paid"); };
  const openTrouble = (as: string) => { if (template.id !== "cartPage") { setShowGlobal(false); setTemplateId("cartPage"); } setAfter(null); setTrouble(as); };
  /** Turns checkout to the page a word or setting is on, when it is not on the form as usual. */
  const turnCheckout = (key: string) => {
    const wrong = troubleOf(key);
    if (showsAfterPaying(key)) openPaid(afterPayingAs(key)); else if (wrong) openTrouble(wrong);
  };
  const onHoverStyleCategory = (id: string | null) => {
    if (!id || !structure) { postPreview({ type: "HOVER_NODE", key: null }); return; }
    const match = [...structure.header, ...structure.main, ...structure.footer, ...structure.overlay].find(n => n.target === `style:${id}`);
    if (match) postPreview({ type: "HOVER_NODE", key: match.key });
  };
  const previewSearchValue = (entry: SearchEntry): { text?: string; color?: string } | null => {
    const t = entry.target;
    if (t.type === "style" && t.key) {
      const g = STYLE_GROUPS.find(x => x.id === t.groupId);
      const f = g?.fields.find(x => x.key === t.key);
      if (!f) return null;
      const v = readStyle(design, f.key) ?? readStyle(shownDefaults, f.key) ?? f.defaultValue;
      if (v === undefined || v === "") return null;
      if (f.kind === "color" && typeof v === "string" && /^#/.test(v)) return { color: v, text: v };
      if (typeof v === "boolean") return { text: v ? "On" : "Off" };
      const s = String(v);
      return { text: s.length > 16 ? s.slice(0, 15) + "…" : s };
    }
    if (t.type === "copy" && t.key) {
      const v = design.copy?.[t.key];
      if (typeof v === "string" && v) return { text: v.length > 18 ? v.slice(0, 17) + "…" : v };
    }
    return null;
  };
  const wholeSiteRows: WholeSiteRow[] = WHOLE_SITE.map(([id, title]) => ({ id, title, count: STYLE_GROUPS.find(g => g.id === id)?.fields.length || 0, changed: changed.byGroup[id] }));
  const textHome: HomeHeading[] = TEXT_HEADINGS.map(h => ({ ...h, categories: h.groups.map(name => {
    const group = COPY_SCHEMA.find(g => g.group === name);
    return { id: name, title: name, blurb: TEXT_BLURBS[name] || "", changed: group ? changedCopyCount(group.fields, design) : 0 };
  }) }));
  const textChangedTotal = useMemo(() => leftTab === "text" ? COPY_SCHEMA.reduce((n, g) => n + changedCopyCount(g.fields, design), 0) : 0, [leftTab, design]);
  // The left panel is the page itself (its structure) for Page layout, Theme settings and Text & labels:
  // their settings open in the inspector on the right.
  const structureTab = leftTab === "sections" || leftTab === "style" || leftTab === "text";
  const navTab: LeftTab = structureTab ? "sections" : leftTab;
  const panelTitle = sidebarTabs.find(([id]) => id === navTab)?.[1];

  // Media › Where it's used: section names as Page layout shows them; a click opens that section.
  const mediaNames = useMemo(() => ({ surface: surfaceLabel, section: (s: any) => s.label || sectionTitle(s).label }), [templates]);
  const openMediaPlace = (place: UsagePlace) => {
    if (!place.templateId || !place.sectionId) return;
    goToResult({ target: { type: "section", templateId: place.templateId, sectionId: place.sectionId } } as SearchEntry);
  };

  const sectionTools = (
              <div className="studio-tools-menu"><ActionMenu label="Section tools" actions={[
                { label: "Auto-fit page for phones", icon: <Smartphone size={14} />,
                  onSelect: () => autoFitPage(false) },
                { label: selected ? "Copy selected section" : "Copy a section (select one first)", icon: <Copy size={14} />,
                  onSelect: () => { if (!selected) { say("ok", "Select a section in the list or the preview first, then copy it."); return; } setCopiedSection(JSON.parse(JSON.stringify(selected))); say("ok", "Section copied. Open any page, then Section tools › Paste copied section."); } },
                { label: copiedSection ? "Paste copied section" : "Paste (nothing copied yet)", icon: <Clipboard size={14} />,
                  onSelect: () => { if (!copiedSection) { say("warn", "Copy a section first with Section tools › Copy selected section."); return; } pasteSection(); } },
                { label: selected ? "Save selected section for reuse" : "Save a section for reuse (select one first)", icon: <Download size={14} />,
                  onSelect: () => { if (!selected) { say("ok", "Select a section first, then save it. Saved sections appear in Add section."); return; } saveSection(selected); } },
              ]} /></div>
  );
  const sidebarPanel = (
        <div className="studio-sidebar" aria-label="Editor panel" role="region" onFocusCapture={e => {
          // Stepping into a word that only one of checkout's pages has turns the page to it.
          const box = (e.target as Element).closest?.("[data-copy-key], [data-style-key]");
          const key = (box?.getAttribute("data-copy-key") || box?.getAttribute("data-style-key") || "").replace(/^regions\./, "");
          if (key && (showsAfterPaying(key) || troubleOf(key))) turnCheckout(key);
        }}>
          {!(fresh && (adding !== null || pickerOwner || brandKit)) && <div className="studio-panel-context">
            <strong>{fresh && structureTab ? "Parts" : panelTitle}</strong>
            <span>{structureTab ? (showGlobal ? `Every page · ${groupLabel(globalGroup)}` : template.label) + ` · ${sectionCount} ${sectionCount === 1 ? "section" : "sections"}` : `Previewing: ${showGlobal ? groupLabel(globalGroup) : template.label}`}</span>
            {fresh && structureTab && sectionTools}
          </div>}
          <div className="flex-1 overflow-auto" ref={sidebarScrollRef} onScroll={e => { tabScroll.current[navTab] = e.currentTarget.scrollTop; }}>
            {brandKit && <StudioBrandKit design={design} onPreview={setBrandChoice} onApply={applyBrandKit} onClose={() => setBrandKit(false)} />}
            <div hidden={brandKit}>
            {structureTab && adding !== null && !fresh && (
              <StudioSectionLibrary registry={SECTION_REGISTRY} design={design}
                themeTint={{
                  bg: String(readStyle(design, "bgColor") ?? readStyle(shownDefaults, "bgColor") ?? "#faf6ec"),
                  ink: String(readStyle(design, "textColor") ?? readStyle(shownDefaults, "textColor") ?? "#100f0d"),
                  accent: String(readStyle(design, "accentColor") ?? readStyle(shownDefaults, "accentColor") ?? "#e8402a"),
                }}
                surface={showGlobal ? globalGroup : template.id}
                surfaceLabel={showGlobal ? `Every page · ${groupLabel(globalGroup)}` : template.label}
                at={adding} total={sections.length}
                draw={drawParts} make={type => readySection(type, photosRef.current)}
                onPreview={setCandidate} onPick={addSection} onPickBestPlace={addSectionBestPlace} onPickPreset={addPreset}
                onDraftPreview={setDraftCandidate} onAddDraft={addDraftedSection} draftOpen={aiDraftOpen}
                onRenamePreset={renamePresetAsk} onDeletePreset={deletePresetNow}
                onRenameShared={renameSharedAsk} onDeleteShared={deleteSharedNow}
                onClose={() => setAdding(null)} />
            )}
            {structureTab && adding === null && pickerOwner && (
              <StudioBlockPicker key={blockPicker!} sectionLabel={sectionTitle(pickerOwner.section).label} choices={pickerChoices}
                onPreview={choice => setBlockCandidate(choice ? choice.make() : null)} onPick={addBlockFromPicker}
                onClose={() => setBlockPicker(null)} />
            )}
            {fresh && structureTab && adding === null && !blockPicker && !showGlobal && template.id === "cartPage" && (
              <StudioCheckoutSide after={after} trouble={trouble} onChange={(nextAfter, nextTrouble) => { setAfter(nextAfter); setTrouble(nextTrouble); }} />
            )}
            {structureTab && adding === null && !blockPicker && !showGlobal && (
              <StudioTemplateCard design={design} templateId={template.id} books={books} previewBookSlug={productSlug}
                onSwitch={id => { setTemplateId(id); setSelectedId(null); setBlockId(null); }}
                onPreviewBook={setProductSlug}
                onCreate={createTemplateAsk} onRename={renameTemplateAsk} onDelete={(base, id, name) => {
                  void askConfirm({ title: "Delete this template?", message: `“${name}” will be removed. Books and categories that use it show the default layout instead. You can undo this right after.`, confirmLabel: "Delete template" })
                    .then(ok => { if (ok) deleteTemplateNow(base, id, name); });
                }} />
            )}
            {structureTab && adding === null && !blockPicker && !showGlobal && !fresh && isProductTemplate(template.id) && (
              <StudioProductBlocks design={design} templateId={template.id} change={change}
                onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)} />
            )}
            {structureTab && adding === null && !blockPicker && template.id === "heroPage" && (
              <div className="studio-home-toggle">
                <label className="flex items-center justify-between gap-3 font-bold text-sm">
                  Show a Home page
                  <input type="checkbox" role="switch" checked={design.showHero !== false}
                    onChange={(e) => setStyle("showHero", e.target.checked ? undefined : false)} aria-describedby="studio-home-toggle-help" />
                </label>
                <p id="studio-home-toggle-help">
                  {design.showHero === false
                    ? "Off: the shop opens on the catalog. These sections are kept."
                    : "On: the shop opens on these sections."}
                </p>
                {design.showHero === false && (
                  <button type="button" className="mt-2 text-xs font-semibold underline text-amber-800 hover:text-amber-950" onClick={() => { setShowGlobal(false); setTemplateId("storefront"); setSelectedId(null); setBlockId(null); }}>
                    Open Shop page
                  </button>
                )}
              </div>
            )}
            {structureTab && adding === null && !blockPicker && !showGlobal && isPageTemplateId(template.id) && (pageText || !(design as any)[template.id]?.hidePageBody) && (
              <div className="studio-template-card"><StudioPageLayouts value={pageText?.settings.pageLayout} onPick={pickPageLayout} /></div>
            )}
            {structureTab && adding === null && !blockPicker && (template.id === "page" || template.id.startsWith("page:")) && !sections.some((s) => s.type === "PageContentSection") && (
              <div className="studio-notecard space-y-2" data-studio-panel="page-content">
                <p className="font-bold text-sm">The page text is fixed at the bottom</p>
                <p className="studio-hint">This page's title and text (written in Pages) always sit below every section here, so nothing can go under them. Make them a <b>Page content</b> section, then move it up or down like any other section. The page looks the same until you move it.</p>
                <button className={btn} onClick={() => {
                  const s = makeSection("PageContentSection", getSectionMeta("PageContentSection")?.defaults || {});
                  setList((l) => insertSection(l, s, insertPoint(partSurface, l)), { label: "Make page text movable" }); setSelectedId(s.id); setBlockId(null);
                }}>Make page text movable</button>
              </div>
            )}
            {structureTab && adding === null && !blockPicker && !fresh && <div className="studio-section-tools">
              <button className={`${btn} studio-add-cta`} onClick={() => setAdding(endAt)}><Plus size={14} /> Add section</button>
              {sectionTools}
            </div>}
            {structureTab && adding === null && !blockPicker && <StudioStructure structure={structure} hoverKey={hoverKey} selectedKey={selectedElement?.key || null} deviceLabel={REGION_DEVICE_LABELS[device]}
              pageLabel={template.label} showGlobal={showGlobal} group={globalGroup}
              groupCounts={Object.fromEntries(SECTION_GROUP_KEYS.map(k => [k, Array.isArray(design[k]) ? design[k].length : 0]))}
              onHover={key => postPreview({ type: "HOVER_NODE", key })}
              onHeader={fresh ? () => openHeader("main", true) : undefined}
              onFooter={fresh ? () => openFooter("main", true) : undefined}
              onOpen={item => { openStructureItem(item); if (!narrow || fresh) setListReturn(true); }}
              onOpenTarget={(target, label) => { openTarget(target, label); if (!narrow || fresh) setListReturn(true); }}
              onOverlay={overlay => { if (overlay !== "close") setMode("edit"); postPreview({ type: "OPEN_OVERLAY", overlay }); }}
              regionState={regionToggleState} onToggleRegion={toggleRegion}
              onGlobal={group => { setShowGlobal(true); setGlobalGroup(group); setSelectedId(null); setBlockId(null); }}
              onPage={() => { setShowGlobal(false); setSelectedId(null); setBlockId(null); }}>
              <StudioOutline key={showGlobal ? `__group:${globalGroup}` : template.id}
              sections={sections} selectedId={selectedId} blockId={blockId} device={device}
              hoveredId={hoverKey?.startsWith("s:") ? hoverKey.slice(2) : null}
              onHover={id => postPreview({ type: "HOVER_NODE", key: id ? `s:${id}` : null })}
              onRename={renameSection} actions={outlineActions} sharedBlocks={design.sharedBlocks || []} templateId={showGlobal ? "" : template.id}
              onSelect={(id, block) => { setSelectedId(id); setBlockId(block || null); setMobilePanel("settings"); highlight(id, true, block || null); }}
              onReorder={list => setList(() => list)} onPatch={(id, patch) => setList(list => patchSectionSettings(list, id, patch))}
              onAdd={setAdding} onQuickAdd={addSection} onApplyRecipe={applyRecipe} onAddBlock={openBlockPicker} onDuplicate={dupSection} onDelete={delSection}
              onToggle={id => setList(list => toggleSection(list, id))}
              parts={{ surface: partSurface, onOpen: openPart, hidden: partHidden, onToggle: togglePart }} />
            </StudioStructure>}
            <div hidden={leftTab !== "pages"}>
              <StudioPages menuLinks={slug => linksTo(menus, `/page/${slug}`)} onOpenMenu={openMenu} startNew={blankAsked} onNewPage={fresh ? () => { closePanel(); setPagesOpen(true); setAddingPage(true); } : undefined} pages={pages} setPages={setPages} say={say} onDraft={setDraftPage} onShow={showPageInPreview} openSlug={openPage} onBusy={setPageBusy}
                loadError={pageLoadError} onRetryLoad={loadPages}
                active={leftTab === "pages"}
                formatTitle={pageTitleFormat} fillSeoRequest={fillSeoRequest}
                onAddressChange={async (from, to, wasPublished) => {
                  const notes: string[] = [];
                  const links = menuLinksTo(designRef.current.menus, from);
                  if (links) {
                    change((d) => applyGlobalStyle(d, "menus", renamePageInMenus(d.menus, from, to), surfaceIds), { label: `Point menu links at /page/${to}` });
                    notes.push(`${links} menu link${links === 1 ? " now points" : "s now point"} to the new address (Publish to update the shop menu).`);
                  }
                  if (wasPublished) {
                    const next = redirectsAfterRename(await adminApi.getRedirects(), from, to);
                    if (next) { await adminApi.saveRedirects(next); notes.push(`/page/${from} now forwards to /page/${to}.`); }
                  }
                  return notes.join(" ");
                }}
                onReorder={(ordered) => {
                  const raw: any[] = Array.isArray(design.categories) ? design.categories : [...CATEGORIES];
                  const cats = raw.map((c, i) => (typeof c === "string" ? { id: `cat-${i}`, name: c, description: "", showInNav: true } : c));
                  setStyle("navOrder", intoWholeOrder(design, reslotPages(buildNavItems(cats, ordered, design.navOrder), ordered)));
                }}
                onEditSections={(slug) => { setShowGlobal(false); setTemplateId(`page:${slug}`); setSelectedId(null); setLeftTab("sections"); }} />
            </div>

            {leftTab === "themes" && (
              <StudioThemes design={design} published={published} unpublished={unpublished || dirtyDraft} savedThemes={savedThemes}
                presets={THEME_LIBRARY as any[]} currentPresetId={design.themeLibraryPreset} wearLook={wearLook} draw={drawDesign}
                previewingId={themePreview?.id || null} onPreview={setThemePreview}
                onSaveCurrent={saveCurrentAsTheme} onImport={file => importTheme(file)}
                onLoad={t => { setThemePreview(null); applySavedTheme(t); }} onPublish={publishSavedTheme}
                onRename={renameTheme} onDuplicate={duplicateTheme}
                onDownload={exportTheme} onSchedule={t => openSchedule(t.id)}
                onDelete={t => { void askConfirm({ title: "Delete saved theme?", message: `“${t.name}” will be removed from My themes. This can't be undone.`, confirmLabel: "Delete theme" }).then(ok => { if (ok) persistThemes(removeSavedTheme(savedThemes, t.id), "Theme deleted."); }); }}
                onApplyPreset={preset => { setThemePreview(null); applyLibraryTheme(preset); }}
                links={{ create: (d, name, days) => adminApi.createPreviewLink(d, name, days), list: () => adminApi.listPreviewLinks(), revoke: token => adminApi.revokePreviewLink(token) }}
                askConfirm={askConfirm} say={(kind, text) => say(kind, text)} />
            )}

            {leftTab === "media" && (
              <StudioMediaPanel lib={mediaLib} design={design} published={published} pages={pages} names={mediaNames}
                savedThemes={savedThemes} getVersions={fetchVersions} getStoredDesigns={fetchStoredDesigns}
                onDesignChange={(fn, label) => change(fn, { label })}
                onOpenPlace={openMediaPlace}
                onOpenPage={slug => { setLeftTab("pages"); setOpenPage({ slug, nonce: Date.now() }); }}
                say={say} askConfirm={askConfirm} />
            )}

            {leftTab === "menus" && (
              <>
                <div className="studio-nav-subtabs">
                  <div className="studio-segmented" role="tablist" aria-label="Navigation sections">
                    {([["all", "All"], ["links", "Menus"], ["order", "Header order"], ["categories", "Categories"]] as const).map(([id, label]) => (
                      <button key={id} type="button" role="tab" aria-selected={menusView === id} aria-pressed={menusView === id} onClick={() => setMenusView(id)}>{label}</button>
                    ))}
                  </div>
                </div>
                <div hidden={menusView !== "all" && menusView !== "categories"}>
                  <StudioCategories design={design} published={published} confirm={askConfirm} onChange={(c) => setStyle("categories", c)}
                    onReorder={(c) => change(d => ({ ...d, categories: c, navOrder: intoWholeOrder(d, categoryNavOrder(d.categories ?? [...CATEGORIES], c, pages, d.navOrder)) }))}
                    onBooksChanged={(all) => setBooks(all.filter(b => b.status === "published" || !b.status))} />
                </div>
                <div hidden={menusView !== "all" && menusView !== "order"}>
                  <NavOrderPanel design={design} pages={pages} onChange={(o) => setStyle("navOrder", intoWholeOrder(design, o))} onSecondaryChange={(keys) => setStyle("secondaryNavKeys", keys)} />
                </div>
                <div hidden={menusView !== "all" && menusView !== "links"}>
                  <MenusPanel design={design} settings={settings} pages={pages} onChange={(m) => setStyle("menus", m)}
                    onRemove={(m, label) => {
                      change((d) => applyGlobalStyle(d, "menus", m, surfaceIds), { label: `Remove menu link “${label}”` });
                      say("warn", `Removed “${label}” from the menu.`, undoAction());
                    }} />
                </div>
              </>
            )}
            </div>
          </div>
        </div>
  );
  // ── Workbench (3.0 phase 1) ──
  const changeRows = useMemo((): ChangeRow[] => {
    const past = hist.pastLabels ?? hist.past.map(() => "Edit");
    const future = hist.futureLabels ?? hist.future.map(() => "Edit");
    const start = hist.past.length >= HISTORY_LIMIT ? "Earliest step kept" : "Where you started";
    return [start, ...past, ...future].map((label, i) => ({ label, state: i < past.length ? "past" : i === past.length ? "current" : "future" }));
  }, [hist]);
  const jumpHistory = (steps: number) => {
    setHist(h => jumpBy(h, steps));
    setToast(t => t?.action?.expect ? null : t);
  };
  const changesOpen = !narrow && workbench.open && workbench.tab === "changes";
  const deferredDesign = useDeferredValue(design);
  const sinceLive = useMemo(() => changesOpen ? summariseDiff(diffDesigns(normalizeForDiff(published), normalizeForDiff(deferredDesign), diffContext)) : null,
    [changesOpen, published, deferredDesign, normalizeForDiff, diffContext]);
  const liveDiffCount = useMemo(() => {
    if (!unpublished && !dirtyDraft) return 0;
    return diffDesigns(normalizeForDiff(published), normalizeForDiff(deferredDesign), diffContext).length;
  }, [unpublished, dirtyDraft, published, deferredDesign, normalizeForDiff, diffContext]);
  useEffect(() => { if (!unpublished && !dirtyDraft) setCompareLive(false); }, [unpublished, dirtyDraft]);
  const setupItems = useMemo(() => setupChecklist({
    design, defaults, policies: settings?.policies, phoneChecked: phoneSeen, healthIssues, siteIssues: site.history.length && site.history[site.history.length - 1].failed === 0 ? site.history[site.history.length - 1].issues : null,
    published: settings?.design || publishedNow ? published : null,
  }), [design, defaults, settings, phoneSeen, healthIssues, site.history, publishedNow, published]);
  const goSetup = (item: SetupItem) => {
    const go = item.go;
    if (!go) return;
    if (go.kind === "target") openTarget(go.target, item.title);
    else if (go.kind === "tab") selectRail(go.tab);
    else if (go.kind === "device") { setDevice(go.device); setMobilePanel("preview"); }
    else if (go.kind === "health") openHealth();
    else if (go.kind === "brand") openBrandKit();
    else if (go.kind === "publish") {
      if (!unpublished && !dirtyDraft) say("ok", "Make a change first: there's nothing new to publish.");
      else setConfirmAction("publish");
    }
  };
  // The new screen has no strip under the page: the Workbench is there only while it is open.
  const workbenchPanel = !narrow && (!fresh || workbench.open) && (
    <StudioWorkbench open={workbench.open} tab={workbench.tab}
      onOpen={openWorkbench} onCollapse={() => setWorkbench(w => ({ ...w, open: false }))}
      healthIssues={healthIssues}
      health={<HealthFindings run={runHealth} runKey={healthRun + 1} onResult={setHealthIssues}
        pageLabel={showGlobal ? `Every page · ${groupLabel(globalGroup)}` : template.label} deviceLabel={REGION_DEVICE_LABELS[device].toLowerCase()}
        designResults={workbench.open && workbench.tab === "health" ? [...designChecks(design), designSize(design)] : []} onShow={showFinding} onFix={fixFinding} site={sitePanel} />}
      changes={{ rows: changeRows, onJump: jumpHistory, sinceLive, blocked: inlineEditing ? "Finish the text edit in the preview first" : null }}
      setup={{ items: setupItems, onGo: goSetup }} />
  );
  const simFilter = simVision === "deuteranopia" ? "url(#studio-vision-deuteranopia)"
    : simVision === "protanopia" ? "url(#studio-vision-protanopia)"
    : simVision === "tritanopia" ? "url(#studio-vision-tritanopia)"
    : simVision === "grayscale" ? "grayscale(100%)"
    : simVision === "low-contrast" ? "blur(1.2px) contrast(0.75)"
    : undefined;
  const resetSim = () => { setSimVision("none"); setSimReducedMotion(false); setSimFocusRings(false); setSimThemeMode("default"); };
  const simSummary = [
    simVision !== "none" ? `Vision: ${simVision}` : "",
    simReducedMotion ? "Reduced motion" : "",
    simFocusRings ? "Focus rings" : "",
    simThemeMode !== "default" ? `Theme: ${simThemeMode}` : "",
  ].filter(Boolean).join(" · ");

  const barShown = !fresh || (viewTools && !narrow) || previewStatus === "error";
  const canvasPanel = (
        <main className="studio-canvas" data-mode={mode} data-compare={compareLive ? "true" : undefined}>
          <svg aria-hidden="true" className="rp-sr-only">
            <defs>
              <filter id="studio-vision-deuteranopia"><feColorMatrix type="matrix" values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0" /></filter>
              <filter id="studio-vision-protanopia"><feColorMatrix type="matrix" values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0" /></filter>
              <filter id="studio-vision-tritanopia"><feColorMatrix type="matrix" values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0" /></filter>
            </defs>
          </svg>
          {fresh && !barShown && <span role="status" className="rp-sr-only">{previewStatus === "loading" ? "Loading preview…" : "Preview connected"}</span>}
          {barShown && <div className="studio-canvas-status">
            {fresh && <span className="studio-view-sizes" role="group" aria-label="Preview size">
              {([["desktop", Monitor, "Computer"], ["tablet", Tablet, "Tablet"], ["mobile", Smartphone, "Phone"]] as const).map(([d, Icon, name]) => (
                <button key={d} type="button" className={iconBtn} onClick={() => { setSplitView(false); setDevice(d); }} aria-label={`${name} preview`} title={`${name} preview`} aria-pressed={!splitView && device === d}><Icon size={15} aria-hidden="true" /></button>))}
              <button type="button" className={iconBtn} onClick={() => { setSplitView(on => !on); if (!splitView) setDevice("desktop"); }}
                aria-label="Split preview (Desktop and Phone)" title="Compare Desktop and Phone side by side" aria-pressed={splitView}><Columns2 size={15} aria-hidden="true" /></button>
            </span>}
            {!narrow && !fresh && <button type="button" className={`${iconBtn} studio-fold`} onClick={toggleFocus} aria-pressed={folded.left}
              aria-label={folded.left ? "Show the side panel" : "Hide the side panel"} title={folded.left ? "Show the side panel (\\)" : "Hide the side panel for a bigger preview (\\)"}>
              {folded.left ? <PanelLeftOpen size={15} aria-hidden="true" /> : <PanelLeftClose size={15} aria-hidden="true" />}</button>}<span className="studio-canvas-where">{template.label}{device === "desktop" && !splitView ? "" : splitView && !narrow ? " · Desktop + Phone" : ` · ${REGION_DEVICE_LABELS[device]} ${canvasWidth}px`}</span>{linkHint && mode === "edit" && <span role="status" data-studio-link-hint>Links don't open while you're editing. Press Browse to follow them.</span>}<span role="status" className={previewStatus === "ready" ? "rp-sr-only" : undefined}>{previewStatus === "loading" ? "Loading preview…" : previewStatus === "error" ? "Preview unavailable" : "Preview connected"}</span>{previewStatus === "error" && <button className={btn} onClick={() => setPreviewRevision(r => r + 1)}>Retry preview</button>}
            <button type="button" className="studio-compare-btn" data-studio-compare-live aria-pressed={compareLive}
              disabled={!unpublished && !dirtyDraft}
              title={unpublished || dirtyDraft ? "Peek at your live published shop without losing your draft" : "No unpublished changes to compare"}
              onClick={() => setCompareLive(c => !c)}>
              <Eye size={13} aria-hidden="true" /> {compareLive ? "Viewing live" : "Compare live"}
            </button>
            <div className="studio-sim-wrap" ref={simMenuRef}>
              <button type="button" className="studio-compare-btn" data-studio-sim-btn aria-expanded={simOpen} aria-pressed={simActive}
                title="Simulate vision conditions, reduced motion, or light/dark theme"
                onClick={() => setSimOpen(o => !o)}>
                Preview as…
              </button>
              {simOpen && (
                <div className="studio-sim-popover" data-studio-sim-popover role="dialog" aria-label="Preview simulator">
                  <label className="studio-sim-field">
                    <span>Vision simulation</span>
                    <select aria-label="Vision simulation" value={simVision} onChange={e => setSimVision(e.target.value as any)}>
                      <option value="none">Normal vision</option>
                      <option value="deuteranopia">Deuteranopia (red-green)</option>
                      <option value="protanopia">Protanopia (red-weak)</option>
                      <option value="tritanopia">Tritanopia (blue-yellow)</option>
                      <option value="grayscale">Grayscale</option>
                      <option value="low-contrast">Low contrast / blur</option>
                    </select>
                  </label>
                  <label className="studio-sim-check">
                    <input type="checkbox" checked={simReducedMotion} onChange={e => setSimReducedMotion(e.target.checked)} />
                    <span>Simulate reduced motion</span>
                  </label>
                  <label className="studio-sim-check">
                    <input type="checkbox" checked={simFocusRings} onChange={e => setSimFocusRings(e.target.checked)} />
                    <span>Show keyboard focus rings</span>
                  </label>
                  <div className="studio-sim-field">
                    <span>Shopper theme</span>
                    <div className="studio-seg-picker" role="group" aria-label="Simulated theme mode">
                      {(["default", "light", "dark"] as const).map(m => (
                        <button key={m} type="button" className="studio-seg-btn" aria-pressed={simThemeMode === m} onClick={() => setSimThemeMode(m)}>
                          {m[0].toUpperCase() + m.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                  {simActive && (
                    <button type="button" className="studio-link-button" onClick={resetSim}>Reset all</button>
                  )}
                </div>
              )}
            </div>
            {device === "desktop" && <label className="studio-zoom"><select className="studio-width-select" aria-label="Desktop preview screen width" title="Screen width" value={String(desktopWidth)} onChange={e => setDesktopWidth(Number(e.target.value) as DesktopWidth)}>
              {DESKTOP_WIDTHS.map(w => <option key={w} value={w}>{DESKTOP_WIDTH_LABELS[w]}</option>)}</select></label>}
            <ZoomControl zoom={zoom} fitPercent={Math.round(fitScale * 100)} onZoom={setZoom} />
            {fresh && <button type="button" className={iconBtn} aria-label="Close preview tools" title="Close preview tools" onClick={() => { setViewTools(false); setSplitView(false); setZoom("fit"); }}><X size={15} aria-hidden="true" /></button>}
            </div>}
          {simActive && (
            <div className="studio-sim-banner" role="status" data-studio-sim-banner>
              <span>Simulating: {simSummary}</span>
              <button type="button" onClick={resetSim}>Reset preview</button>
            </div>
          )}
          {compareLive && (
            <div className="studio-compare-banner" role="status" data-studio-compare-banner>
              <span>Viewing the live shop — your draft edits are safe</span>
              <button type="button" onClick={() => setCompareLive(false)}>Back to draft</button>
            </div>
          )}
          {mode === "browse" && !compareLive && !fresh && (
            <div className="studio-browse-banner" role="status" data-studio-browse-banner>
              <span>Browsing live links — switch to Edit to click &amp; select parts</span>
              <button type="button" onClick={() => setMode("edit")}>Switch to Edit</button>
            </div>
          )}
          {template.id === "productPage" && !books.some(b => b.slug === productSlug) ? <p className="studio-empty">Choose a book in “Page to edit” to preview this template.</p> :
          <div className="studio-preview-row" data-split={splitView && !narrow ? "true" : undefined} style={simFilter ? { filter: simFilter } : undefined}>
            <StudioPreviewFrame deviceWidth={canvasWidth} fill={fresh && zoom === "fit" && !splitView && (narrow || (device === "desktop" && desktopWidth === 1200))} zoom={splitView && !narrow ? "fit" : zoom} onFitScale={setFitScale} loading={previewStatus === "loading"} loadingText="Loading your shop preview…">
              <iframe ref={iframeRef} key={frameKey} src={frameUrl} title="Live preview" onLoad={onIframeLoad} className="w-full h-full border-0" />
            </StudioPreviewFrame>
            {splitView && !narrow && (
              <div className="studio-split-pane">
                <span className="studio-split-label">Phone · 390px</span>
                <StudioPreviewFrame deviceWidth={390} zoom="fit">
                  <iframe ref={splitIframeRef} key={`split:${frameKey}`} src={frameUrl} title="Phone split preview"
                    onLoad={() => { sendPreviewRef.current(); try { splitIframeRef.current?.contentWindow?.postMessage({ type: "STUDIO_MODE", mode: "browse" }, window.location.origin); } catch { /* ignore */ } }}
                    className="w-full h-full border-0" />
                </StudioPreviewFrame>
              </div>
            )}
          </div>}
          {workbenchPanel}
        </main>
  );
  const inspectorPanel = selected && (
          <>
          {!showGlobal && template.id === "heroPage" && design.showHero === false && (
            <div className="m-3 mb-0 p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-xs space-y-2" role="status">
              <p className={`font-semibold ${fresh ? "pr-10" : ""}`}>Your site opens straight on the Shop page, so Home sections aren&apos;t shown.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btn} onClick={() => { setShowGlobal(false); setTemplateId("storefront"); setSelectedId(null); setBlockId(null); }}>Open Shop page</button>
                <button type="button" className={btn} onClick={() => setStyle("showHero", undefined)}>Turn on Home page</button>
              </div>
            </div>
          )}
          <StudioInspector openAt={partOpenAt} openSticker={pickedSticker?.section === selected.id ? pickedSticker : null} onStickerOpened={() => setPickedSticker(null)} onPhone={() => setDevice("mobile")} onShowSticker={id => postPreview({ type: "STICKER_SHOW", stickerId: id })} design={design} section={selected}
            onSaveColours={colours => { const id = selected.id; void saveColoursAs(colours, (d, scheme) => updateSectionsById(d, [id], s => ({ ...s, settings: { ...s.settings, ...sectionColourPatch(s.settings, { scheme }) } }))); }} blockId={blockId} onSelectBlock={setBlockId} colorSchemes={partSchemes}
            device={device} sharedBlocks={design.sharedBlocks || []} onSaveShared={saveSharedBlock} onPatchShared={patchSharedBlock} onInsertShared={insertSharedBlock}
            onAddBlock={() => openBlockPicker(selected.id)} onCopyBlock={id => copyBlockNow(selected, id)}
            canPasteBlock={canPasteBlock(copiedBlock, selected?.type)} onPasteBlock={afterId => pasteBlockNow(selected, afterId)}
            onPatch={patchSelected} onDuplicate={() => dupSection(selected.id)} onDelete={() => delSection(selected.id)}
            onToggle={() => setList((l) => toggleSection(l, selected.id))} onNotice={(text) => say("ok", text)}
            onMoveSection={moveSelectedSection} sectionRoom={(() => { const i = sections.findIndex(x => x.id === selected?.id); return { up: i > 0, down: i >= 0 && i < sections.length - 1 }; })()}
            onReplayMotion={() => { setMode("edit"); postPreview({ type: "HIGHLIGHT_SECTION", instanceId: selected.id, blockId: null, scroll: true }); setTimeout(() => postPreview({ type: "MOTION_REPLAY", sectionId: selected.id }), 450); }}
            arranging={arrangeId === selected?.id} onArrange={on => { setArrangeId(on ? selected.id : null); if (on) setMode("edit"); }} docked={fresh} partLayout={{ list: selectedLayouts, make: asLayout, draw: drawParts, onPick: pickLayout }} onClose={() => { setSelectedId(null); setBlockId(null); setMobilePanel(fresh ? "outline" : "preview"); }}
            backLabel={narrow && !fresh ? undefined : showGlobal ? groupLabel(globalGroup) : template.label} />
          </>
  );

  // Nothing selected: the inspector shows Whole site (Theme settings) or, from the rail, Text & labels.
  const backToWholeSite = () => { toSettings("style"); setStyleCategory(null); setStyleFocus(null); setStyleSearch(""); };
  // Under the title of whatever is open: every page or only this one, and the screen size.
  const styleScopeChips = <ScopeChips scope={styleScope} onScope={setStyleScope} pageLabel={template.label}
    pageDisabled={parseAltSurface(template.id)?.base === "collectionPage"} device={device} onDevice={setDevice} />;
  /** New screen: what a few categories show besides their settings. */
  const categoryExtra = (id: string, topic?: string) =>
    id === "header" && topic === "announcement" ? <StudioAnnouncements design={design} change={change} onNotice={(text, canUndo) => say("ok", text, canUndo ? undoAction() : undefined)} />
    : id === "schemes" ? <StudioColorSchemes design={design} change={change} confirm={askConfirm} onNotice={(text, canUndo) => say("ok", text, canUndo ? undoAction() : undefined)} />
    : id === "type" ? <StudioOwnFonts design={design} change={change} />
    : id === "tokens" && !topic ? <>
      <StudioScalePreview design={design} />
      <StudioTokenGovernance design={design} defaults={defaults} guardrails={brandGuardrails} onToggleGuardrails={setBrandGuardrails}
        onSnapColors={palette => { change(d => snapSectionColorsToBrand(d, palette), { label: "Snap section colours to brand palette" }); say("ok", "Off-palette section colours snapped to your brand palette.", undoAction()); }} />
    </> : null;
  /** New screen: a category is a short list of the things in it; each opens on its own page. */
  const renderTopicCategory = (group: StyleGroup, note: string) => {
    const at = `style:${group.id}`, topics = styleTopicsFor(group, group.fields.filter(f => fieldApplies(group, f)));
    const render = ({ group: g, field }: PickedField) => renderStyleField(g, field);
    const pages = topicPages(topics, render, styleValues.changed, fieldFocus?.key);
    const open = pages.length === 1 ? pages[0] : topicAt?.at === at ? pages.find(x => x.id === topicAt.id) : undefined;
    const extra = categoryExtra(group.id, pages.length > 1 ? open?.id : undefined);
    return <div data-studio-panel={at}>
      {open && pages.length > 1 ? <TopicHead back={group.title} title={open.title} onBack={() => setTopicAt(null)} />
        : <CategoryHeader title={group.title} blurb={blurbFor(group, group.id)} backLabel="Whole site" onBack={() => setStyleCategory(null)} extra={note ? <p className="studio-scope-note">{note}</p> : undefined} />}
      {styleScopeChips}
      <div className="studio-topic-body">
        {group.id !== "type" && extra}
        {open ? open.render() : <TopicList pages={pages} label={group.title} onOpen={id => setTopicAt({ at, id })} />}
        {group.id === "type" && !open && extra}
      </div>
    </div>;
  };
  /** New screen: the short list of words that is open inside a text category. */
  const openWords = (() => {
    const g = fresh && topicAt?.at === `copy:${textCategory}` ? COPY_SCHEMA.find(x => x.group === textCategory) : undefined;
    return g && textSubsectionsFor(g).find(l => l.title === topicAt!.id);
  })();
  /** A list of checkout's words opens: the page turns to where those words are. */
  const turnToWords = (list: { fields: { key: string }[] }) => {
    const keys = list.fields.map(f => f.key), paid = keys.filter(showsAfterPaying), wrong = keys.filter(troubleOf);
    if (paid.length > keys.length / 2) openPaid(paid.every(afterPayingAs) ? afterPayingAs(paid[0]) : undefined);
    else if (wrong.length > keys.length / 2) openTrouble(troubleOf(wrong.find(key => key === "coCardPaymentError") || wrong[0])!);
    else if (template.id === "cartPage") { setAfter(null); setTrouble(null); }
  };
  /** Find (or a pinned setting) goes to a setting: the thing it belongs to opens. */
  useEffect(() => {
    if (!fresh || !fieldFocus) return;
    const group = STYLE_GROUPS.find(g => g.id === styleCategory), id = group && topicWith(styleTopicsFor(group), fieldFocus.key);
    if (group && id) setTopicAt({ at: `style:${group.id}`, id });
    const words = COPY_SCHEMA.find(g => g.group === textCategory), at = words && topicOfWord(words, fieldFocus.key);
    if (words && at) setTopicAt({ at: `copy:${words.group}`, id: at });
  }, [fieldFocus]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Which card and wallet pictures the shop shows (Theme settings › Payment icons, and the footer's own panel). */
  const paymentIcons = <div className="space-y-4">
    {PAYMENT_BADGE_OPTIONS.map((o) => {
      const cur = resolveFooterBadges(design, settings);
      const on = cur.includes(o.id);
      return (
        <label key={o.id} className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={on}
            onChange={() => setStyle("footerBadges", on ? cur.filter((x: string) => x !== o.id) : [...cur, o.id])} />
          {o.label}
        </label>
      );
    })}
    <button type="button" className={btn} onClick={() => setStyle("footerBadges", undefined)}>Reset to Settings › Payments</button>
  </div>;

  const settingsInspector = settingsView && (
          <aside className="studio-inspector studio-settings-inspector" aria-label={settingsView === "text" ? "Text & labels" : "Theme settings"} data-studio-settings-inspector={settingsView}>
            {styleHome && <header className="studio-inspector-head studio-settings-head">
              <div>{!narrow && !fresh && <button type="button" className="studio-back" onClick={() => selectRail("sections")} aria-label={`Back to ${showGlobal ? groupLabel(globalGroup) : template.label}`}><ArrowLeft size={14} aria-hidden="true" /> {showGlobal ? groupLabel(globalGroup) : template.label}</button>}<h2>Whole site</h2><p>Applies to every page.</p></div>
            </header>}
            {settingsView === "text" && !textCategory && <header className="studio-inspector-head studio-settings-head">
              <div><button type="button" className="studio-back" onClick={backToWholeSite}><ArrowLeft size={14} aria-hidden="true" /> Whole site</button><h2>Text &amp; labels</h2></div>
            </header>}
            {styleHome && styleScopeChips}
            <div className="studio-settings-body" ref={settingsScrollRef} onScroll={e => { tabScroll.current[`inspector:${leftTab}`] = e.currentTarget.scrollTop; }}>
            {(styleHome || (styleOpen && !styleFocus && styleSearch.trim())) && <div className="studio-settings-search">
              <input className="studio-search" aria-label="Search style settings" placeholder="Search colours, fonts, spacing…" value={styleOpen ? styleSearch : ""}
                onChange={e => { if (!styleOpen) toSettings("style"); setStyleSearch(e.target.value); if (e.target.value) setStyleFocus(null); }} />
              {styleOpen && styleSearch && <button type="button" className="studio-search-clear" onClick={() => setStyleSearch("")}>Clear search</button>}
            </div>}
            {styleOpen && !styleFocus && styleSearch.trim() && styleScopeChips}
            {styleHome && <WholeSiteRows rows={wholeSiteRows} onOpen={openStyleCategory} />}
            {styleHome && fresh && <StudioLooks design={design} looks={THEME_LIBRARY as any[]} wear={wearLook} onUse={applyLibraryTheme} draw={drawDesign} first={2} onAll={() => openStyleCategory("themeLook")} />}
            {styleHome && !showGlobal && (
              <StudioPageOverrides design={design} surface={template.id} pageLabel={template.label}
                onUseAll={key => change(d => writeDesignValue(d, key, undefined, { surface: template.id }))}
                onMakeAll={(key, value) => change(d => writeDesignValue(d, key, value, "all"))} />
            )}
            {styleHome && (
              <SettingsHome headings={themeHome} map={SHOP_MAP} onOpen={openStyleCategory} onShowOnPage={showOnPage}
                quickTasks={quickTasks} pinned={pinnedItems} onHoverCategory={onHoverStyleCategory}
                changedTotal={changed.total} onOpenChanged={() => openStyleCategory(CHANGED_CATEGORY)} />
            )}
            {styleOpen && !styleSearch.trim() && styleCategory && !styleFocus && (() => {
              const group = STYLE_GROUPS.find(g => g.id === styleCategory);
              const extra = EXTRA_STYLE_CATEGORIES[styleCategory];
              const isChangedView = styleCategory === CHANGED_CATEGORY;
              const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(styleCategory);
              const scopeNote = isChangedView ? "Everything that differs from the default. Reset one to go back."
                : local ? `Only ${template.label}. Reset a field to use the all-pages value.` : "";
              if (fresh && group && !REGION_GROUPS.some(r => r.id === group.id)) return renderTopicCategory(group, scopeNote);
              const subs = group ? subsectionsFor(group) : [];
              return (
                <div data-studio-panel={`style:${styleCategory}`}>
                  <CategoryHeader title={isChangedView ? "What I've changed" : extra?.title || group?.title || styleCategory}
                    blurb={isChangedView ? undefined : blurbFor(group, styleCategory)} backLabel="Whole site"
                    onBack={() => setStyleCategory(null)} extra={scopeNote ? <p className="studio-scope-note">{scopeNote}</p> : undefined} />
                  {!isChangedView && styleScopeChips}
                  {styleCategory === "themeLook" && <div className="px-4 pb-4 space-y-4">
                    <StudioLooks design={design} looks={THEME_LIBRARY as any[]} wear={wearLook} onUse={applyLibraryTheme} draw={drawDesign} />
                    <button type="button" className={`${btn} w-full justify-center`} onClick={() => setLeftTab("themes")}>Open Themes (thumbnails, preview, share links)</button>
                    <p className="studio-hint">Current look: {design.themeLibraryPreset === RISO_NOIR_ID ? "Riso Noir" : riso ? "Riso Press" : "Standard / custom"}. One click sets every colour, font and print detail; you can still change each one afterwards.</p>

                <button type="button" className={`${btnPrimary} w-full justify-center`} onClick={applyNoirLook}>Apply Riso Noir (black &amp; white)</button>
                <button type="button" className={`${btn} w-full justify-center`} onClick={installNoirHome}>Also install the Noir homepage layout</button>
                <button type="button" className={`${btn} w-full justify-center`} disabled={!riso} onClick={() => setStyle("themeStyle", "default")}>Turn off Riso print style</button>
                <button type="button" className={`${btn} w-full justify-center`} onClick={saveCurrentAsTheme}>Save current design as a theme…</button>
                  </div>}
                  {styleCategory === "header" && <div className="px-4 pb-4">
                    <StudioAnnouncements design={design} change={change}
                      onNotice={(text, canUndo) => say("ok", text, canUndo ? undoAction() : undefined)} />
                  </div>}
                  {styleCategory === "type" && <div className="px-4 pb-4"><StudioOwnFonts design={design} change={change} /></div>}
                  {styleCategory === "tokens" && (
                    <div className="px-4 pb-4 space-y-3">
                      <StudioScalePreview design={design} />
                      <StudioTokenGovernance
                        design={design}
                        defaults={defaults}
                        guardrails={brandGuardrails}
                        onToggleGuardrails={setBrandGuardrails}
                        onSnapColors={(palette) => {
                          change(d => snapSectionColorsToBrand(d, palette), { label: "Snap section colours to brand palette" });
                          say("ok", "Off-palette section colours snapped to your brand palette.", undoAction());
                        }}
                      />
                    </div>
                  )}
                  {styleCategory === "schemes" && <div className="px-4 pb-4">
                    <StudioColorSchemes design={design} change={change} confirm={askConfirm}
                      onNotice={(text, canUndo) => say("ok", text, canUndo ? undoAction() : undefined)} />
                  </div>}
                  {styleCategory === "paymentIcons" && <div className="px-4 pb-4 space-y-4">
                    <p className="studio-hint">Checkout itself always offers the methods enabled in Settings › Payments.</p>
                    {paymentIcons}
                  </div>}
                  {isChangedView && <div className="studio-changed-list">
                    {!changed.total && <p className="studio-empty">Nothing changed yet. Every theme setting uses its default.</p>}
                    {STYLE_GROUPS.filter(g => changed.byGroup[g.id]).map(g => (
                      <section key={g.id} className="studio-subsection">
                        <div className="studio-changed-group"><strong>{g.title}</strong>
                          <button type="button" className="studio-reset" onClick={() => setStyleCategory(g.id)}>Open category</button></div>
                        <div className="studio-subsection-body">{changedFields(g, design, defaults).map(f => renderStyleField(g, f))}</div>
                      </section>
                    ))}
                  </div>}
                  {group && (REGION_GROUPS.some(r => r.id === group.id)
                    ? <div className="px-4 pb-4"><StudioRegionBrowser groupId={group.id} fields={group.fields} device={device}
                        values={{ ...design.regions, ...(local ? design[template.id]?.regions : {}) }} onPick={openRegion} /></div>
                    : subs.map((sub, i) => (
                      <SettingsSubsection key={sub.title || i} title={sub.title} count={sub.fields.length}
                        changed={sub.fields.filter(f => isChanged(f, design, shownDefaults)).length}
                        defaultOpen={i === 0 || subs.length <= 2} keys={sub.fields.map(f => f.key)} focusKey={fieldFocus}>
                        {sub.fields.map(f => renderStyleField(group, f))}
                      </SettingsSubsection>
                    )))}
                </div>
              );
            })()}
            {styleOpen && styleFocus && !styleSearch && (() => {
              const focusGroup = STYLE_GROUPS.find(g => g.id === styleFocus.id)!;
              const pattern = STYLE_TARGET_FIELDS[styleFocus.label];
              const regionGroup = REGION_GROUPS.find(g => g.id === styleFocus.id);
              const region = regionGroup?.regions.find(r => r.label === styleFocus.label);
              // A part that spans several elements (the cookie banner) lists them to pick from.
              if (regionGroup && !region) return <div data-studio-panel="style-focus"><Group title={regionGroup.title} open>
                <StudioRegionBrowser groupId={regionGroup.id} fields={focusGroup.fields} device={device}
                  values={{ ...design.regions, ...(styleScope === "page" ? design[template.id]?.regions : {}) }} onPick={openRegion} />
              </Group></div>;
              const pickedAll = region ? regionStyleFields(focusGroup, region.id).map(f => ({ g: focusGroup, f })) : pattern
                ? STYLE_GROUPS.flatMap(g => g.fields.filter(f => pattern.test(f.key)).map(f => ({ g, f })))
                : focusGroup.fields.map(f => ({ g: focusGroup, f }));
              const picked = region ? pickedAll.filter(({ f }) => regionFieldDevice(f.key) === device) : pickedAll;
              return (
                <div className="studio-style-focus" data-studio-panel="style-focus">
                  <header className="studio-inspector-head studio-settings-head">
                    <div>
                      <button type="button" className="studio-back" onClick={() => { if (inspectorReturn) openElement(inspectorReturn); else if (listReturn) selectRail("sections"); else setStyleFocus(null); }}>
                        <ArrowLeft size={14} aria-hidden="true" /> {(() => {
                          // Back to the part it was opened from, else the category the owner came from, else Whole site.
                          const from = styleCategory && (EXTRA_STYLE_CATEGORIES[styleCategory]?.title || STYLE_GROUPS.find(g => g.id === styleCategory)?.title);
                          return inspectorReturn ? `Back to ${inspectorReturn.label || "the part"}` : listReturn ? (showGlobal ? groupLabel(globalGroup) : template.label) : from ? `Back to ${from}` : "Back to Whole site";
                        })()}</button>
                      <h2>{styleFocus.label}</h2>
                      <p>{picked.length} {picked.length === 1 ? "setting" : "settings"}</p>
                    </div>
                  </header>
                  {styleScopeChips}
                  <div className="px-4 py-4 space-y-4">
                    {region && <div className="studio-region-context">
                      <p className="studio-hint">{device === "desktop" ? "Applies to every screen size." : "Empty boxes follow the larger screen."}</p>
                      <div className="studio-region-actions">
                        <button type="button" className="studio-reset" onClick={() => resetRegion(styleFocus.id, region.id)}>Reset {REGION_DEVICE_LABELS[device].toLowerCase()} styling</button>
                        <button type="button" className="studio-reset" onClick={() => {
                          setTextCategory(region.copy || regionGroup!.copy); setCopyFilter(""); setStyleFocus(null); toSettings("text", inspectorReturn);
                        }}>Edit words in Text &amp; labels</button>
                      </div>
                    </div>}
                    {fresh ? (() => {
                      const list = picked.map(({ g, f }) => ({ group: g, field: f })), rest = region ? splitEssentials(list).rest : list;
                      return <>{region && renderPartFields(list, false)}
                        {topicsFor(rest).map(t => <section key={t.id} className="studio-topic-flat"><h3>{t.title}</h3><TopicSettings topic={t} renderField={({ group, field }) => renderStyleField(group, field)} showKey={fieldFocus?.key} /></section>)}</>;
                    })() : renderPartFields(picked.map(({ g, f }) => ({ group: g, field: f })))}
                  </div>
                </div>
              );
            })()}
            {styleOpen && !styleFocus && styleSearch.trim() && visibleStyleGroups.map(g => {
              const fields = g.fields;
              if (!fields.length) return null;
              const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(g.id);
              return <Group key={g.id} id={`style:${g.id}`} title={g.title} hint={local ? "This page only. Reset a field to inherit its global value." : "All pages"} open={Boolean(styleSearch || styleCategory)}>
                {REGION_GROUPS.some(group => group.id === g.id)
                  ? <StudioRegionBrowser groupId={g.id} fields={fields} device={device}
                    values={{ ...design.regions, ...(local ? design[template.id]?.regions : {}) }} onPick={openRegion} />
                  : fields.map(f => renderStyleField(g, f))}
              </Group>;
            })}
            {styleOpen && styleSearch && !STYLE_GROUPS.some(g => g.fields.some(f => (g.title + " " + f.label + " " + f.key).toLowerCase().includes(styleSearch.toLowerCase()))) && (
              <div className="studio-empty">
                <p>No matching settings here.</p>
                <button type="button" className="studio-link-button" onClick={() => openFindWith(styleSearch)}>
                  Search everywhere for “{styleSearch}” (Ctrl+K)
                </button>
              </div>
            )}

            {settingsView === "text" && (
              <div>
                {/* On the new screen the search and its filters belong to the full list; an open category is only its words. */}
                {!(fresh && !q && textView === "all" && textCategory) && <div className="px-4 py-3 border-b space-y-2">
                  <input value={copyFilter} onChange={(e) => setCopyFilter(e.target.value)} placeholder="Search any label or message…"
                    aria-label="Search text" className="w-full h-9 border border-neutral-300 rounded-lg px-3 text-xs" />
                  {!q && (
                    <div className="studio-text-toolbar">
                      <div className="studio-segmented" role="tablist" aria-label="Filter text by scope" data-studio-text-view>
                        {([["all", "All"], ["page", "On this page"], ["changed", `Changed${textChangedTotal ? ` (${textChangedTotal})` : ""}`]] as const).map(([id, label]) => (
                          <button key={id} type="button" role="tab" aria-selected={textView === id} onClick={() => { setTextView(id); if (id !== "all") setTextCategory(null); }}>
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="studio-text-io">
                        <button type="button" className="studio-reset" onClick={() => {
                          const blob = new Blob([exportCopyJson(design)], { type: "application/json" });
                          const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "storefront-copy.json"; a.click(); URL.revokeObjectURL(url);
                        }}>JSON</button>
                        <button type="button" className="studio-reset" onClick={() => {
                          const blob = new Blob([exportCopyCsv(design, COPY_SCHEMA)], { type: "text/csv" });
                          const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "storefront-copy.csv"; a.click(); URL.revokeObjectURL(url);
                        }}>CSV</button>
                        <button type="button" className="studio-reset" onClick={() => copyImportRef.current?.click()}>Import…</button>
                        <input ref={copyImportRef} type="file" accept=".json,.csv" className="rp-sr-only" aria-label="Import copy file" onChange={async (e) => {
                          const file = e.target.files?.[0]; e.target.value = "";
                          if (!file) return;
                          try {
                            const validKeys = new Set(COPY_SCHEMA.flatMap(g => g.fields.map(f => f.key)));
                            const { entries, skipped } = parseCopyImport(await file.text(), validKeys);
                            const count = Object.keys(entries).length;
                            if (!count) { say("err", "No matching text keys found in that file."); return; }
                            change(d => {
                              let next = d;
                              for (const [k, v] of Object.entries(entries)) next = applyGlobalStyle(next, `copy.${k}`, v, surfaceIds);
                              return next;
                            }, { label: `Import ${count} text labels` });
                            say("ok", `Imported ${count} label${count === 1 ? "" : "s"}${skipped ? ` (${skipped} skipped)` : ""}.`, undoAction());
                          } catch { say("err", "Couldn't read that copy file."); }
                        }} />
                      </div>
                    </div>
                  )}
                </div>}
                {!q && textView === "all" && !textCategory && <SettingsHome headings={textHome} onOpen={(id) => setTextCategory(id)}
                  changedTotal={textChangedTotal} changedNoun="label" onOpenChanged={() => setTextCategory(CHANGED_CATEGORY)} />}
                {!q && textView === "page" && (
                  <div className="px-4 py-3 space-y-3" data-studio-text-page>
                    <p className="studio-hint">Showing text groups used on <b>{template.label}</b>.</p>
                    {filterCopyGroupsForPage(COPY_SCHEMA, template.id).map((g, idx) => (
                      <SettingsSubsection key={g.group} title={g.group} count={g.fields.length}
                        changed={changedCopyCount(g.fields, design)} keys={g.fields.map(f => f.key)} focusKey={fieldFocus}
                        defaultOpen={idx === 0}>
                        {g.fields.map(f => <StudioCopyField key={f.key} field={f} design={design} settings={settings} aiWhere={g.group} onChange={value => setCopy(f.key, value)} />)}
                      </SettingsSubsection>
                    ))}
                  </div>
                )}
                {!q && textView === "all" && openWords && <TopicHead back={textCategory!} title={openWords.title || "Other words"} onBack={() => setTopicAt(null)} />}
                {!q && textView === "all" && textCategory && !openWords && <CategoryHeader title={textCategory === CHANGED_CATEGORY ? "Text I've changed" : textCategory}
                  blurb={textCategory === CHANGED_CATEGORY ? "Every label you rewrote. Reset one to go back to the default wording." : TEXT_BLURBS[textCategory]}
                  backLabel={listReturn ? (showGlobal ? groupLabel(globalGroup) : template.label) : "All text categories"} onBack={() => listReturn ? selectRail("sections") : setTextCategory(null)} />}
                {!q && (textView === "changed" || (textView === "all" && textCategory === CHANGED_CATEGORY)) && <div className="studio-changed-list">
                  {!textChangedTotal && <p className="studio-empty">No labels changed yet. Every word uses its default.</p>}
                  {COPY_SCHEMA.filter(g => changedCopyCount(g.fields, design)).map(g => (
                    <section key={g.group} className="studio-subsection">
                      <div className="studio-changed-group"><strong>{g.group}</strong>
                        <button type="button" className="studio-reset" onClick={() => { setTextView("all"); setTextCategory(g.group); }}>Open category</button></div>
                      <div className="studio-subsection-body">{g.fields.filter(f => typeof design.copy?.[f.key] === "string").map(f => <StudioCopyField key={f.key} field={f} design={design} settings={settings} aiWhere={g.group}
                        onChange={value => setCopy(f.key, value)} />)}</div>
                    </section>
                  ))}
                </div>}
                {q && !COPY_SCHEMA.some(g => g.fields.some(f => `${f.label} ${g.group} ${f.default} ${f.key}`.toLowerCase().includes(q))) && (
                  <div className="studio-empty">
                    <p>No matching text here.</p>
                    <button type="button" className="studio-link-button" onClick={() => openFindWith(copyFilter)}>
                      Search everywhere for “{copyFilter}” (Ctrl+K)
                    </button>
                  </div>
                )}
                {COPY_SCHEMA.map((g) => {
                  if (!q && (textView !== "all" || g.group !== textCategory)) return null;
                  const fs = g.fields.filter((f) => !q || `${f.label} ${g.group} ${f.default} ${f.key}`.toLowerCase().includes(q));
                  if (!fs.length) return null;
                  const fieldsList = fs.map(f => <StudioCopyField key={f.key} field={f} design={design} settings={settings} aiWhere={g.group}
                    onChange={value => setCopy(f.key, value)} />);
                  const wordLists = textSubsectionsFor(g), wordsAt = `copy:${g.group}`;
                  if (!q && fresh && wordLists.length > 1) {
                    return <div key={g.group} data-studio-panel={wordsAt} className="studio-topic-body">
                      {openWords ? <WordPage group={g} topic={openWords.title} focus={fieldFocus} renderWord={(f, name) => <StudioCopyField key={f.key} field={f} name={name} design={design} settings={settings} aiWhere={g.group} onChange={value => setCopy(f.key, value)} />} />
                        : <WordTopics group={g} design={design} shown={key => shownCopy(design, settings, key)} onTopic={id => { setTopicAt({ at: wordsAt, id }); if (g.group === "Checkout") turnToWords(wordLists.find(l => l.title === id)!); }} />}
                    </div>;
                  }
                  if (!q) return <div key={g.group} data-studio-panel={`copy:${g.group}`} className="px-4 pb-4 space-y-4">
                    {textSubsectionsFor(g).map((sub, i, all) => <SettingsSubsection key={sub.title || "all"} title={all.length > 1 ? sub.title : ""} noun="word"
                      /* Opens the short list holding the word being focused or searched for; otherwise the first one. */
                      count={sub.fields.length} changed={changedCopyCount(sub.fields, design)} keys={sub.fields.map(f => f.key)} focusKey={fieldFocus}
                      defaultOpen={(() => { const at = fieldFocus ? all.findIndex(x => x.fields.some(f => f.key === fieldFocus.key)) : -1; return at >= 0 ? i === at : i === 0; })()}>
                      {sub.fields.map(f => <StudioCopyField key={f.key} field={f} design={design} settings={settings} aiWhere={g.group} onChange={value => setCopy(f.key, value)} />)}
                    </SettingsSubsection>)}
                  </div>;
                  return (
                    <Group key={g.group} id={`copy:${g.group}`} title={g.group} open>
                      {fieldsList}
                    </Group>
                  );
                })}
              </div>
            )}

            </div>
          </aside>
  );

  const pickedDesign = useMemo(() => design, [selectedElement]);
  const selectedTabs = useMemo(() => selectedElement ? elementTabs(selectedElement, device, design, pickedDesign) : null, [selectedElement, device, design, pickedDesign]);
  /**
   * The open part's tools (parts with their own styling only): how many of its own settings are set in the
   * current scope and screen size, Reset part, and Copy look / Paste look between parts.
   */
  const partTools = (() => {
    const regionId = selectedElement?.region;
    const groupId = regionId ? REGION_GROUPS.find(g => g.regions.some(r => r.id === regionId))?.id : undefined;
    const group = groupId ? STYLE_GROUPS.find(g => g.id === groupId) : undefined;
    if (!selectedElement || !regionId || !groupId || !group) return undefined;
    const name = selectedElement.label || "this part";
    const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(groupId);
    const own = (local ? design[template.id]?.regions : design.regions) || {};
    const shown = { ...design.regions, ...(local ? design[template.id]?.regions : {}) };
    const suffixes = regionStyleFields(group, regionId, device).map(f => f.key.slice(("regions." + regionKey(regionId, "", regionFieldDevice(f.key))).length));
    return {
      changed: partChangedCount(own, regionId, device),
      idle: local ? `Same as all pages` : device !== "desktop" ? "Same as the larger screen" : "Default look",
      onReset: () => { resetRegion(groupId, regionId, `Reset ${name}`); say("ok", `${name} is back to ${local ? "the all-pages look" : device !== "desktop" ? "the larger screen's look" : "its default look"}.`, undoAction()); },
      onCopyLook: () => {
        setCopiedLook({ look: readPartLook(shown, regionId, device), label: name, from: regionId });
        say("ok", `Look copied from ${name}. Open another part and choose Paste look.`);
      },
      pasteFrom: copiedLook && copiedLook.from !== regionId ? copiedLook.label : undefined,
      onPasteLook: () => {
        if (!copiedLook) return;
        const before = designRef.current;
        const writes = pasteLookWrites(copiedLook.look, regionId, device, suffixes);
        const next = writes.reduce((d, w) => local ? applyPageStyle(d, template.id, w.path, w.value) : applyGlobalStyle(d, w.path, w.value, surfaceIds), before);
        // Nothing to change: say so, and offer no Undo (it would undo an earlier edit).
        if (designEqual(next, before)) { say("ok", `${name} already looks like ${copiedLook.label}.`); return; }
        change(() => next, { label: `Paste look from ${copiedLook.label}` });
        say("ok", `${name} now looks like ${copiedLook.label}.`, undoAction());
      },
    };
  })();
  // The usual size of each part, noted from how it was drawn while it had no size of its own.
  const usualSizes = useRef(new Map<string, number>());
  /** `own` is the saved size (undefined or 0 is automatic); the drawn size only counts as usual while it is. */
  const usualSize = (field: string, own: number | undefined, drawn: number | undefined) => {
    const key = `${selectionKey}|${device}|${field}`;
    if (!own && drawn && !usualSizes.current.has(key)) usualSizes.current.set(key, drawn);
    return usualSizes.current.get(key);
  };
  const openPanel = (tab?: "words") => { if (tab) setPartOpenAt({ id: tab, nonce: Date.now() }); setInspectorTab(tab); setQuickFor(null); setMobilePanel("settings"); };
  const clearSelection = () => { setQuickFor(null); setSelectedId(null); setBlockId(null); setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); };
  const numberOr = (raw: any) => raw === "" || raw === undefined || raw === null || !Number.isFinite(Number(raw)) ? undefined : Number(raw);
  const quickEdit = (() => {
    if (fresh ? !selectedElement : !quickOpen) return null;
    if (selectedElement && selectedTabs) {
      const e = splitEssentials([...selectedTabs.style, ...selectedTabs.layout]);
      const own = (x: PickedField) => readStyle(styleScope === "page" && PAGE_STYLE_GROUPS.has(x.group.id) ? design[template.id] : design, x.field.key);
      const set = (x: PickedField) => (v: any) => setScopedStyle(x.group.id, x.field.key, v);
      const short = (x: PickedField) => splitFieldLabel(partFieldLabel(x.field.label)).title;
      // Book cards keep a phone size of their own, so a phone preview changes that one.
      const phoneField = e.size && device === "mobile" ? e.size.group.fields.find(x => x.key === `${e.size!.field.key}Mobile`) : undefined;
      const sized = e.size && phoneField ? { group: e.size.group, field: phoneField } : e.size;
      const f = sized?.field as Extract<StyleField, { kind: "range" | "number" }> | undefined;
      let size: QuickSize | undefined;
      if (sized && f) {
        const mine = numberOr(own(sized)) || undefined;
        const drawn = (/(title|heading)/i.test(f.key) ? selectionRect?.heading || selectionRect?.text : selectionRect?.text) || undefined;
        size = { label: short(sized), value: mine, base: numberOr(f.defaultValue) || usualSize(f.key, mine, drawn),
          min: f.min || 8, max: f.max, step: f.step, suffix: f.suffix, set: set(sized) };
      }
      const colors: QuickColor[] = e.colors.map(x => ({ key: x.field.key, label: short(x), value: styleFieldValue(x.group, x.field), set: set(x) }));
      // On a book card the everyday choices are its photo shape and whether the price shows.
      const isCard = isShopCard(selectedElement.label || "");
      const products = isCard ? STYLE_GROUPS.find(g => g.fields.some(x => x.key === "imageAspectRatio")) : undefined;
      const cardField = (key: string): PickedField | undefined => { const field = products?.fields.find(x => x.key === key); return field && { group: products!, field }; };
      const select = cardField("imageAspectRatio") || e.rest.find(x => x.field.kind === "select" && /(Shape|Ratio|ImageFit|Style|Layout)$/.test(x.field.key));
      const choice: QuickChoice | undefined = select && select.field.kind === "select" ? { key: select.field.key, label: select.field.key === "imageAspectRatio" ? "Photo shape" : short(select), value: styleFieldValue(select.group, select.field), options: select.field.options, set: set(select) } : undefined;
      const actions: QuickAction[] = [];
      if (selectedTabs.words.length) actions.push({ label: "Edit words", run: () => openPanel("words") });
      const price = cardField("showCardPrice");
      if (price) { const on = styleFieldValue(price.group, price.field) !== false; actions.push({ label: on ? "Hide price" : "Show price", run: () => setScopedStyle(price.group.id, price.field.key, !on) }); }
      const region = selectedElement.region;
      if (region && !selectedTabs.required && selectedTabs.visibility.length) actions.push({ label: "Hide", run: () => { toggleRegion(region, false); clearSelection(); say("ok", `${selectedElement.label} is hidden on ${REGION_DEVICE_LABELS[device].toLowerCase()}.`, undoAction()); } });
      actions.push({ label: "More…", run: () => openPanel() });
      // "On Home" only when everything offered here really stays on that page (Hide is always shop-wide).
      const written = [...e.colors, ...(sized ? [sized] : []), ...(select ? [select] : []), ...(price ? [price] : [])];
      const pageOnly = styleScope === "page" && !actions.some(a => a.label === "Hide") && written.every(x => PAGE_STYLE_GROUPS.has(x.group.id));
      const note = pageOnly ? `On ${template.label}` : isCard ? "Changes every card" : "Changes every page";
      return { title: selectedElement.label || "Page part", note, size, colors, choice, actions };
    }
    if (!selected) return null;
    const actions: QuickAction[] = [];
    let size: QuickSize | undefined, colors: QuickColor[] = [];
    if (!blockId) {
      const s = selected.settings, phone = device === "mobile", key = phone ? "mobileHeadingSize" : "headingSize";
      size = { label: "Heading size", value: numberOr(s[key]) || undefined, base: usualSize(key, numberOr(s[key]), selectionRect?.heading), min: phone ? 12 : 14, max: 120, suffix: "px", set: v => patchSelected({ [key]: v }) };
      colors = ([["bgColor", "Background"], ["headingColor", "Heading"]] as const).map(([k, label]) => ({ key: k, label, value: s[k], set: (v: string) => patchSelected({ [k]: v }) }));
    }
    actions.push({ label: "Edit words", run: () => openPanel() }, { label: "More…", run: () => openPanel() });
    return { title: blockId ? "Block" : sectionTitle(selected).label, note: blockId ? "This block" : "This section", size, colors, choice: undefined, actions: blockId ? actions.slice(0, 1) : actions };
  })();
  /** What a right click on the page offers: this spot first (its words, its picture), then its look, then add, move and copy. */
  const pageMenuItems = (spot: PageMenuSpot): PageMenuItem[] => {
    const icon = (Icon: typeof Eye) => <Icon size={17} aria-hidden="true" />;
    /** Colours as pictures: picked right here, and the page changes at once without a panel. "Yours…" needs the three boxes, so it opens them. */
    const colours = (label: string, now: PlaceColours, pick: (scheme: string, name: string) => void, yours: () => void, noPage = false): PageMenuItem => {
      const picked = colourNow(now), tiles = colourTiles(colorSchemes, design).filter(t => t.id || !noPage);
      return { label, icon: icon(Palette), across: (tiles.length + 1) % 4 === 0 ? 4 : 5, items: [
        ...tiles.map(t => ({ label: t.name, on: picked === t.id, art: <ColourPicture design={design} background={t.background} text={t.text} />, onPick: () => { if (picked !== t.id) pick(t.id, t.name); } })),
        { label: "Yours…", on: picked === "yours", art: <span className="studio-choice-aa" data-any><Plus size={18} /></span>, onPick: yours },
      ] };
    };
    const spaces = (now: string, pick: (id: (typeof SPACES)[number]["id"], name: string) => void): PageMenuItem => ({ label: "Space around it", icon: icon(MoveVertical), items: SPACES.map(s => ({ label: s.label, on: now === s.id, onPick: () => { if (now !== s.id) pick(s.id, s.label); } })) });
    const words = spot.words && { label: "Edit the words", icon: icon(Type), onPick: () => postPreview({ type: "MENU_WORDS" }) };
    if (spot.element) {
      const el = spot.element, tabs = elementTabs(el, device, design), state = el.region ? regionToggleState(el.region) : null;
      const open = (id?: string) => () => { fromPageRef.current({ ...spot.raw, type: "STUDIO_ELEMENT", settings: true }); if (id) { setSelectedElement(cur => cur && { ...cur, own: true }); setPartOpenAt({ id, nonce: Date.now() }); } };
      const topics = topicsFor([...tabs.visibility, ...tabs.style, ...tabs.layout]);
      // The header and the footer are picked as a whole from any of their pieces; elsewhere the layout is the page's own.
      const root = structurePath(structure, el.key)[0], frame = root === "Header" ? "header" as const : root === "Footer" ? "footer" as const : null;
      const layouts = layoutPicks(frame || "page", design, template.id, pages, firstCover(books));
      const layout: PageMenuItem | null = layouts && { label: layouts.title, icon: icon(LayoutTemplate), across: 2, items: layouts.picks.map(p => ({ label: p.label, on: p.on, art: p.art, onPick: () => {
        if (p.on) return;
        if (p.needsPages && !pagesReady) { if (pageLoadError) loadPages(); say("warn", "Your pages are still loading, and this layout needs them. Try again in a moment."); return; }
        change(p.write, { label: p.step }); say("ok", `${layouts.title}: ${p.label}.`, undoAction());
      } })) };
      const look = frame === "footer" ? footerColours(design) : frame ? placeColours(headerLook(design), frame) : null;
      const frameColours = look && colours(frame === "footer" ? "Footer colours" : "Header colours", look,
        (scheme, name) => change(d => (frame === "footer" ? writeFooterColours(d, { scheme }, colorSchemes) : writePlaceColours(d, "header", { scheme })), { label: `${frame === "footer" ? "Footer" : "Header"}: colours: ${name.toLowerCase()}` }),
        () => { if (frame === "footer") openFooter("main"); else openHeader("main"); flashPanel("[data-studio-colours]"); }, frame === "footer" && dotsOn(design));
      // One thing on the page: a colour behind it with words that suit, and the room above and below it.
      const own = (suffix: string) => [...tabs.style, ...tabs.layout].find(x => el.region && x.field.key.startsWith("regions.") && x.field.key.endsWith(suffix));
      const behind = own("Background"), ink = own("Color"), above = own("MarginTop"), below = own("MarginBottom");
      const scope = isShopSurface(template.id) || template.id === "productPage" ? "all" : isBookSurface(template.id) || smallPage(template.id) ? "page" : styleScope;
      const now = (x: PickedField) => String(readStyle(scope === "page" ? design[template.id] : design, x.field.key) ?? "");
      const write = (values: [PickedField, any][], label: string) => change(d => values.reduce((next, [x, v]) => (scope === "page" && PAGE_STYLE_GROUPS.has(x.group.id) ? applyPageStyle(next, template.id, x.field.key, v) : applyGlobalStyle(next, x.field.key, v, surfaceIds)), d), { label });
      const tile = behind && ink && (now(behind) || now(ink) ? colourTiles(colorSchemes, design).find(t => t.id && t.background === now(behind) && t.text === now(ink))?.id : "");
      const room = above && below ? [now(above), now(below)] : [], air = device === "mobile" ? 40 : 72;
      return tidyMenu([
        words,
        { label: "Settings", icon: icon(SlidersHorizontal), onPick: open() },
        { label: "Change its look", icon: icon(SlidersHorizontal), items: topics.map(t => ({ label: t.title, icon: <TopicMark icon={t.icon} size={17} />, onPick: open(t.id) })) },
        "line",
        layout, frameColours,
        !frame && behind && ink && colours("Colours", { scheme: tile || "", ...(tile === undefined && { background: now(behind), text: now(ink) }) },
          (scheme, name) => { const t = colourTiles(colorSchemes, design).find(x => x.id === scheme)!; write([[behind, scheme ? t.background : undefined], [ink, scheme ? t.text : undefined]], `${el.label}: colours: ${name.toLowerCase()}`); }, open("region-colours")),
        !frame && above && below && spaces(room.every(v => v === "8") ? "cosy" : room.every(v => v === String(air)) ? "airy" : "normal",
          (id, name) => { const v = id === "cosy" ? 8 : id === "airy" ? air : undefined; write([[above, v], [below, v]], `${el.label}: space: ${name.toLowerCase()}`); }),
        "line",
        state && !state.required && { label: `Hide on ${{ desktop: "computers", tablet: "tablets", mobile: "phones" }[device]}`, icon: icon(EyeOff), onPick: () => { toggleRegion(el.region!, false); say("ok", `${el.label} is hidden on ${REGION_DEVICE_LABELS[device].toLowerCase()}.`, undoAction()); } },
      ]);
    }
    const owner = spot.sectionId ? findSectionOwner(design, spot.sectionId) : undefined;
    if (!owner) return [];
    const sec = owner.section, whole = !spot.blockId, id = sec.id, can = contextCapabilities(design, id, spot.blockId || undefined, getBlocksKey) as { up?: boolean; down?: boolean } | null;
    const here = owner.surface === (showGlobal ? globalGroup : template.id), meta = getSectionMeta(sec.type);
    const pick = (blockId: string | null) => fromPageRef.current({ type: "SECTION_SELECT", instanceId: id, blockId, click: true, settings: true });
    const open = (topic?: string) => () => { pick(topic ? null : spot.blockId); if (topic) setPartOpenAt({ id: topic, nonce: Date.now() }); };
    const act = (action: string) => () => fromPageRef.current({ type: "CONTEXT_ACTION", sectionId: id, blockId: spot.blockId || undefined, action });
    const add = (position: string) => () => fromPageRef.current({ type: "INSERT_AT", sectionId: id, position });
    const patchHere = (patch: Record<string, any>, label: string) => change(d => updateSectionsById(d, [id], s => ({ ...s, settings: { ...s.settings, ...patch } })), { label });
    // The picture under the pointer, when it is one of this section's (or this block's) own.
    const block = spot.blockId ? findBlock(sec.settings[getBlocksKey(sec.type)] || sec.settings.blocks || [], spot.blockId) : undefined;
    const from = block || sec.settings, named = spot.photo.split("?")[0].split("/").pop() || "";
    const pictures = spot.photo && !block?.sharedBlockId ? (block ? getBlockFields(sec.type) : getSectionFields(sec.type)).filter(f => f.kind === "image" && from[f.key]) : [];
    const picture = pictures.find(f => named && String(from[f.key]).split("?")[0].endsWith(named)) || (pictures.length === 1 ? pictures[0] : undefined);
    const choosePicture = async () => {
      const item = await mediaLib.pickerApi?.choose("Change the picture"); if (!item || !picture) return;
      const patch = pickPatch(picture.key, item, from);
      change(d => updateSectionsById(d, [id], s => ({ ...s, settings: { ...s.settings, ...(spot.blockId ? updateBlocks(s, getBlocksKey(s.type), (list: any[]) => mapBlock(list, spot.blockId!, b => ({ ...b, ...patch }))) : patch) } })), { label: "Change picture" });
    };
    return tidyMenu([
      words,
      picture && mediaLib.pickerApi && { label: "Change the picture", icon: icon(ImageIcon), onPick: () => void choosePicture() },
      { label: "Settings", icon: icon(SlidersHorizontal), onPick: open() },
      { label: "Change its look", icon: icon(SlidersHorizontal), items: [
        ...sectionTopicList(colorSchemes).map(t => ({ label: t.title, icon: <TopicMark icon={t.icon} size={17} />, onPick: open(t.id) })),
      ] },
      whole && "line",
      whole && colours("Colours", sectionColours(sec.settings), (scheme, name) => patchHere(sectionColourPatch(sec.settings, { scheme }), `Colours: ${name}`), () => { pick(null); flashPanel("[data-studio-colours]"); }),
      whole && spaces(spaceNow(sec.settings), (to, name) => patchHere(spacePatch(id, sec.settings, to), `Space: ${name}`)),
      "line",
      { label: "Add a section", icon: icon(Plus), items: [
        { label: "Above this one", icon: icon(ArrowUp), onPick: add("before") }, { label: "Below this one", icon: icon(ArrowDown), onPick: add("after") },
        ...(copiedSection && here ? [{ label: "Paste the copied one below", icon: icon(Clipboard), onPick: () => outlineActions.paste(id) }] : []),
      ] },
      !!meta?.blockType && { label: `Add ${meta.blockLabel || "a block"}`, icon: icon(CopyPlus), onPick: () => fromPageRef.current({ type: "ADD_BLOCK", sectionId: id }) },
      can && { label: "Move", icon: icon(ArrowUpDown), items: [
        { label: "Up", icon: icon(ArrowUp), disabled: !can.up, onPick: act("up") }, { label: "Down", icon: icon(ArrowDown), disabled: !can.down, onPick: act("down") },
        ...(whole ? [{ label: "To another page…", icon: icon(ArrowRight), onPick: () => outlineActions.moveToPage([id]) }] : [{ label: "To another section…", icon: icon(ArrowRight), onPick: () => outlineActions.moveBlock(id, spot.blockId!) }]),
      ] },
      can && { label: "Copy", icon: icon(Copy), items: [
        { label: "Duplicate", icon: icon(CopyPlus), onPick: act("duplicate") },
        ...(whole ? [
          { label: "Copy this section", icon: icon(Copy), onPick: () => { setCopiedSection(JSON.parse(JSON.stringify(sec))); say("ok", "Section copied. Right-click another section and choose Add a section to paste it below."); } },
          { label: "Copy its look", icon: icon(Paintbrush), onPick: act("copy-style") },
          ...(copiedStyle ? [{ label: "Paste the look here", icon: icon(Clipboard), onPick: act("paste-style") }] : []),
          { label: "Save it to use again", icon: icon(Bookmark), onPick: () => void saveSection(sec) },
        ] : [
          { label: "Copy to paste elsewhere", icon: icon(Copy), onPick: () => copyBlockNow(sec, spot.blockId!) },
          ...(canPasteBlock(copiedBlock, sec.type) ? [{ label: "Paste the copied one here", icon: icon(Clipboard), onPick: () => pasteBlockNow(sec, spot.blockId) }] : []),
        ]),
      ] },
      "line",
      can && { label: "Hide", icon: icon(EyeOff), onPick: () => { act("hide")(); say("ok", whole ? "Section hidden." : "Block hidden.", undoAction()); } },
      can && { label: "Remove", icon: icon(Trash2), tone: "danger" as const, onPick: act("delete") },
    ]);
  };
  const pageMenuTitle = (spot: PageMenuSpot) => {
    if (spot.element) return spot.element.label || "Page part";
    const sec = spot.sectionId ? findSectionOwner(design, spot.sectionId)?.section : undefined;
    return sec ? spot.blockId ? `${getSectionMeta(sec.type)?.blockLabel || "Block"} in ${sectionTitle(sec).label}` : sectionTitle(sec).label : "Page";
  };
  const PartInspector = fresh ? StudioPartPanel : StudioElementInspector;
  const ownPage = smallPage(template.id);
  const elementPanel = selectedElement && selectedTabs && (
          <PartInspector renderEssentials={(list: PickedField[]) => renderPartFields(list, false)} openAt={partOpenAt} canHide={Boolean(quickEdit?.actions.some(a => a.label === "Hide"))} element={selectedElement} path={structurePath(structure, selectedElement.key)} tabs={selectedTabs} design={design} settings={settings}
            deviceLabel={REGION_DEVICE_LABELS[device]} device={device} onDevice={setDevice} scope={styleScope} pageLabel={template.label} onScope={setStyleScope}
            renderField={({ group, field }) => renderStyleField(group, field)}
            renderFields={renderPartFields}
            tools={partTools}
            initialTab={inspectorTab} docked={fresh}
            extras={fresh && quickEdit ? <PartExtras choice={quickEdit.choice?.key === "imageAspectRatio" ? quickEdit.choice : undefined} actions={quickEdit.actions.filter(a => !/^(Edit words|More…)$/.test(a.label))} /> : undefined}
            onCopy={(key, value) => setCopy(key, value)}
            onOpenTheme={() => openElementInTheme(selectedElement)}
            onOpenText={group => { setCopyFilter(""); setTextCategory(group); toSettings("text", selectedElement); }}
            onOpenTarget={target => openTarget(target, selectedElement.label, true)}
            onBack={() => { if (selectedElement.own) { const { own: _own, ...el } = selectedElement; setSelectedElement(el); return; } if (selectedElement.backTo) { (selectedElement.pageView ? openPagePiece : openBook)(selectedElement.backTo); return; } setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={selectedElement.own ? selectedElement.label : selectedElement.pageView && ownPage ? findPagePiece(ownPage, selectedElement.backTo || "")?.name || ownPage.title : selectedElement.backTo ? bookPieceName(findBookPiece(bookPieceList(design, template.id), selectedElement.backTo)?.type || selectedElement.backTo) : showGlobal ? groupLabel(globalGroup) : template.label}
            onClose={closeElement} />
  );

  // A newsletter box outside the footer keeps its own settings; inside it, it is a piece of the footer.
  const pickedIn = selectedElement ? structurePath(structure, selectedElement.key)[0] : undefined;
  const footerView = fresh && selectedElement && !selectedElement.own && (selectedElement.footerView || (pickedIn || "Footer") === "Footer") && !(selectedElement.label === "Newsletter box" && !selectedElement.footerView && !footerSignup(footerLook(design))) ? footerViewOf(selectedElement) : null;
  const headerView = fresh && selectedElement && !selectedElement.own && !footerView && (pickedIn || "Header") === "Header" ? headerViewOf(selectedElement) : null;
  const shopView = fresh && selectedElement && !selectedElement.own && !footerView && !headerView && isShopSurface(template.id) ? shopViewOf(selectedElement) : null;
  // The header and the footer are the same on every page, so their settings always change every page.
  const framePart = !!(headerView || footerView);
  const bookView = fresh && selectedElement && !selectedElement.own && !footerView && !headerView && isBookSurface(template.id) ? bookViewOf(selectedElement) : null;
  const pageView = fresh && ownPage && selectedElement && !selectedElement.own && !footerView && !headerView ? pageViewOf(selectedElement, ownPage, pageLook(design, template.id)) : null;
  // The book page every book uses is changed for the whole shop; another book page layout keeps its changes to itself.
  const partScope = framePart || shopView || (bookView && template.id === "productPage") ? "all" : bookView || pageView || selectedElement?.pageView ? "page" : null;
  useEffect(() => { if (partScope && styleScope !== partScope) setStyleScope(partScope); }, [partScope, styleScope]);
  const headerPanel = headerView && (
          <StudioHeaderPart leads={linkLeads} view={headerView} onView={view => openHeader(view)} design={design} settings={settings} pages={pages} pagesReady={pagesReady} pagesFailed={pageLoadError} onLoadPages={loadPages} change={change}
            onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)}
            onOpenCategories={() => openTarget("menus:categories")} onOpenSocial={() => openTarget("style:footer", "Your accounts", true)}
            schemes={colorSchemes} onSaveColours={colours => saveColoursAs(colours, (d, id) => writePlaceColours(d, "header", { scheme: id }))}
            sharedCount={Array.isArray(design.headerSections) ? design.headerSections.length : 0}
            onOpenShared={() => { closeElement(); setLeftTab("sections"); setShowGlobal(true); setGlobalGroup("headerSections"); setMobilePanel("outline"); }}
            onBack={() => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={showGlobal ? groupLabel(globalGroup) : template.label} />
  );
  const footerPanel = footerView && (
          <StudioFooterPart leads={linkLeads} view={footerView} onView={view => openFooter(view)} design={design} settings={settings} pages={pages} pagesReady={pagesReady} pagesFailed={pageLoadError} onLoadPages={loadPages} change={change}
            onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)} paymentIcons={paymentIcons}
            onReveal={() => setTimeout(() => postPreview({ type: "SELECT_NODE", key: "r:footerPanel", scroll: true }), 160)}
            schemes={colorSchemes} onSaveColours={colours => saveColoursAs(colours, (d, id) => writePlaceColours(d, "footer", { scheme: id }))}
            sharedCount={Array.isArray(design.globalSections) ? design.globalSections.length : 0}
            onOpenShared={() => { closeElement(); setLeftTab("sections"); setShowGlobal(true); setGlobalGroup("globalSections"); setMobilePanel("outline"); }}
            onBack={() => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={showGlobal ? groupLabel(globalGroup) : template.label} />
  );
  const shopPanel = shopView && (
          <StudioShopPart view={shopView} onView={view => openShop(view)} design={design} settings={settings} category={template.id !== "storefront"} change={change}
            onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)}
            onReveal={() => setTimeout(() => postPreview({ type: "HIGHLIGHT_PART", part: "catalog" }), 160)}
            onOpenCategories={() => openTarget("menus:categories")}
            onBack={() => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={showGlobal ? groupLabel(globalGroup) : template.label} />
  );
  const bookRow = bookView && isBookRow(bookView) ? pageParts(partSurface).find(x => x.id === bookView) : undefined;
  const flatParts = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flatParts(i.children)]);
  const bookPanel = bookView && (
          <StudioBookPart view={bookView} onView={view => openBook(view)} design={design} settings={settings} surface={template.id} surfaceName={template.label} change={change}
            onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)}
            onReveal={() => setTimeout(() => postPreview({ type: "HIGHLIGHT_PART", part: "book" }), 160)}
            inside={flatParts(structure?.main || []).filter(i => isInnerPart(i, findBookPiece(bookPieceList(design, template.id), bookView)?.type || bookView))}
            onInside={item => openElement({ key: item.key, label: item.label, target: item.target, region: item.region || undefined, bookView: "own", backTo: bookView }, true)}
            rowHidden={!!bookRow && partHidden(bookRow)} onShowRow={() => bookRow && togglePart(bookRow)}
            onBack={() => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={showGlobal ? groupLabel(globalGroup) : template.label} />
  );
  const pagePanel = pageView && (
          <StudioPagePart view={pageView} onView={view => openPagePiece(view, true)} design={design} settings={settings} surface={template.id} change={change}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)}
            onRegion={region => openPageRegion(region, pageView)} onStep={step => postPreview({ type: "SHOW_STEP", step })} onTop={showPageTop} books={books} schemes={colorSchemes}
            onSaveColours={colours => saveColoursAs(colours, (d, id) => writePageColours(d, template.id, { scheme: id }))}
            onBack={() => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={showGlobal ? groupLabel(globalGroup) : template.label} />
  );
  const partPanel = headerPanel || footerPanel || shopPanel || bookPanel || pagePanel || elementPanel;
  const besidePart = framePart && device === "desktop" && roomBeside && !narrow && !splitView && mode === "edit" && previewStatus !== "error";
  const siteColours = useMemo(() => websiteColours(design, colorSchemes), [design.backgroundColor, design.textColor, design.primaryColor, design.buttonColor, colorSchemes]); // eslint-disable-line react-hooks/exhaustive-deps

  const crumbs = placeCrumbs(place, placeLabels);
  const breadcrumbNode = (
    <StudioBreadcrumb
      crumbs={crumbs.map(c => ({ label: c.label, onSelect: crumbAction(c.level) }))}
      onBack={goBackPlace} canBack={placeHist.back.length > 0}
      backTitle={backTarget ? `Back to ${describePlace(backTarget, placeLabels)} (Alt+←)` : "Nothing to go back to yet. Back returns you to where you were before your last jump (Alt+←)"} />
  );

  const statusChip = (
        <div className="studio-status-wrap" ref={statusRef}>
          <button
            type="button"
            className="studio-status text-xs px-2 py-1 rounded-full bg-neutral-100"
            role="status"
            data-studio-status={fresh && saveFailed && dirtyDraft ? "error" : dirtyDraft ? "unsaved" : unpublished ? "draft" : "live"}
            aria-expanded={statusOpen}
            title={statusTitle}
            onClick={() => (dirtyDraft || unpublished) && setStatusOpen(o => !o)}
          >
            {fresh ? <strong>{saveFailed && dirtyDraft ? "Couldn't save" : dirtyDraft && draftPage ? "Not saved yet" : dirtyDraft || busy === "draft" ? "Saving…" : unpublished ? "Draft saved" : "Published"}</strong>
              : <><strong>{dirtyDraft ? "Not saved yet" : unpublished ? "Saved as draft" : "Live"}</strong><span className="studio-status-sep"> · </span><span>{dirtyDraft || unpublished ? "shop unchanged" : "the shop shows this"}</span></>}
          </button>
          {statusOpen && (dirtyDraft || unpublished) && (
            <div className="studio-status-popover" data-studio-status-popover role="dialog" aria-label="Changes since live">
              <strong>{liveDiffCount} {liveDiffCount === 1 ? "change" : "changes"} since live</strong>
              <ul>
                {diffDesigns(normalizeForDiff(published), normalizeForDiff(design), diffContext).slice(0, 8).map((item, i) => (
                  <li key={`${item.label}:${i}`}>{item.label}</li>
                ))}
              </ul>
              {!narrow && (
                <button type="button" className="studio-undo-footer" onClick={() => { setStatusOpen(false); openWorkbench("changes"); }}>
                  Review all in Changes
                </button>
              )}
            </div>
          )}
        </div>
  );
  const publishButton = (
        <button className={btnPrimary} aria-label={busy === "publish" ? "Publishing…" : "Publish"} data-studio-publish disabled={fresh ? (!unpublished && !dirtyDraft && !inlineEditing) || (busy !== null && busy !== "draft") : Boolean(inlineEditing) || (!unpublished && !dirtyDraft) || busy !== null} onClick={() => afterTyping(() => setConfirmAction("publish"))}
          title={inlineEditing && !fresh ? "Finish the text edit first" : !unpublished && !dirtyDraft ? "No changes to publish yet: the shop already shows this design" : "Review and put your changes on the live shop"}>
          {busy === "publish" ? "Publishing…" : <>Publish{liveDiffCount > 0 && <span className="studio-publish-count" aria-hidden="true" data-studio-publish-count>{liveDiffCount}</span>}</>}
        </button>
  );
  // ── The new screen: what its panel shows, and its menu ──
  const settingsTab = leftTab === "style" || leftTab === "text";
  const addOpen = fresh && adding !== null && leftTab === "sections";
  const libraryOpen = (!fresh && adding !== null) || !!pickerOwner || brandKit;
  const picked = !fresh || libraryOpen || mobilePanel === "preview" ? null
    : settingsTab && !selected && !selectedElement ? settingsInspector
    : mobilePanel === "settings" ? (selected ? inspectorPanel : partPanel) || null : null;
  const panelOpen = fresh && mode === "edit" && (libraryOpen || mobilePanel === "outline" || !!picked || (mobilePanel === "settings" && leftTab !== "sections"));
  // A phone: what is tapped on the page has its tools under the page until one of them opens its settings.
  const tapped: PageMenuSpot | null = fresh && narrow && !panelOpen && !addOpen && mode === "edit" && !inlineEditing && !pagesOpen && !schedule && previewStatus !== "error"
    ? selected ? { at: { x: 0, y: 0 }, sectionId: selected.id, blockId, element: null, raw: null, words: false, photo: " " }
      : selectedElement ? { at: { x: 0, y: 0 }, sectionId: null, blockId: null, element: selectedElement, raw: selectedElement, words: false, photo: "" } : null : null;
  const tappedItems = tapped ? pageMenuItems(tapped) : [];
  const scheduleApi = {
    list: () => adminApi.listThemeSchedule() as any,
    add: async (entry: Omit<Parameters<typeof adminApi.addThemeSchedule>[0], "liveBase">) => {
      // The live values of the fields edited outside Publish, so the scheduler can keep later live edits (functions/themeSchedule.js).
      const live = await readPublished().catch(() => published);
      return adminApi.addThemeSchedule({ ...entry, liveBase: { ...(live?.categories !== undefined ? { categories: live.categories } : {}), ...(live?.showUnderConstruction !== undefined ? { showUnderConstruction: live.showUnderConstruction } : {}) } });
    },
    cancel: (id: string) => adminApi.cancelThemeSchedule(id), endNow: (id: string) => adminApi.endCampaignNow(id), status: () => adminApi.getSchedulerStatus(),
  };
  const openNow: "parts" | "add" | "look" | null = addOpen ? "add" : !panelOpen ? null : libraryOpen ? null
    : picked ? (leftTab === "style" && !selected && !selectedElement ? "look" : null) : leftTab === "sections" ? "parts" : null;
  const shopperView = fresh && mode === "browse";
  const goTo = (id: LeftTab) => () => afterTyping(() => selectRail(id));
  const studioActions: MenuAction[] = fresh ? [
    { label: "View website", icon: <Eye size={14} />, onSelect: openPreviewTab },
    ...(narrow ? [
      { label: "See it as a shopper", icon: <Eye size={14} />, onSelect: () => afterTyping(() => setMode("browse")) },
      ...(hist.future.length ? [{ label: "Redo", icon: <Redo2 size={14} />, onSelect: () => afterTyping(() => stepHistory("redo")) }] : []),
    ] : []),
    ...RAIL_TABS.filter(t => t.id !== "sections" && t.id !== "style").map(({ id, label, Icon }) => ({ label, icon: <Icon size={14} />, onSelect: goTo(id) })),
    { label: "Version history", icon: <History size={14} />, onSelect: () => { setHistoryOpen(true); loadVersions(); } },
    { label: "Brand kit…", icon: <Sparkles size={14} />, onSelect: () => afterTyping(openBrandKit) },
    { label: "Plan changes…", icon: <CalendarDays size={14} />, onSelect: () => afterTyping(() => openSchedule(null)) },
    { label: "Studio Health", icon: <ShieldCheck size={14} />, onSelect: openHealth },
    ...(!narrow ? [
      { label: "What's left to do", icon: <ListChecks size={14} />, onSelect: () => openWorkbench("setup") },
      { label: "Preview tools", icon: <Monitor size={14} />, onSelect: () => setViewTools(true) },
    ] : []),
    { label: "Help & shortcuts", icon: <HelpCircle size={14} />, onSelect: () => setShortcutsOpen(true) },
    { label: "Use the old designer", icon: <Undo2 size={14} />, onSelect: () => afterTyping(() => { void switchScreen("old"); }) },
    ...(unpublished && busy === null && !inlineEditing ? [{ label: "Discard saved draft…", tone: "danger" as const, onSelect: () => setConfirmAction("discard") }] : []),
  ] : [];

  return (
    <StudioPickerProvider value={pickerData}>
    {design?.ownFonts?.length > 0 && <style>{ownFontsCss(design)}</style>}
    <style>{QUIET_ONCE_CSS}</style>
    <DynamicSourcesContext.Provider value={dynamicSourcesValue}>
    <StudioAiContext.Provider value={aiValue}>
    <div className="rp studio-editor" data-rp-appearance={appearance} data-studio-editor data-screen={screen}
      data-mobile-panel={fresh ? undefined : mobilePanel} data-panel={panelOpen || undefined} data-picked={tappedItems.length > 0 || undefined} data-typing={(fresh && !!inlineEditing) || undefined} data-shopper={shopperView || undefined}>
          {!fresh && quickEdit && !inlineEditing && <StudioQuickEdit key={selectionKey} {...quickEdit} rect={selectionRect} frame={iframeRef} swatches={shopSwatches} onClose={clearSelection} />}
      {/* top bar */}
      {shopperView ? <div className="studio-shopper-pill" role="status"><span>You're seeing it as a shopper</span>
        <button type="button" className={btnPrimary} data-studio-mode-switch aria-pressed="true" onClick={() => setMode("edit")}>Back to editing</button></div>
      : fresh ? <StudioTopBar compact={narrow} onExit={() => afterTyping(exit)}
        picker={<AllPagesButton current={pickerCurrent} open={pagesOpen} onToggle={() => afterTyping(() => { setSchedule(null); if (!pagesOpen) closePanel(); setPagesOpen(on => !on); })} />}
        open={openNow} onParts={() => afterTyping(() => { setSchedule(null); setPagesOpen(false); openParts(); })} onAdd={() => afterTyping(() => { setSchedule(null); setPagesOpen(false); openAdd(); })}
        onLook={() => afterTyping(() => { setSchedule(null); if (!(pagesOpen && wholeSite && !narrow)) setPagesOpen(false); openLook(); })} onFind={() => afterTyping(() => setFindOpen(true))}
        status={statusChip} undo={hist.past.length ? undoLabel(hist) : null} redo={hist.future.length ? redoLabel(hist) : null}
        onUndo={() => afterTyping(() => stepHistory("undo"))} onRedo={() => afterTyping(() => stepHistory("redo"))}
        onShopper={() => afterTyping(() => setMode("browse"))} phone={device === "mobile" && !splitView} onPhone={() => { setSplitView(false); setDevice(device === "mobile" ? "desktop" : "mobile"); }}
        actions={studioActions} publish={publishButton} />
      : <header className="studio-topbar">
        <button className={btn} disabled={Boolean(inlineEditing)} onClick={exit}><ArrowLeft size={14} /> Exit</button>
        <strong className="studio-title">Design studio</strong>
        <button className={btn} onClick={() => setFindOpen(true)} aria-label="Find anything (Ctrl+K)" title="Find any setting, word, page, section or action"><Search size={14} /> <span className="studio-topbar-label">Find</span> <kbd aria-hidden="true">Ctrl K</kbd></button>
        <TemplatePicker options={pickerList} current={pickerCurrent} onPick={pickPage} />
        <div className="flex items-center gap-0.5" role="group" aria-label="Preview size">
          {([["desktop", Monitor, "Computer"], ["tablet", Tablet, "Tablet"], ["mobile", Smartphone, "Phone"]] as const).map(([d, Icon, name]) => (
            <button key={d} className={`${iconBtn} ${!splitView && device === d ? "studio-iconbtn-on" : ""}`}
              onClick={() => { setSplitView(false); setDevice(d); }} aria-label={`${name} preview`} title={`${name} preview`} aria-pressed={!splitView && device === d}><Icon size={15} /></button>
          ))}
          {!narrow && (
            <button type="button" className={`${iconBtn} ${splitView ? "studio-iconbtn-on" : ""}`}
              onClick={() => { setSplitView(s => !s); if (!splitView) setDevice("desktop"); }}
              aria-label="Split preview (Desktop and Phone)" title="Compare Desktop and Phone side by side" aria-pressed={splitView}>
              <Columns2 size={15} />
            </button>
          )}
        </div>
        <div className="studio-segmented studio-mode-group" role="group" aria-label="Preview mode" data-studio-mode={mode}>
          <button type="button" aria-pressed={mode === "edit"} title="Edit mode: click parts in the preview to edit them (E)" onClick={() => setMode("edit")}>Edit</button>
          <button type="button" aria-pressed={mode === "browse"} title="Browse mode: links and buttons work like on the live shop (E)" onClick={() => setMode("browse")}>Browse</button>
        </div>

        <div className="studio-undo-history" ref={undoMenuRef}>
          <button className={iconBtn} disabled={Boolean(inlineEditing) || !hist.past.length} onClick={() => stepHistory("undo")} aria-label="Undo (Ctrl+Z)" title={hist.past.length ? `Undo: ${undoLabel(hist)} (Ctrl+Z)` : "Nothing to undo"}><Undo2 size={15} /></button>
          <button className={iconBtn} disabled={Boolean(inlineEditing) || !hist.future.length} onClick={() => stepHistory("redo")} aria-label="Redo (Ctrl+Shift+Z)" title={hist.future.length ? `Redo: ${redoLabel(hist)} (Ctrl+Shift+Z or Ctrl+Y)` : "Nothing to redo"}><Redo2 size={15} /></button>
          <button type="button" className="studio-undo-chevron" data-studio-undo-menu aria-label="Recent edits" aria-haspopup="menu" aria-expanded={undoMenuOpen}
            disabled={hist.past.length === 0 && hist.future.length === 0} title="Jump to a recent edit" onClick={() => setUndoMenuOpen(o => !o)}>
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {undoMenuOpen && (
            <div className="studio-undo-popover" role="menu" aria-label="Recent edits">
              <div className="studio-undo-list">
                {changeRows.slice(-12).reverse().map((row, idx) => {
                  const realIndex = changeRows.length - 1 - idx;
                  const steps = realIndex - hist.past.length;
                  return (
                    <button key={`${realIndex}-${row.label}`} type="button" role="menuitem" className="studio-undo-item"
                      data-state={row.state} disabled={Boolean(inlineEditing) || row.state === "current"}
                      onClick={() => { jumpHistory(steps); setUndoMenuOpen(false); }}>
                      <span>{row.label}</span>
                      {row.state === "current" && <small>Now</small>}
                    </button>
                  );
                })}
              </div>
              {!narrow && (
                <button type="button" className="studio-undo-footer" onClick={() => { setUndoMenuOpen(false); openWorkbench("changes"); }}>
                  Open full Change log
                </button>
              )}
            </div>
          )}
        </div>
        <div className="flex-1" />
        {statusChip}
        <div className="studio-tools-menu"><span>Theme actions</span><ActionMenu label="Theme actions" actions={[
          { label: "Version history", icon: <History size={14} />, onSelect: () => { setHistoryOpen(true); loadVersions(); } },
          { label: "Brand kit…", icon: <Sparkles size={14} />, onSelect: openBrandKit },
          { label: "Schedule publishing…", icon: <Clock size={14} />, onSelect: () => setSchedule({ themeId: null }) },
          { label: "Studio Health", icon: <ShieldCheck size={14} />, onSelect: openHealth },
          ...(!narrow ? [{ label: workbench.open ? "Close the Workbench" : "Open the Workbench", icon: <ListChecks size={14} />, onSelect: () => (workbench.open ? setWorkbench(w => ({ ...w, open: false })) : openWorkbench(workbench.tab)) }] : []),
          { label: "Help & shortcuts", icon: <HelpCircle size={14} />, onSelect: () => setShortcutsOpen(true) },
          { label: "Try the new designer", icon: <Sparkles size={14} />, onSelect: () => { if (inlineEditingRef.current) say("err", "Finish the text edit first."); else void switchScreen("new"); } },
          ...(unpublished && busy === null && !inlineEditing ? [{ label: "Discard saved draft…", tone: "danger" as const, onSelect: () => setConfirmAction("discard") }] : []),
        ]} /></div>
        <button className={btn} onClick={openPreviewTab} data-studio-view-website aria-label="View website"
          title={dirtyDraft ? "Open your shop in a new tab with all your changes, including ones not saved yet. Shoppers still see the live shop until you Publish." : unpublished ? "Open your shop in a new tab with your saved draft. Shoppers still see the live shop until you Publish." : "Open your shop in a new tab. It matches the live shop: nothing is waiting to be published."}>
          <Eye size={14} aria-hidden="true" /> <span className="studio-topbar-label">View website</span></button>
        <button className={btn} disabled={Boolean(inlineEditing) || !dirtyDraft || busy !== null} onClick={saveDraft}
          title={inlineEditing ? "Finish the text edit first" : !dirtyDraft ? "Nothing new to save" : "Save your changes without putting them on the shop"}>{busy === "draft" ? "Saving…" : "Save draft"}</button>
        {publishButton}
      </header>}

      {narrow && !fresh && breadcrumbNode}
      {!fresh && <div className="studio-mobile-tabs" role="tablist" aria-label="Studio workspace">{[["outline", "Sections"], ["preview", "Preview"], ["settings", "Edit"]].map(([panel, name]) => <button key={panel} role="tab" aria-selected={mobilePanel === panel} onClick={() => setMobilePanel(panel)}>{name}</button>)}</div>}
      {inlineEditing && <div className={fresh ? "rp-sr-only" : "studio-inline-status"} role="status">Editing {inlineEditing} in the preview. Finish the text edit or release the spacing handle to keep it; Escape cancels.</div>}
      {recovery && <div className="studio-recovery" role="status"><span>Local edits from {new Date(recovery.savedAt).toLocaleString()}.{recovery.conflict ? " The server draft has changed; recovering will load your local version as unsaved edits." : " Recover your unsaved work?"}</span><SecondaryButton onClick={recover}>Recover local changes</SecondaryButton><SecondaryButton onClick={() => { void askConfirm({ title: "Discard local edits?", message: "The unsaved edits kept on this device will be deleted. This can't be undone.", confirmLabel: "Discard local edits" }).then(ok => { if (ok) dismissRecovery(); }); }}>Discard local recovery</SecondaryButton></div>}
      {liveSyncPaused && <div className="studio-recovery" role="status" data-studio-live-sync-paused><span>Live updates from other tabs are paused. Reload Studio before publishing to be safe.</span></div>}
      {themePreview && <div className="studio-recovery studio-incoming" role="status" data-studio-theme-preview>
        <span>{themePreview.day ? `${themePreview.label}.` : `Previewing “${themePreview.label}” in the canvas.`} Your draft hasn't changed.</span>
        {themePreview.day && <SecondaryButton size="sm" onClick={() => { const day = themePreview.day; setThemePreview(null); setSchedule({ themeId: null, day }); }}>Back to the calendar</SecondaryButton>}
        <SecondaryButton size="sm" onClick={() => setThemePreview(null)}>Stop preview</SecondaryButton>
      </div>}
      {incoming && <div className="studio-recovery studio-incoming" role="status" data-studio-incoming>
        <span>
          {incoming.remote.published ? "This design was published" : "This design was saved"} in another tab or device{incoming.remote.updatedAt ? ` at ${new Date(incoming.remote.updatedAt).toLocaleTimeString()}` : ""}.{" "}
          {incoming.paths.length
            ? <>You both changed {incoming.paths.slice(0, 3).map(path => conflictLabel(path, templates)).join(", ")}{incoming.paths.length > 3 ? ` and ${incoming.paths.length - 3} more` : ""}. Bringing their changes in keeps your edit for those.</>
            : "Your unsaved edits are to other settings, so both can be kept."}
        </span>
        <PrimaryButton size="sm" onClick={() => resolveIncoming("combine")}>{incoming.paths.length ? "Bring in theirs, keep mine" : "Bring in their changes"}</PrimaryButton>
        <SecondaryButton size="sm" onClick={async () => {
          const ok = await askConfirm({ title: "Use their version?", message: "Your unsaved edits in this tab will be replaced by the version saved in the other tab or device. To keep a copy first, use Theme actions › Version history › Save checkpoint.", confirmLabel: "Use their version" });
          if (ok) resolveIncoming("theirs");
        }}>Use their version</SecondaryButton>
        <SecondaryButton size="sm" onClick={() => resolveIncoming("later")}>Later</SecondaryButton>
      </div>}
      {hiddenPage && !draftPage && !pagesOpen && !schedule && !addOpen && mode === "edit" && <div className="studio-page-offline" role="status" data-page-offline><EyeOff size={16} aria-hidden="true" /><span>Shoppers can't see this page yet.</span>
        <button type="button" onClick={() => afterTyping(() => void putPageOnline(hiddenPage))}>Put it online</button></div>}
      {draftPage && leftTab !== "pages" && <div className="studio-recovery" role="status"><span>{pageBusy ? "Saving" : "Unsaved edits to"} page “{draftPage.title || draftPage.slug || "Untitled"}”. {pageBusy ? "Wait for the save to finish." : "Return to Pages to review and save it."}</span>{!pageBusy && <SecondaryButton onClick={() => (fresh ? selectRail("pages") : setLeftTab("pages"))}>Return to Pages</SecondaryButton>}</div>}
      {toast && (
        <div role={toast.kind === "err" ? "alert" : "status"} data-studio-toast={toast.kind}
          // A message that is being read stays up: it waits while the pointer or keyboard focus is on it.
          onMouseEnter={() => { toastHeld.current.hover = true; clearTimeout(toastTimer.current); }}
          onFocus={() => { toastHeld.current.focus = true; clearTimeout(toastTimer.current); }}
          onMouseLeave={() => { toastHeld.current.hover = false; if (toast.kind === "ok") armToast(toast.id, 2000); }}
          onBlur={e => { if (e.currentTarget.contains(e.relatedTarget as Node | null)) return; toastHeld.current.focus = false; if (toast.kind === "ok") armToast(toast.id, 2000); }}
          className={`studio-toast absolute top-16 left-1/2 -translate-x-1/2 z-[350] px-4 py-2 rounded-lg text-sm font-bold shadow-lg ${toast.kind === "err" ? "bg-red-600 text-white" : toast.kind === "warn" ? "studio-toast-warn" : "studio-toast-ok"}`}>
          {toast.text}
          {toast.action && <button className="ml-3 underline" onClick={() => { const action = toast.action!; setToast(null); action.run(); }}>{toast.action.label}</button>}
          {toast.kind !== "ok" && <button className="ml-3 underline" onClick={() => setToast(null)}>Dismiss</button>}
        </div>
      )}

      <CopyTargetContext.Provider value={openTarget}>
      <MediaPickerContext.Provider value={mediaLib.pickerApi}>
      <FocusContext.Provider value={focus}>
      <KeptInAdmin.Provider value={keptInAdmin}><SettingValues.Provider value={styleValues}><SampleOnPage.Provider value={samplePage}>
      <WebsiteColoursProvider value={siteColours}>
      <div className="studio-workspace" {...inertWhen(busy === "discard")}>
        {fresh ? (
          <div className="studio-panels">
            {/* Here only while something is picked or opened; the page has the whole width the rest of the time. The page
                list and the page being written stay mounted underneath, so nothing in them is lost. */}
            <div id="studio-left" className="studio-left-col" hidden={!panelOpen} data-studio-left={picked ? "edit" : "structure"} data-workspace={leftTab} data-tall={(narrow && sheetTall) || undefined}
              data-wide={(!libraryOpen && (picked ? picked === settingsInspector && leftTab === "style" && styleCategory === "themeLook" : ["pages", "menus", "media", "themes"].includes(leftTab))) || undefined}>
              {!picked && !libraryOpen && leftTab !== "sections" && crumbs.length > 1 && breadcrumbNode}
              <div className="studio-left-structure" hidden={!!picked}>{sidebarPanel}</div>
              {picked}
              <button type="button" className="studio-panel-close" aria-label="Close" title="Close (Esc)" onClick={() => afterTyping(closePanel)}><X size={18} aria-hidden="true" /></button>
              {narrow && <button type="button" className="studio-sheet-grip" aria-label={sheetTall ? "Show more of the page" : "Make this taller"} onClick={() => setSheetTall(on => !on)} />}
            </div>
            <div id="studio-canvas" className="studio-canvas-col">{canvasPanel}
              {pagesOpen && addingPage && <StudioAddPage pages={finishedChoices} picture={finishedPicture} onPick={addFinishedPage} onBack={() => setAddingPage(false)}
                onBlank={() => { setPagesOpen(false); selectRail("pages"); setBlankAsked(n => n + 1); }} />}
              {pagesOpen && !addingPage && <StudioAllPages options={pickerList} current={pickerCurrent} picture={pageOf} onPick={o => { pickPage(o); closePanel(); }} onClose={() => { setPagesOpen(false); if (openNow === "look") closePanel(); }}
                groups={allPages({ templates, options: pickerList, pages, draft: design, live: published, productSlug, collectionSlug })}
                onAddPage={() => setAddingPage(true)}
                whole={narrow ? undefined : { on: wholeSite, onChange: on => { closePanel(); setWholeSite(on); }, phone: device === "mobile", lookOpen: openNow === "look",
                  partsOf: wholeParts, takes: takesParts, onOpen: openFromWhole, onMove: moveOnWhole, onEdge: openEdge }} />}
              {schedule && <StudioPlan onClose={() => setSchedule(null)} draft={design} live={published} savedThemes={savedThemes} startWith={schedule.themeId || (schedule.plan ? "" : undefined)} firstDay={schedule.day}
                api={{ ...scheduleApi, change: adminApi.changeThemeSchedule, design: adminApi.scheduledDesign, publishedAt: adminApi.getPublishedAt }} picture={planPicture} partName={type => getSectionMeta(type)?.label || "A part"}
                placeOf={surface => { const t = templates.find(x => x.id === surface); return t ? pageName(t.id, t.label) : groupLabel(surface); }}
                onLookAround={(shown, label, day) => { setSchedule(null); closePanel(); setThemePreview({ id: "plan", label, design: designAt(shown, day), day }); }}
                askConfirm={askConfirm} say={(kind, text) => say(kind, text)} />}
              {addOpen && <StudioAddPart registry={SECTION_REGISTRY} design={design} surface={showGlobal ? globalGroup : template.id}
                place={`It goes ${sections.length === 0 || adding! >= sections.length ? "at the end of" : adding === 0 ? "at the top of" : `after “${sectionTitle(sections[adding! - 1]).label}” on`} ${showGlobal ? `“${groupLabel(globalGroup)}”` : "this page"}.`}
                draw={drawParts} make={id => readySection(id, photosRef.current)} onPick={addSection} onPickBestPlace={addSectionBestPlace} onPickPreset={addPreset}
                onAddDraft={addDraftedSection} draftOpen={aiDraftOpen} onRenamePreset={renamePresetAsk} onDeletePreset={deletePresetNow}
                onRenameShared={renameSharedAsk} onDeleteShared={deleteSharedNow} onClose={() => setAdding(null)} />}
              {besidePart && !phoneBeside && <ShowPhoneBeside onShow={() => setPhoneBeside(true)} />}</div>
            {besidePart && phoneBeside && <StudioPhoneBeside ref={besideRef} src={previewUrl} look={headerLook(design)} part={footerView ? "footer" : "header"} latest={latestState} onClose={() => setPhoneBeside(false)} />}
          </div>
        ) : <>
        <StudioRail active={listReturn && !narrow ? "sections" : leftTab} onSelect={selectRail}
          onFind={() => setFindOpen(true)}
          onHealth={() => narrow ? openHealth() : (workbench.open ? setWorkbench(w => ({ ...w, open: false })) : openWorkbench("health"))}
          onHelp={() => setShortcutsOpen(true)}
          healthIssues={healthIssues} workbenchOpen={workbench.open} />
        {narrow ? <>
          {sidebarPanel}
          {canvasPanel}
          {selected ? inspectorPanel : elementPanel || settingsInspector}
        </> : (
          <PanelGroup orientation="horizontal" className="studio-panels" defaultLayout={panelLayout.defaultLayout} onLayoutChanged={panelLayout.onLayoutChanged}>
            {/* One panel on the left (1 December 2026): the page list, and in its place whatever is open to edit
                (a section, a part, Theme settings, Text & labels). The page list stays mounted underneath. */}
            <Panel id="studio-left" panelRef={leftPanelRef} collapsible collapsedSize="0%" defaultSize="27%" minSize="20%" maxSize="45%" style={PANEL_STYLE}
              onResize={size => setFolded(f => f.left === (size.asPercentage === 0) ? f : { ...f, left: size.asPercentage === 0 })}>
              <div className="studio-left-stack" data-studio-left={leftEditing ? "edit" : "structure"}
                onClick={e => { if (quickOpen && !(e.target as Element).closest("summary")) setQuickFor(null); }}>
                {breadcrumbNode}
                <div className="studio-left-structure" hidden={leftEditing}>{sidebarPanel}</div>
                {leftEditing && (selected ? inspectorPanel : elementPanel || settingsInspector)}
              </div>
            </Panel>
            <Separator className="studio-resize-handle" aria-label="Resize the side panel" />
            <Panel id="studio-canvas" minSize="40%" style={PANEL_STYLE}>{canvasPanel}</Panel>
          </PanelGroup>
        )}
        </>}
      </div>
      </WebsiteColoursProvider>
      </SampleOnPage.Provider></SettingValues.Provider></KeptInAdmin.Provider>
      </FocusContext.Provider>
      </MediaPickerContext.Provider>
      </CopyTargetContext.Provider>
      <MediaPickerDialog lib={mediaLib} />
      {wordColour && <WebsiteColoursProvider value={siteColours}><StudioWordColour key={wordColour.nonce} at={wordColour.at} label={wordColour.label} value={wordColour.value}
        onPick={colour => { setWordColour(w => w && { ...w, value: colour }); wordLook(wordColour.home, { color: colour }, `word-colour:${wordColour.nonce}`); }}
        onUsual={() => { wordLook(wordColour.home, { color: null }, `word-colour:${wordColour.nonce}`); setWordColour(null); }} onClose={closeWordColour} /></WebsiteColoursProvider>}
      {tapped && tappedItems.length > 0 && <StudioPhoneBar title={pageMenuTitle(tapped)} items={tappedItems} onSheet={setPhoneSheet} onDone={closePanel} />}
      {tapped && phoneSheet && <StudioPageMenu at={{ x: 0, y: 0 }} title={phoneSheet.title} items={phoneSheet.items} across={phoneSheet.across} onClose={closePhoneSheet} />}
      {fresh && pageMenu && (() => { const items = pageMenuItems(pageMenu); return items.length > 0 && <StudioPageMenu at={pageMenu.at} title={pageMenuTitle(pageMenu)} items={items} onClose={closePageMenu} />; })()}

      <Dialog open={!!moveDialog} onClose={() => setMoveDialog(null)}
        title={moveDialog?.kind === "block" ? "Move block to another section" : `Move ${moveDialog?.kind === "sections" && moveDialog.ids.length > 1 ? `${moveDialog.ids.length} sections` : "section"} to another page`}
        description={moveDialog?.kind === "block" ? "Blocks can move to another section of the same kind, on any page." : "The section leaves this page and goes to the end of the page you pick. Undo brings it back."}
        footer={<><SecondaryButton onClick={() => setMoveDialog(null)}>Cancel</SecondaryButton><PrimaryButton disabled={!moveDest} onClick={confirmMove}>Move</PrimaryButton></>}>
        {moveDialog && (() => {
          const options = moveDialog.kind === "block" ? blockDestinations(moveDialog.sectionId)
            : [...SECTION_GROUP_KEYS.map(k => ({ value: k as string, label: surfaceLabel(k) })), ...templates.map(t => ({ value: t.id, label: t.label }))]
              .filter(o => o.value !== (showGlobal ? globalGroup : template.id));
          return options.length ? <div className="rp-field">
            <label className="rp-label" htmlFor="studio-move-dest">{moveDialog.kind === "block" ? "Section" : "Page"}</label>
            <select id="studio-move-dest" className="rp-input" value={moveDest} onChange={e => setMoveDest(e.target.value)}>
              <option value="">Choose…</option>
              {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div> : <p className="studio-hint">There's no other section of this kind yet. Add one first, then move the block into it.</p>;
        })()}
      </Dialog>
      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Help & keyboard shortcuts" description="Plain-key shortcuts work when you aren't typing in a field.">
        <StudioQuickGuide newScreen={fresh} />
        <div className="studio-shortcuts">
          {[...new Set(SHORTCUTS.map(x => x.group))].map(group => <section key={group}>
            <h3>{group}</h3>
            <dl>{SHORTCUTS.filter(x => x.group === group).map(x => <div key={x.action}><dt><kbd>{x.keys}</kbd></dt><dd>{x.label}</dd></div>)}</dl>
          </section>)}
        </div>
      </Dialog>
      <StudioSearch parts={SECTION_REGISTRY} open={findOpen} onClose={() => { setFindOpen(false); setFindInitialQuery(""); }} index={searchIndex} context={paletteContext} onPick={goToResult} initialQuery={findInitialQuery} quickTasks={quickTasks} previewValue={previewSearchValue} />
      <StudioHistory open={historyOpen} onClose={() => { setHistoryOpen(false); setHistoryPreview(null); }}
        versions={versions} reload={loadVersions} draft={design} published={published} normalize={normalizeForDiff} ctx={diffContext}
        previewingId={historyPreview?.id || null} onPreview={setHistoryPreview}
        onRestoreAll={(v) => {
          change(() => normalizeDesign(v.design, defaults), { label: `Restore “${versionName(v)}”` });
          setHistoryPreview(null); setHistoryOpen(false);
          say("ok", `“${versionName(v)}” restored to the draft. Save or Publish when ready.`, undoAction());
        }}
        onRestoreItem={(v, item: DiffItem) => {
          change(d => restoreItem(d, normalizeDesign(v.design, defaults), item), { label: `Restore ${item.label}` });
          say("ok", `${item.label} restored from “${versionName(v)}”.`, undoAction());
        }}
        actions={{ saveCheckpoint: (name, d) => adminApi.saveThemeCheckpoint(name, d) as Promise<ThemeVersion>, update: adminApi.updateThemeVersion, remove: adminApi.deleteThemeVersion }}
        askText={askText} askConfirm={askConfirm} say={(kind, text) => say(kind, text)} />
      {fresh && confirmAction === "publish" && <StudioPublish items={publishItems} picture={publishPicture} check={checkChanges} onFix={showNewProblem}
        live={published} onUndo={item => change(d => restoreItem(d, normalizeForDiff(published), item), { label: `Undo ${item.label}` })} name={releaseLabel} onName={setReleaseLabel}
        warning={liveCheckFailed ? "The live website couldn’t be read just now, so this compares with the last version Studio saw." : null}
        busy={(busy !== null && busy !== "draft") || Boolean(inlineEditing)} onSchedule={() => { setConfirmAction(null); openSchedule(null, true); }} onPublish={publishNow} onClose={() => setConfirmAction(null)} />}
      <Dialog open={confirmAction !== null && !(fresh && confirmAction === "publish")} onClose={() => setConfirmAction(null)} title={confirmAction === "publish" ? "Publish this design?" : "Discard this draft?"}>
        <div className="space-y-4">
          {confirmAction !== null && (() => {
            const fromD = normalizeForDiff(confirmAction === "publish" ? published : design);
            const toD = normalizeForDiff(confirmAction === "publish" ? design : published);
            const summary = publishSummary(confirmAction === "publish" ? published : design, confirmAction === "publish" ? design : published);
            const diffItems = confirmAction === "publish" ? diffDesigns(fromD, toD, diffContext) : [];
            if (!summary.count) return <p className="text-sm font-bold" data-publish-empty>{confirmAction === "publish" ? "Nothing differs from the live shop — publishing changes nothing." : "Nothing differs from the live shop — discarding changes nothing."}</p>;
            return <>
              <p className="text-sm font-bold" data-publish-count>{summary.count} change{summary.count === 1 ? "" : "s"}</p>
              <p className="text-sm">{confirmAction === "publish" ? "These changes will become visible to shoppers immediately:" : "These draft changes will be permanently replaced by the current live design:"}</p>
              {confirmAction === "publish" && diffItems.length > 0 ? (
                <ul className="studio-publish-diff-list">
                  {diffItems.map((item, idx) => (
                    <li key={`${item.label}:${idx}`} className="studio-publish-diff-row">
                      <span>{item.label}</span>
                      <button type="button" className="studio-reset" aria-label={`Revert ${item.label}`}
                        onClick={() => {
                          change(d => restoreItem(d, fromD, item), { label: `Revert ${item.label}` });
                          say("ok", `Reverted “${item.label}”.`, undoAction());
                        }}>Revert</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="list-disc pl-5 text-sm space-y-1">{summary.lines.map(x => <li key={x}>{x}</li>)}</ul>
              )}
              {confirmAction === "publish" && (
                <label className="studio-release-label">
                  <span>Release label (optional)</span>
                  <input type="text" data-studio-release-label value={releaseLabel} onChange={e => setReleaseLabel(e.target.value)}
                    placeholder="e.g. Spring catalog refresh" />
                </label>
              )}
            </>;
          })()}
          {liveCheckFailed && <p className="text-sm font-bold studio-dialog-warn" role="status" data-publish-live-check-failed>Couldn't check the live shop just now. The list above compares with the last version Studio saw, so it may miss changes made elsewhere.</p>}
          {confirmAction === "publish" && !publishHealth && <p className="studio-health-publish" data-publish-health-pending>
            <ShieldCheck size={14} aria-hidden /> {publishHealthState === "failed" ? "Studio Health couldn't check this page just now. Open Theme actions › Studio Health to try again." : "Checking the page…"}</p>}
          {confirmAction === "publish" && publishHealth && <p className="studio-health-publish" data-publish-health>
            <ShieldCheck size={14} aria-hidden /> {site.report && site.complete && site.ranAt?.device === device && !site.running
              ? <>Studio Health checked {template.label} on {REGION_DEVICE_LABELS[device].toLowerCase()}: {publishHealth.text}. Check every page at {new Date(site.ranAt.at).toLocaleTimeString()} ({site.report.totals.checked} pages, before any later edits): {site.report.totals.issues ? `${site.report.totals.issues} to fix` : "nothing to fix"}{site.report.totals.failed ? `, ${site.report.totals.failed} not checked` : ""}.</>
              : <>Studio Health checked {template.label} on {REGION_DEVICE_LABELS[device].toLowerCase()} only (other pages and sizes were not checked): {publishHealth.text}</>}
            {(publishHealth.issues > 0 || publishHealth.tips > 0 || (site.report?.totals.issues ?? 0) > 0) && <button type="button" className="studio-link-button" onClick={() => { setConfirmAction(null); openHealth(); }}>Review</button>}
          </p>}
          <div className="flex justify-end gap-2"><button className={btn} onClick={() => setConfirmAction(null)}>Cancel</button>{confirmAction === "publish" && <button className={btn} onClick={() => { setConfirmAction(null); setSchedule({ themeId: null }); }}>Schedule instead…</button>}<button className={confirmAction === "publish" ? btnPrimary : `${btn} studio-btn-danger`} disabled={busy !== null || Boolean(inlineEditing)} title={busy !== null ? "Still saving — wait a moment" : inlineEditing ? "Finish the preview text edit first" : undefined} onClick={() => { if (confirmAction === "publish") publishNow(); else { setConfirmAction(null); discard(); } }}>{confirmAction === "publish" ? "Publish now" : "Discard draft"}</button></div>
        </div>
      </Dialog>
      <Dialog open={!!conflict} onClose={() => resolveConflict("cancel")} title="Saved in another tab or device"
        description="Since you opened Studio, this design was also saved somewhere else, and both versions changed the same settings.">
        {conflict && <div className="space-y-4">
          <p className="text-sm">Changed in both places:</p>
          <ul className="list-disc pl-5 text-sm space-y-1">{conflict.paths.slice(0, 8).map(path => <li key={path}>{conflictLabel(path, templates)}</li>)}
            {conflict.paths.length > 8 && <li>…and {conflict.paths.length - 8} more</li>}</ul>
          <p className="text-sm">Everything else from both versions is kept either way.{conflict.kind === "publish" ? " Nothing is published until you review the combined design and press Publish again." : ""}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button className={btn} onClick={() => resolveConflict("cancel")}>Cancel</button>
            <button className={btn} onClick={() => resolveConflict("theirs")}>Use the other version</button>
            <button className={btnPrimary} onClick={() => resolveConflict("mine")}>{conflict.kind === "publish" ? "Keep mine, then review" : "Keep mine and save"}</button>
          </div>
        </div>}
      </Dialog>
      <StudioHealth open={checksOpen} onClose={() => setChecksOpen(false)} run={runHealth}
        pageLabel={showGlobal ? `Every page · ${groupLabel(globalGroup)}` : template.label} deviceLabel={REGION_DEVICE_LABELS[device].toLowerCase()}
        designResults={checksOpen ? [...designChecks(design), designSize(design)] : []} onShow={showFinding} onFix={fixFinding} site={sitePanel} />
      {!fresh && <StudioSchedule open={!!schedule} onClose={() => setSchedule(null)} draft={design} savedThemes={savedThemes} initialThemeId={schedule?.themeId}
        api={scheduleApi} askConfirm={askConfirm} say={(kind, text) => say(kind, text)} />}
      {/* Last, so a question asked from inside another dialog (History, Media…) opens on top of it. */}
      {confirmNode}
      {promptNode}
    </div>
    </StudioAiContext.Provider>
    </DynamicSourcesContext.Provider>
    </StudioPickerProvider>
  );
}
