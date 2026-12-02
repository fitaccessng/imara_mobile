import type { ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import { useState } from "react";
import { router, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppIcon, type IconName } from "@/ui/icons";
import { colors, controlSize, radii, spacing, typography } from "@/ui/theme";

export function BrandMark() {
  return (
    <View style={styles.brandRow}>
      <View
        style={styles.brandMark}
        {...(Platform.OS === "web" ? {} : { accessibilityElementsHidden: true })}
      >
        <View style={styles.leafLarge} />
        <View style={styles.leafSmall} />
      </View>
      <Text style={styles.brandName}>IMARA</Text>
      <View style={styles.brandDot} />
    </View>
  );
}

export function AuthFrame({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView edges={["top"]} className="screen-root bg-imara-canvas">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerClassName="screen-scroll-content"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.frame}>
            <View style={styles.topRow}>
              <BrandMark />
              <View style={styles.privatePill}>
                <View style={styles.privateDot} />
                <Text style={styles.privateText}>PRIVATE BY DESIGN</Text>
              </View>
            </View>

            <View style={styles.hero}>
                <View style={styles.eyebrowWrap}>
                <View style={styles.eyebrowDot} />
                <Text style={styles.eyebrow}>{eyebrow}</Text>
              </View>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.description}>{description}</Text>
            </View>

            <View style={styles.formCard}>{children}</View>

            <Text style={styles.footer}>Your work and moments, together in one place.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Field({
  label,
  error,
  style,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = Boolean(props.secureTextEntry);

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputWrap, error ? styles.inputError : null]}>
        <TextInput
          {...props}
          accessibilityLabel={label}
          placeholderTextColor="#98A39B"
          selectionColor={colors.green}
          secureTextEntry={isPassword && !passwordVisible}
          style={[styles.input, style]}
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? "Hide password" : "Show password"}
            accessibilityState={{ selected: passwordVisible }}
            hitSlop={10}
            onPress={() => setPasswordVisible((visible) => !visible)}
            style={styles.passwordToggle}
          >
            <Text style={styles.passwordToggleText}>{passwordVisible ? "Hide" : "Show"}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function PageHeader({
  title,
  fallbackHref = "/(app)",
  onBack,
  subtitle,
  eyebrow,
  icon,
  action,
  showBack = true,
}: {
  title: string;
  fallbackHref?: Href;
  onBack?: () => void;
  subtitle?: string;
  eyebrow?: string;
  icon?: IconName;
  action?: ReactNode;
  showBack?: boolean;
}) {
  const subtitleIndent = (showBack ? 54 : 0) + (icon ? 44 : 0);

  function goBack() {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallbackHref);
    }
  }

  return (
    <View style={styles.pageHeader}>
      <View style={styles.pageHeaderTop}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Back from ${title}`}
            hitSlop={8}
            onPress={goBack}
            style={styles.pageHeaderBack}
          >
            <AppIcon name="arrow" size={18} color={colors.ink} />
          </Pressable>
        ) : null}
        {icon ? (
          <View style={styles.pageHeaderIcon}>
            <AppIcon name={icon} size={18} color={colors.greenDark} />
          </View>
        ) : null}
        <View style={styles.pageHeaderCopy}>
          {eyebrow ? <Text numberOfLines={1} style={styles.pageHeaderEyebrow}>{eyebrow}</Text> : null}
          <Text numberOfLines={2} style={styles.pageHeaderTitle}>{title}</Text>
        </View>
        {action ? <View style={styles.pageHeaderActions}>{action}</View> : null}
      </View>
      {subtitle ? (
        <Text style={[styles.pageHeaderSubtitle, { paddingLeft: subtitleIndent }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionHeading({
  title,
  eyebrow,
  action,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionHeadingCopy}>
        {eyebrow ? <Text style={styles.sectionHeadingEyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionHeadingTitle}>{title}</Text>
      </View>
      {action ? <View style={styles.sectionHeadingAction}>{action}</View> : null}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <View style={styles.emptyState}>
      {icon ? (
        <View style={styles.emptyStateIcon}>
          <AppIcon name={icon} size={22} color={colors.greenDark} />
        </View>
      ) : null}
      <Text style={styles.emptyStateTitle}>{title}</Text>
      <Text style={styles.emptyStateDescription}>{description}</Text>
      {action ? <View style={styles.emptyStateAction}>{action}</View> : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed && !isDisabled ? styles.primaryButtonPressed : null,
        isDisabled ? styles.buttonDisabled : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.surface} />
      ) : (
        <>
          <Text style={styles.primaryButtonText}>{title}</Text>
          <Text style={styles.buttonArrow}>›</Text>
        </>
      )}
    </Pressable>
  );
}

export function TextLink({
  title,
  onPress,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.textLink, pressed ? styles.linkPressed : null]}
    >
      <Text style={[styles.textLinkText, disabled ? styles.linkDisabled : null]}>{title}</Text>
    </Pressable>
  );
}

export function Notice({ children, success = false }: { children: string; success?: boolean }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, success ? styles.noticeSuccess : styles.noticeError]}
    >
      <Text style={[styles.noticeText, success ? styles.noticeSuccessText : null]}>{children}</Text>
    </View>
  );
}

export function ScreenMessage({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <SafeAreaView className="screen-root items-center justify-start gap-[18px] bg-imara-canvas p-7">
      <BrandMark />
      <Text style={styles.messageTitle}>{title}</Text>
      <Text style={styles.messageBody}>{message}</Text>
      {action}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandMark: {
    width: 35,
    height: 35,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  leafLarge: {
    width: 12,
    height: 19,
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
    transform: [{ rotate: "42deg" }, { translateX: -1 }],
  },
  leafSmall: {
    position: "absolute",
    width: 7,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#BEE6C8",
    transform: [{ rotate: "-38deg" }, { translateX: 6 }, { translateY: 3 }],
  },
  brandName: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  brandDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.green,
    alignSelf: "flex-end",
    marginBottom: 8,
    marginLeft: -7,
  },
  privatePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: "#FBFCF9",
  },
  privateDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  privateText: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  hero: {
    minHeight: 0,
    justifyContent: "flex-end",
    paddingTop: spacing.section,
    paddingBottom: spacing.xxl,
  },
  eyebrowWrap: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 13,
  },
  eyebrowDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  eyebrow: {
    color: colors.greenDark,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  title: {
    ...typography.title,
    maxWidth: 340,
  },
  description: {
    ...typography.caption,
    marginTop: 9,
    maxWidth: 370,
    fontSize: 14,
    lineHeight: 21,
  },
  formCard: {
    gap: 16,
    borderRadius: 0,
    backgroundColor: "transparent",
    padding: 0,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    ...typography.label,
  },
  input: {
    flex: 1,
    minHeight: controlSize.field,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15,
  },
  inputWrap: {
    minHeight: controlSize.field + 2,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.md,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#FFFFFF",
  },
  inputError: {
    borderColor: colors.red,
  },
  passwordToggle: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  passwordToggleText: {
    color: colors.greenDark,
    fontSize: 13,
    fontWeight: "700",
  },
  fieldError: {
    color: colors.red,
    fontSize: 12,
  },
  primaryButton: {
    minHeight: controlSize.button,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: radii.md,
    borderCurve: "continuous",
    backgroundColor: colors.green,
    paddingHorizontal: 18,
  },
  primaryButtonPressed: {
    backgroundColor: colors.greenDark,
    transform: [{ scale: 0.99 }],
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: "700",
  },
  buttonArrow: {
    color: colors.surface,
    fontSize: 22,
    lineHeight: 24,
    marginTop: -2,
  },
  textLink: {
    alignSelf: "center",
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  linkPressed: {
    opacity: 0.65,
  },
  textLinkText: {
    color: colors.greenDark,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  linkDisabled: {
    color: colors.muted,
  },
  notice: {
    borderRadius: radii.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  noticeError: {
    borderColor: "#F1D2D1",
    backgroundColor: colors.redWash,
  },
  noticeSuccess: {
    borderColor: "#CFE4D2",
    backgroundColor: colors.greenWash,
  },
  noticeText: {
    color: colors.red,
    fontSize: 13,
    lineHeight: 19,
  },
  noticeSuccessText: {
    color: colors.greenDark,
  },
  footer: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "center",
    paddingTop: 20,
  },
  messageTitle: {
    ...typography.title,
    textAlign: "center",
  },
  messageBody: {
    ...typography.caption,
    maxWidth: 350,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },
  pageHeader: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  pageHeaderTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pageHeaderBack: {
    width: controlSize.minimum,
    height: controlSize.minimum,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.md,
    borderCurve: "continuous",
    backgroundColor: colors.surfaceMuted,
    transform: [{ rotate: "180deg" }],
  },
  pageHeaderIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.greenWash,
  },
  pageHeaderCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  pageHeaderEyebrow: {
    color: colors.greenDark,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.05,
  },
  pageHeaderTitle: {
    ...typography.pageTitle,
  },
  pageHeaderSubtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  pageHeaderActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    flexShrink: 0,
    alignItems: "center",
  },
  sectionHeading: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  sectionHeadingCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  sectionHeadingEyebrow: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  sectionHeadingTitle: {
    ...typography.sectionTitle,
  },
  sectionHeadingAction: {
    flexShrink: 0,
    alignItems: "flex-end",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.section,
  },
  emptyStateIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.lg,
    borderCurve: "continuous",
    backgroundColor: colors.greenWash,
    marginBottom: spacing.xs,
  },
  emptyStateTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyStateDescription: {
    maxWidth: 320,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  emptyStateAction: {
    alignItems: "center",
    marginTop: spacing.sm,
  },
});
