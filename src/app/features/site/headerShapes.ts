// Six headers that are built differently from one straight row : the name
// across the whole page, ruled boxes, pieces floating over the page, a bar at the bottom, folder tabs and a noticeboard.
// They use the same links, pieces, colours and words as every other layout. The drawing is HeaderShapes.tsx. Pure.
import { categoryColourAt, categoryColours, inkOn } from "./categoryColours";
import { contrastRatio } from "./colorSchemes";
import type { HeaderShape } from "./headerLayout";
import { childCategories, menuKey, type NavItem, type NavLinkOverride } from "./navItems";
import { resolveHref, type MenuItem } from "./storeMenu";
import type { CSSProperties } from "react";

/** Links in the row turn into a Menu button below this width, where the shape has no second place for them. */
export const SHAPE_LINKS_MIN = 1024;

/** Whether each category's link has a colour of its own (Boxes and Tabs). */
export const categoryColoursOn = (design: any): boolean => design?.headerCategoryColours !== false;
/** The bottom bar's colours: the header's own two swapped, so it stands off the page, unless the owner wants them as they are. */
export const strongBar = (design: any): boolean => design?.headerBarLook !== "plain";

export type Tone = { colour: string; ink: string };
/** The colour a link's box or tab has: its category's; the open one takes the accent. */
export function linkTone(shape: HeaderShape, design: any, item: NavItem, active: boolean): Tone | undefined {
  const at = (shape === "boxes" || shape === "tabs") && item.kind === "category" && categoryColoursOn(design) ? categoryColourAt(design, item.category) : -1;
  const colour = at < 0 ? "" : categoryColours(design)[at];
  if (colour) return { colour, ink: inkOn(colour, design) };
  return shape === "tabs" && active ? { colour: "var(--accent)", ink: "var(--on-accent)" } : undefined;
}

/** The colours the header stands in: its own two, the bag's, the lines', and the bottom bar's. All of them the shop's. */
export function shapeVars({ shape, design, bg, ink, line, hair, button }: { shape: HeaderShape; design: any; bg: string; ink: string; line: string; hair: string; button: { bg: string; ink: string; radius: number; /** An outlined button keeps its outline. */ line?: boolean } }): CSSProperties {
  const strong = shape === "dock" && strongBar(design), bar = strong ? { bg: ink, ink: bg } : { bg, ink };
  // A button the colour of the bar it stands in would vanish: it takes the bar's words' colour instead.
  const lost = shape === "dock" && (button.bg === bar.bg || (contrastRatio(button.bg, bar.bg) ?? 9) < 1.4);
  return {
    "--hx-bg": bg, "--hx-ink": ink, "--hx-line": line, "--hx-hair": hair, "--hx-bar": bar.bg, "--hx-bar-ink": bar.ink,
    "--hx-btn": lost ? bar.ink : button.bg, "--hx-btn-ink": lost ? bar.bg : button.ink, "--hx-btn-r": `${button.radius}px`, "--hx-btn-w": button.line && !lost ? "1px" : "0px",
    // The owner's size is for small letters in one row; these links stand on their own, a step larger.
    "--hx-own-size": `${Math.max(9, Math.min(28, Number(design?.navLinkSize) || 13)) + 3}px`,
  } as CSSProperties;
}

/** Every link these headers draw: the main bar, the small row and an older "Header menu", in one list (they have no second row). */
export function shapeLinks(shape: HeaderShape, design: any, groups: { primary: NavItem[]; secondary: NavItem[] }, categories: any[]): NavItem[] {
  const older: NavItem[] = design?.navOneList === true || design?.hideMenuLinks === true ? [] : ((design?.menus?.header || []) as MenuItem[]).map((item) => ({ kind: "own", key: menuKey(item), label: item.label, to: resolveHref(item), item, children: item.children || [] }));
  const all = [...groups.primary, ...(design?.showSecondaryNavigation === false ? [] : groups.secondary), ...older];
  // What the owner changed about a subcategory (another word, its picture, hidden, phone only) counts here as in every other header.
  const own: Record<string, NavLinkOverride> = design?.navOneList === true ? design.navLinkOverrides || {} : {};
  const under = (c: any) => childCategories(c, categories).filter((k: any) => k.showInNav !== false && !own[`cat:${k.id}`]?.hidden && !own[`cat:${k.id}`]?.phoneOnly)
    .map((k: any) => { const o = own[`cat:${k.id}`]; return o ? { ...k, navLabel: o.label, ...(o.image ? { navImage: o.image } : {}) } : k; });
  // Boxes, tabs and the noticeboard show the categories themselves: a "Shop" drop-down opens into its link and each category.
  const open = shape === "boxes" || shape === "tabs" || shape === "notice" ? all.flatMap((item): NavItem[] => (item.kind === "link" && item.children.length
    ? [{ ...item, children: [] }, ...item.children.map((c: any): NavItem => ({ kind: "category", key: `cat:${c.id}`, label: c.navLabel || c.name, category: c, children: under(c), ...(own[`cat:${c.id}`]?.photos ? { photos: true } : {}) }))] : [item])) : all;
  // A wide menu in columns needs room under its link; where there is none its links open as a list.
  return shape === "boxes" || shape === "tabs" || shape === "dock" ? open.map((item) => (item.kind === "own" && item.item.mega ? { ...item, item: { ...item.item, mega: false } } : item)) : open;
}

/** A link's own type in these headers; the colours come from the box, tab or bar it stands in, and a list it opens keeps the header's. */
export function shapeLinkStyle(design: any, active: boolean, color: string, tone?: Tone): CSSProperties {
  const d = design || {}, capitals = (d.navLinkTransform ?? "uppercase") === "uppercase";
  const plain = d.navLinkColor || color;
  return {
    // The list a coloured box or tab opens lies on the header's own colour, so its words can't take the box's.
    ...(tone ? { "--hx-c": tone.colour, "--fm-list-ink": plain } : {}),
    color: tone ? tone.ink : `var(--hx-in, ${(active && d.navLinkActiveColor) || plain})`,
    fontSize: "var(--hx-size, inherit)", fontWeight: Number(d.navLinkWeight ?? 600), letterSpacing: `${d.navLinkSpacing ?? (capitals ? 0.08 : 0)}em`,
    textTransform: d.navLinkTransform ?? "uppercase", whiteSpace: "nowrap",
  } as CSSProperties;
}
