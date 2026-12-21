const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export async function handler(event) {
  const method = String(event?.httpMethod || event?.requestContext?.http?.method || "").toUpperCase();
  if (method === "OPTIONS") {
    return { statusCode: 204, headers: JSON_HEADERS, body: "" };
  }

  if (method !== "POST") {
    return {
      statusCode: 405,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: `HTTP 405: Only POST allowed (received ${method || "UNKNOWN"}).` }),
    };
  }

  const openRouterKey = String(
    (typeof process !== "undefined" && process.env?.OPENROUTER_API_KEY) || ""
  ).trim();
  if (!openRouterKey || openRouterKey === "MY_OPENROUTER_API_KEY") {
    return {
      statusCode: 503,
      headers: JSON_HEADERS,
      body: JSON.stringify({
        error: "OPENROUTER_API_KEY is missing in Netlify environment variables.",
      }),
    };
  }

  let body = null;
  try {
    const rawBody = event?.body
      ? event.isBase64Encoded
        ? Buffer.from(event.body, "base64").toString("utf8")
        : event.body
      : "";
    body = rawBody ? JSON.parse(rawBody) : null;
  } catch (parseErr) {
    return {
      statusCode: 400,
      headers: JSON_HEADERS,
      body: JSON.stringify({
        error: `Invalid JSON request body: ${parseErr instanceof Error ? parseErr.message : String(parseErr)}`,
      }),
    };
  }

  const messages = Array.isArray(body?.messages)
    ? body.messages
    : typeof body?.prompt === "string" && body.prompt.trim()
    ? [{ role: "user", content: body.prompt.trim() }]
    : typeof body?.message === "string" && body.message.trim()
    ? [{ role: "user", content: body.message.trim() }]
    : null;

  if (!messages) {
    return {
      statusCode: 400,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: "Please provide `messages`, `prompt`, or `message`." }),
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openRouterKey}`,
        "HTTP-Referer": "https://future-verse-ai.local",
        "X-Title": "Future Verse AI",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        temperature: typeof body?.temperature === "number" ? body.temperature : 0.7,
        max_tokens: 8192,
        messages,
      }),
      signal: controller.signal,
    });

    const rawResp = await resp.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawResp);
    } catch {
      parsed = null;
    }

    if (!resp.ok) {
      return {
        statusCode: resp.status || 502,
        headers: JSON_HEADERS,
        body: JSON.stringify({
          error: parsed?.error?.message || `OpenRouter HTTP ${resp.status}`,
        }),
      };
    }

    const choice = parsed?.choices?.[0];
    const content = choice?.message?.content?.trim() || "";
    const truncated = choice?.finish_reason === "length";
    return {
      statusCode: 200,
      headers: JSON_HEADERS,
      body: JSON.stringify({
        reply: content,
        truncated,
        modelUsed: parsed?.model ? `OpenRouter Auto Free · ${parsed.model}` : "OpenRouter Auto Free",
      }),
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: JSON_HEADERS,
      body: JSON.stringify({
        error: err instanceof Error ? err.message : "OpenRouter request failed.",
      }),
    };
  } finally {
    clearTimeout(timer);
  }
}
