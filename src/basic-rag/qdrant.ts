import { createHash } from "node:crypto";
import { QdrantClient } from "@qdrant/js-client-rest";
import type { ParagraphChunk } from "./chunking.ts";
import { embeddingDimensions } from "./embeddings.ts";

export const collectionName = "basic_rag_docs_gemini_embedding_001";

type QdrantConnection = { url: string; apiKey: string };

/** Retrieves the three closest indexed paragraphs for the question vector. */
export async function searchChunks(vector: number[], connection: QdrantConnection): Promise<ParagraphChunk[]> {
  const client = new QdrantClient(connection);
  const { points } = await client.query(collectionName, {
    query: vector,
    limit: 3,
    with_payload: true,
  });

  return points.flatMap(({ payload }) => {
    const { source, paragraph, text } = payload ?? {};
    if (typeof source === "string" && typeof paragraph === "number" && typeof text === "string") {
      return [{ source, paragraph, text }];
    }
    return [];
  });
}

/** Upserts the chunks and reads back the first stored embedding for display. */
export async function upsertChunks(
  chunks: { chunk: ParagraphChunk; vector: number[] }[],
  connection: QdrantConnection,
) {
  const points = chunks.map(({ chunk, vector }) => ({
    // Hash the source and paragraph number so reruns reuse the same Qdrant point ID.
    id: createHash("sha256")
      .update(JSON.stringify([chunk.source, chunk.paragraph]))
      .digest("hex")
      .slice(0, 32),
    vector,
    payload: chunk,
  }));

  const client = new QdrantClient(connection);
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
