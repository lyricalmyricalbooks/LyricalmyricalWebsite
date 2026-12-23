# Speed up the website admin and book pages

Owner, 23 December 2026: "Now speed up the website app and the colophon app like you did the inventory app". Nothing may look different.

- [x] Measure the production admin with a busy shop's records (`scripts/admin-shots/perf.mjs`)
- [x] What's new: build the list only while open, load it on demand
- [x] Ask the database for things together instead of one after another
- [x] Download the first page's code at once, the others when idle
- [x] Measure the live public pages; main photo first on book pages
- [x] Same pictures before and after, desktop and phone

## Review

Production build, about 3,000 made-up orders, processor slowed 4 times, click to settled (ms), before → after: Overview 2044 → 947,
Settings › General 1717 → 723, Customers 1410 → 675, Messages 1187 → 645, Orders 939 → 501, Inventory 873 → 484, Books 570 → 453.
One run each on the same machine; an earlier three-run baseline agrees. The admin's own first file went from 673 KB to 237 KB.

Live book pages with the change injected, slow phone (1.6 Mbit/s, 4x processor), main photo shown: 11.1 → 6.6 s, 7.9 → 6.4 s, 5.2 → 3.1 s.

Pictures: 35 admin screens before and after match (3 stray pixels on Messages); a book page matches on phone and desktop.

Left alone: adding one element restyles at most 209 others (Inventory), which costs little.
