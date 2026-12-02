import { useQuery } from "@tanstack/react-query";
import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { getWorkspaces } from "@/communications/api";
import { getWorkspaceActivity, type WorkspaceActivity } from "@/workspaces/api";
import { PageHeader, TextLink } from "@/ui/components";
import { AppIcon, type IconName } from "@/ui/icons";
import { colors } from "@/ui/theme";

const activityDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

const quickLinks: { label: string; subtitle: string; icon: IconName; route: string }[] = [
  { label: "Shared files", subtitle: "Team docs & assets", icon: "folder", route: "/(app)/workspace-files" },
  { label: "Private deliveries", subtitle: "Direct file transfers", icon: "lock", route: "/(app)/workspace-file-deliveries" },
  { label: "Team access", subtitle: "Roles & permissions", icon: "profile", route: "/(app)/workspace-team" },
  { label: "Shared calendar", subtitle: "Workspace events and schedules", icon: "calendar", route: "/(app)/workspace-calendar" },
  { label: "Chat", subtitle: "Live team threads", icon: "chat", route: "/(app)/workspace-chat" },
  { label: "Approvals", subtitle: "Pending sign-offs", icon: "approval", route: "/(app)/workspace-approvals" },
];

const productivityLinks: { label: string; tag: string; icon: IconName; route: string }[] = [
  { label: "Shared notes", tag: "Docs", icon: "notes", route: "/(app)/notes" },
  { label: "Shared tasks", tag: "Board", icon: "checkCircle", route: "/(app)/tasks" },
  { label: "Meetings", tag: "Syncs", icon: "chat", route: "/(app)/meetings" },
  { label: "Forms", tag: "Intake", icon: "files", route: "/(app)/forms" },
];

