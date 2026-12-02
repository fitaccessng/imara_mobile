import { register, signIn } from "@/auth/auth-api";
import { useAuthStore } from "@/auth/auth-store";
import { Link, router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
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

type AccountType = "PERSONAL" | "BUSINESS";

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
  linkAccent: "#116a3d",
  googleBlue: "#4285F4",
  errorBg: "#FBEFEE",
  errorBorder: "#EACFCD",
  errorInk: "#A43F3E",
};

interface RegisterScreenProps {
  onGooglePress?: () => void | Promise<void>;
  onApplePress?: () => void | Promise<void>;
}

export default function RegisterScreen({
  onGooglePress,
  onApplePress,
}: RegisterScreenProps) {
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);

  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const workspaceRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const referralRef = useRef<ComponentRef<typeof TextInput>>(null);
  const ctaScale = useRef(new Animated.Value(1)).current;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accountType, setAccountType] = useState<AccountType>("PERSONAL");
  const [workspaceName, setWorkspaceName] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [focusedField, setFocusedField] = useState<
    "name" | "workspace" | "email" | "password" | "referral" | null
  >(null);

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
    if (!name.trim() || name.trim().length > 120) {
      setError("Enter your name using 1–120 characters.");
      return;
    }
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      normalizedEmail.length > 320
    ) {
      setError("Enter a valid email address.");
      return;
    }
    if (
      password.length < 8 ||
      password.length > 128 ||
      !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])/.test(password)
    ) {
      setError(
        "Use 8–128 characters, including uppercase and lowercase letters, a number, and a symbol.",
      );
      return;
    }
    if (accountType === "BUSINESS" && workspaceName.trim().length > 160) {
      setError("Use 160 characters or fewer for your workspace name.");
      return;
    }
    if (referralCode && !/^[A-Za-z0-9]{8,32}$/.test(referralCode.trim())) {
      setError("Referral codes must be 8–32 letters or numbers.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please agree to the Terms of Service and Privacy Policy.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await register({
        name: name.trim(),
        email: normalizedEmail,
        password,
        accountType,
        ...(accountType === "BUSINESS" && workspaceName.trim()
          ? { workspaceName: workspaceName.trim() }
          : {}),
        ...(referralCode.trim() ? { referralCode: referralCode.trim() } : {}),
      });

      if (result.emailVerified) {
        const authResult = await signIn(normalizedEmail, password);
        setAuthenticated(authResult);
        router.replace("/(app)");
        return;
      }

      router.replace({
        pathname: "/(auth)/verify-email",
        params: { email: normalizedEmail },
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn’t create your account.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleProviderPress(
    handler?: () => void | Promise<void>,
    providerName?: string,
  ): Promise<void> {
    if (loading) return;
    setError("");
    if (handler) {
      setLoading(true);
      try {
        await handler();
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : `We couldn’t complete ${providerName ?? "provider"} sign up.`,
        );
      } finally {
        setLoading(false);
      }
      return;
    }
    setError(`${providerName ?? "SSO"} sign-up is not configured yet.`);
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
          contentContainerClassName="mx-auto w-full max-w-[440px] screen-scroll-content justify-start gap-5 px-6 pb-6 pt-3"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-5">
            <View className="min-h-7 flex-row items-center">
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/")
                }
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                className="h-7 w-7 items-center justify-center"
              >
                <Text className="text-xl font-medium text-imara-ink">←</Text>
              </Pressable>
            </View>
            <View className="gap-[14px]">
              <Text className="text-[22px] font-extrabold leading-[30px] tracking-[-0.55px] text-imara-ink">
                Make room for{"\n"}everything that{"\n"}
                <Text className="text-imara-green">matters.</Text>
              </Text>
              <Text className="max-w-[300px] text-[12px] leading-4 text-imara-muted">
                Create your IMARA account and get started in minutes.
              </Text>
            </View>
          </View>

          {/* Form Fields */}
          <View className="mt-5 gap-[9px]">
            {/* Full Name */}
            <View>
              <View className={`h-[42px] flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focusedField === "name" ? "border-imara-green" : "border-imara-line"}`}>
                <AppIcon name="person" size={14} color={UI.muted} />
                <TextInput
                className="h-full flex-1 text-[12px] text-imara-ink"
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  accessibilityLabel="Full name"
                  placeholder="Full Name"
                  placeholderTextColor={UI.placeholder}
                  returnKeyType="next"
                  onSubmitEditing={() =>
                    accountType === "BUSINESS"
                      ? workspaceRef.current?.focus()
                      : emailRef.current?.focus()
                  }
                />
              </View>
            </View>

            {/* Workspace Name (Business Only) */}
            {accountType === "BUSINESS" ? (
              <View>
                <View
                  className={`h-[42px] flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focusedField === "workspace" ? "border-imara-green" : "border-imara-line"}`}
                >
                  <AppIcon name="workspace" size={14} color={UI.muted} />
                  <TextInput
                    ref={workspaceRef}
                    className="h-full flex-1 text-[12px] text-imara-ink"
                    value={workspaceName}
                    onChangeText={setWorkspaceName}
                    onFocus={() => setFocusedField("workspace")}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="words"
                    placeholder="Your company or team"
                    placeholderTextColor={UI.placeholder}
                    maxLength={160}
                    returnKeyType="next"
                    onSubmitEditing={() => emailRef.current?.focus()}
                  />
                </View>
              </View>
            ) : null}

            {/* Email Address */}
            <View>
              <View
                className={`h-[42px] flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focusedField === "email" ? "border-imara-green" : "border-imara-line"}`}
              >
                <AppIcon name="mail" size={14} color={UI.muted} />
                <TextInput
                  ref={emailRef}
                  className="h-full flex-1 text-[12px] text-imara-ink"
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  accessibilityLabel="Email address"
                  placeholder="Email Address"
                  placeholderTextColor={UI.placeholder}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
              </View>
            </View>

            {/* Password */}
            <View>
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
                  accessibilityLabel="Password"
                  placeholder="Password"
                  placeholderTextColor={UI.placeholder}
                  returnKeyType="next"
                  onSubmitEditing={() => referralRef.current?.focus()}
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

            {/* Referral Code */}
            {accountType === "BUSINESS" ? (
            <View>
              <View
                className={`h-[42px] flex-row items-center gap-[10px] rounded-[11px] border bg-white px-[10px] ${focusedField === "referral" ? "border-imara-green" : "border-imara-line"}`}
              >
                <AppIcon name="approval" size={14} color={UI.muted} />
                <TextInput
                  ref={referralRef}
                  className="h-full flex-1 text-[12px] text-imara-ink"
                  value={referralCode}
                  onChangeText={setReferralCode}
                  onFocus={() => setFocusedField("referral")}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="characters"
                  placeholder="Enter Referral Code"
                  placeholderTextColor={UI.placeholder}
                  maxLength={32}
                  returnKeyType="done"
                  onSubmitEditing={() => void submit()}
                />
              </View>
            </View>
            ) : null}
          </View>

          <View className="mt-3 gap-1">
            <Pressable
              onPress={() => setAccountType((type) => type === "PERSONAL" ? "BUSINESS" : "PERSONAL")}
              accessibilityRole="button"
              hitSlop={6}
              className="self-end py-0.5"
            >
              <Text className="text-[11px] font-semibold text-imara-forest">
                {accountType === "PERSONAL" ? "Creating a team workspace?" : "Use a personal account"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setAcceptedTerms((accepted) => !accepted)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acceptedTerms }}
              className="min-h-11 flex-row items-center gap-3 rounded-xl px-1"
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded-md border ${
                  acceptedTerms
                    ? "border-imara-green bg-imara-green"
                    : "border-imara-line bg-white"
                }`}
              >
                {acceptedTerms ? (
                  <Text className="text-xs font-bold text-white">✓</Text>
                ) : null}
              </View>
              <Text className="flex-1 text-[11px] leading-[15px] text-imara-muted">
                I agree to the{" "}
                <Text
                  accessibilityRole="link"
                  onPress={() =>
                    router.push({ pathname: "/marketing", params: { page: "terms" } })
                  }
                  className="font-bold text-imara-forest"
                >
                  Terms of Service
                </Text>{" "}
                and{" "}
                <Text
                  accessibilityRole="link"
                  onPress={() =>
                    router.push({ pathname: "/marketing", params: { page: "privacy" } })
                  }
                  className="font-bold text-imara-forest"
                >
                  Privacy Policy
                </Text>
                .
              </Text>
            </Pressable>

            {/* Error Box */}
            {error ? (
              <View className="rounded-[10px] border border-[#EACFCD] bg-[#FBEFEE] px-[10px] py-[7px]">
                <Text className="text-[12px] font-semibold leading-[15px] text-[#A43F3E]">{error}</Text>
              </View>
            ) : null}

            {/* Primary Green Pill CTA */}
            <Animated.View style={{ transform: [{ scale: ctaScale }] }}>
              <Pressable
                onPress={() => void submit()}
                onPressIn={() => animateCta(0.98)}
                onPressOut={() => animateCta(1)}
                disabled={loading}
                accessibilityRole="button"
                className={`h-11 items-center justify-center rounded-[9px] bg-imara-green ${loading ? "opacity-65" : ""}`}
              >
                {loading ? (
                  <ActivityIndicator color={UI.white} size="small" />
                ) : (
                  <Text className="text-[12.5px] font-bold text-white">Create Account</Text>
                )}
              </Pressable>
            </Animated.View>

            <View className="flex-row flex-wrap items-center justify-center gap-[5px] pt-5">
              <Text className="text-[11px] text-imara-muted">Already have an account?</Text>
              <Link href="/(auth)/login" asChild>
                <Pressable accessibilityRole="button" hitSlop={10}>
                  <Text className="text-[10.5px] font-semibold text-imara-forest">Sign in</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}