# RAG Pipeline

## Indexing Phase

1. Use `src/docs/elon-musk.txt` as the knowledge base for this run.
2. Load the biography as UTF-8 using Node's filesystem API.
3. Split the text at blank lines, trim each paragraph, and skip empty chunks.
4. Send the paragraphs and the `all-MiniLM-L6-v2` model name to Qdrant Cloud Inference in one upsert request. Qdrant generates the embeddings during that request. [Qdrant Cloud Inference](https://qdrant.tech/documentation/embeddings/qdrant-cloud-inference/)
5. Qdrant stores the 384-dimensional vectors in `basic_rag_docs_minilm` with cosine similarity. Each point's payload stores the paragraph text, source filename, and paragraph number. [Qdrant collections](https://qdrant.tech/documentation/collections/)

### Basic RAG modules

- [`indexing.ts`](src/basic-rag/indexing.ts) loads and chunks the text, calls `createEmbeddingInput()` for each paragraph, and passes the inputs to Qdrant.
- [`documents.ts`](src/basic-rag/documents.ts) loads the source file.
- [`chunking.ts`](src/basic-rag/chunking.ts) turns documents into numbered paragraph chunks.
- [`embeddings.ts`](src/basic-rag/embeddings.ts) defines the MiniLM model and prepares the text input for Cloud Inference.
- [`qdrant.ts`](src/basic-rag/qdrant.ts) checks the collection and sends chunks to Cloud Inference with stable point IDs.

The earlier standalone OpenAI embedding example is in [`openai-embeddings.ts`](src/basic-rag/openai-embeddings.ts).

### Run the indexer

Run from the project root with Node.js 24 and dependencies installed via `npm install`. Set these values in `.env` or your shell.

```dotenv
QDRANT_URL=https://your-cluster.cloud.qdrant.io:6333
QDRANT_API_KEY=your-qdrant-api-key
```

Use your Qdrant Cloud cluster URL and Database API key. The cluster needs Cloud Inference enabled. [Qdrant Cloud setup](https://qdrant.tech/documentation/cloud/inference/#enablingdisabling-inference)

```sh
npm run index:rag
```

The indexer processes the four paragraphs in `elon-musk.txt`. Reruns reuse point IDs derived from the filename and paragraph number. After indexing, the console prints all 384 values of the first paragraph's stored embedding.

The original menu demo is in `qdrant-test/`. Run `npm run index` to index the menu and `node qdrant-test/search.ts` to search it.

### Biography sources

- `sam-altman.txt` — [Sam Altman](https://en.wikipedia.org/wiki/Sam_Altman)
- `elon-musk.txt` — [Elon Musk](https://en.wikipedia.org/wiki/Elon_Musk)
- `jeff-bezos.txt` — [Jeff Bezos](https://en.wikipedia.org/wiki/Jeff_Bezos)

## Query Phase
