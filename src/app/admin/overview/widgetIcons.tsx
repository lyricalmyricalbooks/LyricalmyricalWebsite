import {
  Activity, ArrowRightLeft, BadgePercent, BarChart3, BellRing, BookOpen, CalendarDays, CalendarRange, ChartLine, ClipboardList, Clock3, Compass, Contact, Crown, DoorOpen,
  ExternalLink, Eye, Filter, Flame, Footprints, Gauge, Gift, Globe2, Hourglass, Inbox, Layers, Link2, ListChecks, LogOut, MailCheck, MapPin, Megaphone, Menu, MonitorSmartphone, Mouse,
  MousePointerClick, Newspaper, NotebookPen, Package, PenLine, PieChart, Radio, Repeat, Rocket, Route, Search, SearchX, ShoppingBag, ShoppingCart, Sigma, Snail, Sparkles, Star,
  Tags, Target, TicketPercent, Timer, TrendingUp, Trophy, Truck, Users, Wallet, type LucideIcon,
} from "lucide-react";
import type { WidgetType } from "./overviewBoard";

/** The picture on each widget's top line, so a widget is found by its shape before its name is read. */
const ICONS: Partial<Record<WidgetType, LucideIcon>> = {
  needs: ListChecks, changes: TrendingUp, newest: Inbox, readiness: Rocket, live: Radio,
  story: Newspaper, chart: ChartLine, figures: Sigma, best: Trophy, money: Wallet, formats: Layers, countries: Globe2, categories: Tags, weekdays: CalendarDays, hours: Clock3,
  fulfilment: Truck, codes: TicketPercent, calendar: CalendarRange, goal: Target, notes: NotebookPen, shipDays: Package,
  titles: BookOpen, viewed: Eye, launches: Rocket, bookOfWeek: Crown, lookNoBuy: Eye, signed: PenLine,
  gaKpis: Activity, channels: Compass, gaSources: Link2, landing: DoorOpen, gaPages: BarChart3, gaCountries: Globe2, gaDevices: MonitorSmartphone, livePages: Radio, pageTime: Timer,
  visitHours: Clock3, actions: MousePointerClick, outbound: ExternalLink, newReturning: Repeat, moves: ArrowRightLeft, firstPage: Footprints, sectionClicks: MousePointerClick,
  deviceSteps: MonitorSmartphone, navLinks: Menu, bookPage: BookOpen, notFound: SearchX, filters: Filter, bagPeek: ShoppingBag, readDepth: Mouse, journeys: Route, exitPages: LogOut,
  clarity: Flame, dropOff: Filter, funnel: Filter, checkout: ShoppingCart, sources: Compass, campaigns: Megaphone, landingSales: DoorOpen, devices: MonitorSmartphone,
  searches: Search, missed: SearchX, google: Search, googleQueries: Search, googlePages: BarChart3, speed: Gauge, counter: Activity,
  custKpis: Users, retention: Repeat, top: Crown, carts: ShoppingCart, reminders: MailCheck, newsletter: Newspaper, reviews: Star, map: MapPin, giftOwed: Gift,
  stockKpis: ClipboardList, reprint: Hourglass, wanted: BellRing, backInStock: BellRing, slow: Snail, low: Package, preorders: BadgePercent, soldOut: Hourglass,
};

const FALLBACK = { today: ListChecks, sales: PieChart, titles: BookOpen, traffic: Compass, search: Search, customers: Contact, stock: Package } as Record<string, LucideIcon>;

export function WidgetIcon({ type, band }: { type: WidgetType; band: string }) {
  const Icon = ICONS[type] || FALLBACK[band] || Sparkles;
  return <span className="rp-wb-icon" aria-hidden="true"><Icon size={17} strokeWidth={2} /></span>;
}
