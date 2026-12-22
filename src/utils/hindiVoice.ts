import { StudioLanguage, StudioSettings, VoiceEffectId, VoiceGender, VoiceProfileId } from "../types/studio";
import { stripEmojisForSpeech } from "./subtitleUtils";

const VOICE_EFFECT_KEY = "fv_voice_effect_v1";
const VOICE_PROFILE_KEY = "fv_voice_profile_v4";
const AUTO_PITCH_SPEED_KEY = "fv_auto_pitch_speed_v4";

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
    basePitch: 0.92,
    baseRate: 0.99,
    priorityKeywords: ["google हिन्दी", "madhur", "hemant", "rishi", "prabhat", "daniel", "alex", "google uk english male"],
  },
  {
    id: "alex",
    label: "Alex (Deep Narrator)",
    gender: "male",
    basePitch: 0.80,
    baseRate: 0.95,
    priorityKeywords: ["alex", "daniel", "aaron", "google us english male", "rishi", "madhur"],
  },
  {
    id: "female",
    label: "Female (Natural)",
    gender: "female",
    basePitch: 1.06,
    baseRate: 1.0,
    priorityKeywords: ["kalpana", "swara", "google हिन्दी female", "samantha", "neerja", "lekha"],
  },
];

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
  return true; // ON by default
}

export function saveAutoPitchSpeed(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_PITCH_SPEED_KEY, String(enabled));
  } catch {
    // ignore
  }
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
    return { pitchDelta: 0.12, rateDelta: 0.08, mood: "exciting" };
  }
  if (hasSeriousOrHero) {
    return { pitchDelta: -0.08, rateDelta: -0.04, mood: "serious" };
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
  { id: "robot", label: "Robot", pitchDelta: -0.22, rateMult: 0.94, volumeMult: 0.95, description: "Crisp synthetic tone" },
  { id: "studio", label: "Studio Mic", pitchDelta: -0.06, rateMult: 0.96, volumeMult: 1, description: "Warm broadcast delivery" },
  { id: "radio", label: "Radio", pitchDelta: 0.08, rateMult: 1.08, volumeMult: 0.92, description: "Bright energetic pacing" },
  { id: "deep-bass", label: "Deep Bass", pitchDelta: -0.32, rateMult: 0.88, volumeMult: 1, description: "Heavy trailer narrator" },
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
  "george",
  "andrew",
  "brian",
  "christopher",
  "eric",
  "steffan",
  "roger",
  "ravi",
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

  // Language preference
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

  // Neural quality boost
  if (isHiInNeural) score += 35;
  else if (isNeural) score += 16;

  if (gender === "male") {
    if (
      name.includes("madhur") ||
      name.includes("hemant") ||
      name.includes("prabhat") ||
      name.includes("rishi") ||
      name.includes("hi-in-madhurneural") ||
      name.includes("hi-in-standard-b") ||
      name.includes("hi-in-standard-d")
    ) {
      score += 150;
    } else if (name.includes("ravi") || name.includes("arjun") || name.includes("standard-b") || name.includes("standard-d")) {
      score += 125;
    } else if (detected === "male") {
      score += 105;
    } else if (detected === "female") {
      score -= 80;
    }
  } else {
    if (name.includes("swara") || name.includes("kalpana") || name.includes("neerja")) {
      score += 150;
    } else if (name.includes("lekha") || name.includes("heera") || name.includes("aditi")) {
      score += 125;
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

  const ranked = [...voices].sort(
    (a, b) => scoreVoiceForGender(b, gender, language) - scoreVoiceForGender(a, gender, language)
  );

  // If Hindi requested, prefer a Hindi-capable voice with requested gender first
  if (language !== "English") {
    const hiMatches = ranked.filter((v) => isHindiVoice(v));
    const hiGenderMatch = hiMatches.find((v) => detectVoiceGender(v.name) === gender);
    if (hiGenderMatch) return hiGenderMatch;
    if (hiMatches.length > 0) return hiMatches[0];
  } else {
    const enMatches = ranked.filter((v) => v.lang.toLowerCase().startsWith("en"));
    const enGenderMatch = enMatches.find((v) => detectVoiceGender(v.name) === gender);
    if (enGenderMatch) return enGenderMatch;
    if (enMatches.length > 0) return enMatches[0];
  }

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
}

export function resolveVoicePlaybackConfig(
  voices: SpeechSynthesisVoice[],
  settings: StudioSettings,
  language: StudioLanguage = settings.language,
  speedMultiplier = 1,
  voiceEffect: VoiceEffectId = loadVoiceEffect(),
  spokenTextSample = ""
): ResolvedVoicePlayback {
  const profileId: VoiceProfileId = settings.voiceProfile || loadVoiceProfile() || (settings.voiceGender === "female" ? "female" : "ai-male");
  const profile = VOICE_PROFILES.find((p) => p.id === profileId) || VOICE_PROFILES[0];
  const gender: VoiceGender = profile.gender;

  let chosen = selectPreferredVoice(voices, settings.voiceName, language, gender);
  // Prioritize requested profile keywords (e.g. Alex -> Alex / Daniel / Aaron / Google US English Male)
  if (!settings.voiceName && voices.length > 0) {
    for (const kw of profile.priorityKeywords) {
      const hit = voices.find((v) => v.name.toLowerCase().includes(kw));
      if (hit) {
        chosen = hit;
        break;
      }
    }
  }

  const detected = chosen ? detectVoiceGender(chosen.name) : "unknown";
  const hasNativeGenderVoice = Boolean(chosen && detected === gender);

  const autoMode = settings.autoPitchSpeed ?? loadAutoPitchSpeed();
  const speed = Number.isFinite(speedMultiplier) && speedMultiplier > 0 ? speedMultiplier : 1;
  const preset = VOICE_EFFECT_PRESETS.find((p) => p.id === voiceEffect) || VOICE_EFFECT_PRESETS[0];

  let baseRate = autoMode ? profile.baseRate : typeof settings.speechRate === "number" ? settings.speechRate : profile.baseRate;
  let pitch = autoMode ? profile.basePitch : typeof settings.speechPitch === "number" ? settings.speechPitch : profile.basePitch;
  let fallbackTuningActive = false;

  if (!hasNativeGenderVoice) {
    if (gender === "male") {
      pitch = profileId === "alex" ? 0.72 : 0.78;
      baseRate = Math.min(baseRate, 0.94);
    } else {
      pitch = 1.06;
      baseRate = 1.0;
    }
    fallbackTuningActive = true;
  }

  const moodDelta = autoMode && spokenTextSample ? detectSpeechMoodDelta(spokenTextSample) : { pitchDelta: 0, rateDelta: 0 };
  const rawPitchFinal = pitch + moodDelta.pitchDelta + preset.pitchDelta;
  const rawRateFinal = (baseRate + moodDelta.rateDelta) * speed * preset.rateMult;

  const finalPitch = Math.max(0.6, Math.min(1.35, Number(rawPitchFinal.toFixed(2))));
  const rate = Math.max(0.75, Math.min(1.4, Number(rawRateFinal.toFixed(2))));

  return {
    voice: chosen,
    lang: chosen?.lang || (language === "English" ? "en-US" : "hi-IN"),
    rate,
    pitch: finalPitch,
    hasNativeGenderVoice,
    fallbackTuningActive,
  };
}

// Module-level references prevent Android Chrome GC from cutting off speech mid-sentence
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeSpeakTimer: number | null = null;
let activeKeepAliveTimer: number | null = null;
let speakToken = 0;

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
  activeUtterance = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors on restricted browsers
    }
  }
}

