import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { cleanTtsText } from "./elevenlabs.js";

export const ALLOWED_EDGE_VOICES = new Set([
  "hi-IN-MadhurNeural",
  "hi-IN-SwaraNeural",
  "en-IN-PrabhatNeural",
  "en-IN-NeerjaNeural",
]);

function normalizeRate(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const pct = Math.max(-30, Math.min(40, Math.round((raw - 1) * 100)));
    return `${pct >= 0 ? "+" : ""}${pct}%`;
  }
  const str = String(raw || "").trim();
  if (/^[+-]?\d{1,2}%$/.test(str)) {
    return str.startsWith("+") || str.startsWith("-") ? str : `+${str}`;
  }
  return "+0%";
}

function normalizePitch(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const hz = Math.max(-30, Math.min(30, Math.round((raw - 1) * 40)));
    return `${hz >= 0 ? "+" : ""}${hz}Hz`;
  }
  const str = String(raw || "").trim();
  if (/^[+-]?\d{1,2}Hz$/i.test(str)) {
    return str.startsWith("+") || str.startsWith("-") ? str : `+${str}`;
  }
  return "+0Hz";
}

export async function processEdgeTtsRequest(body) {
  const text = cleanTtsText(body?.text);
  if (!text) {
    return {
      status: 400,
      payload: { error: "Please provide text to speak.", code: "empty_text" },
    };
  }

  const requestedVoice = typeof body?.voice === "string" ? body.voice.trim() : "";
  const voice = ALLOWED_EDGE_VOICES.has(requestedVoice) ? requestedVoice : "hi-IN-MadhurNeural";
  const rate = normalizeRate(body?.rate);
  const pitch = normalizePitch(body?.pitch);

  const tts = new MsEdgeTTS({ connectionTimeoutMs: 9000, synthesisTimeoutMs: 14000 });
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate, pitch });

    const audioBuffer = await new Promise((resolve, reject) => {
      const chunks = [];
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error("Edge Neural TTS timed out."));
      }, 15000);

      audioStream.on("data", (chunk) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      audioStream.on("end", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(Buffer.concat(chunks));
      });
      audioStream.on("error", (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      });
    });

    if (!audioBuffer || audioBuffer.length === 0) {
      return {
        status: 502,
        payload: { error: "Edge Neural TTS returned empty audio.", code: "empty_audio" },
      };
    }

    return {
      status: 200,
      payload: {
        audioBase64: audioBuffer.toString("base64"),
        contentType: "audio/mpeg",
        voice,
        engine: "edge",
      },
    };
  } catch (err) {
    return {
      status: 502,
      payload: {
        error: err instanceof Error ? err.message : "Edge Neural TTS failed.",
        code: "edge_failed",
      },
    };
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}
