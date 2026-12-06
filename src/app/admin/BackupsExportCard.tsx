import { useEffect, useRef, useState, type DragEvent } from "react";
import { doc, getDoc } from "firebase/firestore";
import toast from "react-hot-toast";
import { auth, db } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import { adminApi } from "./api";
import { catalogToCsv } from "./bulkPricing";
import { buildCustomers, customersToCsv } from "./customerInsights";
import { exportOrdersCsv } from "./orderCsv";
import {
  describeBackup,
  describeBackupDay,
  describeOutside,
  OUTSIDE_ACCESS_URL,
  OUTSIDE_BUCKET,
  type BackupDay,
  type BackupRecord,
} from "./backupStatus";
import { chunkRestoreRows, formatBackupDayLabel, parseBackupFile, type ParsedBackup } from "./backupRestore";
import { friendlyError } from "./settingsLayout";
import {
  DataTable,
  DestructiveButton,
  Dialog,
  GhostButton,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatusBadge,
  TextField,
} from "./riso/components";
import { shopDayKey } from "../lib/shopDay";

const IAM_URL = "https://console.cloud.google.com/iam-admin/iam?project=lyricalmyrical-web-v2";

// Server calls for this card (createStripeCheckoutSession, admin only): "backupNow" runs the same backup as the
// nightly job; "backups" lists, downloads, or restores backups.
async function callServer<T>(body: Record<string, unknown>, fallback: string): Promise<T> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || fallback);
  return result as T;
}

async function fetchBackupText(day: string): Promise<string> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "backups", op: "download", day }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Couldn't download the backup. Try again in a minute.");
  }
  return response.text();
}

const backupNow = () => callServer<{ ok: boolean; error?: string }>({ action: "backupNow" }, "The backup didn't finish. Try again in a minute.");
const listBackups = () => callServer<{ backups: BackupDay[] }>({ action: "backups", op: "list" }, "Couldn't read the backups. Try again in a minute.");
const restoreStart = () => callServer<{ ok: boolean; safetyBackupDay: string; documents: number }>({ action: "backups", op: "restoreStart" }, "Could not save a safety backup before restoring.");
const restoreBatch = (rows: ParsedBackup["documents"]) => callServer<{ ok: boolean; written: number }>({ action: "backups", op: "restoreBatch", rows }, "Couldn't write a batch of restored documents.");
const restoreFinish = (restoredOrders: boolean) => callServer<{ ok: boolean }>({ action: "backups", op: "restoreFinish", restoredOrders }, "Couldn't finish the restore.");

const today = () => shopDayKey(Date.now());

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

type RestoreTarget = {
  sourceLabel: string;
  backup: ParsedBackup;
};

type RestoreRunState =
  | { phase: "confirm" }
  | { phase: "running"; status: string; written: number; total: number }
  | { phase: "done"; written: number; safetyBackupDay: string }
  | { phase: "error"; message: string; safetyBackupDay: string };

