import type { PickedField } from "./elementCatalog";

/**
 * Essentials first (step 3 of the Studio plan, 30 November 2026): a part's few everyday controls lead, the rest sit
 * behind "All settings". This only decides the order. Every field passed in comes back exactly once, either as an
 * essential or in `rest`, so no control is ever removed (essentials.test.ts).
 */
export type Essentials = {
  /** Up to two colours (background first), shown with the shop's own colours as one-click swatches. */
  colors: PickedField[];
  /** The text size slider. */
  size: PickedField | null;
  /** Padding on four sides, drawn as one spacing box. */
  spacing: { top: PickedField; right: PickedField; bottom: PickedField; left: PickedField } | null;
  /** Left / centre / right, drawn as three buttons. */
  align: PickedField | null;
  rest: PickedField[];
};

const SIDES = ["Top", "Right", "Bottom", "Left"] as const;
/** Only a select whose every option the three buttons can write (plus "" for the layout's own) becomes buttons. */
const ALIGN_VALUES = new Set(["", "left", "center", "right"]);

const isColor = (x: PickedField) => x.field.kind === "color";
const isBackground = (x: PickedField) => /(background|bg)/i.test(x.field.key);
const isSize = (x: PickedField) => (x.field.kind === "range" || x.field.kind === "number") && /(Size|FontSize)$/.test(x.field.key) && !/Icon|Image|Logo|Photo/i.test(x.field.key);
const isAlign = (x: PickedField) => x.field.kind === "select" && /Align$/.test(x.field.key)
  && x.field.options.length >= 2 && x.field.options.length <= 4 && x.field.options.every(o => ALIGN_VALUES.has(String(o.value)));

export function splitEssentials(list: PickedField[]): Essentials {
  const taken = new Set<PickedField>();
  const take = <T extends PickedField | null | undefined>(x: T): T => { if (x) taken.add(x); return x; };

  // Background first, then the text colour; a border colour only when there is nothing else.
  const isBorder = (x: PickedField) => /border|rule|line|divider|outline/i.test(x.field.key);
  const colors = [
    ...list.filter(x => isColor(x) && isBackground(x)),
    ...list.filter(x => isColor(x) && !isBackground(x) && !isBorder(x)),
    ...list.filter(x => isColor(x) && !isBackground(x) && isBorder(x)),
  ].slice(0, 2);
  colors.forEach(take);
  const size = take(list.find(isSize) || null);

  let spacing: Essentials["spacing"] = null;
  for (const x of list) {
    const m = x.field.key.match(/^(.*)PaddingTop$/);
    if (!m) continue;
    const sides = SIDES.map(s => list.find(y => y.field.key === `${m[1]}Padding${s}`));
    if (sides.every(Boolean)) {
      spacing = { top: sides[0]!, right: sides[1]!, bottom: sides[2]!, left: sides[3]! };
      sides.forEach(take);
      break;
    }
  }
  const align = take(list.find(isAlign) || null);
  return { colors, size, spacing, align, rest: list.filter(x => !taken.has(x)) };
}
