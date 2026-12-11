import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import { Link } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import {
  getDeviceBackupDashboard,
  getDeviceBackupHistory,
  getDeviceBackupSettings,
  getLocalDeviceBackupSummary,
  enqueueImportedDocuments,
  reconcileDeviceBackupQueue,
  retryFailedDeviceBackupAssets,
  scanAndQueueDeviceMedia,
  setDeviceBackupPaused,
  uploadQueuedDeviceBackupAssets,
  type QueueSyncResult,
} from "@/backup/device-backup-api";
import {
  isDeviceBackupBackgroundTaskRegistered,
  registerDeviceBackupBackgroundTask,
  unregisterDeviceBackupBackgroundTask,
} from "@/backup/background-task";
import {
  getDeviceBackupPreferences,
  updateDeviceBackupPreferences,
} from "@/backup/queue";
import {
  getMediaLibraryAccess,
  pickAndImportDocuments,
  pickAndImportFolder,
  requestMediaLibraryAccess,
  reselectAllowedMedia,
  watchDeviceMedia,
} from "@/backup/device-library";
import { useAuthStore } from "@/auth/auth-store";
import { AppIcon } from "@/ui/icons";
import { Notice, PageHeader, PrimaryButton } from "@/ui/components";
import { colors, radii, spacing, typography } from "@/ui/theme";

const HISTORY_PAGE_SIZE = 12;

