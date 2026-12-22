import {
  AssistantAction,
  ChatAttachment,
  ChatModelId,
  ChatPersonaId,
  CodeLanguageId,
  CodeStudioResult,
  CompanionMood,
  CreatorToolMode,
  CreatorToolResult,
  FaceLockProfile,
  LyricsMood,
  MemoryVaultData,
  MetadataResult,
  PhotoQuality,
  PhotoStylePreset,
  QuizQuestion,
  RememberMeProfile,
  ReplyLengthMode,
  Scene4DItem,
  Scene4DSubtitle,
  SearchSource,
  StoryTurn,
  StudioLanguage,
  VeoStoryboard,
  VideoPackage,
  YouTubeChannelStats,
  YouTubeSeoResult,
  YouTubeVideoItem,
} from "../types/studio";
import { loadMemoryVaultSync } from "./memoryVault";

const VERCEL_GEMINI_ENDPOINT = "/api/gemini";

function safeParseJson<T>(raw: string): T | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function buildCompactVaultPayload(vault?: MemoryVaultData) {
  const resolved = vault || loadMemoryVaultSync();
  return {
    customInstruction: resolved.customInstruction,
    facts: resolved.facts.slice(0, 80).map((f) => ({
      text: f.text,
      category: f.category,
    })),
    chatHistory: resolved.chatHistory.slice(-24).map((m) => ({
      role: m.role,
      text: m.text.slice(0, 650),
    })),
  };
}

async function callServerGemini<T>(payload: Record<string, unknown>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(VERCEL_GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`Network Error (${VERCEL_GEMINI_ENDPOINT}): ${detail}`);
  }

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  const rawText = await response.text();
  if (rawText.trimStart().startsWith("<") || (contentType.includes("text/html") && !contentType.includes("json"))) {
    const titleMatch = rawText.match(/<title[^>]*>([^<]+)<\/title>/i);
    const titleHint = titleMatch ? ` — ${titleMatch[1].trim()}` : "";
    throw new Error(
      `HTTP ${response.status}: Backend route ${urlHint(VERCEL_GEMINI_ENDPOINT)} HTML लौटा रहा है${titleHint}। कृपया Netlify functions और redirects जांचें।`
    );
  }

  const parsed = safeParseJson<T & { error?: string; details?: string }>(rawText);
  if (!parsed) {
    const snippet = rawText.trim().slice(0, 140) || "Empty response body";
    throw new Error(`HTTP ${response.status}: सर्वर से मान्य JSON नहीं मिला (${snippet})।`);
  }

  if (!response.ok) {
    const backendMsg = parsed.error || parsed.details || rawText.trim().slice(0, 200) || "Request failed";
    let hint = "";
    if (/GEMINI_API_KEY|API_KEY|missing.*key|not configured/i.test(backendMsg)) {
      hint = " (कारण: सर्वर पर API key सेट नहीं है — कृपया पर्यावरण वेरिएबल जांचें)";
    } else if (/quota|429|rate limit|RESOURCE_EXHAUSTED/i.test(backendMsg)) {
      hint = " (कारण: API कोटा सीमा पूरी हुई — थोड़ी देर बाद दोबारा कोशिश करें)";
    }
    const prefixed = /^HTTP\s+\d{3}/i.test(backendMsg)
      ? `${backendMsg}${hint}`
      : `HTTP ${response.status}: ${backendMsg}${hint}`;
    throw new Error(prefixed);
  }

  return parsed;
}

function urlHint(path: string): string {
  return path;
}

export interface AssistantDirectReply {
  reply: string;
  expression: CompanionMood;
  action: AssistantAction;
  ideas: string[];
  rememberedFact?: string;
  modelUsed?: string;
  fallbackNotice?: string;
  truncated?: boolean;
  sources?: SearchSource[];
  webSearchUsed?: boolean;
}

