export async function registerDeviceBackupBackgroundTask(): Promise<void> {
  throw new Error("Background backup is available only in the iOS and Android apps.");
}

export async function unregisterDeviceBackupBackgroundTask(): Promise<void> {
  throw new Error("Background backup is available only in the iOS and Android apps.");
}

export async function isDeviceBackupBackgroundTaskRegistered(): Promise<boolean> {
  return false;
}
