export const BACKUP_FORMAT = "lyricalmyrical-firestore-json/1";

export type BackupDocumentRow = {
  path: string;
  data: Record<string, unknown>;
};

export type BackupCollectionSummary = {
  name: string;
  count: number;
};

export type ParsedBackup = {
  createdAt: string;
  complete: boolean;
  documents: BackupDocumentRow[];
  collections: BackupCollectionSummary[];
  hasOrders: boolean;
};

export type ParseBackupResult =
  | { ok: true; backup: ParsedBackup }
  | { ok: false; error: string };

/** True when `path` is a valid Firestore document path (even number of non-empty segments >= 2). */
export function isValidDocPath(path: unknown): path is string {
  if (typeof path !== "string" || !path || path.startsWith("/") || path.endsWith("/")) return false;
  const parts = path.split("/");
  if (parts.length < 2 || parts.length % 2 !== 0) return false;
  return parts.every((seg) => seg.length > 0 && seg !== "." && seg !== "..");
}

function collectionBucketName(path: string): string {
  const parts = path.split("/");
  if (parts.length === 2) return parts[0];
  return `${parts[0]}/*/${parts[2]}`;
}

/** Parses and validates a downloaded `lyricalmyrical-backup-*.json` file. */
export function parseBackupFile(text: string): ParseBackupResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn't valid JSON." };
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "This file doesn't look like a Lyricalmyrical backup." };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.format !== BACKUP_FORMAT) {
    return { ok: false, error: "Unknown backup format. Please choose a lyricalmyrical-backup-*.json file." };
  }
  if (!Array.isArray(obj.documents)) {
    return { ok: false, error: "This backup file is missing its documents list." };
  }
  const rows: BackupDocumentRow[] = [];
  const counts = new Map<string, number>();
  let hasOrders = false;
  for (let i = 0; i < obj.documents.length; i++) {
    const item = obj.documents[i] as Record<string, unknown> | null;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: `Document entry #${i + 1} is invalid.` };
    }
    if (!isValidDocPath(item.path)) {
      return { ok: false, error: `Document entry #${i + 1} has an invalid path.` };
    }
    if (!item.data || typeof item.data !== "object" || Array.isArray(item.data)) {
      return { ok: false, error: `Document "${item.path}" has invalid data.` };
    }
    rows.push({ path: item.path, data: item.data as Record<string, unknown> });
    const col = collectionBucketName(item.path);
    counts.set(col, (counts.get(col) || 0) + 1);
    if (item.path.split("/")[0] === "orders") hasOrders = true;
  }
  const collections = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return {
    ok: true,
    backup: {
      createdAt: typeof obj.createdAt === "string" ? obj.createdAt : "",
      complete: obj.complete === true,
      documents: rows,
      collections,
      hasOrders,
    },
  };
}

/** Splits restore rows into batches bounded by both document count and serialized byte size. */
export function chunkRestoreRows(
  rows: BackupDocumentRow[],
  { maxDocs = 400, maxBytes = 450_000 }: { maxDocs?: number; maxBytes?: number } = {},
): BackupDocumentRow[][] {
  if (!rows.length) return [];
  const chunks: BackupDocumentRow[][] = [];
  let current: BackupDocumentRow[] = [];
  let currentBytes = 2; // []
  for (const row of rows) {
    const rowBytes = JSON.stringify(row).length + 1;
    if (current.length > 0 && (current.length >= maxDocs || currentBytes + rowBytes > maxBytes)) {
      chunks.push(current);
      current = [];
      currentBytes = 2;
    }
    current.push(row);
    currentBytes += rowBytes;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

/** Formats a backup folder id (`YYYY-MM-DD` or `YYYY-MM-DD-pre-restore-HHMMSS`) for the Daily backups table. */
export function formatBackupDayLabel(day: string, createdAt?: string): string {
  const preRestoreMatch = /^(\d{4}-\d{2}-\d{2})-pre-restore-(\d{6})$/.exec(day);
  if (preRestoreMatch) {
    const datePart = new Date(`${preRestoreMatch[1]}T12:00:00Z`).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    const timePart = createdAt && Number.isFinite(Date.parse(createdAt))
      ? new Date(createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
      : `${preRestoreMatch[2].slice(0, 2)}:${preRestoreMatch[2].slice(2, 4)} UTC`;
    return `${datePart}, ${timePart} (before restore)`;
  }
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
