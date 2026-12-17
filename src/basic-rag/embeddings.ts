export const embeddingModel = "sentence-transformers/all-MiniLM-L6-v2";
export const embeddingDimensions = 384;

export type EmbeddingInput = {
  text: string;
  model: typeof embeddingModel;
};

/** Builds the input Qdrant Cloud uses to generate a vector from text. */
export function createEmbeddingInput(text: string): EmbeddingInput {
  return { text, model: embeddingModel };
}
