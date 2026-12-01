import { goHint } from "./shortcuts";
import { FileText, HelpCircle, Images, LayoutList, Navigation, Palette, Search, ShieldCheck, SwatchBook, Type } from "lucide-react";

export type RailTab = "sections" | "style" | "text" | "menus" | "pages" | "media" | "themes";
export type RailTabDef = { id: RailTab; label: string; short: string; Icon: typeof Palette; hint: string; group: "design" | "site" };
export const RAIL_TABS: RailTabDef[] = [
  { id: "sections", label: "Page layout", short: "Layout", Icon: LayoutList, hint: "Add, arrange and edit this page's sections", group: "design" },
  { id: "style", label: "Theme settings", short: "Theme", Icon: Palette, hint: "Colours, fonts, buttons and every element's look", group: "design" },
  { id: "text", label: "Text & labels", short: "Text", Icon: Type, hint: "Every word shoppers see", group: "design" },
  { id: "pages", label: "Pages", short: "Pages", Icon: FileText, hint: "About, Contact, policies and other pages", group: "site" },
  { id: "menus", label: "Navigation", short: "Menus", Icon: Navigation, hint: "Menus, shop categories and their order", group: "site" },
  { id: "media", label: "Media", short: "Media", Icon: Images, hint: "Your uploaded images: descriptions, sizes and where each is used", group: "site" },
  { id: "themes", label: "Themes", short: "Themes", Icon: SwatchBook, hint: "Your saved themes, ready-made looks and private preview links", group: "site" },
];

type RailProps = {
  active: RailTab;
  onSelect: (id: RailTab) => void;
  onFind?: () => void;
  onHealth?: () => void;
  onHelp?: () => void;
  healthIssues?: number | null;
  workbenchOpen?: boolean;
};

/** Studio's left icon rail: grouped workspaces (Design / Site) plus pinned utilities. */
export function StudioRail({ active, onSelect, onFind, onHealth, onHelp, healthIssues, workbenchOpen }: RailProps) {
  const designTabs = RAIL_TABS.filter(t => t.group === "design");
  const siteTabs = RAIL_TABS.filter(t => t.group === "site");
  const renderTab = ({ id, label, short, Icon, hint }: RailTabDef) => (
    <button key={id} type="button" aria-pressed={active === id} aria-label={label} title={`${label} — ${hint} (${goHint(id)})`} onClick={() => onSelect(id)}>
      <Icon size={18} aria-hidden /><span aria-hidden>{short}</span>
    </button>
  );
  return (
    <nav className="studio-rail" aria-label="Studio workspaces">
      <div className="studio-rail-group">{designTabs.map(renderTab)}</div>
      <div className="studio-rail-divider" role="separator" aria-hidden="true" />
      <div className="studio-rail-group">{siteTabs.map(renderTab)}</div>
      {(onFind || onHealth || onHelp) && (
        <div className="studio-rail-utilities">
          <div className="studio-rail-divider" role="separator" aria-hidden="true" />
          {onFind && (
            <button type="button" aria-label="Find anything" title="Find anything (Ctrl+K)" onClick={onFind}>
              <Search size={17} aria-hidden /><span aria-hidden>Find</span>
            </button>
          )}
          {onHealth && (
            <button type="button" aria-label="Studio Health & Workbench" aria-pressed={Boolean(workbenchOpen)}
              title="Health, Changes & Setup (W)" onClick={onHealth}>
              <span className="studio-rail-icon-wrap">
                <ShieldCheck size={17} aria-hidden />
                {Boolean(healthIssues && healthIssues > 0) && <span className="studio-rail-dot" aria-hidden />}
              </span>
              <span aria-hidden>Health</span>
            </button>
          )}
          {onHelp && (
            <button type="button" aria-label="Help, tips and shortcuts" title="How Studio works & keyboard shortcuts (?)" onClick={onHelp}>
              <HelpCircle size={17} aria-hidden /><span aria-hidden>Help</span>
            </button>
          )}
        </div>
      )}
    </nav>
  );
}
