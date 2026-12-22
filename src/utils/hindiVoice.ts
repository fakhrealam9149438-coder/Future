import {
  StudioLanguage,
  StudioSettings,
  VoiceEffectId,
  VoiceEngineId,
  VoiceGender,
  VoiceProfileId,
} from "../types/studio";
import { stripEmojisForSpeech } from "./subtitleUtils";
import { pushSystemLog } from "./systemLog";

const VOICE_EFFECT_KEY = "fv_voice_effect_v1";
const VOICE_PROFILE_KEY = "fv_voice_profile_v4";
const AUTO_PITCH_SPEED_KEY = "fv_auto_pitch_speed_v4";
const VOICE_ENGINE_KEY = "fv_voice_engine_v42";
const ELEVENLABS_GENDER_KEY = "fv_elevenlabs_gender_v42";
const ELEVENLABS_VOICE_ID_KEY = "fv_elevenlabs_voice_id_v42";
const EDGE_VOICE_KEY = "fv_edge_voice_v42";
const VOICE_STATE_EVENT = "fv-voice-engine-state";

export const VOICE_ENGINE_OPTIONS: Array<{
  id: VoiceEngineId;
  label: string;
  shortLabel: string;
  badge: string;
}> = [
  { id: "elevenlabs", label: "ElevenLabs Human", shortLabel: "ElevenLabs", badge: "Ultra" },
  { id: "edge", label: "Edge Neural", shortLabel: "Edge Neural", badge: "Free & Unlimited" },
  { id: "browser", label: "Browser Voice", shortLabel: "Browser", badge: "Offline" },
];

export const EDGE_NEURAL_VOICES: Array<{
  id: string;
  label: string;
  gender: VoiceGender;
  lang: "hi-IN" | "en-IN";
}> = [
  { id: "hi-IN-MadhurNeural", label: "Madhur (Hindi Male)", gender: "male", lang: "hi-IN" },
  { id: "hi-IN-SwaraNeural", label: "Swara (Hindi Female)", gender: "female", lang: "hi-IN" },
  { id: "en-IN-PrabhatNeural", label: "Prabhat (Indian English Male)", gender: "male", lang: "en-IN" },
  { id: "en-IN-NeerjaNeural", label: "Neerja (Indian English Female)", gender: "female", lang: "en-IN" },
];

export const VOICE_PROFILES: Array<{
  id: VoiceProfileId;
  label: string;
  gender: VoiceGender;
  basePitch: number;
  baseRate: number;
  priorityKeywords: string[];
}> = [
  {
    id: "ai-male",
    label: "AI Male (Friendly)",
    gender: "male",
    basePitch: 0.78,
    baseRate: 0.98,
    priorityKeywords: [
      "madhur",
      "hemant",
      "rishi",
      "prabhat",
      "hindi male",
      "daniel",
      "alex",
      "aaron",
      "google uk english male",
      "google us english male",
    ],
  },
  {
    id: "alex",
    label: "Alex (Deep Narrator)",
    gender: "male",
    basePitch: 0.72,
    baseRate: 0.94,
    priorityKeywords: [
      "alex",
      "daniel",
      "aaron",
      "google uk english male",
      "google us english male",
      "madhur",
      "hemant",
      "rishi",
      "prabhat",
    ],
  },
  {
    id: "female",
    label: "Female (Natural)",
    gender: "female",
    basePitch: 1.12,
    baseRate: 1.0,
    priorityKeywords: ["swara", "kalpana", "google हिन्दी", "samantha", "neerja", "lekha"],
  },
];

export function loadVoiceEngine(): VoiceEngineId {
  try {
    const raw = localStorage.getItem(VOICE_ENGINE_KEY);
    if (raw === "elevenlabs" || raw === "edge" || raw === "browser") return raw;
  } catch {
    // ignore
  }
  return "edge";
}

export function saveVoiceEngine(engine: VoiceEngineId): void {
  try {
    localStorage.setItem(VOICE_ENGINE_KEY, engine);
  } catch {
    // ignore
  }
  pushSystemLog(`Voice engine set: ${engine}`, "info");
}

export function loadElevenLabsGender(): VoiceGender {
  try {
    const raw = localStorage.getItem(ELEVENLABS_GENDER_KEY);
    if (raw === "female" || raw === "male") return raw;
  } catch {
    // ignore
  }
  return "male";
}

