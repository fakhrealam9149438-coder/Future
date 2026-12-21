function safeParseJson(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

async function generateStoryboardFallback(apiKey, prompt, style, aspectRatio, reason) {
  const cleanPrompt = String(prompt || "").trim().slice(0, 800);
  const chosenStyle = String(style || "Sheru Bhai / Cinematic 3D Storytelling").slice(0, 100);
  const aspect = aspectRatio === "9:16" ? "9:16" : "16:9";

  const systemInstruction = [
    "You are an elite 3D Film Director & Google Flow / Veo 3.1 Prompt Engineer for Future Verse AI.",
    `Style: ${chosenStyle}. Target aspect ratio: ${aspect}.`,
    "Generate a vivid, production-ready 4-scene cinematic 3D storyboard optimized for Google Flow / Veo 3.1.",
    "Every scene MUST include:",
    "- `sceneNumber` (1..4)",
    "- `titleHi` (short punchy Hindi title in Devanagari)",
    "- `duration` (e.g. '0s–8s', '8s–16s', '16s–24s', '24s–32s')",
    "- `cameraAngle` (specific camera shot, lens & motion in English)",
    "- `characterMotion` (exact character pose, expression, and physical action)",
    "- `hindiDialogue` (dramatic, natural spoken Hindi dialogue in Devanagari — zero emojis)",
    "- `soundEffects` (rich ambient SFX + music cue)",
    "- `veoPrompt` (copy-paste-ready detailed cinematic English prompt for Google Flow / Veo 3.1 maintaining exact character face lock, outfit, lighting, and continuity across all scenes)",
  ].join("\n");

  const schema = {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      hookHi: { type: "STRING" },
      styleLabel: { type: "STRING" },
      scenes: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            sceneNumber: { type: "NUMBER" },
            titleHi: { type: "STRING" },
            duration: { type: "STRING" },
            cameraAngle: { type: "STRING" },
            characterMotion: { type: "STRING" },
            hindiDialogue: { type: "STRING" },
            soundEffects: { type: "STRING" },
            veoPrompt: { type: "STRING" },
          },
          required: [
            "sceneNumber",
            "titleHi",
            "duration",
            "cameraAngle",
            "characterMotion",
            "hindiDialogue",
            "soundEffects",
            "veoPrompt",
          ],
        },
      },
    },
    required: ["title", "hookHi", "styleLabel", "scenes"],
  };

  const candidates = ["models/gemini-2.5-flash", "models/gemini-3.5-flash-lite"];
  for (const model of candidates) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [
              {
                role: "user",
                parts: [{ text: `Create a 4-scene Google Flow / Veo 3.1 3D cinematic storyboard for: ${cleanPrompt}` }],
              },
            ],
            generationConfig: {
              temperature: 0.78,
              maxOutputTokens: 8192,
              responseMimeType: "application/json",
              responseSchema: schema,
            },
          }),
        }
      );
      if (!resp.ok) continue;
      const envelope = safeParseJson(await resp.text());
      const rawText = envelope?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim() || "";
      const storyboard = safeParseJson(rawText);
      if (storyboard && Array.isArray(storyboard.scenes) && storyboard.scenes.length > 0) {
        return {
          status: 200,
          payload: {
            mode: "storyboard",
            veoNotice: reason,
            aspectRatio: aspect,
            storyboard,
          },
        };
      }
    } catch {
      // try next candidate
    }
  }

  return {
    status: 502,
    payload: {
      error: `Veo API unavailable (${reason}) and storyboard fallback failed. Please verify GEMINI_API_KEY.`,
    },
  };
}

