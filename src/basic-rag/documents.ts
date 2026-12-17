import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";

export type TextDocument = {
  source: string;
  text: string;
};

/** Reads a single text file as UTF-8 and returns its filename with its contents. */
export async function loadDocument(file: URL): Promise<TextDocument> {
  return {
    source: basename(fileURLToPath(file)),
    text: await readFile(file, "utf8"),
  };
}
