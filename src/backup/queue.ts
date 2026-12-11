import * as SQLite from "expo-sqlite";

export type BackupAssetKind = "photo" | "video" | "document";
export type BackupQueueStatus = "queued" | "uploading" | "failed" | "completed";

export interface DeviceBackupQueueItem {
  id: number;
  userId: string;
  deviceId: string;
  assetId: string;
  kind: BackupAssetKind;
  uri: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sourceModifiedAt: string | null;
  metadataJson: string;
  status: BackupQueueStatus;
  attempts: number;
  bytesSent: number;
  remoteFileId: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceBackupPreferences {
  automaticEnabled: boolean;
  wifiOnly: boolean;
  requireCharging: boolean;
  scanOffset: number;
}

export type NewDeviceBackupQueueItem = Omit<
  DeviceBackupQueueItem,
  "id" | "status" | "attempts" | "bytesSent" | "remoteFileId" | "lastError" | "createdAt" | "updatedAt"
>;

const database = SQLite.openDatabaseAsync("imara-mobile.db");
let initialization: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!initialization) {
    initialization = database.then(async (db) => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS device_backup_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL,
          device_id TEXT NOT NULL,
          asset_id TEXT NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('photo', 'video', 'document')),
          uri TEXT,
          file_name TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
          source_modified_at TEXT,
          metadata_json TEXT NOT NULL DEFAULT '{}',
          status TEXT NOT NULL DEFAULT 'queued'
            CHECK (status IN ('queued', 'uploading', 'failed', 'completed')),
          attempts INTEGER NOT NULL DEFAULT 0,
          bytes_sent INTEGER NOT NULL DEFAULT 0,
          remote_file_id TEXT,
          last_error TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (user_id, device_id, asset_id)
        );
        CREATE INDEX IF NOT EXISTS device_backup_queue_user_status_created_idx
          ON device_backup_queue (user_id, status, created_at);
        CREATE TABLE IF NOT EXISTS device_backup_preferences (
          user_id TEXT PRIMARY KEY,
          automatic_enabled INTEGER NOT NULL DEFAULT 0,
          wifi_only INTEGER NOT NULL DEFAULT 0,
          require_charging INTEGER NOT NULL DEFAULT 0,
          scan_offset INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );
      `);
      return db;
    });
  }
  return initialization;
}

export async function getDeviceBackupPreferences(userId: string): Promise<DeviceBackupPreferences> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    automaticEnabled: number;
    wifiOnly: number;
    requireCharging: number;
    scanOffset: number;
  }>(
    `SELECT
      automatic_enabled AS automaticEnabled,
      wifi_only AS wifiOnly,
      require_charging AS requireCharging,
      scan_offset AS scanOffset
     FROM device_backup_preferences WHERE user_id = ?`,
    userId,
  );
  return {
    automaticEnabled: row?.automaticEnabled === 1,
    wifiOnly: row?.wifiOnly === 1,
    requireCharging: row?.requireCharging === 1,
    scanOffset: row?.scanOffset ?? 0,
  };
}

export async function updateDeviceBackupPreferences(
  userId: string,
  updates: Partial<DeviceBackupPreferences>,
): Promise<DeviceBackupPreferences> {
  const db = await getDatabase();
  if (updates.scanOffset !== undefined && (!Number.isSafeInteger(updates.scanOffset) || updates.scanOffset < 0)) {
    throw new RangeError("The device backup scan cursor must be a non-negative integer.");
  }
  const columns = {
    automaticEnabled: "automatic_enabled",
    wifiOnly: "wifi_only",
    requireCharging: "require_charging",
    scanOffset: "scan_offset",
  } as const;
  const entries = (Object.keys(columns) as (keyof DeviceBackupPreferences)[])
    .filter((key) => updates[key] !== undefined);
  if (!entries.length) return getDeviceBackupPreferences(userId);

  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR IGNORE INTO device_backup_preferences (
      user_id, automatic_enabled, wifi_only, require_charging, scan_offset, updated_at
    ) VALUES (?, 0, 0, 0, 0, ?)`,
    userId,
    now,
  );
  await db.runAsync(
    `UPDATE device_backup_preferences
     SET ${entries.map((key) => `${columns[key]} = ?`).join(", ")}, updated_at = ?
     WHERE user_id = ?`,
    ...entries.map((key) => {
      const value = updates[key];
      return typeof value === "boolean" ? (value ? 1 : 0) : value ?? 0;
    }),
    now,
    userId,
  );
  return getDeviceBackupPreferences(userId);
}

