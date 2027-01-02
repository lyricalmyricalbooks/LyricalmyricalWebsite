// The coloured pieces of the Colophon bento look (22 December 2026): the pastel icon beside a card's or a pop-up's
// title, the icon on a status tile, a person's initials, and the small charts inside figure tiles. Drawing only:
// nothing here reads data. Styles: riso/colophon-pages.css.
import type { ReactNode } from "react";
import {
  AlertTriangle, Archive, ArrowDown, ArrowRight, ArrowUp, Banknote, BarChart3, BellRing, Bike, BookOpen, Boxes, CalendarClock, Check, CheckCheck, CircleSlash, CircleX, Clock3, Coins,
  Copy, CreditCard, Crown, DatabaseBackup, Download, FileText, Gift, Globe, Hourglass, ImageIcon, Inbox, KeyRound, Lightbulb, Layers,
  LayoutGrid, Link2, Mail, MailOpen, MapPin, MessageSquare, Package, Palette, Pause, Pencil, Percent, Plus, Receipt, Reply, RotateCcw,
  Eye, EyeOff, Maximize2, Printer, Search, Settings2, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, Star, StarOff, Store, Tag, Trash2, Truck, Undo2, Upload, UserPlus, UserRound,
  Users, Wallet, X, Zap, type LucideIcon,
  Radio, UsersRound, Footprints, Timer, Repeat,
} from "lucide-react";

export type Tint = "mint" | "apricot" | "sky" | "lilac" | "alert";
export type Mark = { icon: LucideIcon; tint: Tint };

