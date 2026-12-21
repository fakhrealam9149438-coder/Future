import { processGeminiRequest } from "../../api/gemini.js";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: JSON_HEADERS, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: JSON_HEADERS,
      body: JSON.stringify({ error: "Only POST requests are allowed." }),
    };
  }

  try {
    const body = event.body ? JSON.parse(event.body) : null;
    const out = await processGeminiRequest(body, process.env);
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
        error: err instanceof Error ? err.message : "Server error. Please try again.",
      }),
    };
  }
}
