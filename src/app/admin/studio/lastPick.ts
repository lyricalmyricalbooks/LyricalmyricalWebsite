// What you pick last always shows (31 December 2026). Some things on a website can be coloured in two places: a colour set
// for the whole part, or one colour of its own. One of the two has to win on the page, so without this the other one looked
// broken: a header background stayed hidden under a colour scheme, or under a see-through header.
// Picking a value now clears the other choice for the same thing, in the same step, so one Undo brings both back. Pure.
import { writeDesignValue } from "../../features/site/designModel";

type Rule = { match: RegExp; /** Set back on the whole website. */ clear?: Record<string, any>; };
const RULES: Rule[] = [
  { match: /^(headerBg|headerColor)$/, clear: { "elementSchemes.header": undefined } },
  // A header background of its own shows once the page is scrolled, so only a colour set for the whole header ends see-through.
  { match: /^elementSchemes\.header$/, clear: { transparentHeader: false, headerOnPhoto: "" } },
  { match: /^footer(Bg|TextColor|HalftoneColor)$/, clear: { "elementSchemes.footer": undefined } },
  { match: /^cartDrawer(Bg|Text)$/, clear: { "elementSchemes.cartDrawer": undefined } },
  { match: /^pdpCardBg$/, clear: { "elementSchemes.buyCard": undefined } },
];
const isSet = (v: any) => v !== undefined && v !== null && v !== "";
const read = (design: any, path: string) => path.split(".").reduce((n: any, k) => n?.[k], design);

/** `design`, where `key` was just given `value`, without the other choices that would hide it. */
export function lastPickShows(design: any, key: string, value: any): any {
  if (!isSet(value)) return design;
  let next = design;
  for (const rule of RULES) {
    if (!rule.match.test(key)) continue;
    // Only what is really there is put back, so an untouched website gains no settings.
    for (const [other, off] of Object.entries(rule.clear || {})) if (read(next, other)) next = writeDesignValue(next, other, off, "all");
  }
  // An exact size, picked in the panel, is the size: the step bigger or smaller from the bar on the page goes.
  const sized = /^regions\.(\w+?)(?:Tablet|Mobile)?Size$/.exec(key);
  for (const scale of sized ? [`regions.${sized[1]}Scale`, `regions.${sized[1]}MobileScale`] : []) if (read(next, scale)) next = writeDesignValue(next, scale, undefined, "all");
  return next;
}