export async function processVideoRequest(body, env = process.env) {
  const safeEnv = env && typeof env === "object" ? env : {};
  const apiKey = String(safeEnv.GEMINI_API_KEY || (typeof process !== "undefined" ? process.env?.GEMINI_API_KEY : "") || "").trim();

  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return {
      status: 503,
      payload: { error: "GEMINI_API_KEY is missing in server environment variables." },
    };
  }

  const prompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 1200) : "";
  if (!prompt) {
    return { status: 400, payload: { error: "Kripya video prompt likhein." } };
  }
  const style = typeof body?.style === "string" ? body.style : "Sheru Bhai / Cinematic 3D Storytelling";
  const aspectRatio = body?.aspectRatio === "9:16" ? "9:16" : "16:9";
  const forceStoryboard = body?.forceStoryboard === true;

  if (forceStoryboard) {
    return generateStoryboardFallback(
      apiKey,
      prompt,
      style,
      aspectRatio,
      "Pro 3D Cinematic Storyboard mode active — Google Flow / Veo 3.1 prompts ready!"
    );
  }

  // Attempt Google Veo API (predictLongRunning) first
  const veoModels = ["veo-2.0-generate-001", "veo-3.0-generate-preview"];
  let veoReason = "Veo API requires billing-enabled Google AI quota on this API key.";

  for (const veoModel of veoModels) {
    try {
      const startRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${veoModel}:predictLongRunning?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instances: [{ prompt: `${style}. ${prompt}` }],
            parameters: { aspectRatio, sampleCount: 1 },
          }),
        }
      );

      const startRaw = await startRes.text();
      const startJson = safeParseJson(startRaw);

      if (!startRes.ok) {
        const msg = startJson?.error?.message || `HTTP ${startRes.status}`;
        veoReason = `Veo (${veoModel}) returned HTTP ${startRes.status}: ${msg}`;
        // Don't loop endlessly on billing/permission errors
        if (startRes.status === 400 || startRes.status === 403 || startRes.status === 429) {
          break;
        }
        continue;
      }

      // If Veo operation started, poll quickly up to ~18s (fits Netlify timeout safely)
      const fetchVideoAsDataUri = async (rawUri, mime = "video/mp4") => {
        const authUrl = rawUri.includes("key=")
          ? rawUri
          : `${rawUri}${rawUri.includes("?") ? "&" : "?"}key=${encodeURIComponent(apiKey)}`;
        const vidRes = await fetch(authUrl);
        if (!vidRes.ok) return null;
        const buf = Buffer.from(await vidRes.arrayBuffer());
        if (!buf.length || buf.length > 22 * 1024 * 1024) return null;
        return `data:${vidRes.headers.get("content-type") || mime};base64,${buf.toString("base64")}`;
      };

      const opName = startJson?.name;
      if (!opName) {
        const directUri = startJson?.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
        if (directUri) {
          const dataUri = await fetchVideoAsDataUri(directUri);
          if (dataUri) {
            return {
              status: 200,
              payload: {
                mode: "video",
                videoUrl: dataUri,
                modelUsed: veoModel,
                aspectRatio,
              },
            };
          }
        }
        continue;
      }

      for (let poll = 0; poll < 5; poll++) {
        await new Promise((r) => setTimeout(r, 3000));
        const opRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/${opName}?key=${encodeURIComponent(apiKey)}`
        );
        if (!opRes.ok) break;
        const opJson = safeParseJson(await opRes.text());
        if (opJson?.done) {
          const sample =
            opJson?.response?.generateVideoResponse?.generatedSamples?.[0]?.video ||
            opJson?.response?.videos?.[0];
          const uri = sample?.uri;
          if (uri) {
            const dataUri = await fetchVideoAsDataUri(uri, sample?.mimeType || "video/mp4");
            if (dataUri) {
              return {
                status: 200,
                payload: {
                  mode: "video",
                  videoUrl: dataUri,
                  modelUsed: veoModel,
                  aspectRatio,
                },
              };
            }
          }
          if (sample?.bytesBase64Encoded) {
            return {
              status: 200,
              payload: {
                mode: "video",
                videoUrl: `data:${sample.mimeType || "video/mp4"};base64,${sample.bytesBase64Encoded}`,
                modelUsed: veoModel,
                aspectRatio,
              },
            };
          }
          veoReason = opJson?.error?.message || "Veo finished without returning video bytes.";
          break;
        }
      }
      veoReason = `Veo (${veoModel}) render started but timed out for synchronous serverless reply — generated Pro 3D Storyboard instead!`;
      break;
    } catch (err) {
      veoReason = err instanceof Error ? err.message : "Veo request failed.";
    }
  }

  return generateStoryboardFallback(apiKey, prompt, style, aspectRatio, veoReason);
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Only POST allowed." });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const out = await processVideoRequest(body, process.env);
  return res.status(out.status).json(out.payload);
}