export function saveElevenLabsGender(gender: VoiceGender): void {
  try {
    localStorage.setItem(ELEVENLABS_GENDER_KEY, gender);
  } catch {
    // ignore
  }
}

export function loadElevenLabsVoiceId(): string {
  try {
    return (localStorage.getItem(ELEVENLABS_VOICE_ID_KEY) || "").trim();
  } catch {
    return "";
  }
}

export function saveElevenLabsVoiceId(voiceId: string): void {
  try {
    localStorage.setItem(ELEVENLABS_VOICE_ID_KEY, voiceId.trim());
  } catch {
    // ignore
  }
}

export function loadEdgeVoiceId(): string {
  try {
    const raw = localStorage.getItem(EDGE_VOICE_KEY);
    if (raw && EDGE_NEURAL_VOICES.some((v) => v.id === raw)) return raw;
  } catch {
    // ignore
  }
  return "";
}

export function saveEdgeVoiceId(voiceId: string): void {
  try {
    localStorage.setItem(EDGE_VOICE_KEY, voiceId);
  } catch {
    // ignore
  }
}

export function loadVoiceProfile(): VoiceProfileId {
  try {
    const raw = localStorage.getItem(VOICE_PROFILE_KEY);
    if (raw === "ai-male" || raw === "alex" || raw === "female") return raw;
  } catch {
    // ignore
  }
  return "ai-male";
}

export function saveVoiceProfile(profile: VoiceProfileId): void {
  try {
    localStorage.setItem(VOICE_PROFILE_KEY, profile);
  } catch {
    // ignore
  }
}

export function loadAutoPitchSpeed(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_PITCH_SPEED_KEY);
    if (raw === "false") return false;
  } catch {
    // ignore
  }
  return true;
}

export function saveAutoPitchSpeed(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_PITCH_SPEED_KEY, String(enabled));
  } catch {
    // ignore
  }
}

export function resolveEdgeVoiceForSettings(settings: StudioSettings, language: StudioLanguage): string {
  const custom = settings.edgeVoiceId || loadEdgeVoiceId();
  if (custom && EDGE_NEURAL_VOICES.some((v) => v.id === custom)) {
    const meta = EDGE_NEURAL_VOICES.find((v) => v.id === custom);
    if (meta && meta.gender === settings.voiceGender) return custom;
  }
  const isFemale = settings.voiceGender === "female";
  if (language === "English") {
    return isFemale ? "en-IN-NeerjaNeural" : "en-IN-PrabhatNeural";
  }
  return isFemale ? "hi-IN-SwaraNeural" : "hi-IN-MadhurNeural";
}

export function getActiveVoiceEngineLabel(settings: StudioSettings): string {
  const engine = settings.voiceEngine || loadVoiceEngine();
  if (engine === "elevenlabs") {
    return "ElevenLabs Human";
  }
  if (engine === "edge") {
    const v = resolveEdgeVoiceForSettings(settings, settings.language);
    return `Edge Neural · ${v.replace("hi-IN-", "").replace("en-IN-", "").replace("Neural", "")}`;
  }
  return settings.voiceGender === "female" ? "Browser Female" : "Browser Deep Male";
}

export function detectSpeechMoodDelta(text: string): { pitchDelta: number; rateDelta: number; mood: string } {
  const sample = String(text || "");
  const hasComedyOrAction =
    /[😂🤣🔥⚡🎉]|!{1,}|\bhaha\b|\bjoke\b|\bcomedy\b|\baction\b|\bwow\b|\bbro\b|\bअरे\b|\bकमाल\b|\bमज़ा\b/i.test(
      sample
    );
  const hasSeriousOrHero =
    /\b(important|warning|serious|hero|lesson|explain|summary|conclusion|notice|truth|सच्चाई|जरूरी|सावधान|कहानी|नियम|समझो)\b/i.test(
      sample
    );
  if (hasComedyOrAction) {
    return { pitchDelta: 0.06, rateDelta: 0.07, mood: "exciting" };
  }
  if (hasSeriousOrHero) {
    return { pitchDelta: -0.06, rateDelta: -0.04, mood: "serious" };
  }
  return { pitchDelta: 0, rateDelta: 0, mood: "normal" };
}

