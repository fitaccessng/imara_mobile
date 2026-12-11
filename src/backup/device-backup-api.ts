import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import * as Sentry from "@sentry/react-native";
import ReactNativeBlobUtil from "react-native-blob-util";

import { ApiError, apiRequest, uploadFileWithProgress } from "@/api/client";

import {
  enumerateDeviceMedia,
  getOriginalLocalUri,
  type DeviceMediaAsset,
  type ImportedDocument,
} from "./device-library";
import {
  claimNextDeviceBackupAsset,
  completeDeviceBackupAsset,
  enqueueDeviceBackupAsset,
  failDeviceBackupAsset,
  getDeviceBackupQueueSummary,
  getDeviceBackupPreferences,
  listDeviceBackupQueue,
  markDeviceBackupAssetReconciled,
  requeueConfirmedMissingDeviceBackupAssets,
  releaseDeviceBackupAssetForRetry,
  retryDeviceBackupAsset,
  type BackupQueueStatus,
  updateDeviceBackupPreferences,
  updateDeviceBackupProgress,
  type BackupAssetKind,
  type DeviceBackupQueueItem,
} from "./queue";

const DEVICE_ID_KEY = "imara.device-backup.device-id.v1";
const BACKUP_PATH = "/files/device-backups";
const STALE_UPLOAD_AFTER_MS = 60 * 60 * 1000;
const MAX_ASSET_BYTES = 500 * 1024 * 1024;
let deviceIdPromise: Promise<string> | null = null;

export type BackupPlatform = "ANDROID" | "IOS";
export type BackupAssetCategory = "PHOTO" | "VIDEO" | "DOCUMENT";

export interface DeviceBackupDashboard {
  paused: boolean;
  totalAssets: number;
  uploadedAssets: number;
  uploadedBytes: string;
  inProgressAssets: number;
  lastBackupAt: string | null;
}

export interface DeviceBackupSettings {
  paused: boolean;
  updatedAt: string | null;
}

export interface DeviceBackupHistoryItem {
  id: string;
  sourceAssetId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: string;
  status: string;
  progressPercent: number;
  storedFileId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceBackupHistoryPage {
  items: DeviceBackupHistoryItem[];
  nextCursor: string | null;
}

interface BackupAssetDescriptor {
  sourceAssetId: string;
  sha256: string;
  originalName: string;
  mimeType: string;
  sizeBytes: string;
  category: BackupAssetCategory;
  metadata: string;
}

interface ReconcileResponse {
  assets: Array<{
    sourceAssetId: string;
    uploaded: boolean;
    progressPercent: number;
    storedFileId: string | null;
  }>;
}

interface StoredFileResponse {
  id: string;
}

export interface QueueSyncResult {
  uploaded: number;
  failed: number;
  rateLimited?: boolean;
}

function categoryForAsset(kind: BackupAssetKind): BackupAssetCategory {
  switch (kind) {
    case "photo":
      return "PHOTO";
    case "video":
      return "VIDEO";
    case "document":
      return "DOCUMENT";
  }
}

export interface EnqueueResult {
  enqueued: number;
  unavailable: number;
}

export interface MediaScanResult extends EnqueueResult {
  scanned: number;
  nextOffset: number;
}

export function getBackupPlatform(): BackupPlatform {
  if (Platform.OS === "android") return "ANDROID";
  if (Platform.OS === "ios") return "IOS";
  throw new Error("Device backup is available only in the iOS and Android apps.");
}

export async function getDeviceBackupId(): Promise<string> {
  if (!deviceIdPromise) {
    deviceIdPromise = (async () => {
      const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY);
      if (existing) return existing;
      const deviceId = Crypto.randomUUID();
      await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId);
      return deviceId;
    })();
  }
  try {
    return await deviceIdPromise;
  } catch (error) {
    deviceIdPromise = null;
    throw error;
  }
}

