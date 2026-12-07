function decodeEntity(entity: string, codepoint: number) {
  return Number.isInteger(codepoint) && codepoint >= 0 && codepoint <= 0x10ffff
    ? String.fromCodePoint(codepoint)
    : entity;
}

export function noteHtmlToText(body: string) {
  return body
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<\/(?:p|div|li|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, value: string) => {
      if (value.startsWith("#x")) return decodeEntity(entity, Number.parseInt(value.slice(2), 16));
      if (value.startsWith("#")) return decodeEntity(entity, Number.parseInt(value.slice(1), 10));
      const namedEntities: Record<string, string> = {
        amp: "&",
        apos: "'",
        gt: ">",
        lt: "<",
        nbsp: " ",
        quot: '"',
      };
      return namedEntities[value.toLowerCase()] ?? entity;
    })
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}(?=• )/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function plainTextToNoteHtml(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => `<p>${line
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;") || "<br>"}</p>`)
    .join("");
}

export function prepareNoteBodyForSave(body: string, originalBody?: string) {
  if (originalBody !== undefined && body === noteHtmlToText(originalBody)) return originalBody;
  return plainTextToNoteHtml(body.trim());
}
