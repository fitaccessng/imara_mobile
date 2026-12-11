import { Link, type Href } from "expo-router";
import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { colors } from "@/ui/theme";

const pageSections: { title: string; pages: { label: string; route: Href; description?: string }[] }[] = [
  {
    title: "Personal workspace",
    pages: [
      { label: "Overview", route: "/(app)" },
      { label: "Personal files", route: "/(app)/files" },
      { label: "Folder management", route: "/(app)/files", description: "Create, browse and organize folders." },
      { label: "Smart Library", route: "/(app)/smart-files" },
      { label: "File Search", route: "/(app)/file-search" },
      { label: "Favourites", route: "/(app)/file-favorites" },
      { label: "Tasks", route: "/(app)/tasks" },
      { label: "Notes", route: "/(app)/notes" },
      { label: "Calendar", route: "/(app)/calendar" },
      { label: "Meetings", route: "/(app)/meetings" },
      { label: "Analytics", route: "/(app)/analytics" },
      { label: "Documents", route: "/(app)/documents" },
      { label: "File Requests", route: "/(app)/file-requests" },
      { label: "Document Tools", route: "/(app)/document-tools" },
      { label: "Events", route: "/(app)/events" },
      { label: "Recycle Bin", route: "/(app)/file-trash" },
    ],
  },
  {
    title: "Business workspace",
    pages: [
      { label: "Business workspace", route: "/(app)/workspace" },
      { label: "Shared Files", route: "/(app)/workspace-files" },
      { label: "Private Files", route: "/(app)/workspace-file-deliveries" },
      { label: "Shared Calendar", route: "/(app)/workspace-calendar" },
      { label: "Team Management", route: "/(app)/workspace-team" },
      { label: "Invitations", route: "/(app)/workspace-invitations" },
      { label: "Activity", route: "/(app)/workspace-activity" },
      { label: "Forms", route: "/(app)/forms" },
      { label: "Approvals", route: "/(app)/workspace-approvals" },
      { label: "Team Chat", route: "/(app)/workspace-chat" },
      { label: "Signatures", route: "/(app)/signatures" },
      { label: "Reminders", route: "/(app)/reminders" },
    ],
  },
  {
    title: "Account and storage",
    pages: [
      { label: "Account Settings", route: "/(app)/account-settings", description: "Includes Profile and security controls." },
      { label: "Profile", route: "/(app)/account-settings", description: "Profile and Account Settings share this screen." },
      { label: "Subscription and billing", route: "/(app)/billing", description: "Manage your plan and payment details." },
      { label: "Subscription Plans", route: "/(app)/billing", description: "Choose or change your plan." },
      { label: "Billing", route: "/(app)/billing", description: "Payments and subscription details." },
      { label: "Storage Management", route: "/(app)/storage" },
      { label: "Device Backup", route: "/(app)/device-backup" as Href, description: "Back up photos, videos and selected documents." },
    ],
  },
  {
    title: "Productivity hub",
    pages: [
      { label: "Productivity", route: "/(app)/productivity" },
      { label: "Approval workflow", route: "/(app)/approval-workflow" },
      { label: "Support", route: "/(app)/support" },
    ],
  },
  {
    title: "Communications",
    pages: [
      { label: "Communications hub", route: "/(app)/communications" },
      { label: "Notifications", route: "/(app)/notifications" },
      { label: "Announcements", route: "/(app)/announcements" },
      { label: "Workspace conversations", route: "/(app)/chat" },
    ],
  },
  {
    title: "Public information",
    pages: [
      { label: "Home", route: "/marketing?page=home" },
      { label: "About", route: "/marketing?page=about" },
      { label: "Features", route: "/marketing?page=features" },
      { label: "Documentation", route: "/marketing?page=docs" },
      { label: "How it works", route: "/marketing?page=how-it-works" },
      { label: "Pricing", route: "/marketing?page=pricing" },
      { label: "Contact", route: "/marketing?page=contact" },
      { label: "Help and FAQ", route: "/marketing?page=faq" },
      { label: "Terms", route: "/marketing?page=terms" },
      { label: "Privacy", route: "/marketing?page=privacy" },
      { label: "Security", route: "/marketing?page=security" },
      { label: "Accessibility", route: "/marketing?page=accessibility" },
    ],
  },
  {
    title: "Native and offline",
    pages: [
      { label: "Device tools", route: "/(app)/native-support" },
      { label: "Notification settings", route: "/(app)/notification-settings" },
      { label: "Biometric verification", route: "/(app)/biometric" },
      { label: "Deep links", route: "/(app)/deep-links" },
      { label: "Document scanner", route: "/(app)/scan" },
      { label: "Offline queue", route: "/(app)/offline-support" },
    ],
  },
];

