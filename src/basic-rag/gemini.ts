type GeminiMethod = "batchEmbedContents" | "generateContent";

export async function requestGemini<T>(model: string, method: GeminiMethod, apiKey: string, body: object): Promise<T> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    },
  );

  if (!response.ok) {
    const payload: { error?: { message?: string } } | null = await response.json().catch(() => null);
    const message = payload?.error?.message?.replaceAll(apiKey, "[redacted]");
    throw new Error(`Gemini ${method} request failed (HTTP ${response.status}).${message ? ` ${message}` : ""}`);
  }

  return response.json() as Promise<T>;
}
