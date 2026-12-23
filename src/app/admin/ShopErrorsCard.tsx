import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { friendlyError, HowTo } from "./settingsLayout";
import { KIND_LABELS, shopErrorRows, type ShopErrorRow } from "./shopErrors";
import { ConfirmDialog, EmptyState, ErrorState, GhostButton, LoadingState, SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import { RowItem } from "./riso/drawn";

const when = (t: number) => (t ? new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

// Settings › General › Tools & records › Shop errors: errors shoppers' browsers reported (src/app/lib/errorReport.ts,
// functions/clientErrors.js), one row per distinct error. Clearing a row only removes the record; it comes back if it
// happens again.
export function ShopErrorsCard() {
  const [rows, setRows] = useState<ShopErrorRow[] | null>(null);
  const [error, setError] = useState("");
  const [confirmAll, setConfirmAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = () => adminApi.getClientErrors(50)
    .then((docs) => { setRows(shopErrorRows(docs)); setError(""); })
    .catch((err: any) => setError(friendlyError(err, "read the shop errors")));
  useEffect(() => { load(); }, []);

  const clear = async (ids: string[]) => {
    try {
      await adminApi.clearClientErrors(ids);
      setRows((prev) => (prev || []).filter((r) => !ids.includes(r.id)));
      toast.success(ids.length === 1 ? "Error cleared" : "Errors cleared");
    } catch (err: any) {
      toast.error(friendlyError(err, "clear the errors"));
    }
  };

  const total = rows?.length ?? 0;
  return (
    <SectionCard title="Shop errors" description="What broke in shoppers' browsers."
      actions={rows ? <StatusBadge tone={total ? "warning" : "success"}>{total ? `${total} to look at` : "None"}</StatusBadge> : undefined}>
      {error ? <ErrorState title="Couldn't read the shop errors" description={error} onRetry={load} />
        : !rows ? <LoadingState label="Reading shop errors…" />
        : !rows.length ? <EmptyState inline title="No errors reported" description="Shoppers' pages have drawn without a problem." />
        : (
          <>
            <ul className="dr-rows" aria-label="Shop errors">
              {rows.map((r) => (
                <RowItem key={r.id} lead={<span className="dr-count" data-hot={r.count > 9 || undefined}><b>{r.count}</b><small>{r.count === 1 ? "time" : "times"}</small></span>}
                  title={r.message}
                  note={<>{r.section || KIND_LABELS[r.kind] || "Script"} · <span className="rp-mono">{r.lastPath}</span>{r.paths.length > 1 ? ` and ${r.paths.length - 1} more` : ""} · last seen {when(r.lastSeen)}</>}
                  actions={<>
                    {r.stack && <GhostButton size="sm" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>{open === r.id ? "Hide details" : "Details"}</GhostButton>}
                    <SecondaryButton size="sm" onClick={() => clear([r.id])}>Clear</SecondaryButton>
                  </>}>
                  {open === r.id && <pre className="rp-mono dr-row-more">{r.stack}</pre>}
                </RowItem>
              ))}
            </ul>
            {rows.length > 1 && <div className="dr-more"><GhostButton size="sm" onClick={() => setConfirmAll(true)}>Clear all</GhostButton></div>}
          </>
        )}
      <div style={{ marginTop: 12 }}>
        <HowTo summary="Fine print">
          <ul className="rp-hint" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6, listStyle: "disc" }}>
            <li>No names, addresses or order numbers are kept. Only the error and the page.</li>
            <li>The same error is counted once, wherever it happens.</li>
            <li>Errors leave by themselves after 30 days without happening again.</li>
            <li>Cleared errors come back if they happen again.</li>
          </ul>
        </HowTo>
      </div>
      <ConfirmDialog open={confirmAll} title="Clear every shop error?" confirmLabel="Clear all"
        message="The list empties. Any error that happens again is listed again."
        onConfirm={() => { setConfirmAll(false); void clear((rows || []).map((r) => r.id)); }} onCancel={() => setConfirmAll(false)} />
    </SectionCard>
  );
}
