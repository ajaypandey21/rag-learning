import "dotenv/config";
import { chunkDocuments } from "./chunking.ts";
import { loadDocument } from "./documents.ts";
import {
  createEmbeddings,
  embeddingDimensions,
  embeddingModel,
} from "./embeddings.ts";
import { collectionName, upsertChunks } from "./qdrant.ts";

// Resolve the biography path relative to this module.
const documentFile = new URL("../docs/elon-musk.txt", import.meta.url);

/** Loads the biography and stores its paragraph embeddings in Qdrant. */
async function indexDocument() {
  const { QDRANT_URL, QDRANT_API_KEY, GEMINI_API_KEY } = process.env;
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    throw new Error("Set QDRANT_URL and QDRANT_API_KEY in .env or your shell.");
  }
  const geminiApiKey = GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    throw new Error("Set GEMINI_API_KEY in .env or your shell.");
  }

  console.log("[1/4] Loading the source document.");
  const document = await loadDocument(documentFile);
  console.log(`      Loaded Document: ${document}`);

  const chunks = chunkDocuments([document]);
  console.log("chunks", chunks);

  if (chunks.length === 0) {
    throw new Error(`No paragraphs found in ${document.source}.`);
  }
  console.log(
    `[2/4] Split the document into ${chunks.length} paragraph chunks.`,
  );

  console.log(
    `[3/4] Generating embeddings with ${embeddingModel} (${embeddingDimensions} dimensions).`,
  );
  const embeddings = await createEmbeddings(
    chunks.map(({ text }) => text),
    geminiApiKey,
  );
  const chunksWithEmbeddings = chunks.map((chunk, index) => ({
    chunk,
    vector: embeddings[index],
  }));

  console.log("[4/4] Storing the embeddings in Qdrant.");
  const firstEmbedding = await upsertChunks(chunksWithEmbeddings, {
    url: QDRANT_URL,
    apiKey: QDRANT_API_KEY,
  });

  console.log(
    `Indexed ${chunks.length} paragraphs from ${document.source} into "${collectionName}".`,
  );
  if (firstEmbedding) {
    console.log(
      `Embedding for ${document.source}, paragraph ${chunks[0].paragraph} (${firstEmbedding.length} values)`,
    );
    console.log(JSON.stringify(firstEmbedding));
  }
}

try {
  await indexDocument();
} catch (error) {
  console.error(
    "Indexing failed.",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
}