export async function enqueueMediaAssets(
  userId: string,
  assets: DeviceMediaAsset[],
): Promise<EnqueueResult> {
  const deviceId = await getDeviceBackupId();
  let enqueued = 0;
  let unavailable = 0;
  for (const asset of assets) {
    const uri = await getOriginalLocalUri(asset.id);
    if (!uri) {
      unavailable += 1;
      continue;
    }
    const sizeBytes = asset.size ?? new File(uri).size;
    if (!sizeBytes || sizeBytes < 1 || sizeBytes > MAX_ASSET_BYTES) {
      unavailable += 1;
      continue;
    }
    const kind = asset.mediaType;
    await enqueueDeviceBackupAsset({
      userId,
      deviceId,
      assetId: asset.id,
      kind,
      uri,
      fileName: asset.filename || `device-${kind}-${asset.id}`,
      mimeType: inferBackupMimeType(asset.filename, kind),
      sizeBytes: Math.floor(sizeBytes),
      sourceModifiedAt: asset.modificationTime === null
        ? null
        : new Date(asset.modificationTime).toISOString(),
      metadataJson: JSON.stringify({
        width: asset.width,
        height: asset.height,
        creationTime: asset.creationTime,
        modificationTime: asset.modificationTime,
      }),
    });
    enqueued += 1;
  }
  return { enqueued, unavailable };
}

export async function scanAndQueueDeviceMedia(
  userId: string,
  options: { maxAssets?: number; startFromBeginning?: boolean; modifiedSince?: number } = {},
): Promise<MediaScanResult> {
  const maxAssets = options.maxAssets === undefined
    ? Number.POSITIVE_INFINITY
    : Math.max(1, Math.floor(options.maxAssets));
  const preferences = await getDeviceBackupPreferences(userId);
  let offset = options.startFromBeginning || options.modifiedSince !== undefined
    ? 0
    : preferences.scanOffset;
  let scanned = 0;
  let enqueued = 0;
  let unavailable = 0;

  while (scanned < maxAssets) {
    const limit = Math.min(50, maxAssets - scanned);
    const page = await enumerateDeviceMedia({
      cursor: {
        offset,
        ...(options.modifiedSince === undefined ? {} : { modifiedSince: options.modifiedSince }),
      },
      limit,
    });
    const result = await enqueueMediaAssets(userId, page.assets);
    scanned += page.assets.length;
    enqueued += result.enqueued;
    unavailable += result.unavailable;

    offset = page.nextCursor?.offset ?? 0;
    if (options.modifiedSince === undefined) {
      await updateDeviceBackupPreferences(userId, { scanOffset: offset });
    }
    if (!page.nextCursor || !page.assets.length) break;
  }

  return { scanned, enqueued, unavailable, nextOffset: offset };
}

export async function enqueueImportedDocuments(
  userId: string,
  documents: ImportedDocument[],
): Promise<number> {
  const deviceId = await getDeviceBackupId();
  const prepared = await Promise.all(documents.map(async (document) => {
    const stableId = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      document.uri,
    );
    const sizeBytes = document.size ?? new File(document.uri).size;
    if (!sizeBytes || sizeBytes < 1 || sizeBytes > MAX_ASSET_BYTES) {
      throw new Error(`The imported document "${document.name}" is empty, unavailable, or exceeds the 500 MiB upload limit.`);
    }
    return { document, stableId, sizeBytes: Math.floor(sizeBytes) };
  }));
  for (const { document, stableId, sizeBytes } of prepared) {
    await enqueueDeviceBackupAsset({
      userId,
      deviceId,
      assetId: `document:${stableId}`,
      kind: "document",
      uri: document.uri,
      fileName: document.name,
      mimeType: document.mimeType || "application/octet-stream",
      sizeBytes,
      sourceModifiedAt: document.modificationTime === null
        ? null
        : new Date(document.modificationTime).toISOString(),
      metadataJson: JSON.stringify({ importedDocument: true }),
    });
  }
  return documents.length;
}

export async function getDeviceBackupDashboard(): Promise<DeviceBackupDashboard> {
  return apiRequest<DeviceBackupDashboard>(`${BACKUP_PATH}/dashboard`);
}

export async function getDeviceBackupSettings(): Promise<DeviceBackupSettings> {
  return apiRequest<DeviceBackupSettings>(`${BACKUP_PATH}/settings`);
}

export async function setDeviceBackupPaused(paused: boolean): Promise<DeviceBackupSettings> {
  return apiRequest<DeviceBackupSettings>(`${BACKUP_PATH}/settings`, {
    method: "PATCH",
    body: JSON.stringify({ paused }),
  });
}

export async function getDeviceBackupHistory(
  limit = 25,
  cursor?: string,
): Promise<DeviceBackupHistoryPage> {
  const search = new URLSearchParams({ limit: String(Math.max(1, Math.min(limit, 100))) });
  if (cursor) search.set("cursor", cursor);
  return apiRequest<DeviceBackupHistoryPage>(`${BACKUP_PATH}/history?${search.toString()}`);
}