export const VOICE_EFFECT_PRESETS: Array<{
  id: VoiceEffectId;
  label: string;
  pitchDelta: number;
  rateMult: number;
  volumeMult: number;
  description: string;
}> = [
  { id: "normal", label: "Normal", pitchDelta: 0, rateMult: 1, volumeMult: 1, description: "Natural clean voice" },
  { id: "robot", label: "Robot", pitchDelta: -0.18, rateMult: 0.94, volumeMult: 0.95, description: "Crisp synthetic tone" },
  { id: "studio", label: "Studio Mic", pitchDelta: -0.05, rateMult: 0.96, volumeMult: 1, description: "Warm broadcast delivery" },
  { id: "radio", label: "Radio", pitchDelta: 0.05, rateMult: 1.08, volumeMult: 0.92, description: "Bright energetic pacing" },
  { id: "deep-bass", label: "Deep Bass", pitchDelta: -0.25, rateMult: 0.88, volumeMult: 1, description: "Heavy trailer narrator" },
];

export function loadVoiceEffect(): VoiceEffectId {
  try {
    const val = localStorage.getItem(VOICE_EFFECT_KEY);
    if (val && VOICE_EFFECT_PRESETS.some((p) => p.id === val)) {
      return val as VoiceEffectId;
    }
  } catch {
    // ignore
  }
  return "normal";
}

export function saveVoiceEffect(effect: VoiceEffectId): void {
  try {
    localStorage.setItem(VOICE_EFFECT_KEY, effect);
  } catch {
    // ignore
  }
}

const MALE_VOICE_KEYWORDS = [
  "madhur",
  "hemant",
  "prabhat",
  "rishi",
  "hindi male",
  "male",
  "man",
  "guy",
  "neeraj",
  "arjun",
  "rohan",
  "vikram",
  "raj",
  "dev",
  "david",
  "mark",
  "daniel",
  "alex",
  "aaron",
  "george",
  "andrew",
  "brian",
  "christopher",
  "eric",
  "steffan",
  "roger",
  "ravi",
  "google uk english male",
  "google us english male",
  "hi-in-standard-b",
  "hi-in-standard-d",
  "standard-b",
  "standard-d",
  "wavenet-b",
  "wavenet-d",
  "neural2-b",
  "neural2-d",
  "en-in-standard-b",
  "en-in-standard-d",
  "en-in-wavenet-b",
  "en-in-wavenet-d",
  "amit",
  "karan",
  "suresh",
  "rahul",
  "vijay",
];

const FEMALE_VOICE_KEYWORDS = [
  "female",
  "woman",
  "swara",
  "kalpana",
  "lekha",
  "heera",
  "neerja",
  "kanya",
  "aditi",
  "raveena",
  "aria",
  "jenny",
  "zira",
  "samantha",
  "victoria",
  "karen",
  "moira",
  "tessa",
  "emma",
  "ava",
  "ananya",
  "priya",
  "meera",
  "hi-in-standard-a",
  "hi-in-standard-c",
  "standard-a",
  "standard-c",
  "wavenet-a",
  "wavenet-c",
];

export function detectVoiceGender(name: string): VoiceGender | "unknown" {
  const lower = name.toLowerCase();
  if (FEMALE_VOICE_KEYWORDS.some((kw) => lower.includes(kw))) return "female";
  if (MALE_VOICE_KEYWORDS.some((kw) => lower.includes(kw))) return "male";
  return "unknown";
}

export function isMaleVoiceName(name: string): boolean {
  return detectVoiceGender(name) === "male";
}

export function isFemaleVoiceName(name: string): boolean {
  return detectVoiceGender(name) === "female";
}

export function isHindiVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  return (
    lang === "hi-in" ||
    lang.startsWith("hi") ||
    name.includes("hindi") ||
    name.includes("हिन्दी") ||
    name.includes("हिंदी")
  );
}

/**
 * Strict Android Chrome Male voice finder:
 * 1) Hindi/Indian male voices (Madhur, Hemant, Rishi, Prabhat, Hindi Male, hi-IN + male)
 * 2) English male voices (Daniel, Alex, Aaron, Google UK/US English Male, en-IN + male)
 * 3) null if none exist (caller forces deep pitch 0.72, rate 0.96 + hint)
 */
