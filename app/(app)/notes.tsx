import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ExpoSpeechRecognitionModule, type ExpoSpeechRecognitionOptions } from "expo-speech-recognition";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { createNote, deleteNote, getNotes, updateNote, type Note } from "@/notes/api";
import { appendDictationTranscript, bestDictationTranscript, dictationContext } from "@/notes/dictation";
import { noteHtmlToText, prepareNoteBodyForSave } from "@/notes/content";
import { getPersonalFiles, getWorkspaceFileListing, type PersonalFile, type WorkspaceFile } from "@/files/api";
import { getWorkspaces } from "@/communications/api";
import { PageHeader } from "@/ui/components";
import { colors } from "@/ui/theme";

export default function NotesScreen() {
  const route = useLocalSearchParams<{ workspaceId?: string }>();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Note | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [dictating, setDictating] = useState(false);
  const [dictationError, setDictationError] = useState("");
  const [dictationPreview, setDictationPreview] = useState("");

  const workspacesQuery = useQuery({ queryKey: ["workspaces"], queryFn: getWorkspaces });
  useEffect(() => {
    if (route.workspaceId && workspacesQuery.data?.some((workspace) => workspace.id === route.workspaceId)) {
      setWorkspaceId(route.workspaceId);
    }
  }, [route.workspaceId, workspacesQuery.data]);
  const notesQuery = useQuery({
    queryKey: ["notes", workspaceId, search],
    queryFn: () => getNotes(search, workspaceId ?? undefined),
  });
  const filesQuery = useQuery<{ files: Array<PersonalFile | WorkspaceFile> }>({
    queryKey: ["note-attachments", workspaceId],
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
  const fileOptions: Array<PersonalFile | WorkspaceFile> = filesQuery.data?.files ?? [];

  useEffect(() => {
    const resultSubscription = ExpoSpeechRecognitionModule.addListener("result", (event) => {
      const transcript = bestDictationTranscript(event.results);
      if (!transcript) return;
      if (!event.isFinal) {
        setDictationPreview(transcript);
        return;
      }
      setDictationPreview("");
      setBody((current) => appendDictationTranscript(current, transcript));
    });
    const endSubscription = ExpoSpeechRecognitionModule.addListener("end", () => {
      setDictating(false);
      setDictationPreview("");
    });
    const errorSubscription = ExpoSpeechRecognitionModule.addListener("error", (event) => {
      setDictating(false);
      setDictationPreview("");
      setDictationError(event.error === "language-not-supported"
        ? "The offline speech model for English is not installed."
        : event.error === "not-allowed"
          ? "Microphone or speech recognition permission was denied."
          : "On-device dictation stopped. Check microphone access and your offline speech model.");
    });
    return () => {
      resultSubscription.remove();
      endSubscription.remove();
      errorSubscription.remove();
      ExpoSpeechRecognitionModule.abort();
    };
  }, []);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notes", workspaceId] });

  const save = useMutation({
    mutationFn: () => {
      if (!title.trim()) throw new Error("Add a note title.");
      if (!body.trim()) throw new Error("Add note content.");
      const savedBody = prepareNoteBodyForSave(body, selected?.body);
      return selected
        ? updateNote(selected.id, { title: title.trim(), body: savedBody, fileIds }, workspaceId ?? undefined)
        : createNote(title.trim(), savedBody, fileIds, workspaceId ?? undefined);
    },
    onSuccess: async () => {
      setOpen(false);
      setSelected(null);
      setTitle("");
      setBody("");
      setFileIds([]);
      setError("");
      await refresh();
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The note could not be saved."),
  });

  const remove = useMutation({
    mutationFn: (noteId: string) => deleteNote(noteId, workspaceId ?? undefined),
    onSuccess: async () => {
      setSelected(null);
      setOpen(false);
      await refresh();
    },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "The note could not be deleted."),
  });

  function openCreate() {
    setSelected(null);
    setTitle("");
    setBody("");
    setFileIds([]);
    setError("");
    setOpen(true);
  }

  function closeEditor() {
    if (dictating) ExpoSpeechRecognitionModule.stop();
    setDictating(false);
    setDictationPreview("");
    setOpen(false);
  }

  function openEdit(note: Note) {
    setSelected(note);
    setTitle(note.title);
    setBody(noteHtmlToText(note.body));
    setFileIds(note.attachments.map(({ fileId }) => fileId));
    setError("");
    setOpen(true);
  }

  function confirmDelete(note: Note) {
    Alert.alert("Delete this note?", "This removes the note from your personal workspace.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(note.id) },
    ]);
  }

  async function toggleDictation() {
    setDictationError("");
    if (dictating) {
      ExpoSpeechRecognitionModule.stop();
      setDictating(false);
      setDictationPreview("");
      return;
    }
    if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
      setDictationError("This device does not support on-device speech recognition.");
      return;
    }
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setDictationError("Microphone and speech recognition permissions are required.");
        return;
      }
      let recognitionLocale = Intl.DateTimeFormat().resolvedOptions().locale || "en-US";
      if (Platform.OS === "android") {
        const installed = await ExpoSpeechRecognitionModule.getSupportedLocales({});
        const installedLocales = installed.installedLocales;
        const normalizedLocale = recognitionLocale.toLowerCase().split("-u-")[0];
        const language = normalizedLocale.split("-")[0];
        const matchingLocale = installedLocales.find((locale) => locale.toLowerCase() === normalizedLocale)
          ?? installedLocales.find((locale) => locale.toLowerCase().split("-")[0] === language);
        const englishFallback = ["en-NG", "en-GB", "en-US"]
          .map((preferred) => installedLocales.find((locale) => locale.toLowerCase() === preferred.toLowerCase()))
          .find(Boolean)
          ?? installedLocales.find((locale) => locale.toLowerCase().startsWith("en-"));
        recognitionLocale = matchingLocale ?? englishFallback ?? recognitionLocale;
        if (!installedLocales.some((locale) => locale.toLowerCase() === recognitionLocale.toLowerCase())) {
          Alert.alert("Offline language model needed", `Download the ${recognitionLocale} speech model, then try dictation again.`, [
            { text: "Cancel", style: "cancel" },
            { text: "Download model", onPress: () => {
              void ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: recognitionLocale })
                .catch((cause: unknown) => setDictationError(cause instanceof Error ? cause.message : "The offline speech model download could not start."));
            } },
          ]);
          return;
        }
      }
      const recognitionOptions: ExpoSpeechRecognitionOptions = {
        lang: recognitionLocale,
        interimResults: true,
        continuous: true,
        maxAlternatives: 3,
        requiresOnDeviceRecognition: true,
        addsPunctuation: true,
        contextualStrings: dictationContext(title, body),
        iosTaskHint: "dictation",
      };
      if (Platform.OS === "android") {
        recognitionOptions.androidIntentOptions = { EXTRA_LANGUAGE_MODEL: "free_form" };
      }
      ExpoSpeechRecognitionModule.start(recognitionOptions);
      setDictationPreview("");
      setDictating(true);
    } catch (cause) {
      setDictationError(cause instanceof Error ? cause.message : "On-device dictation could not start.");
    }
  }

  if (notesQuery.isPending) return <NotesState title="Loading notes…" workspaceId={workspaceId} />;
  if (notesQuery.isError) return <NotesState title="Notes couldn’t load" detail={message(notesQuery.error)} retry={() => void notesQuery.refetch()} workspaceId={workspaceId} />;

  const notes = notesQuery.data ?? [];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <PageHeader title="Notes" fallbackHref={workspaceId ? "/(app)/workspace" : "/(app)"} />
      <View style={styles.header}>
        <View style={styles.headerCopy}><Text style={styles.kicker}>{workspaceId ? "BUSINESS WORKSPACE" : "PERSONAL WORKSPACE"}</Text><Text style={styles.subtitle}>Notes, ideas and records with document attachments.</Text></View>
        <Pressable onPress={openCreate} style={styles.primaryButton}><Text style={styles.primaryButtonText}>＋ New</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopeChoices}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: !workspaceId }} onPress={() => setWorkspaceId(null)} style={[styles.scopeButton, !workspaceId && styles.scopeButtonSelected]}><Text style={[styles.scopeText, !workspaceId && styles.scopeTextSelected]}>Personal</Text></Pressable>
        {(workspacesQuery.data ?? []).map((workspace) => <Pressable accessibilityRole="button" accessibilityState={{ selected: workspaceId === workspace.id }} key={workspace.id} onPress={() => setWorkspaceId(workspace.id)} style={[styles.scopeButton, workspaceId === workspace.id && styles.scopeButtonSelected]}><Text style={[styles.scopeText, workspaceId === workspace.id && styles.scopeTextSelected]}>{workspace.name}</Text></Pressable>)}
      </ScrollView>
      <TextInput
        onChangeText={setSearch}
        value={search}
        placeholder="Search notes"
        placeholderTextColor={colors.muted}
        style={styles.search}
      />
      {!notes.length ? (
        <View style={styles.empty}><Text style={styles.emptyTitle}>No notes yet</Text><Text style={styles.subtitle}>Create a note for this workspace.</Text><Pressable onPress={openCreate} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Create note</Text></Pressable></View>
      ) : notes.map((note) => (
        <Pressable key={note.id} onPress={() => openEdit(note)} style={styles.noteCard}>
          <View style={styles.noteCopy}><Text numberOfLines={1} style={styles.noteTitle}>{note.title}</Text><Text numberOfLines={3} style={styles.noteBody}>{noteHtmlToText(note.body)}</Text>{note.attachments.length > 0 ? <Text style={styles.meta}>{note.attachments.length} attached document{note.attachments.length === 1 ? "" : "s"}</Text> : null}<Text style={styles.meta}>Updated {dateFormat.format(new Date(note.updatedAt))}</Text></View>
          <Pressable onPress={() => confirmDelete(note)} style={styles.deleteButton}><Text style={styles.deleteText}>Delete</Text></Pressable>
        </Pressable>
      ))}

      <Modal animationType="slide" transparent onRequestClose={closeEditor} visible={open}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardAvoider}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <View style={styles.grabber} />
              <ScrollView
                automaticallyAdjustKeyboardInsets
                contentContainerStyle={styles.sheetContent}
                keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
                keyboardShouldPersistTaps="handled"
              >
              <Text style={styles.kicker}>{workspaceId ? "SHARED WORKSPACE NOTE" : "PRIVATE NOTE"}</Text>
              <Text style={styles.sheetTitle}>{selected ? "Edit note" : "New note"}</Text>
              <Text style={styles.label}>Title</Text>
              <TextInput maxLength={120} onChangeText={setTitle} value={title} placeholder="Note title" placeholderTextColor={colors.muted} style={styles.input} />
              <Text style={styles.label}>Content</Text>
              <TextInput
                maxLength={20000}
                multiline
                onChangeText={setBody}
                scrollEnabled
                textAlignVertical="top"
                value={body}
                placeholder="Write here"
                placeholderTextColor={colors.muted}
                style={[styles.input, styles.textarea]}
              />
              {selected && /<[^>]+>/.test(selected.body) && body !== noteHtmlToText(selected.body)
                ? <Text style={styles.meta}>Editing this formatted note on mobile will replace its rich formatting with plain paragraphs.</Text>
                : null}
              <Pressable onPress={() => void toggleDictation()} style={[styles.secondaryButton, dictating && styles.stopButton]}><Text style={[styles.secondaryButtonText, dictating && styles.stopText]}>{dictating ? "■ Stop dictation" : "🎙 Dictate on this device"}</Text></Pressable>
              <Text accessibilityLiveRegion="polite" style={styles.meta}>{dictating ? `Listening${dictationPreview ? `: ${dictationPreview}` : "…"}` : "On-device transcription; live preview appears while you speak."}</Text>
              {dictationError ? <Text accessibilityRole="alert" style={styles.error}>{dictationError}</Text> : null}
              <Text style={styles.label}>Attach documents</Text>
              {filesQuery.isPending ? <ActivityIndicator color={colors.green} /> : fileOptions.length ? fileOptions.map((file) => <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: fileIds.includes(file.id) }} key={file.id} onPress={() => setFileIds((current) => current.includes(file.id) ? current.filter((id) => id !== file.id) : [...current, file.id])} style={styles.fileOption}><Text style={styles.fileCheck}>{fileIds.includes(file.id) ? "☑" : "□"}</Text><Text numberOfLines={1} style={styles.fileName}>{file.name}</Text></Pressable>) : <Text style={styles.meta}>Upload a file first to attach it to this note.</Text>}
              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
              <View style={styles.actions}>
                <Pressable onPress={closeEditor} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Cancel</Text></Pressable>
                <Pressable disabled={save.isPending} onPress={() => { setError(""); save.mutate(); }} style={styles.primaryButton}><Text style={styles.primaryButtonText}>{save.isPending ? "Saving…" : "Save note"}</Text></Pressable>
              </View>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function NotesState({ title, detail, retry, workspaceId }: { title: string; detail?: string; retry?: () => void; workspaceId: string | null }) {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <PageHeader title="Notes" fallbackHref={workspaceId ? { pathname: "/(app)/workspace", params: { workspaceId } } : "/(app)"} />
      <State title={title} detail={detail} retry={retry} />
    </ScrollView>
  );
}

