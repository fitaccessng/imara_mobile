import { useQuery } from "@tanstack/react-query";
import { Link, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";

import { ApiError } from "@/api/client";
import { getDashboard, getSubscription } from "@/account/api";
import { getCurrentUser } from "@/auth/auth-api";
import { useAuthStore } from "@/auth/auth-store";
import { getWorkspaces } from "@/communications/api";
import { SectionHeading } from "@/ui/components";
import { AppIcon, type IconName } from "@/ui/icons";
import { colors, typography } from "@/ui/theme";

const quickAccess: Array<{
  title: string;
  items: Array<{ label: string; icon: IconName; href: Href }>;
}> = [
  {
    title: "Personal",
    items: [
      { label: "Overview", icon: "overview", href: "/(app)" },
      { label: "Tasks", icon: "checkCircle", href: "/(app)/tasks" },
      { label: "Your files", icon: "duplicate", href: "/(app)/files" },
      { label: "Favourites", icon: "star", href: "/(app)/file-favorites" },
      { label: "Notes", icon: "notes", href: "/(app)/notes" },
      { label: "Meetings", icon: "chat", href: "/(app)/meetings" },
      { label: "Analytics", icon: "overview", href: "/(app)/analytics" },
      { label: "Documents", icon: "files", href: "/(app)/documents" },
      { label: "File requests", icon: "lock", href: "/(app)/file-requests" },
      { label: "Document tools", icon: "signature", href: "/(app)/document-tools" },
      { label: "Events", icon: "calendar", href: "/(app)/events" },
    ],
  },
  {
    title: "Business",
    items: [
      { label: "Workspace", icon: "workspace", href: "/(app)/workspace" },
      { label: "Shared files", icon: "folder", href: "/(app)/workspace-files" },
      { label: "Private files", icon: "lock", href: "/(app)/workspace-file-deliveries" },
      { label: "Shared notes", icon: "notes", href: "/(app)/notes" },
      { label: "Shared tasks", icon: "checkCircle", href: "/(app)/tasks" },
      { label: "Meetings", icon: "chat", href: "/(app)/meetings" },
      { label: "Team", icon: "profile", href: "/(app)/workspace-team" },
      { label: "Invitations", icon: "chat", href: "/(app)/workspace-invitations" },
      { label: "Activity", icon: "overview", href: "/(app)/workspace-activity" },
      { label: "Forms", icon: "files", href: "/(app)/forms" },
      { label: "Approvals", icon: "approval", href: "/(app)/workspace-approvals" },
      { label: "Team chat", icon: "chat", href: "/(app)/workspace-chat" },
      { label: "Signatures", icon: "signature", href: "/(app)/signatures" },
      { label: "Reminders", icon: "reminder", href: "/(app)/reminders" },
    ],
  },
  {
    title: "More",
    items: [
      { label: "Storage management", icon: "folder", href: "/(app)/storage" },
      { label: "Plans", icon: "pricing", href: "/(app)/billing" },
      { label: "Recycle bin", icon: "trash", href: "/(app)/file-trash" },
    ],
  },
];

type StorageSummary = {
  used: number;
  reserved: number;
  available: number;
  limit: number;
};

function getStorageSummary(
  storage?: { usedBytes: string; reservedBytes: string; availableBytes: string; limitBytes: string },
): StorageSummary | null {
  if (!storage) return null;
  const values = [storage.usedBytes, storage.reservedBytes, storage.availableBytes, storage.limitBytes].map(Number);
  if (!values.every((value) => Number.isSafeInteger(value) && value >= 0)) return null;
  const [used, reserved, available, limit] = values;
  return { used, reserved, available, limit };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** unitIndex;
  return `${value >= 10 || unitIndex === 0 ? Math.round(value) : value.toFixed(1)} ${units[unitIndex]}`;
}

function formatUpdated(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Updated date unavailable";
  return `Updated ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date)}`;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function QuickAccessSection({
  groups,
  search,
}: {
  groups: typeof quickAccess;
  search: string;
}) {
  const [activeTab, setActiveTab] = useState("Personal");
  const { width } = useWindowDimensions();
  const iconSize = Math.min(56, Math.max(48, Math.floor((width - 112) / 4)));
  const workspacesQuery = useQuery({ queryKey: ["workspaces"], queryFn: getWorkspaces });
  const workspaceId = workspacesQuery.data?.[0]?.id;
  const activeGroup = groups.find((group) => group.title === activeTab) ?? groups[0];
  const filteredItems = activeGroup?.items.filter((item) => item.label.toLowerCase().includes(search.trim().toLowerCase())) ?? [];

  return (
    <View style={styles.quickAccessPanel}>
      <View style={styles.quickAccessHeading}>
        <Text style={styles.quickAccessTitle}>Quick access</Text>

        <Link href="/(app)/all-pages" asChild>
          <Pressable
            accessibilityRole="button"
            style={styles.quickSeeAll}
          >
            <Text style={styles.quickSeeAllText}>See all</Text>
            <AppIcon name="arrow" size={14} color={colors.greenDark} />
          </Pressable>
        </Link>
      </View>

      <View style={styles.quickTabs}>
        {groups.map((group) => {
          const selected = activeTab === group.title;

          return (
            <Pressable
              key={group.title}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setActiveTab(group.title)}
              style={[styles.quickTab, selected && styles.quickTabActive]}
            >
              <Text style={[styles.quickTabText, selected && styles.quickTabTextActive]}>
                {group.title}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {activeGroup ? (
        <View style={styles.quickAccessGrid}>
          {filteredItems.map((item) => (
            <Link
              key={item.label}
              href={getShortcutHref(item, activeGroup.title, workspaceId)}
              asChild
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [
                  styles.quickAccessItem,
                  pressed && styles.quickAccessItemPressed,
                ]}
              >
                <View style={[styles.quickAccessIcon, { width: iconSize, height: iconSize }]}>
                  <AppIcon name={item.icon} size={21} color={colors.greenDark} />
                </View>
                <Text numberOfLines={2} style={styles.quickAccessLabel}>
                  {item.label}
                </Text>
              </Pressable>
            </Link>
          ))}
          {!filteredItems.length ? (
            <Text style={styles.quickSearchEmpty}>No shortcuts match “{search}”.</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function getShortcutHref(
  item: (typeof quickAccess)[number]["items"][number],
  groupTitle: string,
  workspaceId?: string,
): Href {
  if (groupTitle === "Business" && workspaceId) {
    if (item.label === "Shared notes") return { pathname: "/(app)/notes", params: { workspaceId } };
    if (item.label === "Shared tasks") return { pathname: "/(app)/tasks", params: { workspaceId } };
    if (item.label === "Meetings") return { pathname: "/(app)/meetings", params: { workspaceId } };
  }
  return item.href;
}

export default function HomeScreen() {
  const user = useAuthStore((state) => state.user);
  const clearAuthentication = useAuthStore((state) => state.clearAuthentication);
  const [quickAccessSearch, setQuickAccessSearch] = useState("");

  const profile = useQuery({
    queryKey: ["auth", "me", user?.id],
    queryFn: getCurrentUser,
    initialData: user ?? undefined,
    staleTime: 60_000,
  });
  const dashboard = useQuery({
    queryKey: ["dashboard", "summary", user?.id],
    queryFn: getDashboard,
    refetchInterval: 30_000,
  });
  const subscription = useQuery({
    queryKey: ["subscription", user?.id],
    queryFn: getSubscription,
  });

  useEffect(() => {
    if (profile.error instanceof ApiError && profile.error.status === 401) {
      void clearAuthentication();
    }
  }, [clearAuthentication, profile.error]);

  const displayName = (profile.data?.name ?? dashboard.data?.user.name ?? user?.name ?? "there")
    .trim()
    .split(/\s+/)[0];

  const storage = getStorageSummary(dashboard.data?.subscription.storage);
  const usedRatio = storage && storage.limit > 0
    ? Math.min(Math.max(storage.used / storage.limit, 0), 1)
    : 0;
  const reservedRatio = storage && storage.limit > 0
    ? Math.min(Math.max(storage.reserved / storage.limit, 0), Math.max(0, 1 - usedRatio))
    : 0;
  const unusedRatio = Math.max(0, 1 - usedRatio - reservedRatio);
  const usedPercent = Math.round(usedRatio * 100);
  const unusedPercent = Math.max(0, 100 - usedPercent - Math.round(reservedRatio * 100));

  const recentActivity = dashboard.data?.overview.recentActivity ?? [];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      style={styles.screen}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandLockup}>
          <View style={styles.brandMark}><View style={styles.brandLeaf} /></View>
          <Text style={styles.brandName}>IMARA</Text>
        </View>
        <View style={styles.headerActions}>
          <Link href="/(app)/notifications" asChild>
            <Pressable accessibilityRole="button" accessibilityLabel="Notifications" style={styles.iconButton}>
              <AppIcon name="reminder" size={20} color={colors.ink} />
            </Pressable>
          </Link>
          <Link href="/(app)/account-settings" asChild>
            <Pressable accessibilityRole="button" accessibilityLabel="Profile and settings" style={styles.avatar}>
              <Text style={styles.avatarText}>{displayName.slice(0, 1).toUpperCase()}</Text>
            </Pressable>
          </Link>
        </View>
      </View>

      {/* Greeting */}
      <View style={styles.welcome}>
        <Text style={styles.greeting}>{getGreeting()}</Text>
        <Text style={styles.title}>Hello, {displayName}</Text>
        <Text style={styles.subtitle}>Your workspace, files and space — at a glance.</Text>
      </View>

      <View style={styles.quickSearch}>
        <AppIcon name="search" size={19} color={colors.muted} />
        <TextInput
          accessibilityLabel="Search Quick access features"
          value={quickAccessSearch}
          onChangeText={setQuickAccessSearch}
          placeholder="Search features..."
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={styles.quickSearchInput}
        />
        {quickAccessSearch ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear feature search" onPress={() => setQuickAccessSearch("")}>
            <Text style={styles.quickSearchClear}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Hero Card: Used vs. Unused Space */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroBadgeGroup}>
            <Text style={styles.heroEyebrow}>STORAGE SPACE</Text>
            <Text style={styles.heroPlan}>
              {subscription.data?.plan ? `${subscription.data.plan} plan` : "Personal space"}
            </Text>
          </View>
          <View style={styles.heroBadge}>
            <AppIcon name="folder" size={20} color={colors.greenDark} />
          </View>
        </View>

        {dashboard.isPending ? (
          <Text style={styles.heroHeadline}>Loading storage…</Text>
        ) : storage ? (
          <>
            <View style={styles.heroMetricsRow}>
              <View>
                <Text style={styles.heroHeadline}>{formatBytes(storage.used)}</Text>
                <Text style={styles.heroSublabel}>used ({usedPercent}%)</Text>
              </View>
              <View style={styles.heroRightMetric}>
                <Text style={styles.heroUnusedValue}>{formatBytes(storage.available)}</Text>
                <Text style={styles.heroSublabel}>unused ({unusedPercent}%)</Text>
              </View>
            </View>

            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Storage used and unused"
              accessibilityValue={{ min: 0, max: 100, now: usedPercent }}
              style={styles.heroBarTrack}
            >
              {usedRatio > 0 ? <View style={[styles.heroBarUsed, { flex: usedRatio }]} /> : null}
              {reservedRatio > 0 ? <View style={[styles.heroBarReserved, { flex: reservedRatio }]} /> : null}
              {unusedRatio > 0 ? <View style={[styles.heroBarUnused, { flex: unusedRatio }]} /> : null}
            </View>

            <View style={styles.heroLegendRow}>
              <View style={styles.heroLegendItem}>
                <View style={[styles.heroDot, styles.heroDotUsed]} />
                <Text style={styles.heroLegendText}>Used: {formatBytes(storage.used)}</Text>
              </View>
              <View style={styles.heroLegendItem}>
                <View style={[styles.heroDot, styles.heroDotUnused]} />
                <Text style={styles.heroLegendText}>Unused: {formatBytes(storage.available)}</Text>
              </View>
              <Text style={styles.heroLimitText}>{formatBytes(storage.limit)} total</Text>
            </View>
          </>
        ) : (
          <View style={styles.heroErrorRow}>
            <Text style={styles.heroSublabel}>Storage details unavailable.</Text>
            <Pressable accessibilityRole="button" onPress={() => void dashboard.refetch()}>
              <Text style={styles.heroLinkText}>Retry</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.heroFooter}>
          <Link href="/(app)/files" asChild>
            <Pressable accessibilityRole="button" style={styles.heroPrimaryBtn}>
              <Text style={styles.heroPrimaryBtnText}>Open files</Text>
              <AppIcon name="arrow" size={15} color={colors.greenDark} />
            </Pressable>
          </Link>
          <Link href="/(app)/storage" asChild>
            <Pressable accessibilityRole="button" style={styles.heroSecondaryBtn}>
              <Text style={styles.heroSecondaryBtnText}>Manage storage</Text>
            </Pressable>
          </Link>
        </View>
      </View>

      {/* Quick access */}
      <QuickAccessSection groups={quickAccess} search={quickAccessSearch} />

      {/* Recent */}
      <View style={styles.section}>
        <SectionHeading
          eyebrow="RECENTLY UPDATED"
          title="Recent"
          action={<Link href="/(app)/files"><Text style={styles.textAction}>View all</Text></Link>}
        />
        {dashboard.isPending ? (
          <Text style={styles.stateText}>Loading recent items…</Text>
        ) : dashboard.isError ? (
          <View style={styles.errorRow}>
            <Text style={styles.stateText}>Recent items couldn’t load.</Text>
            <Pressable accessibilityRole="button" onPress={() => void dashboard.refetch()}>
              <Text style={styles.textAction}>Retry</Text>
            </Pressable>
          </View>
        ) : recentActivity.length ? (
          <View style={styles.recentList}>
            {recentActivity.slice(0, 4).map((item) => (
              <View key={`${item.type}-${item.id}`} style={styles.recentItem}>
                <View style={styles.recentIcon}>
                  <AppIcon name={item.type === "folder" ? "folder" : "files"} size={23} color={colors.greenDark} />
                </View>
                <View style={styles.recentCopy}>
                  <Text numberOfLines={1} style={styles.recentName}>{item.name}</Text>
                  <Text style={styles.recentMeta}>
                    {item.type === "folder" ? "Folder" : "File"} · {formatUpdated(item.updatedAt)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.stateText}>Your recent items will appear here when you add them.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    gap: 22,
  },
  header: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandLockup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandMark: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: colors.green,
  },
  brandLeaf: {
    width: 9,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.surface,
    transform: [{ rotate: "42deg" }],
  },
  brandName: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1.7,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  avatar: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: colors.greenWash,
  },
  avatarText: {
    color: colors.greenDark,
    fontSize: 15,
    fontWeight: "700",
  },
  welcome: {
    gap: 3,
    paddingTop: 2,
  },
  greeting: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "500",
  },
  title: {
    ...typography.title,
    fontSize: 34,
    lineHeight: 40,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  heroCard: {
    gap: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroBadgeGroup: {
    gap: 3,
  },
  heroEyebrow: {
    color: colors.greenDark,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  heroPlan: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  heroBadge: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.greenWash,
  },
  heroMetricsRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
  },
  heroRightMetric: {
    alignItems: "flex-end",
  },
  heroHeadline: {
    color: colors.ink,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  heroUnusedValue: {
    color: colors.greenDark,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
  },
  heroSublabel: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  heroBarTrack: {
    height: 12,
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#E8EEE9",
  },
  heroBarUsed: {
    height: "100%",
    backgroundColor: colors.green,
  },
  heroBarReserved: {
    height: "100%",
    backgroundColor: "#91B49B",
  },
  heroBarUnused: {
    height: "100%",
    backgroundColor: "#EDF1ED",
  },
  heroLegendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  heroLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  heroDotUsed: {
    backgroundColor: colors.green,
  },
  heroDotUnused: {
    backgroundColor: "#B7C7BB",
  },
  heroLegendText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  heroLimitText: {
    marginLeft: "auto",
    color: colors.muted,
    fontSize: 11,
  },
  heroErrorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroLinkText: {
    color: colors.greenDark,
    fontSize: 12,
    fontWeight: "700",
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 2,
  },
  heroPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.green,
  },
  heroPrimaryBtnText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: "700",
  },
  heroSecondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "transparent",
  },
  heroSecondaryBtnText: {
    color: colors.greenDark,
    fontSize: 12,
    fontWeight: "600",
  },
  textAction: {
    color: colors.greenDark,
    fontSize: 12,
    fontWeight: "700",
  },
  section: {
    gap: 14,
  },
  quickAccessHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  quickAccessPanel: {
    width: "100%",
    alignSelf: "stretch",
    marginHorizontal: -20,
    gap: 15,
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: "transparent",
  },
  quickAccessTitle: {
    color: colors.ink,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  quickSeeAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 8,
    paddingLeft: 10,
  },
  quickSeeAllText: {
    color: colors.greenDark,
    fontSize: 13,
    fontWeight: "700",
  },
  quickTabs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingVertical: 0,
  },
  quickTab: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 38,
    paddingHorizontal: 2,
    paddingVertical: 8,
    borderRadius: 0,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "transparent",
  },
  quickTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.greenDark,
  },
  quickTabText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "500",
  },
  quickTabTextActive: {
    color: colors.greenDark,
    fontWeight: "700",
  },
  quickSearch: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: "#F8FAF8",
  },
  quickSearchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 11,
    color: colors.ink,
    fontSize: 14,
    outlineWidth: 0,
    outlineColor: "transparent",
  },
  quickSearchClear: {
    color: colors.greenDark,
    fontSize: 12,
    fontWeight: "700",
  },
  quickAccessGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 8,
    paddingTop: 2,
  },
  quickAccessItem: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: "21%",
    maxWidth: 150,
    minWidth: 58,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingHorizontal: 1,
    paddingVertical: 2,
    gap: 7,
  },
  quickAccessItemPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.94 }],
  },
  quickAccessIcon: {
    alignItems: "center",
    justifyContent: "center",
  },
  quickAccessLabel: {
    width: "100%",
    minHeight: 32,
    color: colors.ink,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    textAlign: "center",
  },
  quickSearchEmpty: {
    width: "100%",
    paddingVertical: 18,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  stateText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  recentList: {
    paddingHorizontal: 0,
    borderRadius: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
  },
  recentItem: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  recentIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: colors.greenWash,
  },
  recentCopy: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  recentName: {
    color: colors.ink,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
  recentMeta: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
});