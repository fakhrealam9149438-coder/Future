import { processGeminiRequest } from "../../api/gemini.js";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: JSON_HEADERS });
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json().catch(() => null);
    const out = await processGeminiRequest(body, context.env || {});
    return new Response(JSON.stringify(out.payload), {
      status: out.status,
      headers: JSON_HEADERS,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "सर्वर त्रुटि। कृपया फिर प्रयास करें।",
      }),
      { status: 500, headers: JSON_HEADERS }
    );
  }
}
