import { apiRequest } from "@/api/client";

import type { ImportedDocument } from "./device-library";
import type { QueueSyncResult } from "./device-backup-api";

export interface DeviceBackupDashboard {
  paused: boolean;
  totalAssets: number;
  uploadedAssets: number;
  uploadedBytes: string;
  inProgressAssets: number;
  failedAssets?: number;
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

function nativeOnly(): never {
  throw new Error("Device-library backup is available only in the iOS and Android apps.");
}

export function getDeviceBackupDashboard(): Promise<DeviceBackupDashboard> {
  return apiRequest<DeviceBackupDashboard>("/files/device-backups/dashboard");
}

export function getDeviceBackupSettings(): Promise<DeviceBackupSettings> {
  return apiRequest<DeviceBackupSettings>("/files/device-backups/settings");
}

export function setDeviceBackupPaused(paused: boolean): Promise<DeviceBackupSettings> {
  return apiRequest<DeviceBackupSettings>("/files/device-backups/settings", {
    method: "PATCH",
    body: JSON.stringify({ paused }),
  });
}

export function getDeviceBackupHistory(
  limit = 25,
  cursor?: string,
): Promise<DeviceBackupHistoryPage> {
  const search = new URLSearchParams({ limit: String(Math.max(1, Math.min(limit, 100))) });
  if (cursor) search.set("cursor", cursor);
  return apiRequest<DeviceBackupHistoryPage>(`/files/device-backups/history?${search.toString()}`);
}

export async function getLocalDeviceBackupSummary() {
  return { queued: 0, uploading: 0, failed: 0, completed: 0 };
}

export async function enqueueImportedDocuments(
  _userId: string,
  _documents: ImportedDocument[],
): Promise<number> {
  return nativeOnly();
}

export async function reconcileDeviceBackupQueue(_userId: string): Promise<void> {
  return nativeOnly();
}

export async function scanAndQueueDeviceMedia(
  _userId: string,
  _options?: { maxAssets?: number; startFromBeginning?: boolean; modifiedSince?: number },
): Promise<never> {
  return nativeOnly();
}

export async function uploadQueuedDeviceBackupAssets(
  _userId: string,
  _maxItems?: number,
): Promise<QueueSyncResult> {
  return nativeOnly();
}

export async function retryFailedDeviceBackupAssets(_userId: string): Promise<number> {
  return nativeOnly();
}
