import { Scene4DItem, VideoPackage } from "../types/studio";
import { buildTimedSubtitles } from "./subtitleUtils";

const GREETING_PATTERNS = [
  /^(hi+|hlo+|hello+|hey+|helo+|yo+|sup+|namaste|namaskar|pranam|salaam|salam|assalam|good\s+(morning|afternoon|evening|night)|gm|gn)[\s!.,?]*$/i,
  /^(hi+|hlo+|hello+|hey+|namaste|namaskar|bhai|bro|dost|yaar)[\s,]+(bhai|bro|dost|yaar|ji|sir|future\s*verse|ai|kaise\s*ho|kya\s*haal|kya\s*hal|sab\s*theek|how\s+are\s+you)[\s!.,?]*$/i,
  /^(kaise\s*ho|kya\s*haal|kya\s*hal|kya\s*chal\s*raha|how\s+are\s+you|who\s+are\s+you|tum\s+kaun\s+ho|apna\s+intro|नमस्ते|नमस्कार|हेलो|हाय|कैसे\s*हो|क्या\s*हाल|भाई)[\s!.,?]*$/i,
];

const VIDEO_MEDIA_KEYWORDS = [
  "video",
  "videos",
  "clip",
  "clips",
  "scene",
  "scenes",
  "animation",
  "animate",
  "3d scene",
  "4d scene",
  "3d video",
  "4d video",
  "reel",
  "reels",
  "shorts",
  "short video",
  "youtube short",
  "वीडियो",
  "क्लिप",
  "सीन",
  "एनीमेशन",
  "एनिमेशन",
  "रील",
  "रील्स",
  "शॉर्ट्स",
  "शॉर्ट वीडियो",
];

const EXPLICIT_VIDEO_VERBS = [
  "banao",
  "banana",
  "banado",
  "bana do",
  "create",
  "make",
  "generate",
  "render",
  "build",
  "script",
  "prompt",
  "बनाओ",
  "बनाना",
  "बना दो",
  "बनाएं",
  "बनाएँ",
  "तैयार करो",
];

const PHOTO_KEYWORDS = [
  "photo",
  "image",
  "picture",
  "pic",
  "wallpaper",
  "4k photo",
  "3k photo",
  "2d art",
  "anime art",
  "illustration",
  "फोटो",
  "इमेज",
  "तस्वीर",
  "चित्र",
  "वॉलपेपर",
];

const NAVIGATION_ONLY_PHRASES = [
  "video maker kholo",
  "open video maker",
  "वीडियो मेकर खोलो",
  "3d studio kholo",
  "4d studio kholo",
  "3d स्टूडियो खोलो",
  "4d स्टूडियो खोलो",
  "20 सेकंड सीन बिल्डर खोलो",
  "photo generator kholo",
  "open photo generator",
  "फोटो जनरेटर खोलो",
];

/**
 * Returns true for casual greetings so they NEVER trigger Video/Photo creation mode.
 */
export function isCasualGreeting(rawMessage: string): boolean {
  const clean = rawMessage.trim();
  if (!clean || clean.length > 60) return false;
  if (VIDEO_MEDIA_KEYWORDS.some((kw) => clean.toLowerCase().includes(kw))) return false;
  if (PHOTO_KEYWORDS.some((kw) => clean.toLowerCase().includes(kw))) return false;
  return GREETING_PATTERNS.some((re) => re.test(clean));
}

/**
 * Detects explicit requests to generate/create a photo/image.
 */
export function detectPhotoIntent(rawMessage: string): boolean {
  const msg = rawMessage.trim().toLowerCase();
  if (!msg || isCasualGreeting(msg)) return false;
  if (NAVIGATION_ONLY_PHRASES.some((p) => msg.includes(p)) && msg.length < 70) return false;
  if (msg.includes("thumbnail") || msg.includes("थंबनेल")) return false;
  const hasPhoto = PHOTO_KEYWORDS.some((kw) => msg.includes(kw));
  const hasVerb = EXPLICIT_VIDEO_VERBS.some((v) => msg.includes(v));
  return hasPhoto && hasVerb;
}

/**
 * Detects whether a user chat message should trigger Video Creation Mode.
 * Smartly ignores casual greetings and general Q&A questions.
 */