const queueSelect = `
  SELECT
    id,
    user_id AS userId,
    device_id AS deviceId,
    asset_id AS assetId,
    kind,
    uri,
    file_name AS fileName,
    mime_type AS mimeType,
    size_bytes AS sizeBytes,
    source_modified_at AS sourceModifiedAt,
    metadata_json AS metadataJson,
    status,
    attempts,
    bytes_sent AS bytesSent,
    remote_file_id AS remoteFileId,
    last_error AS lastError,
    created_at AS createdAt,
    updated_at AS updatedAt
  FROM device_backup_queue
`;

export async function enqueueDeviceBackupAsset(
  asset: NewDeviceBackupQueueItem,
): Promise<DeviceBackupQueueItem> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO device_backup_queue (
      user_id, device_id, asset_id, kind, uri, file_name, mime_type,
      size_bytes, source_modified_at, metadata_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id, device_id, asset_id) DO UPDATE SET
      kind = excluded.kind,
      uri = excluded.uri,
      file_name = excluded.file_name,
      mime_type = excluded.mime_type,
      size_bytes = excluded.size_bytes,
      metadata_json = excluded.metadata_json,
      status = CASE
        WHEN device_backup_queue.source_modified_at IS NOT excluded.source_modified_at
          OR device_backup_queue.size_bytes IS NOT excluded.size_bytes
          OR device_backup_queue.file_name IS NOT excluded.file_name
          OR device_backup_queue.mime_type IS NOT excluded.mime_type
          THEN 'queued'
        ELSE device_backup_queue.status
      END,
      attempts = CASE
        WHEN device_backup_queue.source_modified_at IS NOT excluded.source_modified_at
          OR device_backup_queue.size_bytes IS NOT excluded.size_bytes
          OR device_backup_queue.file_name IS NOT excluded.file_name
          OR device_backup_queue.mime_type IS NOT excluded.mime_type
          THEN 0
        ELSE device_backup_queue.attempts
      END,
      bytes_sent = CASE
        WHEN device_backup_queue.source_modified_at IS NOT excluded.source_modified_at
          OR device_backup_queue.size_bytes IS NOT excluded.size_bytes
          OR device_backup_queue.file_name IS NOT excluded.file_name
          OR device_backup_queue.mime_type IS NOT excluded.mime_type
          THEN 0
        ELSE device_backup_queue.bytes_sent
      END,
      remote_file_id = CASE
        WHEN device_backup_queue.source_modified_at IS NOT excluded.source_modified_at
          OR device_backup_queue.size_bytes IS NOT excluded.size_bytes
          OR device_backup_queue.file_name IS NOT excluded.file_name
          OR device_backup_queue.mime_type IS NOT excluded.mime_type
          THEN NULL
        ELSE device_backup_queue.remote_file_id
      END,
      last_error = CASE
        WHEN device_backup_queue.source_modified_at IS NOT excluded.source_modified_at
          OR device_backup_queue.size_bytes IS NOT excluded.size_bytes
          OR device_backup_queue.file_name IS NOT excluded.file_name
          OR device_backup_queue.mime_type IS NOT excluded.mime_type
          THEN NULL
        ELSE device_backup_queue.last_error
      END,
      source_modified_at = excluded.source_modified_at,
      updated_at = excluded.updated_at`,
    asset.userId,
    asset.deviceId,
    asset.assetId,
    asset.kind,
    asset.uri,
    asset.fileName,
    asset.mimeType,
    asset.sizeBytes,
    asset.sourceModifiedAt,
    asset.metadataJson,
    now,
    now,
  );
  const item = await db.getFirstAsync<DeviceBackupQueueItem>(
    `${queueSelect} WHERE user_id = ? AND device_id = ? AND asset_id = ?`,
    asset.userId,
    asset.deviceId,
    asset.assetId,
  );
  if (!item) throw new Error("The device backup item could not be saved.");
  return item;
}

export async function listDeviceBackupQueue(
  userId: string,
  statuses?: BackupQueueStatus[],
  limit = 100,
  afterId = 0,
): Promise<DeviceBackupQueueItem[]> {
  const pageSize = Math.max(1, Math.min(Math.floor(limit), 200));
  const cursorId = Math.max(0, Math.floor(afterId));
  const db = await getDatabase();
  if (statuses?.length) {
    const placeholders = statuses.map(() => "?").join(", ");
    return db.getAllAsync<DeviceBackupQueueItem>(
      `${queueSelect} WHERE user_id = ? AND status IN (${placeholders}) AND id > ? ORDER BY id ASC LIMIT ?`,
      userId,
      ...statuses,
      cursorId,
      pageSize,
    );
  }
  return db.getAllAsync<DeviceBackupQueueItem>(
    `${queueSelect} WHERE user_id = ? AND id > ? ORDER BY id ASC LIMIT ?`,
    userId,
    cursorId,
    pageSize,
  );
}

export async function claimNextDeviceBackupAsset(
  userId: string,
): Promise<DeviceBackupQueueItem | null> {
  const db = await getDatabase();
  let claimed: DeviceBackupQueueItem | null = null;
  await db.withTransactionAsync(async () => {
    const candidate = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM device_backup_queue
       WHERE user_id = ? AND status = 'queued'
       ORDER BY created_at ASC, id ASC LIMIT 1`,
      userId,
    );
    if (!candidate) return;
    const result = await db.runAsync(
      `UPDATE device_backup_queue
       SET status = 'uploading', attempts = attempts + 1, bytes_sent = 0,
           last_error = NULL, updated_at = ?
       WHERE id = ? AND user_id = ? AND status = 'queued'`,
      new Date().toISOString(),
      candidate.id,
      userId,
    );
    if (result.changes !== 1) return;
    claimed = await db.getFirstAsync<DeviceBackupQueueItem>(
      `${queueSelect} WHERE id = ? AND user_id = ?`,
      candidate.id,
      userId,
    );
  });
  return claimed;
}

