import { resendVerification, verifyEmailCode } from "@/auth/auth-api";
import { useAuthStore } from "@/auth/auth-store";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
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
  accentSoftBg: "#EAF3EC",
  accentSoftBorder: "#D6E4D9",
  accentSoftInk: "#116a3d",
  linkAccent: "#116a3d",
  errorBg: "#FBEFEE",
  errorBorder: "#EACFCD",
  errorInk: "#A43F3E",
};

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);

  const codeRef = useRef<ComponentRef<typeof TextInput>>(null);
  const ctaScale = useRef(new Animated.Value(1)).current;

  const [email, setEmail] = useState(params.email ?? "");
  const [emailEditable, setEmailEditable] = useState(!params.email);
  const [code, setCode] = useState("");
  const [resendCountdown, setResendCountdown] = useState(59);
  const [focusedField, setFocusedField] = useState<"email" | "code" | null>(
    null,
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendCountdown === 0) return;
    const timer = setInterval(() => {
      setResendCountdown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const animateCta = (toValue: number) => {
    Animated.timing(ctaScale, {
      toValue,
      duration: 100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  async function verify(): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter the email address you used to register.");
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the six-digit code from your email.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    try {
      const result = await verifyEmailCode(normalizedEmail, code);
      setAuthenticated(result);
      router.replace("/(app)");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn’t verify your email.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function resend(): Promise<void> {
    if (loading || resendCountdown > 0) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address first.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    try {
      await resendVerification(normalizedEmail);
      setMessage("If the address needs verification, a new code will be sent.");
      setResendCountdown(59);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn’t resend the verification email.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 overflow-hidden bg-white">
      <AuthBackdrop />
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerClassName="mx-auto w-full max-w-[440px] screen-scroll-content justify-start gap-4 px-6 pb-6 pt-3"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-2">
            <View className="min-h-7 flex-row items-center">
              <Pressable
                onPress={() =>
                  router.canGoBack()
                    ? router.back()
                    : router.replace("/(auth)/login")
                }
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                className="h-7 w-7 items-center justify-center"
              >
                <Text className="text-xl font-medium text-imara-ink">←</Text>
              </Pressable>
            </View>

            <View className="items-center">
              <AuthIllustration kind="verify" />
            </View>

            <View className="items-center gap-2">
              <Text className="text-[22px] font-extrabold tracking-[-0.5px] text-imara-ink">
                Check your inbox
              </Text>
              <Text className="max-w-[280px] text-center text-[12px] leading-[17px] text-imara-muted">
                Enter the six-digit verification code sent to your email address.
              </Text>
            </View>
          </View>

          {/* Form Section */}
          <View className="gap-3">
            {/* Email Address */}
            {emailEditable ? (
              <View>
                <View
                  className={`h-[42px] flex-1 flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focusedField === "email" ? "border-imara-green" : "border-imara-line"}`}
                >
                  <AppIcon name="mail" size={14} color={UI.muted} />
                  <TextInput
                    className="h-full flex-1 text-[12px] text-imara-ink"
                    value={email}
                    onChangeText={(value) => {
                      setEmail(value);
                      setResendCountdown(0);
                    }}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    placeholder="Email address"
                    placeholderTextColor={UI.placeholder}
                    returnKeyType="next"
                    onSubmitEditing={() => codeRef.current?.focus()}
                  />
                </View>
              </View>
            ) : null}

            {/* Six-Digit Code */}
            <View>
              <View className="relative h-11">
                <View pointerEvents="none" className="flex-row gap-[6px]">
                  {Array.from({ length: 6 }, (_, index) => (
                    <View
                      key={index}
                      className={`h-[44px] flex-1 items-center justify-center rounded-lg border bg-white ${
                        focusedField === "code" && index === Math.min(code.length, 5)
                          ? "border-imara-green"
                          : "border-imara-line"
                      }`}
                    >
                      <Text className="text-[16px] font-semibold tracking-[1px] text-imara-ink">
                        {code[index] ?? ""}
                      </Text>
                    </View>
                  ))}
                </View>
                <TextInput
                  ref={codeRef}
                  className="absolute inset-0 h-11 opacity-0 bg-transparent text-transparent"
                  value={code}
                  onChangeText={(value) =>
                    setCode(value.replace(/\D/g, "").slice(0, 6))
                  }
                  onFocus={() => setFocusedField("code")}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="none"
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  placeholder=""
                  placeholderTextColor={UI.placeholder}
                  maxLength={6}
                  returnKeyType="done"
                  onSubmitEditing={() => void verify()}
                  accessibilityLabel="Six-digit verification code"
                />
              </View>
            </View>

            {/* Error Notice */}
            {error ? (
              <View className="rounded-[10px] border border-[#F1D5D5] bg-[#FDF3F3] px-[10px] py-[7px]">
                <Text className="text-[12px] font-semibold leading-[15px] text-[#9B2C2C]">{error}</Text>
              </View>
            ) : null}

            {/* Success / Status Notice */}
            {message ? (
              <View className="rounded-[10px] border border-[#D6E4D9] bg-[#EAF3EC] px-[10px] py-2">
              <Text className="text-[12px] font-semibold leading-[15px] text-imara-forest">{message}</Text>
              </View>
            ) : null}

          </View>

          <View className="w-full gap-[3px] pt-1">
            <Pressable
              onPress={() => void resend()}
              disabled={loading || resendCountdown > 0}
              accessibilityRole="button"
              hitSlop={10}
              className="self-center"
            >
              <Text
                className={`py-1 text-[10.5px] font-semibold text-imara-muted ${loading || resendCountdown > 0 ? "opacity-65" : ""}`}
              >
                {resendCountdown > 0
                  ? `Resend code in 00:${String(resendCountdown).padStart(2, "0")}`
                  : "Send a new verification code"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setEmailEditable((editable) => !editable);
                setResendCountdown(0);
              }}
              hitSlop={8}
              className="self-center"
            >
              <Text className="text-[10.5px] font-bold text-imara-forest">
                {emailEditable ? "Done" : "Change email address"}
              </Text>
            </Pressable>
            <Animated.View className="w-full" style={{ transform: [{ scale: ctaScale }] }}>
              <Pressable
                onPress={() => void verify()}
                onPressIn={() => animateCta(0.98)}
                onPressOut={() => animateCta(1)}
                disabled={loading}
                accessibilityRole="button"
                className={`h-[42px] w-full items-center justify-center rounded-[9px] bg-imara-green ${loading ? "opacity-65" : ""}`}
              >
                {loading ? (
                  <ActivityIndicator color={UI.white} size="small" />
                ) : (
                  <Text className="text-[13px] font-bold text-white">Verify Email</Text>
                )}
              </Pressable>
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