function findStrictMaleVoice(voices: SpeechSynthesisVoice[]): {
  voice?: SpeechSynthesisVoice;
  tier: "hindi-male" | "english-male" | "fallback";
} {
  const hiMalePriority = ["madhur", "hemant", "rishi", "prabhat", "hindi male"];
  for (const kw of hiMalePriority) {
    const hit = voices.find((v) => v.name.toLowerCase().includes(kw));
    if (hit) return { voice: hit, tier: "hindi-male" };
  }
  const hiTaggedMale = voices.find(
    (v) => v.lang.toLowerCase().includes("hi-in") && v.name.toLowerCase().includes("male")
  );
  if (hiTaggedMale) return { voice: hiTaggedMale, tier: "hindi-male" };

  const enMalePriority = ["daniel", "alex", "aaron", "google uk english male", "google us english male"];
  for (const kw of enMalePriority) {
    const hit = voices.find((v) => v.name.toLowerCase().includes(kw));
    if (hit) return { voice: hit, tier: "english-male" };
  }
  const enInMale = voices.find(
    (v) => v.lang.toLowerCase().includes("en-in") && v.name.toLowerCase().includes("male")
  );
  if (enInMale) return { voice: enInMale, tier: "english-male" };

  const anyDetectedMale = voices.find((v) => detectVoiceGender(v.name) === "male");
  if (anyDetectedMale) return { voice: anyDetectedMale, tier: "english-male" };

  // Fallback: keep Hindi voice if present so Hindi script reads correctly, with deep male pitch
  const hiAny = voices.find((v) => isHindiVoice(v));
  return { voice: hiAny || voices[0], tier: "fallback" };
}

function findStrictFemaleVoice(voices: SpeechSynthesisVoice[]): {
  voice?: SpeechSynthesisVoice;
  matched: boolean;
} {
  const priority = ["swara", "kalpana", "google हिन्दी", "samantha", "neerja", "female"];
  for (const kw of priority) {
    const hit = voices.find((v) => v.name.toLowerCase().includes(kw));
    if (hit) return { voice: hit, matched: true };
  }
  const anyFemale = voices.find((v) => detectVoiceGender(v.name) === "female");
  if (anyFemale) return { voice: anyFemale, matched: true };
  const hiAny = voices.find((v) => isHindiVoice(v));
  return { voice: hiAny || voices[0], matched: false };
}

export function scoreVoiceForGender(
  voice: SpeechSynthesisVoice,
  gender: VoiceGender,
  language: StudioLanguage = "Hindi"
): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  const isHi = isHindiVoice(voice);
  const isNeural = name.includes("neural") || name.includes("natural") || name.includes("online");
  const isHiInNeural = lang === "hi-in" && isNeural;
  const detected = detectVoiceGender(voice.name);

  let score = 0;

  if (language === "English") {
    if (lang === "en-in") score += 62;
    else if (lang === "en-us" || lang === "en-gb") score += 58;
    else if (lang.startsWith("en")) score += 45;
    else if (isHi) score += 20;
  } else {
    if (lang === "hi-in") score += 68;
    else if (isHi) score += 52;
    else if (lang === "en-in") score += 28;
    else if (lang.startsWith("en")) score += 12;
  }

  if (isHiInNeural) score += 35;
  else if (isNeural) score += 16;

  if (gender === "male") {
    if (
      name.includes("madhur") ||
      name.includes("hemant") ||
      name.includes("prabhat") ||
      name.includes("rishi") ||
      name.includes("hindi male") ||
      name.includes("hi-in-madhurneural") ||
      name.includes("hi-in-standard-b") ||
      name.includes("hi-in-standard-d")
    ) {
      score += 155;
    } else if (
      name.includes("daniel") ||
      name.includes("alex") ||
      name.includes("aaron") ||
      name.includes("google uk english male") ||
      name.includes("google us english male")
    ) {
      score += 130;
    } else if (detected === "male") {
      score += 105;
    } else if (detected === "female") {
      score -= 80;
    }
  } else {
    if (name.includes("swara") || name.includes("kalpana") || name.includes("neerja")) {
      score += 155;
    } else if (name.includes("google हिन्दी") || name.includes("samantha") || name.includes("lekha")) {
      score += 130;
    } else if (detected === "female") {
      score += 105;
    } else if (detected === "male") {
      score -= 80;
    }
  }

  return score;
}

export function scoreVoiceForHindiMale(voice: SpeechSynthesisVoice): number {
  return scoreVoiceForGender(voice, "male", "Hindi");
}

