import { FooterMenu } from "./StoreMenu";
import type { FooterGroupShown } from "../features/site/footerNavigation";

/** The footer's link groups, each with its own heading (footerNavigation.ts decides which). */
export function GroupedFooterNavigation({ groups }: { groups: FooterGroupShown[] }) {
  return <>
    {groups.map(group => <nav key={group.id} aria-label={group.heading || undefined} className="min-w-0 sm:min-w-[10rem] grid grid-rows-subgrid row-span-2 content-start" data-footer-group={group.id}
      data-studio-target={group.id === "collections" ? "menus:categories|copy:Footer|style:footer" : "menus:footer|copy:Footer|style:footer"} data-studio-label={group.id === "collections" ? "Footer collections" : "Footer navigation groups"}>
      <p className="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.2em] mb-5"><span data-studio-copy={group.copyKey}>{group.heading}</span></p>
      <div className="fm-footer-list break-words"><FooterMenu items={group.items} copyKeys={group.copyKeys} /></div>
    </nav>)}
  </>;
}
