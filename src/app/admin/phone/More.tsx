// Everything else: each page of the admin, the other app, and the switches for this phone.
import { useState } from "react";
import { INVENTORY_APP_URL, useInventoryWaiting } from "../appSwitch";
import { List, PageTop, Pill, Row, Screen, Sec, Say, Toggle, usePh } from "./kit";
import { Ic } from "./icons";
import { GROUPS } from "./places";
import { full } from "./phoneRoute";

export function More() {
  const ph = usePh(), a = ph.admin, waiting = useInventoryWaiting();
  const [busy, setBusy] = useState(false);
  const count: Record<string, number | null | undefined> = { Bookshops: a.badges.askingShops, Reviews: a.badges.pendingReviews, "Shop details": a.badges.openPrivacyRequests };
  return (
    <Screen top={<PageTop close title="Everything else" />}>
      {GROUPS.map((g) => <div key={g.title} className="pg"><Sec title={g.title} /><div className="apps">{g.items.map((i) => <button type="button" key={i.t} onClick={() => ph.go(i.to)}><i><Ic n={i.icon} />{!!count[i.t] && <span className="n">{count[i.t]}</span>}</i>{i.t}</button>)}</div></div>)}
      <Sec title="Your shop" />
      {a.checkoutPaused && <Say tone="hot" icon="alert">Checkout is paused, so nobody can order. Turn it back on in Shop details.</Say>}
      <List>
        <Toggle t="Closed for now" d={a.wallOn ? "Readers see the “under construction” page" : "Readers can browse and buy"} on={a.wallOn} busy={busy || !a.settings} onChange={(on) => { setBusy(true); void a.setWall(on).then((ok) => { if (ok) ph.toast(on ? "Closed. Readers see the “under construction” page" : "Open. Readers can buy again"); }).finally(() => setBusy(false)); }} />
        <Row lo icon="globe" t="See your site" onClick={a.openSite} />
        <Row lo icon="palette" t="Change a page" onClick={a.openStudio} />
      </List>
      <Sec title="This phone" />
      <List>
        <Row icon="books" t="Inventory app" d="Stock, shops, sales and money" end={waiting ? <Pill tone="a">{waiting} waiting</Pill> : undefined} href={INVENTORY_APP_URL} />
        <Toggle t="Night" on={a.appearance === "dark"} onChange={a.toggleTheme} />
        <Row lo icon="history" t="What was changed, and when" onClick={a.openLogs} />
        <Row lo icon="doc" t="The admin as it was on a phone" onClick={a.desktopView} />
        <Row lo icon="key" t="Sign out" end={<span className="sm">{a.user.email}</span>} next={false} onClick={a.signOut} />
      </List>
      <p className="sm" style={{ textAlign: "center", margin: "16px 0 0" }}><button type="button" onClick={() => ph.go(full("settings/general"))}>All settings</button></p>
    </Screen>
  );
}
