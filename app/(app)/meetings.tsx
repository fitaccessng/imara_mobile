import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { File as LocalFile } from "expo-file-system";
import { ExpoSpeechRecognitionModule } from "expo-speech-recognition";
import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { uploadPersonalFile, uploadWorkspaceFile } from "@/files/api";
import { getCalendarEvents } from "@/calendar/api";
import { getWorkspaces } from "@/communications/api";
import { createMeetingTask, deleteMeeting, getMeetings, saveMeeting, type MeetingRecord } from "@/productivity/api";
import { draftMeetingOutcomes } from "@/productivity/meeting-outcomes";
import { colors } from "@/ui/theme";

type MeetingStage = "create" | "record" | "review" | "edit" | null;

export default function MeetingsScreen() {
  const route = useLocalSearchParams<{ workspaceId?: string }>();
  const queryClient = useQueryClient();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [stage, setStage] = useState<MeetingStage>(null);
  const [meeting, setMeeting] = useState<MeetingRecord | null>(null);
  const [title, setTitle] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");
  const [transcript, setTranscript] = useState("");
  const [summary, setSummary] = useState("");
  const [decisions, setDecisions] = useState("");
  const [actionItems, setActionItems] = useState("");
  const [calendarEventId, setCalendarEventId] = useState("");
  const [recordingFileId, setRecordingFileId] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const transcriptRef = useRef("");
  const recordingRef = useRef(false);
  const captureStartedRef = useRef(false);
  const finishRequestedRef = useRef(false);
  const recognitionEndedRef = useRef(false);
  const audioEndedRef = useRef(false);
  const captureFinalizingRef = useRef(false);
  const recordingUriRef = useRef<string | null>(null);
  const recordingStartedAtRef = useRef(0);
  const workspaceIdRef = useRef(workspaceId);
  workspaceIdRef.current = workspaceId;

  const workspacesQuery = useQuery({ queryKey: ["workspaces"], queryFn: getWorkspaces });
  useEffect(() => {
    if (route.workspaceId && workspacesQuery.data?.some((workspace) => workspace.id === route.workspaceId)) {
      setWorkspaceId(route.workspaceId);
    }
  }, [route.workspaceId, workspacesQuery.data]);
  const meetingsQuery = useQuery({
    queryKey: ["productivity-meetings", workspaceId ?? "personal"],
    queryFn: () => getMeetings(workspaceId ?? undefined),
  });
  const eventsQuery = useQuery({
    queryKey: ["calendar-events", workspaceId ?? "personal"],
    queryFn: () => getCalendarEvents(workspaceId ?? undefined),
    enabled: stage === "create",
  });
  const events = (eventsQuery.data ?? []).filter((event) => !event.linkedMeetingId);

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["productivity-meetings", workspaceId ?? "personal"] }),
    queryClient.invalidateQueries({ queryKey: ["calendar-events", workspaceId ?? "personal"] }),
    queryClient.invalidateQueries({ queryKey: ["productivity-tasks", workspaceId ?? "personal"] }),
  ]);

  const create = useMutation({
    mutationFn: () => {
      if (!title.trim()) throw new Error("Add a meeting title before continuing.");
      const start = new Date();
      return saveMeeting({
        title: title.trim(),
        startedAt: start.toISOString(),
        transcript: "",
        calendarEventId: calendarEventId || null,
      }, workspaceId ?? undefined);
    },
    onSuccess: async (created) => {
      setMeeting(created);
      setTitle(created.title);
      setStartedAt(created.startedAt ?? new Date().toISOString());
      setEndedAt("");
      setTranscript("");
      transcriptRef.current = "";
      setSummary("");
      setDecisions("");
      setActionItems("");
      setRecordingFileId("");
      setError("");
      setStage("record");
      await refresh();
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The meeting could not be created."),
  });

  const save = useMutation({
    mutationFn: () => {
      if (!meeting) throw new Error("Create the meeting before saving its notes.");
      if (!title.trim()) throw new Error("Add a meeting title.");
      return saveMeeting({
        title: title.trim(),
        startedAt: startedAt || null,
        endedAt: endedAt || null,
        transcript,
        summary: summary.trim() || null,
        decisions: decisions.split("\n").map((item) => item.trim()).filter(Boolean),
        recordingFileId: recordingFileId || null,
        calendarEventId: calendarEventId || null,
        ...(stage === "review"
          ? { actionItems: actionItems.split("\n").map((item) => item.trim()).filter(Boolean).map((item) => ({ title: item })) }
          : {}),
      }, workspaceId ?? undefined, meeting.id);
    },
    onSuccess: async () => {
      setStage(null);
      setMeeting(null);
      setError("");
      await refresh();
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The meeting could not be saved."),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteMeeting(id, workspaceId ?? undefined),
    onSuccess: refresh,
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The meeting could not be deleted."),
  });
  const makeTask = useMutation({
    mutationFn: ({ meetingId, actionItemId }: { meetingId: string; actionItemId: string }) =>
      createMeetingTask(meetingId, actionItemId, workspaceId ?? undefined),
    onSuccess: refresh,
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The task could not be created."),
  });

  async function uploadRecording(uri: string) {
    setIsUploading(true);
    try {
      const file = new LocalFile(uri);
      const stored = workspaceIdRef.current
        ? await uploadWorkspaceFile(workspaceIdRef.current, file, null)
        : await uploadPersonalFile(file, null);
      setRecordingFileId(stored.id);
    } finally {
      setIsUploading(false);
    }
  }

  async function finalizeCapture() {
    if (
      !finishRequestedRef.current
      || !recognitionEndedRef.current
      || !audioEndedRef.current
      || captureFinalizingRef.current
    ) return;
    captureFinalizingRef.current = true;
    setIsRecording(false);
    setIsFinishing(true);
    recordingRef.current = false;
    setEndedAt(new Date().toISOString());
    setError("");
    const outcomeDraft = draftMeetingOutcomes(transcriptRef.current);
    setSummary((current) => current.trim() || outcomeDraft.summary);
    setDecisions((current) => current.trim() || outcomeDraft.decisions.join("\n"));
    setActionItems((current) => current.trim() || outcomeDraft.actionItems.join("\n"));
    try {
      if (!recordingUriRef.current) throw new Error("The audio recording could not be saved on this device.");
      await uploadRecording(recordingUriRef.current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The audio recording could not be uploaded.");
    } finally {
      setIsFinishing(false);
      setStage("review");
    }
  }

  useEffect(() => {
    const resultSubscription = ExpoSpeechRecognitionModule.addListener("result", (event) => {
      if (!recordingRef.current) return;
      const text = event.results[0]?.transcript.trim();
      if (!text) return;
      const next = event.isFinal
        ? `${transcriptRef.current.trim()}${transcriptRef.current.trim() ? " " : ""}${text}`
        : `${transcriptRef.current.trim()}${transcriptRef.current.trim() ? " " : ""}${text}`;
      if (event.isFinal) transcriptRef.current = next;
      setTranscript(next);
    });
    const endSubscription = ExpoSpeechRecognitionModule.addListener("end", () => {
      recognitionEndedRef.current = true;
      recordingRef.current = false;
      setIsRecording(false);
      void finalizeCapture();
    });
    const audioEndSubscription = ExpoSpeechRecognitionModule.addListener("audioend", (event) => {
      recordingUriRef.current = event.uri;
      audioEndedRef.current = true;
      void finalizeCapture();
    });
    const errorSubscription = ExpoSpeechRecognitionModule.addListener("error", (event) => {
      setError(event.error === "language-not-supported"
        ? "The offline speech model for English is not installed on this device."
        : event.error === "not-allowed"
          ? "Microphone and speech-recognition permissions are required."
          : `Live transcription stopped (${event.error}). End the meeting to save your recording.`);
    });
    return () => {
      resultSubscription.remove();
      endSubscription.remove();
      audioEndSubscription.remove();
      errorSubscription.remove();
      if (recordingRef.current) ExpoSpeechRecognitionModule.stop();
    };
  }, []);

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  function startCreate() {
    captureStartedRef.current = false;
    finishRequestedRef.current = false;
    recognitionEndedRef.current = false;
    audioEndedRef.current = false;
    captureFinalizingRef.current = false;
    recordingUriRef.current = null;
    recordingRef.current = false;
    setIsRecording(false);
    setElapsedSeconds(0);
    setMeeting(null);
    setTitle("");
    setStartedAt("");
    setEndedAt("");
    setTranscript("");
    transcriptRef.current = "";
    setSummary("");
    setDecisions("");
    setActionItems("");
    setCalendarEventId("");
    setRecordingFileId("");
    setError("");
    setIsFinishing(false);
    setStage("create");
  }

  function startEdit(item: MeetingRecord) {
    setMeeting(item);
    setTitle(item.title);
    setStartedAt(item.startedAt ?? "");
    setEndedAt(item.endedAt ?? "");
    setTranscript(item.transcript);
    transcriptRef.current = item.transcript;
    setSummary(item.summary ?? "");
    setDecisions(item.decisions.join("\n"));
    setActionItems(item.actionItems.map((action) => action.title).join("\n"));
    setCalendarEventId(item.calendarEventId ?? "");
    setRecordingFileId(item.recordingFileId ?? "");
    setError("");
    setStage("edit");
  }

  async function startRecording() {
    setError("");
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      setError("Live speech recognition is unavailable on this device.");
      return;
    }
    if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
      setError("This device does not support on-device transcription, so recording was not started.");
      return;
    }
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setError("Microphone and speech-recognition permissions are required to record.");
        return;
      }
      finishRequestedRef.current = false;
      recognitionEndedRef.current = false;
      audioEndedRef.current = false;
      captureFinalizingRef.current = false;
      recordingUriRef.current = null;
      recordingStartedAtRef.current = Date.now();
      captureStartedRef.current = true;
      recordingRef.current = true;
      setElapsedSeconds(0);
      setIsFinishing(false);
      setIsRecording(true);
      ExpoSpeechRecognitionModule.start({
        lang: "en-US",
        interimResults: true,
        continuous: true,
        addsPunctuation: true,
        requiresOnDeviceRecognition: true,
        recordingOptions: { persist: true },
      });
    } catch (cause) {
      recordingRef.current = false;
      captureStartedRef.current = false;
      setIsFinishing(false);
      setIsRecording(false);
      setError(cause instanceof Error ? cause.message : "Recording could not start.");
    }
  }

  function endMeeting() {
    setError("");
    if (finishRequestedRef.current) return;
    if (!captureStartedRef.current) {
      setEndedAt(new Date().toISOString());
      setStage("review");
      return;
    }
    finishRequestedRef.current = true;
    setIsFinishing(true);
    setIsRecording(false);
    if (recognitionEndedRef.current && audioEndedRef.current) {
      void finalizeCapture();
    } else {
      ExpoSpeechRecognitionModule.stop();
    }
  }

  function confirmDelete(item: MeetingRecord) {
    Alert.alert("Delete meeting?", item.title, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(item.id) },
    ]);
  }

  if (workspacesQuery.isPending || meetingsQuery.isPending) return <State title="Loading meetings…" />;
  if (meetingsQuery.isError) return <State title="Meetings couldn’t load" detail={message(meetingsQuery.error)} retry={() => void meetingsQuery.refetch()} />;
  const meetings = meetingsQuery.data ?? [];
  const isReview = stage === "review";

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.kicker}>{workspaceId ? "BUSINESS WORKSPACE" : "PERSONAL WORKSPACE"}</Text>
          <Text style={styles.title}>Meeting Room</Text>
          <Text style={styles.subtitle}>One place for the recording, live transcript and what comes next.</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={startCreate} style={styles.primary}>
          <Text style={styles.primaryText}>＋ New</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopes}>
        <Pressable onPress={() => setWorkspaceId(null)} style={[styles.scope, !workspaceId && styles.scopeActive]}>
          <Text style={[styles.scopeText, !workspaceId && styles.scopeTextActive]}>Personal</Text>
        </Pressable>
        {(workspacesQuery.data ?? []).map((workspace) => (
          <Pressable key={workspace.id} onPress={() => setWorkspaceId(workspace.id)} style={[styles.scope, workspaceId === workspace.id && styles.scopeActive]}>
            <Text style={[styles.scopeText, workspaceId === workspace.id && styles.scopeTextActive]}>{workspace.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {!meetings.length ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Text style={styles.emptyIconText}>◉</Text></View>
          <Text style={styles.cardTitle}>Make room for the conversation</Text>
          <Text style={styles.subtitle}>Create a meeting first. Then record it with a live, editable transcript.</Text>
          <Pressable onPress={startCreate} style={styles.secondary}><Text style={styles.secondaryText}>Create a meeting</Text></Pressable>
        </View>
      ) : meetings.map((item) => {
        const status = meetingStatus(item);
        return (
        <View key={item.id} style={styles.card}>
          <Pressable onPress={() => startEdit(item)} style={styles.meetingCopy}>
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={[styles.statusPill, styles[status.style]]}>{status.label}</Text>
            </View>
            <Text style={styles.meta}>{item.startedAt ? dateLabel(item.startedAt) : "No date"}{item.calendarEvent ? ` · ${item.calendarEvent.title}` : ""}</Text>
            {item.summary ? <Text style={styles.body}>{item.summary}</Text> : null}
            {item.decisions.length ? <View style={styles.detailBlock}><Text style={styles.detailLabel}>DECISIONS</Text>{item.decisions.map((decision, index) => <Text key={`${item.id}-decision-${index}`} style={styles.body}>· {decision}</Text>)}</View> : null}
            {item.transcript ? <Text numberOfLines={2} style={styles.transcriptPreview}>{item.transcript}</Text> : null}
            {item.recordingFile ? <Text style={styles.meta}>Recording saved · {item.recordingFile.originalName ?? item.recordingFile.name}</Text> : null}
          </Pressable>
          <View style={styles.cardActions}>
            <Pressable onPress={() => startEdit(item)} style={styles.secondary}><Text style={styles.secondaryText}>Open notes</Text></Pressable>
            <Pressable onPress={() => confirmDelete(item)} style={styles.delete}><Text style={styles.deleteText}>Delete</Text></Pressable>
          </View>
          {item.actionItems.map((action) => (
            <View key={action.id} style={styles.actionItem}>
              <Text style={styles.body}>□ {action.title}</Text>
              <Pressable disabled={Boolean(action.personalTaskId || action.workspaceTaskId) || makeTask.isPending} onPress={() => makeTask.mutate({ meetingId: item.id, actionItemId: action.id })} style={styles.taskButton}>
                <Text style={styles.taskButtonText}>{action.personalTaskId || action.workspaceTaskId ? "Task created" : "Create task"}</Text>
              </Pressable>
            </View>
            ))}
        </View>
        );
      })}
      {error && !stage ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

      <Modal animationType="slide" transparent visible={stage !== null} onRequestClose={() => {
        if (stage === "record") endMeeting();
        else setStage(null);
      }}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, stage === "record" && styles.recordingSheet]}>
            <View style={styles.grabber} />
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>
              {stage === "create" ? (
                <>
                  <Text style={styles.kicker}>START WITH A MEETING</Text>
                  <Text style={styles.sheetTitle}>Name the conversation</Text>
                  <Text style={styles.sheetIntro}>We’ll create the meeting before opening the recorder.</Text>
                  <Text style={styles.label}>Meeting title</Text>
                  <TextInput autoFocus maxLength={200} value={title} onChangeText={setTitle} placeholder="e.g. Weekly team check-in" style={styles.input} />
                  <Text style={styles.label}>Link calendar event <Text style={styles.optional}>OPTIONAL</Text></Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopes}>
                    <Pressable onPress={() => setCalendarEventId("")} style={[styles.scope, !calendarEventId && styles.scopeActive]}>
                      <Text style={[styles.scopeText, !calendarEventId && styles.scopeTextActive]}>None</Text>
                    </Pressable>
                    {events.map((event) => (
                      <Pressable key={event.id} onPress={() => setCalendarEventId(event.id)} style={[styles.scope, calendarEventId === event.id && styles.scopeActive]}>
                        <Text style={[styles.scopeText, calendarEventId === event.id && styles.scopeTextActive]}>{event.title}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  {eventsQuery.isError ? <Text accessibilityRole="alert" style={styles.error}>Calendar events could not be loaded.</Text> : null}
                  {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
                  <View style={styles.actions}>
                    <Pressable onPress={() => setStage(null)} style={styles.secondary}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                    <Pressable disabled={create.isPending} onPress={() => { setError(""); create.mutate(); }} style={styles.primary}>
                      {create.isPending ? <ActivityIndicator color={colors.surface} /> : <Text style={styles.primaryText}>Create & continue</Text>}
                    </Pressable>
                  </View>
                </>
              ) : null}

              {stage === "record" ? (
                <>
                  <View style={styles.recordHeader}>
                    <View style={styles.recordHeading}>
                      <Text style={styles.kicker}>MEETING CREATED</Text>
                      <Text style={styles.sheetTitle}>{title}</Text>
                      <Text style={styles.meta}>{startedAt ? dateLabel(startedAt) : "Ready to record"}</Text>
                    </View>
                    <View style={[styles.recordIndicator, isRecording && styles.recordIndicatorActive]}><View style={[styles.recordDot, isRecording && styles.recordDotActive]} /></View>
                  </View>
                  <View style={styles.timerCard}>
                    <Text style={styles.timer}>{formatDuration(elapsedSeconds)}</Text>
                    <Text style={styles.timerCaption}>{isRecording ? "RECORDING · TRANSCRIBING LIVE" : captureStartedRef.current ? "RECORDING PAUSED" : "READY WHEN YOU ARE"}</Text>
                    <Text style={styles.localNotice}>Speech is transcribed on-device. The recording is attached to this meeting when you end it.</Text>
                  </View>
                  <View style={styles.transcriptHeader}>
                    <Text style={styles.label}>LIVE TRANSCRIPT</Text>
                    <Text style={styles.transcriptHint}>{isRecording ? "Tap the text to edit" : "Editable at any time"}</Text>
                  </View>
                  <TextInput
                    accessibilityLabel="Live meeting transcript"
                    multiline
                    maxLength={100000}
                    value={transcript}
                    onChangeText={(value) => { transcriptRef.current = value; setTranscript(value); }}
                    placeholder={isRecording ? "Listening… your words will appear here." : "Your transcript will appear here as you speak."}
                    style={[styles.input, styles.transcriptInput]}
                  />
                  {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
                  <View style={styles.actions}>
                    {!isRecording && !captureStartedRef.current ? (
                      <Pressable disabled={isUploading} onPress={() => void startRecording()} style={[styles.primary, styles.recordPrimary]}>
                        <Text style={styles.primaryText}>●  Start recording</Text>
                      </Pressable>
                    ) : (
                      <Pressable disabled={isUploading || isFinishing || captureFinalizingRef.current} onPress={endMeeting} style={[styles.primary, styles.endPrimary]}>
                        <Text style={styles.primaryText}>{isFinishing ? "Finishing…" : "■  End meeting"}</Text>
                      </Pressable>
                    )}
                    {isUploading ? <ActivityIndicator color={colors.green} /> : null}
                  </View>
                  {isFinishing && !isUploading ? <Text style={styles.meta}>Finishing the recording…</Text> : null}
                  {!captureStartedRef.current ? <Pressable onPress={() => { setEndedAt(new Date().toISOString()); setStage("review"); }}><Text style={styles.skipRecording}>Continue without recording</Text></Pressable> : null}
                </>
              ) : null}

              {isReview || stage === "edit" ? (
                <>
                  <Text style={styles.kicker}>{isReview ? "MEETING ENDED" : "AFTER THE MEETING"}</Text>
                  <Text style={styles.sheetTitle}>{isReview ? "Bring it all together" : "Notes & outcomes"}</Text>
                  <Text style={styles.sheetIntro}>{isReview ? "Your transcript is ready. Add a summary, decisions and action items before saving." : "Update the transcript or meeting notes, then save your changes."}</Text>
                  {isReview && transcript.trim() ? <Text style={styles.meta}>Draft notes and outcomes were suggested locally from the transcript. Review and edit them before saving.</Text> : null}
                  <Text style={styles.label}>Meeting title</Text>
                  <TextInput maxLength={200} value={title} onChangeText={setTitle} style={styles.input} />
                  <Text style={styles.label}>Transcript</Text>
                  <TextInput accessibilityLabel="Meeting transcript" multiline maxLength={100000} value={transcript} onChangeText={(value) => { transcriptRef.current = value; setTranscript(value); }} placeholder="Edit your transcript" style={[styles.input, styles.transcriptInput]} />
                  <Text style={styles.label}>Summary</Text>
                  <TextInput accessibilityLabel="Meeting summary" multiline maxLength={20000} value={summary} onChangeText={setSummary} placeholder="What was discussed?" style={[styles.input, styles.multilineShort]} />
                  <Text style={styles.label}>Decisions <Text style={styles.optional}>ONE PER LINE</Text></Text>
                  <TextInput accessibilityLabel="Meeting decisions, one per line" multiline value={decisions} onChangeText={setDecisions} placeholder={"Agree on the launch date\nReview budget next week"} style={[styles.input, styles.multilineShort]} />
                  {isReview ? (
                    <>
                      <Text style={styles.label}>Action items <Text style={styles.optional}>ONE PER LINE</Text></Text>
                      <TextInput accessibilityLabel="Meeting action items, one per line" multiline value={actionItems} onChangeText={setActionItems} placeholder={"Send the project brief\nSchedule a follow-up"} style={[styles.input, styles.multilineShort]} />
                    </>
                  ) : meeting?.actionItems.length ? (
                    <View style={styles.detailBlock}>
                      <Text style={styles.label}>Action items</Text>
                      {meeting.actionItems.map((action) => <Text key={action.id} style={styles.body}>□ {action.title}</Text>)}
                    </View>
                  ) : null}
                  {meeting?.recordingFile || recordingFileId ? <Text style={styles.meta}>Recording saved and attached to this meeting.</Text> : null}
                  {isUploading ? <Text style={styles.meta}>Uploading recording…</Text> : null}
                  {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
                  <View style={styles.actions}>
                    <Pressable onPress={() => setStage(null)} style={styles.secondary}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                    <Pressable disabled={save.isPending || isUploading} onPress={() => { setError(""); save.mutate(); }} style={styles.primary}>
                      {save.isPending ? <ActivityIndicator color={colors.surface} /> : <Text style={styles.primaryText}>Save meeting</Text>}
                    </Pressable>
                  </View>
                </>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "Please try again.";
}

function meetingStatus(item: MeetingRecord): { label: string; style: "statusDone" | "statusNotStarted" | "statusInProgress" } {
  if (item.endedAt) return { label: "DONE", style: "statusDone" };
  if (!item.startedAt || new Date(item.startedAt).getTime() > Date.now()) {
    return { label: "NOT STARTED", style: "statusNotStarted" };
  }
  return { label: "IN PROGRESS", style: "statusInProgress" };
}

function State({ title, detail, retry }: { title: string; detail?: string; retry?: () => void }) {
  return <View style={styles.state}>{!detail ? <ActivityIndicator color={colors.green} /> : null}<Text style={styles.cardTitle}>{title}</Text>{detail ? <Text style={styles.subtitle}>{detail}</Text> : null}{retry ? <Pressable onPress={retry}><Text style={styles.retry}>Try again</Text></Pressable> : null}</View>;
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 20, paddingTop: 22, paddingBottom: 40, gap: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 14 },
  headerCopy: { flex: 1, gap: 5 },
  kicker: { color: colors.greenDark, fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: colors.ink, fontSize: 31, lineHeight: 37, fontWeight: "700", letterSpacing: -0.8 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  primary: { minHeight: 44, backgroundColor: colors.green, borderRadius: 13, paddingHorizontal: 17, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.surface, fontSize: 13, fontWeight: "800" },
  secondary: { backgroundColor: colors.greenWash, borderRadius: 11, paddingHorizontal: 14, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.greenDark, fontSize: 12, fontWeight: "800" },
  scopes: { flexDirection: "row", gap: 8, paddingVertical: 2 },
  scope: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  scopeActive: { borderColor: colors.green, backgroundColor: colors.greenWash },
  scopeText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  scopeTextActive: { color: colors.greenDark },
  empty: { alignItems: "center", gap: 11, borderWidth: 0, borderColor: colors.line, borderRadius: 0, backgroundColor: "transparent", paddingHorizontal: 18, paddingVertical: 22 },
  emptyIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.greenWash, alignItems: "center", justifyContent: "center" },
  emptyIconText: { color: colors.greenDark, fontSize: 26 },
  card: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line, borderRadius: 0, backgroundColor: "transparent", paddingHorizontal: 0, paddingVertical: 14, gap: 11 },
  meetingCopy: { gap: 8 },
  cardHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: "800" },
  statusPill: { overflow: "hidden", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, fontSize: 8, fontWeight: "800", letterSpacing: 0.6 },
  statusDone: { backgroundColor: colors.successWash, color: colors.success },
  statusNotStarted: { backgroundColor: colors.surfaceMuted, color: colors.muted },
  statusInProgress: { backgroundColor: colors.infoWash, color: colors.info },
  body: { color: colors.text, fontSize: 13, lineHeight: 20 },
  meta: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  detailBlock: { gap: 5 },
  detailLabel: { color: colors.greenDark, fontSize: 9, fontWeight: "800", letterSpacing: 1.1 },
  transcriptPreview: { color: colors.muted, fontSize: 12, lineHeight: 18, borderLeftWidth: 2, borderLeftColor: colors.line, paddingLeft: 10 },
  cardActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 11 },
  delete: { backgroundColor: colors.redWash, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8 },
  deleteText: { color: colors.red, fontSize: 11, fontWeight: "800" },
  actionItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  taskButton: { backgroundColor: colors.greenWash, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8 },
  taskButtonText: { color: colors.greenDark, fontSize: 10, fontWeight: "800" },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(12,31,24,.52)" },
  sheet: { maxHeight: "92%", backgroundColor: colors.background, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 26 },
  recordingSheet: { backgroundColor: "#F4F6F1" },
  grabber: { width: 42, height: 4, borderRadius: 3, backgroundColor: "#C9D2CA", alignSelf: "center", marginBottom: 18 },
  sheetContent: { gap: 12, paddingBottom: 18 },
  sheetTitle: { color: colors.ink, fontSize: 25, lineHeight: 31, fontWeight: "700", letterSpacing: -0.6 },
  sheetIntro: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: -4 },
  label: { color: colors.ink, fontSize: 12, fontWeight: "800", marginTop: 3 },
  optional: { color: colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 0.7 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface, color: colors.ink, paddingHorizontal: 13, paddingVertical: 12, fontSize: 14 },
  multilineShort: { minHeight: 84, textAlignVertical: "top" },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 5 },
  error: { color: colors.red, fontSize: 12, lineHeight: 18 },
  recordHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  recordHeading: { flex: 1, gap: 5, paddingRight: 15 },
  recordIndicator: { width: 42, height: 42, borderRadius: 16, backgroundColor: colors.greenWash, alignItems: "center", justifyContent: "center" },
  recordIndicatorActive: { backgroundColor: colors.redWash },
  recordDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.green },
  recordDotActive: { backgroundColor: colors.red },
  timerCard: { alignItems: "center", backgroundColor: colors.ink, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 22, gap: 8 },
  timer: { color: colors.surface, fontSize: 38, fontWeight: "600", fontVariant: ["tabular-nums"], letterSpacing: 1 },
  timerCaption: { color: "#AFC7B8", fontSize: 9, fontWeight: "800", letterSpacing: 1.3 },
  localNotice: { color: "#D2DDD5", fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 3 },
  transcriptHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  transcriptHint: { color: colors.muted, fontSize: 10 },
  transcriptInput: { minHeight: 190, maxHeight: 300, textAlignVertical: "top", fontSize: 15, lineHeight: 23, padding: 15 },
  recordPrimary: { flex: 1, minHeight: 52, backgroundColor: colors.greenDark, borderRadius: 14 },
  endPrimary: { flex: 1, minHeight: 52, backgroundColor: colors.red, borderRadius: 14 },
  skipRecording: { color: colors.muted, fontSize: 12, fontWeight: "700", textAlign: "center", paddingVertical: 7 },
  state: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  retry: { color: colors.greenDark, fontSize: 12, fontWeight: "800" },
});