export async function askFutureVerseAssistant(params: {
  message: string;
  language: StudioLanguage;
  channelName: string;
  niche: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  memoryVault?: MemoryVaultData;
  modelId?: ChatModelId;
  attachment?: ChatAttachment;
  persona?: ChatPersonaId;
  replyLength?: ReplyLengthMode;
  tone?: "short" | "medium" | "detailed";
  webSearch?: boolean;
  localDateTime?: string;
  continueFrom?: string;
  documentText?: string;
  documentName?: string;
  customSystemInstruction?: string;
  rememberMe?: RememberMeProfile;
}): Promise<AssistantDirectReply> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  return callServerGemini<AssistantDirectReply>({
    task: "assistant",
    message: params.message,
    language: params.language,
    channelName: params.channelName,
    niche: params.niche,
    history: params.history,
    memoryVault: memoryPayload,
    modelId: params.modelId || "gemini",
    persona: params.persona || "default",
    replyLength: params.replyLength || "normal",
    tone: params.tone,
    webSearch: params.webSearch,
    localDateTime: params.localDateTime || new Date().toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" }),
    continueFrom: params.continueFrom,
    documentText: params.documentText,
    documentName: params.documentName,
    customSystemInstruction: params.customSystemInstruction || "",
    rememberMe: params.rememberMe,
    attachment: params.attachment
      ? {
          name: params.attachment.name,
          mimeType: params.attachment.mimeType,
          dataBase64: params.attachment.dataBase64,
        }
      : undefined,
  });
}

export async function generateMetadataDirect(params: {
  topic: string;
  language: StudioLanguage;
  format: "short" | "long";
  tone: string;
  channelName: string;
  memoryVault?: MemoryVaultData;
}): Promise<MetadataResult> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  const data = await callServerGemini<
    Omit<MetadataResult, "topic" | "language" | "format" | "tone">
  >({
    task: "metadata",
    topic: params.topic,
    language: params.language,
    format: params.format,
    tone: params.tone,
    channelName: params.channelName,
    memoryVault: memoryPayload,
  });

  return {
    topic: params.topic.trim(),
    language: params.language,
    format: params.format,
    tone: params.tone,
    titles: Array.isArray(data.titles) ? data.titles : [],
    description: data.description || "",
    tags: Array.isArray(data.tags) ? data.tags : [],
    script: data.script || { totalDuration: "60 सेकंड", pacingNote: "", scenes: [] },
    thumbnailHooks: Array.isArray(data.thumbnailHooks) ? data.thumbnailHooks : [],
  };
}

interface Scene4DRawResponse {
  titleHi: string;
  storyBeatHi: string;
  hindiVoiceover: string;
  cameraMoveHi: string;
  promptPart1: string;
  promptPart2: string;
  subtitles: Scene4DSubtitle[];
  backdropId: string;
  accentColor: string;
}

