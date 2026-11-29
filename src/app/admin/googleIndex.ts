// Books › Google indexing: which public book pages Google has in its index (functions/searchConsole.js op "inspect",
// Google's URL Inspection API). Pure helpers; the dialog is GoogleIndexDialog.tsx.
import { isLiveBook } from "../features/site/liveBook";
import { resolveProductRoutes } from "../features/site/productRoutes";
import type { SearchConsoleSubmitAnswer } from "./googleAnalytics";
import type { BadgeTone } from "./riso/components";

export const MAX_INSPECT = 30; // functions/searchConsole.js MAX_INSPECT
export const SEARCH_CONSOLE_PROPERTY = "sc-domain:lyricalmyricalbooks.com";

export interface IndexPage { id: string; title: string; url: string }
export interface Inspection {
  url: string; verdict: "PASS" | "PARTIAL" | "FAIL" | "NEUTRAL" | "UNKNOWN"; coverageState?: string; lastCrawlTime?: string;
  googleCanonical?: string; link?: string; error?: boolean;
}
export interface IndexPagesExtra {
  pages?: Array<{ id?: string; slug?: string; title?: string; status?: string; seoNoindex?: boolean }>;
  includeArtists?: boolean;
}

/** Direct link to Search Console's URL Inspection page (where Google's "Request indexing" button lives). */
export function searchConsoleInspectUrl(pageUrl: string, site = SEARCH_CONSOLE_PROPERTY): string {
  return `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(site)}&id=${encodeURIComponent(pageUrl)}`;
}

/** Formats a `searchConsoleSubmit` response into a concise, actionable status summary for the UI. */
export function summarizeSubmitAnswer(res: SearchConsoleSubmitAnswer): {
  ok: boolean;
  tone: "success" | "warning";
  message: string;
  needsFullAccess: boolean;
  sitemapsUrl?: string;
  inspectUrl?: string;
} {
  if (!res.connected) {
    return {
      ok: false,
      tone: "warning",
      message: res.error || "Search Console isn't connected yet.",
      needsFullAccess: false,
      sitemapsUrl: res.sitemapsUrl,
      inspectUrl: res.inspectUrl,
    };
  }
  const parts: string[] = [];
  if (res.googleSitemap?.ok) parts.push("Google sitemap re-submitted");
  else if (res.googleSitemap?.needsFullAccess) {
    parts.push("Search Console service account needs Full permission (not Restricted) to auto-submit sitemap");
  } else if (res.googleSitemap?.error) {
    parts.push(res.googleSitemap.error);
  }
  if (res.indexNow?.ok) parts.push("IndexNow pinged");
  else if (res.indexNow && !res.indexNow.skipped && res.indexNow.error) parts.push(res.indexNow.error);

  const ok = Boolean(res.googleSitemap?.ok || res.indexNow?.ok);
  const allOk = Boolean(res.googleSitemap?.ok && (res.indexNow?.ok || res.indexNow?.skipped));
  return {
    ok,
    tone: allOk ? "success" : "warning",
    message: parts.join(" · ") || "Submitted.",
    needsFullAccess: Boolean(res.googleSitemap?.needsFullAccess),
    sitemapsUrl: res.sitemapsUrl,
    inspectUrl: res.inspectUrl,
  };
}

/** The shop's home page, then every book page Google may list, plus optional Artists & custom pages. */
export function indexPages(
  books: any[],
  siteUrl: string,
  now = new Date().toISOString(),
  extra?: IndexPagesExtra,
): IndexPage[] {
  const base = siteUrl.replace(/\/$/, "");
  const live = books.filter(b => b && b.productType !== "giftCard" && isLiveBook(b, now));
  const routed = resolveProductRoutes(live).filter((b: any) => b.seoNoindex !== true);
  const rows: IndexPage[] = [
    { id: "_home", title: "Home page", url: `${base}/` },
    ...routed.map((b: any) => ({ id: b.id, title: String(b.title || "Untitled"), url: `${base}/books/${encodeURIComponent(b.slug)}` })),
  ];
  if (extra?.includeArtists) {
    rows.push({ id: "_artists", title: "Artists directory", url: `${base}/artists` });
  }
  if (Array.isArray(extra?.pages)) {
    for (const p of extra.pages) {
      if (!p || p.status !== "published" || p.seoNoindex === true || !String(p.slug || "").trim()) continue;
      const slug = String(p.slug).trim();
      rows.push({
        id: `page:${p.id || slug}`,
        title: String(p.title || slug),
        url: `${base}/page/${encodeURIComponent(slug)}`,
      });
    }
  }
  return rows.slice(0, MAX_INSPECT);
}

/** Google's answer in plain words, with a badge colour. Google's own reason is shown alongside it. */
export function indexStatus(result: Inspection | undefined): { label: string; tone: BadgeTone } {
  if (!result) return { label: "Not checked", tone: "neutral" };
  if (result.error) return { label: "Couldn't check", tone: "warning" };
  if (result.verdict === "PASS") return { label: "On Google", tone: "success" };
  if (result.verdict === "PARTIAL") return { label: "On Google, with warnings", tone: "info" };
  if (result.verdict === "FAIL") return { label: "Google can't index it", tone: "danger" };
  return { label: "Not on Google yet", tone: "warning" };
}

/** Google picked another address as the main copy of this page (it then shows that one instead). */
export function otherCanonical(result: Inspection | undefined): string {
  const g = result?.googleCanonical || "";
  if (!g || !result) return "";
  const norm = (u: string) => u.replace(/\/$/, "").toLowerCase();
  return norm(g) === norm(result.url) ? "" : g;
}
