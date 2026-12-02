import { Redirect } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuthStore } from "@/auth/auth-store";
import { hasCompletedOnboarding } from "@/auth/onboarding";
import { AuthBackdrop } from "@/ui/AuthBackdrop";
import { BrandMark, PrimaryButton } from "@/ui/components";
type OnboardingStatus = "checking" | "needed" | "complete" | "error";

export default function IndexRoute() {
  const status = useAuthStore((state) => state.status);
  const error = useAuthStore((state) => state.error);
  const initialize = useAuthStore((state) => state.initialize);
  const [onboardingStatus, setOnboardingStatus] = useState<OnboardingStatus>("checking");
  const [onboardingError, setOnboardingError] = useState("");
  const [onboardingRetry, setOnboardingRetry] = useState(0);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  useEffect(() => {
    if (status !== "signedOut") return;
    let active = true;
    setOnboardingStatus("checking");
    setOnboardingError("");
    void hasCompletedOnboarding().then(
      (complete) => {
        if (active) setOnboardingStatus(complete ? "complete" : "needed");
      },
      (cause: unknown) => {
        if (!active) return;
        setOnboardingError(
          cause instanceof Error ? cause.message : "The welcome experience could not be loaded.",
        );
        setOnboardingStatus("error");
      },
    );
    return () => {
      active = false;
    };
  }, [onboardingRetry, status]);

  if (status === "signedIn") return <Redirect href="/(app)" />;
  if (status === "signedOut" && onboardingStatus === "needed") {
    return <Redirect href="/onboarding" />;
  }
  if (status === "signedOut" && onboardingStatus === "complete") {
    return <Redirect href="/(auth)/login" />;
  }
  if (status === "error") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-white px-7">
        <BrandMark />
        <Text className="text-center text-[26px] font-bold text-imara-ink">We couldn’t check your session.</Text>
        <Text className="text-center text-[14px] leading-5 text-imara-muted">
          {error ?? "Check your connection and try again. Your saved session has not been removed."}
        </Text>
        <PrimaryButton title="Try again" onPress={() => void initialize()} />
      </SafeAreaView>
    );
  }
  if (onboardingStatus === "error") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-white px-7">
        <BrandMark />
        <Text className="text-center text-[26px] font-bold text-imara-ink">Welcome to IMARA.</Text>
        <Text className="text-center text-[14px] leading-5 text-imara-muted">{onboardingError}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setOnboardingError("");
            setOnboardingStatus("checking");
            setOnboardingRetry((retry) => retry + 1);
          }}
          className="min-h-11 justify-center px-4"
        >
          <Text className="font-bold text-imara-forest">Try again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 items-center justify-center overflow-hidden bg-white">
      <AuthBackdrop bottom />
      <Animated.View
        className="mt-[-4px]"
        style={{
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }],
          }}
      >
        <Text className="text-[28px] font-extrabold tracking-[1.1px] text-imara-green">IMARA</Text>
      </Animated.View>
      <Animated.View
        className="absolute bottom-[20%] self-center"
        style={{ opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }) }}
      >
        <View className="h-[21px] w-[21px] rotate-[42deg] rounded-full border-2 border-imara-green border-t-transparent" />
      </Animated.View>
    </View>
  );
}
