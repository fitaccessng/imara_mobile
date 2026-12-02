import { Platform, StyleSheet } from "react-native";

export const colors = {
  background: "#F6F8F5",
  surface: "#FFFFFF",
  ink: "#17251D",
  text: "#33443A",
  muted: "#68776D",
  line: "#E2E8E2",
  green: "#16834A",
  greenDark: "#116A3D",
  greenWash: "#EAF3EC",
  success: "#21734A",
  successWash: "#EAF4ED",
  info: "#356B86",
  infoWash: "#EDF4F7",
  warning: "#9B6C22",
  warningWash: "#F8F2E6",
  red: "#A43F3E",
  redWash: "#FBEFEE",
  sand: "#F2F1EA",
  surfaceMuted: "#F3F6F3",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  section: 32,
  screen: 20,
  screenCompact: 16,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const controlSize = {
  minimum: 44,
  field: 48,
  button: 48,
} as const;

export const iconSize = {
  small: 16,
  medium: 20,
  large: 24,
} as const;

export const typography = StyleSheet.create({
  pageTitle: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.15,
    lineHeight: 22,
  },
  title: {
    color: colors.ink,
    fontFamily: Platform.select({ ios: "Georgia", android: "serif" }),
    fontSize: 30,
    letterSpacing: -0.5,
    lineHeight: 37,
  },
  body: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 23,
  },
  label: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "600",
  },
  caption: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
});