export default function DeviceBackupScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const backupLock = useRef(false);

  const permissions = useQuery({
    queryKey: ["device-backup", "permissions"],
    queryFn: () => getMediaLibraryAccess(),
    enabled: Platform.OS !== "web",
  });
  const dashboard = useQuery({
    queryKey: ["device-backup", "dashboard", userId],
    queryFn: getDeviceBackupDashboard,
    enabled: Boolean(userId),
  });
  const serverSettings = useQuery({
    queryKey: ["device-backup", "settings", userId],
    queryFn: getDeviceBackupSettings,
    enabled: Boolean(userId),
  });
  const localSummary = useQuery({
    queryKey: ["device-backup", "queue", userId],
    queryFn: () => getLocalDeviceBackupSummary(userId!),
    enabled: Boolean(userId),
    refetchInterval: busy ? 1000 : false,
  });
  const preferences = useQuery({
    queryKey: ["device-backup", "preferences", userId],
    queryFn: () => getDeviceBackupPreferences(userId!),
    enabled: Boolean(userId),
  });
  const backgroundTask = useQuery({
    queryKey: ["device-backup", "background-task"],
    queryFn: isDeviceBackupBackgroundTaskRegistered,
    enabled: Platform.OS !== "web",
  });
  const history = useInfiniteQuery({
    queryKey: ["device-backup", "history", userId],
    queryFn: ({ pageParam }) => getDeviceBackupHistory(HISTORY_PAGE_SIZE, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(userId),
  });

  const pauseMutation = useMutation({
    mutationFn: setDeviceBackupPaused,
    onMutate: async (paused) => {
      const key = ["device-backup", "settings", userId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Awaited<ReturnType<typeof getDeviceBackupSettings>>>(key);
      queryClient.setQueryData(key, { paused, updatedAt: new Date().toISOString() });
      return { previous, key };
    },
    onError: (_caught, _paused, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous);
      setError("Backup settings could not be updated. Your previous setting was restored.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["device-backup"] });
    },
  });

  const preferencesMutation = useMutation({
    mutationFn: (updates: Parameters<typeof updateDeviceBackupPreferences>[1]) =>
      updateDeviceBackupPreferences(userId!, updates),
    onMutate: async (updates) => {
      const key = ["device-backup", "preferences", userId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Awaited<ReturnType<typeof getDeviceBackupPreferences>>>(key);
      if (previous) queryClient.setQueryData(key, { ...previous, ...updates });
      return { previous, key };
    },
    onError: (_caught, _updates, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous);
      setError("Your device backup preference could not be saved.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["device-backup", "preferences", userId] });
    },
  });

  const refreshBackupData = useCallback(async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["device-backup", "dashboard", userId] }),
      queryClient.invalidateQueries({ queryKey: ["device-backup", "queue", userId] }),
      queryClient.invalidateQueries({ queryKey: ["device-backup", "history", userId] }),
      queryClient.invalidateQueries({ queryKey: ["device-backup", "settings", userId] }),
    ]);
  }, [queryClient, userId]);

  async function requestLibraryAccess(): Promise<void> {
    setError("");
    try {
      const access = await requestMediaLibraryAccess();
      queryClient.setQueryData(["device-backup", "permissions"], access);
      if (!access.granted) setError("Photo library access was not granted.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Photo library access could not be requested.");
    }
  }

  async function toggleAutomaticBackup(enabled: boolean): Promise<void> {
    if (!userId) return;
    setError("");
    setMessage("");
    try {
      if (enabled) {
        const access = await requestMediaLibraryAccess();
        queryClient.setQueryData(["device-backup", "permissions"], access);
        if (!access.granted) throw new Error("Allow photo library access before enabling automatic backup.");
        await registerDeviceBackupBackgroundTask();
      } else {
        await unregisterDeviceBackupBackgroundTask();
      }
      await preferencesMutation.mutateAsync({ automaticEnabled: enabled });
      await backgroundTask.refetch();
      setMessage(
        enabled
          ? "Automatic backup is enabled. Background timing is controlled by your device; choose Back up now for an immediate full scan."
          : "Automatic backup is off. Your queued and uploaded items remain unchanged.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Automatic backup could not be changed.");
    }
  }

  function setLocalPreference(
    key: "wifiOnly" | "requireCharging",
    value: boolean,
  ): void {
    setError("");
    preferencesMutation.mutate({ [key]: value });
  }

  async function uploadPendingQueue(): Promise<QueueSyncResult> {
    if (!userId) throw new Error("Your IMARA session is unavailable.");
    if (!serverSettings.data) throw new Error("Backup settings could not be verified. Refresh and try again.");
    if (serverSettings.data?.paused) throw new Error("Resume device backups before uploading.");
    await reconcileDeviceBackupQueue(userId);
    return uploadQueuedDeviceBackupAssets(userId);
  }

  async function backUpNow(): Promise<void> {
    if (!userId) {
      setError("Sign in to IMARA before backing up device media.");
      return;
    }
    if (!permissions.data?.granted) {
      await requestLibraryAccess();
      return;
    }
    if (backupLock.current) return;
    backupLock.current = true;
    setBusy(true);
    setError("");
    setMessage("Checking the device library…");
    try {
      const scan = await scanAndQueueDeviceMedia(userId, { startFromBeginning: true });
      const network = await NetInfo.fetch();
      if (serverSettings.data?.paused) {
        setMessage(`${scan.enqueued} item(s) are queued locally. Resume backups to upload them.`);
      } else if (network.isConnected !== true) {
        setMessage(`${scan.enqueued} item(s) are queued on this device. Connect to the internet to upload.`);
      } else {
        setMessage("Checking for existing copies and uploading new items…");
        const result = await uploadPendingQueue();
        setMessage(
          result.rateLimited
            ? `${result.uploaded} item(s) uploaded. The server temporarily limited requests; remaining items stay queued. Try again shortly.`
            : `${result.uploaded} item(s) uploaded${result.failed ? `; ${result.failed} need attention` : ""}.` +
              (scan.unavailable ? ` ${scan.unavailable} cloud-only, unavailable, or oversized item(s) were skipped.` : ""),
        );
      }
      await refreshBackupData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The device library could not be backed up.");
    } finally {
      backupLock.current = false;
      setBusy(false);
    }
  }

  async function importDocuments(folder: boolean): Promise<void> {
    if (!userId) {
      setError("Sign in to IMARA before importing documents.");
      return;
    }
    if (backupLock.current) return;
    backupLock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = folder
        ? await pickAndImportFolder()
        : await pickAndImportDocuments({ multiple: true });
      if (result.canceled) return;
      const enqueued = await enqueueImportedDocuments(userId, result.documents);
      if (enqueued === 0) {
        setMessage("No documents were found in that selection.");
        return;
      }
      const network = await NetInfo.fetch();
      if (serverSettings.data?.paused) {
        setMessage(`${enqueued} document(s) were added to the device queue. Resume backups to upload.`);
      } else if (network.isConnected !== true) {
        setMessage(`${enqueued} document(s) are ready in the local queue and will upload when connected.`);
      } else {
        const syncResult = await uploadPendingQueue();
        setMessage(
          `${syncResult.uploaded} document or media item(s) uploaded` +
            (syncResult.failed ? `; ${syncResult.failed} need attention.` : "."),
        );
      }
      await refreshBackupData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The selected documents could not be imported.");
    } finally {
      backupLock.current = false;
      setBusy(false);
    }
  }

  async function retryFailedUploads(): Promise<void> {
    if (!userId) return;
    if (backupLock.current) return;
    backupLock.current = true;
    setBusy(true);
    setError("");
    try {
      await retryFailedDeviceBackupAssets(userId);
      const result = await uploadPendingQueue();
      setMessage(
        result.rateLimited
          ? `${result.uploaded} item(s) uploaded. The server temporarily limited requests; remaining items stay queued. Try again shortly.`
          : `${result.uploaded} item(s) uploaded${result.failed ? `; ${result.failed} still need attention.` : "."}`,
      );
      await refreshBackupData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The queued items could not be uploaded.");
    } finally {
      backupLock.current = false;
      setBusy(false);
    }
  }

  async function manageLibrarySelection(): Promise<void> {
    setError("");
    try {
      const access = await reselectAllowedMedia();
      queryClient.setQueryData(["device-backup", "permissions"], access);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Photo library access could not be changed.");
    }
  }

  const queuedCount = (localSummary.data?.queued ?? 0) + (localSummary.data?.uploading ?? 0);
  const uploadedCount = dashboard.data?.uploadedAssets ?? localSummary.data?.completed ?? 0;
  const networkOnly = preferences.data?.wifiOnly ?? false;
  const chargingOnly = preferences.data?.requireCharging ?? false;
  const automaticEnabled = preferences.data?.automaticEnabled ?? false;

  const syncRecentDeviceChanges = useCallback(async (): Promise<void> => {
    if (!userId || backupLock.current) return;
    backupLock.current = true;
    setBusy(true);
    try {
      await scanAndQueueDeviceMedia(userId, {
        maxAssets: 200,
        modifiedSince: Date.now() - 7 * 24 * 60 * 60 * 1000,
      });
      const network = await NetInfo.fetch();
      if (serverSettings.data?.paused === false && network.isConnected === true) {
        await reconcileDeviceBackupQueue(userId, 200);
        await uploadQueuedDeviceBackupAssets(userId, 20);
      }
      await refreshBackupData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "A new device item could not be backed up.");
    } finally {
      backupLock.current = false;
      setBusy(false);
    }
  }, [refreshBackupData, serverSettings.data?.paused, userId]);

  useEffect(() => {
    if (Platform.OS === "web" || !automaticEnabled || !permissions.data?.granted) return;
    const subscription = watchDeviceMedia(() => {
      void syncRecentDeviceChanges();
    });
    return () => subscription.remove();
  }, [automaticEnabled, permissions.data?.granted, syncRecentDeviceChanges]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <PageHeader
        title="Device backup"
        eyebrow="PERSONAL SPACE"
        fallbackHref="/(app)/all-pages"
      />

      <View style={styles.hero}>
        <View style={styles.heroOrb} />
        <View style={styles.heroTopline}>
          <View style={styles.heroMark}><AppIcon name="folder" size={18} color={colors.greenDark} /></View>
          <Text style={styles.heroEyebrow}>YOUR DEVICE LIBRARY</Text>
        </View>
        <Text style={styles.heroTitle}>A safe copy,{"\n"}in your own space.</Text>
        <Text style={styles.heroBody}>
          Back up photos, videos and selected documents to your private IMARA files.
          Your originals stay on this device.
        </Text>
        <View style={styles.heroFoot}>
          <View style={styles.statusDot} />
          <Text style={styles.heroFootText}>
            {serverSettings.data?.paused ? "Uploads paused" : "Protected by your IMARA account"}
          </Text>
        </View>
      </View>

      {Platform.OS === "web" ? (
        <Notice>Device-library backups are available in the iOS and Android apps.</Notice>
      ) : null}
      {error ? <Notice>{error}</Notice> : null}
      {message ? <Notice success>{message}</Notice> : null}
      {dashboard.isError || serverSettings.isError ? (
        <Notice>Some backup details could not load. Check your connection and refresh this screen.</Notice>
      ) : null}

      <View style={styles.metrics}>
        <Metric label="In IMARA" value={dashboard.isPending ? "—" : String(uploadedCount)} />
        <Metric label="Waiting" value={String(queuedCount)} />
        <Metric label="Needs retry" value={String(localSummary.data?.failed ?? 0)} />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}>
          <View style={styles.iconBox}><AppIcon name="folder" size={17} color={colors.greenDark} /></View>
          <View style={styles.cardCopy}>
            <Text style={styles.cardTitle}>Photo and video library</Text>
            <Text style={styles.cardSubtitle}>
              {permissions.data?.access === "limited"
                ? "Access is limited to the items you selected."
                : permissions.data?.granted
                  ? "Access is ready for a device scan."
                  : "Choose what IMARA is allowed to back up."}
            </Text>
          </View>
        </View>

        {!permissions.data?.granted ? (
          <Pressable
            accessibilityRole="button"
            disabled={permissions.isPending || Platform.OS === "web"}
            onPress={() => void requestLibraryAccess()}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>
              {permissions.isPending ? "Checking access…" : "Allow photo access"}
            </Text>
            <AppIcon name="arrow" size={15} color={colors.greenDark} />
          </Pressable>
        ) : (
          <View style={styles.permissionActions}>
            {permissions.data.access === "limited" ? (
              <TextAction title="Manage selected items" onPress={() => void manageLibrarySelection()} />
            ) : null}
            <PrimaryButton
              title={busy ? "Working…" : "Back up now"}
              loading={busy}
              disabled={busy || serverSettings.isPending}
              onPress={() => void backUpNow()}
            />
          </View>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}>
          <View style={[styles.iconBox, styles.iconBoxSoft]}><AppIcon name="files" size={17} color={colors.greenDark} /></View>
          <View style={styles.cardCopy}>
            <Text style={styles.cardTitle}>Add documents</Text>
            <Text style={styles.cardSubtitle}>Choose files or import a folder. A copy is kept in IMARA.</Text>
          </View>
        </View>
        <View style={styles.buttonRow}>
          <TextAction title="Choose files" onPress={() => void importDocuments(false)} disabled={busy || Platform.OS === "web"} />
          <TextAction title="Choose folder" onPress={() => void importDocuments(true)} disabled={busy || Platform.OS === "web"} />
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeading}>
          <View style={styles.cardCopy}>
            <Text style={styles.cardTitle}>Automatic backup</Text>
            <Text style={styles.cardSubtitle}>The operating system chooses when background work can run.</Text>
          </View>
          <Switch
            accessibilityLabel="Enable automatic device backup"
            value={automaticEnabled}
            onValueChange={(value) => void toggleAutomaticBackup(value)}
            disabled={preferencesMutation.isPending || busy || Platform.OS === "web"}
            trackColor={{ false: colors.line, true: colors.green }}
            thumbColor={colors.surface}
          />
        </View>
        <PreferenceRow
          title="Wi-Fi only"
          description="Wait for a Wi-Fi connection before automatic uploads."
          value={networkOnly}
          onChange={(value) => void setLocalPreference("wifiOnly", value)}
          disabled={!automaticEnabled || preferencesMutation.isPending}
        />
        <PreferenceRow
          title="Only while charging"
          description="Reduce battery use during automatic backups."
          value={chargingOnly}
          onChange={(value) => void setLocalPreference("requireCharging", value)}
          disabled={!automaticEnabled || preferencesMutation.isPending}
          last
        />
        <Text style={styles.platformNote}>
          {backgroundTask.data
            ? "Automatic backup is registered. Timing is controlled by iOS or Android and is not guaranteed."
            : "Automatic backup requires a native development or production build; it is not supported in Expo Go."}
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.cardTitle}>Upload controls</Text>
            <Text style={styles.cardSubtitle}>
              {serverSettings.data?.paused ? "New uploads are paused." : "Queued items upload using your account session."}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Pause device backup uploads"
            value={serverSettings.data?.paused ?? false}
            onValueChange={(value) => pauseMutation.mutate(value)}
            disabled={pauseMutation.isPending || serverSettings.isPending || Platform.OS === "web"}
            trackColor={{ false: colors.line, true: colors.warning }}
            thumbColor={colors.surface}
          />
        </View>
        {(localSummary.data?.failed ?? 0) > 0 ? (
          <TextAction title="Retry failed uploads" onPress={() => void retryFailedUploads()} disabled={busy || serverSettings.data?.paused} />
        ) : null}
        {dashboard.data?.lastBackupAt ? (
          <Text style={styles.platformNote}>Last uploaded {formatDate(dashboard.data.lastBackupAt)}</Text>
        ) : null}
      </View>

      <View style={styles.historyHeader}>
        <View>
          <Text style={styles.historyEyebrow}>RECENT</Text>
          <Text style={styles.historyTitle}>Backup activity</Text>
        </View>
        <Link href="/(app)/files" asChild>
          <Pressable accessibilityRole="button" style={styles.filesLink}>
            <Text style={styles.filesLinkText}>My files</Text>
            <AppIcon name="arrow" size={13} color={colors.greenDark} />
          </Pressable>
        </Link>
      </View>

      {history.isPending ? (
        <View style={styles.loading}><ActivityIndicator color={colors.green} /><Text style={styles.cardSubtitle}>Loading activity…</Text></View>
      ) : history.isError ? (
        <View style={styles.empty}>
          <Text style={styles.cardTitle}>Activity unavailable</Text>
          <TextAction title="Try again" onPress={() => void history.refetch()} />
        </View>
      ) : history.data.pages.every((page) => page.items.length === 0) ? (
        <View style={styles.empty}>
          <Text style={styles.cardTitle}>Nothing backed up yet</Text>
          <Text style={styles.cardSubtitle}>Choose “Back up now” or add documents to get started.</Text>
        </View>
      ) : (
        <>
          {history.data.pages.flatMap((page) => page.items).map((item) => (
            <View key={item.id} style={styles.historyItem}>
              <View style={styles.historyIcon}><AppIcon name="files" size={15} color={colors.greenDark} /></View>
              <View style={styles.historyCopy}>
                <Text numberOfLines={1} style={styles.historyName}>{item.originalName}</Text>
                <Text style={styles.historyMeta}>
                  {formatBytes(Number(item.sizeBytes))} · {formatDate(item.createdAt)}
                </Text>
              </View>
              <Text style={styles.historyStatus}>
                {formatBackupStatus(item.status, item.progressPercent)}
              </Text>
            </View>
          ))}
          {history.hasNextPage ? (
            <TextAction title="Load more activity" onPress={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage} />
          ) : null}
        </>
      )}

      <Text style={styles.footer}>
        Device backups are stored as private files in your IMARA account. You can manage or delete them from My files.
      </Text>
    </ScrollView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function TextAction({
  title,
  onPress,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.textAction, pressed && !disabled ? styles.pressed : null]}
    >
      <Text style={[styles.textActionText, disabled ? styles.disabledText : null]}>{title}</Text>
      <AppIcon name="arrow" size={14} color={disabled ? colors.muted : colors.greenDark} />
    </Pressable>
  );
}