export function selectPreferredVoice(
  voices: SpeechSynthesisVoice[],
  preferredVoiceName?: string,
  language: StudioLanguage = "Hindi",
  gender: VoiceGender = "male"
): SpeechSynthesisVoice | undefined {
  if (!voices || voices.length === 0) return undefined;

  if (preferredVoiceName) {
    const exact = voices.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }

  if (gender === "male") {
    return findStrictMaleVoice(voices).voice;
  }
  const f = findStrictFemaleVoice(voices);
  if (f.voice) return f.voice;

  const ranked = [...voices].sort(
    (a, b) => scoreVoiceForGender(b, gender, language) - scoreVoiceForGender(a, gender, language)
  );
  return ranked[0];
}

export function sortVoicesForSelector(
  voices: SpeechSynthesisVoice[],
  gender: VoiceGender = "male",
  language: StudioLanguage = "Hindi"
): SpeechSynthesisVoice[] {
  return [...voices].sort((a, b) => {
    const diff = scoreVoiceForGender(b, gender, language) - scoreVoiceForGender(a, gender, language);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export function formatVoiceOptionLabel(voice: SpeechSynthesisVoice): string {
  const tags: string[] = [voice.lang];
  const g = detectVoiceGender(voice.name);
  if (g === "male") tags.push("पुरुष");
  else if (g === "female") tags.push("महिला");
  if (voice.name.toLowerCase().includes("neural") || voice.name.toLowerCase().includes("natural")) {
    tags.push("Neural");
  }
  return `${voice.name} (${tags.join(" · ")})`;
}

export interface ResolvedVoicePlayback {
  voice?: SpeechSynthesisVoice;
  lang: string;
  rate: number;
  pitch: number;
  hasNativeGenderVoice: boolean;
  fallbackTuningActive: boolean;
  deepMaleFallbackHint: string;
}

export function resolveVoicePlaybackConfig(
  voices: SpeechSynthesisVoice[],
  settings: StudioSettings,
  language: StudioLanguage = settings.language,
  speedMultiplier = 1,
  voiceEffect: VoiceEffectId = loadVoiceEffect(),
  spokenTextSample = ""
): ResolvedVoicePlayback {
  const profileId: VoiceProfileId =
    settings.voiceProfile ||
    (settings.voiceGender === "female" ? "female" : loadVoiceProfile() === "alex" ? "alex" : "ai-male");
  const profile = VOICE_PROFILES.find((p) => p.id === profileId) || VOICE_PROFILES[0];
  const gender: VoiceGender = settings.voiceGender === "female" ? "female" : "male";

  let chosen: SpeechSynthesisVoice | undefined;
  let fallbackTuningActive = false;
  let hasNativeGenderVoice = false;
  let deepMaleFallbackHint = "";

  if (settings.voiceName && voices.length > 0) {
    chosen = voices.find((v) => v.name === settings.voiceName);
    hasNativeGenderVoice = Boolean(chosen && detectVoiceGender(chosen.name) === gender);
    if (gender === "male" && !hasNativeGenderVoice) {
      fallbackTuningActive = true;
      deepMaleFallbackHint = "Deep Male Tone Active — Device has 1 Hindi voice";
    }
  } else if (voices.length > 0) {
    if (gender === "male") {
      const res = findStrictMaleVoice(voices);
      chosen = res.voice;
      if (res.tier === "fallback") {
        // Android Chrome typically has only 1 female Hindi voice -> force deep male pitch
        hasNativeGenderVoice = false;
        fallbackTuningActive = true;
        deepMaleFallbackHint = "Deep Male Tone Active — Device has 1 Hindi voice";
      } else {
        hasNativeGenderVoice = true;
        // If user is on Hindi but only English male voice was found, keep Hindi voice fallback tuning ready
        if (language !== "English" && res.tier === "english-male") {
          const hiCount = voices.filter((v) => isHindiVoice(v)).length;
          if (hiCount === 1) {
            deepMaleFallbackHint = "Deep Male Tone Active — Device has 1 Hindi voice";
          }
        }
      }
    } else {
      const res = findStrictFemaleVoice(voices);
      chosen = res.voice;
      hasNativeGenderVoice = res.matched;
      fallbackTuningActive = !res.matched;
    }
  }

  const autoMode = settings.autoPitchSpeed ?? loadAutoPitchSpeed();
  const speed = Number.isFinite(speedMultiplier) && speedMultiplier > 0 ? speedMultiplier : 1;
  const preset = VOICE_EFFECT_PRESETS.find((p) => p.id === voiceEffect) || VOICE_EFFECT_PRESETS[0];

  let baseRate = autoMode
    ? gender === "female"
      ? 1.0
      : profile.baseRate
    : typeof settings.speechRate === "number"
    ? settings.speechRate
    : gender === "female"
    ? 1.0
    : 0.96;
  let basePitch = autoMode
    ? gender === "female"
      ? 1.12
      : profile.basePitch
    : typeof settings.speechPitch === "number"
    ? settings.speechPitch
    : gender === "female"
    ? 1.12
    : 0.72;

  if (fallbackTuningActive && gender === "male") {
    basePitch = 0.72;
    baseRate = Math.min(baseRate, 0.96);
  } else if (gender === "female") {
    basePitch = Math.max(1.04, basePitch);
    baseRate = autoMode ? 1.0 : baseRate;
  }

  const moodDelta =
    autoMode && spokenTextSample ? detectSpeechMoodDelta(spokenTextSample) : { pitchDelta: 0, rateDelta: 0 };
  const rawPitchFinal = basePitch + moodDelta.pitchDelta + preset.pitchDelta;
  const rawRateFinal = (baseRate + moodDelta.rateDelta) * speed * preset.rateMult;

  // Strict v4.2 clamp: Male replies ALWAYS stay between 0.62–0.85 pitch
  const finalPitch =
    gender === "male"
      ? Math.max(0.62, Math.min(0.85, Number(rawPitchFinal.toFixed(2))))
      : Math.max(0.95, Math.min(1.35, Number(rawPitchFinal.toFixed(2))));
  const rate = Math.max(0.75, Math.min(1.35, Number(rawRateFinal.toFixed(2))));

  return {
    voice: chosen,
    lang: chosen?.lang || (language === "English" ? "en-US" : "hi-IN"),
    rate,
    pitch: finalPitch,
    hasNativeGenderVoice,
    fallbackTuningActive,
    deepMaleFallbackHint,
  };
}

// Module-level playback state prevents GC cut-offs and lets Stop cancel every engine
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeAudio: HTMLAudioElement | null = null;
let activeAbortController: AbortController | null = null;
let activeSpeakTimer: number | null = null;
let activeKeepAliveTimer: number | null = null;
let speakToken = 0;

function emitVoiceState(speaking: boolean, engine?: VoiceEngineId, notice?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(VOICE_STATE_EVENT, {
      detail: { speaking, engine, notice },
    })
  );
}

function clearTimers(): void {
  if (activeSpeakTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(activeSpeakTimer);
    activeSpeakTimer = null;
  }
  if (activeKeepAliveTimer !== null && typeof window !== "undefined") {
    window.clearInterval(activeKeepAliveTimer);
    activeKeepAliveTimer = null;
  }
}

export function cleanTextForSpeech(text: string): string {
  const withoutEmojis = stripEmojisForSpeech(text || "");
  return withoutEmojis
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-•*]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function loadVoicesAsync(timeoutMs = 700): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing && existing.length > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener("voiceschanged", handleVoices);
      resolve(window.speechSynthesis.getVoices() || []);
    };
    const handleVoices = () => finish();
    window.speechSynthesis.addEventListener("voiceschanged", handleVoices);
    window.setTimeout(finish, timeoutMs);
  });
}

