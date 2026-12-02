import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { useAuthStore } from "@/auth/auth-store";
import {
  getAllNotifications,
  markNotificationRead,
  markWorkspaceNotificationRead,
  type NotificationItem,
} from "@/communications/api";
import { EmptyState, Notice, PageHeader, TextLink } from "@/ui/components";
import { colors } from "@/ui/theme";

export default function NotificationsScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const notifications = useQuery({
    queryKey: ["communications", userId, "notifications"],
    queryFn: getAllNotifications,
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  });
  const markRead = useMutation({
    mutationFn: (item: NotificationItem) =>
      item.workspaceId
        ? markWorkspaceNotificationRead(item.workspaceId, item.id)
        : markNotificationRead(item.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["communications", userId, "notifications"] }),
  });
  const unreadCount = notifications.data?.filter((item) => !item.readAt).length ?? 0;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
      refreshControl={
        <RefreshControl
          refreshing={notifications.isRefetching && !notifications.isPending}
          onRefresh={() => void notifications.refetch()}
          tintColor={colors.green}
        />
      }
    >
      <PageHeader
        title="Inbox"
        subtitle="Account and personal-space alerts."
        fallbackHref="/(app)/communications"
      />
      {notifications.isSuccess ? (
        <Text accessibilityLiveRegion="polite" style={styles.summary}>
          {unreadCount ? `${unreadCount} unread notifications` : "You’re all caught up"}
        </Text>
      ) : null}

      {notifications.isPending ? <Text style={styles.message}>Loading your notifications…</Text> : null}
      {notifications.isError ? (
        <>
          <Notice>{notifications.error instanceof Error ? notifications.error.message : "Could not load notifications."}</Notice>
          <TextLink title="Retry" onPress={() => void notifications.refetch()} />
        </>
      ) : null}
      {markRead.isError ? (
        <Notice>{markRead.error instanceof ApiError ? markRead.error.message : "Could not update notification."}</Notice>
      ) : null}
      {notifications.isSuccess && notifications.data.length === 0 ? (
        <EmptyState
          title="You’re all caught up"
          description="New account and personal-space alerts will appear here."
          icon="reminder"
        />
      ) : null}
      {notifications.data?.map((item) => (
        <View key={item.id} style={[styles.card, item.readAt ? styles.readCard : null]}>
          <View style={styles.itemHeader}>
            <Text style={styles.itemTitle}>{item.type.replaceAll("_", " ")}</Text>
            <Text style={styles.time}>{new Date(item.createdAt).toLocaleDateString()}</Text>
          </View>
          <Text style={styles.itemDetail}>{item.message}</Text>
          {!item.readAt ? (
            <Pressable
              accessibilityRole="button"
              disabled={markRead.isPending}
              onPress={() => markRead.mutate(item)}
              style={styles.readAction}
            >
              <Text style={styles.readText}>Mark as read</Text>
            </Pressable>
          ) : (
            <Text style={styles.readStatus}>Read</Text>
          )}
        </View>
      ))}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
    gap: 14,
  },
  summary: { color: colors.greenDark, fontSize: 12, fontWeight: "700", paddingHorizontal: 4 },
  message: { color: colors.muted, fontSize: 14, textAlign: "center", paddingVertical: 20 },
  card: { backgroundColor: "transparent", borderRadius: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingHorizontal: 0, paddingVertical: 13, gap: 8 },
  readCard: { opacity: 0.72 },
  itemHeader: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  itemTitle: { color: colors.ink, fontSize: 14, fontWeight: "700", textTransform: "capitalize", flex: 1 },
  itemDetail: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  time: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  readAction: { alignSelf: "flex-start", paddingVertical: 5 },
  readText: { color: colors.greenDark, fontSize: 12, fontWeight: "700" },
  readStatus: { color: colors.muted, fontSize: 11 },
  link: { color: colors.greenDark, fontSize: 14, fontWeight: "700", textAlign: "center", paddingVertical: 10 },
});