export function detectVideoIntent(rawMessage: string): boolean {
  const msg = rawMessage.trim().toLowerCase();
  if (!msg) return false;

  // Greetings NEVER trigger video mode
  if (isCasualGreeting(msg)) return false;

  // Keep pure navigation commands routing to open_tab
  if (NAVIGATION_ONLY_PHRASES.some((phrase) => msg.includes(phrase)) && msg.length < 70) {
    return false;
  }

  // Memory commands stay in normal chat
  if (msg.startsWith("याद रखो") || msg.startsWith("yaad rakho") || msg.startsWith("remember ")) {
    return false;
  }

  // Explicit photo requests go to Photo Generator, not video mode
  if (detectPhotoIntent(msg)) return false;

  // Pure knowledge questions ("what is...", "kya hota hai...", "explain...") stay in normal Q&A
  const isGeneralQuestion =
    /^(what|why|when|where|who|how|explain|define|solve|translate|write code|calculate)\b/i.test(msg) &&
    !msg.includes("video bana") &&
    !msg.includes("create video") &&
    !msg.includes("make video") &&
    !msg.includes("3d scene") &&
    !msg.includes("4d scene");
  if (isGeneralQuestion) return false;

  const hasVideoWord = VIDEO_MEDIA_KEYWORDS.some((kw) => msg.includes(kw));
  if (!hasVideoWord) return false;

  // Exclude strict title/SEO-only requests
  const isStrictTitleOnly =
    (msg.includes("टाइटल") || msg.includes("title")) &&
    !msg.includes("scene") &&
    !msg.includes("सीन") &&
    !msg.includes("clip") &&
    !msg.includes("animation") &&
    !msg.includes("वीडियो बनाना") &&
    !msg.includes("video banana") &&
    !msg.includes("video banao");
  if (isStrictTitleOnly) return false;

  // Must either contain an explicit creation verb or ask for 3D/4D scene/video/reel/shorts
  const hasExplicitAction =
    EXPLICIT_VIDEO_VERBS.some((v) => msg.includes(v)) ||
    msg.includes("3d") ||
    msg.includes("4d") ||
    msg.includes("scene") ||
    msg.includes("सीन") ||
    msg.includes("reel") ||
    msg.includes("shorts") ||
    msg.includes("animation") ||
    msg.includes("एनिमेशन");

  return hasExplicitAction;
}

const BACKDROP_CYCLE = [
  "crimson-beam",
  "slate-cobalt",
  "stage-spotlight",
  "obsidian-amber",
  "emerald-studio",
  "creator-desk",
];

const ACCENT_CYCLE = ["#22D3EE", "#A855F7", "#38BDF8", "#F59E0B", "#10B981"];

export function videoPackageTo4DScenes(pkg: VideoPackage): Scene4DItem[] {
  const sourceScenes =
    Array.isArray(pkg.scenes) && pkg.scenes.length > 0
      ? pkg.scenes
      : [
          {
            sceneNumber: 1,
            titleHi: pkg.title || "नया वीडियो सीन",
            durationSec: 20,
            cameraAngle: "Medium close-up cinematic shot, 35mm lens",
            lighting: "Dramatic neon cyan and purple rim lighting",
            visualPrompt: `${pkg.title}. ${pkg.hook}`,
            narrationHi: pkg.hindiVoiceoverScript || pkg.hook,
          },
        ];

  return sourceScenes.map((sc, idx) => {
    const narration = (sc.narrationHi || pkg.hook || "").trim();
    const timedSubs = buildTimedSubtitles(narration || sc.titleHi || `सीन ${idx + 1}`, 20, 4);
    const basePrompt = `${sc.visualPrompt}. Camera angle: ${sc.cameraAngle}. Lighting: ${sc.lighting}. Consistent locked face, outfit, and world aesthetic.`;

    return {
      id: `auto4d-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      sceneNumber: idx + 1,
      titleHi: sc.titleHi || `सीन ${idx + 1}`,
      storyBeatHi: sc.narrationHi || `${pkg.title} — दृश्य ${idx + 1}`,
      hindiVoiceover: narration || pkg.hindiVoiceoverScript || "",
      cameraMoveHi: sc.cameraAngle || "स्मूथ सिनेमैटिक मोशन",
      promptPart1: `[0–10s Opening] ${basePrompt}`,
      promptPart2: `[10–20s Seamless Continuation] Continuing exact frame, pose, and camera momentum from Part 1: ${basePrompt}`,
      subtitles: timedSubs,
      backdropId: BACKDROP_CYCLE[idx % BACKDROP_CYCLE.length],
      accentColor: ACCENT_CYCLE[idx % ACCENT_CYCLE.length],
      durationSec: 20,
      visualMode: "4d",
    };
  });
}
