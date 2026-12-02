export interface MeetingOutcomeDraft {
  summary: string;
  decisions: string[];
  actionItems: string[];
}

export function draftMeetingOutcomes(transcript: string): MeetingOutcomeDraft {
  const sentences = transcript
    .replace(/\r/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim().replace(/^[-•\s]+/, ""))
    .filter((sentence) => sentence.length >= 8);
  const decisionPattern = /\b(?:decided|decision|agreed|agree to|approved|confirmed|go with|will proceed)\b/i;
  const actionPattern = /\b(?:action item|follow[- ]?up|send|share|prepare|review|schedule|complete|deliver|assign|submit|contact|call|book|create|update|draft|need to|should|must|will)\b/i;

  return {
    summary: sentences.slice(0, 3).join(" "),
    decisions: sentences.filter((sentence) => decisionPattern.test(sentence)).slice(0, 8),
    actionItems: sentences
      .filter((sentence) => actionPattern.test(sentence) && !decisionPattern.test(sentence))
      .slice(0, 8),
  };
}
