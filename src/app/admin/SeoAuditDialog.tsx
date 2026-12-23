import { BookOpen, FileText } from "lucide-react";
import { smallPhotoUrl } from "../features/site/photoSources";
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "./api";
import { auditStorefrontSeo } from "./seoAudit";
import { studioHash } from "../lib/studioLocation";
import { Dialog, PrimaryButton, SecondaryButton, StatusBadge, Tabs } from "./riso/components";

interface SeoAuditDialogProps {
  open: boolean;
  onClose: () => void;
  books: any[];
  onEditBook: (book: any) => void;
}

const coverOf = (book: any) => {
  const url = smallPhotoUrl(book?.photos?.[0], 64);
  return url ? <img className="rp-check-pic" src={url} alt="" loading="lazy" decoding="async" /> : <span className="rp-check-pic" aria-hidden><BookOpen size={18} /></span>;
};

/**
 * Books › SEO Audit: flags live books and published pages with short/long search snippets,
 * thin descriptions, missing photo alt text, missing ISBN-13s, or missing artist website links.
 */
export function SeoAuditDialog({ open, onClose, books, onEditBook }: SeoAuditDialogProps) {
  const [tab, setTab] = useState<"books" | "pages">("books");
  const [pages, setPages] = useState<any[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingPages(true);
    adminApi.getPages()
      .then((list) => { if (!cancelled) setPages(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setPages([]); })
      .finally(() => { if (!cancelled) setLoadingPages(false); });
    return () => { cancelled = true; };
  }, [open]);

  const audit = useMemo(
    () => (open ? auditStorefrontSeo(books, pages) : { bookResults: [], pageResults: [], booksWithIssues: 0, pagesWithIssues: 0 }),
    [open, books, pages],
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="SEO audit"
      description="Is each book and page ready for Google? Checks its search text, description, photo descriptions, ISBN and artist link."
      footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}
    >
      <div className="rp-stack">
        <Tabs
          label="SEO audit scope"
          idPrefix="seo-audit-"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "books", label: audit.booksWithIssues ? `Books: ${audit.booksWithIssues} to fix` : "Books: all fine" },
            { id: "pages", label: loadingPages ? "Pages: checking…" : audit.pagesWithIssues ? `Pages: ${audit.pagesWithIssues} to fix` : "Pages: all fine" },
          ]}
        />

        {tab === "books" ? (
          <ul className="rp-check-list" aria-label="Book SEO audit results">
            {audit.bookResults.length === 0 ? (
              <li className="rp-hint">No published, indexable books to audit.</li>
            ) : (
              audit.bookResults.map((item) => (
                <li key={item.id}>
                  {coverOf(item.book)}
                  <span className="rp-check-words">
                    <strong>{item.title}</strong>
                    {item.issues.map((issue, idx) => <small key={idx}>{issue}</small>)}
                  </span>
                  <StatusBadge tone={item.issues.length === 0 ? "success" : "warning"}>
                    {item.issues.length === 0 ? "Healthy" : `${item.issues.length} to fix`}
                  </StatusBadge>
                  <SecondaryButton size="sm" onClick={() => { onClose(); onEditBook(item.book); }}>Edit book</SecondaryButton>
                </li>
              ))
            )}
          </ul>
        ) : (
          <ul className="rp-check-list" aria-label="Page SEO audit results">
            {loadingPages ? (
              <li className="rp-hint">Loading published pages…</li>
            ) : audit.pageResults.length === 0 ? (
              <li className="rp-hint">No published, indexable custom pages to audit.</li>
            ) : (
              audit.pageResults.map((item) => (
                <li key={item.id}>
                  <span className="rp-check-pic" aria-hidden><FileText size={18} /></span>
                  <span className="rp-check-words">
                    <strong>{item.title}</strong><small>/page/{item.slug}</small>
                    {item.issues.map((issue, idx) => <small key={idx}>{issue}</small>)}
                  </span>
                  <StatusBadge tone={item.issues.length === 0 ? "success" : "warning"}>
                    {item.issues.length === 0 ? "Healthy" : `${item.issues.length} to fix`}
                  </StatusBadge>
                  <SecondaryButton size="sm" onClick={() => {
                    onClose();
                    window.location.hash = studioHash({ templateId: `page:${item.slug}`, leftTab: "pages" });
                  }}>Edit page</SecondaryButton>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
