import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { PageHeader } from "@/ui/components";
import { colors } from "@/ui/theme";

export default function ScanScreen() {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <PageHeader title="Document scanner" fallbackHref="/(app)" />
      <Text style={styles.kicker}>DOCUMENT SCANNER</Text>
      <Text style={styles.title}>Capture a document</Text>
      <Text style={styles.body}>
        Document capture and the private offline upload queue are available in the installed Android and iOS apps.
        Continue in the browser to test the rest of the mobile experience.
      </Text>
      <Link href="/(app)" asChild>
        <Pressable style={styles.button}><Text style={styles.buttonText}>Back to IMARA</Text></Pressable>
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
