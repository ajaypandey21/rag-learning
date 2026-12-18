import "dotenv/config";
import { chunkDocuments } from "./chunking.ts";
import { loadDocuments } from "./documents.ts";
import {
  createEmbeddings,
  embeddingDimensions,
  embeddingModel,
} from "./embeddings.ts";
import { collectionName, upsertChunks } from "./qdrant.ts";

const documentsDirectory = new URL("../docs/", import.meta.url);

/** Loads the source documents and stores their paragraph embeddings in Qdrant. */
async function indexDocuments() {
  const { QDRANT_URL, QDRANT_API_KEY, GEMINI_API_KEY } = process.env;
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    throw new Error("Set QDRANT_URL and QDRANT_API_KEY in .env or your shell.");
  }
  const geminiApiKey = GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    throw new Error("Set GEMINI_API_KEY in .env or your shell.");
  }

  console.log("[1/4] Loading text files from src/docs.");
  const documents = await loadDocuments(documentsDirectory);
  console.log(`      Loaded ${documents.length} text files.`);

  const chunks = chunkDocuments(documents);
  if (chunks.length === 0) {
    throw new Error("No paragraphs found in the text files in src/docs.");
  }
  console.log(
    `[2/4] Split the documents into ${chunks.length} paragraph chunks.`,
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
    `Indexed ${chunks.length} paragraphs into "${collectionName}".`,
  );
  if (firstEmbedding) {
    const { source, paragraph } = chunks[0];
    console.log(
      `Embedding for ${source}, paragraph ${paragraph} (${firstEmbedding.length} values)`,
    );
    console.log(JSON.stringify(firstEmbedding));
  }
}

try {
  await indexDocuments();
} catch (error) {
  console.error(
    "Indexing failed.",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
}
