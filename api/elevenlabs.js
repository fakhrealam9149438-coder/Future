export const ELEVENLABS_PRESET_VOICES = {
  male: "pNInz6obpgDQGcFmaJgB", // Adam (multilingual deep male)
  female: "21m00Tcm4TlvDq8ikWAM", // Rachel (multilingual natural female)
};

const VOICE_ID_REGEX = /^[A-Za-z0-9]{10,40}$/;

export function cleanTtsText(raw) {
  return String(raw || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-•*]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export async function processElevenLabsRequest(body, env = process.env) {
  const safeEnv = env && typeof env === "object" ? env : {};
  const apiKey = String(safeEnv.ELEVENLABS_API_KEY || "").trim();
  if (!apiKey || apiKey === "MY_ELEVENLABS_API_KEY") {
    return {
      status: 400,
      payload: {
        error: "ELEVENLABS_API_KEY missing in Netlify",
        code: "missing_key",
      },
    };
  }

  const text = cleanTtsText(body?.text);
  if (!text) {
    return {
      status: 400,
      payload: { error: "Please provide text to speak.", code: "empty_text" },
    };
  }

  const gender = body?.gender === "female" ? "female" : "male";
  const rawVoiceId = typeof body?.voiceId === "string" ? body.voiceId.trim() : "";
  let safeVoiceId = ELEVENLABS_PRESET_VOICES[gender];
  if (rawVoiceId) {
    if (!VOICE_ID_REGEX.test(rawVoiceId)) {
      return {
        status: 400,
        payload: {
          error: "Invalid ElevenLabs voiceId format. Use alphanumeric ID (10-40 chars).",
          code: "invalid_voice_id",
        },
      };
    }
    safeVoiceId = rawVoiceId;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${safeVoiceId}`;
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.78,
          style: 0.2,
          use_speaker_boost: true,
        },
      }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      let detail = `ElevenLabs HTTP ${resp.status}`;
      try {
        const parsed = JSON.parse(errText);
        if (parsed?.detail?.message) detail = parsed.detail.message;
        else if (typeof parsed?.detail === "string") detail = parsed.detail;
      } catch {
        if (errText) detail = errText.slice(0, 180);
      }
      return {
        status: resp.status === 401 || resp.status === 403 || resp.status === 429 ? resp.status : 502,
        payload: {
          error: detail,
          code: resp.status === 429 ? "quota_exceeded" : resp.status === 401 ? "invalid_key" : "tts_failed",
        },
      };
    }

    const arrayBuf = await resp.arrayBuffer();
    const audioBase64 = Buffer.from(arrayBuf).toString("base64");
    return {
      status: 200,
      payload: {
        audioBase64,
        contentType: "audio/mpeg",
        voiceId: safeVoiceId,
        engine: "elevenlabs",
      },
    };
  } catch (err) {
    return {
      status: 502,
      payload: {
        error: err instanceof Error ? err.message : "ElevenLabs request failed.",
        code: "network_error",
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
