import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { getPersonalFiles, getWorkspaceFileListing, type PersonalFile, type WorkspaceFile } from "@/files/api";
import { getWorkspaces } from "@/communications/api";
import { getWorkspaceMembers, type WorkspaceMember } from "@/workspaces/api";
import { deleteTask, getTasks, saveTask, type ProductivityTask, type TaskStatus } from "@/productivity/api";
import { EmptyState, PageHeader, SectionHeading } from "@/ui/components";
import { AppIcon, type IconName } from "@/ui/icons";
import { colors } from "@/ui/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const taskStatuses: TaskStatus[] = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"];

const statusConfig: Record<TaskStatus, { label: string; badgeBg: string; badgeText: string; dotColor: string }> = {
  TODO: { label: "Not started", badgeBg: colors.surfaceMuted, badgeText: colors.muted, dotColor: colors.muted },
  IN_PROGRESS: { label: "In progress", badgeBg: colors.infoWash, badgeText: colors.info, dotColor: colors.info },
  BLOCKED: { label: "Blocked", badgeBg: colors.warningWash, badgeText: colors.warning, dotColor: colors.warning },
  DONE: { label: "Done", badgeBg: colors.successWash, badgeText: colors.success, dotColor: colors.success },
};

export default function TasksScreen() {
  const insets = useSafeAreaInsets();
  const route = useLocalSearchParams<{ workspaceId?: string }>();
  const queryClient = useQueryClient();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [filter, setFilter] = useState<TaskStatus | "ALL">("ALL");
  const [editing, setEditing] = useState<ProductivityTask | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("TODO");
  const [progress, setProgress] = useState("0");
  const [dueDate, setDueDate] = useState("");
  const [assigneeUserId, setAssigneeUserId] = useState("");
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  const workspacesQuery = useQuery({ queryKey: ["workspaces"], queryFn: getWorkspaces });

  useEffect(() => {
    if (route.workspaceId && workspacesQuery.data?.some((workspace) => workspace.id === route.workspaceId)) {
      setWorkspaceId(route.workspaceId);
    }
  }, [route.workspaceId, workspacesQuery.data]);

  const tasksQuery = useQuery({
    queryKey: ["productivity-tasks", workspaceId ?? "personal"],
    queryFn: () => getTasks(workspaceId ?? undefined),
  });

  const filesQuery = useQuery<{ files: Array<PersonalFile | WorkspaceFile> }>({
    queryKey: ["task-files", workspaceId ?? "personal"],
    queryFn: async () => {
      if (workspaceId) {
        const listing = await getWorkspaceFileListing(workspaceId, null);
        return { files: listing.files };
      }
      const listing = await getPersonalFiles(null);
      return { files: listing.files };
    },
    enabled: open,
  });

  const membersQuery = useQuery({
    queryKey: ["workspace-members", workspaceId],
    queryFn: () => getWorkspaceMembers(workspaceId!),
    enabled: open && Boolean(workspaceId),
  });

  const files: Array<PersonalFile | WorkspaceFile> = filesQuery.data?.files ?? [];
  const activeMembers = (membersQuery.data ?? []).filter((member) => member.status === "ACTIVE");
  const tasks = tasksQuery.data ?? [];
  const today = dateKey(new Date());

  const completedCount = tasks.filter((task) => task.status === "DONE").length;
  const inProgressCount = tasks.filter((task) => task.status === "IN_PROGRESS").length;
  const overdueCount = tasks.filter(
    (task) => task.status !== "DONE" && task.dueAt && dateKey(new Date(task.dueAt)) < today,
  ).length;

  const visibleTasks = filter === "ALL" ? tasks : tasks.filter((task) => task.status === filter);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["productivity-tasks", workspaceId ?? "personal"] }),
      queryClient.invalidateQueries({ queryKey: ["calendar-events", workspaceId ?? "personal"] }),
    ]);

  const save = useMutation({
    mutationFn: () => {
      if (!title.trim()) throw new Error("Add a task title.");
      const progressValue = Number(progress);
      if (!Number.isInteger(progressValue) || progressValue < 0 || progressValue > 100) {
        throw new Error("Progress must be a whole number between 0 and 100.");
      }
      const parsedDueDate = dueDate.trim() ? new Date(`${dueDate.trim()}T12:00:00`) : null;
      if (parsedDueDate && Number.isNaN(parsedDueDate.getTime())) {
        throw new Error("Enter the deadline as YYYY-MM-DD.");
      }
      return saveTask(
        {
          title: title.trim(),
          description: description.trim() || null,
          status,
          progress: progressValue,
          dueAt: parsedDueDate?.toISOString() ?? null,
          assigneeUserId: workspaceId ? assigneeUserId || null : undefined,
          fileIds,
        },
        workspaceId ?? undefined,
        editing?.id,
      );
    },
    onSuccess: async () => {
      setOpen(false);
      setError("");
      await refresh();
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The task could not be saved."),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteTask(id, workspaceId ?? undefined),
    onSuccess: refresh,
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The task could not be deleted."),
  });

  function startCreate() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setStatus("TODO");
    setProgress("0");
    setDueDate("");
    setAssigneeUserId("");
    setFileIds([]);
    setError("");
    setOpen(true);
  }

  function startEdit(task: ProductivityTask) {
    setEditing(task);
    setTitle(task.title);
    setDescription(task.description ?? "");
    setStatus(task.status);
    setProgress(String(task.progress));
    setDueDate(task.dueAt ? new Date(task.dueAt).toISOString().slice(0, 10) : "");
    setAssigneeUserId(task.assignee?.user.id ?? "");
    setFileIds(task.attachments.map(({ fileId }) => fileId));
    setError("");
    setOpen(true);
  }

  function confirmDelete(task: ProductivityTask) {
    Alert.alert("Delete task?", task.title, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(task.id) },
    ]);
  }

  if (tasksQuery.isPending || workspacesQuery.isPending) {
    return <TaskState title="Loading tasks…" workspaceId={workspaceId} />;
  }

  if (tasksQuery.isError) {
    return (
      <TaskState
        title="Tasks couldn’t load"
        detail={message(tasksQuery.error)}
        retry={() => void tasksQuery.refetch()}
        workspaceId={workspaceId}
      />
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
      style={styles.screen}
    >
      <PageHeader
        title="Tasks"
        subtitle={workspaceId ? "Shared tasks for your workspace." : "Your personal task list."}
        fallbackHref={workspaceId ? "/(app)/workspace" : "/(app)"}
        action={(
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create a task"
            onPress={startCreate}
            style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
          >
            <AppIcon name="plus" size={17} color={colors.surface} />
            <Text style={styles.headerActionText}>New</Text>
          </Pressable>
        )}
      />

      <View style={styles.scopeSection}>
        <Text style={styles.scopeHeading}>{workspaceId ? "Team tasks" : "Personal tasks"}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopes}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !workspaceId }}
            onPress={() => setWorkspaceId(null)}
            style={({ pressed }) => [
              styles.scopePill,
              !workspaceId && styles.scopePillActive,
              pressed && styles.pressed,
            ]}
          >
            {!workspaceId ? <View style={styles.activePillDot} /> : null}
            <Text style={[styles.scopeText, !workspaceId && styles.scopeTextActive]}>Personal</Text>
          </Pressable>

          {(workspacesQuery.data ?? []).map((workspace) => {
            const active = workspaceId === workspace.id;
            return (
              <Pressable
                key={workspace.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setWorkspaceId(workspace.id)}
                style={({ pressed }) => [
                  styles.scopePill,
                  active && styles.scopePillActive,
                  pressed && styles.pressed,
                ]}
              >
                {active ? <View style={styles.activePillDot} /> : null}
                <Text style={[styles.scopeText, active && styles.scopeTextActive]}>{workspace.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <SectionHeading eyebrow="OVERVIEW" title="At a glance" />
      <View style={styles.metrics}>
        <Metric label="Total tasks" value={tasks.length} icon="overview" helper="Across this space" tone={colors.ink} tint={colors.surfaceMuted} />
        <Metric label="In progress" value={inProgressCount} icon="clock" helper="Currently moving" tone={colors.info} tint={colors.infoWash} />
        <Metric label="Completed" value={completedCount} icon="checkCircle" helper="Work finished" tone={colors.success} tint={colors.successWash} />
        <Metric
          label="Overdue"
          value={overdueCount}
          icon="reminder"
          helper={overdueCount > 0 ? "Needs attention" : "You're on track"}
          tone={overdueCount > 0 ? colors.red : colors.muted}
          tint={overdueCount > 0 ? colors.redWash : colors.surfaceMuted}
        />
      </View>

      {/* Status Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {(["ALL", ...taskStatuses] as const).map((item) => {
          const count = item === "ALL" ? tasks.length : tasks.filter((task) => task.status === item).length;
          const label = item === "ALL" ? "All tasks" : statusConfig[item].label;
          const selected = filter === item;

          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setFilter(item)}
              style={[styles.filterChip, selected && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, selected && styles.filterTextActive]}>{label}</Text>
              <View style={[styles.countPill, selected && styles.countPillActive]}>
                <Text style={[styles.filterCount, selected && styles.filterTextActive]}>{count}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {error && !open ? (
        <Text accessibilityRole="alert" style={styles.errorBanner}>
          {error}
        </Text>
      ) : null}

      {/* Task Feed */}
      {!tasks.length ? (
        <EmptyState
          title="Your task list is clear"
          description="Create a task or turn meeting action items into trackable work."
          icon="checkCircle"
          action={(
            <Pressable
              accessibilityRole="button"
              onPress={startCreate}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryBtnText}>Create your first task</Text>
            </Pressable>
          )}
        />
      ) : !visibleTasks.length ? (
        <EmptyState
          title={`No ${filter === "ALL" ? "" : `${statusConfig[filter].label.toLowerCase()} `}tasks`}
          description="Switch filters above or create a new task to get started."
          icon="overview"
        />
      ) : (
        <View style={styles.taskList}>
          {visibleTasks.map((task) => {
            const cfg = statusConfig[task.status];
            const isOverdue =
              task.status !== "DONE" && Boolean(task.dueAt) && dateKey(new Date(task.dueAt!)) < today;
            const daysUntilDue = task.dueAt
              ? Math.round((new Date(`${dateKey(new Date(task.dueAt))}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86_400_000)
              : null;
            const isDueSoon = task.status !== "DONE" && daysUntilDue !== null && daysUntilDue >= 0 && daysUntilDue <= 3;
            const dueLabel = isOverdue ? "Overdue" : isDueSoon ? daysUntilDue === 0 ? "Due today" : "Due soon" : "Due";
            const clampedProgress = Math.max(0, Math.min(100, task.progress));

            return (
              <Pressable
                key={task.id}
                onPress={() => startEdit(task)}
                style={({ pressed }) => [styles.taskCard, pressed && styles.cardPressed]}
              >
                <View style={styles.taskCardTop}>
                  <View style={styles.taskTitleWrap}>
                    <View style={[styles.statusBadge, { backgroundColor: cfg.badgeBg }]}>
                      <View style={[styles.statusDot, { backgroundColor: cfg.dotColor }]} />
                      <Text style={[styles.statusBadgeText, { color: cfg.badgeText }]}>{cfg.label}</Text>
                    </View>
                    <Text numberOfLines={2} style={styles.taskTitle}>
                      {task.title}
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${task.title}`}
                    onPress={(event) => {
                      event.stopPropagation?.();
                      confirmDelete(task);
                    }}
                    style={styles.deleteBtn}
                  >
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                </View>

                {task.description ? (
                  <Text numberOfLines={2} style={styles.body}>
                    {task.description}
                  </Text>
                ) : null}

                {/* Progress Bar */}
                <View style={styles.progressSection}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressLabel}>Completion</Text>
                    <Text style={styles.progressValue}>{clampedProgress}%</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${clampedProgress}%`,
                          backgroundColor: cfg.dotColor,
                        },
                      ]}
                    />
                  </View>
                </View>

                {/* Footer Metadata */}
                <View style={styles.metaRow}>
                  {task.dueAt ? (
                    <View style={[styles.metaChip, isOverdue && styles.metaChipOverdue, isDueSoon && styles.metaChipSoon]}>
                      <Text style={[styles.metaChipText, isOverdue && styles.metaChipTextOverdue, isDueSoon && styles.metaChipTextSoon]}>
                        {dueLabel} ·{" "}
                        {dateLabel(task.dueAt)}
                      </Text>
                    </View>
                  ) : null}

                  {task.assignee?.user ? (
                    <View style={styles.metaChip}>
                      <Text numberOfLines={1} style={styles.metaChipText}>
                        {task.assignee.user.name}
                      </Text>
                    </View>
                  ) : null}

                  {task.attachments.length ? (
                    <View style={styles.metaChip}>
                      <Text style={styles.metaChipText}>
                        {task.attachments.length} file{task.attachments.length === 1 ? "" : "s"}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Create / Edit Modal Sheet */}
      <Modal
        animationType="slide"
        transparent
        statusBarTranslucent
        visible={open}
        onRequestClose={() => setOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalKeyboard}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.backdrop}>
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              <View style={styles.sheetHeader}>
                <View style={styles.grabber} />
                <Text style={styles.kicker}>{workspaceId ? "SHARED TASK" : "PERSONAL TASK"}</Text>
                <Text style={styles.sheetTitle}>{editing ? "Edit task" : "Create task"}</Text>
              </View>
              <ScrollView
                style={styles.sheetScroll}
                contentContainerStyle={styles.sheetContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Title</Text>
                <TextInput
                  maxLength={200}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Finalize Q4 budget deck"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Details</Text>
                <TextInput
                  multiline
                  maxLength={10000}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Add context, links, or deliverables…"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, styles.multiline]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Status</Text>
                <View style={styles.statuses}>
                  {taskStatuses.map((item) => {
                    const active = status === item;
                    return (
                      <Pressable
                        key={item}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setStatus(item)}
                        style={[styles.statusChip, active && styles.statusChipActive]}
                      >
                        <Text style={[styles.statusChipText, active && styles.statusChipTextActive]}>
                          {statusConfig[item].label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.row}>
                <View style={styles.fieldHalf}>
                  <Text style={styles.label}>Progress (0–100)</Text>
                  <TextInput
                    keyboardType="number-pad"
                    value={progress}
                    onChangeText={setProgress}
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                    style={styles.input}
                  />
                </View>
                <View style={styles.fieldHalf}>
                  <Text style={styles.label}>Deadline</Text>
                  <TextInput
                    value={dueDate}
                    onChangeText={setDueDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.muted}
                    style={styles.input}
                  />
                </View>
              </View>

              {workspaceId ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Assign to</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopes}>
                    <Pressable
                      onPress={() => setAssigneeUserId("")}
                      style={[styles.scopePill, !assigneeUserId && styles.scopePillActive]}
                    >
                      <Text style={[styles.scopeText, !assigneeUserId && styles.scopeTextActive]}>Unassigned</Text>
                    </Pressable>
                    {activeMembers.map((member: WorkspaceMember) => {
                      const selected = assigneeUserId === member.user.id;
                      return (
                        <Pressable
                          key={member.user.id}
                          onPress={() => setAssigneeUserId(member.user.id)}
                          style={[styles.scopePill, selected && styles.scopePillActive]}
                        >
                          <Text style={[styles.scopeText, selected && styles.scopeTextActive]}>
                            {member.displayName || member.user.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Attach documents</Text>
                {filesQuery.isPending ? (
                  <ActivityIndicator color={colors.green} style={styles.loaderPad} />
                ) : files.length ? (
                  <View style={styles.fileList}>
                    {files.map((file) => {
                      const checked = fileIds.includes(file.id);
                      return (
                        <Pressable
                          key={file.id}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          onPress={() =>
                            setFileIds((current) =>
                              current.includes(file.id) ? current.filter((id) => id !== file.id) : [...current, file.id],
                            )
                          }
                          style={[styles.fileRow, checked && styles.fileRowChecked]}
                        >
                          <AppIcon
                            name="checkSquare"
                            size={18}
                            color={checked ? colors.greenDark : colors.muted}
                          />
                          <Text numberOfLines={1} style={styles.fileName}>
                            {file.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={styles.emptyHint}>No files available in this space.</Text>
                )}
              </View>

              {error ? (
                <Text accessibilityRole="alert" style={styles.errorBanner}>
                  {error}
                </Text>
              ) : null}

              </ScrollView>
              <View style={styles.sheetFooter}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setOpen(false)}
                  style={({ pressed }) => [styles.secondaryBtn, styles.actionFlex, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: save.isPending, busy: save.isPending }}
                  disabled={save.isPending}
                  onPress={() => {
                    setError("");
                    save.mutate();
                  }}
                  style={({ pressed }) => [styles.primaryBtn, styles.actionFlex, pressed && styles.pressed]}
                >
                  <Text style={styles.primaryBtnText}>{save.isPending ? "Saving…" : "Save task"}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function Metric({
  label,
  value,
  icon,
  helper,
  tone,
  tint,
}: {
  label: string;
  value: number;
  icon: IconName;
  helper: string;
  tone: string;
  tint: string;
}) {
  return (
    <View style={styles.metricCard}>
      <View style={styles.metricTop}>
        <View style={[styles.metricIconWrap, { backgroundColor: tint }]}>
          <AppIcon name={icon} size={16} color={tone} />
        </View>
      </View>
      <View>
        <Text style={[styles.metricValue, { color: tone }]}>{value}</Text>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={styles.metricHelper}>{helper}</Text>
      </View>
    </View>
  );
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "Please try again.";
}

function TaskState({
  title,
  detail,
  retry,
  workspaceId,
}: {
  title: string;
  detail?: string;
  retry?: () => void;
  workspaceId: string | null;
}) {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
      style={styles.screen}
    >
      <PageHeader
        title="Tasks"
        fallbackHref={workspaceId ? { pathname: "/(app)/workspace", params: { workspaceId } } : "/(app)"}
      />
      <State title={title} detail={detail} retry={retry} />
    </ScrollView>
  );
}

function State({ title, detail, retry }: { title: string; detail?: string; retry?: () => void }) {
  return (
    <View style={styles.state}>
      {!detail ? <ActivityIndicator color={colors.green} /> : null}
      <Text style={styles.emptyTitle}>{title}</Text>
      {detail ? <Text style={styles.emptySubtitle}>{detail}</Text> : null}
      {retry ? (
        <Pressable onPress={retry} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Try again</Text>
        </Pressable>
      ) : null}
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
    maxWidth: 650,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 44,
    gap: 16,
  },
  kicker: {
    color: colors.greenDark,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  headerAction: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: colors.green,
    paddingHorizontal: 12,
  },
  headerActionText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: "700",
  },
  scopeSection: {
    gap: 10,
  },
  scopeHeading: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
  },
  primaryBtn: {
    minHeight: 44,
    backgroundColor: colors.green,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: "700",
  },
  secondaryBtn: {
    minHeight: 44,
    backgroundColor: colors.greenWash,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: colors.greenDark,
    fontSize: 13,
    fontWeight: "700",
  },
  actionFlex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  scopes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  scopePill: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.background,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  scopePillActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenWash,
  },
  activePillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  scopeText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  scopeTextActive: {
    color: colors.greenDark,
  },
  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  metricCard: {
    width: "50%",
    minHeight: 88,
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  metricTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  metricIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  metricValue: {
    color: colors.ink,
    fontSize: 23,
    lineHeight: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  metricLabel: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 1,
  },
  metricHelper: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 3,
  },
  filters: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingLeft: 13,
    paddingRight: 8,
    paddingVertical: 6,
  },
  filterChipActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenWash,
  },
  filterText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  filterTextActive: {
    color: colors.greenDark,
  },
  countPill: {
    minWidth: 20,
    height: 20,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    backgroundColor: colors.background,
  },
  countPillActive: {
    backgroundColor: "rgba(22, 101, 52, 0.14)",
  },
  filterCount: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  taskList: {
    gap: 10,
  },
  taskCard: {
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    borderRadius: 0,
    backgroundColor: "transparent",
    paddingHorizontal: 0,
    paddingVertical: 15,
  },
  cardPressed: {
    opacity: 0.72,
  },
  taskCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  taskTitleWrap: {
    flex: 1,
    gap: 6,
  },
  statusBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  taskTitle: {
    color: colors.ink,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  body: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 19,
  },
  progressSection: {
    gap: 5,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  progressValue: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: "800",
  },
  progressTrack: {
    height: 6,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: colors.greenWash,
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  metaChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.line,
  },
  metaChipOverdue: {
    backgroundColor: colors.redWash,
    borderColor: "rgba(185, 28, 28, 0.2)",
  },
  metaChipSoon: {
    backgroundColor: colors.warningWash,
    borderColor: "rgba(155, 108, 34, 0.2)",
  },
  metaChipText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  metaChipTextOverdue: {
    color: colors.red,
    fontWeight: "700",
  },
  metaChipTextSoon: {
    color: colors.warning,
    fontWeight: "700",
  },
  deleteBtn: {
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: colors.redWash,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deleteText: {
    color: colors.red,
    fontSize: 11,
    fontWeight: "700",
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptySubtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  emptyHint: {
    color: colors.muted,
    fontSize: 12,
    paddingVertical: 4,
  },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(12, 31, 24, 0.45)",
  },
  modalKeyboard: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "90%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  sheetHeader: {
    gap: 7,
    paddingBottom: 14,
  },
  sheetScroll: {
    flexShrink: 1,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.line,
    alignSelf: "center",
    marginBottom: 5,
  },
  sheetContent: {
    gap: 12,
    paddingBottom: 16,
    paddingTop: 2,
  },
  sheetTitle: {
    color: colors.ink,
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: -0.35,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700",
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
  },
  multiline: {
    minHeight: 86,
    textAlignVertical: "top",
  },
  statuses: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  statusChip: {
    minHeight: 44,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  statusChipActive: {
    borderColor: colors.green,
    backgroundColor: colors.greenWash,
  },
  statusChipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  statusChipTextActive: {
    color: colors.greenDark,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  fieldHalf: {
    flex: 1,
    gap: 6,
  },
  fileList: {
    gap: 6,
  },
  fileRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  fileRowChecked: {
    borderColor: colors.green,
    backgroundColor: colors.greenWash,
  },
  fileName: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    fontWeight: "500",
  },
  loaderPad: {
    paddingVertical: 12,
  },
  sheetFooter: {
    flexDirection: "row",
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    paddingTop: 12,
  },
  errorBanner: {
    color: colors.red,
    backgroundColor: colors.redWash,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },
  state: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 24,
  },
});