function PreferenceRow({
  title,
  description,
  value,
  onChange,
  disabled,
  last = false,
}: {
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.preferenceRow, last ? styles.preferenceLast : null]}>
      <View style={styles.preferenceCopy}>
        <Text style={styles.preferenceTitle}>{title}</Text>
        <Text style={styles.preferenceDescription}>{description}</Text>
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: colors.line, true: colors.green }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const amount = bytes / 1024 ** index;
  return `${amount >= 10 || index === 0 ? Math.round(amount) : amount.toFixed(1)} ${units[index]}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "recently"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function formatBackupStatus(status: string, progressPercent: number): string {
  if (status === "UPLOADED") return "Saved";
  if (status === "FAILED") return "Needs retry";
  if (status === "UPLOADING") return `Uploading · ${progressPercent}%`;
  return "Waiting";
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 650,
    alignSelf: "center",
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: 44,
    gap: spacing.md,
  },
  hero: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 24,
    backgroundColor: colors.greenDark,
    padding: 21,
    gap: 12,
  },
  heroOrb: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    right: -85,
    top: -110,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  heroTopline: { flexDirection: "row", alignItems: "center", gap: 9 },
  heroMark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  heroEyebrow: { color: "#D5E9DA", fontSize: 10, fontWeight: "800", letterSpacing: 1.15 },
  heroTitle: {
    color: colors.surface,
    fontFamily: Platform.select({ ios: "Georgia", android: "serif" }),
    fontSize: 29,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  heroBody: { maxWidth: 420, color: "#E3F0E6", fontSize: 13, lineHeight: 20 },
  heroFoot: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 4 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#9BD7A8" },
  heroFootText: { color: "#D5E9DA", fontSize: 11, fontWeight: "600" },
  metrics: {
    flexDirection: "row",
    gap: 8,
  },
  metric: {
    flex: 1,
    minHeight: 72,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: 13,
    gap: 3,
  },
  metricValue: { color: colors.ink, fontSize: 21, lineHeight: 26, fontWeight: "800", letterSpacing: -0.5 },
  metricLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 19,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 14,
  },
  cardHeading: { flexDirection: "row", alignItems: "center", gap: 11 },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.greenWash,
  },
  iconBoxSoft: { backgroundColor: colors.surfaceMuted },
  cardCopy: { flex: 1, gap: 3 },
  cardTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  cardSubtitle: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  permissionActions: { gap: 10 },
  secondaryButton: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#C9DCCF",
    borderRadius: 13,
    backgroundColor: colors.greenWash,
  },
  secondaryButtonText: { color: colors.greenDark, fontSize: 13, fontWeight: "700" },
  buttonRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  textAction: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 2 },
  textActionText: { color: colors.greenDark, fontSize: 12, fontWeight: "700" },
  disabledText: { color: colors.muted },
  pressed: { opacity: 0.65 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 10 },
  preferenceRow: {
    minHeight: 63,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 8,
  },
  preferenceLast: { borderBottomWidth: 0, paddingBottom: 0 },
  preferenceCopy: { flex: 1, gap: 2 },
  preferenceTitle: { color: colors.text, fontSize: 12, fontWeight: "700" },
  preferenceDescription: { color: colors.muted, fontSize: 10, lineHeight: 15 },
  platformNote: { color: colors.muted, fontSize: 10, lineHeight: 15 },
  historyHeader: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingTop: 7 },
  historyEyebrow: { color: colors.greenDark, fontSize: 9, fontWeight: "800", letterSpacing: 1.15 },
  historyTitle: { ...typography.sectionTitle, fontSize: 19, lineHeight: 24, marginTop: 3 },
  filesLink: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 5 },
  filesLinkText: { color: colors.greenDark, fontSize: 11, fontWeight: "700" },
  loading: { minHeight: 75, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  empty: { alignItems: "flex-start", gap: 7, borderRadius: 16, backgroundColor: colors.surfaceMuted, padding: 16 },
  historyItem: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 8,
  },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.greenWash,
    alignItems: "center",
    justifyContent: "center",
  },
  historyCopy: { flex: 1, gap: 3 },
  historyName: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  historyMeta: { color: colors.muted, fontSize: 10 },
  historyStatus: { color: colors.success, fontSize: 10, fontWeight: "700" },
  footer: { color: colors.muted, fontSize: 10, lineHeight: 15, paddingHorizontal: 2, paddingTop: 2 },
});
