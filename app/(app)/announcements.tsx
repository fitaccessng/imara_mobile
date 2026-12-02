import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { getAnnouncements, markAnnouncementRead } from "@/communications/api";
import { useAuthStore } from "@/auth/auth-store";
import { Notice, PageHeader, TextLink } from "@/ui/components";
import { colors } from "@/ui/theme";

export default function AnnouncementsScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const announcements = useQuery({
    queryKey: ["communications", userId, "announcements"],
    queryFn: getAnnouncements,
    enabled: Boolean(userId),
    refetchInterval: 60_000,
  });
  const markRead = useMutation({
    mutationFn: markAnnouncementRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["communications", userId, "announcements"] }),
  });
  const unreadCount = announcements.data?.filter((item) => !item.readAt).length ?? 0;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
      refreshControl={
        <RefreshControl
          refreshing={announcements.isRefetching && !announcements.isPending}
          onRefresh={() => void announcements.refetch()}
          tintColor={colors.green}
        />
      }
    >
      <PageHeader title="Announcements" eyebrow="THE IMARA DISPATCH" fallbackHref="/(app)/communications" />
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroKicker}>A NOTE FROM IMARA</Text>
          <Text style={styles.heroTitle}>Updates worth a moment.</Text>
          <Text style={styles.heroSubtitle}>Product news and service notes, collected in one calm place.</Text>
        </View>
        {announcements.isSuccess ? (
          <View accessibilityLabel={`${unreadCount} unread announcements`} style={styles.unreadSummary}>
            <Text style={styles.unreadCount}>{unreadCount}</Text>
            <Text style={styles.unreadSummaryText}>{unreadCount === 1 ? "UNREAD UPDATE" : "UNREAD UPDATES"}</Text>
          </View>
        ) : null}
      </View>

      {announcements.isPending ? <Text style={styles.message}>Loading announcements…</Text> : null}
      {announcements.isError ? (
        <>
          <Notice>{announcements.error instanceof Error ? announcements.error.message : "Could not load announcements."}</Notice>
          <TextLink title="Retry" onPress={() => void announcements.refetch()} />
        </>
      ) : null}
      {markRead.isError ? (
        <Notice>{markRead.error instanceof Error ? markRead.error.message : "Could not update announcement."}</Notice>
      ) : null}
      {announcements.isSuccess && announcements.data.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No announcements yet</Text>
          <Text style={styles.emptyBody}>Important updates shared with your account will appear here.</Text>
        </View>
      ) : null}
      {announcements.data?.map((item) => (
        <View key={item.id} style={[styles.card, !item.readAt ? styles.unreadCard : null]}>
          <View style={styles.itemHeader}>
            <View style={styles.titleWrap}>
              {!item.readAt ? <View accessibilityLabel="Unread" style={styles.itemUnreadDot} /> : null}
              <Text style={styles.itemTitle}>{item.title}</Text>
            </View>
            <Text style={styles.audience}>{item.audience}</Text>
          </View>
          <Text style={styles.itemBody}>{item.body}</Text>
          <View style={styles.cardFooter}>
            <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
            {!item.readAt ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy: markRead.isPending, disabled: markRead.isPending }}
                disabled={markRead.isPending}
                onPress={() => markRead.mutate(item.id)}
                hitSlop={8}
              >
                <Text style={styles.readAction}>Mark as read</Text>
              </Pressable>
            ) : (
              <Text accessibilityLabel="Announcement read" style={styles.readStatus}>Read</Text>
            )}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
    gap: 12,
  },
  hero: { minHeight: 168, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 14, overflow: "hidden", borderRadius: 18, backgroundColor: colors.greenDark, padding: 18 },
  heroCopy: { flex: 1, gap: 7 },
  heroKicker: { color: "#C8DEC9", fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  heroTitle: { maxWidth: 250, color: colors.surface, fontFamily: "Georgia", fontSize: 25, lineHeight: 30, fontWeight: "600" },
  heroSubtitle: { maxWidth: 270, color: "#E0EAE0", fontSize: 11, lineHeight: 16 },
  unreadSummary: { minWidth: 68, alignItems: "center", gap: 3, borderWidth: 1, borderColor: "#FFFFFF35", borderRadius: 13, backgroundColor: "#FFFFFF12", paddingHorizontal: 10, paddingVertical: 9 },
  unreadCount: { color: colors.surface, fontFamily: "Georgia", fontSize: 23, lineHeight: 25 },
  unreadSummaryText: { color: "#E0EAE0", fontSize: 7, fontWeight: "800", letterSpacing: 0.6, textAlign: "center" },
  message: { color: colors.muted, fontSize: 14, textAlign: "center", paddingVertical: 20 },
  empty: { alignItems: "center", backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 24, gap: 6 },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  emptyBody: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 15, padding: 14, gap: 10 },
  unreadCard: { borderColor: "#A9CFB1", backgroundColor: "#F6FBF6" },
  itemHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  titleWrap: { flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  itemUnreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green, marginTop: 6 },
  itemTitle: { flex: 1, color: colors.ink, fontFamily: "Georgia", fontSize: 16, lineHeight: 21, fontWeight: "600" },
  audience: { color: colors.greenDark, backgroundColor: colors.greenWash, borderRadius: 10, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 5, fontSize: 9, fontWeight: "700" },
  itemBody: { color: colors.text, fontSize: 13, lineHeight: 19 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  date: { color: colors.muted, fontSize: 11 },
  readAction: { color: colors.greenDark, fontSize: 12, fontWeight: "700", paddingVertical: 5 },
  readStatus: { color: colors.muted, fontSize: 11 },
});
