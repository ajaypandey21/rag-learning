import { readdir, readFile } from "node:fs/promises";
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

/** Loads the text files in the given directory in filename order. */
export async function loadDocuments(directory: URL): Promise<TextDocument[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const filenames = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".txt"))
    .map((entry) => entry.name)
    .sort();

  return Promise.all(
    filenames.map((filename) => loadDocument(new URL(encodeURIComponent(filename), directory))),
  );
}