export default function WorkspaceOverviewScreen() {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const workspacesQuery = useQuery({ queryKey: ["workspaces"], queryFn: getWorkspaces });
  const workspaces = workspacesQuery.data ?? [];
  const selectedWorkspace = workspaces.find((workspace) => workspace.id === workspaceId) ?? workspaces[0];
  const canViewActivity = selectedWorkspace?.role === "OWNER" || selectedWorkspace?.role === "ADMIN";
  const activityQuery = useQuery({
    queryKey: ["workspace-activity", selectedWorkspace?.id],
    queryFn: () => getWorkspaceActivity(selectedWorkspace!.id),
    enabled: Boolean(selectedWorkspace && canViewActivity),
  });

  useEffect(() => {
    if (!workspaceId && workspaces[0]) setWorkspaceId(workspaces[0].id);
    if (workspaceId && !workspaces.some((workspace) => workspace.id === workspaceId)) {
      setWorkspaceId(workspaces[0]?.id ?? null);
    }
  }, [workspaceId, workspaces]);

  const recentActivity = [...(activityQuery.data ?? [])]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, 5);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.page}
      showsVerticalScrollIndicator={false}
    >
      <PageHeader title={selectedWorkspace?.name ?? "Workspace"} fallbackHref="/(app)" />

      {workspacesQuery.isPending ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color={colors.green} />
          <Text style={styles.mutedText}>Loading your business workspaces…</Text>
        </View>
      ) : workspacesQuery.isError ? (
        <View style={styles.stateCard}>
          <Text style={styles.cardTitle}>Business workspace tools couldn’t load</Text>
          <TextLink title="Retry" onPress={() => void workspacesQuery.refetch()} />
        </View>
      ) : selectedWorkspace ? (
        <>
          {workspaces.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
              {workspaces.map((workspace) => {
                const active = workspace.id === selectedWorkspace.id;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    key={workspace.id}
                    onPress={() => setWorkspaceId(workspace.id)}
                    style={({ pressed }) => [
                      styles.workspacePill,
                      active && styles.workspacePillActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.pillDot, active && styles.pillDotActive]} />
                    <Text style={[styles.workspacePillText, active && styles.workspacePillTextActive]}>
                      {workspace.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.rolePill}>
                <View style={styles.roleDot} />
                <Text style={styles.roleText}>{selectedWorkspace.role}</Text>
              </View>
              <Text style={styles.heroMeta}>
                {workspaces.length} {workspaces.length === 1 ? "space" : "spaces"}
              </Text>
            </View>

            <Text style={styles.heroSubtitle}>
              Shared docs, tasks, meetings, and team activity in one place.
            </Text>

            <View style={styles.heroActions}>
              <Link
                href={`${"/(app)/tasks"}?workspaceId=${encodeURIComponent(selectedWorkspace.id)}` as any}
                asChild
              >
                <Pressable style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                  <Text style={styles.primaryBtnText}>Open Tasks ›</Text>
                </Pressable>
              </Link>
              <Link href={"/(app)/workspace-chat" as any} asChild>
                <Pressable style={({ pressed }) => [styles.secondaryHeroBtn, pressed && styles.pressed]}>
                  <Text style={styles.secondaryHeroBtnText}>Team Chat</Text>
                </Pressable>
              </Link>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Shared productivity</Text>
              <Text style={styles.sectionMeta}>{productivityLinks.length} tools</Text>
            </View>

            <View style={styles.toolList}>
              {productivityLinks.map((link) => (
                <Link
                  key={link.label}
                  href={`${link.route}?workspaceId=${encodeURIComponent(selectedWorkspace.id)}` as any}
                  asChild
                >
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.toolRow, pressed && styles.rowPressed]}
                  >
                    <AppIcon name={link.icon} size={19} color={colors.greenDark} />
                    <View style={styles.toolCopy}>
                      <Text style={styles.cardTitle}>{link.label}</Text>
                      <Text style={styles.tagText}>{link.tag}</Text>
                    </View>
                    <View style={styles.toolArrow}>
                      <Text style={styles.arrow}>›</Text>
                    </View>
                  </Pressable>
                </Link>
              ))}
            </View>
          </View>
        </>
      ) : (
        <View style={styles.stateCard}>
          <Text style={styles.cardTitle}>No active workspace</Text>
          <Text style={styles.mutedText}>
            Join or create a business workspace to use shared productivity tools.
          </Text>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Workspace tools</Text>
          <Text style={styles.sectionMeta}>{quickLinks.length} modules</Text>
        </View>

        <View style={styles.listCard}>
          {quickLinks.map((link, index) => (
            <Link key={link.label} href={link.route as any} asChild>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.listRow,
                  index < quickLinks.length - 1 && styles.rowDivider,
                  pressed && styles.rowPressed,
                ]}
              >
                <View style={styles.listLeft}>
                  <View style={styles.badgeIcon}>
                    <AppIcon name={link.icon} size={17} color={colors.greenDark} />
                  </View>
                  <View style={styles.listTextGroup}>
                    <Text style={styles.cardTitle}>{link.label}</Text>
                    <Text style={styles.mutedText}>{link.subtitle}</Text>
                  </View>
                </View>
                <Text style={styles.arrow}>›</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent activity</Text>
          {canViewActivity && recentActivity.length > 0 ? (
            <Text style={styles.sectionMeta}>Latest {recentActivity.length}</Text>
          ) : null}
        </View>

        {!canViewActivity ? (
          <View style={styles.stateCard}>
            <Text style={styles.mutedText}>
              Workspace activity is available to owners and administrators.
            </Text>
          </View>
        ) : activityQuery.isPending ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color={colors.green} />
            <Text style={styles.mutedText}>Loading recent activity…</Text>
          </View>
        ) : activityQuery.isError ? (
          <View style={styles.stateCard}>
            <Text style={styles.mutedText}>Recent activity couldn’t load.</Text>
            <TextLink title="Retry" onPress={() => void activityQuery.refetch()} />
          </View>
        ) : recentActivity.length > 0 ? (
          <View style={styles.listCard}>
            {recentActivity.map((item, index) => (
              <ActivityItem key={item.id} item={item} isLast={index === recentActivity.length - 1} />
            ))}
          </View>
        ) : (
          <View style={styles.stateCard}>
            <Text style={styles.mutedText}>
              Workspace changes will appear here as your team works.
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function ActivityItem({ item, isLast }: { item: WorkspaceActivity; isLast: boolean }) {
  const date = new Date(item.createdAt);
  const dateLabel = Number.isNaN(date.getTime()) ? "Date unavailable" : activityDateFormat.format(date);
  const actor = item.actor?.name ? `${item.actor.name} · ` : "";

  return (
    <View style={[styles.activityRow, !isLast && styles.rowDivider]}>
      <View style={styles.activityBulletWrap}>
        <View style={styles.activityBullet} />
      </View>
      <View style={styles.listTextGroup}>
        <Text style={styles.cardTitle}>{item.action.replaceAll("_", " ")}</Text>
        <Text style={styles.mutedText}>
          {actor}
          {item.targetType.replaceAll("_", " ").toLowerCase()} · {dateLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  page: {
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 44,
    gap: 18,
  },
  pillRow: {
    gap: 8,
    paddingVertical: 2,
  },
  workspacePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  workspacePillActive: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.muted,
  },
  pillDotActive: {
    backgroundColor: colors.surface,
  },
  workspacePillText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },
  workspacePillTextActive: {
    color: colors.surface,
    fontWeight: "700",
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.greenWash,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  roleText: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.greenDark,
    letterSpacing: 0.5,
  },
  heroMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  heroSubtitle: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19,
  },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    backgroundColor: colors.green,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  primaryBtnText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: "700",
  },
  secondaryHeroBtn: {
    backgroundColor: colors.greenWash,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 999,
  },
  secondaryHeroBtnText: {
    color: colors.greenDark,
    fontSize: 13,
    fontWeight: "700",
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.ink,
  },
  sectionMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  toolList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  toolRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  tagText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.muted,
  },
  toolCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  toolArrow: {
    width: 24,
    alignItems: "flex-end",
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.ink,
  },
  arrow: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.greenDark,
    lineHeight: 22,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
  },
  listLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  badgeIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.greenWash,
    alignItems: "center",
    justifyContent: "center",
  },
  listTextGroup: {
    flex: 1,
    gap: 2,
  },
  mutedText: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 17,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  activityBulletWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.greenWash,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  activityBullet: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowPressed: {
    backgroundColor: colors.greenWash,
  },
  pressed: {
    opacity: 0.85,
  },
});