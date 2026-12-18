import "dotenv/config";
import { generateAnswer } from "./answer.ts";
import { createEmbeddings } from "./embeddings.ts";
import { searchChunks } from "./qdrant.ts";

const query = "Which companies did Elon Musk help start?";

async function runQuery(question: string) {
  const { QDRANT_URL, QDRANT_API_KEY, GEMINI_API_KEY } = process.env;
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    throw new Error("Set QDRANT_URL and QDRANT_API_KEY in .env or your shell.");
  }
  const geminiApiKey = GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    throw new Error("Set GEMINI_API_KEY in .env or your shell.");
  }

  const [vector] = await createEmbeddings([question], geminiApiKey, "RETRIEVAL_QUERY");
  const chunks = await searchChunks(vector, { url: QDRANT_URL, apiKey: QDRANT_API_KEY });

  if (chunks.length === 0) {
    console.log("No indexed paragraphs found. Run npm run index:rag to populate the collection.");
    return;
  }

  const answer = await generateAnswer(question, chunks, geminiApiKey);
  console.log(answer);
}

try {
  const question = query.trim();
  if (!question) {
    throw new Error("Set the query variable to a question in query.ts.");
  }
  await runQuery(question);
} catch (error) {
  console.error("Query failed.", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
