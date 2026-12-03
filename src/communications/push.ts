import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { registerPushDevice, unregisterPushDevice } from "@/communications/api";

const DEVICE_ID_KEY = "imara-push-device-id";

export async function registerCurrentDeviceForPush(): Promise<boolean> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") {
    throw new Error("Push notifications are supported on iOS and Android devices.");
  }

  const projectId = Constants.easConfig?.projectId
    ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof projectId !== "string" || !projectId) {
    throw new Error("Mobile push is not configured. Set EAS_PROJECT_ID before building the app.");
  }

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const platform = Platform.OS === "ios" ? "IOS" : "ANDROID";
  const device = await registerPushDevice(token, platform);
  await SecureStore.setItemAsync(DEVICE_ID_KEY, device.id);
  return device.deliveryEnabled;
}

export async function unregisterCurrentDeviceForPush(): Promise<void> {
  const deviceId = await SecureStore.getItemAsync(DEVICE_ID_KEY);
  if (!deviceId) return;

  await unregisterPushDevice(deviceId);
  await SecureStore.deleteItemAsync(DEVICE_ID_KEY);
}
