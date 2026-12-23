import { alternatesFor } from "../../features/site/templateAlternates";
import { useEffect, useState } from "react";
import { adminApi } from "../api";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { ActionMenu, Checkbox, Dialog, EmptyState, PrimaryButton, SecondaryButton, SelectField, TextArea, TextField } from "../riso/components";
import { CATEGORIES } from "../../features/site/constants";
import { childCategories, normalizeCategories, parentOf, referenceCategoryLimit, referenceNavCategories, renameCategory, usesReferenceHeader } from "../../features/site/navItems";
import { ImageUploadButton } from "./ImageUploadButton";
import { SearchPreview } from "./StudioPages";
import { getCopy } from "../../features/site/storeCopy";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { collectionSlug } from "../../features/site/collectionPath";
import { deleteCategory, directlyAssigned, validateCategoryName, withSearchListing, type CategoryAction } from "./categoryManager";

type Props = {
  design: any; published: any; onChange: (cats: any[]) => void; onReorder?: (cats: any[]) => void; onBooksChanged: (books: any[]) => void;
  /** Riso confirmation (Studio's askConfirm), asked before changes that write the live catalog at once. */
  confirm?: (opts: { title: string; message: string; confirmLabel?: string }) => Promise<boolean>;
};
export function StudioCategories({ design, published, onChange, onReorder, onBooksChanged, confirm }: Props) {
  const cats = normalizeCategories(Array.isArray(design.categories) ? design.categories : [...CATEGORIES]);
  const live = normalizeCategories(published.categories ?? [...CATEGORIES]);
  const [books, setBooks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null);
  const [deleteMode, setDeleteMode] = useState("keep");
  const [destination, setDestination] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [bookSearch, setBookSearch] = useState("");
  const [action, setAction] = useState<CategoryAction>("add");
  const [membership, setMembership] = useState("all");

  const load = async () => {
    setLoading(true); setLoaded(false); setError("");
    try { setBooks(await adminApi.getCategoryBooks()); setLoaded(true); }
    catch { setError("Could not load the full catalog. Retry before changing book assignments."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const updateBooks = (updated: any[]) => {
    const byId = new Map(updated.map(b => [b.id, b]));
    const next = books.map(b => byId.get(b.id) || b);
    setBooks(next); onBooksChanged(next);
  };
  const open = (category: any) => {
    setEditor({ ...category }); setSelected([]); setBookSearch(""); setMembership("all");
    setDestination(""); setAction("add"); setError(""); setNotice("");
  };
  const saveDetails = () => {
    const validation = validateCategoryName(cats, editor.id, editor.name);
    if (validation) { setError(validation); return; }
    const index = cats.findIndex(c => c.id === editor.id);
    const next = index < 0 ? [...cats, withSearchListing({ ...editor, name: editor.name.trim() }, editor)] : renameCategory(cats, index, editor.name)
      .map(c => {
        if (c.id !== editor.id) return c;
        const { templateId: _old, ...rest } = c;
        // No template = the key is left out (never saved as undefined).
        return withSearchListing({ ...rest, description: editor.description, imageUrl: editor.imageUrl, showInNav: editor.showInNav, parentId: editor.parentId, ...(editor.templateId ? { templateId: editor.templateId } : {}) }, editor);
      });
    onChange(next); setEditor(null); setError(""); setNotice("Category details updated in your working design. Publish to update the shop.");
  };
  // Only existing saved-to-the-working-design categories can receive assignments.
  const current = editor && cats.find(c => c.id === editor.id);
  const liveCurrent = current && live.find(c => c.id === current.id);
  const dirtyDetails = editor && (!current || ["name", "description", "imageUrl", "showInNav", "parentId", "templateId", "seoTitle", "metaDescription"].some(k => (editor[k] ?? "") !== (current[k] ?? "")));
  const filteredBooks = books.filter(b => (!bookSearch || `${b.title || ""} ${b.sku || ""} ${b.isbn || ""}`.toLowerCase().includes(bookSearch.toLowerCase()))
    && (membership === "all" || directlyAssigned(b, current) === (membership === "assigned")))
    .sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  const saveAssignments = async () => {
    // Removing or moving books changes the live shop at once and Discard draft can't undo it: ask first.
    if (action !== "add" && confirm) {
      const target = cats.find(c => c.id === destination);
      const ok = await confirm({
        title: action === "move" ? "Move books now?" : "Remove books now?",
        message: `${selected.length} book${selected.length === 1 ? "" : "s"} will be ${action === "move" ? `moved from ${current?.name} to ${target?.name || "the chosen category"}` : `removed from ${current?.name}`}. This changes the live shop now; Discard draft won't undo it.`,
        confirmLabel: action === "move" ? "Move books" : "Remove books",
      });
      if (!ok) return;
    }
    setBusy(true); setError("");
    try {
      const target = cats.find(c => c.id === destination);
      if (!loaded) throw new Error("Reload the full catalog before saving assignments.");
      const updated = await adminApi.updateCategoryBooks(selected, current, action, target);
      updateBooks(updated); setSelected([]);
      setNotice(`Saved assignments for ${updated.length} books to the live catalog.`);
    } catch (e: any) { setError(e.message || "Could not save assignments. Try again."); }
    finally { setBusy(false); }
  };
  const confirmDelete = async () => {
    // Removing or moving the books changes the live catalog at once (Discard draft can't undo it), like Save book assignments: ask first.
    if (deleteMode !== "keep" && confirm && deleting) {
      const target = cats.find(c => c.id === destination);
      const ok = await confirm({
        title: deleteMode === "move" ? "Move the books now?" : "Remove the books now?",
        message: `Every book in ${deleting.name} will be ${deleteMode === "move" ? `moved to ${target?.name || "the chosen category"}` : `taken out of ${deleting.name}`}. This changes the live shop now; Discard draft won't undo it. The category itself leaves the menu when you Publish.`,
        confirmLabel: deleteMode === "move" ? "Move books and delete" : "Remove books and delete",
      });
      if (!ok) return;
    }
    setBusy(true); setError("");
    try {
      if (deleteMode !== "keep") {
        if (!loaded) throw new Error("Reload the full catalog before changing assignments.");
        // Refresh membership rather than deleting from a potentially old picker snapshot.
        const fresh = await adminApi.getCategoryBooks();
        setBooks(fresh); onBooksChanged(fresh);
        const ids = fresh.filter(b => directlyAssigned(b, deleting)).map(b => b.id);
        if (ids.length) await adminApi.updateCategoryBooks(ids, deleting, deleteMode === "move" ? "move" : "remove", cats.find(c => c.id === destination));
        const after = await adminApi.getCategoryBooks();
        setBooks(after); onBooksChanged(after);
        if (after.some(b => directlyAssigned(b, deleting)))
          throw new Error("Assignments were saved, but more books were assigned here during the update. The menu was kept. Retry deletion to include those books.");
      }
      onChange(deleteCategory(cats, deleting.id)); setDeleting(null);
      setNotice("Category removed from your working design. Publish to remove it from the shop menu. Books have been preserved.");
    } catch (e: any) { setError(e.message || "Could not delete this category. No menu changes were made."); }
    finally { setBusy(false); }
  };
  const move = (id: string, delta: number) => {
    const i = cats.findIndex(c => c.id === id), j = i + delta;
    if (j < 0 || j >= cats.length) return;
    const next = [...cats]; [next[i], next[j]] = [next[j], next[i]]; (onReorder || onChange)(next);
  };
  // The default (Reference) shop header shows only the first N visible top-level categories: say so per row.
  const refLimit = usesReferenceHeader(design) ? referenceCategoryLimit(design) : 0;
  const refShown = new Set(refLimit ? referenceNavCategories(cats, design).map(c => c.id) : []);
  const menuState = (c: any) => c.showInNav === false ? "Hidden from menu"
    : refLimit && !parentOf(c, cats) && !refShown.has(c.id) ? "Not in the shop header (over the limit)" : "Shown in menu";
  const feedback = <>{error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}</>;
  return <section className="studio-categories" data-studio-panel="menus:categories">
    <h3>Shop categories</h3>
    <p className="studio-hint">The menu changes when you publish. Which books are in a category changes straight away.</p>
    {!editor && !deleting && feedback}
    {loading ? <p role="status">Loading full catalog…</p> : error && !editor && !deleting && <SecondaryButton onClick={load}>Retry catalog</SecondaryButton>}
    <div className="studio-cg-tools">
      {cats.length > 6 && <TextField label="Find categories" hideLabel placeholder="Find a category" value={search} onChange={e => setSearch(e.target.value)} />}
      <SecondaryButton onClick={() => open({ id: `cat-${crypto.randomUUID()}`, name: "", description: "", imageUrl: "", showInNav: true, parentId: null })}><Plus size={14} aria-hidden /> Add category</SecondaryButton>
    </div>
    {cats.length === 0 && <EmptyState title="No categories yet" description="Add one to organize the shop." />}
    <ul className="studio-cg-list">
      {cats.filter(c => `${c.name} ${c.description || ""}`.toLowerCase().includes(search.toLowerCase())).map(c => {
        const mine = books.filter(b => directlyAssigned(b, c));
        const covers = c.imageUrl ? [c.imageUrl] : mine.map(b => smallPhotoUrl(b.photos?.[0], 80)).filter(Boolean).slice(0, 3);
        return <li key={c.id} className="studio-cg-row" data-child={parentOf(c, cats) ? "" : undefined}>
          <button type="button" className="studio-cg-open" onClick={() => open(c)} aria-label={`Edit ${c.name}`}>
            <span className="studio-cg-covers" data-n={covers.length} aria-hidden="true">{covers.length ? covers.map((src, i) => <img key={i} src={src} alt="" loading="lazy" />) : <b>{String(c.name || "?").slice(0, 1)}</b>}</span>
            <span className="studio-cg-words">
              <strong>{c.name}</strong>
              <small>{loading ? "Counting books…" : !loaded ? "Book count unavailable" : `${mine.length} ${mine.length === 1 ? "book" : "books"}`} · {menuState(c)}</small>
              {parentOf(c, cats) && <small>Under {cats.find(p => p.id === parentOf(c, cats))?.name}</small>}
            </span>
          </button>
          <ActionMenu label={`More for ${c.name}`} actions={[
            ...(cats[0].id !== c.id ? [{ label: "Move up", onSelect: () => move(c.id, -1), icon: <ArrowUp size={16} aria-hidden /> }] : []),
            ...(cats[cats.length - 1].id !== c.id ? [{ label: "Move down", onSelect: () => move(c.id, 1), icon: <ArrowDown size={16} aria-hidden /> }] : []),
            { label: "Delete…", tone: "danger", icon: <Trash2 size={16} aria-hidden />, onSelect: () => { setDeleting(c); setDeleteMode("keep"); setDestination(""); setError(""); setNotice(""); } },
          ]} />
        </li>;
      })}
    </ul>
    {refLimit > 0 && <p className="studio-hint" data-reference-limit={refLimit}>Your shop header shows the first {refLimit === 1 ? "category" : `${refLimit} categories`} in this order. To show more, go to Theme settings › Shop page masthead & covers › Max categories in the nav.</p>}
    <Dialog open={!!editor} onClose={() => { if (!busy) setEditor(null); }} title={current ? `Edit ${current.name}` : "Add category"} size="lg"
      footer={<><SecondaryButton disabled={busy} onClick={() => setEditor(null)}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={saveDetails}>Apply category details</PrimaryButton></>}>
      {editor && <div className="studio-category-form">
        {feedback}
        <TextField label="Category name" value={editor.name} disabled={busy} onChange={e => setEditor({ ...editor, name: e.target.value })} />
        <TextArea label="Description" value={editor.description || ""} disabled={busy} onChange={e => setEditor({ ...editor, description: e.target.value })} />
        <TextField label="Category image URL (optional)" value={editor.imageUrl || ""} disabled={busy} onChange={e => setEditor({ ...editor, imageUrl: e.target.value })} />
        <ImageUploadButton label="Upload category image" disabled={busy} onUploaded={url => setEditor((current: any) => current && { ...current, imageUrl: url })} />
        <Checkbox label="Show in the shop menu" checked={editor.showInNav !== false} disabled={busy} onChange={e => setEditor({ ...editor, showInNav: e.target.checked })} />
        <SelectField label="Sits under" value={editor.parentId || ""} disabled={busy || childCategories(editor, cats).length > 0} onChange={e => setEditor({ ...editor, parentId: e.target.value || null })}>
          <option value="">Its own spot in the menu</option>{cats.filter(c => c.id !== editor.id && !parentOf(c, cats)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        {childCategories(editor, cats).length > 0 && <p>Move this category’s children elsewhere before making it a subcategory.</p>}
        <SelectField label="Collection page template" value={editor.templateId || ""} disabled={busy}
          hint="Which layout this category's collection page uses. Make more in Page layout › Collection page template › New template from this one."
          onChange={e => { const { templateId: _old, ...rest } = editor; setEditor(e.target.value ? { ...rest, templateId: e.target.value } : rest); }}>
          <option value="">Default collection page</option>
          {alternatesFor(design, "collectionPage").map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </SelectField>
        <div className="studio-category-seo" data-studio-category-seo>
          <h3>Search engine listing</h3>
          <TextField label="Title on Google" value={editor.seoTitle || ""} disabled={busy} maxLength={70}
            placeholder={getCopy(design, "seoCollectionTitle", { category: editor.name || "Category" })} onChange={e => setEditor({ ...editor, seoTitle: e.target.value })} />
          <TextArea label="Description on Google" value={editor.metaDescription || ""} disabled={busy} maxLength={320} rows={3}
            placeholder={editor.description || "A short summary shown under the title on Google"} onChange={e => setEditor({ ...editor, metaDescription: e.target.value })} />
          <SearchPreview url={`${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/collections/${collectionSlug(editor.name || "") || "…"}`}
            title={getCopy(design, "siteTitleFormat", { title: String(editor.seoTitle || "").trim() || getCopy(design, "seoCollectionTitle", { category: editor.name || "Category" }) })}
            description={String(editor.metaDescription || "").trim() || String(editor.description || "").trim()} />
        </div>
        {current && <>
          <h3>Book assignments</h3>
          <p>Counts show direct assignments, including earlier category names. Parent menus also include their children. PUBLICATIONS automatically shows every book on the storefront.</p>
          <p>Assignments save immediately; Publish and Discard Draft do not undo them. They use the published category name so a discarded rename keeps books findable. Apply category details before changing assignments.</p>
          {!liveCurrent && <p>Publish this new category before assigning books.</p>}
          <TextField label="Find books by title, SKU or ISBN" value={bookSearch} onChange={e => setBookSearch(e.target.value)} disabled={busy} />
          <SelectField label="Show books" value={membership} onChange={e => setMembership(e.target.value)} disabled={busy}><option value="all">All books</option><option value="assigned">Assigned here</option><option value="unassigned">Not assigned here</option></SelectField>
          <SecondaryButton disabled={busy || !loaded} onClick={() => setSelected(prev => [...new Set([...prev, ...filteredBooks.map(b => b.id)])].slice(0, 400))}>Select matching books (up to 400)</SecondaryButton>
          <SecondaryButton disabled={busy} onClick={() => setSelected([])}>Clear selection</SecondaryButton>
          <div className="studio-category-books">{filteredBooks.map(b => <Checkbox key={b.id} label={`${b.title || "Untitled book"} · ${b.status || "published"}${directlyAssigned(b, current) ? " · assigned" : ""}`} checked={selected.includes(b.id)} disabled={busy || loading} onChange={e => setSelected(e.target.checked ? [...selected, b.id] : selected.filter(id => id !== b.id))} />)}{!loading && !filteredBooks.length && <p>No matching books.</p>}</div>
          <p>{selected.length} books selected (maximum 400 per save).</p>
          <SelectField label="Assignment action" value={action} onChange={e => setAction(e.target.value as CategoryAction)} disabled={busy}><option value="add">Assign to this category</option><option value="remove">Remove from this category</option><option value="move">Move from this category to…</option></SelectField>
          {action === "move" && <SelectField label="Destination category" value={destination} onChange={e => setDestination(e.target.value)} disabled={busy}><option value="">Choose a category</option>{cats.filter(c => c.id !== current.id && live.some(p => p.id === c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>}
          <PrimaryButton disabled={busy || !loaded || !liveCurrent || dirtyDetails || !selected.length || selected.length > 400 || (action === "move" && !destination)} onClick={saveAssignments}>{busy ? "Saving…" : "Save book assignments"}</PrimaryButton>
        </>}
      </div>}
    </Dialog>
    <Dialog open={!!deleting} onClose={() => { if (!busy) setDeleting(null); }} title={`Delete ${deleting?.name || "category"}?`}
      footer={<><SecondaryButton disabled={busy} onClick={() => setDeleting(null)}>Cancel</SecondaryButton><PrimaryButton disabled={busy || (deleteMode !== "keep" && (!loaded || (deleteMode === "move" && !destination)))} onClick={confirmDelete}>{busy ? "Saving…" : "Delete category"}</PrimaryButton></>}>
      {deleting && <div className="studio-category-form">
        {feedback}
        <p>Books are never deleted. Child categories become top-level categories. Publish afterward to remove this category from the shop menu.</p>
        <p>{loaded ? `${books.filter(b => directlyAssigned(b, deleting)).length} directly assigned books.` : "Counts unavailable until the catalog loads."}</p>
        {books.filter(b => directlyAssigned(b, deleting)).length > 400 && <p>For more than 400 assigned books, use Edit → Assigned here to move or remove up to 400 per save before deleting.</p>}
        <SelectField label="What happens to assigned books?" value={deleteMode} disabled={busy || loading} onChange={e => setDeleteMode(e.target.value)}>
          <option value="keep">Keep their existing assignments (menu removal only)</option><option value="remove">Remove this category assignment</option><option value="move">Move them to another category</option>
        </SelectField>
        {deleteMode !== "keep" && <p>Book assignments change immediately in the live catalog. Discard Draft will not undo them.</p>}
        {deleteMode === "move" && <SelectField label="Move books to" value={destination} disabled={busy} onChange={e => setDestination(e.target.value)}><option value="">Choose a category</option>{cats.filter(c => c.id !== deleting.id && live.some(p => p.id === c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>}
      </div>}
    </Dialog>
  </section>;
}
