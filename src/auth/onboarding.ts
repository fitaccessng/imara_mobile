import * as SecureStore from "expo-secure-store";

const onboardingKey = "imara.onboarding-complete.v1";

export async function hasCompletedOnboarding(): Promise<boolean> {
  return (await SecureStore.getItemAsync(onboardingKey)) === "true";
}

export function completeOnboarding(): Promise<void> {
  return SecureStore.setItemAsync(onboardingKey, "true");
}