export default function AllPagesScreen() {
  const [search, setSearch] = useState("");
  const filteredSections = useMemo(() => {
    const query = search.trim().toLowerCase();
    return pageSections
      .map((section) => ({
        ...section,
        pages: section.pages.filter((page) =>
          !query || `${page.label} ${page.description ?? ""}`.toLowerCase().includes(query),
        ),
      }))
      .filter((section) => section.pages.length > 0);
  }, [search]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <Text style={styles.kicker}>IMARA MOBILE</Text>
        <Text style={styles.title}>Explore IMARA</Text>
        <Text style={styles.subtitle}>Find the tools in your personal space, workspace, and account.</Text>
      </View>
      <View style={styles.search}>
        <TextInput
          accessibilityLabel="Search all pages"
          autoCapitalize="none"
          onChangeText={setSearch}
          placeholder="Search pages and tools"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={styles.searchInput}
          value={search}
        />
        {search ? (
          <Pressable accessibilityRole="button" onPress={() => setSearch("")} style={styles.clearSearch}>
            <Text style={styles.clearSearchText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {filteredSections.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <View style={styles.links}>
            {section.pages.map((page, index) => (
              <Link key={page.label} href={page.route} asChild>
                <Pressable accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                  <View style={styles.index}>
                    <Text style={styles.indexText}>{String(index + 1).padStart(2, "0")}</Text>
                  </View>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowLabel}>{page.label}</Text>
                    {page.description ? <Text style={styles.rowDescription}>{page.description}</Text> : null}
                  </View>
                  <Text style={styles.arrow}>›</Text>
                </Pressable>
              </Link>
            ))}
          </View>
        </View>
      ))}
      {!filteredSections.length ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No matching pages</Text>
          <Text style={styles.emptyText}>Try a different search term.</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 620, alignSelf: "center", paddingHorizontal: 22, paddingTop: 20, paddingBottom: 36, gap: 14 },
  header: { gap: 8, marginBottom: 4 },
  kicker: { color: colors.greenDark, fontSize: 10, fontWeight: "700", letterSpacing: 1.2 },
  title: { color: colors.ink, fontFamily: Platform.select({ ios: "Georgia", android: "serif" }), fontSize: 30, lineHeight: 37, fontWeight: "600", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  search: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.surface, paddingHorizontal: 13 },
  searchInput: { minWidth: 0, flex: 1, color: colors.ink, fontSize: 14, paddingVertical: 11 },
  clearSearch: { paddingHorizontal: 4, paddingVertical: 8 },
  clearSearchText: { color: colors.greenDark, fontSize: 12, fontWeight: "700" },
  section: { backgroundColor: "transparent", borderColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 0, paddingHorizontal: 0, paddingBottom: 12, gap: 8 },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  links: { gap: 0 },
  row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 2, borderRadius: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowPressed: { backgroundColor: colors.greenWash },
  index: { width: 28, height: 28, borderRadius: 8, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" },
  indexText: { color: colors.greenDark, fontSize: 9, fontWeight: "800" },
  rowCopy: { minWidth: 0, flex: 1, gap: 2 },
  rowLabel: { color: colors.text, fontSize: 13, fontWeight: "600" },
  rowDescription: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  arrow: { color: colors.greenDark, fontSize: 20, fontWeight: "700" },
  empty: { alignItems: "center", gap: 5, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface, padding: 24 },
  emptyTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  emptyText: { color: colors.muted, fontSize: 12 },
});