function State({ title, detail, retry }: { title: string; detail?: string; retry?: () => void }) {
  return <View style={styles.state}>{!detail ? <ActivityIndicator color={colors.green} /> : null}<Text style={styles.noteTitle}>{title}</Text>{detail ? <Text style={styles.subtitle}>{detail}</Text> : null}{retry ? <Pressable onPress={retry}><Text style={styles.retry}>Try again</Text></Pressable> : null}</View>;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Please try again.";
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 650, alignSelf: "center", paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerCopy: { flex: 1, gap: 4 },
  scopeChoices: { flexDirection: "row", gap: 7, paddingVertical: 2 },
  scopeButton: { minHeight: 40, justifyContent: "center", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 9 },
  scopeButtonSelected: { borderColor: colors.green, backgroundColor: colors.greenWash },
  scopeText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  scopeTextSelected: { color: colors.greenDark },
  kicker: { color: colors.greenDark, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  title: { color: colors.ink, fontSize: 27, lineHeight: 33, fontWeight: "700" },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  search: { minHeight: 46, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface, color: colors.ink, paddingHorizontal: 13, paddingVertical: 11, fontSize: 15 },
  primaryButton: { minHeight: 44, backgroundColor: colors.green, borderRadius: 11, paddingHorizontal: 14, paddingVertical: 11, alignItems: "center", justifyContent: "center" },
  primaryButtonText: { color: colors.surface, fontSize: 13, fontWeight: "800" },
  secondaryButton: { minHeight: 42, backgroundColor: colors.greenWash, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
  secondaryButtonText: { color: colors.greenDark, fontSize: 12, fontWeight: "800" },
  stopButton: { backgroundColor: colors.redWash },
  stopText: { color: colors.red },
  fileOption: { flexDirection: "row", alignItems: "center", gap: 9, minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 11 },
  fileCheck: { color: colors.greenDark, fontSize: 14, fontWeight: "800" },
  fileName: { flex: 1, color: colors.text, fontSize: 13 },
  noteCard: { flexDirection: "row", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface, padding: 14 },
  noteCopy: { flex: 1, gap: 4 },
  noteTitle: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  noteBody: { color: colors.text, fontSize: 13, lineHeight: 19 },
  meta: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  deleteButton: { minHeight: 40, justifyContent: "center", alignSelf: "flex-start", backgroundColor: colors.redWash, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8 },
  deleteText: { color: colors.red, fontSize: 11, fontWeight: "800" },
  empty: { alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface, padding: 20 },
  emptyTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(12,31,24,.42)" },
  sheet: { maxHeight: "88%", backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  keyboardAvoider: { flex: 1 },
  grabber: { width: 40, height: 4, borderRadius: 3, backgroundColor: colors.line, alignSelf: "center", marginBottom: 12 },
  sheetContent: { gap: 11, paddingBottom: 12 },
  sheetTitle: { color: colors.ink, fontSize: 24, fontWeight: "800" },
  label: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface, color: colors.ink, paddingHorizontal: 13, paddingVertical: 11, fontSize: 15 },
  textarea: { minHeight: 170, textAlignVertical: "top" },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
  error: { color: colors.red, fontSize: 13, lineHeight: 19 },
  retry: { color: colors.greenDark, fontSize: 13, fontWeight: "800" },
  state: { flex: 1, alignItems: "center", justifyContent: "center", gap: 9, padding: 24 },
});