export async function generateScene4DDirect(params: {
  mode: "new" | "extend";
  storyIdea: string;
  sceneNumber: number;
  faceLock: FaceLockProfile;
  previousScene?: Scene4DItem;
  channelName: string;
  memoryVault?: MemoryVaultData;
}): Promise<Scene4DItem> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  const data = await callServerGemini<Scene4DRawResponse>({
    task: "scene4d",
    mode: params.mode,
    storyIdea: params.storyIdea,
    sceneNumber: params.sceneNumber,
    faceLock: {
      characterName: params.faceLock.characterName,
      faceDetails: params.faceLock.faceDetails,
      outfit: params.faceLock.outfit,
      style3D: params.faceLock.style3D,
      setting: params.faceLock.setting,
      framing: params.faceLock.framing,
    },
    previousScene: params.previousScene
      ? {
          sceneNumber: params.previousScene.sceneNumber,
          titleHi: params.previousScene.titleHi,
          storyBeatHi: params.previousScene.storyBeatHi,
          promptPart2: params.previousScene.promptPart2,
          hindiVoiceover: params.previousScene.hindiVoiceover,
        }
      : undefined,
    channelName: params.channelName,
    memoryVault: memoryPayload,
  });

  const fallbackSubs: Scene4DSubtitle[] = [
    { startSec: 0, endSec: 5, text: data.titleHi || "नया 3D/4D दृश्य" },
    { startSec: 5, endSec: 12, text: data.storyBeatHi || "कहानी आगे बढ़ती है..." },
    { startSec: 12, endSec: 20, text: data.hindiVoiceover || "" },
  ];

  const validSubs =
    Array.isArray(data.subtitles) && data.subtitles.length > 0
      ? data.subtitles.map((s, idx) => ({
          startSec: typeof s.startSec === "number" ? s.startSec : idx * 5,
          endSec: typeof s.endSec === "number" ? s.endSec : (idx + 1) * 5,
          text: String(s.text || ""),
        }))
      : fallbackSubs;

  return {
    id: `scene4d-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sceneNumber: params.sceneNumber,
    titleHi: data.titleHi || `सीन ${params.sceneNumber}`,
    storyBeatHi: data.storyBeatHi || "",
    hindiVoiceover: data.hindiVoiceover || "",
    cameraMoveHi: data.cameraMoveHi || "स्मूथ 3D पैरेलैक्स मोशन",
    promptPart1: data.promptPart1 || "",
    promptPart2: data.promptPart2 || "",
    subtitles: validSubs,
    backdropId: data.backdropId || "crimson-beam",
    accentColor: /^#[0-9a-f]{6}$/i.test(data.accentColor || "") ? data.accentColor : "#EF4444",
    durationSec: 20,
    customImageUrl: params.faceLock.referenceImageUrl,
  };
}

export interface VideoPackageDirectReply {
  reply: string;
  expression: CompanionMood;
  rememberedFact?: string;
  videoPackage: VideoPackage;
}

export async function generateVideoPackageDirect(params: {
  message: string;
  language: StudioLanguage;
  channelName: string;
  niche: string;
  defaultAspect: "9:16" | "16:9";
  history: Array<{ role: "user" | "assistant"; text: string }>;
  memoryVault?: MemoryVaultData;
}): Promise<VideoPackageDirectReply> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  return callServerGemini<VideoPackageDirectReply>({
    task: "video_package",
    message: params.message,
    language: params.language,
    channelName: params.channelName,
    niche: params.niche,
    defaultAspect: params.defaultAspect,
    history: params.history,
    memoryVault: memoryPayload,
  });
}

export interface GeneratedPhotoResponse {
  imageUrl: string;
  mimeType: string;
  enhancedPrompt?: string;
  quality: PhotoQuality;
  aspectRatio: "16:9" | "9:16" | "1:1";
}

export async function generatePhotoDirect(params: {
  prompt: string;
  quality: PhotoQuality;
  aspectRatio: "16:9" | "9:16" | "1:1";
  cinematicLook?: boolean;
  stylePreset?: PhotoStylePreset;
}): Promise<GeneratedPhotoResponse> {
  return callServerGemini<GeneratedPhotoResponse>({
    task: "image",
    prompt: params.prompt,
    quality: params.quality,
    aspectRatio: params.aspectRatio,
    cinematicLook: params.cinematicLook ?? true,
    stylePreset: params.stylePreset || "hollywood",
  });
}

export async function generateYouTubeSeoDirect(params: {
  topic: string;
  language: StudioLanguage;
  format: "short" | "long";
  channelName: string;
  memoryVault?: MemoryVaultData;
}): Promise<YouTubeSeoResult> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  const data = await callServerGemini<{
    titles?: string[];
    description?: string;
    tags?: string[];
    hashtags?: string[];
  }>({
    task: "youtube_seo",
    topic: params.topic,
    language: params.language,
    format: params.format,
    channelName: params.channelName,
    memoryVault: memoryPayload,
  });
  return {
    topic: params.topic.trim(),
    language: params.language,
    format: params.format,
    titles: Array.isArray(data.titles) ? data.titles : [],
    description: data.description || "",
    tags: Array.isArray(data.tags) ? data.tags : [],
    hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
  };
}

export async function generateSceneBlueprintDirect(params: {
  topic: string;
  mode: "3d" | "4d";
  durationSec?: number;
  channelName: string;
  memoryVault?: MemoryVaultData;
}): Promise<import("../types/studio").SceneBlueprint> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  return callServerGemini<import("../types/studio").SceneBlueprint>({
    task: "scene_blueprint",
    topic: params.topic,
    mode: params.mode,
    durationSec: params.durationSec || 20,
    channelName: params.channelName,
    memoryVault: memoryPayload,
  });
}

export async function verifyDeveloperPasscode(passcode: string): Promise<{ ok: boolean }> {
  return callServerGemini<{ ok: boolean }>({
    task: "verify_dev",
    passcode,
  });
}

export async function generateCodeStudioDirect(params: {
  prompt: string;
  language: CodeLanguageId;
  existingCode?: string;
  existingFilename?: string;
  existingLanguage?: string;
  memoryVault?: MemoryVaultData;
}): Promise<CodeStudioResult> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  const data = await callServerGemini<Partial<CodeStudioResult>>({
    task: "code_studio",
    prompt: params.prompt,
    language: params.language,
    existingCode: params.existingCode || "",
    existingFilename: params.existingFilename || "",
    existingLanguage: params.existingLanguage || "",
    memoryVault: memoryPayload,
  });

  const resolvedLang =
    data.language && data.language !== ("auto" as unknown) ? data.language : "html";

  return {
    title: data.title || "Generated Project",
    summary: data.summary || "Code ready hai.",
    language: resolvedLang,
    filename: data.filename || (resolvedLang === "html" ? "index.html" : `app.${resolvedLang === "python" ? "py" : resolvedLang === "javascript" ? "js" : resolvedLang === "typescript" ? "ts" : resolvedLang === "react" ? "tsx" : resolvedLang}`),
    code: typeof data.code === "string" ? data.code : "",
    previewable: Boolean(data.previewable ?? (resolvedLang === "html" || resolvedLang === "css" || resolvedLang === "javascript")),
  };
}

async function callJsonEndpoint<T>(url: string, body: Record<string, unknown>): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error(`Network Error (${url}): ${err instanceof Error ? err.message : String(err)}`);
  }
  const rawText = await resp.text();
  if (rawText.trimStart().startsWith("<")) {
    throw new Error(`HTTP ${resp.status}: Backend route ${url} returned HTML instead of JSON.`);
  }
  const parsed = safeParseJson<T & { error?: string; setupGuide?: string; missingKey?: boolean }>(rawText);
  if (!parsed) {
    throw new Error(`HTTP ${resp.status}: Invalid JSON from ${url}`);
  }
  if (!resp.ok) {
    const err = new Error(parsed.error || `HTTP ${resp.status}`) as Error & {
      setupGuide?: string;
      missingKey?: boolean;
    };
    err.setupGuide = parsed.setupGuide;
    err.missingKey = parsed.missingKey;
    throw err;
  }
  return parsed;
}

export async function callOpenRouterDirect(params: {
  prompt: string;
  systemPrompt?: string;
}): Promise<{ reply: string; modelUsed: string; truncated?: boolean }> {
  const messages = [];
  if (params.systemPrompt) {
    messages.push({ role: "system", content: params.systemPrompt });
  }
  messages.push({ role: "user", content: params.prompt });
  return callJsonEndpoint("/api/openrouter", { messages });
}

export async function callYouTubeChecker(params: {
  mode: "channel" | "trending" | "search";
  query?: string;
  regionCode?: string;
}): Promise<{
  mode: "channel" | "trending" | "search";
  channel?: YouTubeChannelStats;
  videos?: YouTubeVideoItem[];
  regionCode?: string;
  query?: string;
}> {
  return callJsonEndpoint("/api/youtube", params);
}

export async function generateVeoVideoOrStoryboard(params: {
  prompt: string;
  style?: string;
  aspectRatio?: "16:9" | "9:16";
  forceStoryboard?: boolean;
}): Promise<{
  mode: "video" | "storyboard";
  videoUrl?: string;
  modelUsed?: string;
  veoNotice?: string;
  aspectRatio?: string;
  storyboard?: VeoStoryboard;
}> {
  return callJsonEndpoint("/api/video", params);
}

export async function generateCreatorToolContent(params: {
  mode: CreatorToolMode;
  topic: string;
  format?: "short" | "long";
  mood?: LyricsMood;
  language?: StudioLanguage;
}): Promise<CreatorToolResult> {
  return callServerGemini<CreatorToolResult>({
    task: "creator_tool",
    ...params,
  });
}

export async function generateQuizQuestions(params: {
  topic: string;
  level?: "easy" | "medium" | "hard";
  language?: StudioLanguage;
}): Promise<{ topic: string; questions: QuizQuestion[] }> {
  return callServerGemini<{ topic: string; questions: QuizQuestion[] }>({
    task: "quiz",
    ...params,
  });
}

export async function generateStoryTurn(params: {
  genre: string;
  history: Array<{ turn: number; text: string; choice?: string }>;
  choice?: string;
  turnNumber: number;
  language?: StudioLanguage;
}): Promise<StoryTurn> {
  return callServerGemini<StoryTurn>({
    task: "story_game",
    ...params,
  });
}
