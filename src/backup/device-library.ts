/**
 * Foreground-only device acquisition. This module does not schedule background work
 * or rely on iOS Photos background APIs.
 */
import { Directory, File, Paths } from "expo-file-system";
import {
  Asset,
  AssetField,
  AssetUriVersion,
  MediaType,
  Query,
  addListener,
  getPermissionsAsync,
  presentPermissionsPicker,
  requestPermissionsAsync,
} from "expo-media-library";
import type { PermissionResponse } from "expo-media-library";
import { Platform } from "react-native";

export type DeviceMediaType = "photo" | "video";
export type MediaAccessLevel = "full" | "limited" | "none";

export interface MediaLibraryAccess {
  granted: boolean;
  access: MediaAccessLevel;
  canAskAgain: boolean;
  expires: PermissionResponse["expires"];
  requestedMediaTypes: DeviceMediaType[];
}

export interface DeviceMediaAsset {
  /** Stable MediaStore content URI or PhotoKit local identifier. */
  id: string;
  filename: string;
  mediaType: DeviceMediaType;
  creationTime: number | null;
  modificationTime: number | null;
  size: number | null;
  width: number | null;
  height: number | null;
}

export interface MediaPageCursor {
  /** Offset cursor; keep it with the associated modifiedSince value. */
  offset: number;
  modifiedSince?: number;
}

export interface EnumerateMediaOptions {
  limit?: number;
  cursor?: MediaPageCursor;
  /** Unix epoch milliseconds, inclusive. */
  modifiedSince?: number;
}

export interface EnumerateMediaResult {
  assets: DeviceMediaAsset[];
  nextCursor?: MediaPageCursor;
}

export interface MediaLibraryChange {
  /** Android reports coarse changes; callers should rescan to discover additions/updates. */
  requiresRescan: boolean;
  insertedAssetIds: string[];
  updatedAssetIds: string[];
  deletedAssetIds: string[];
}

export interface ImportedDocument {
  uri: string;
  name: string;
  mimeType: string | null;
  size: number | null;
  /** Original modification time in Unix epoch milliseconds, when provided by the picker. */
  modificationTime: number | null;
}

export interface ImportDocumentsResult {
  canceled: boolean;
  documents: ImportedDocument[];
}

const MEDIA_TYPES: DeviceMediaType[] = ["photo", "video"];
const MEDIA_LIBRARY_FOLDER = "device-library";
const IMPORTS_FOLDER = "imports";
const MAX_IMPORT_BYTES = 500 * 1024 * 1024;

/**
 * Normalizes Expo's permission response without interpreting an absent privilege as limited.
 * The SDK may omit accessPrivileges on older Android and iOS releases.
 */
export function summarizeMediaPermission(
  response: PermissionResponse,
  requestedMediaTypes: DeviceMediaType[] = MEDIA_TYPES,
): MediaLibraryAccess {
  const access: MediaAccessLevel =
    response.accessPrivileges === "limited"
      ? "limited"
      : response.accessPrivileges === "none"
        ? "none"
        : response.granted
          ? "full"
          : "none";

  return {
    granted: response.granted && access !== "none",
    access,
    canAskAgain: response.canAskAgain,
    expires: response.expires,
    requestedMediaTypes: [...requestedMediaTypes],
  };
}

/** Checks explicit photo/video scopes, without requesting audio-library access. */
export async function getMediaLibraryAccess(
  mediaTypes: DeviceMediaType[] = MEDIA_TYPES,
): Promise<MediaLibraryAccess> {
  const requestedMediaTypes = normalizeMediaTypes(mediaTypes);
  const response = await getPermissionsAsync(false, requestedMediaTypes);
  return summarizeMediaPermission(response, requestedMediaTypes);
}

/** Requests explicit photo/video scopes, without requesting audio-library access. */
export async function requestMediaLibraryAccess(
  mediaTypes: DeviceMediaType[] = MEDIA_TYPES,
): Promise<MediaLibraryAccess> {
  const requestedMediaTypes = normalizeMediaTypes(mediaTypes);
  const response = await requestPermissionsAsync(false, requestedMediaTypes);
  return summarizeMediaPermission(response, requestedMediaTypes);
}

/**
 * Opens the OS access re-selection sheet when supported (Android 14+ and iOS).
 * On platforms without a limited-library selection UI Expo treats this as a no-op.
 */
