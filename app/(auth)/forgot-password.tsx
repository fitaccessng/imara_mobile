import { requestPasswordReset } from "@/auth/auth-api";
import { Link, router } from "expo-router";
import { useRef, useState } from "react";
import { AuthIllustration } from "@/ui/AuthIllustration";
import { AuthBackdrop } from "@/ui/AuthBackdrop";
import { AppIcon } from "@/ui/icons";
import { StatusBar } from "expo-status-bar";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const UI = {
  bg: "#F6F8F5",
  white: "#ffffff",
  ink: "#17251D",
  muted: "#68776D",
  placeholder: "#89958d",
  pillBorder: "#E2E8E2",
  focusBorder: "#16834a",
  primaryButton: "#16834a",
  linkAccent: "#116a3d",
  errorBg: "#FBEFEE",
  errorBorder: "#EACFCD",
  errorInk: "#A43F3E",
};

export default function ForgotPasswordScreen() {
  const ctaScale = useRef(new Animated.Value(1)).current;

  const [email, setEmail] = useState("");
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const animateCta = (toValue: number) => {
    Animated.timing(ctaScale, {
      toValue,
      duration: 100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  async function submit(): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      await requestPasswordReset(normalizedEmail);
      router.replace({
        pathname: "/(auth)/reset-password",
        params: { email: normalizedEmail },
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn’t send that request.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 overflow-hidden bg-white">
      <AuthBackdrop bottom />
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerClassName="mx-auto w-full max-w-[440px] screen-scroll-content justify-start gap-6 px-6 pb-6 pt-3"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-1">
            <View className="h-[62px] items-center justify-center">
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/(auth)/login")
                }
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                className="absolute left-0 top-0 h-7 w-7 items-center justify-center"
              >
                <Text className="text-xl font-medium text-imara-ink">←</Text>
              </Pressable>
              <AuthIllustration kind="recover" />
            </View>
            <View className="items-center gap-2">
              <Text className="text-center text-[22px] font-extrabold tracking-[-0.5px] text-imara-ink">
                Forgot your password?
              </Text>
              <Text className="max-w-[320px] text-center text-[12px] leading-[17px] text-imara-muted">
                No worries! Enter your email address and we’ll send you a reset link.
              </Text>
            </View>
          </View>

          <View className="gap-2">
            <View className={`h-[42px] flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focused ? "border-imara-green" : "border-imara-line"}`}>
                <AppIcon name="mail" size={14} color={UI.muted} />
                <TextInput
                  className="h-full flex-1 text-[12px] text-imara-ink"
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  placeholder="Email address"
                  placeholderTextColor={UI.placeholder}
                  returnKeyType="done"
                  onSubmitEditing={() => void submit()}
                />
            </View>

            {error ? (
              <View className="rounded-[10px] border border-[#EACFCD] bg-[#FBEFEE] px-[13px] py-[10px]">
                <Text className="text-[12px] font-semibold leading-[15px] text-[#A43F3E]">{error}</Text>
              </View>
            ) : null}

            <Animated.View style={{ transform: [{ scale: ctaScale }] }}>
              <Pressable
                onPress={() => void submit()}
                onPressIn={() => animateCta(0.98)}
                onPressOut={() => animateCta(1)}
                disabled={loading}
                accessibilityRole="button"
                className={`mt-0 h-[42px] items-center justify-center rounded-[9px] bg-imara-green ${loading ? "opacity-65" : ""}`}
              >
                {loading ? (
                  <ActivityIndicator color={UI.white} size="small" />
                ) : (
                  <Text className="text-[13px] font-bold text-white">Send Reset Link</Text>
                )}
              </Pressable>
            </Animated.View>
          </View>
          <View className="items-center">
            <Link href="/(auth)/login" asChild>
              <Pressable accessibilityRole="button" hitSlop={10}>
                <Text className="text-[10.5px] font-semibold text-imara-forest">Back to Sign In</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}