export function speakWithStudioVoice(params: {
  text: string;
  settings: StudioSettings;
  language?: StudioLanguage;
  volume?: number;
  speedMultiplier?: number;
  voiceEffect?: VoiceEffectId;
  onStart?: () => void;
  onBoundary?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): void {
  const {
    text,
    settings,
    language = settings.language,
    volume = 1,
    speedMultiplier = 1,
    voiceEffect = loadVoiceEffect(),
    onStart,
    onBoundary,
    onEnd,
    onError,
  } = params;

  const spokenText = cleanTextForSpeech(text);
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !spokenText) {
    if (onEnd) onEnd();
    return;
  }

  const synth = window.speechSynthesis;
  const myToken = ++speakToken;
  clearTimers();
  activeUtterance = null;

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
      if (onEnd) onEnd();
    };
    utterance.onerror = () => {
      if (myToken !== speakToken) return;
      clearTimers();
      activeUtterance = null;
      if (onError) onError();
    };

    activeUtterance = utterance;

    try {
      if (synth.paused) {
        synth.resume();
      }
    } catch {
      // ignore
    }

    try {
      synth.speak(utterance);
      // Android Chrome keep-alive: nudge paused queue cleanly on long replies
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
      if (onError) onError();
    }
  };

  // Short delay after cancel() prevents Android Chrome from dropping the new utterance
  activeSpeakTimer = window.setTimeout(() => {
    void beginPlayback();
  }, 60);
}
