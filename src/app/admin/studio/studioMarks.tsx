// The coloured icons beside the Studio's settings, search results and lists (Colophon bento, 23 December 2026).
// Drawing only: an icon is read from the words beside it, which say the same thing, so it is hidden from screen readers.
import {
  CalendarClock, Copy, Eye, EyeOff, History, Lightbulb, ListChecks, Plus, Redo2, Save, ShieldCheck, Sparkles, Trash2, Undo2, AlertTriangle, AppWindow, BookOpen, Bookmark, Code2, Cookie, CreditCard, FileText, Folder, Heading, Image, LayoutGrid, LayoutTemplate,
  Mail, Megaphone, Menu, MousePointerClick, Palette, PanelBottom, PanelTop, PenLine, PlayCircle, Rows3, Ruler, Search, Send, Share2, ShoppingBag, SlidersHorizontal,
  Smartphone, SquareStack, Star, Tag, ToggleRight, Truck, Type, UserRound, Wand2, type LucideIcon,
} from "lucide-react";
import type { Tint } from "../riso/bento";
import type { SearchKind } from "./studioSearch";

/** First match wins, so the narrow words come before the broad ones. */
const MARKS: Array<[RegExp, LucideIcon, Tint]> = [
  [/custom code|css|script/i, Code2, "lilac"],
  [/preset|saved theme|theme look|personality/i, Wand2, "lilac"],
  [/cookie/i, Cookie, "apricot"],
  [/payment/i, CreditCard, "sky"],
  [/site & sharing|sharing|social|share/i, Share2, "sky"],
  [/announcement/i, Megaphone, "apricot"],
  [/newsletter|email/i, Mail, "lilac"],
  [/header|masthead/i, PanelTop, "sky"],
  [/footer/i, PanelBottom, "sky"],
  [/pop-?up|dialog|notice|toast/i, AppWindow, "lilac"],
  [/logo|wordmark|brand/i, Bookmark, "mint"],
  [/menu|navigation|\bnav\b|breadcrumb/i, Menu, "apricot"],
  [/colou?r|scheme/i, Palette, "apricot"],
  [/font|type\b|typograph|text size|words/i, Type, "sky"],
  [/heading/i, Heading, "sky"],
  [/button|link/i, MousePointerClick, "lilac"],
  [/spacing|width|scale|size|ruler/i, Ruler, "mint"],
  [/bag|cart|checkout/i, ShoppingBag, "mint"],
  [/account|artist|author|about/i, UserRound, "lilac"],
  [/wishlist|review|rating|star/i, Star, "apricot"],
  [/track|deliver|shipping/i, Truck, "sky"],
  [/search/i, Search, "sky"],
  [/book|product|buy|edition/i, BookOpen, "mint"],
  [/catalog|collection|categor|shop\b|grid|card/i, LayoutGrid, "apricot"],
  [/photo|image|picture|cover/i, Image, "lilac"],
  [/feature|on or off|switch/i, ToggleRight, "mint"],
  [/section/i, Rows3, "lilac"],
  [/page|journal|404|not found/i, FileText, "sky"],
  [/motion|animation|effect|transition/i, PlayCircle, "lilac"],
  [/phone|mobile/i, Smartphone, "mint"],
  [/form|field|input/i, PenLine, "apricot"],
  [/tag|badge|sticker/i, Tag, "apricot"],
  [/error|empty|warning/i, AlertTriangle, "apricot"],
];
const TURNS: Tint[] = ["sky", "mint", "apricot", "lilac"];

const KINDS: Record<SearchKind, [LucideIcon, Tint]> = {
  action: [Send, "mint"], page: [FileText, "sky"], section: [Rows3, "lilac"], style: [SlidersHorizontal, "apricot"], text: [Type, "sky"],
  menu: [Menu, "apricot"], area: [Folder, "mint"], element: [SquareStack, "lilac"], book: [BookOpen, "mint"],
};

function Chip({ icon: Icon, tint, size = 17 }: { icon: LucideIcon; tint: Tint; size?: number }) {
  return <span className="cb-mark studio-mark" data-tint={tint} aria-hidden="true"><Icon size={size} strokeWidth={2} /></span>;
}

/** The icon for a settings group, page or words group, by its title. An unknown title takes the next colour in turn. */
export function StudioMark({ words, index = 0 }: { words: string; index?: number }) {
  const hit = MARKS.find(([re]) => re.test(words));
  return <Chip icon={hit?.[1] || LayoutTemplate} tint={hit?.[2] || TURNS[index % TURNS.length]} />;
}

/** A command's own icon, read from its words. */
const ACTIONS: Array<[RegExp, LucideIcon]> = [
  [/^save/i, Save], [/publish to|^publish/i, Send], [/^discard|^delete|^remove/i, Trash2], [/history|^restore/i, History], [/schedule/i, CalendarClock], [/health|check/i, ShieldCheck],
  [/^undo/i, Undo2], [/^redo/i, Redo2], [/^view|^show|preview/i, Eye], [/^hide/i, EyeOff], [/duplicate|copy/i, Copy], [/phone|mobile/i, Smartphone], [/brand|theme|look/i, Palette],
  [/^add|^new/i, Plus], [/\bai\b|fill in/i, Sparkles], [/setup|checklist/i, ListChecks], [/help|tips|shortcut/i, Lightbulb], [/image|picture|media/i, Image], [/page/i, FileText],
];

/** The icon for a Find anything result. */
export function KindMark({ kind, words = "" }: { kind: SearchKind; words?: string }) {
  const [kindIcon, tint] = KINDS[kind];
  const icon = (kind === "action" && ACTIONS.find(([re]) => re.test(words))?.[1]) || kindIcon;
  return <Chip icon={icon} tint={tint} size={16} />;
}
