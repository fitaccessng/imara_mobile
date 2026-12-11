import * as BackgroundTask from "expo-background-task";
import { BackgroundTaskResult, BackgroundTaskStatus } from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import * as Battery from "expo-battery";
import NetInfo from "@react-native-community/netinfo";
import * as Sentry from "@sentry/react-native";

import { getCurrentUser } from "@/auth/auth-api";
import { hasStoredSession } from "@/auth/session";

import {
  getDeviceBackupSettings,
  reconcileDeviceBackupQueue,
  scanAndQueueDeviceMedia,
  uploadQueuedDeviceBackupAssets,
} from "./device-backup-api";
import {
  getDeviceBackupPreferences,
} from "./queue";
import { getMediaLibraryAccess } from "./device-library";

export const DEVICE_BACKUP_TASK_NAME = "imara-device-backup-sync";

TaskManager.defineTask(DEVICE_BACKUP_TASK_NAME, async ({ error }) => {
  if (error) {
    Sentry.captureException(error);
    return BackgroundTaskResult.Failed;
  }

  try {
    if (!(await hasStoredSession())) return BackgroundTaskResult.Success;
    const network = await NetInfo.fetch();
    if (network.isConnected !== true) return BackgroundTaskResult.Success;

    const user = await getCurrentUser();
    const [preferences, settings, access, battery] = await Promise.all([
      getDeviceBackupPreferences(user.id),
      getDeviceBackupSettings(),
      getMediaLibraryAccess(),
      Battery.getPowerStateAsync(),
    ]);

    if (!preferences.automaticEnabled || settings.paused || !access.granted) {
      return BackgroundTaskResult.Success;
    }
    if (preferences.wifiOnly && network.type !== "wifi") {
      return BackgroundTaskResult.Success;
    }
    if (
      preferences.requireCharging &&
      battery.batteryState !== Battery.BatteryState.CHARGING &&
      battery.batteryState !== Battery.BatteryState.FULL
    ) {
      return BackgroundTaskResult.Success;
    }

    await scanAndQueueDeviceMedia(user.id, { maxAssets: 100 });
    await reconcileDeviceBackupQueue(user.id, 200);
    const result = await uploadQueuedDeviceBackupAssets(user.id, 20);
    if (result.failed) {
      Sentry.captureMessage(
        `Device backup background sync completed with ${result.failed} failed upload(s).`,
        "warning",
      );
    }
    return BackgroundTaskResult.Success;
  } catch (caught) {
    Sentry.captureException(caught);
    return BackgroundTaskResult.Failed;
  }
});

export async function registerDeviceBackupBackgroundTask(): Promise<void> {
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTaskStatus.Available) {
    throw new Error("Background backup is unavailable on this device or build.");
  }
  await BackgroundTask.registerTaskAsync(DEVICE_BACKUP_TASK_NAME, { minimumInterval: 30 });
}

export async function unregisterDeviceBackupBackgroundTask(): Promise<void> {
  await BackgroundTask.unregisterTaskAsync(DEVICE_BACKUP_TASK_NAME);
}

export async function isDeviceBackupBackgroundTaskRegistered(): Promise<boolean> {
  return TaskManager.isTaskRegisteredAsync(DEVICE_BACKUP_TASK_NAME);
}