export async function reselectAllowedMedia(
  mediaTypes: DeviceMediaType[] = MEDIA_TYPES,
): Promise<MediaLibraryAccess> {
  const requestedMediaTypes = normalizeMediaTypes(mediaTypes);
  await presentPermissionsPicker(requestedMediaTypes);
  return getMediaLibraryAccess(requestedMediaTypes);
}

function normalizeMediaTypes(mediaTypes: DeviceMediaType[]): DeviceMediaType[] {
  const unique = [...new Set(mediaTypes)];
  return unique.length > 0 ? unique : [...MEDIA_TYPES];
}

/**
 * Fetches one native MediaStore/PhotoKit page of photos and videos.
 * Timestamps are epoch milliseconds. Use a since-window when syncing so callers can
 * overlap pages and de-duplicate by the stable `id` if the library changes mid-scan.
 */
export async function enumerateDeviceMedia(
  options: EnumerateMediaOptions = {},
): Promise<EnumerateMediaResult> {
  const limit = Math.max(1, Math.min(Math.floor(options.limit ?? 50), 200));
  const modifiedSince = options.cursor?.modifiedSince ?? options.modifiedSince;
  const offset = Math.max(0, Math.floor(options.cursor?.offset ?? 0));

  const query = new Query()
    .within(AssetField.MEDIA_TYPE, [MediaType.IMAGE, MediaType.VIDEO])
    .orderBy({ key: AssetField.MODIFICATION_TIME, ascending: true })
    .limit(limit)
    .offset(offset);

  if (modifiedSince !== undefined) {
    query.gte(AssetField.MODIFICATION_TIME, modifiedSince);
  }

  const metadata = await query.exeForMetadata();
  const assets = await Promise.all(metadata.map(enrichMediaMetadata));
  const nextCursor =
    metadata.length === limit
      ? { offset: offset + metadata.length, ...(modifiedSince === undefined ? {} : { modifiedSince }) }
      : undefined;

  return { assets, nextCursor };
}

async function enrichMediaMetadata(
  metadata: Awaited<ReturnType<Query["exeForMetadata"]>>[number],
): Promise<DeviceMediaAsset> {
  const asset = new Asset(metadata.id);
  const [filename, uri] = await Promise.all([
    asset.getFilename().catch(() => metadata.filename ?? ""),
    getOriginalLocalUri(asset),
  ]);

  let size: number | null = null;
  if (uri) {
    try {
      size = new File(uri).size;
    } catch {
      // Some providers expose readable URIs without a stat-able file size.
    }
  }

  return {
    id: metadata.id,
    filename: filename || metadata.filename || "",
    mediaType: metadata.mediaType === MediaType.VIDEO ? "video" : "photo",
    creationTime: metadata.creationTime,
    modificationTime: metadata.modificationTime,
    size,
    width: metadata.width,
    height: metadata.height,
  };
}

/**
 * Resolves the original/full-quality asset URI when the original is already local.
 * Returns null for iCloud-only assets instead of implying a background download.
 */
export async function getOriginalLocalUri(assetId: string | Asset): Promise<string | null> {
  const asset = typeof assetId === "string" ? new Asset(assetId) : assetId;
  if (Platform.OS === "ios") {
    try {
      if (await asset.getIsInCloud()) return null;
    } catch {
      // If PhotoKit can't confirm locality, avoid getUri(), which permits iCloud downloads.
      return null;
    }
  }

  try {
    return await asset.getUri({ version: AssetUriVersion.ORIGINAL });
  } catch {
    return null;
  }
}

/**
 * Subscribes to PhotoKit/MediaStore changes. Android only reports a coarse event,
 * so a full incremental-detail feed is unavailable there and `requiresRescan` is true.
 */
export function watchDeviceMedia(
  listener: (change: MediaLibraryChange) => void,
): { remove: () => void } {
  return addListener((event) => {
    listener({
      requiresRescan: !event.hasIncrementalChanges,
      insertedAssetIds: event.insertedAssets ?? [],
      updatedAssetIds: event.updatedAssets ?? [],
      deletedAssetIds: event.deletedAssets ?? [],
    });
  });
}

/**
 * Opens the system document picker and copies selected documents into durable,
 * app-private storage. The returned URI points to the copy, not a transient provider URI.
 */
