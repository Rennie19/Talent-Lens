// Server-only helper: calls OpenRouter. The API key never reaches the browser.
const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export async function askJSON(
  system: string,
  user: string,
): Promise<Record<string, unknown>> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set on the server");
  const model = process.env.OPENROUTER_MODEL || "google/gemini-3.7-flash";

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "Talent Lens",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(55_000),
  });

  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`AI provider error ${res.status}: ${body}`);
  }
  const data = await res.json();
  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI returned an empty response");

  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("AI returned non-JSON output");
  return JSON.parse(content.slice(start, end + 1));
}

export const strArr = (v: unknown, max = 20): string[] =>
  Array.isArray(v)
    ? v
        .map((x) => (typeof x === "string" ? x.trim() : ""))
        .filter(Boolean)
        .slice(0, max)
    : [];

export const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" ? v.trim() : fallback;
