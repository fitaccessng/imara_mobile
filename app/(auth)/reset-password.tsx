import { resetPassword } from "@/auth/auth-api";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { StatusBar } from "expo-status-bar";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AuthBackdrop } from "@/ui/AuthBackdrop";
import { AppIcon } from "@/ui/icons";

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

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();

  const codeRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const ctaScale = useRef(new Animated.Value(1)).current;

  const [email, setEmail] = useState(params.email ?? "");
  const [code, setCode] = useState("");
  const [codeModalVisible, setCodeModalVisible] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<
    "email" | "code" | "password" | "confirmPassword" | null
  >(null);

  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const passwordRequirements = [
    { label: "At least 12 characters", met: password.length >= 12 },
    { label: "Include a number", met: /\d/.test(password) },
    { label: "Include a special character", met: /[^A-Za-z0-9\s]/.test(password) },
  ];
  const passwordStrength = passwordRequirements.filter(({ met }) => met).length;
  const strengthLabel =
    passwordStrength === 0
      ? "Add the requirements below"
      : passwordStrength === 1
        ? "Good start"
        : passwordStrength === 2
          ? "Good"
          : "Strong";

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
    if (password.length < 12 || password.length > 128) {
      setError("Use a password between 12 and 128 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError("");
      setCodeModalVisible(true);
      return;
    }

    setLoading(true);
    setError("");
    try {
      await resetPassword(normalizedEmail, code, password);
      setComplete(true);
      setCodeModalVisible(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn’t reset your password.",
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
          <View className="gap-1">
            <Text className="text-[22px] font-extrabold tracking-[-0.5px] text-imara-ink">
              {complete ? "You’re back in control" : "Create a new password"}
            </Text>
            <Text className="max-w-[340px] text-[12px] leading-[17px] text-imara-muted">
              {complete
                ? "Your password has been updated. Sign in with your new details."
                : "Your new password must be strong and secure."}
            </Text>
          </View>

          {complete ? (
            <View className="gap-[11px]">
            <View className="rounded-[10px] border border-[#D6E4D9] bg-[#EAF3EC] px-[10px] py-[7px]">
              <Text className="text-center text-[12px] font-semibold leading-[15px] text-imara-forest">
                  Your password has been reset successfully.
                </Text>
              </View>

              <Animated.View style={{ transform: [{ scale: ctaScale }] }}>
                <Pressable
                  onPress={() => router.replace("/(auth)/login")}
                  onPressIn={() => animateCta(0.98)}
                  onPressOut={() => animateCta(1)}
                  accessibilityRole="button"
                  className="h-[42px] items-center justify-center rounded-[9px] bg-imara-green"
                >
                  <Text className="text-[12.5px] font-bold text-white">Go to Sign In</Text>
                </Pressable>
              </Animated.View>
            </View>
          ) : (
            <View className="gap-[9px]">
              {/* New Password */}
              <View className="gap-1">
                <Text className="ml-1 text-[11px] font-semibold text-imara-ink">New Password</Text>
                <View
                  className={`h-[42px] flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focusedField === "password" ? "border-imara-green" : "border-imara-line"}`}
                >
                  <AppIcon name="lock" size={14} color={UI.muted} />
                  <TextInput
                    ref={passwordRef}
                    className="h-full flex-1 text-[12px] text-imara-ink"
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="none"
                    autoComplete="new-password"
                    textContentType="newPassword"
                    secureTextEntry={!showPassword}
                    placeholder="New password"
                    placeholderTextColor={UI.placeholder}
                    returnKeyType="next"
                    onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="min-h-[30px] min-w-6 items-center justify-center"
                  >
                    <AppIcon
                      name={showPassword ? "eyeOff" : "eye"}
                      size={15}
                      color={UI.muted}
                    />
                  </Pressable>
                </View>
              </View>

              {/* Confirm New Password */}
              <View className="gap-1">
                <Text className="ml-1 text-[11px] font-semibold text-imara-ink">Confirm New Password</Text>
                <View
                  className={`h-[42px] flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focusedField === "confirmPassword" ? "border-imara-green" : "border-imara-line"}`}
                >
                  <AppIcon name="lock" size={14} color={UI.muted} />
                  <TextInput
                    ref={confirmPasswordRef}
                    className="h-full flex-1 text-[12px] text-imara-ink"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    onFocus={() => setFocusedField("confirmPassword")}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="none"
                    autoComplete="new-password"
                    textContentType="newPassword"
                    secureTextEntry={!showConfirmPassword}
                    placeholder="Confirm new password"
                    placeholderTextColor={UI.placeholder}
                    returnKeyType="done"
                    onSubmitEditing={() => void submit()}
                  />
                  <Pressable
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showConfirmPassword
                        ? "Hide confirmed password"
                        : "Show confirmed password"
                    }
                    className="min-h-[30px] min-w-6 items-center justify-center"
                  >
                    <AppIcon
                      name={showConfirmPassword ? "eyeOff" : "eye"}
                      size={15}
                      color={UI.muted}
                    />
                  </Pressable>
                </View>
              </View>

              <View className="gap-[3px] pt-px">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[10px] font-semibold text-imara-ink">Password strength</Text>
                  <Text className="text-[10px] font-bold text-imara-forest">{strengthLabel}</Text>
                </View>
                <View className="h-[3px] overflow-hidden rounded-sm bg-imara-wash">
                  <View
                    className="h-full rounded-sm bg-imara-green"
                    style={{ width: `${(passwordStrength / 3) * 100}%` }}
                  />
                </View>
                {passwordRequirements.map(({ label, met }) => (
                  <View key={label} className="min-h-[14px] flex-row items-center gap-[5px]">
                    <AppIcon
                      name="checkCircle"
                      size={11}
                      color={met ? UI.primaryButton : UI.pillBorder}
                    />
                    <Text className="text-[10px] text-imara-ink">{label}</Text>
                  </View>
                ))}
              </View>

              {/* Error Box */}
              {error ? (
                <View className="rounded-[10px] border border-[#EACFCD] bg-[#FBEFEE] px-[10px] py-[7px]">
                  <Text className="text-[12px] font-semibold leading-[15px] text-[#A43F3E]">{error}</Text>
                </View>
              ) : null}

            </View>
          )}

          {!complete ? (
            <Animated.View style={{ transform: [{ scale: ctaScale }] }}>
              <Pressable
                onPress={() => void submit()}
                onPressIn={() => animateCta(0.98)}
                onPressOut={() => animateCta(1)}
                disabled={loading}
                accessibilityRole="button"
                className={`h-[42px] items-center justify-center rounded-[9px] bg-imara-green ${loading ? "opacity-65" : ""}`}
              >
                {loading ? (
                  <ActivityIndicator color={UI.white} size="small" />
                ) : (
                  <Text className="text-[12.5px] font-bold text-white">Update Password</Text>
                )}
              </Pressable>
            </Animated.View>
          ) : null}

        </ScrollView>
        <Modal
          visible={codeModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setCodeModalVisible(false)}
        >
          <View className="flex-1 justify-center bg-[#121C1659] p-[22px]">
            <View className="mx-auto w-full max-w-[380px] gap-3 rounded-2xl bg-white p-[18px]">
              <Text className="text-[18px] font-extrabold text-imara-ink">Enter your reset code</Text>
              <Text className="text-[12px] leading-[17px] text-imara-muted">
                Enter the six-digit code sent to {email}.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setCodeModalVisible(false);
                  router.replace("/(auth)/forgot-password");
                }}
              >
                <Text className="text-[11px] font-semibold text-imara-forest">Request a new code</Text>
              </Pressable>
              <View className="h-[42px] flex-row items-center gap-[10px] rounded-[11px] border border-imara-line bg-white px-[10px]">
                <AppIcon name="mail" size={14} color={UI.muted} />
                <TextInput
                  ref={codeRef}
                  className="h-full flex-1 text-[16px] font-bold tracking-[5px] text-imara-ink"
                  value={code}
                  onChangeText={(value) => {
                    setCode(value.replace(/\D/g, "").slice(0, 6));
                    setError("");
                  }}
                  autoFocus
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  placeholder="000000"
                  placeholderTextColor={UI.placeholder}
                  maxLength={6}
                  returnKeyType="done"
                  onSubmitEditing={() => void submit()}
                  accessibilityLabel="Six-digit password reset code"
                />
              </View>
              {error ? (
                <View className="rounded-[10px] border border-[#EACFCD] bg-[#FBEFEE] px-[10px] py-[7px]">
                  <Text className="text-[12px] font-semibold leading-[15px] text-[#A43F3E]">{error}</Text>
                </View>
              ) : null}
              <View className="flex-row items-center justify-end gap-[10px]">
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setCodeModalVisible(false)}
                  className="min-h-[42px] justify-center px-3"
                >
                  <Text className="text-[11px] font-semibold text-imara-muted">Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={loading}
                  onPress={() => void submit()}
                  className={`h-[42px] flex-1 items-center justify-center rounded-[9px] bg-imara-green ${loading ? "opacity-65" : ""}`}
                >
                  {loading ? (
                    <ActivityIndicator color={UI.white} size="small" />
                  ) : (
                    <Text className="text-[12.5px] font-bold text-white">Update password</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