/** First match wins, so the narrow words come before the broad ones. */
const MARKS: Array<[RegExp, LucideIcon, Tint]> = [
  [/^(delete|remove|clear every)/i, Trash2, "alert"],
  [/^(discard|leave without|stop )/i, AlertTriangle, "alert"],
  [/what's new/i, Sparkles, "lilac"],
  [/refund|return\b|void/i, Undo2, "apricot"],
  [/fix before|shop errors|what's blocking/i, AlertTriangle, "alert"],
  [/google shopping/i, ShoppingBag, "mint"],
  [/share|add link|artist links|redirect|web address/i, Link2, "sky"],
  [/gift card/i, Gift, "lilac"],
  [/shipping profile|carrier|shippo|label|parcel|dispatch|tracking|^shipping$|shipping zone|^mark (delivered|out for)|\bdelivery zone/i, Truck, "sky"],
  [/pickup|local delivery/i, Bike, "mint"],
  [/customs|international|countr|where (readers|visitors)|domain|google (analytics|search)|found on google|pages google/i, Globe, "sky"],
  [/^activity/i, RotateCcw, "sky"],
  [/^help/i, Lightbulb, "lilac"],
  [/address|location|postal/i, MapPin, "apricot"],
  [/^add a tax rate/i, Plus, "mint"],
  [/^tax rates/i, Receipt, "sky"],
  [/^(new |edit )?shipping rate/i, Truck, "sky"],
  [/tax|rates?$/i, Percent, "apricot"],
  [/^gmail sending/i, Mail, "mint"],
  [/^email sender/i, UserRound, "sky"],
  [/^email branding/i, Palette, "lilac"],
  [/newsletter|email|gmail|sender|reminder|deliveries|resend/i, Mail, "lilac"],
  [/maintenance|store status|privacy|visibility/i, ShieldCheck, "mint"],
  [/stock hold|expiry|schedule|coming soon|pre-order|hold\b|busiest/i, CalendarClock, "apricot"],
  [/store polic|book details|publishing|more details|details tab|rows on|request/i, FileText, "sky"],
  [/store identity|ready to sell|^general/i, Store, "mint"],
  [/test sale|checkout|readiness|walkthrough|abandoned/i, ShoppingBag, "apricot"],
  [/^paypal$/i, Wallet, "lilac"],
  [/^manual payment/i, Banknote, "apricot"],
  [/^footer payment/i, CreditCard, "sky"],
  [/stripe|paypal|payment|money goes|balance/i, CreditCard, "mint"],
  [/connect|shop's own counter|clarity|send sales/i, Zap, "lilac"],
  [/backup|export|download/i, DatabaseBackup, "sky"],
  [/import/i, Download, "sky"],
  [/key|secret|secure/i, KeyRound, "apricot"],
  [/photo|image|picture|library|crop/i, ImageIcon, "lilac"],
  [/categor|tags|discount|sale pricing|^price|pricing|coupon/i, Tag, "apricot"],
  [/ai writ|assistant|curated|recommend/i, Sparkles, "lilac"],
  [/\breview|\brating/i, Star, "apricot"],
  [/your own visits|customer|people come|who /i, Users, "lilac"],
  [/search|people find|seo|index/i, Search, "sky"],
  [/^assign/i, BookOpen, "sky"],
  [/^share|^add widgets|^your goals/i, Sparkles, "mint"],
  [/stock|inventory|reprint|running low|match books|waiting to send/i, Boxes, "mint"],
  [/editions|box set|variant|product type|add-ons/i, Layers, "lilac"],
  [/branding|template|design|colour/i, Palette, "lilac"],
  [/currency/i, Coins, "mint"],
  [/what changed|history|undo/i, RotateCcw, "sky"],
  [/alert|notification/i, BellRing, "apricot"],
  [/funnel|sources|campaign|analytics|sell|widget|board|report|speed|viewed|landing/i, BarChart3, "mint"],
  [/order/i, Package, "apricot"],
  [/book|title|catalog/i, BookOpen, "mint"],
  [/duplicate|copy/i, Copy, "sky"],
  [/note|message|reply/i, MessageSquare, "sky"],
  [/settings/i, Settings2, "sky"],
  [/edit|change|rename/i, Pencil, "sky"],
];

/** The icon and colour for a card or pop-up, read from its title. Unknown titles get none: a plain title is fine. */
export function markFor(title?: string | null): Mark | null {
  const words = String(title || "").trim();
  if (!words) return null;
  const hit = MARKS.find(([re]) => re.test(words));
  return hit ? { icon: hit[1], tint: hit[2] } : null;
}

const MENU: Array<[RegExp, LucideIcon]> = [
  [/^(delete|remove|discard)/i, Trash2], [/^cancel/i, CircleX], [/^(import)/i, Upload], [/^(export|download)/i, Download], [/seo|index/i, Search],
  [/google shopping/i, ShoppingBag], [/^stop featuring|^unpin/i, StarOff], [/^feature|^pin/i, Star], [/^(duplicate|copy (rate|zone|this board|code|email))/i, Copy],
  [/link/i, Link2], [/^pause/i, Pause], [/^activate/i, Check], [/^print/i, Printer], [/^(edit|rename)/i, Pencil], [/^new/i, Plus], [/^reset/i, RotateCcw],
  [/up$/i, ArrowUp], [/down$/i, ArrowDown], [/^hide/i, EyeOff], [/^show|^view|^preview|^see it/i, Eye], [/paid|payment/i, CreditCard], [/refund|return/i, Undo2],
  [/settings/i, Settings2], [/fold/i, Layers], [/view/i, Maximize2], [/schedule/i, CalendarClock],
];

/** A menu line's icon, read from its words. Shown in the admin only (colophon-craft.css); the Studio's menus stay plain. */
export function menuIcon(label: string): ReactNode {
  const Icon = MENU.find(([re]) => re.test(label.trim()))?.[1];
  return <span className="rp-menu-auto" aria-hidden="true">{Icon && <Icon size={16} />}</span>;
}

/** The pastel square with its icon. Decoration: the title beside it says the same in words. */
export function MarkChip({ mark, size = 18 }: { mark: Mark; size?: number }) {
  return <span className="cb-mark" data-tint={mark.tint} aria-hidden="true"><mark.icon size={size} strokeWidth={2} /></span>;
}

const TILES: Record<string, Mark> = {
  all: { icon: LayoutGrid, tint: "sky" }, "all orders": { icon: Receipt, tint: "sky" },
  open: { icon: Package, tint: "apricot" }, completed: { icon: CheckCheck, tint: "mint" },
  active: { icon: Check, tint: "mint" }, scheduled: { icon: CalendarClock, tint: "sky" }, paused: { icon: Pause, tint: "lilac" },
  expired: { icon: Hourglass, tint: "lilac" }, exhausted: { icon: CircleSlash, tint: "lilac" },
  published: { icon: Globe, tint: "mint" }, draft: { icon: Pencil, tint: "lilac" }, drafts: { icon: Pencil, tint: "lilac" }, archived: { icon: Archive, tint: "lilac" },
  "out of stock": { icon: CircleX, tint: "alert" }, "low stock": { icon: AlertTriangle, tint: "apricot" }, "in stock": { icon: Boxes, tint: "mint" }, "reprint soon": { icon: RotateCcw, tint: "lilac" },
  "to ship": { icon: Package, tint: "apricot" }, "labels today": { icon: Truck, tint: "sky" }, oldest: { icon: Hourglass, tint: "lilac" },
  pending: { icon: Clock3, tint: "apricot" }, approved: { icon: Check, tint: "mint" }, rejected: { icon: CircleX, tint: "alert" },
  inbox: { icon: Inbox, tint: "sky" }, unread: { icon: MailOpen, tint: "apricot" }, replied: { icon: Reply, tint: "mint" },
  "best customers": { icon: Crown, tint: "mint" }, "came back": { icon: RotateCcw, tint: "sky" }, new: { icon: UserPlus, tint: "lilac" }, "gone quiet": { icon: UserRound, tint: "apricot" },
  "active cards": { icon: Gift, tint: "lilac" }, "balance outstanding": { icon: Coins, tint: "apricot" }, "sold in the shop": { icon: ShoppingBag, tint: "mint" },
  zones: { icon: MapPin, tint: "sky" }, rates: { icon: Tag, tint: "apricot" }, books: { icon: BookOpen, tint: "mint" }, "needs attention": { icon: BellRing, tint: "apricot" }, "in transit": { icon: Truck, tint: "sky" }, unpaid: { icon: CreditCard, tint: "lilac" },
  "on the site now": { icon: Radio, tint: "mint" }, visitors: { icon: UsersRound, tint: "sky" }, sessions: { icon: Footprints, tint: "apricot" }, "stayed a while": { icon: Timer, tint: "lilac" }, "returning visitors": { icon: Repeat, tint: "mint" },
  profiles: { icon: Truck, tint: "sky" }, countries: { icon: Globe, tint: "lilac" }, checkout: { icon: ShoppingBag, tint: "mint" },
};
const TURNS: Tint[] = ["sky", "lilac", "mint", "apricot"];

/** A figure tile's icon and colour, by its label; an unknown label takes the next colour in turn. */
export function tileMark(label: string, index = 0): Mark {
  const key = label.toLowerCase().replace(/ ·.*$/, "").trim();
  return TILES[key] || { icon: markFor(label)?.icon || SlidersHorizontal, tint: TURNS[index % TURNS.length] };
}

/** A person's initials on their own colour: the same person always gets the same one. */
export function Avatar({ name, size }: { name?: string | null; size?: "lg" }) {
  const words = String(name || "").split("@")[0].split(/[\s._-]+/).filter(Boolean);
  const text = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || "?").slice(0, 2)).toUpperCase();
  let sum = 0;
  for (const ch of String(name || "")) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0;
  return <span className="cb-avatar" data-tint={TURNS[sum % TURNS.length]} data-size={size} aria-hidden="true">{text}</span>;
}

/** A filled line across the foot of a figure tile. Gaps (nothing recorded) read as the floor, so pass only recorded days. */
export function TileSpark({ values }: { values: Array<number | null> }) {
  const vs = values.map((v) => Number(v) || 0);
  if (vs.length < 2 || !vs.some((v) => v > 0)) return null;
  const max = Math.max(...vs);
  const line = vs.map((v, i) => `${i ? "L" : "M"}${((i / (vs.length - 1)) * 200).toFixed(1)} ${(38 - (v / max) * 34).toFixed(1)}`).join(" ");
  return (
    <svg className="cb-spark" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
      <path className="cb-spark-fill" d={`${line} L200 40 L0 40 Z`} />
      <path className="cb-spark-line" d={line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** One bar split into coloured shares, with its key under it. Shares of nothing draw nothing. */
export function ShareBar({ parts }: { parts: Array<{ label: string; value: number; tint: Tint; text?: ReactNode }> }) {
  const shown = parts.filter((p) => p.value > 0);
  const total = shown.reduce((sum, p) => sum + p.value, 0);
  if (!total) return null;
  return <span className="cb-share" aria-hidden="true">{shown.map((p) => <span key={p.label} data-tint={p.tint} style={{ flexGrow: p.value / total }} />)}</span>;
}


const GLYPHS: Record<string, LucideIcon> = {
  "✓": Check, "⚠": AlertTriangle, "!": AlertTriangle, "✕": X, "▲": ArrowUp, "▼": ArrowDown, "→": ArrowRight, "↺": RotateCcw, "◷": Clock3, "★": Star,
};

/** A small drawn mark in place of a typed one (✓ ⚠ ✕ ● ○), which every phone draws differently. The words beside it say the same. */
export function Glyph({ k }: { k: string }) {
  const Icon = GLYPHS[k];
  if (Icon) return <span className="rp-glyph" data-glyph={k} aria-hidden="true"><Icon size="1em" strokeWidth={2.6} /></span>;
  if (k === "●" || k === "○") return <span className="rp-glyph" data-glyph={k} aria-hidden="true"><i /></span>;
  return <span className="rp-glyph" data-glyph={k} aria-hidden="true">{k}</span>;
}

/** Words that start with a typed mark ("✓ A key is stored."), with the mark drawn. Anything else comes back unchanged. */
export function withGlyph(words: ReactNode): ReactNode {
  const hit = typeof words === "string" ? /^([✓⚠✕▲▼●○!]) (.*)$/s.exec(words) : null;
  return hit ? <><Glyph k={hit[1]} /> {hit[2]}</> : words;
}