export async function pickAndImportDocuments(options: {
  multiple?: boolean;
  mimeTypes?: string[];
} = {}): Promise<ImportDocumentsResult> {
  const mimeTypes = options.mimeTypes ?? ["*/*"];
  const selection = options.multiple === false
    ? await File.pickFileAsync({ multipleFiles: false, mimeTypes })
    : await File.pickFileAsync({ multipleFiles: true, mimeTypes });
  if (selection.canceled) return { canceled: true, documents: [] };

  const sourceFiles = Array.isArray(selection.result) ? selection.result : [selection.result];
  const destinationDirectory = getImportsDirectory();
  const documents: ImportedDocument[] = [];

  try {
    for (const source of sourceFiles) {
      if (source.size !== null && source.size > MAX_IMPORT_BYTES) {
        throw new Error(`"${source.name}" exceeds the 500 MiB per-file upload limit.`);
      }
      const destination = nextAvailableFile(destinationDirectory, source.name);
      await source.copy(destination);
      documents.push({
        uri: destination.uri,
        name: source.name,
        mimeType: source.type || null,
        size: source.size,
        modificationTime: source.modificationTime,
      });
    }
  } catch (error) {
    for (const document of documents) {
      try {
        const imported = new File(document.uri);
        if (imported.exists) await imported.delete();
      } catch {
        // Keep the original import failure if app storage is unavailable.
      }
    }
    throw error;
  }

  return { canceled: false, documents };
}

/**
 * Opens the system folder picker (SAF on Android where available) and recursively
 * copies its contents into app-private storage. No source file or folder is removed.
 */
export async function pickAndImportFolder(): Promise<{
  canceled: boolean;
  directoryUri?: string;
  documents: ImportedDocument[];
}> {
  let sourceDirectory: Directory;
  try {
    sourceDirectory = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isDirectoryPickerCancellation(error)) {
      return { canceled: true, documents: [] };
    }
    throw error;
  }

  const importsDirectory = getImportsDirectory();
  const targetRoot = createUniqueSubdirectory(importsDirectory, sourceDirectory.name);
  const documents: ImportedDocument[] = [];
  try {
    await copyDirectoryContents(sourceDirectory, targetRoot, documents);
  } catch (error) {
    try {
      if (targetRoot.exists) targetRoot.delete();
    } catch {
      // Preserve the copy error; cleanup is best-effort if storage itself is unavailable.
    }
    throw error;
  }

  return { canceled: false, directoryUri: targetRoot.uri, documents };
}

function getImportsDirectory(): Directory {
  const directory = new Directory(Paths.document, MEDIA_LIBRARY_FOLDER, IMPORTS_FOLDER);
  directory.create({ intermediates: true, idempotent: true });
  return directory;
}

async function copyDirectoryContents(
  source: Directory,
  destination: Directory,
  imported: ImportedDocument[],
): Promise<void> {
  for (const entry of source.list()) {
    if (entry instanceof Directory) {
      const childDirectory = createUniqueSubdirectory(destination, entry.name);
      await copyDirectoryContents(entry, childDirectory, imported);
      continue;
    }

    if (entry.size !== null && entry.size > MAX_IMPORT_BYTES) {
      throw new Error(`"${entry.name}" exceeds the 500 MiB per-file upload limit.`);
    }
    const target = nextAvailableFile(destination, entry.name);
    await entry.copy(target);
    imported.push({
      uri: target.uri,
      name: entry.name,
      mimeType: entry.type || null,
      size: entry.size,
      modificationTime: entry.modificationTime,
    });
  }
}

function nextAvailableFile(directory: Directory, originalName: string): File {
  const safeName = safeFilename(originalName);
  const dot = safeName.lastIndexOf(".");
  const stem = dot > 0 ? safeName.slice(0, dot) : safeName;
  const extension = dot > 0 ? safeName.slice(dot) : "";

  let suffix = 0;
  let candidate: File;
  do {
    const name = suffix === 0 ? safeName : `${stem} (${suffix})${extension}`;
    candidate = new File(directory, name);
    suffix += 1;
  } while (candidate.exists);

  return candidate;
}

function createUniqueSubdirectory(parent: Directory, name: string): Directory {
  const baseName = safeFilename(name || "folder");
  let suffix = 0;
  let candidate: Directory;
  do {
    candidate = new Directory(parent, suffix === 0 ? baseName : `${baseName} (${suffix})`);
    suffix += 1;
  } while (candidate.exists);

  candidate.create({ intermediates: true });
  return candidate;
}

function safeFilename(name: string): string {
  const normalized = name.replace(/[/\\\u0000-\u001f\u007f]/g, "_").trim();
  return normalized && normalized !== "." && normalized !== ".." ? normalized : "document";
}

function isDirectoryPickerCancellation(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.trim();
  // Expo SDK 58 reports cancellation through distinct native exception messages.
  return (
    message === "File picking was cancelled by the user" ||
    message === "The file picker was cancelled by the user"
  );
}