// Settings › General › Backups & export: the nightly backup's last result, Back up now, daily backup
// downloads/restores, and one-click exports of the catalog, customers and orders.
export function BackupsExportCard() {
  const [record, setRecord] = useState<BackupRecord | undefined>(undefined);
  const [busy, setBusy] = useState("");

  const [loadFailed, setLoadFailed] = useState(false);
  const load = () => getDoc(doc(db, "systemStatus", "backup"))
    .then((snap) => { setRecord(snap.exists() ? (snap.data() as BackupRecord) : null); setLoadFailed(false); })
    .catch(() => { setLoadFailed(true); setRecord(null); });
  const [days, setDays] = useState<BackupDay[] | null>(null);
  const [daysError, setDaysError] = useState("");
  const loadDays = () => listBackups()
    .then((r) => { setDays(r.backups || []); setDaysError(""); })
    .catch((err: any) => setDaysError(friendlyError(err, "read the daily backups")));
  useEffect(() => { load(); loadDays(); }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<RestoreTarget | null>(null);
  const [confirmWord, setConfirmWord] = useState("");
  const [restoreState, setRestoreState] = useState<RestoreRunState>({ phase: "confirm" });

  const openRestoreDialog = (sourceLabel: string, backup: ParsedBackup) => {
    setFileError("");
    setConfirmWord("");
    setRestoreState({ phase: "confirm" });
    setRestoreTarget({ sourceLabel, backup });
  };

  const closeRestoreDialog = () => {
    if (restoreState.phase === "running") return;
    setRestoreTarget(null);
    setConfirmWord("");
    setRestoreState({ phase: "confirm" });
  };

  const handleRestoreFile = async (file: File | undefined | null) => {
    if (!file) return;
    setFileError("");
    setBusy("parse-file");
    try {
      const text = await file.text();
      const parsed = parseBackupFile(text);
      if (!parsed.ok) {
        setFileError(parsed.error);
        toast.error(parsed.error);
        return;
      }
      openRestoreDialog(file.name, parsed.backup);
    } catch (err: any) {
      const msg = friendlyError(err, "read that backup file");
      setFileError(msg);
      toast.error(msg);
    } finally {
      setBusy("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const onDropFile = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (busy || restoreState.phase === "running") return;
    const file = e.dataTransfer.files?.[0];
    void handleRestoreFile(file);
  };

  const downloadDay = async (day: string) => {
    setBusy(`day:${day}`);
    try {
      const text = await fetchBackupText(day);
      download(`lyricalmyrical-backup-${day}.json`, text, "application/json");
      toast.success("Download ready.");
    } catch (err: any) {
      toast.error(friendlyError(err, "download the backup"));
    } finally { setBusy(""); }
  };

  const startRestoreFromDay = async (row: BackupDay) => {
    setBusy(`restore-load:${row.day}`);
    try {
      const text = await fetchBackupText(row.day);
      const parsed = parseBackupFile(text);
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }
      openRestoreDialog(formatBackupDayLabel(row.day, row.createdAt), parsed.backup);
    } catch (err: any) {
      toast.error(friendlyError(err, "load that backup"));
    } finally {
      setBusy("");
    }
  };

  const runRestore = async () => {
    if (!restoreTarget || confirmWord.trim() !== "RESTORE") return;
    const { backup } = restoreTarget;
    const total = backup.documents.length;
    let safetyBackupDay = "";
    try {
      setRestoreState({ phase: "running", status: "Saving a safety backup of the current shop…", written: 0, total });
      const started = await restoreStart();
      safetyBackupDay = started.safetyBackupDay;

      const chunks = chunkRestoreRows(backup.documents);
      let written = 0;
      for (const chunk of chunks) {
        setRestoreState({
          phase: "running",
          status: `Restoring ${written.toLocaleString()} of ${total.toLocaleString()} documents…`,
          written,
          total,
        });
        await restoreBatch(chunk);
        written += chunk.length;
      }

      setRestoreState({ phase: "running", status: "Finishing up…", written, total });
      await restoreFinish(backup.hasOrders);

      setRestoreState({ phase: "done", written, safetyBackupDay });
      toast.success(`Restored ${written.toLocaleString()} documents.`);
      await Promise.all([load(), loadDays()]);
    } catch (err: any) {
      const message = friendlyError(err, "finish restoring the backup");
      setRestoreState({ phase: "error", message, safetyBackupDay });
      toast.error(message);
    }
  };

  const runBackup = async () => {
    setBusy("backup");
    try {
      const result = await backupNow();
      if (result.ok) toast.success("Backup finished.");
      else toast.error(result.error || "The backup didn't finish.");
    } catch (err: any) {
      toast.error(friendlyError(err, "finish the backup"));
    } finally {
      await Promise.all([load(), loadDays()]);
      setBusy("");
    }
  };

  const run = async (kind: string, make: () => Promise<[string, string, string] | null>) => {
    setBusy(kind);
    try {
      const file = await make();
      if (!file) { toast.error("Nothing to export yet."); return; }
      download(...file);
      toast.success("Download ready.");
    } catch (err: any) {
      toast.error(friendlyError(err, "make the export"));
    } finally { setBusy(""); }
  };
  const realOrders = async () => (await adminApi.getAllOrders()).filter((o: any) => o.isTest !== true);

  const view = record === undefined ? null : describeBackup(record);
  const outside = record === undefined || loadFailed ? null : describeOutside(record);
  const copyAddress = (text: string) => navigator.clipboard?.writeText(text).then(() => toast.success("Copied."), () => toast.error("Couldn't copy. Select it instead."));
  const isRunningRestore = restoreState.phase === "running";
  return (
    <SectionCard title="Backups & export" description="Nightly at 3:17 am. 14 days, plus one a month for a year.">
      <p style={{ margin: "0 0 8px" }}>
        {loadFailed ? <><StatusBadge tone="warning">Couldn't read the backup status</StatusBadge> <span className="rp-hint">Check your connection and reload this page.</span></>
          : view ? <><StatusBadge tone={view.tone}>{view.running ? "Backing up…" : view.label}</StatusBadge> <span className="rp-hint">{view.detail}</span></>
          : <span className="rp-hint">Checking the last backup…</span>}
      </p>
      {view?.notes.map((note) => <p key={note} className="rp-hint" style={{ margin: "0 0 8px" }}>{note}</p>)}
      {view?.exportNeedsRole && (
        <details style={{ margin: "0 0 12px" }}>
          <summary className="rp-label" style={{ cursor: "pointer" }}>How to switch on the full Firestore export</summary>
          <ol className="rp-hint" style={{ margin: "8px 0 0", paddingLeft: 20 }}>
            <li>Open <a href={IAM_URL} target="_blank" rel="noreferrer">Google Cloud › IAM</a> for this project (sign in as the shop's Google account).</li>
            <li>Find {view.serviceAccount ? <><code>{view.serviceAccount}</code> <GhostButton size="sm" onClick={() => copyAddress(view.serviceAccount)}>Copy</GhostButton></> : <>the <strong>Default compute service account</strong> (ends in <code>-compute@developer.gserviceaccount.com</code>)</>} and press its pencil (Edit).</li>
            <li>Press <strong>Add another role</strong>, choose <strong>Cloud Datastore Import Export Admin</strong>, then <strong>Save</strong>.</li>
            <li>Come back here and press <strong>Back up now</strong>.</li>
          </ol>
        </details>
      )}
      {outside && (
        <p style={{ margin: "0 0 8px" }}>
          <StatusBadge tone={outside.tone}>{outside.label}</StatusBadge> <span className="rp-hint">{outside.detail}</span>
        </p>
      )}
      {outside?.needsAccess && (
        <details style={{ margin: "0 0 12px" }} open>
          <summary className="rp-label" style={{ cursor: "pointer" }}>How to let the shop write the outside copy</summary>
          <ol className="rp-hint" style={{ margin: "8px 0 0", paddingLeft: 20 }}>
            <li>Open <a href={OUTSIDE_ACCESS_URL} target="_blank" rel="noreferrer">the inventory app's Storage permissions</a> (bucket <code>{OUTSIDE_BUCKET}</code>).</li>
            <li>Press <strong>Grant access</strong> and paste the shop's address: {view?.serviceAccount ? <><code>{view.serviceAccount}</code> <GhostButton size="sm" onClick={() => copyAddress(view.serviceAccount)}>Copy</GhostButton></> : <>its service account, ending in <code>-compute@developer.gserviceaccount.com</code></>}</li>
            <li>Choose the role <strong>Storage Object Admin</strong>, then <strong>Save</strong>. Tonight's backup tries again.</li>
          </ol>
        </details>
      )}
      <div style={{ margin: "0 0 16px" }}>
        <PrimaryButton size="sm" disabled={!!busy || view?.running} onClick={runBackup}>{busy === "backup" ? "Backing up…" : "Back up now"}</PrimaryButton>
      </div>

      <h3 className="rp-label" style={{ margin: "0 0 8px" }}>Daily backups</h3>
      <p className="rp-hint" style={{ margin: "0 0 8px" }}>Download saves that day's whole shop as one .json file. Restore brings it back.</p>
      {daysError ? (
        <p style={{ margin: "0 0 16px" }}><StatusBadge tone="warning">List unavailable</StatusBadge> <span className="rp-hint">{daysError}</span> <GhostButton size="sm" onClick={loadDays}>Try again</GhostButton></p>
      ) : days === null ? (
        <p className="rp-hint" style={{ margin: "0 0 16px" }}>Loading the daily backups…</p>
      ) : (
        <div style={{ margin: "0 0 16px" }}>
          <DataTable<BackupDay>
            caption="Daily backups"
            rows={days}
            rowKey={(r) => r.day}
            empty={<p className="rp-hint" style={{ margin: 0 }}>No backups yet. First one tonight, or back up now.</p>}
            columns={[
              { key: "day", header: "Day", lead: true, render: (r) => formatBackupDayLabel(r.day, r.createdAt) },
              { key: "status", header: "Status", render: (r) => { const v = describeBackupDay(r); return <><StatusBadge tone={v.tone}>{v.label}</StatusBadge>{v.detail ? <span className="rp-hint"> {v.detail}</span> : null}</>; } },
              {
                key: "actions",
                header: "Actions",
                render: (r) => r.downloadable ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <SecondaryButton size="sm" disabled={!!busy} aria-label={`Download the backup from ${r.day}`} onClick={() => downloadDay(r.day)}>
                      {busy === `day:${r.day}` ? "Downloading…" : "Download"}
                    </SecondaryButton>
                    <GhostButton size="sm" disabled={!!busy} aria-label={`Restore the backup from ${r.day}`} onClick={() => startRestoreFromDay(r)}>
                      {busy === `restore-load:${r.day}` ? "Loading…" : "Restore"}
                    </GhostButton>
                  </div>
                ) : <span className="rp-hint">—</span>,
              },
            ]}
          />
        </div>
      )}

      <h3 className="rp-label" style={{ margin: "0 0 8px" }}>Restore from a backup file</h3>
      <div
        onDragOver={(e) => { e.preventDefault(); if (!dragActive) setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDropFile}
        style={{
          border: `1.5px dashed ${dragActive ? "var(--rp-ink)" : "var(--rp-line-strong)"}`,
          background: dragActive ? "var(--rp-surface-alt)" : "transparent",
          borderRadius: 6,
          padding: "14px 16px",
          margin: "0 0 16px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <p style={{ margin: 0, fontWeight: 500 }}>Drop a downloaded backup .json file here</p>
          <p className="rp-hint" style={{ margin: "2px 0 0" }}>
            Overwrites backed-up documents and leaves newer ones untouched. Saves a safety backup first.
          </p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Choose a backup .json file to restore"
          style={{ display: "none" }}
          onChange={(e) => void handleRestoreFile(e.target.files?.[0])}
        />
        <SecondaryButton
          size="sm"
          disabled={!!busy}
          onClick={() => fileInputRef.current?.click()}
        >
          {busy === "parse-file" ? "Reading file…" : "Choose backup file"}
        </SecondaryButton>
      </div>
      {fileError && (
        <p style={{ margin: "-8px 0 16px" }}>
          <StatusBadge tone="danger">Invalid backup file</StatusBadge> <span className="rp-hint">{fileError}</span>
        </p>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <SecondaryButton size="sm" disabled={!!busy} onClick={() => run("books-csv", async () => {
          const books = await adminApi.getAllBooks();
          return books.length ? [`catalog-${today()}.csv`, catalogToCsv(books), "text/csv;charset=utf-8"] : null;
        })}>{busy === "books-csv" ? "Preparing…" : "Catalog (CSV)"}</SecondaryButton>
        <SecondaryButton size="sm" disabled={!!busy} onClick={() => run("books-json", async () => {
          const books = await adminApi.getAllBooks();
          return books.length ? [`catalog-${today()}.json`, JSON.stringify(books.map(({ _lastDoc, ...b }: any) => b), null, 2), "application/json"] : null;
        })}>{busy === "books-json" ? "Preparing…" : "Catalog (JSON)"}</SecondaryButton>
        <SecondaryButton size="sm" disabled={!!busy} onClick={() => run("customers", async () => {
          const rows = buildCustomers(await realOrders());
          return rows.length ? [`customers-${today()}.csv`, customersToCsv(rows), "text/csv;charset=utf-8"] : null;
        })}>{busy === "customers" ? "Preparing…" : "Customers (CSV)"}</SecondaryButton>
        <SecondaryButton size="sm" disabled={!!busy} onClick={() => run("orders", async () => {
          const orders = await realOrders();
          return orders.length ? [`orders-${today()}.csv`, exportOrdersCsv(orders, { paidOnly: false }), "text/csv;charset=utf-8"] : null;
        })}>{busy === "orders" ? "Preparing…" : "Orders (CSV)"}</SecondaryButton>
      </div>
      <p className="rp-hint" style={{ margin: "12px 0 0" }}>No test orders. Unpaid and cancelled included.</p>

      <Dialog
        open={!!restoreTarget}
        onClose={closeRestoreDialog}
        title="Restore shop from backup"
        description={restoreTarget ? restoreTarget.sourceLabel : undefined}
        size="md"
        footer={
          restoreState.phase === "done" ? (
            <>
              <SecondaryButton onClick={closeRestoreDialog}>Close</SecondaryButton>
              <PrimaryButton onClick={() => window.location.reload()}>Reload page</PrimaryButton>
            </>
          ) : restoreState.phase === "error" ? (
            <SecondaryButton onClick={closeRestoreDialog}>Close</SecondaryButton>
          ) : (
            <>
              <SecondaryButton disabled={isRunningRestore} onClick={closeRestoreDialog}>Cancel</SecondaryButton>
              <DestructiveButton
                disabled={isRunningRestore || confirmWord.trim() !== "RESTORE"}
                onClick={() => void runRestore()}
              >
                {isRunningRestore ? "Restoring…" : "Restore backup"}
              </DestructiveButton>
            </>
          )
        }
      >
        {restoreTarget && (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <StatusBadge tone={restoreTarget.backup.complete ? "success" : "warning"}>
                {restoreTarget.backup.complete ? "Complete backup" : "Incomplete backup"}
              </StatusBadge>
              <span className="rp-hint">
                {restoreTarget.backup.documents.length.toLocaleString()} documents
                {restoreTarget.backup.createdAt ? ` · Made ${new Date(restoreTarget.backup.createdAt).toLocaleString()}` : ""}
              </span>
            </div>

            {!restoreTarget.backup.complete && (
              <p className="rp-hint" style={{ margin: 0 }}>
                This backup is marked incomplete — some collections may be missing from it.
              </p>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {restoreTarget.backup.collections.map((c) => (
                <span key={c.name} className="rp-hint" style={{ border: "1px solid var(--rp-line)", borderRadius: 4, padding: "2px 8px" }}>
                  {c.name}: {c.count.toLocaleString()}
                </span>
              ))}
            </div>

            {restoreState.phase === "confirm" && (
              <>
                <p style={{ margin: 0 }}>
                  Restoring overwrites every backed-up document (books, settings, theme, orders, gift cards, and more)
                  and leaves newer documents untouched. A fresh safety backup of the current shop is saved first.
                </p>
                <TextField
                  label="Type RESTORE to confirm"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="RESTORE"
                  autoComplete="off"
                />
              </>
            )}

            {restoreState.phase === "running" && (
              <div>
                <p style={{ margin: "0 0 6px", fontWeight: 500 }}>{restoreState.status}</p>
                <p className="rp-hint" style={{ margin: 0 }}>Keep this tab open until the restore finishes.</p>
              </div>
            )}

            {restoreState.phase === "done" && (
              <div>
                <p style={{ margin: "0 0 6px" }}>
                  <StatusBadge tone="success">Restore finished</StatusBadge>{" "}
                  <span>Restored {restoreState.written.toLocaleString()} documents.</span>
                </p>
                <p className="rp-hint" style={{ margin: 0 }}>
                  Safety backup saved as <code>{restoreState.safetyBackupDay}</code>. Reload the page to see all restored settings and catalog data.
                </p>
              </div>
            )}

            {restoreState.phase === "error" && (
              <div>
                <p style={{ margin: "0 0 6px" }}>
                  <StatusBadge tone="danger">Restore failed</StatusBadge> <span>{restoreState.message}</span>
                </p>
                {restoreState.safetyBackupDay && (
                  <p className="rp-hint" style={{ margin: 0 }}>
                    Your pre-restore safety backup (<code>{restoreState.safetyBackupDay}</code>) is saved in Daily backups.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </Dialog>
    </SectionCard>
  );
}