async function buildDescriptor(item: DeviceBackupQueueItem): Promise<BackupAssetDescriptor> {
  if (!item.uri) throw new Error("The original device file is no longer available.");
  if (!Number.isSafeInteger(item.sizeBytes) || item.sizeBytes <= 0) {
    throw new Error("The device file has an invalid size.");
  }
  if (item.sizeBytes > MAX_ASSET_BYTES) {
    throw new Error("The device file exceeds the 500 MiB upload limit.");
  }

  const source = new File(item.uri);
  const temporary = new File(Paths.cache, `imara-backup-hash-${Crypto.randomUUID()}`);
  try {
    await source.copy(temporary);
    const localPath = decodeURIComponent(temporary.uri.replace(/^file:\/\//, ""));
    const sha256 = await ReactNativeBlobUtil.fs.hash(localPath, "sha256");
    const metadata = JSON.parse(item.metadataJson) as unknown;
    if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) {
      throw new Error("The device file metadata is invalid.");
    }
    const sourceAssetId = `asset-v1:${await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      JSON.stringify({
        assetId: item.assetId,
        sourceModifiedAt: item.sourceModifiedAt,
        sha256,
        originalName: item.fileName,
        mimeType: item.mimeType,
      }),
    )}`;

    return {
      sourceAssetId,
      sha256,
      originalName: item.fileName,
      mimeType: item.mimeType,
      sizeBytes: String(item.sizeBytes),
      category: categoryForAsset(item.kind),
      metadata: JSON.stringify({
        ...metadata,
        deviceAssetId: item.assetId,
        sourceModifiedAt: item.sourceModifiedAt,
      }),
    };
  } finally {
    if (temporary.exists) await temporary.delete();
  }
}

async function reconcileBatch(
  deviceId: string,
  platform: BackupPlatform,
  items: DeviceBackupQueueItem[],
): Promise<void> {
  if (!items.length) return;
  const descriptors = await Promise.all(items.map(buildDescriptor));
  const response = await apiRequest<ReconcileResponse>(`${BACKUP_PATH}/reconcile`, {
    method: "POST",
    body: JSON.stringify({
      deviceId,
      platform,
      assets: descriptors,
    }),
  });
  const resultBySourceId = new Map(response.assets.map((result) => [result.sourceAssetId, result]));
  const userId = items[0].userId;
  const missingInProgress: string[] = [];

  for (const [index, item] of items.entries()) {
    const descriptor = descriptors[index];
    const result = resultBySourceId.get(descriptor.sourceAssetId);
    if (!result) throw new Error(`The server did not reconcile device asset ${item.fileName}.`);
    if (result.uploaded) {
      if (!result.storedFileId) {
        throw new Error(`The server confirmed ${item.fileName} but did not return its stored file ID.`);
      }
      await markDeviceBackupAssetReconciled(item.id, userId, result.storedFileId);
    } else if (item.status === "uploading") {
      missingInProgress.push(item.assetId);
    }
  }

  if (missingInProgress.length) {
    await requeueConfirmedMissingDeviceBackupAssets(
      userId,
      missingInProgress,
      new Date(Date.now() - STALE_UPLOAD_AFTER_MS).toISOString(),
    );
  }
}

export async function reconcileDeviceBackupQueue(
  userId: string,
  maxItems = Number.POSITIVE_INFINITY,
): Promise<void> {
  const deviceId = await getDeviceBackupId();
  const platform = getBackupPlatform();
  let afterId = 0;
  let processed = 0;

  while (processed < maxItems) {
    const limit = Math.min(200, maxItems - processed);
    const items = await listDeviceBackupQueue(userId, ["queued", "uploading"], limit, afterId);
    if (!items.length) return;
    afterId = items[items.length - 1].id;
    await reconcileBatch(deviceId, platform, items);
    processed += items.length;
  }
}

async function reportUploadProgress(
  id: number,
  userId: string,
  bytesSent: number,
  descriptor: BackupAssetDescriptor,
  deviceId: string,
  platform: BackupPlatform,
  progressPercent: number,
): Promise<void> {
  await updateDeviceBackupProgress(id, userId, bytesSent);
  await apiRequest(`${BACKUP_PATH}/progress`, {
    method: "POST",
    body: JSON.stringify({
      deviceId,
      platform,
      ...descriptor,
      progressPercent,
    }),
  });
}

async function reportUploadFailure(
  deviceId: string,
  platform: BackupPlatform,
  sourceAssetId: string,
): Promise<void> {
  await apiRequest(`${BACKUP_PATH}/failures`, {
    method: "POST",
    body: JSON.stringify({ deviceId, platform, sourceAssetId }),
  });
}

export async function uploadQueuedDeviceBackupAssets(
  userId: string,
  maxItems = Number.POSITIVE_INFINITY,
): Promise<QueueSyncResult> {
  let uploaded = 0;
  let failed = 0;
  const deviceId = await getDeviceBackupId();
  const platform = getBackupPlatform();

  while (uploaded + failed < maxItems) {
    const item = await claimNextDeviceBackupAsset(userId);
    if (!item) return { uploaded, failed };

    let descriptor: BackupAssetDescriptor | null = null;
    try {
      if (!item.uri) throw new Error("The original device file is no longer available.");
      const assetDescriptor = await buildDescriptor(item);
      descriptor = assetDescriptor;
      let progressWrite = Promise.resolve();
      let progressError: unknown = null;
      let lastProgressAt = 0;
      const response = await uploadFileWithProgress<StoredFileResponse>(
        `${BACKUP_PATH}/assets`,
        item.uri,
        {
          mimeType: item.mimeType,
          parameters: {
            deviceId,
            platform,
            ...assetDescriptor,
          },
          onProgress: (progress) => {
            const now = Date.now();
            if (now - lastProgressAt < 3000 && progress.bytesSent < progress.totalBytes) {
              return;
            }
            lastProgressAt = now;
            const progressPercent = progress.totalBytes > 0
              ? Math.min(99, Math.floor((progress.bytesSent / progress.totalBytes) * 100))
              : 0;
            progressWrite = progressWrite.then(() =>
              reportUploadProgress(
                item.id,
                userId,
                Math.floor(progress.bytesSent),
                assetDescriptor,
                deviceId,
                platform,
                progressPercent,
              ),
            ).catch((error: unknown) => {
              progressError ??= error;
            });
          },
        },
      );
      await progressWrite;
      if (progressError) Sentry.captureException(progressError);
      await completeDeviceBackupAsset(item.id, userId, response.id);
      uploaded += 1;
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        await releaseDeviceBackupAssetForRetry(
          item.id,
          userId,
          "The server is limiting backup requests. This item remains queued.",
        );
        return { uploaded, failed, rateLimited: true };
      }
      if (descriptor) {
        try {
          await reportUploadFailure(deviceId, platform, descriptor.sourceAssetId);
        } catch (reportError) {
          Sentry.captureException(reportError);
        }
      }
      await failDeviceBackupAsset(
        item.id,
        userId,
        error instanceof Error ? error.message : "The device file upload failed.",
      );
      failed += 1;
    }
  }
  return { uploaded, failed };
}

