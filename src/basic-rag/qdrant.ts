import { createHash } from "node:crypto";
import { QdrantClient } from "@qdrant/js-client-rest";
import type { ParagraphChunk } from "./chunking.ts";
import { embeddingDimensions, type EmbeddingInput } from "./embeddings.ts";

export const collectionName = "basic_rag_docs_minilm";

/** Upserts the chunks and reads back the first stored embedding for display. */
export async function upsertChunks(
  chunks: { chunk: ParagraphChunk; embeddingInput: EmbeddingInput }[],
  { url, apiKey }: { url: string; apiKey: string },
) {
  const points = chunks.map(({ chunk, embeddingInput }) => ({
    // Hash the source and paragraph number so reruns reuse the same Qdrant point ID.
    id: createHash("sha256")
      .update(JSON.stringify([chunk.source, chunk.paragraph]))
      .digest("hex")
      .slice(0, 32),
    vector: embeddingInput,
    payload: chunk,
  }));

  const client = new QdrantClient({ url, apiKey });
  await ensureCollection(client);
  await client.upsert(collectionName, { wait: true, points });

  const [firstPoint] = points;
  if (firstPoint) return readStoredEmbedding(client, firstPoint.id);
}

/** Fetches the numeric vector for one indexed point. */
async function readStoredEmbedding(client: QdrantClient, pointId: string): Promise<number[] | undefined> {
  try {
    const [point] = await client.retrieve(collectionName, {
      ids: [pointId],
      with_vector: true,
      with_payload: false,
    });
    const vector = point?.vector;
    if (
      !Array.isArray(vector) ||
      vector.length !== embeddingDimensions ||
      !vector.every((value) => typeof value === "number")
    ) {
      throw new Error(`Qdrant did not return a ${embeddingDimensions}-dimensional vector.`);
    }
    return vector;
  } catch (error) {
    console.warn(
      "Could not read back the first embedding.",
      error instanceof Error ? error.message : error,
    );
  }
}

/** Creates the collection if needed and checks its vector size and distance metric before writing. */
async function ensureCollection(client: QdrantClient) {
  const vectorConfig = { size: embeddingDimensions, distance: "Cosine" } as const;
  if (!(await client.collectionExists(collectionName)).exists) {
    console.log(`      Creating collection "${collectionName}".`);
    try {
      await client.createCollection(collectionName, { vectors: vectorConfig });
    } catch (error) {
      // Another run may have created the collection after our existence check.
      if (!(await client.collectionExists(collectionName)).exists) throw error;
    }
  } else {
    console.log(`      Using existing collection "${collectionName}".`);
  }

  const { config } = await client.getCollection(collectionName);
  const vectors = config.params.vectors;
  if (vectors?.size !== vectorConfig.size || vectors.distance !== vectorConfig.distance) {
    throw new Error(
      `Qdrant collection "${collectionName}" must use a single ${embeddingDimensions}-dimensional cosine vector.`,
    );
  }
}
