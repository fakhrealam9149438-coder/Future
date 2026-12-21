import { processGeminiRequest } from "../../api/gemini.js";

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

  try {
    const safeEnv = typeof process !== "undefined" && process.env ? process.env : {};
    const out = await processGeminiRequest(body, safeEnv);
    return {
      statusCode: out.status,
      headers: JSON_HEADERS,
      body: JSON.stringify(out.payload),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: JSON_HEADERS,
      body: JSON.stringify({
        error: err instanceof Error ? err.message : "Netlify function error. Please try again.",
      }),
    };
  }
}