export function stopStudioVoice(): void {
  speakToken += 1;
  clearTimers();
  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // ignore
    }
    activeAbortController = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = "";
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  activeUtterance = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  emitVoiceState(false);
}

async function fetchMp3Audio(
  endpoint: string,
  payload: Record<string, unknown>,
  signal: AbortSignal
): Promise<{ audioBase64: string; contentType: string }> {
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  const ct = resp.headers.get("content-type") || "";
  if (!ct.includes("application/json")) {
    throw new Error(`HTTP ${resp.status}: non-JSON TTS response`);
  }
  const data = (await resp.json()) as { audioBase64?: string; contentType?: string; error?: string };
  if (!resp.ok || !data.audioBase64) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return {
    audioBase64: data.audioBase64,
    contentType: data.contentType || "audio/mpeg",
  };
}

function playBase64Mp3(
  audioBase64: string,
  contentType: string,
  volume: number,
  myToken: number,
  engine: VoiceEngineId,
  callbacks: { onStart?: () => void; onEnd?: () => void; onError?: () => void }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (myToken !== speakToken || typeof window === "undefined") {
      resolve(false);
      return;
    }
    try {
      const audio = new Audio(`data:${contentType};base64,${audioBase64}`);
      audio.volume = Math.max(0, Math.min(1, volume));
      activeAudio = audio;

      let finished = false;
      const done = (ok: boolean) => {
        if (finished) return;
        finished = true;
        if (activeAudio === audio) activeAudio = null;
        if (myToken === speakToken) {
          emitVoiceState(false, engine);
          if (ok && callbacks.onEnd) callbacks.onEnd();
        }
        resolve(ok);
      };

      audio.onplay = () => {
        if (myToken !== speakToken) {
          audio.pause();
          return;
        }
        emitVoiceState(true, engine);
        if (callbacks.onStart) callbacks.onStart();
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);

      audio.play().catch(() => done(false));
    } catch {
      resolve(false);
    }
  });
}

