import { createContext, useContext } from "react";
import type { SettingAddress } from "../../lib/studioLocation";
import type { WebsiteConnection } from "../websiteLinks";
import type { PickedField } from "./elementCatalog";
import { settingPage } from "./settingTopics";

/** What the shop keeps outside Studio for these settings, and how to go there. */
export const KeptInAdmin = createContext<{ find: (topics: (string | undefined)[]) => WebsiteConnection | null; open: (place: string, /** The page of settings the button is on, to come back to. */ from?: SettingAddress) => void } | null>(null);

/** One button for what lives in the rest of the admin (the shop's email, its policies), instead of a sentence saying where to go. */
export function AdminButton({ to, from, children }: { to: string; from?: SettingAddress; children: string }) {
  const kept = useContext(KeptInAdmin);
  return kept ? <button type="button" className="studio-admin-link" data-admin-link={to} onClick={() => kept.open(to, from)}>{children}</button> : null;
}

/** At the foot of a page of settings: where the thing itself is kept ("Prices and delivery places are set in Shipping."). */
export function AdminLink({ fields }: { fields: PickedField[] }) {
  const kept = useContext(KeptInAdmin), topics = fields.map(x => settingPage(x.group.id, x.field.key)), to = kept?.find(topics);
  return to ? <div className="studio-kept-in" data-kept-in={to.place}><p>{to.says}</p><AdminButton to={to.place} from={topics[0]}>{to.button}</AdminButton></div> : null;
}
