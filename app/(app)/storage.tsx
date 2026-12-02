import { useQuery } from "@tanstack/react-query";
import { Link } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { getDashboard } from "@/account/api";
import { AppIcon } from "@/ui/icons";
import { PageHeader } from "@/ui/components";
import { colors, typography } from "@/ui/theme";

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** unitIndex;
  return `${value >= 10 || unitIndex === 0 ? Math.round(value) : value.toFixed(1)} ${units[unitIndex]}`;
}

export default function StorageManagementScreen() {
  const dashboard = useQuery({ queryKey: ["dashboard", "summary"], queryFn: getDashboard });
  const rawStorage = dashboard.data?.subscription.storage;
  const values = rawStorage
    ? [rawStorage.usedBytes, rawStorage.reservedBytes, rawStorage.availableBytes, rawStorage.limitBytes].map(Number)
    : null;
  const storage = values?.every((value) => Number.isSafeInteger(value) && value >= 0)
    ? { used: values[0], reserved: values[1], available: values[2], limit: values[3] }
    : null;
  const usedPercent = storage && storage.limit > 0 ? Math.min(storage.used / storage.limit, 1) : 0;
  const reservedPercent = storage && storage.limit > 0
    ? Math.min(storage.reserved / storage.limit, Math.max(0, 1 - usedPercent))
    : 0;
  const availablePercent = Math.max(0, 1 - usedPercent - reservedPercent);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <PageHeader title="Storage management" fallbackHref="/(app)" />
      <View style={styles.intro}>
        <Text style={styles.kicker}>YOUR CLOUD SPACE</Text>
        <Text style={styles.title}>Know what you have room for.</Text>
        <Text style={styles.subtitle}>Live usage and capacity from your account. Storage figures are provided by IMARA.</Text>
      </View>

      {dashboard.isPending ? (
        <View style={styles.state}><ActivityIndicator color={colors.green} /><Text style={styles.body}>Loading storage details…</Text></View>
      ) : dashboard.isError ? (
        <View style={styles.state}>
          <Text style={styles.stateTitle}>Storage details couldn’t load</Text>
          <Pressable accessibilityRole="button" onPress={() => void dashboard.refetch()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : storage ? (
        <>
          <View style={styles.capacityCard}>
            <View style={styles.cardHeading}>
              <View style={styles.storageIcon}><AppIcon name="folder" size={19} color={colors.greenDark} /></View>
              <Text style={styles.kicker}>{dashboard.data?.subscription.plan ?? "CURRENT"} PLAN</Text>
            </View>
            <Text style={styles.capacityValue}>{formatBytes(storage.used)}</Text>
            <Text style={styles.body}>of {formatBytes(storage.limit)} used</Text>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Storage capacity used"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(usedPercent * 100) }}
              style={styles.progressTrack}
            >
              {usedPercent > 0 ? <View style={[styles.progressUsed, { flex: usedPercent }]} /> : null}
              {reservedPercent > 0 ? <View style={[styles.progressReserved, { flex: reservedPercent }]} /> : null}
              {availablePercent > 0 ? <View style={[styles.progressAvailable, { flex: availablePercent }]} /> : null}
            </View>
            <Text style={styles.capacityFootnote}>{Math.round(usedPercent * 100)}% of your plan’s storage is in use.</Text>
          </View>

          <View style={styles.breakdown}>
            <StorageMetric label="Used" value={formatBytes(storage.used)} color={colors.green} />
            <StorageMetric label="Reserved" value={formatBytes(storage.reserved)} color="#B5C9B8" />
            <StorageMetric label="Available" value={formatBytes(storage.available)} color={colors.line} />
          </View>

          <View style={styles.actions}>
            <Link href="/(app)/files" asChild>
              <Pressable accessibilityRole="button" style={styles.primaryAction}>
                <Text style={styles.primaryActionText}>Open my files</Text>
                <AppIcon name="arrow" size={16} color={colors.surface} />
              </Pressable>
            </Link>
            <Link href="/(app)/billing" asChild>
              <Pressable accessibilityRole="button" style={styles.secondaryAction}>
                <Text style={styles.secondaryActionText}>View plans and billing</Text>
                <AppIcon name="arrow" size={15} color={colors.greenDark} />
              </Pressable>
            </Link>
          </View>
          <Text style={styles.note}>Reserved space is not counted as free capacity. Your plan and payment details are managed separately.</Text>
        </>
      ) : (
        <View style={styles.state}>
          <Text style={styles.stateTitle}>Storage details are unavailable</Text>
          <Text style={styles.body}>Refresh your account summary and try again.</Text>
          <Pressable accessibilityRole="button" onPress={() => void dashboard.refetch()} style={styles.retry}>
            <Text style={styles.retryText}>Refresh details</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function StorageMetric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.metric}>
      <View style={[styles.metricDot, { backgroundColor: color }]} />
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 650, alignSelf: "center", paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40, gap: 16 },
  intro: { gap: 7, paddingTop: 4, paddingBottom: 3 },
  kicker: { color: colors.greenDark, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  title: { ...typography.title, color: colors.ink, fontSize: 28, lineHeight: 34 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  capacityCard: { gap: 7, borderWidth: 1, borderColor: colors.line, borderRadius: 22, backgroundColor: colors.surface, padding: 18 },
  cardHeading: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 8 },
  storageIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.greenWash },
  capacityValue: { color: colors.ink, fontSize: 35, lineHeight: 40, fontWeight: "800", letterSpacing: -0.7 },
  body: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  progressTrack: { height: 12, flexDirection: "row", overflow: "hidden", borderRadius: 99, backgroundColor: colors.line, marginTop: 11 },
  progressUsed: { backgroundColor: colors.green },
  progressReserved: { backgroundColor: "#B5C9B8" },
  progressAvailable: { backgroundColor: colors.line },
  capacityFootnote: { color: colors.muted, fontSize: 11, marginTop: 5 },
  breakdown: { gap: 9, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface, paddingHorizontal: 15, paddingVertical: 5 },
  metric: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 9, borderBottomWidth: 1, borderBottomColor: colors.line },
  metricDot: { width: 9, height: 9, borderRadius: 5 },
  metricLabel: { flex: 1, color: colors.text, fontSize: 13, fontWeight: "600" },
  metricValue: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  actions: { gap: 9 },
  primaryAction: { minHeight: 50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, backgroundColor: colors.green, paddingHorizontal: 15 },
  primaryActionText: { color: colors.surface, fontSize: 14, fontWeight: "800" },
  secondaryAction: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface, paddingHorizontal: 15 },
  secondaryActionText: { color: colors.greenDark, fontSize: 13, fontWeight: "700" },
  note: { color: colors.muted, fontSize: 11, lineHeight: 16, textAlign: "center" },
  state: { minHeight: 190, alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface, padding: 20 },
  stateTitle: { color: colors.ink, fontSize: 15, fontWeight: "700", textAlign: "center" },
  retry: { minHeight: 42, justifyContent: "center", borderRadius: 12, backgroundColor: colors.greenWash, paddingHorizontal: 15 },
  retryText: { color: colors.greenDark, fontSize: 13, fontWeight: "700" },
});
