// What Publish says will change (from Colophon's designer, 31 December 2026), in few plain words: one line about where, then a
// short row of changes. The full list, setting by setting, is under Every change in the same window. Pure.
import type { DiffItem } from "./designDiff";

const isPage = (i: DiffItem) => i.restore.kind === "section" && !i.area.startsWith("Shared sections");
const COLOUR = /colou?r|background|scheme/i, FONT = /\bfonts?\b|typeface|lettering/i;
/** The settings of the whole shop's look; everything else belongs to a page or a thing. */
const LOOK = /^Theme settings/;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "Newsletter “Join our list”" reads as "Newsletter" here: the picture beside it shows which. */
const plain = (label: string) => label.replace(/ “.*”$/, "").replace(/^“(.*)”$/, "$1");
/** "Page “about”" reads as "About page". */
const pageName = (area: string) => { const own = /^Page “(.+)”$/.exec(area)?.[1]; return own ? `${own[0].toUpperCase()}${own.slice(1).replace(/-/g, " ")} page` : area; };
const DID = { added: "added", removed: "removed", moved: "moved", changed: "changed" } as const;

function look(items: DiffItem[]): string[] {
  const of = items.map(i => `${i.area} ${i.label}`);
  const colours = items.some((i, n) => i.color || COLOUR.test(of[n])), fonts = of.some(t => FONT.test(t));
  const other = items.filter((i, n) => !i.color && !COLOUR.test(of[n]) && !FONT.test(of[n]));
  const out: string[] = [];
  if (colours || fonts) out.push(`New ${[colours && "colours", fonts && "fonts"].filter(Boolean).join(" and ")} on every page`);
  if (other.length && other.length <= 2) out.push(...other.map(i => `${plain(i.label)} changed`));
  else if (other.length) out.push(`${other.length} other look settings`);
  return out;
}

/** A part swapped for another of its kind is one change to an owner, not one removed and one added. */
function swapped(list: DiffItem[]): DiffItem[] {
  const out = [...list];
  for (const gone of list.filter(i => i.change === "removed")) {
    const at = out.findIndex(i => i.change === "added" && plain(i.label) === plain(gone.label));
    if (at < 0) continue;
    out[at] = { ...out[at], change: "changed" };
    out.splice(out.indexOf(gone), 1);
  }
  return out;
}

/** The row under the pictures. `max` fit; the last one counts the rest. */
export function changeChips(items: DiffItem[], max = 6): string[] {
  const name = items.filter(i => i.restore.kind === "path" && /^(copy\.siteName|logoText|wordmark(Primary|Secondary))$/.test(i.restore.path));
  const logo = items.filter(i => i.restore.kind === "path" && i.restore.path === "logoUrl");
  const rest = items.filter(i => !name.includes(i) && !logo.includes(i) && !(i.restore.kind === "path" && /^(themeBase)/.test(i.restore.path)));
  const chips = [...(name.length ? ["Your shop name"] : []), ...(logo.length ? ["Your logo"] : [])];
  const pages = new Map<string, DiffItem[]>();
  for (const i of rest.filter(x => x.restore.kind === "section")) pages.set(i.area, [...(pages.get(i.area) || []), i]);
  for (const [area, all] of pages) {
    const list = swapped(all);
    const where = pageName(area.replace(/^Shared sections · /, ""));
    if (list.length > 3) chips.push(`${where}: ${count(list.length, "part")} changed`);
    else chips.push(...list.map(i => `${/^home/i.test(where) ? "" : `${where}: `}${plain(i.label)} ${DID[i.change]}`));
  }
  const settings = rest.filter(x => x.restore.kind === "path"), words = settings.filter(i => i.area.startsWith("Text & labels"));
  chips.push(...look(settings.filter(i => LOOK.test(i.area))));
  if (words.length === 1) chips.push(`${plain(words[0].label)} reworded`);
  else if (words.length) chips.push(`${words.length} labels reworded`);
  const others = settings.filter(i => !LOOK.test(i.area) && !words.includes(i));
  chips.push(...new Set(others.map(i => /\(this page only\)$/.test(i.label) ? `${pageName(i.area)}: its own look` : i.area === "Navigation" || i.area === "Page layout" ? `${plain(i.label).replace(/:.*/, "")} changed` : `${i.area} changed`)));
  const unique = [...new Set(chips)];
  return unique.length > max ? [...unique.slice(0, max - 1), `and ${unique.length - max + 1} more`] : unique;
}

/** "The Home page changed, and every page gets the new look." */
export function whereChanged(items: DiffItem[]): string {
  if (!items.length) return "Change something on the page first.";
  const pages = [...new Set(items.filter(i => isPage(i) || /\(this page only\)$/.test(i.label)).map(i => pageName(i.area)))];
  const everywhere = items.some(i => !isPage(i) && !/\(this page only\)$/.test(i.label));
  const style = items.some(i => LOOK.test(i.area));
  const names = pages.map(p => /page/i.test(p) ? p : `${p} page`);
  const list = names.length > 3 ? `${names.length} pages` : names.length ? `The ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]}` : "";
  if (!list) return style ? "Every page gets the new look." : "Every page changes.";
  return `${list} changed${everywhere ? `, and every page gets ${style ? "the new look" : "the other changes"}` : ""}.`;
}
