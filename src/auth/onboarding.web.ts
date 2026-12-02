const onboardingKey = "imara.onboarding-complete.v1";

export async function hasCompletedOnboarding(): Promise<boolean> {
  return localStorage.getItem(onboardingKey) === "true";
}

export async function completeOnboarding(): Promise<void> {
  localStorage.setItem(onboardingKey, "true");
}
