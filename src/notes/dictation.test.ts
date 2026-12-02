import { appendDictationTranscript, bestDictationTranscript, dictationContext } from "./dictation";

describe("note dictation helpers", () => {
  it("uses the highest-confidence alternative instead of joining alternatives", () => {
    expect(bestDictationTranscript([
      { transcript: "first guess", confidence: 0.4 },
      { transcript: "better guess", confidence: 0.9 },
    ])).toBe("better guess");
  });

  it("appends phrases without duplicating spacing around punctuation", () => {
    expect(appendDictationTranscript("Meeting notes", " starts now.")).toBe("Meeting notes starts now.");
    expect(appendDictationTranscript("Hello", ", world")).toBe("Hello, world");
  });

  it("provides note-specific names as recognition context", () => {
    expect(dictationContext("Project Atlas", "Discuss with Ada Lovelace")).toEqual([
      "Project Atlas",
      "Discuss",
      "Ada",
      "Lovelace",
    ]);
  });
});
