import type { TextDocument } from "./documents.ts";

export type ParagraphChunk = {
  source: string;
  paragraph: number;
  text: string;
};

/** Turns documents into paragraph chunks, keeping the source filename and numbering from 1 in each file. */
export function chunkDocuments(documents: TextDocument[]): ParagraphChunk[] {
  return documents.flatMap(({ source, text }) =>
    splitParagraphs(text).map((paragraph, index) => ({
      source,
      paragraph: index + 1,
      text: paragraph,
    })),
  );
}

/** Normalizes line endings, splits at blank lines, and removes empty paragraphs. */
function splitParagraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}
