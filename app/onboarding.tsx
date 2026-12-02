import { Link, Redirect, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuthStore } from "@/auth/auth-store";
import { completeOnboarding } from "@/auth/onboarding";
import { AuthBackdrop } from "@/ui/AuthBackdrop";
import { AuthIllustration } from "@/ui/AuthIllustration";
import { AppIcon, type IconName } from "@/ui/icons";
import { colors } from "@/ui/theme";

const slides: Array<{
  title: string;
  description: string;
  features: Array<{ icon: IconName; title: string; detail: string }>;
}> = [
  {
    title: "Your files.",
    description: "Organise, manage and access everything you need.",
    features: [
      { icon: "folder", title: "Documents", detail: "Keep your files organised" },
      { icon: "calendar", title: "Calendar", detail: "Never miss an important date" },
      { icon: "workspace", title: "Workspace", detail: "Work smarter, together" },
    ],
  },
  {
    title: "Work smarter.",
    description: "Bring shared files, calendars and conversations closer to your team.",
    features: [
      { icon: "workspace", title: "Workspace", detail: "Keep your team connected" },
      { icon: "calendar", title: "Calendar", detail: "Plan important moments" },
      { icon: "chat", title: "Conversations", detail: "Keep work moving together" },
    ],
  },
  {
    title: "One space.",
    description: "Stay organised and in control of the details that matter.",
    features: [
      { icon: "reminder", title: "Reminders", detail: "Keep the next step in view" },
      { icon: "approval", title: "Approvals", detail: "Review work with confidence" },
      { icon: "lock", title: "Privacy", detail: "Your account stays protected" },
    ],
  },
];

export default function OnboardingScreen() {
  const authStatus = useAuthStore((state) => state.status);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const transition = useRef(new Animated.Value(1)).current;
  const slide = slides[step];

  useEffect(() => {
    transition.setValue(0);
    Animated.timing(transition, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [step, transition]);

  if (authStatus === "signedIn") return <Redirect href="/(app)" />;

  async function finish(): Promise<void> {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await completeOnboarding();
      router.replace("/(auth)/login");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn’t save your welcome preference.");
    } finally {
      setSaving(false);
    }
  }

  function next(): void {
    if (step < slides.length - 1) {
      setStep((current) => current + 1);
      setError("");
      return;
    }
    void finish();
  }

  const slideStyle = {
    opacity: transition,
    transform: [{ translateY: transition.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
  };

  return (
    <SafeAreaView className="flex-1 overflow-hidden bg-white md:justify-center md:px-6">
      <AuthBackdrop />
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
        showsVerticalScrollIndicator={false}
        className="w-full"
      >
        <View className="mx-auto flex-1 w-full max-w-[440px] sm:max-w-[480px] md:max-w-[520px] md:max-h-[820px] md:flex-none justify-between px-6 sm:px-7 md:px-8 pb-4 sm:pb-5 md:pb-7 pt-2 sm:pt-3 md:pt-6 md:my-6 md:rounded-3xl md:border md:border-[#E4F0E8] md:bg-white/95 md:shadow-sm">
          <View className="min-h-[34px] sm:min-h-[38px] flex-row items-center justify-between">
            <Text className="text-[14px] sm:text-[15px] md:text-[16px] font-extrabold tracking-[0.1px] text-imara-green">
              IMARA
            </Text>
            <Text className="text-[12px] sm:text-[13px] font-bold text-imara-forest">
              {step + 1}/{slides.length}
            </Text>
          </View>

          <Animated.View className="flex-1 justify-between gap-4 sm:gap-5 md:gap-6 py-4 sm:py-5 md:py-6" style={slideStyle}>
            <View className="gap-[7px] sm:gap-2">
              <Text className="text-[23px] sm:text-[27px] md:text-[32px] font-extrabold leading-[26px] sm:leading-[31px] md:leading-[37px] tracking-[-0.65px] md:tracking-[-0.8px] text-imara-ink">
                {slide.title}
                {step === 0 ? <Text className="text-imara-green">{"\n"}One space.</Text> : null}
              </Text>
              <Text className="max-w-[270px] sm:max-w-[340px] md:max-w-[380px] text-[12px] sm:text-[13px] md:text-[14px] leading-[17px] sm:leading-[19px] md:leading-[21px] text-imara-muted">
                {slide.description}
              </Text>
            </View>

            <View className="w-full items-center justify-center py-1 md:py-2">
              <View className="w-full max-w-[280px] sm:max-w-[320px] md:max-w-[360px]">
                <AuthIllustration kind="onboarding" />
              </View>
            </View>

            <View className="gap-2.5 sm:gap-3 md:gap-3.5">
              {slide.features.map((feature) => (
                <View key={feature.title} className="min-h-10 sm:min-h-11 flex-row items-center gap-[10px] sm:gap-3 md:gap-3.5">
                  <View className="h-[34px] w-9 sm:h-[38px] sm:w-10 md:h-[42px] md:w-[44px] items-center justify-center rounded-[13px] md:rounded-[14px] border border-[#E4F0E8] bg-white">
                    <AppIcon name={feature.icon} size={18} color={colors.greenDark} />
                  </View>
                  <View className="gap-px sm:gap-0.5 flex-1">
                    <Text className="text-[11px] sm:text-[12px] md:text-[13px] font-bold text-imara-forest">
                      {feature.title}
                    </Text>
                    <Text className="text-[9px] sm:text-[10px] md:text-[11px] leading-[13px] md:leading-[15px] text-imara-muted">
                      {feature.detail}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>

          <View className="gap-[14px] sm:gap-4 pt-1">
            {error ? (
              <Text accessibilityRole="alert" className="text-[13px] leading-[18px] text-[#A43F3E]">
                {error}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: saving, disabled: saving }}
              disabled={saving}
              onPress={next}
              className="min-h-11 sm:min-h-12 md:min-h-[48px] items-center justify-center rounded-[10px] md:rounded-[12px] bg-imara-green active:bg-imara-forest"
            >
              {saving ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <Text className="text-[12px] sm:text-[13px] md:text-[14px] font-bold text-white">
                  {step === 0 ? "Get Started" : step === slides.length - 1 ? "Create Account" : "Continue"}
                </Text>
              )}
            </Pressable>
            <View className="flex-row items-center justify-center gap-1 sm:gap-1.5">
              <Text className="text-[10px] sm:text-[11px] md:text-[12px] text-imara-muted">
                Already have an account?
              </Text>
              <Link href="/(auth)/login" asChild>
                <Pressable accessibilityRole="button" hitSlop={8}>
                  <Text className="text-[10px] sm:text-[11px] md:text-[12px] font-bold text-imara-forest">
                    Sign in
                  </Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}