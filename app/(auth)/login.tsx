import { ApiError } from "@/api/client";
import { resendVerification, signIn } from "@/auth/auth-api";
import { useAuthStore } from "@/auth/auth-store";
import { AppIcon } from "@/ui/icons";
import { Link, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const COLORS = {
  white: "#FFFFFF",
  headerBg: "#136F3E",
  headerRule: "rgba(255, 255, 255, 0.22)",
  ink: "#1B241E",
  secondary: "#57655B",
  muted: "#7D8A81",
  border: "#DCE5DF",
  green: "#16834A",
  greenPressed: "#11693B",
  errorBg: "#FDF2F2",
  errorBorder: "#F0CFCF",
  errorText: "#9B2C2C",
};

interface LoginScreenProps {
  // Optional: only show the Google option when a real provider handler is supplied.
  onGooglePress?: () => void | Promise<void>;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export default function LoginScreen({ onGooglePress }: LoginScreenProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tablet = width >= 640;
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(
    null,
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  async function submit(): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    if (!password || password.length > 128) {
      setError("Enter your password (up to 128 characters).");
      return;
    }

    setError("");
    setResendMessage("");
    setVerificationRequired(false);
    setLoading(true);

    try {
      const result = await signIn(normalizedEmail, password);
      setAuthenticated(result);
      router.replace("/(app)");
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "We couldn't sign you in.";

      setError(message);
      setVerificationRequired(
        caught instanceof ApiError &&
          caught.status === 403 &&
          message.toLowerCase().includes("verify"),
      );
    } finally {
      setLoading(false);
    }
  }

  async function resendCode(): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setResendMessage("Enter your email address above first.");
      return;
    }

    setLoading(true);
    setResendMessage("");

    try {
      await resendVerification(normalizedEmail);
      router.push({
        pathname: "/(auth)/verify-email",
        params: { email: normalizedEmail },
      });
    } catch (caught) {
      setResendMessage(
        caught instanceof Error
          ? caught.message
          : "We couldn't resend the verification email.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGooglePress(): Promise<void> {
    if (!onGooglePress || loading) return;

    setError("");
    setLoading(true);

    try {
      await onGooglePress();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn't complete Google sign in.",
      );
    } finally {
      setLoading(false);
    }
  }

  const inputBorder = (field: "email" | "password") =>
    focusedField === field ? COLORS.green : COLORS.border;

  const horizontalPad = tablet ? 32 : Math.round(clamp(width * 0.056, 18, 24));
  const headingSize = tablet ? 36 : Math.round(clamp(height * 0.038, 28, 34));
  const headingLineHeight = Math.round(headingSize * 1.15);
  const fieldHeight = Math.round(clamp(height * 0.066, 50, 56));
  const cardTopPad = Math.round(clamp(height * 0.036, 22, 34));
  const cardBottomPad = Math.max(
    Math.round(clamp(height * 0.034, 20, 32)),
    insets.bottom + 12,
  );
  const formGap = Math.round(clamp(height * 0.024, 16, 22));
  const headerTopPad = Math.round(clamp(height * 0.045, 24, 52));
  const headerBottomPad = Math.round(clamp(height * 0.034, 22, 34));
  const sheetRadius = tablet ? 28 : 32;

  return (
    <View className="flex-1" style={{ backgroundColor: COLORS.headerBg }}>
      <StatusBar style="light" />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Clean typographic header */}
          <View
            style={{
              paddingHorizontal: horizontalPad,
              paddingTop: headerTopPad,
              paddingBottom: headerBottomPad,
              backgroundColor: COLORS.headerBg,
            }}
          >
            <View className="mx-auto w-full max-w-[460px]">
              <View className="mb-5 flex-row items-center gap-3">
                <Text
                  maxFontSizeMultiplier={1.25}
                  className="text-[15px] font-extrabold tracking-[2px] text-white"
                >
                  IMARA
                </Text>
                <View
                  style={{ backgroundColor: COLORS.headerRule }}
                  className="h-px flex-1"
                />
              </View>

              <Text
                maxFontSizeMultiplier={1.25}
                style={{
                  fontSize: headingSize,
                  lineHeight: headingLineHeight,
                }}
                className="mb-1.5 font-bold tracking-[-0.8px] text-white"
              >
                Welcome back.
              </Text>
              <Text
                maxFontSizeMultiplier={1.25}
                className="text-[15px] leading-[22px] text-[#E3F5EA]"
              >
                Sign in to your account to continue.
              </Text>
            </View>
          </View>

          {/* Bottom curved card fills the space below the header. */}
          <View
            style={{
              flexGrow: 1,
              borderTopLeftRadius: sheetRadius,
              borderTopRightRadius: sheetRadius,
              paddingHorizontal: horizontalPad,
              paddingTop: cardTopPad,
              paddingBottom: cardBottomPad,
            }}
            className="bg-white"
          >
            <View className="mx-auto w-full max-w-[460px]">
              <View style={{ gap: formGap }}>
                <View className="gap-2">
                  <Text
                    maxFontSizeMultiplier={1.25}
                    className="text-[14px] font-semibold text-[#1B241E]"
                  >
                    Email address
                  </Text>
                  <View
                    style={{
                      height: fieldHeight,
                      borderColor: inputBorder("email"),
                      backgroundColor:
                        focusedField === "email" ? COLORS.white : "#FAFDFB",
                    }}
                    className="flex-row items-center rounded-[14px] border-[1.5px] px-4"
                  >
                    <TextInput
                      maxFontSizeMultiplier={1.3}
                      className="h-full flex-1 text-[16px] text-[#1B241E]"
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setFocusedField("email")}
                      onBlur={() => setFocusedField(null)}
                      autoCapitalize="none"
                      autoComplete="email"
                      autoCorrect={false}
                      keyboardType="email-address"
                      textContentType="emailAddress"
                      accessibilityLabel="Email address"
                      placeholder="you@example.com"
                      placeholderTextColor={COLORS.muted}
                      returnKeyType="next"
                      onSubmitEditing={() => passwordRef.current?.focus()}
                    />
                    <AppIcon
                      name="mail"
                      size={19}
                      color={
                        focusedField === "email" ? COLORS.green : COLORS.muted
                      }
                    />
                  </View>
                </View>

                <View className="gap-2">
                  <View className="flex-row items-center justify-between">
                    <Text
                      maxFontSizeMultiplier={1.25}
                      className="text-[14px] font-semibold text-[#1B241E]"
                    >
                      Password
                    </Text>
                    <Link href="/(auth)/forgot-password" asChild>
                      <Pressable hitSlop={8} className="py-0.5">
                        <Text
                          maxFontSizeMultiplier={1.25}
                          className="text-[14px] font-semibold text-[#16834A]"
                        >
                          Forgot password?
                        </Text>
                      </Pressable>
                    </Link>
                  </View>

                  <View
                    style={{
                      height: fieldHeight,
                      borderColor: inputBorder("password"),
                      backgroundColor:
                        focusedField === "password" ? COLORS.white : "#FAFDFB",
                    }}
                    className="flex-row items-center rounded-[14px] border-[1.5px] px-4"
                  >
                    <TextInput
                      ref={passwordRef}
                      maxFontSizeMultiplier={1.3}
                      className="h-full flex-1 text-[16px] text-[#1B241E]"
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField(null)}
                      autoCapitalize="none"
                      autoComplete="current-password"
                      autoCorrect={false}
                      textContentType="password"
                      secureTextEntry={!showPassword}
                      accessibilityLabel="Password"
                      placeholder="Enter your password"
                      placeholderTextColor={COLORS.muted}
                      returnKeyType="done"
                      onSubmitEditing={() => void submit()}
                    />
                    <Pressable
                      onPress={() => setShowPassword((current) => !current)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="min-h-10 justify-center pl-3"
                    >
                      <AppIcon
                        name={showPassword ? "eyeOff" : "eye"}
                        size={19}
                        color={COLORS.secondary}
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Authentication feedback */}
                {error && !verificationRequired ? (
                  <View
                    className="rounded-[14px] border px-4 py-3.5"
                    style={{
                      backgroundColor: COLORS.errorBg,
                      borderColor: COLORS.errorBorder,
                    }}
                    accessibilityLiveRegion="polite"
                  >
                    <Text
                      maxFontSizeMultiplier={1.25}
                      className="text-[14px] leading-[20px] font-medium"
                      style={{ color: COLORS.errorText }}
                    >
                      {error}
                    </Text>
                  </View>
                ) : null}

                {verificationRequired ? (
                  <View className="gap-3 rounded-[14px] border border-[#DCE5DF] bg-[#FAFDFB] p-4">
                    <Text
                      maxFontSizeMultiplier={1.25}
                      className="text-[15px] font-semibold text-[#1B241E]"
                    >
                      Verify your email
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.25}
                      className="text-[14px] leading-[20px] text-[#57655B]"
                    >
                      {error ||
                        "Please verify your email address before signing in."}
                    </Text>
                    {resendMessage ? (
                      <Text
                        maxFontSizeMultiplier={1.25}
                        className="text-[14px] font-medium text-[#16834A]"
                      >
                        {resendMessage}
                      </Text>
                    ) : null}
                    <View className="flex-row flex-wrap gap-2.5 pt-0.5">
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: "/(auth)/verify-email",
                            params: { email: email.trim().toLowerCase() },
                          })
                        }
                        className="rounded-[12px] bg-[#16834A] px-4 py-3 active:bg-[#11693B]"
                      >
                        <Text
                          maxFontSizeMultiplier={1.25}
                          className="text-[14px] font-semibold text-white"
                        >
                          Enter code
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void resendCode()}
                        disabled={loading}
                        className="rounded-[12px] border border-[#DCE5DF] bg-white px-4 py-3"
                      >
                        <Text
                          maxFontSizeMultiplier={1.25}
                          className="text-[14px] font-semibold text-[#1B241E]"
                        >
                          Resend email
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {/* Primary action */}
                <Pressable
                  onPress={() => void submit()}
                  disabled={loading}
                  accessibilityRole="button"
                  style={{ height: fieldHeight }}
                  className={`mt-1 items-center justify-center rounded-[14px] bg-[#16834A] active:scale-[0.99] active:bg-[#11693B] ${
                    loading ? "opacity-60" : ""
                  }`}
                >
                  {loading ? (
                    <ActivityIndicator color={COLORS.white} size="small" />
                  ) : (
                    <Text
                      maxFontSizeMultiplier={1.25}
                      className="text-[16px] font-semibold tracking-[0.2px] text-white"
                    >
                      Sign in
                    </Text>
                  )}
                </Pressable>

                {/* Optional social sign-in; hidden unless configured */}
                {onGooglePress ? (
                  <>
                    <View className="my-0.5 flex-row items-center gap-3">
                      <View className="h-px flex-1 bg-[#DCE5DF]" />
                      <Text
                        maxFontSizeMultiplier={1.25}
                        className="text-[13px] font-medium text-[#7D8A81]"
                      >
                        or continue with
                      </Text>
                      <View className="h-px flex-1 bg-[#DCE5DF]" />
                    </View>
                    <Pressable
                      onPress={() => void handleGooglePress()}
                      disabled={loading}
                      accessibilityRole="button"
                      style={{ height: Math.round(fieldHeight * 0.94) }}
                      className="flex-row items-center justify-center gap-2.5 rounded-[14px] border-[1.5px] border-[#DCE5DF] bg-white active:bg-[#FAFDFB]"
                    >
                      <Text className="text-[17px] font-bold text-[#4285F4]">
                        G
                      </Text>
                      <Text
                        maxFontSizeMultiplier={1.25}
                        className="text-[15px] font-semibold text-[#1B241E]"
                      >
                        Continue with Google
                      </Text>
                    </Pressable>
                  </>
                ) : null}
              </View>

              {/* Footer */}
              <View
                style={{ marginTop: Math.round(formGap * 1.15) }}
                className="flex-row flex-wrap items-center justify-center border-t border-[#E6ECE8] pt-4"
              >
                <Text
                  maxFontSizeMultiplier={1.25}
                  className="text-[14px] text-[#57655B]"
                >
                  New to IMARA?{" "}
                </Text>
                <Link href="/(auth)/register" asChild>
                  <Pressable hitSlop={10} className="py-1">
                    <Text
                      maxFontSizeMultiplier={1.25}
                      className="text-[14px] font-semibold text-[#16834A]"
                    >
                      Create an account
                    </Text>
                  </Pressable>
                </Link>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}