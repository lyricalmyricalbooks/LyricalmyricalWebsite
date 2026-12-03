# Overview redesign (Julian's "UI Overview page redesign" handoff, 3 December 2026)

Build the handoff (`Overview Redesign.dc.html` + README) in full, on real data. Screenshots go to Julian for approval
before any merge.

## Build
- [x] Page list (left): 260px white card, radius 24, 48px ink mark, "8 SECTIONS", 44px tinted tiles per section
      (Daily desk sky, Sales red/white icon, Titles butter, Visitors blush, Search sky, Customers mint, Stock butter,
      Everything blush), 16/600 titles, 13px hints, active row #f1eee8, red 24px count on Stock.
- [x] Header in the main column: page title 44/800 + one line, range control (Today 7d 30d 90d MTD 12m), "vs Period
      before", black "＋ Add widgets". The shell's own title steps aside on the Overview.
- [x] Daily desk (and Everything): Needs you bar · hero Net revenue + Orders / Visitors / Visitors → Sale ·
      Trend (4 metric pills, area chart, dashed comparison, axis) + red Lead story · Traffic sources + Top titles.
- [x] Sales & money: revenue card with bar chart (latest bar red) · ink money card · Recent orders table.
- [x] Titles: All / Selling / Sold out chips · table (cover, units, sales line, revenue, stock chip).
- [x] Visitors: Visitor to sale funnel · Visitors card · Sources (red bars).
- [x] Stock: Sold out / Low stock / Healthy tiles · What is running out list.
- [x] Search & site health, Customers: not designed, keep today's widgets under the new header.
- [x] Night mode and phone layout for every new part.

## Verify
- [x] Dev-only sample data (`?debug=true&sample=overview`) so the screenshots show real-looking figures.
- [x] Full-page shots: desktop each page, phone, night; side by side with the mockup.
- [x] pnpm test, typecheck, lint.
- [ ] Julian approves before merge (screenshots posted 3 Dec).

## Review

- Built every part of the handoff on real data. Deliberate differences, listed for Julian:
  - "Next payout" became "Taken in": the shop stores no payout or card-fee data, so a payout figure would be invented.
  - A "More" period menu stays beside the segment for Last month, Year to date and Custom dates.
  - Older widgets fold under "Your widgets" below each page; widget types the page already shows are hidden.
  - At the admin's width the Net revenue hero takes its own row (the mockup's 5-across needs a wider screen).
  - Search & site health and Customers weren't in the handoff: they keep today's widgets under the new header.
  - Admin fonts (Archivo, DM Mono) instead of the mockup's JetBrains Mono, to match every other page.
- Night: low/healthy stock tiles keep their pastel so the ink figure stays readable.
- Verified: overviewPages tests, typecheck, lint, full-page shots desktop/phone/night of every page.
