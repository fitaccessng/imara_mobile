import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { getWorkspaces } from "@/communications/api";
import { getTasks, type TaskStatus } from "@/productivity/api";
import { AppIcon } from "@/ui/icons";
import { PageHeader } from "@/ui/components";
import { colors } from "@/ui/theme";

const statuses: TaskStatus[] = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"];
const statusNames: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  BLOCKED: "Blocked",
  DONE: "Completed",
};

export default function AnalyticsScreen() {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const workspaces = useQuery({ queryKey: ["workspaces"], queryFn: getWorkspaces });
  const tasksQuery = useQuery({
    queryKey: ["productivity-tasks", workspaceId ?? "personal"],
    queryFn: () => getTasks(workspaceId ?? undefined),
  });
  const tasks = tasksQuery.data ?? [];
  const completed = tasks.filter((task) => task.status === "DONE").length;
  const inProgress = tasks.filter((task) => task.status === "IN_PROGRESS").length;
  const overdue = tasks.filter((task) =>
    task.status !== "DONE" && task.dueAt && dateKey(new Date(task.dueAt)) < dateKey(new Date()),
  ).length;
  const dueToday = tasks.filter((task) =>
    task.status !== "DONE" && task.dueAt && dateKey(new Date(task.dueAt)) === dateKey(new Date()),
  ).length;
  const completionRate = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const averageProgress = tasks.length
    ? Math.round(tasks.reduce((total, task) => total + task.progress, 0) / tasks.length)
    : 0;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <PageHeader title="Analytics" fallbackHref="/(app)" />
      <View style={styles.intro}>
        <Text style={styles.kicker}>YOUR WORK, AT A GLANCE</Text>
        <Text style={styles.title}>Progress that feels clear.</Text>
        <Text style={styles.subtitle}>A live snapshot of tasks in your selected workspace.</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopes}>
        <WorkspaceChip label="Personal" active={!workspaceId} onPress={() => setWorkspaceId(null)} />
        {(workspaces.data ?? []).map((workspace) => (
          <WorkspaceChip
            key={workspace.id}
            label={workspace.name}
            active={workspaceId === workspace.id}
            onPress={() => setWorkspaceId(workspace.id)}
          />
        ))}
      </ScrollView>

      {tasksQuery.isPending ? (
        <View style={styles.state}><Text style={styles.body}>Loading your task analytics…</Text></View>
      ) : tasksQuery.isError ? (
        <View style={styles.state}>
          <Text style={styles.body}>Your task analytics couldn’t load.</Text>
          <Pressable accessibilityRole="button" onPress={() => void tasksQuery.refetch()}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroIcon}><AppIcon name="overview" size={19} color={colors.greenDark} /></View>
              <Text style={styles.heroLabel}>TASK COMPLETION</Text>
            </View>
            <View style={styles.heroValueRow}>
              <Text style={styles.heroValue}>{completionRate}<Text style={styles.heroPercent}>%</Text></Text>
              <Text style={styles.heroContext}>{completed} of {tasks.length} tasks complete</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${completionRate}%` }]} />
            </View>
            <Text style={styles.heroFootnote}>
              {tasks.length ? "Calculated from the current task list." : "Create tasks to see your completion progress."}
            </Text>
          </View>

          <View style={styles.metricGrid}>
            <Metric label="Total tasks" value={tasks.length} icon="files" />
            <Metric label="In progress" value={inProgress} icon="overview" />
            <Metric label="Due today" value={dueToday} icon="calendar" />
            <Metric label="Overdue" value={overdue} icon="reminder" alert={overdue > 0} />
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeading}>
              <View>
                <Text style={styles.kicker}>TASK MIX</Text>
                <Text style={styles.cardTitle}>Status breakdown</Text>
              </View>
              <Text style={styles.totalPill}>{tasks.length} total</Text>
            </View>
            {statuses.map((status) => {
              const count = tasks.filter((task) => task.status === status).length;
              const proportion = tasks.length ? count / tasks.length : 0;
              return (
                <StatusBar
                  key={status}
                  label={statusNames[status]}
                  count={count}
                  proportion={proportion}
                  status={status}
                />
              );
            })}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeading}>
              <View>
                <Text style={styles.kicker}>TASK HEALTH</Text>
                <Text style={styles.cardTitle}>A little more context</Text>
              </View>
            </View>
            <InsightRow label="Average task progress" value={`${averageProgress}%`} />
            <InsightRow label="Past deadline" value={`${overdue}`} alert={overdue > 0} />
            <InsightRow label="Completed tasks" value={`${completed}`} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

function WorkspaceChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.scope, active && styles.scopeActive]}
    >
      <Text style={[styles.scopeText, active && styles.scopeTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Metric({ label, value, icon, alert = false }: { label: string; value: number; icon: "files" | "overview" | "calendar" | "reminder"; alert?: boolean }) {
  return (
    <View style={styles.metric}>
      <View style={[styles.metricIcon, alert && styles.metricIconAlert]}>
        <AppIcon name={icon} size={16} color={alert ? colors.red : colors.greenDark} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function StatusBar({
  label,
  count,
  proportion,
  status,
}: {
  label: string;
  count: number;
  proportion: number;
  status: TaskStatus;
}) {
  const fillStyle = status === "DONE"
    ? styles.barFillDone
    : status === "BLOCKED"
      ? styles.barFillBlocked
      : status === "IN_PROGRESS"
        ? styles.barFillProgress
        : styles.barFillTodo;
  return (
    <View style={styles.barRow}>
      <View style={styles.barLabelRow}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barCount}>{count}</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, fillStyle, { width: `${proportion * 100}%` }]} />
      </View>
    </View>
  );
}

function InsightRow({ label, value, alert = false }: { label: string; value: string; alert?: boolean }) {
  return (
    <View style={styles.insightRow}>
      <Text style={styles.insightLabel}>{label}</Text>
      <Text style={[styles.insightValue, alert && styles.insightAlert]}>{value}</Text>
    </View>
  );
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 650, alignSelf: "center", paddingHorizontal: 18, paddingTop: 16, paddingBottom: 36, gap: 14 },
  intro: { gap: 5, paddingTop: 2, paddingBottom: 2 },
  kicker: { color: colors.greenDark, fontSize: 9, fontWeight: "800", letterSpacing: 1.25 },
  title: { color: colors.ink, fontSize: 26, lineHeight: 32, fontWeight: "700", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  scopes: { flexDirection: "row", gap: 7, paddingVertical: 1 },
  scope: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  scopeActive: { borderColor: colors.green, backgroundColor: colors.greenWash },
  scopeText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  scopeTextActive: { color: colors.greenDark },
  hero: { gap: 12, padding: 17, borderRadius: 19, backgroundColor: colors.greenDark },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 9 },
  heroIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: "#D8F08E" },
  heroLabel: { color: "#D8E9DC", fontSize: 9, fontWeight: "800", letterSpacing: 1.15 },
  heroValueRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  heroValue: { color: colors.surface, fontSize: 38, lineHeight: 42, fontWeight: "800" },
  heroPercent: { color: "#D8F08E", fontSize: 21 },
  heroContext: { color: "#D8E9DC", fontSize: 10 },
  progressTrack: { height: 6, overflow: "hidden", borderRadius: 6, backgroundColor: "rgba(255,255,255,0.2)" },
  progressFill: { height: "100%", borderRadius: 6, backgroundColor: "#D8F08E" },
  heroFootnote: { color: "#D8E9DC", fontSize: 9 },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: { minHeight: 99, flexGrow: 1, flexBasis: "45%", gap: 4, padding: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
  metricIcon: { width: 28, height: 28, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.greenWash },
  metricIconAlert: { backgroundColor: colors.redWash },
  metricValue: { color: colors.ink, fontSize: 19, fontWeight: "800" },
  metricLabel: { color: colors.muted, fontSize: 9, fontWeight: "600" },
  card: { gap: 14, padding: 15, borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.surface },
  cardHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cardTitle: { marginTop: 3, color: colors.ink, fontSize: 16, fontWeight: "700" },
  totalPill: { color: colors.greenDark, fontSize: 9, fontWeight: "700", paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.greenWash },
  barRow: { gap: 6 },
  barLabelRow: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: { color: colors.text, fontSize: 10, fontWeight: "600" },
  barCount: { color: colors.ink, fontSize: 10, fontWeight: "800" },
  barTrack: { height: 7, overflow: "hidden", borderRadius: 5, backgroundColor: "#F0F3F0" },
  barFill: { height: "100%", borderRadius: 5 },
  barFillTodo: { backgroundColor: "#A8C6AF" },
  barFillProgress: { backgroundColor: colors.green },
  barFillBlocked: { backgroundColor: "#C58B68" },
  barFillDone: { backgroundColor: colors.greenDark },
  insightRow: { minHeight: 35, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.line },
  insightLabel: { color: colors.text, fontSize: 10 },
  insightValue: { color: colors.ink, fontSize: 11, fontWeight: "800" },
  insightAlert: { color: colors.red },
  state: { minHeight: 120, alignItems: "center", justifyContent: "center", gap: 10, padding: 20, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface },
  body: { color: colors.muted, fontSize: 11, lineHeight: 17, textAlign: "center" },
  retry: { color: colors.greenDark, fontSize: 11, fontWeight: "800" },
});