export async function markDeviceBackupAssetReconciled(
  id: number,
  userId: string,
  remoteFileId: string,
): Promise<void> {
  if (!remoteFileId) throw new Error("A stored file ID is required to reconcile a backup.");
  const db = await getDatabase();
  const updated = await db.runAsync(
    `UPDATE device_backup_queue
     SET status = 'completed', bytes_sent = size_bytes, remote_file_id = ?,
         last_error = NULL, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    remoteFileId,
    new Date().toISOString(),
    id,
    userId,
  );
  if (updated.changes !== 1) throw new Error("The backup item could not be reconciled.");
}

export async function updateDeviceBackupProgress(
  id: number,
  userId: string,
  bytesSent: number,
): Promise<void> {
  if (!Number.isSafeInteger(bytesSent) || bytesSent < 0) {
    throw new RangeError("Upload progress must be a non-negative integer.");
  }
  const db = await getDatabase();
  const updated = await db.runAsync(
    `UPDATE device_backup_queue
     SET bytes_sent = MIN(?, size_bytes), updated_at = ?
     WHERE id = ? AND user_id = ? AND status = 'uploading'`,
    bytesSent,
    new Date().toISOString(),
    id,
    userId,
  );
  if (updated.changes !== 1) throw new Error("The active backup upload was not found.");
}

export async function completeDeviceBackupAsset(
  id: number,
  userId: string,
  remoteFileId: string,
): Promise<void> {
  if (!remoteFileId) throw new Error("A stored file ID is required to complete a backup.");
  const db = await getDatabase();
  const updated = await db.runAsync(
    `UPDATE device_backup_queue
     SET status = 'completed', bytes_sent = size_bytes, remote_file_id = ?,
         last_error = NULL, updated_at = ?
     WHERE id = ? AND user_id = ? AND status = 'uploading'`,
    remoteFileId,
    new Date().toISOString(),
    id,
    userId,
  );
  if (updated.changes !== 1) throw new Error("The active backup upload was not found.");
}

export async function failDeviceBackupAsset(
  id: number,
  userId: string,
  error: string,
): Promise<void> {
  const message = error.trim().slice(0, 400) || "The upload failed.";
  const db = await getDatabase();
  const updated = await db.runAsync(
    `UPDATE device_backup_queue
     SET status = 'failed', last_error = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND status = 'uploading'`,
    message,
    new Date().toISOString(),
    id,
    userId,
  );
  if (updated.changes !== 1) throw new Error("The active backup upload was not found.");
}

export async function releaseDeviceBackupAssetForRetry(
  id: number,
  userId: string,
  reason: string,
): Promise<void> {
  const message = reason.trim().slice(0, 400) || "The upload was deferred.";
  const db = await getDatabase();
  const updated = await db.runAsync(
    `UPDATE device_backup_queue
     SET status = 'queued', bytes_sent = 0, last_error = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND status = 'uploading'`,
    message,
    new Date().toISOString(),
    id,
    userId,
  );
  if (updated.changes !== 1) throw new Error("The active backup upload was not found.");
}

export async function retryDeviceBackupAsset(id: number, userId: string): Promise<void> {
  const db = await getDatabase();
  const updated = await db.runAsync(
    `UPDATE device_backup_queue
     SET status = 'queued', attempts = 0, bytes_sent = 0, last_error = NULL, updated_at = ?
     WHERE id = ? AND user_id = ? AND status = 'failed'`,
    new Date().toISOString(),
    id,
    userId,
  );
  if (updated.changes !== 1) throw new Error("Only failed backup uploads can be retried.");
}

export async function requeueConfirmedMissingDeviceBackupAssets(
  userId: string,
  assetIds: string[],
  staleBefore: string,
): Promise<void> {
  if (!assetIds.length) return;
  const db = await getDatabase();
  const placeholders = assetIds.map(() => "?").join(", ");
  await db.runAsync(
    `UPDATE device_backup_queue
     SET status = 'queued', bytes_sent = 0, updated_at = ?
     WHERE user_id = ? AND status = 'uploading' AND updated_at < ? AND asset_id IN (${placeholders})`,
    new Date().toISOString(),
    userId,
    staleBefore,
    ...assetIds,
  );
}

export async function getDeviceBackupQueueSummary(userId: string): Promise<{
  queued: number;
  uploading: number;
  failed: number;
  completed: number;
}> {
  const db = await getDatabase();
  const counts = await db.getFirstAsync<{
    queued: number;
    uploading: number;
    failed: number;
    completed: number;
  }>(
    `SELECT
      SUM(CASE WHEN status = 'queued' THEN 1 ELSE 0 END) AS queued,
      SUM(CASE WHEN status = 'uploading' THEN 1 ELSE 0 END) AS uploading,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
     FROM device_backup_queue WHERE user_id = ?`,
    userId,
  );
  return {
    queued: counts?.queued ?? 0,
    uploading: counts?.uploading ?? 0,
    failed: counts?.failed ?? 0,
    completed: counts?.completed ?? 0,
  };
}
