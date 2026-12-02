export interface DictationAlternative {
  transcript: string;
  confidence: number;
}

export function bestDictationTranscript(alternatives: readonly DictationAlternative[]) {
  const candidates = alternatives.filter((alternative) => alternative.transcript.trim());
  if (!candidates.length) return "";
  const best = candidates.reduce((current, candidate) =>
    candidate.confidence > current.confidence ? candidate : current);
  return best.transcript.trim();
}

export function appendDictationTranscript(current: string, transcript: string) {
  const next = transcript.trim();
  if (!next) return current;
  const existing = current.trimEnd();
  if (!existing) return next;
  const separator = /\s$/.test(current) || /^[,.;:!?)]/.test(next) ? "" : " ";
  return `${existing}${separator}${next}`;
}

export function dictationContext(title: string, body: string) {
  const terms = [title.trim(), ...(body.match(/\b[A-Z][\w'-]{2,}\b/g) ?? [])];
  return [...new Set(terms.filter(Boolean))].slice(0, 100);
}
