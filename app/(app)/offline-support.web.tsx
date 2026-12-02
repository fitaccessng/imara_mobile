import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { PageHeader } from "@/ui/components";
import { colors } from "@/ui/theme";

export default function OfflineSupportScreen() {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageHeader title="Offline support" fallbackHref="/(app)" />
      <Text style={styles.kicker}>OFFLINE SUPPORT</Text>
      <Text style={styles.title}>Device-only scan queue</Text>
      <Text style={styles.body}>
        Offline document capture uses private device storage and is available in the installed Android and iOS apps.
        The browser version cannot access that app-private queue.
      </Text>
      <Link href="/(app)/scan" asChild>
        <Pressable style={styles.button}><Text style={styles.buttonText}>Open document scanner</Text></Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 24, paddingTop: 20, paddingBottom: 36, gap: 14 },
  kicker: { color: colors.greenDark, fontSize: 10, fontWeight: "700", letterSpacing: 1.2 },
  title: { color: colors.ink, fontSize: 28, lineHeight: 34, fontWeight: "700" },
  body: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  button: { backgroundColor: colors.green, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16, alignItems: "center" },
  buttonText: { color: colors.surface, fontSize: 13, fontWeight: "700" },
});
