# Feature notes: src/app/admin/CLAUDE.md

The dated feature notes that used to live in `src/app/admin/CLAUDE.md`, kept verbatim. That guide holds the standing rules and is
loaded whenever work happens in its folder; this file is read on demand. Find a feature's section by its heading (Grep).
Add new feature notes as a new file, `docs/agent-notes/admin/YYYY-MM-DD-<topic>.md`, never here (GitHub shows a conflict when two are added here), and put any new must-follow rule in the guide itself.

## Inventory app link (11 October 2026)

The shop and the inventory app (`lyricalmyricalbooks/lyrical-inventory`, Firebase project `lyricalmyrical-37c46`) share sales
and stock; the contract is `docs/INVENTORY_LINK.md` (same file as the inventory repo's `docs/website-link.md` — change both).
**The inventory app is the master count** for every linked edition; nothing here is a payment path.
- **Transport:** Functions open a second Admin SDK app on `lyricalmyrical-37c46` (`functions/inventoryLinkStore.js`, the only code
  that touches it) with their own service account, which the owner grants **Cloud Datastore User** there once.
- **Sales → app:** `onOrderInventoryPush` (any write to `orders/{id}`) and the 5-minute `inventoryLinkSweep` write
  `websiteOrders/{orderId}` in the inventory project. `functions/inventoryLink.js` `orderFootprint` counts physical copies of
  linked editions per order (box sets as their parts, minus `restockedItems`/`partialRestockedItems`), never what `writeStock`
  happened to do. The website's own record `inventoryPushes/{orderId}` (server-only, deny-all rule) is written first; links are
  frozen per order line. Orders count from the owner's start day (`startDay`, then a backfill). Section 3 › **Send older orders too**
  moves it earlier only (`startSales` again): `markPastOrders` stamps `websiteLink/website.pastFromAt` first (informational), then the
  backfill restarts. A later day is refused. The app brings every order in by itself (no "Bring them in" step): sales typed in
  by hand are linked, unclear ones wait under Needs you; its Storage check proves each book moved to Firestore intact.
- **Stock → website:** the app publishes `websiteStockFeed/{book}`; for each linked edition the sweep sets
  `max(0, min(feed.base − Σ inventoryPushes.net[book], feed.onHand))` (`stockPlanFor`), per book in one transaction that skips a
  book changed after the run started, with an `inventoryLog` row (reason "Inventory app"). Automatic runs (owner switch, every
  15 min) hold big changes, untracked books and books with no print run; the owner's confirmed preview applies them.
- **Postage from the app:** `app.shipment` on the inbox doc → `applyAppShipment` attaches tracking (`trackingSource:
  "inventory-app"`, `order-operations.externalLabel`) or dispatches with `externalDispatchProblem` (`functions/fulfillmentGuard.js`,
  parity with admin `dispatchProblem` in `dispatchGuard.parity.test.ts`; stricter on open cancel requests). `labelProblem` refuses a
  second website label. Refusals reach the app (`shipmentReply`) and the admin alerts (`shipmentIssues`).
- **Shared piles:** editions of one book linked to the same inventory book (signed/unsigned) share their copies
  (`functions/stockPools.js`): `readBooks`/`stockChanges` move every edition of the pile, `reserveStock` holds against it.
- **Counting on / no count:** a confirmed Apply turns `trackInventory` on for an `untracked` row even when `to === from`.
  A matched book with no count (`no-feed`, drop-down shows no "(N on hand)") is one the inventory app hasn't published;
  the app moves books left in its old storage over by itself on open (`_fbAdoptBook`).
- **Linked stock is read-only on the website:** `inventoryApi.adjustStock` refuses (`reason: "linked"`), `adminApi.updateBook` keeps live
  stock (`lockLinkedStock`), the editor/catalog/edition dialog show "Counted in the inventory app", CSV import skips it.
- **Admin:** Inventory › **Inventory app link** (`InventoryLinkPanel.tsx`, pure helpers `inventoryLink.ts`): connect → match books →
  send sales → preview/apply stock → automatic. Server ops are `createStripeCheckoutSession` `action: "inventoryLink"`
  (`functions/inventoryLinkAdmin.js`). Link state is admin-read `systemStatus/inventoryLink`; alerts in `adminAlerts.ts` `inventoryLinkAlerts`.
- **Safety rules from the first review (follow-up PR):** stock is applied only when the catch-up recorded every order that may
  have changed (`catchUp` `complete`; a full page resumes from `catchUpResumeAt`) and any re-send after new matches finished
  (`relinkBatch`, cursor `relinkCursor`). App labels are refused while `operations.labelPurchasePending`. Confirmed Apply turns
  `trackInventory` on only when every edition is a matched printed one (`untracked-mixed` hold otherwise); a `_` link on a book now
  sold in editions holds (`now-has-editions`). Removing matches never needs the inventory app (Unmatch all). Order detail ›
  **Remove the inventory app label** (`fulfillmentAction("clear_app_label")`). Waiting orders age by `pendingSince`.
- **Switching apps (23 October 2026):** the rail opens with **Website · Inventory** (`admin/AppSwitcher.tsx`, pure rules
  `admin/appSwitch.ts`, shared with the inventory app's `src/lib/app-switch.js`; docs/INVENTORY_LINK.md › Switching between the
  apps); phones/tablets also get an **Inventory ↗** pill in the top bar (owner's ask: one tap on the phone). Each app names its
  tab (`lm-website-admin` / `lm-inventory-app`); a click goes to the tab this page opened before, else `window.open("", name)`
  (which also finds the tab that opened this one), else a new one — never `opener.focus()`, which browsers ignore (opener
  kept on purpose for the name lookup), and a deep link changes only the
  `#fragment` (`#orders/<id>` here, `#website-order=<id>` there) so neither app reloads. Installed apps (standalone/TWA) use the
  plain link so the phone hands it over. The count is `pendingImport.count` (null = link not connected, no badge), set with `startDay` by
  Dashboard's alert check (`setInventoryLink`). Order detail's toolbar has **See it in the inventory app** only for orders the
  link sent (`orderInInventoryApp` = the server's `countsForInventory`) with printed books.
- **One to-do list and new books (25 October 2026):** docs/INVENTORY_LINK.md › One to-do list and new books. The sweep reads
  `websiteLink/app` every run (`todo` → `state.app.todo` via `cleanAppTodo`; `linkRequests` = the app's "Add to the app", applied by
  `linkRequestPlan` in a transaction with Match these' guards, answers in `state.appLinkReplies` → `websiteLink/website.linkReplies`),
  writes `websiteLink/website.todo` (`websiteTodo`: owner holds, open matches, app-only books; only when its `stable` signature
  changes) and, hourly with the match check, `websiteLink/catalog` (`shopBooksForApp`) and `state.appOnlyBooks` (`appBooksForShop`).
  A link added there sets `status.relinkPending` too so the run's own relink can't clear it. Admin: alerts `inventory-app-<id>` (action
  `inventoryApp`, button opens `INVENTORY_APP_URL + appHash` through the switch) and `inventory-link-app-books`; Inventory app link ›
  **In the inventory app, not in the shop** › **Add to the shop** (BookEditor `prefill` + `onCreated` → op `linkNewBook`, draft only) /
  **Not for the shop** (`ignoreAppBooks`, Undo = `unignoreAppBooks`). The app's list price reaches the website (`projectInventoryCatalog`
  `price`); a draft gets it only in CAD (`shopDraftFrom`).
- **Book details in step + one search (27 October 2026):** docs/INVENTORY_LINK.md › Book details in step, and one search. The hourly
  match check also writes `websiteLink/catalog.linked` (`linkedForApp`), `state.detailDiffs` (`detailDifferences`, the rule both apps
  share, pinned by `docs/link-details-fixture.json` in both repos) and `state.appBookIndex` (`appBookIndex`). Inventory app link ›
  **Details that differ from the app**: **Use the app's** (op `applyDetail`: re-reads both sides, refuses a changed signature, writes one
  field via `detailPatch`, stamps `detailsChangedAt` so the next sweep refreshes the app's copy) / **Leave as is** (op `keepDetail`,
  `keptDetails { id: signature }`); opening the page runs op `checkDetails`. Alert `inventory-link-details`. Admin search
  (`GlobalSearch` `appBooks`/`appConnected`) adds **In the inventory app** rows (`matchAppBooks`, `inventoryBookUrl`) and **Search the
  inventory app for “…”** (`inventorySearchUrl`); deep links into the admin: `#search=<text>` (`searchFromHash`, opens the search and puts
  the page's address back) and `#catalog/book/<id>` (route `bookId`, opens the book editor, address becomes `#catalog`).
- **Deploy** Firestore rules + Functions with the frontend. Local tests use in-memory fakes (`functions/inventoryLink.fakes.mjs`);
  they don't prove the IAM grant, the deployed trigger or the inventory app's import.

## Riso Press admin design system

`src/app/admin/riso/` implements the published **Riso Press design system**
(artifact https://claude.ai/artifact/MvJwSgL7vE4vExRKaC9Gph): newsprint/ink palette, flare
`gold` primary fill with **ink** text (never lighten it), `gold-text` for flare words,
square corners, 2px ink outlines on objects and hairlines inside lists, flat offset
shadows by day, warm-grey night mode, Anton / Archivo / DM Mono, status = glyph + word.
If tokens change there, update `riso.css` to match.

**Pressroom (22 October 2026, Julian's concept A, https://claude.ai/artifact/AR9vcvX5mR5JNCDHeBpFte):** the last layer of
`riso.css` ("Pressroom") restyles the whole admin: cream page, 232px ink rail (`--rp-rail*`; "Website admin" under the wordmark, 16px line icons in one column (faint, label colour on hover/current), active item
cream, `data-nav` on each item, Orders badge red), 64px top bar with a hairline (search, "Shop open" as glyph + word, round
ink avatar), 72px Anton titles, 40px underlined page tabs, figures as a ledger (2px ink rule over mono labels/36px mono
values), cards as flat sheets (1px border + 2px ink top rule, no shadow; every `--rp-shadow*` is `none` except
`--rp-shadow-float` for dialogs/menus/toasts), 36px flat sentence-case buttons, 28px chips (ink when chosen), mono table
heads with 56px rows, rounded tinted badges, alerts as tinted lines with an underlined text action. Restyle through these
classes; don't bring back shadows, offset boxes or uppercase buttons. The top bar holds only search, shop status and the
avatar menu (View site, Help, appearance, Log out live in that menu; Add book is on Books), plus the Inventory app pill below 1024px; the rail has no account card.
Every Pressroom selector is scoped `.rp:not(.studio-editor)` so Studio keeps its own look; keep new layer rules scoped the same way. Overview draws its own
masthead: `Dashboard` skips `PageHeader` there and passes the alerts through `PageAlertsSlot` (`riso/components.tsx`), so
`OverviewBoard` renders title + period chips → alerts → tabs → figures with the updated line and board actions under them.

**Pressroom refreshed (9 November 2026, owner picked direction D, https://claude.ai/artifact/PhkLDg7HR26ow7NYk6QDgp):**
the Overview header shows an ink **Needs you** strip under the title (`overview/NeedsStrip.tsx`, pure `needsStrip.ts`;
`BoardHeader.needs`): live counts by the Orders tabs' own rule (`orderNeeds` → `tabCountsFor`, so archived/test orders never count) for "Ready to pack"/"Ready to ship", open requests, reviews, messages, the first
reprint-watch title that still has copies and the sold-out count (a failed read says so, never a false calm), each a link (orders open on their queue via `openOrdersQueue`), plus one flare button
(Start packing, else Ship orders). The board widget it summarises is now titled **Every open job**. Headline/Key figures feet
say what moved in words (`TrendWords`, pure `trendWords.ts`: "CA$96.00 more than yesterday", "Down from 3.4%"); the `%`
badge `Trend` stays for other panels. Orders rows (table and phone cards) end with a **Next step** button (`orderNextStep.ts`:
Pack, Ship, Review, Hand over…) that only opens the order. Not built: an "N low" count on the Inventory rail item (it would
need a books read in the shell every 5 minutes); the strip carries the low-stock line instead.

**Sub tabs as an ink switch (9 November 2026, owner picked direction C, https://claude.ai/artifact/NRoSaz44MZurtuncspS8Rj):**
`Tabs variant="switch"` draws a page's sub tabs as one ink bar (rail colour) with the chosen tab a cream block; used by
`SettingsTabs` (General, Payments), Shipping, Email sender and Inventory. Other `variant="page"` rows (Orders queues, Book editor,
Overview topics, shipping profile) keep the underlined look. Names: General = Status · Shop info · Visitors · Upkeep; Payments =
Status · Ways to pay · On the shop; Shipping = Status · Rates · Labels · Pickup & local; Email sender = Emails · Sender · Sent;
Inventory = Stock · Inventory app. Tab ids and address slugs did not change, so old links still open the same tab.

**Riso redesign (10 November 2026, owner's handoff "Admin dashboard redesign"):** the last `riso.css` layer brings back
2px ink outlines and flat offset shadows (`--rs-ink`, `--rs-shadow`, `--rs-hair`) on every page **except Overview**
(Orders kept the Pressroom look until the 12 November bento pass; the Overview draws its own bento page). Page rules are scoped
`:is(.rp .rp-rs, .rp.rp-rs)`; `Dashboard` adds `rp-rs` to the `rp-page` wrapper unless `keepsOldLook`, and to the book
editor root (a full page beside the 248px rail on desktop). Sidebar is `NAV` as is (Settings one item; its pages are a
boxed tab row under the Settings header, `SETTINGS_COPY`). New top-level **Design** page (`DesignPage.tsx`, tab `design`)
opens Studio; closing Studio returns there. Books default to a cover grid (`lm:books-view`), Customers to four tiles
(`SEGMENT_TILES`), Discounts to coupon cards (`discountStub`, header button via `NEW_DISCOUNT_EVENT`), Reviews keep decided
cards with Undo (`handled`), Messages is a two-pane inbox. Search is a ⌘K palette listing every page when empty.

**Overview pages (3 December 2026, owner's handoff "UI Overview page redesign"):** replaces the November Daily desk bento.
Daily desk, Everything, Sales & money, Titles, Visitors and Stock each draw a designed page (`overview/OverviewPages.tsx`,
pure helpers `overviewPages.ts`, CSS `overviewPages.css`, tokens `--ov-*`) under one header (`.ovp-head`: 44px title, one line,
period segment, compare select, black Add widgets); the shell header steps aside (`ownMasthead` in `Dashboard.tsx`).
`BoardHeader.page` carries the page; `PAGE_COVERS` hides widget types the page already shows, and the rest fold under a
"Your widgets" toggle (`lm:overview-widgets-open`). Search & site health and Customers keep their widgets. The money card is
"Taken in" (gross, books, shipping, tax, codes, refunds), not the mockup's payout: the shop stores no payout or fee data.
Sample data for screenshots: `/admin?debug=true&sample=overview` (dev only, `overviewSample.ts`, writes nothing).
The page list on the left takes per-section tints (`RailInfo` `tint`, `riso/nav.ts`).

**Bento pages (12 November 2026, owner chose "Overview now, others next PR"):** every page but the Overview now takes
`rp-rs` (Orders and the order page included; `keepsOldLook` is only Overview/analytics) and the last `riso.css` layer
("Bento pages", `--bp-*` tokens) restyles it in the desk's language: white ground, `PageHeader` `eyebrow` (`pageEyebrow` in
`riso/nav.ts`: "Sell · Orders", "Settings · Shipping"; the Settings breadcrumb it replaces is gone), 54px upright titles,
cream tiles with a 2px ink outline, 18px corners and a 4px shadow (cards, figures, `od-card`, `bk-grid-card`, `od-list`,
coupons, reviews, customer tiles), 12px buttons/inputs, pill tabs/filters/badges. Cards in a stack or grid get no extra
card-after-card margin. Restyle new pages through these classes rather than page-specific overrides.

**Colophon bento (22 December 2026, owner's yes; current standard, wins over Calm v4 below):** `riso/colophon.css` is the
last admin layer, nested under `.rp.rp-calm.rp-calm.rp-calm.rp-calm` so it outranks calm.css without touching it. Warm
paper ground, white 22px tiles with no lines or shadows, mint / apricot / sky / lilac / alert accents, black pill buttons,
dark side menu; every colour is a token with a night value. Archivo for words and figures, DM Mono for ids and table heads.
- **Tiles as filters:** `Tabs variant="tiles"` (`TabItem.note`, `tone`) replaces the second side menu on Orders, Books,
  Inventory, Discounts, Reviews and Messages. The Overview uses pills; only Settings keeps a `RAILS` menu.
- **Screenshots:** `node scripts/admin-shots/shoot.mjs --out=/tmp/shots --pages=orders,catalog@Edit --themes=light,dark`
  runs the real admin on made-up data with Firestore swapped out; it never reaches the live shop. `live.json` is optional,
  local and never committed.
- **Order covers:** `packingInfo` reads `photos[0].url`; photos are objects, so order cards had no cover before.

**Colophon bento, round two (22 December 2026, owner asked for more design polish):** `riso/colophon-pages.css` loads after
`colophon.css` (one more `.rp-calm`, so no `!important` is needed) and styles each page with colour, icons and small charts.
The parts are in `riso/bento.tsx`: `markFor(title)` gives a card or pop-up its icon from its title (add a word to `MARKS`
rather than a page override), `tileMark(label)` a figure tile's icon and colour, plus `Avatar`, `TileSpark` and `ShareBar`.
A `Dialog` takes `lead` for something other than an icon. Sparks skip days that were never recorded. On phones a stacked
table row is a card of label-over-value pairs.

**Colophon bento, round three (22 December 2026, owner: "no stone unturned"):** `riso/colophon-craft.css` loads last. It rebuilds
the sections that were once hand-made for one page (book editor, shipping, taxes, email, order steps) and holds one shape each
for a message (`.rp-note`), a group of fields (`.rp-keybox`), a list inside a card (`.rp-inset-list`) and a how-to fold.
Typed marks (▲ ✓ ⚠ ↗) are drawn by `Glyph` in `riso/bento.tsx`. Tiles are always 16px apart: never give a card its own margin.
- **Sign-in and "Opening the admin" are the owner's black poster** (`.rp-poster`: stacked name with Books outlined, marker tape,
  stripes, star), the same as the inventory app's. It was a plain card for a day and the owner asked for the old one back.
  Never restyle it. The marker font file holds only the letters of "website admin"; other words need a new file.

**Calm v4 (12 November 2026, owner's mockup v4; wins over the bento notes above; the layer under Colophon):** `riso/calm.css`
(imported after `riso.css`) restyles the shell (`AppShell className="rp-calm"`, also on the book editor root) and every page
through `.rp.rp-calm .rp-page …`: `--c-*` tokens (ground #f7f6f2, white cards, tomato accent, pastel sky/mint/butter/blush),
older `--rp-*`/`--bp-*`/`--rs-*` shadows and borders neutralised, 252px sidebar, 60px top bar, one-row page header
(28px title + inline description, no eyebrow). Studio got `rp-calm` on 30 November 2026 (see `studio/studio.css` › Calm v4 for Studio).
- **Side menu:** `Tabs rail={RailInfo}` portals the tabs as a vertical menu (pastel icon tiles, hint, count pill, `alert` = red)
  into Dashboard's `.rp-subrail-slot` via `RailHost`; outside that context the tabs render in place. Up/Down move
  (`nextTabIndex(…, vertical)`). Phones get a chip row. Menus live in `RAILS` (`riso/nav.ts`) and Inventory's `INVENTORY_RAIL`.
- **Settings stack:** `FlatSubTabs` (true on Settings pages) hides `switch` tab rows and shows every `TabPanel section`; an
  address naming a sub tab scrolls to it. Shipping uses `shows(v)` + `.rp-flat-anchor` ids.
- **Overview:** Dashboard renders its `PageHeader` (`ownMasthead = false`); the board head is only periods (Last month, This
  year, Custom in a More select on desktop) + Add widgets. Desk = revenue card (total, pill, Orders/Average order/Copies sold,
  chart) + updated line + What changed + Newest orders; Needs you is gone, the Stock menu item shows sold-out + reprint as an alert.
- **Inventory:** one `.inv-card`: status chips (only ones with titles), search, options popover (low-stock line, drafts,
  reason), Export, Receive stock; table with cover swatches; footer totals (out of stock filters).

- `riso.css` — semantic `--rp-*` tokens (light + night) and every `rp-*` component
  class; reduced motion, 44px coarse-pointer targets, visible focus, print.
- `components.tsx` — AppShell, Sidebar, Topbar, PageHeader, Breadcrumbs, SectionCard,
  SectionHead, MetricCard, buttons, IconButton, TextField/TextArea/SelectField/
  SearchField, Toggle, Checkbox, StatusBadge, DataTable (row states, sticky head),
  FilterBar, Pagination, Tabs, TabBar, Dialog/Drawer/ConfirmDialog (focus trap, Escape,
  focus restore), `useConfirm()`, ActionMenu, Toast, SyncChip, Empty/Loading/ErrorState,
  SaveBar. `shellParts.tsx` — GlobalSearch, ActivityLogDialog. `nav.ts` — nav config.
- `src/app/lib/useFocusTrap.ts` — shared by admin dialogs and the storefront cart drawer.
- **Sidebar:** `sidebarItems(NAV)` (`riso/nav.ts`) shows each Settings child as its own top-level item (`settings/<page>`,
  own icon, `section: "Settings"` heading); `NAV` keeps the nested shape for page titles and admin search. What's new
  (`admin/WhatsNew.tsx`) is a one-line sidebar button (latest title, unread dot via localStorage `lm:whats-new-seen`)
  that opens every note in a Dialog.
  Settings › **Email sender** is the one email page (`settingsTab: "notifications"`, `NotificationEditor`); the old
  `communications` id/route (`#settings/communications`) opens the same page and is no longer a separate menu item.

**Admin address bar:** the page on screen lives in the hash (`admin/adminRoute.ts`, pure + tested): `#orders/<id>`,
`#settings/payments`, `#customers`, `#gift-cards/<id>`, `#designer?…` (Studio). `Dashboard.tsx` reads it at boot and on
Back/Forward, writes it on every page change (switching orders replaces, new pages push) and names the browser tab.
Back/Forward never close the book editor or Studio (the address is put back). Add a new admin page to `ADMIN_TABS`.

**Migrated (built from these components):** shell, Login, Reviews, Activity Logs,
Orders list + detail, Overview, Books catalog, Discounts, Settings › General,
Payments, Shipping (profiles/zones/rates + dialogs), Notifications (+ Inventory sync). `Dashboard.tsx` renders migrated pages
outside the legacy wrapper via its `migrated` flag — add new ones there.

**Overview layout = widget board (18 October 2026)** (`AnalyticsDashboard.tsx` loads the data and owns the masthead/period
control; `OverviewBoard.tsx` draws the board; pure model `overviewBoard.ts`, tested): seven fixed topic bands (`BANDS`: today, sales,
titles, traffic, search, customers, stock) of widgets (`WIDGETS`, 84) on a 12-column grid (S/M/L/XL = 4/6/8/12, height auto/short/tall).
A widget always lives in its own topic's band (`normalizeBoard` moves it back), so analytics stay grouped. Bands and widgets fold
(a folded widget mounts nothing, so it loads nothing); *Fold everything*, per-band *Fold widgets*, Edit board (grip drag within the
band, ← →, sizes, ⋯ menu, band ↑ ↓ / Hide topic, Undo/Redo), Add widgets tray, full view (`Open full view`, Esc) and *Explore all N*
per topic. Panels show one card each through their `only` prop (`OverviewSales/Marketing/Customers/Stock`; ids are the widget type,
`kpis` for custKpis/stockKpis); `CardInWidget` hides a SectionCard's own title/fold inside a widget. Chart and figure widgets are `multi`
(own `config`: metric/grain/compare, figures). Carts, back-in-stock sign-ups and Search Console are read once per board through
`overviewShared.ts` `sharedLoad` (Refresh clears it). Boards (templates `TEMPLATES`, max 12) are saved in localStorage `lm:overview-board`
and admin-only `adminPrefs/overviewBoard` (`overviewBoardStore.ts`, `{ data: JSON string, updatedAt }`, newer copy wins; deploy the
`adminPrefs` rule). A new analytics panel = a `WIDGETS` entry in the right band + its `only` id (`overviewBoard.test.ts` checks both).
Everything sales-related (revenue net of partial refunds, orders, AOV, **conversion = paid orders ÷ visits**, chart revenue)
comes from real paid non-test orders (`overviewInsights.ts`); the webhook-bumped `analytics.orders/revenue` are not read.
Orders and traffic share calendar-day windows (`periodKeys`, UTC day keys like the `analytics/<date>` docs); all orders/books are
loaded (`getAllOrders`, `getAllBooks`), traffic via `getDailyAnalytics` (400 days). Traffic maths is in `overviewTraffic.ts` (pure, tested).
Marketing/Customers/Stock load carts and back-in-stock sign-ups only when opened.
**Storefront signals** (`funnelApi` in `lib/commerce.ts`, guarded by `lib/trackingGuard.ts`: analytics consent, not Studio preview, not a signed-in
admin): daily `analytics/<date>` docs get `increment()` merges for `visits`, `funnel`, `categoryViews` plus `sources`, `devices`
(from `trackSession`), `bookViews` (`trackProductView`) and `searches`/`noResults` (`trackSearch`, personal-looking terms dropped via
`cleanSearchTerm`). `firestore.rules` caps those maps and lets only the admin read `analytics`. **Deploy rules before the frontend.**
New panels say "Not recorded yet" until data exists — never a made-up zero.

**Not yet rebuilt** (still legacy markup, styled by the scoped compatibility layer in
`theme.css` under `.admin-reso[data-admin-theme="reso"]`, which maps old dark utilities
and violet/blue accents onto Riso tokens): the theme editor's panels. (Taxes is Riso now.)
The order page's return panel opens with a four-step tracker (`returnStepsDone`, `.fw-return-steps`). The Book editor and catalog are Riso components plus `admin/books.css`.
**Admin UX pass (19 October 2026):** top bar `ShopStatusMenu` (`riso/shellParts.tsx`: Shop open/closed/Checkout paused, Close/Open
the shop through the existing confirm, Store status settings); Help and appearance are also in the avatar menu; search opens from a
magnifier on phones. `AdminAlerts` sorts urgent first and folds after two. `DataTable` `stackOnPhone` turns rows into cards at ≤767px;
Riso buttons take `busy`. Settings pages group cards with `admin/settingsLayout.tsx` (`SettingsTabs` sub tabs, one `SettingsGroup` panel per topic,
`HowTo`, `friendlyError`); Email/Reviews/Messages errors go through
`admin/plainError.ts`, sign-in errors through `admin/loginError.ts` — never show raw `err.message` in admin. The order page lays itself
out by its own width (container query on `.fw-detail` in `fulfillment.css`).
**Sub tabs (owner's preference, 20 October 2026):** split a long admin page into sub tabs (Riso `Tabs` + `TabPanel`) rather than
one long scroll: Settings › General / Payments (`SettingsTabs`), Email sender (Emails · Sending setup · Deliveries), Inventory
(Stock · Inventory app link). Panels stay mounted (`hidden`), so unsaved edits survive a switch and one SaveBar covers every tab;
mark a tab with edits with `unsaved`. Tab ids must be unique on the page (`rp-tab-<id>`). Overview and Design are out of scope.
The open sub tab is in the address bar (`#settings/general/visitors`, `#inventory/link`; the first tab has no slug): add a page's
tabs to `SUB_TABS` in `adminRoute.ts` and take `subTab` / `onSubTabChange` through `useSubTab` (`settingsLayout.tsx`); switching
replaces the history entry, and an alert's button opens the tab holding its fix (`alertRoute` in `adminAlerts.ts`).
**Settings look (22 October 2026, owner):** every Settings page renders inside `.rp-settings` (ShopSettings root): cards are flat ruled rows (no box/shadow), the fold chevron sits at the row's right end, buttons are flat and sentence case, `HowTo` is one underlined toggle (`.rp-howto`), `SettingsGroup` has no line under the tab. A card `description` is one short line (≤70 characters, `settingsWording.test.ts`); no explanatory paragraphs, no `rp-kicker`.
**Help key (29 October 2026):** `?` opens Help & shortcuts from any admin page (`riso/helpShortcut.ts`, pure + tested; ignored while typing, with Ctrl/⌘/Alt, or under another `aria-modal`). Keep the shortcut list in `Dashboard.tsx` in step when you add a key.
Never wrap `rp-*` chrome in `.admin-light` — its `aside button` / `input` rules override
it. Don't add new compat rules for new work; compose the components instead.

## Publisher fulfillment desk (2 October 2026)

Orders reads the full paginated catalog of orders and private `order-operations` records.
Queues: Needs attention, Ready to pack, Ready to ship, In transit, Completed, Unpaid and All orders; oldest first.
Address review, country/province diagnostics, customer-confirmed corrections, item packing checklists, holds,
parcel presets (browser-local), batch packing with individual results, combined pick lists and separate packing slips
prepare orders for explicit tracked dispatch. Labels never dispatch an order. Terminal/refunded orders cannot be prepared.
Payment remains webhook-controlled; the order detail no longer offers Mark as paid. New internal notes and operational
history live in admin-only `order-operations`, never the guest-readable order. Older public activity is not migrated.
Private document ID reads and collection listing need no composite indexes. Deploy Firestore rules before the frontend.
Deploy updated Functions with the frontend: label requests recheck preparation and claim money-spending purchases
transactionally; uncertain purchase failures stay locked for Shippo reconciliation to prevent duplicate charges.
Address correction is disabled after label purchase. Stripe totals, inventory and refund authority are unchanged.

## Fulfillment workspace UX repair (2 October 2026)

Order detail uses one sequential FulfillmentWorkbench: shipping address, books to pack, shipping/dispatch.
Only the current step exposes its primary action; completed address details expand in place. Parcel setup
and tracked dispatch use focused Riso dialogs; preset naming is collapsed. Holds and refunds are under
More order actions, with refund details and explicit final confirmation. Customer/payment summaries are
secondary; activity and internal notes are collapsed. Phones render order cards and a Work queue selector,
with Filter & sort in a dialog. Batch packing asks for confirmation and retains per-order outcomes.
The private operations, label purchase safeguards, payment authority and server data contracts are unchanged.

## Order page: Next step (14 November 2026)

Owner's pick, concept A (https://claude.ai/artifact/Gu9Gcz6GSMPe1sTBCQrJBa). The order page is full width (the desk's list
pane is gone on desktop; Back returns to the grid). `OrderDetail` draws back link + pager, the customer name as the title
with one pill (`orderPill`, `orderPage.ts`, pure + tested) and a meta line; `Dashboard` skips `PageHeader` while an order is
open. `FulfillmentWorkbench` draws the three-part bar (`orderProgress`), then the `alerts` slot (former side cards as
`OpAlert`), then one **Next step** card (`next`: title, detail, secondary actions, one `.op-next-main` button) — or nothing
when an alert is the next step — then Ship to (with the `contact` slot) and In the parcel (with the `payment` slot). History is
one `<details>`. Styles in `orderPage.css`, scoped `.rp .op-page`, `--c-*` tokens. Phones pin `.op-next-main` to the bottom.
Keep one main button per state; put new order states into `next`, not a new card.

## Admin improvement pass (10 October 2026)

- **Inventory:** every stock edit goes through `inventoryApi.adjustStock` — a transaction over pure `planStockChange`
  (`inventoryInsights.ts`): −/+/receive/undo apply a delta to the live count; a typed count refuses if the live count moved
  unless confirmed. Writes only `stockLevel` / that edition's stock + an append-only admin `inventoryLog` row (reason).
  Rows are per edition; box sets, gift cards, digital and untracked are read-only. 0 → >0 warns how many `stockAlerts`
  will be emailed. Cost prices live in admin-only `inventoryCosts/{bookId}` (never on public books). Low-stock line:
  `lowStockThreshold(settings)` (`settings/website.inventory.lowStockThreshold`, default 5). The old-shop stock copy was
  removed; Inventory › **Inventory app link** replaced it. "Can it run out" rules for Overview: `admin/stockRules.ts`
  (tracked only when `trackInventory === true`).
- **Orders:** desk refreshes only while visible and merges `onChanged(order)` (fired only on real changes) instead of
  reloading; J/K, `/`, Esc. One search matcher `admin/orderSearch.ts`. Deletion only for unpaid/cancelled/test orders
  (`deleteRefusal`, mirrored in the `orders` delete rule). `reconciliationPending` shows "Paid in Stripe — awaiting webhook".
  Manual orders: More order actions › Payment received — mark paid (`canMarkManualPaid` → server `markOrderPaid`).
  **Partial refunds:** `refundOrder` takes `amountMinor` + `restockLines` (`functions/partialRefund.js`); the order stays paid
  with `partiallyRefunded`/`refundedAmountMinor`, restocks only ticked lines/inspected copies; a later full refund refunds the
  rest without double restock. Partial refunds email the customer (from main's order-email fixes); not yet: rollback of a bank-failed partial refund.
  Partial returns allowed (`functions/returns.js`). Resend confirmation stamps `confirmationEmailRequestedAt`; `emailLog`
  rows carry `orderId` and Order detail lists them. Parcel presets in `settings/parcelPresets`.
- **Books:** list rules in `admin/catalogList.ts`, editor rules in `admin/bookEditorState.ts` (`editorDirty` ignores
  recalculated fields, `needsPublishReview` only on becoming published/new issues, ISBN lookup Open Library → Google Books
  fills empty fields only, weights stored "N unit"). `BookEditor` `onSave({ stayOpen })`. Import leaves stock unchanged unless
  "Set stock to the file's numbers". `bulkPricing.planPriceChange` skips gift cards / sales not below the new price.
- **Shell/Overview/Customers:** read-only order screens share `admin/ordersCache.ts` (call `invalidateOrders()` after
  changes). Nav badges: `adminApi.getAdminBadgeCounts()`. Heavy admin pages are `React.lazy`. `?debug=true` is dev-only.
  Customers: LTV net of refunds, "VIP · lapsed", marketing consent = `newsletter` minus `marketing-optout`, private notes/tags
  in admin-only `customerNotes/{sha256(email)}`. Overview › Download sales report (`salesReport.ts`).
- **Messages:** replies via `sendTestEmail` `action: "replyToMessage"` (`functions/messageReply.js`), stored in
  `contactMessages.replies`, status `replied`; paged 100 at a time with server counts.
- **Discounts/Gift cards/Reviews:** category discounts follow storefront membership (one shared copy,
  `src/shared/discountCategories.ts`; the parity test runs on the generated server copy). `/?discount=CODE` share links (`features/site/sharedDiscount.ts`,
  from `main.tsx`) pre-fill checkout; server stays authoritative. Summaries `admin/discountDescribe.ts`. Gift-card expiry:
  `giftCardAdmin` `op: "setExpiry"`. Reviews: admin-set `verified` and `featured` (Studio-editable badge/label); deleting a
  review deletes its `reviewContacts`. Review-request email `functions/reviewRequests.js` inside `unpaidPaymentSweep`
  (`review_request.enabled` default off — the editor treats missing as off — and `delayDays` default 14).
- **Settings:** `admin/settingsDirty.ts` guards leaving unsaved settings (+ beforeunload). Maintenance
  (`maintenance.enabled`) closes checkout server-side in `priceOrder` (`store_closed` → Text & labels › Checkout ›
  `coStoreClosed`); General › Store status sets it and the construction wall. Shippo origin from General › Location
  (`functions/shopSettings.js`). `nightlyFirestoreBackup` → admin-only `systemStatus/backup`. Taxes in the menu
  (`TaxesSettings.tsx`, shape unchanged). Shop alerts (Notifications › Shop alerts) = `shopAlerts.newOrder` / `.shipped` / `.dailyOrderDigest` (older `new_order_admin.enabled` is the newOrder fallback).
  `{{items_table}}` placement via mirrored `placeItemsTable`. `adminSecrets/*.migratedFromPublic` gates "rotate key" warnings.
- **Deploy** Firestore rules + indexes + Functions with this frontend. A second admin email was not added (owner must name it).

## Reports, analytics and performance (10 October 2026)

- **Days:** Overview periods, the chart, the sales report and the Orders CSV put each order on its **Toronto** day (`lib/shopDay.ts`
  `orderDay` / `shopDayKey`; `periodKeys`). Daily traffic stays on the **UTC** days `analytics/<date>` is keyed by
  (`trafficPeriodKeys`, `dailyWindow`) because `firestore.rules` fix those ids to today ±1 — a day's visitors can differ from its orders
  by the evening hours; don't change the write keying without the rules. The CSV keeps raw `Date`/`PaidAt` and adds `ShopDate`/`PaidShopDate`.
- **Shopper bundle:** `lib/analyticsKeys.ts` (`analyticsKey`, `deviceOf`, `cleanSearchTerm`) and `lib/shopDay.ts` are pure and shared; `lib/commerce.ts`
  must not import `admin/*` (`lib/shopperBundle.test.ts`). `/track` reads orders with `publicApi.getPublicOrder` (Lite SDK; `adminApi` re-exports it).
  The catalog is read `CATALOG_PAGE_SIZE` (300) books per request, published books only.
- **Sources:** an order's `referralSource` is normalised with `analyticsKey` so it joins the visit stored under the same key. Funnel `purchase` is counted once
  per real order (`funnelApi.trackPurchase`, never `isTest`/`sandboxPayment`) and `checkout_start` once per session; `publicApi.recordVisit` uses `trackingAllowed()`.
- **Overview figures:** "waiting to ship" (`toFulfil`) excludes Awaiting release and Ready for pickup and ages from payment/release; Where the money goes shows gift cards
  used/sold and a net without sales tax; automatic offers show `appliedDiscount.title`; reviews average/approved use server aggregates; the Overview loads `dailyDocsNeeded(days)` traffic docs.
- **Admin reads:** the Orders desk and nav badge refresh the newest 100 orders incrementally (`getRecentFulfillmentOrders`, `mergeNewestPage`) and fully every
  `FULL_REFRESH_MS` (10 min); an order page patches the shared copy (`patchCachedOrder`). Alert refresh failures show **Couldn't finish checking for problems → Try again**
  (`checkFailedAlert`); a failed/overdue nightly backup shows an alert (`backupAlert`, `systemStatus/backup`).
  The shell's alert/badge check runs every `ALERT_CHECK_MS` (5 min) only while the tab is visible (catches up on return), reuses an
  orders copy under `ALERT_ORDERS_MAX_AGE_MS` (`getOrdersCached({ maxAgeMs })`; the desk's refresh feeds it through `noteLoadedOrders`),
  and returning from an order re-counts from `peekOrders()` plus the last check's webhook/email-log/status reads. Discounts and Reviews
  read orders through `getOrdersCached()` too.
- **Storefront load errors:** `useSiteData` returns `loadError` + `retry`; product, custom pages and Home show Text & labels › Header › `catalogLoadError` / `catalogRetry`
  with a button, and a failed read is never `fresh` (so no "not found"/noindex).
- **Background jobs (`functions/sweepLimits.js`):** `runInBatches` runs work a few at a time and stops at a deadline. `onBookRestocked` (300 s) marks alerts `restockPending`
  and sends in batches; `backInStockSweep` (every 15 min, new) finishes leftovers while the book is still in stock. `unpaidPaymentSweep` alerts the owner before its slow checks.
  `dailyOrderDigest` reads the last 180 days (≤1500 orders) and `order-operations` only for open orders; `abandonedCartSweep` reads only the 7-day window (≤500) and
  `pruneOldCarts` deletes carts older than 30 days. `nightlyFirestoreBackup` keeps `backups/<day>/` folders for 14 days plus the first complete backup of each month for 12 months (round 4, Dec 2026) (needs Storage delete on the bucket;
  a failure is recorded as `pruneError`). No new Firestore rules or indexes. Deploy Functions with the frontend.

## Overview analytics 2.0 + Google Analytics (13 October 2026)

- **Ranges:** `admin/overview/overviewRange.ts` `resolveRange(preset, { custom, compare })` — Today / 7 / 30 / 90 days, This month,
  Last month, This year, 12 months, Custom (clamped to today, ≤ 731 days); compare = the equally long block before or
  `lastYear` (`yearEarlier`). Toronto day keys; `trafficShift` moves a range ending today onto the UTC-keyed traffic docs
  (same as the old rolling windows); `trafficWindow` gives the UTC days `adminApi.getDailyAnalyticsBetween` reads (the
  whole comparison window, however long ago; days that can't be written any more are kept for the admin session,
  `admin/dailyTrafficCache.ts`, cleared by Start traffic counts again). Orders split with `splitRange`
  (`overviewInsights.ts`); `splitPeriods` stays for older callers. The choice is remembered per browser (`lm:overview-view`).
- **Chart:** `overviewSeries.ts` — `buildRangeSeries` (day points + the matching comparison day), `bucketSeries`
  (day/week/month, `autoGrain`), `metricValue` (revenue, orders, units, aov, visitors, conversion), `seriesSummary`,
  `monthPace` (labelled projection, shown under the headline). "Today" charts the last 7 days.
- **What changed:** `overviewChanges.ts` `whatChanged` (revenue + driver, title riser/faller/new, country, visitors,
  conversion, discount share, refunds; max 6, biggest first). **Profit/Titles:** `overviewProfit.ts` — line revenue after
  the order's discount and partial-refund share; cost = `inventoryCosts/{bookId}` (`inventoryApi.costs`) else
  `book.costPrice`; digital lines cost 0; unknown cost is left out and reported as coverage, never guessed; gift cards
  skipped. `titlePerformance` + `OverviewTitles.tsx` (Dig deeper › **Titles**, CSV). **Customers:** `overviewCohorts.ts`
  `cohortRetention`, `repeatTiming`, `newVsReturningRevenue`; **Sales:** `operations` (median paid→shipped, payment/currency
  mix) and `hourHeatmap` (Toronto weekday × hour).
- **Google Analytics 4:** Settings › General › **Google Analytics** (`GoogleAnalyticsCard.tsx`, `admin/googleAnalytics.ts`).
  Measurement ID (public) = `settings/website.analytics.ga4MeasurementId`, written only by that card (`updateSettings` drops
  `analytics` so a stale settings form can't put an old ID back); property ID = admin-only `adminSecrets/googleAnalytics`.
  Storefront: `lib/ga4.ts` loads gtag only after `googleTrackingAllowed()` (analytics consent, not Studio preview/share link,
  not the shop owner signed in — signed-in customers do count), never on `/admin`; declining later sets `ga-disable-<id>`.
  **Google only ever gets `cleanLocation()`** (origin + path + `ref`/`utm_*`/click ids): emailed links carry addresses,
  signed tokens, order keys, sign-in codes and cart ids in the query string. It is set in `config` and before every event.
  A missing ID (settings not loaded yet) keeps the queue. GA `purchase` is sent only for `paymentStatus === "paid"`. Events: router `page_view` (`Ga4PageViews` in
  App.tsx, `send_page_view: false`), `view_item` (BookDetail, once per session), `add_to_cart` (CartContext.addToCart),
  `begin_checkout` (Checkout), `purchase` (`funnelApi.trackPurchase`, CAD order totals, never test/sandbox). Reports: action
  `ga4Report` on `createStripeCheckoutSession` (`functions/googleAnalytics.js`, admin, `LIMITS.ga4`): the Functions' own
  service account token from the metadata server (scope analytics.readonly) — no key stored. Owner setup: add that service
  account (shown by **Check connection**) as a Viewer on the GA4 property and enable the Analytics Data API in the project.
  `overviewSources.ts` gives one `TrafficFigures` shape: `googleTraffic(report)` when connected, else `shopTraffic(daily…)`.
- **Reset:** Marketing & traffic › The shop's own counter › **Start traffic counts again** → action `resetTraffic`
  (`functions/trafficReset.js`, admin, typed `RESET`) deletes every `analytics/<date>` doc and records
  `systemStatus/trafficReset` (`at`, `removedDays`). Never touches orders, revenue or Google Analytics.
- Deploy Functions with the frontend. No Firestore rule or index change.

## Overview analytics 3.0 + your own visits (18 October 2026)

- **Where the files live (27 October 2026):** the Overview's files (`AnalyticsDashboard.tsx`, `Overview*`, `overview*`,
  `salesReport.ts`) are in `admin/overview/`. Helpers the Overview shares with Settings cards (`googleAnalytics.ts`,
  `bigQueryJourneys.ts`, `clarityAdmin.ts`, `dailyTrafficCache.ts`) stay in `admin/`. Four files in the folder are used
  outside the Overview too, so check those screens when changing them: `overview/overviewInsights.ts` (paid-order and
  refund rules behind Inventory, Customers, Discounts and launch readiness) and `overviewShared.ts`, `overviewRange.ts`,
  `overviewVisitors.ts` (used by `googleAnalytics.ts` and `bigQueryJourneys.ts`).
- **Owner never counted:** `lib/ownerDevice.ts` (pure). A browser is the owner's (`localStorage lm:owner-device` = on) after the
  first admin sign-in there (`markOwnerDeviceOnSignIn` in `Dashboard.tsx`, unless the owner chose "off"), via Settings › General ›
  **Your own visits** (`OwnVisitsCard.tsx`), or by opening any page with `?owner-device=on|off` (`takeOwnerDeviceLink`, first in
  `main.tsx`, strips it). `trackingGuard.neverCounted()` also refuses `looksAutomated()` (webdriver, bots, headless, speed testers);
  both the shop counter and GA4 use it. The device flag is for visits only (the owner may ring up a customer's order on it); orders
  by `SHOP_OWNER_EMAIL` are `isOwnOrder`: kept in Orders, to-dos and readiness, left out of every Overview figure (`shopOrders` in
  `AnalyticsDashboard`) and the Monday email; the owner's own carts are left out of cart stats.
- **New counters** (`lib/commerce.ts` funnelApi, all behind `trackingAllowed()`): `bookAdds`, `wishlistAdds`, `unbuyableViews` (free
  maps per book id; the bag and wishlist only emit `lib/shopSignals.ts` window events, listened to from `main.tsx`), `checkout`
  (fixed keys `CHECKOUT_STEPS`, once per step per visit/day) and `vitals` (`lib/pageSpeed.ts`: one key per visit
  `<phone|computer>_<lcp><inp><cls>`, g/o/p/n, Google's limits, PerformanceObserver only; sent at 45 s or when hidden, so visits
  closed sooner are often lost). `firestore.rules` checks only the maps a write changes (`ch`), because a merge write carries the
  whole day doc and checking every map overran the 1,000-expression budget; the emulator script's "busy day" checks guard it.
  Add a step to both `CHECKOUT_STEPS` and `checkoutStepOk`. The "delivery" step counts only once the address is complete.
- **Panels** (pure maths in `admin/overview/overviewSignals.ts`, UI in `OverviewMarketingExtras.tsx`): Titles › Into bag + flags (`titleFlag`);
  Marketing › Where checkout loses people, Campaigns and links that sell (order `acquisition`, GA4 batch 3 `campaigns`), Pages that
  start sales, Page speed for real shoppers, Found on Google; Customers › Did the reminder emails work? + Newsletter sign-ups by week
  (`getAudienceSnapshot().pendingSubscribers`); Stock › Wanted but can't be bought. Never draw a zero for a signal never recorded.
- **Search Console:** `functions/searchConsole.js` (`action: "searchConsole"`, admin, `LIMITS.ga4` bucket `search-console`), the
  Functions' metadata token with scope `webmasters.readonly` (`metadataCredentials(fetch, scope)`); property in admin-only
  `adminSecrets/googleAnalytics.searchConsoleSite` (else the shop's domain, else the only one). Owner setup: add the service account
  as a Restricted user in Search Console and enable the Search Console API. Settings › General › **Google Search Console**.
- **Visitor widgets (19 October 2026):** traffic band `livePages`, `pageTime`, `visitHours`, `actions`, `outbound`, `newReturning`
  (`OverviewVisitors.tsx`, maths `overviewVisitors.ts`) read GA4 batch 4 (`pageTime`, `when`, `actions`, `pageActions`, `outbound`) and the
  realtime `realtimePages`/`realtimeMinutes` in `functions/googleAnalytics.js`; batch 4 fails soft (keys undefined → "Needs the latest server
  update"; a 400 retries its reports one at a time). `dropOff` (traffic) and `lookNoBuy` (titles) use the shop counters
  (`OverviewVisitorPath.tsx`, `overviewVisitorPath.ts`). Starter board `visitors`. No new storefront tracking or rules.
- **Monday summary:** `exports.weeklySummary` (Mondays 08:00 Toronto) → `functions/weeklySummary.js` (pure): last Mon–Sun vs the week
  before, real paid non-owner orders, visits from `analytics/<UTC day>`. Switch `settings/notifications.shopAlerts.weeklySummary`
  (missing = on), Settings › Email sender › Shop alerts, with **Send me last week's summary now** (`sendTestEmail` `weeklySummaryNow`).
  It attaches a two-page PDF (`functions/weeklyPdf.js`, hand-written PDF with built-in Helvetica, no package) drawn from
  `weeklyHighlights` (same sales rules; `analytics` maps for sources/devices/bookViews/searches/funnel; unrecorded = empty, never 0).
  `sendEmail` takes `attachments` (Gmail and Resend; never queued). If the PDF fails the email goes without it.
- Deploy Firestore rules + Functions with the frontend.

## Round-2 catalog and settings (10 October 2026)

- **Book saves (`adminApi.updateBook(id, form, loaded, { removeMissing })`):** still diff-only (`changedBookFields`). Three additions in
  `admin/bookStockMerge.ts`: (1) `WRITE_ONCE_DEFAULTS` (status, trackInventory, chargeTax, allowBackorder) are written when the stored book
  has none, so a legacy book matches what the editor showed; (2) a book with editions never gets the editor's own stock total — its count
  is the sum of the merged live editions, computed inside the transaction; (3) `removedBookFields` lists keys that were on the loaded book
  and are gone from the form, and `updateBook` deletes them (`deleteField()`, also in the private document) **only when the caller passes
  `removeMissing: true` — the book editor, which sends the whole form**. Bulk edits and the CSV import send partial objects and must not.
- **Pre-order sync lives in `updateBook`:** when `preorder` or `publishDate` is in the write and differs from `loaded`, it calls
  `syncPreorderOrders` itself and returns `preorderSync { updated, failed }` (the editor toasts it; the CSV import gets it too).
- **Web address freeze:** a published book with an address keeps it (`slugLocked`, `slugFollowsTitle` in `bookEditorState.ts`); Books › edit
  › Details › **Change web address** asks first, then unlocks until the next save. Old links are not redirected (Firebase Hosting could, through `firebase.json` `redirects`; none are generated yet).
- **Old-shop stock copy:** removed (it read the inventory app's frozen Realtime Database). See *Inventory app link*.
- **PayPal:** `functions/paypalCredentials.js` picks the credentials per request mode. Live = Settings › Payments › PayPal Live client ID +
  private Live client secret (`adminSecrets/paypal`) when both exist, else the `PAYPAL_CLIENT_*` Functions secrets. Test = Test client ID +
  Test client secret only, never the live pair (PayPal refuses live credentials on the sandbox). Secrets use `SecretField` and
  `adminApi.removePaypalSecret`. The live webhook verifies with the saved Live webhook ID (`paypalWebhookId`), else
  the `PAYPAL_WEBHOOK_ID` secret; test mode always uses the secret. The boxes show while PayPal is off, so new keys can be saved and
  checked (General › Upkeep › Connections › Check now) before shoppers see PayPal.
- **Resend key:** `resendKeyProblem` (`privateKeys.ts`) is enforced in `writePrivateKeys`; Notifications › Advanced has **Remove stored key**
  (`adminApi.removeResendKey`), after which sending uses the `RESEND_API_KEY` Functions secret again.
- **Email sender:** Settings › **Email sender** (`#settings/communications`) is a card at the top of the Notifications page
  (`admin/senderSettings.ts`): sender name, reply-to, Resend backup address, saved into `settings/website.communications` (whole map kept).
- **Notifications load failure:** the editor shows an error with Try again and refuses to save; it never treats defaults as the saved copy.
- Items 16, 37, 38, 64, 66 and 138 of the round-2 list were already fixed on this branch (`inventoryApi.adjustStock`, `taxRatesEdit`,
  `checkoutClosed`, `planPriceChange`/`eachBook`, the Location postal code/country) and are pinned by `settingsRound2.test.ts`.
- **Deploy:** Functions with the frontend. No Firestore rule or index changes (`adminSecrets/{doc}` already admin-only).

## AI writing assistant (13 October 2026)

**DeepSeek since 22 December 2026** (owner: "all ai things switched to deepseek"; it replaced Gemini, OpenRouter and Claude here).
Settings › General › **AI writing assistant** (`admin/AiWriterCard.tsx`) has no key: every task is asked through
`functions/aiDeepseek.js` in the website's own Google project (`assistant.md` › DeepSeek). It shares the Assistant's month:
limit `adminSecrets/assistant.capDollars`, meter `adminSecrets/deepseekUsage`; at the limit it answers 402 `needsSettings`. The
house style stays in `adminSecrets/ai.voice`. No second AI steps in: a busy answer is tried again inside a 52 s deadline, and an
unusable one is asked for once more. Books › edit › Images › Describe all runs `DESCRIBE_AT_ONCE` (3) photos at once through
`runPool` (`admin/aiWriter.ts`) and stops starting new ones on a 429 or the limit. `LIMITS.aiWrite` is 120 per 10 min. **Write with AI** buttons:
Books › edit › Search (SEO) (`bookSeo` → metaTitle/metaDescription), Books › edit › Details description toolbar (`bookDescription`,
plain paragraphs, **Undo AI draft**) and Studio › Pages › Search listing (`pageSeo`; the server is told the shop-title suffix length).
Books › edit › Images › **Describe with AI** (per photo, or every photo without a real description; task `photoAlt`: the server
fetches the photo itself, only from the shop's own Storage bucket (`photoImageUrl`, ≤7 MB, `photoAiUrl` picks the ~960px copy) and sends
it to DeepSeek as inline data; the photos are public already). Alt text that is really a file name ("01", "IMG_9564") counts as none:
`features/site/photoAlt.ts` `describedAlt` (BookDetail falls back to Text & labels `bookPhotoAlt`, the SEO pane's check flags it).
All go through `admin/aiWriter.ts` `askAi` → `createStripeCheckoutSession` `action: "aiWrite"` (admin only, `LIMITS.aiWrite`) →
`functions/aiWriter.js` (tested): JSON answers whose fields are described in the words (a forced schema made it leave things
out), honesty rules (no invented facts), plain-English errors. `bookAiInput` sends public catalog facts only — never cost, stock,
shelf, files, customers or orders. Drafts land in the editor; nothing is saved by
the AI path. Written fields are replaced only after a Riso confirm. Deploy Functions with the frontend; no rule or index change.
**Studio (3.0 phase 8):** **Rewrite with AI** under section/block text fields (`ConnectableField`) and Text & labels
(`StudioCopyField`) — `studio/StudioAiRewrite.tsx`, task `rewrite` (keeps `{placeholders}` and links or changes nothing;
rich text sanitised on both sides); **Draft a section with AI** in Add section (`studio/StudioAiDraft.tsx`, task
`sectionDraft`, kinds in `DRAFT_TYPES` of `studio/aiStudio.ts` = `functions/aiWriter.js`, parity-tested; no quote/review
sections). Both land as one undoable Studio change; nothing is saved by the AI path. A new AI task needs a `TASKS` entry and
a `needs` branch in `handleAiWrite`. The fixture fakes the server with `setAiTransport` (`__studioFixture.aiAnswer`).
Rich text with pictures/videos/dividers/alignment is rewritten words-only: `protectRichText` / `restoreRichText` hold them out as
`[[keep-N]]` / `[[line-N]]` markers (server `TOKEN_RE` requires them back; each once, in order); links keep target/rel by address; coloured words are still refused. Studio › Pages
bodies have the button too, with a local Undo (`localUndo`). Pictures (incl. pasted `data:` ones) never go to the AI.
**Claude, for the inventory app only (22 December 2026):** the website asks Claude for nothing. The card's folded "Claude, for the
inventory app only" keeps `claudeKey`, `claudeModel` (`quick` = Haiku, `best` = Sonnet) and `claudeCap` in `adminSecrets/ai`, because
the inventory app asks through `stockroomClaude`; its meter is `adminSecrets/claudeUsage`. Check key / Try again call op
`checkClaude`. Old Gemini and OpenRouter keys are only offered for removal.

## URL redirects (11 October 2026)

Settings › General › **URL redirects** (`admin/RedirectsCard.tsx`) maps an old shop address to a new path or `https://` link,
stored in the public, admin-written `settings/redirects` doc (`{ items: [{from, to}] }`; no new rules). Pure rules in
`features/site/redirects.ts` (`cleanRedirects`, `redirectProblem` refuses home, shop routes, duplicates, self and loops,
`findRedirect`, `parseRedirectLines` for pasted lists). The storefront follows a redirect only from a "missing" view —
`NotFoundPage`, `BookDetail` with no book, `PageView` with no page — through `useMissingRedirect` (reads
`publicApi.getRedirects`, never in the Studio preview, keeps the shopper's query, stops after `MAX_REDIRECT_HOPS`), so a real
page is never hijacked. These are browser redirects, not HTTP 301s. No shopper-visible words, so no Text & labels entry.
**Server 301s and automatic redirects (25 November 2026, Shopify parity).** `scripts/generate-sitemap.mjs` reads the doc
(`readRedirects`; it is part of the published fingerprint when non-empty, so a change redeploys) and writes
`dist/hosting-redirects.json` (`scripts/hostingRedirects.mjs`: anchored any-case RE2 `regex` rules for plain-URL-character
paths only, never a live book/page/sitemap path, `/collections/` (alias names), a shop route or a committed `firebase.json` source). Both Hosting jobs in `deploy-pages.yml` merge it into `firebase.json`
before the emulator check and the deploy; a bad file only warns, and the browser fallback stays. `hosting-smoke.mjs` checks the
first merged rule answers 301 (also upper case). `redirectsAfterMove` (shared) adds a redirect when a page or a live book changes
address: Studio › Pages rename, and the book editor's save when the book's *served* address changes (`bookAddressMove`, via
`resolveProductRoutes`, so title-made slugs and id fallbacks count).

## Daily desk Trend card (4 December 2026)

- `overview/OverviewTrend.tsx` is the Trend card at the top of the Daily desk (moved out of `OverviewPages.tsx`). It draws
  `trendPoints` (overviewPages.ts) from the page's buckets: six figures, per day / best / before (`seriesSummary`), a
  crosshair tooltip (pointer, tap, arrow keys) and a legend whose dashed entry toggles the comparison. Metric and
  comparison are kept in `localStorage.ovpTrend`.
- Visitors and conversion are gaps (not zeros) before the shop counter's first day (`PagesInput.visitsSince`).
- Google's `byDate` lists every date for BOTH ranges, zero-filled outside each one. `googleTraffic.visitsOn` keeps the
  larger figure per day; a plain `set` let the period before's zeros overwrite this period (flat visitors line).

## Overview › Customers and Search, Taxes (23 December 2026)

- Every Overview topic is a designed page: `overview/OverviewPeople.tsx` (Customers) and `overview/OverviewSearchHealth.tsx`
  (Search & site health), sharing `OverviewPageParts.tsx`. Widgets a page already covers are listed in `PAGE_COVERS`
  (`OverviewBoard.tsx`); the rest stay under "Your widgets".
- `Tabs` scrolls its row sideways to the picked tab, never the page. `scripts/admin-shots` seeds a full shop: judge pages on it.

## Speed (23 December 2026)

- `node scripts/admin-shots/perf.mjs` times every page on the production build with a busy shop (`?big=1`); its header has the build
  command. `restyled` counts elements restyled by one addition, so it doesn't depend on the machine. Judge speed on this, not on six books.
- Whatever the shell draws is drawn on every click. `WhatsNew` built all 580 notes while closed: 40 to 70% of every page's script time.
  Its button reads only the newest note (`virtual:latest-app-update`, vite.config.ts); never import `appUpdates` from the shell.
- `Intl.DateTimeFormat` / `toLocaleDateString` with options is slow to create: make one per module, not one per row.
- `PAGE_CODE` (Dashboard.tsx) lists each page's chunk: add a new page there so it is downloaded ahead.
## Restyle round six: drawings made from the owner's settings (23 December 2026)

`riso/drawn.tsx` holds the small pictures drawn from what the owner has typed (parcel label, search listing, envelope, page
sketch) and `StateTile` for anything that is on, off or in trouble. Styles: `riso/colophon-rooms.css`, the last sheet. The
drawings are hidden from screen readers and never read or save data. Use `StateTile` in a `.dr-tiles` list for a row of
service or method states instead of a line of pills or a table.

## Restyle round seven: a count is a dash until it is known (23 December 2026)

A `Tabs` tile whose `count` is undefined shows "–". Pass undefined while the list is loading or failed, never 0: 0 reads as
"no orders". `LoadingState` carries hidden ghost rows (`.rp-ghost`) that only the Colophon sheets show; Studio keeps the spinner.

## Restyle round eight: phone rows of a table (23 December 2026)

`DataTable` rows stack on a phone. The Customers table places its cells by `data-label` in the "On a phone" block of
`riso/colophon-rooms.css`, so renaming a column header there means renaming it in that block too. `.cu-word` holds the
word after a number ("10 orders") that only a phone shows.

## Restyle round nine: every window size (23 December 2026)

`node scripts/admin-shots/shoot.mjs --squeeze --sizes=1024,1280,1440,1720,1920,2400 --pages=…` resizes one open page and lists
boxes that overlap, spill or get too narrow; add `--keep` for pictures. Settings run in two columns from about 900 of free
width, so a part inside a card must react to the card (flex-wrap, auto-fit), never to the window. Shared list parts
(`RowItem`, `DayLeaf`, `CheckoutSlip`) live in `riso/drawn.tsx`.

## Restyle round ten: the Overview widgets (23 December 2026)

Widget styles are in `riso/colophon-widgets.css`, loaded only by `overview/OverviewViz.tsx`; its selectors sit one step above
`colophon-rooms.css`. Each widget's icon and colour come from `overview/widgetIcons.tsx`: add a new widget there. The widgets sit in a closed
"Your widgets" fold, so photograph them with `shoot.mjs --query=board=everything`, which fills every widget from
`scripts/admin-shots/google.mjs`; `ga=off` shows them with Google not connected. The picture tool can also press keys and type: `@press:Control+k>>type:mara`.

## Returns, book rows and safe questions (23 December 2026)

- `ReturnWorkbench` takes `books` for its covers. `ConfirmDialog` has `safe`: a black button for a question that loses nothing; leave
  it off for anything that deletes, refunds or sends money.
- `ActionMenu` opens rightwards when it would leave the left edge of the screen.
## Bookshops page (23 December 2026)

`#bookshops` (`Bookshops.tsx`, sums in `tradeShops.ts`): requests first, then every shop with its terms and what it owes, from
`tradeAccounts` and the orders already loaded. Every change is one `tradeAdmin` server step (`api.ts`). An open trade invoice counts as ready
to ship but not as revenue; Orders shows it as owed or late. Its buttons are in `scripts/everyButton.map.mjs` › `NOT_YET.Bookshops` until the
Assistant's side is added.

## Labels, notifications and the AI writer (23 December 2026)

`riso/colophon-post.css` is the last look sheet: the label step (`.ss-*`), void or replace a label (`.dr-void`), Notifications (`.nt-*`) and the AI
writing assistant (`.aw-*`). `ParcelSketch` and `VoidLabel` are in `riso/drawn.tsx`. Photograph closed sections with `shoot.mjs --folds`; a label
with no rates is `--query=rates=none`, a paused AI writer `--query=ai=paused`.

## Late postage refunds (24 December 2026)

A voided label's refund is late after 14 working days (`refundLate` in `labelRefunds.ts`; weekends don't count, public holidays do). The alert
`label-refund-stale` names the money only when every late label's cost is known (`latePostage`). `LabelRefundCards.tsx` draws the rows on the
order page: late ones above the next step with a message for Shippo support, the rest under the cards. The cost comes from the server:
`order-operations.labelPostage` when a label is bought, moved to the refund row's `postage` when it is voided (`functions/labelVoid.js` `ratePostage`).

## Labels bought but never used (24 December 2026)

`unusedLabel` in `labelRefunds.ts`: a label not sent and still inside Shippo's 90 days, on a closed order at once and on a waiting order after 30
days. It feeds the alert `label-unused` (its `key` brings a hidden one back for the last 14 days) and `UnusedLabelCard` on the order page.
Labels without a saved buying day count from the order's day. Photograph with `shoot.mjs --query=labels=unused` (orders o1265, o1268).

## Launches (30 December 2026)

Promote › Launches (`admin/launches/`, `#launches/<bookId>`): list, one launch (steps, who is waiting, early buying as one sentence), results.
- Nothing opens, sells or emails by itself: every such press asks first and says how many readers hear. Julian turned down "a launch that runs itself" (24 December 2026).
- `useConfirm({ safe: true })` keeps the yes button black for a press that isn't destructive.
- Pictures with made-up answers: `scripts/admin-shots/shoot.mjs launches launches/glass-orchard launches/salt-road` (`--query=launches=none` for the empty page).

## Climb higher on Google (30 December 2026)

- `overview/OverviewClimb.tsx` (card) and `overview/searchClimb.ts` (rules, pure), shown on Promote › SEO (see below). Always its own 90 days, ending
  three days back. Lists searches at 5th to 20th place seen 10 times or more; the shop's own name is left out.
- The server answers `pageWords` and `queriesBefore` only when asked with `detail: true` (`functions/searchConsole.js`). Without
  `pageWords` (refused, or an older server) the card says it couldn't be loaded.
- Only links someone wrote count as links; the cards of other books under a book come by themselves.
- The home page's description on Google is `info.description` (Settings › General › Shop info › Publisher description); Studio's
  `siteDefaultDescription` only counts while that is empty. The card reads and opens whichever one is in use.
- `studioHash({ words: "site" })` opens Studio on the home page's Google title and description. `BookEditor` takes `startTab`. A book saved
  over the SEO page is read again (`booksSaved`), so a step ticks straight away.
- Photograph the states with `shoot.mjs --query=climb=none|few|fail|wait`.

## SEO page (30 December 2026)

- Promote › SEO (`seo/`): the one place for Google. `SeoPage.tsx` loads and lays out, `seoPages.ts` holds the rules (pure), and
  `pageFinder` (`overview/searchClimb.ts`) names the page behind an address. "Found on Google" and "Climb higher on Google" moved here from
  the Overview, which keeps in-shop searches and page speed. Books › SEO Audit and Google indexing open this page; their two dialogs are in its menu.
- Google's figures use `days: true` (each day of both periods, up to 1,000 pages) and end three days back (`LAG`). A day Google leaves
  out is 0; with nothing at all recorded before, there is no "before" line.
- "Worth fixing next" is the first row of `seoRows`: a fault in the words Google shows first, then other gaps, by visits missed. A page whose words
  just changed isn't called "seldom opened" again for a month, because Google's figures are still about the old words.
- `adminPrefs/seoChanges` (`seoChangesStore.ts`) keeps each page's last Google words and the days they changed. Saving a book, a page or
  published settings notes it, and so does opening the SEO page. A first sighting only starts the watch. It never blocks a save.
- "Can Google find you?" asks Google at most every 20 hours per browser (`localStorage.seoFound`). Its pages are the site map's (`shopAddresses` ↔ `scripts/sitemapData.mjs`).
- Sales from Google: paid orders whose visit came from google / organic (ads don't count), less refunds, up to today.
- Photograph the states with `shoot.mjs --pages=seo --query=seo=none|fail|wait|off`.

## Link page for Instagram (30 December 2026)

Promote › Link page edits `/links`, the page behind the link in the Instagram bio. Plan: KTnqwpkLoQzVnweDbbUR6F (look A, poster first).
Off until the owner turns it on; while off, `/links` opens the home page. QR codes and short links were not picked: don't add them.
- **Rules:** `src/shared/linkPage.ts` (`cleanLinkPage`, caps, `movedCard`, `starterLinkPage`), server copy in `functions/shared/`. Stored in the public
  shop settings as `linkPage`. Only `adminApi.saveLinkPage` writes it; `updateSettings` drops the field so an old tab can't undo it.
- **Page:** `features/site/links/`. A card shows only when it is on, inside its days (Toronto) and leads somewhere a visitor can open
  (`linkCards.ts`). Books come from the live catalog, so price and stock are today's. No menu or footer. Words and colours: Design › Link page.
- **Admin:** `admin/linkpage/`. The phone is the real page in an iframe (`/links?preview=true`), fed over the Studio preview messages.
  Dates are typed in words (`readDay`), never a browser date box. A box that can't be read blocks Save.
- **Counts:** `functions/linkPageStats.js`, one `linkPageStats/{day}` document with totals only: no cookie, address or person. Rate limited; unknown
  cards and books are refused. The owner's signed-in browser, previews and robots are not counted (`lib/linkPageTap.ts`).
- **Sales:** a tap by someone who accepted cookies is kept as the visit's source (`recordLinkTap`), so a paid order says which card sold it.
- Photograph with `shoot.mjs --pages=linkPage --query=link=on` (add `&stats=none` for no visits yet).
