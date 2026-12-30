// Promote › Link page: how each card reads in the admin's list, and a day the owner types in plain words (pure, tested).
import { ImageIcon, BookOpen, Link2, Mail } from "lucide-react";
import { cardDays, linkCardTo, type LinkCard, type LinkCardKind } from "../../../shared/linkPage";
import { isSoldOut, linkedBook, opensSomething, plainAddress } from "../../features/site/links/linkCards";
import type { Mark } from "../riso/bento";
import { linkOptions, type PickOption } from "../studio/pickers";

export const LINK_KINDS: Record<LinkCardKind, Mark & { name: string; about: string }> = {
  top: { name: "Big picture", about: "One thing across the top, like an open call.", icon: ImageIcon, tint: "apricot" },
  products: { name: "Books", about: "Your newest books, or ones you pick.", icon: BookOpen, tint: "mint" },
  signup: { name: "Newsletter sign-up", about: "Joins your usual list.", icon: Mail, tint: "lilac" },
  link: { name: "Link", about: "Any page or book, another website or an email.", icon: Link2, tint: "sky" },
};
/** The page has room for one of these. */
export const ONLY_ONE: LinkCardKind[] = ["top", "signup"];

export type LinkShop = { books: any[]; pages: any[]; categories: any[] };

/** Everywhere on the website a card may lead: published pages, books on sale and the shop's own pages. */
export function linkPlaces(shop: LinkShop): PickOption[] {
  return linkOptions({ ...shop, pages: shop.pages.filter(p => p.status === "published") })
    .filter(o => !!linkCardTo(o.value) && !(o.group === "Books" && o.hint === "Not on sale yet"))
    .map(o => (o.value === "/" ? { ...o, label: "Your home page" } : o));
}

/** Where a card leads, in the owner's words: "Stockists", "instagram.com"; "" = nowhere yet. */
export const placeName = (to: string, places: PickOption[]): string => {
  const found = places.find(o => o.value === to);
  if (!found) return plainAddress(to) || to;
  return found.value === "/" ? "your home page" : found.label;
};

export function cardName(card: LinkCard, places: PickOption[]): string {
  const kind = LINK_KINDS[card.kind];
  if (card.kind === "products" || card.kind === "signup") return card.title || kind.name;
  return card.title || (card.to ? placeName(card.to, places) : kind.name);
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const parts = (day: string) => ({ year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)), date: Number(day.slice(8, 10)) });
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "February 28, 2027" */
export function dayWords(day: string): string {
  if (!day) return "";
  const { year, month, date } = parts(day);
  return `${capital(MONTHS[month - 1])} ${date}, ${year}`;
}
/** "February 28", with the year only when it is further off than that day's next turn. */
const shortDay = (day: string, today: string) => (readDay(dayWords(day).split(",")[0], today) === day ? dayWords(day).split(",")[0] : dayWords(day));

/** A typed day as "2027-02-28"; "" for an empty box, null when it can't be read. Without a year it is the next one to come. */
export function readDay(typed: string, today: string): string | null {
  const text = typed.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/[,.]/g, " ").replace(/\s+/g, " ");
  if (!text) return "";
  const make = (year: number, month: number, date: number) => {
    const at = new Date(Date.UTC(year, month - 1, date));
    return year >= 2000 && year < 2200 && at.getUTCMonth() === month - 1 && at.getUTCDate() === date ? at.toISOString().slice(0, 10) : null;
  };
  const iso = text.match(/^(\d{4})[-/ ](\d{1,2})[-/ ](\d{1,2})$/);
  if (iso) return make(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const words = text.match(/^([a-z]{3,}) (\d{1,2})(?: (\d{4}))?$/), other = text.match(/^(\d{1,2}) ([a-z]{3,})(?: (\d{4}))?$/);
  const [name, date, year] = words ? [words[1], words[2], words[3]] : other ? [other[2], other[1], other[3]] : [];
  const month = name ? MONTHS.findIndex(m => m.startsWith(name) || (name === "sept" && m === "september")) + 1 : 0;
  if (!month) return null;
  if (year) return make(Number(year), month, Number(date));
  const now = parts(today).year;
  for (let y = now; y < now + 9; y++) { const day = make(y, month, Number(date)); if (day && day >= today) return day; }
  return null;
}

/** The line under a card's name. `problem` = it isn't on the page now, or needs something from the owner. */
export function cardNote(card: LinkCard, shop: LinkShop, places: PickOption[], today: string): { text: string; problem?: boolean } {
  const bad = (text: string) => ({ text, problem: true });
  if (card.from && card.until && card.until < card.from) return bad("Its last day is before its first day");
  if (card.kind === "top" || card.kind === "link") {
    if (!card.to) return bad("Choose what it opens");
    if (!opensSomething(card.to, shop.books, shop.pages)) return bad("What it opens isn't on your website any more");
  }
  const when = cardDays(card, today);
  if (when === "over") return bad(`Its last day was ${dayWords(card.until)}`);
  if (when === "soon") return { text: `Shows from ${shortDay(card.from, today)}` };
  if ((card.kind === "top" || card.kind === "link") && linkedBook(card.to, shop.books) && isSoldOut(linkedBook(card.to, shop.books))) return bad("Hidden while the book is sold out");
  if (card.until) return { text: `Shows until ${shortDay(card.until, today)}` };
  if (card.kind === "products") {
    const n = card.items.length;
    return { text: n ? `${n === 1 ? "One" : ["Two", "Three", "Four", "Five", "Six"][n - 2] || n} you picked` : "Your four newest" };
  }
  if (card.kind === "signup") return { text: LINK_KINDS.signup.about.replace(/\.$/, "") };
  return { text: `Opens ${placeName(card.to, places)}` };
}
