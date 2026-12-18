# RAG Pipeline

## Indexing Phase

1. Use `src/docs/elon-musk.txt` as the knowledge base for this run.
2. Load the biography as UTF-8 using Node's filesystem API.
3. Split the text at blank lines, trim each paragraph, and skip empty chunks.
4. Send the paragraphs to `gemini-embedding-001` with the `RETRIEVAL_DOCUMENT` task to generate 768-dimensional vectors. [Gemini embeddings](https://aistudio.google.com/docs/embeddings)
5. Store the vectors in the `basic_rag_docs_gemini_embedding_001` Qdrant collection with cosine similarity. Each point's payload stores the paragraph text, source filename, and paragraph number. [Qdrant collections](https://qdrant.tech/documentation/collections/)

### Basic RAG modules

- [`indexing.ts`](src/basic-rag/indexing.ts) loads and chunks the text, generates embeddings, and sends the vectors to Qdrant.
- [`documents.ts`](src/basic-rag/documents.ts) loads the source file.
- [`chunking.ts`](src/basic-rag/chunking.ts) turns documents into numbered paragraph chunks.
- [`embeddings.ts`](src/basic-rag/embeddings.ts) generates Gemini vectors for the document paragraphs.
- [`qdrant.ts`](src/basic-rag/qdrant.ts) checks the collection and upserts vectors with stable point IDs.

The earlier standalone OpenAI embedding example is in [`openai-embeddings.ts`](src/basic-rag/openai-embeddings.ts).

### Run the indexer

Run from the project root with Node.js 24 and dependencies installed via `npm install`. Set these values in `.env` or your shell.

```dotenv
GEMINI_API_KEY=your-gemini-api-key
QDRANT_URL=https://your-cluster.cloud.qdrant.io:6333
QDRANT_API_KEY=your-qdrant-api-key
```

Get the Gemini API key from Google AI Studio. Use your Qdrant Cloud cluster URL and Database API key to store the vectors. [Google AI Studio API keys](https://aistudio.google.com/api-keys)

```sh
npm run index:rag
```

Run the indexer once after switching from MiniLM to populate the Gemini collection. Reruns reuse point IDs derived from the filename and paragraph number. After indexing, the console prints all 768 values of the first paragraph's stored embedding.

The original menu demo is in `qdrant-test/`. Run `npm run index` to index the menu and `node qdrant-test/search.ts` to search it.

### Biography sources

- `sam-altman.txt` — [Sam Altman](https://en.wikipedia.org/wiki/Sam_Altman)
- `elon-musk.txt` — [Elon Musk](https://en.wikipedia.org/wiki/Elon_Musk)
- `jeff-bezos.txt` — [Jeff Bezos](https://en.wikipedia.org/wiki/Jeff_Bezos)

## Query Phase

1. Process User Query/Question
2. Create Embedding of it
3. look into Vector database and retrieve related chunks
4. process the chunks with llm to generate a user friendly response with a proper instruction.