function playBrowserSpeech(params: {
  spokenText: string;
  settings: StudioSettings;
  language: StudioLanguage;
  volume: number;
  speedMultiplier: number;
  voiceEffect: VoiceEffectId;
  myToken: number;
  onStart?: () => void;
  onBoundary?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): void {
  const {
    spokenText,
    settings,
    language,
    volume,
    speedMultiplier,
    voiceEffect,
    myToken,
    onStart,
    onBoundary,
    onEnd,
    onError,
  } = params;

  if (typeof window === "undefined" || !("speechSynthesis" in window) || !spokenText) {
    emitVoiceState(false, "browser");
    if (onEnd) onEnd();
    return;
  }

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
  } catch {
    // ignore
  }

  const beginPlayback = async () => {
    if (myToken !== speakToken) return;
    const voices = await loadVoicesAsync(900);
    if (myToken !== speakToken) return;

    const config = resolveVoicePlaybackConfig(
      voices,
      settings,
      language,
      speedMultiplier,
      voiceEffect,
      spokenText
    );
    const preset = VOICE_EFFECT_PRESETS.find((p) => p.id === voiceEffect) || VOICE_EFFECT_PRESETS[0];
    const utterance = new SpeechSynthesisUtterance(spokenText);

    if (config.voice) {
      utterance.voice = config.voice;
    } else if (voices.length > 0) {
      const hiFallback = voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
      const enInFallback = voices.find((v) => v.lang.toLowerCase() === "en-in");
      if (language !== "English" && hiFallback) {
        utterance.voice = hiFallback;
      } else if (enInFallback) {
        utterance.voice = enInFallback;
      }
    }

    utterance.lang = utterance.voice?.lang || config.lang;
    utterance.rate = config.rate;
    utterance.pitch = config.pitch;
    utterance.volume = Math.max(0, Math.min(1, volume * preset.volumeMult));

    utterance.onstart = () => {
      if (myToken !== speakToken) return;
      emitVoiceState(true, "browser");
      if (onStart) onStart();
    };
    utterance.onboundary = () => {
      if (myToken !== speakToken) return;
      if (onBoundary) onBoundary();
    };
    utterance.onend = () => {
      if (myToken !== speakToken) return;
      clearTimers();
      activeUtterance = null;
      emitVoiceState(false, "browser");
      if (onEnd) onEnd();
    };
    utterance.onerror = () => {
      if (myToken !== speakToken) return;
      clearTimers();
      activeUtterance = null;
      emitVoiceState(false, "browser");
      if (onError) onError();
    };

    activeUtterance = utterance;

    try {
      if (synth.paused) synth.resume();
    } catch {
      // ignore
    }

    try {
      synth.speak(utterance);
      activeKeepAliveTimer = window.setInterval(() => {
        if (myToken !== speakToken) {
          clearTimers();
          return;
        }
        if (synth.speaking && synth.paused) {
          try {
            synth.resume();
          } catch {
            // ignore
          }
        } else if (!synth.speaking && !synth.pending) {
          clearTimers();
        }
      }, 4000);
    } catch {
      clearTimers();
      activeUtterance = null;
      emitVoiceState(false, "browser");
      if (onError) onError();
    }
  };

  activeSpeakTimer = window.setTimeout(() => {
    void beginPlayback();
  }, 60);
}

