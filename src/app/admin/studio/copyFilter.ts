import type { CopyField } from "../../features/site/storeCopySchema";

export type CopyGroupLike = { group: string; fields: CopyField[] };

const COMMON_CHROME_GROUPS = ["Header", "Footer", "Cart", "Newsletter", "Search & filters", "Site & sharing"];

const PAGE_COPY_GROUPS: Record<string, string[]> = {
  heroPage: ["Catalog & empty states", "Sections", ...COMMON_CHROME_GROUPS],
  storefront: ["Catalog & empty states", "Collection & wishlist pages", "Sections", ...COMMON_CHROME_GROUPS],
  productPage: ["Product page", "Reviews", "Artist pages", "Sections", ...COMMON_CHROME_GROUPS],
  collectionPage: ["Collection & wishlist pages", "Catalog & empty states", "Sections", ...COMMON_CHROME_GROUPS],
  cartPage: ["Checkout", "Cart", "Sections", ...COMMON_CHROME_GROUPS],
  accountPage: ["Customer account", "Order tracking", "Sections", ...COMMON_CHROME_GROUPS],
  wishlistPage: ["Collection & wishlist pages", "Sections", ...COMMON_CHROME_GROUPS],
  trackingPage: ["Order tracking", "Sections", ...COMMON_CHROME_GROUPS],
  tradePage: ["Bookshops page", "Sections", ...COMMON_CHROME_GROUPS],
  linkPage: ["Link page", "Sections", "Site & sharing"],
  page: ["Custom pages & 404", "Sections", ...COMMON_CHROME_GROUPS],
  artistPage: ["Artist pages", "Sections", ...COMMON_CHROME_GROUPS],
  artistsPage: ["Artist pages", "Sections", ...COMMON_CHROME_GROUPS],
  page404: ["Custom pages & 404", "Sections", ...COMMON_CHROME_GROUPS],
};

/** Returns only the COPY_SCHEMA groups that appear on the active Studio template. */
export function filterCopyGroupsForPage<T extends CopyGroupLike>(schema: T[], templateId: string): T[] {
  const base = templateId.startsWith("page:")
    ? "page"
    : templateId.includes("~")
      ? templateId.split("~")[0]
      : templateId;
  const allow = PAGE_COPY_GROUPS[base] || PAGE_COPY_GROUPS.heroPage;
  const set = new Set(allow);
  const matched = schema.filter((g) => set.has(g.group));
  return matched.length ? matched : schema;
}

/** Exports customized copy overrides as formatted JSON. */
export function exportCopyJson(design: any): string {
  const copy = design?.copy && typeof design.copy === "object" ? design.copy : {};
  return JSON.stringify(copy, null, 2);
}

function csvCell(value: string): string {
  const s = String(value ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Exports all copy fields (with defaults & current custom overrides) as RFC-4180 CSV. */
export function exportCopyCsv(design: any, schema: CopyGroupLike[]): string {
  const copy = design?.copy && typeof design.copy === "object" ? design.copy : {};
  const lines = ["key,label,default,custom"];
  for (const g of schema) {
    for (const f of g.fields) {
      const custom = typeof copy[f.key] === "string" ? copy[f.key] : "";
      lines.push([csvCell(f.key), csvCell(f.label), csvCell(String(f.default ?? "")), csvCell(custom)].join(","));
    }
  }
  return lines.join("\n");
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cur); cur = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); rows.push(row); row = []; cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.length > 0 || row.length > 0) { row.push(cur); rows.push(row); }
  return rows;
}

/** Parses JSON or CSV copy imports, keeping only keys present in `validKeys`. */
export function parseCopyImport(raw: string, validKeys: Set<string>): { entries: Record<string, string>; skipped: number } {
  const trimmed = raw.trim();
  if (!trimmed) return { entries: {}, skipped: 0 };
  const entries: Record<string, string> = {};
  let skipped = 0;

  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { entries: {}, skipped: 0 };
    for (const [k, v] of Object.entries(parsed)) {
      if (validKeys.has(k) && typeof v === "string") entries[k] = v;
      else skipped++;
    }
    return { entries, skipped };
  }

  const rows = parseCsvRows(trimmed);
  if (!rows.length) return { entries: {}, skipped: 0 };
  const header = rows[0].map((c) => c.trim().toLowerCase());
  const hasHeader = header[0] === "key";
  const valueCol = hasHeader && header.includes("custom") ? header.indexOf("custom") : hasHeader && header.length >= 2 ? header.length - 1 : 1;
  for (let i = hasHeader ? 1 : 0; i < rows.length; i++) {
    const cols = rows[i];
    const key = (cols[0] || "").trim();
    if (!key) continue;
    if (!validKeys.has(key)) { skipped++; continue; }
    const val = cols[valueCol] ?? "";
    if (hasHeader && valueCol > 1 && val === "") continue;
    entries[key] = val;
  }
  return { entries, skipped };
}
