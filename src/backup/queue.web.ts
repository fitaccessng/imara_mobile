export interface DeviceBackupPreferences {
  automaticEnabled: boolean;
  wifiOnly: boolean;
  requireCharging: boolean;
  scanOffset: number;
}

export async function getDeviceBackupPreferences(): Promise<DeviceBackupPreferences> {
  return {
    automaticEnabled: false,
    wifiOnly: false,
    requireCharging: false,
    scanOffset: 0,
  };
}

export async function updateDeviceBackupPreferences(
  _userId: string,
  updates: Partial<DeviceBackupPreferences>,
): Promise<DeviceBackupPreferences> {
  return {
    automaticEnabled: false,
    wifiOnly: false,
    requireCharging: false,
    scanOffset: 0,
    ...updates,
  };
}
