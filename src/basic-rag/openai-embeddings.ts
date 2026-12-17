import { setTimeout as wait } from "node:timers/promises";

export const embeddingModel = "text-embedding-3-small";
export const embeddingDimensions = 1536;
const maxRateLimitRetries = 2;
const maxRetryDelayMs = 60_000;

type OpenAIErrorBody = {
  error?: { code?: string | null; type?: string; message?: string };
};

/** Sends the chunk texts to OpenAI and returns one 1,536-dimensional vector per input in the same order. */
export async function createEmbeddings(
  input: string[],
  apiKey: string,
): Promise<number[][]> {
  const response = await requestEmbeddings(input, apiKey);
  const { data } = (await response.json()) as {
    data: { index: number; embedding: number[] }[];
  };
  if (data.length !== input.length) {
    throw new Error(
      "OpenAI returned a different number of embeddings than requested.",
    );
  }

  // The API index identifies which input paragraph each vector represents.
  data.sort((first, second) => first.index - second.index);
  return data.map(({ index, embedding }, position) => {
    if (index !== position || embedding.length !== embeddingDimensions) {
      throw new Error(
        `OpenAI returned an unexpected embedding for input ${position}.`,
      );
    }
    return embedding;
  });
}

/** Sends the batch and retries when OpenAI identifies a temporary rate limit. */
async function requestEmbeddings(
  input: string[],
  apiKey: string,
): Promise<Response> {
  const body = JSON.stringify({
    model: embeddingModel,
    input,
    encoding_format: "float",
  });
  for (let retries = 0; ; retries++) {
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body,
      signal: AbortSignal.timeout(60_000),
    });
    if (response.ok) return response;

    const payload: OpenAIErrorBody | null = await response
      .json()
      .catch(() => null);
    const { code, type, message } = payload?.error ?? {};
    const errorLabel = code || type;
    const details = message
      ? ` ${message.replaceAll(apiKey, "[redacted]")}`
      : "";
    const error = `OpenAI embeddings request failed (HTTP ${response.status}${errorLabel ? `, ${errorLabel}` : ""}).${details}`;

    // Billing and quota failures can also return 429. Their codes are distinct from rate limits.
    const rateLimited =
      response.status === 429 &&
      (code === "rate_limit_exceeded" ||
        code === "slow_down" ||
        (!code && type === "rate_limit_error"));
    if (!rateLimited || retries === maxRateLimitRetries) throw new Error(error);

    const delayMs = retryDelayMs(response.headers.get("retry-after"), retries);
    const delaySeconds = Math.ceil(delayMs / 1000);
    if (delayMs > maxRetryDelayMs) {
      throw new Error(
        `${error} OpenAI asks you to retry after ${delaySeconds} seconds.`,
      );
    }

    console.warn(
      `      OpenAI rate limit. Retrying in ${delaySeconds}s (${retries + 1}/${maxRateLimitRetries}).`,
    );
    await wait(delayMs);
  }
}

/** Uses the server's wait time, or exponential backoff with jitter when no valid header is sent. */
function retryDelayMs(retryAfter: string | null, retries: number): number {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0)
      return Math.ceil(seconds * 1000);

    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) return Math.max(0, retryAt - Date.now());
  }

  return 1000 * 2 ** retries + Math.floor(Math.random() * 250);
}
