import { requestGemini } from "./gemini.ts";

export const embeddingModel = "gemini-embedding-001";
export const embeddingDimensions = 768;

type EmbeddingTask = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";
type EmbeddingResponse = { embeddings?: { values?: number[] }[] };

/** Returns one vector per input in the order it was sent. */
export async function createEmbeddings(
  texts: string[],
  apiKey: string,
  taskType: EmbeddingTask = "RETRIEVAL_DOCUMENT",
): Promise<number[][]> {
  const { embeddings } = await requestGemini<EmbeddingResponse>(embeddingModel, "batchEmbedContents", apiKey, {
    requests: texts.map((text) => ({
      model: `models/${embeddingModel}`,
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: embeddingDimensions,
    })),
  });

  if (!Array.isArray(embeddings) || embeddings.length !== texts.length) {
    throw new Error("Gemini returned a different number of embeddings than requested.");
  }

  return embeddings.map(({ values }, index) => {
    if (!Array.isArray(values) || values.length !== embeddingDimensions || !values.every(Number.isFinite)) {
      throw new Error(`Gemini returned an invalid ${embeddingDimensions}-dimensional vector for input ${index + 1}.`);
    }
    return values;
  });
}