export function speakWithStudioVoice(params: {
  text: string;
  settings: StudioSettings;
  language?: StudioLanguage;
  volume?: number;
  speedMultiplier?: number;
  voiceEffect?: VoiceEffectId;
  forceEngine?: VoiceEngineId;
  onStart?: () => void;
  onBoundary?: () => void;
  onEnd?: () => void;
  onError?: () => void;
  onFallbackNotice?: (notice: string) => void;
}): void {
  const {
    text,
    settings,
    language = settings.language,
    volume = 1,
    speedMultiplier = 1,
    voiceEffect = loadVoiceEffect(),
    forceEngine,
    onStart,
    onBoundary,
    onEnd,
    onError,
    onFallbackNotice,
  } = params;

  const spokenText = cleanTextForSpeech(text);
  if (typeof window === "undefined" || !spokenText) {
    if (onEnd) onEnd();
    return;
  }

  stopStudioVoice();
  const myToken = speakToken;
  const engine: VoiceEngineId = forceEngine || settings.voiceEngine || loadVoiceEngine();
  const shortText = spokenText.slice(0, 1200);

  const runPipeline = async () => {
    // 1. ElevenLabs Human (Ultra)
    if (engine === "elevenlabs") {
      try {
        const controller = new AbortController();
        activeAbortController = controller;
        const gender = settings.elevenLabsGender || settings.voiceGender || loadElevenLabsGender();
        const customVoiceId = settings.elevenLabsVoiceId ?? loadElevenLabsVoiceId();
        const audio = await fetchMp3Audio(
          "/api/elevenlabs",
          { text: shortText, gender, voiceId: customVoiceId || undefined },
          controller.signal
        );
        if (myToken !== speakToken) return;
        activeAbortController = null;
        pushSystemLog("ElevenLabs Human Voice speaking", "ok");
        const played = await playBase64Mp3(audio.audioBase64, audio.contentType, volume, myToken, "elevenlabs", {
          onStart,
          onEnd,
          onError,
        });
        if (played || myToken !== speakToken) return;
        throw new Error("MP3 playback blocked");
      } catch (err) {
        if (myToken !== speakToken) return;
        activeAbortController = null;
        const reason = err instanceof Error ? err.message : "unavailable";
        const notice = `ElevenLabs बंद (${reason.slice(0, 48)}) → Edge Neural चालू`;
        pushSystemLog(notice, "warn");
        if (onFallbackNotice) onFallbackNotice(notice);
        // Fall through to Edge Neural
      }
    }

    // 2. Edge Neural (Free & Unlimited)
    if (engine === "elevenlabs" || engine === "edge") {
      try {
        const controller = new AbortController();
        activeAbortController = controller;
        const voice = resolveEdgeVoiceForSettings(settings, language);
        const rate = settings.voiceGender === "male" ? Math.min(1, speedMultiplier * 0.96) : speedMultiplier;
        const pitch = settings.voiceGender === "male" ? "-4Hz" : "+2Hz";
        const audio = await fetchMp3Audio(
          "/api/edge-tts",
          { text: shortText, voice, rate, pitch },
          controller.signal
        );
        if (myToken !== speakToken) return;
        activeAbortController = null;
        pushSystemLog(`Edge Neural active (${voice})`, "ok");
        const played = await playBase64Mp3(audio.audioBase64, audio.contentType, volume, myToken, "edge", {
          onStart,
          onEnd,
          onError,
        });
        if (played || myToken !== speakToken) return;
        throw new Error("Edge MP3 playback blocked");
      } catch (err) {
        if (myToken !== speakToken) return;
        activeAbortController = null;
        const reason = err instanceof Error ? err.message : "unavailable";
        const notice = `Edge Neural बंद (${reason.slice(0, 40)}) → Browser Voice चालू`;
        pushSystemLog(notice, "warn");
        if (onFallbackNotice) onFallbackNotice(notice);
        // Fall through to Browser Voice
      }
    }

    // 3. Browser Voice (Offline) with Strict Male/Female Android Fix
    if (myToken !== speakToken) return;
    pushSystemLog(`Browser Voice active (${settings.voiceGender})`, "info");
    playBrowserSpeech({
      spokenText,
      settings,
      language,
      volume,
      speedMultiplier,
      voiceEffect,
      myToken,
      onStart,
      onBoundary,
      onEnd,
      onError,
    });
  };

  void runPipeline();
}
