import { noteHtmlToText, plainTextToNoteHtml, prepareNoteBodyForSave } from "./content";

describe("note content conversion", () => {
  it("renders rich note structure as readable plain text", () => {
    expect(noteHtmlToText("<h2>Plan</h2><ol><li><p>First</p></li><li>Second &amp; third</li></ol>"))
      .toBe("Plan\n• First\n• Second & third");
  });

  it("escapes edited plain text into safe note paragraphs", () => {
    expect(plainTextToNoteHtml("One & two\n<script>no</script>"))
      .toBe("<p>One &amp; two</p><p>&lt;script&gt;no&lt;/script&gt;</p>");
  });

  it("preserves original rich markup when the note text is unchanged", () => {
    const original = "<p><strong>Keep this formatting</strong></p>";
    expect(prepareNoteBodyForSave("Keep this formatting", original)).toBe(original);
    expect(prepareNoteBodyForSave("Changed", original)).toBe("<p>Changed</p>");
  });
});