export async function retryFailedDeviceBackupAssets(userId: string): Promise<number> {
  let afterId = 0;
  let retried = 0;
  const statuses: BackupQueueStatus[] = ["failed"];
  while (true) {
    const items = await listDeviceBackupQueue(userId, statuses, 200, afterId);
    if (!items.length) return retried;
    afterId = items[items.length - 1].id;
    for (const item of items) {
      await retryDeviceBackupAsset(item.id, userId);
      retried += 1;
    }
  }
}

export async function getLocalDeviceBackupSummary(userId: string) {
  return getDeviceBackupQueueSummary(userId);
}

export function inferBackupMimeType(fileName: string, kind: BackupAssetKind): string {
  const extension = fileName.split(".").pop()?.toLowerCase();
  const knownTypes: Record<string, string> = {
    avi: "video/x-msvideo",
    bmp: "image/bmp",
    dng: "image/x-adobe-dng",
    gif: "image/gif",
    heic: "image/heic",
    heif: "image/heif",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    mkv: "video/x-matroska",
    m4v: "video/x-m4v",
    mov: "video/quicktime",
    mp4: "video/mp4",
    "3gp": "video/3gpp",
    png: "image/png",
    tif: "image/tiff",
    tiff: "image/tiff",
    webm: "video/webm",
    webp: "image/webp",
  };
  return knownTypes[extension ?? ""] ?? (kind === "video" ? "video/mp4" : "application/octet-stream");
}
