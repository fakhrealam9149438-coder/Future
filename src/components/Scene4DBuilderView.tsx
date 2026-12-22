import React, { useState } from "react";
import {
  Box,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Film,
  History,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from "lucide-react";
import {
  FaceLockProfile,
  HistoryItem,
  MemoryVaultData,
  Scene3DStyle,
  Scene4DFxState,
  Scene4DItem,
  SceneVisualMode,
  SceneVisualTheme,
  StudioSettings,
  VeoStoryboard,
} from "../types/studio";
import { MusicPresetId } from "../utils/audioMixer";
import { incrementUserStat } from "../utils/badgesStore";
import {
  generateScene4DDirect,
  generateSceneBlueprintDirect,
  generateVeoVideoOrStoryboard,
} from "../utils/geminiClient";
import { speakWithStudioVoice } from "../utils/hindiVoice";
import { detectVisualTheme, VISUAL_THEMES } from "../utils/scene4dVisualEngine";
import { buildTimedSubtitles } from "../utils/subtitleUtils";
import {
  canConsumeQuota,
  consumeQuota,
  DAILY_LIMITS,
  LIMIT_REACHED_MESSAGE,
  useDailyUsage,
} from "../utils/usageLimits";
import { Scene4DCanvasPreview } from "./Scene4DCanvasPreview";

interface Scene4DBuilderViewProps {
  settings: StudioSettings;
  memoryVault: MemoryVaultData;
  faceLock: FaceLockProfile;
  scenes: Scene4DItem[];
  fx: Scene4DFxState;
  onChangeFaceLock: (next: FaceLockProfile) => void;
  onChangeScenes: (next: Scene4DItem[]) => void;
  onChangeVoiceName: (voiceName: string) => void;
  onToggleFx: (key: keyof Scene4DFxState) => void;
  onVideoRendered: (blobUrl: string, filename: string) => void;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
}

const STYLE_3D_OPTIONS: Scene3DStyle[] = [
  "Cyberpunk 3D Neon",
  "Unreal Engine 5 Hyper-Real",
  "Pixar 3D Cinematic",
  "Anime 3D Stylized",
];

const SAMPLE_IDEAS = [
  "भविष्य की 3D नियॉन सिटी में रात की बारिश और उड़ती कारें",
  "अंतरिक्ष गैलेक्सी में चमकता ग्रह और 4D स्टार वार्प",
  "फ्यूचर AI लैब में घूमता हुआ होलोग्राफिक एनर्जी कोर",
  "ज्वालामुखी की आग और चिंगारियों के बीच धमाकेदार एक्शन",
  "समुद्री तूफ़ान में बिजली और ऊँची उठती 3D लहरें",
  "हिमालय के पहाड़ों पर सुबह की सुनहरी किरणें और कोहरा",
];

const VALID_THEMES: SceneVisualTheme[] = [
  "cyber-city",
  "space-galaxy",
  "ai-lab",
  "fire-action",
  "ocean-storm",
  "nature-temple",
  "neon-cinematic",
];

const VALID_MUSIC: MusicPresetId[] = ["cinematic", "cyber", "lofi", "suspense", "upbeat", "none"];

export const Scene4DBuilderView: React.FC<Scene4DBuilderViewProps> = ({
  settings,
  memoryVault,
  faceLock,
  scenes,
  fx,
  onChangeFaceLock,
  onChangeScenes,
  onChangeVoiceName,
  onToggleFx,
  onVideoRendered,
  onSaveHistory,
}) => {
  const [storyIdea, setStoryIdea] = useState("");
  const [visualMode, setVisualMode] = useState<SceneVisualMode>("4d");
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [activePanel, setActivePanel] = useState<"timeline" | "facelock">("timeline");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAutoCreating, setIsAutoCreating] = useState(false);
  const [extendingSceneId, setExtendingSceneId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);
  const [recommendedMusic, setRecommendedMusic] = useState<MusicPresetId | undefined>(undefined);
  const [lastTopicUsed, setLastTopicUsed] = useState<string>("");
  const { remainingVideo, isDevMode } = useDailyUsage();

  // Veo API + Pro 3D Storyboard Director State
  const [veoPrompt, setVeoPrompt] = useState("");
  const [veoStyle, setVeoStyle] = useState("Sheru Bhai / Cinematic 3D Storytelling");
  const [veoAspect, setVeoAspect] = useState<"16:9" | "9:16">("9:16");
  const [veoLoading, setVeoLoading] = useState(false);
  const [veoError, setVeoError] = useState("");
  const [veoNotice, setVeoNotice] = useState("");
  const [veoVideoUrl, setVeoVideoUrl] = useState("");
  const [veoStoryboard, setVeoStoryboard] = useState<VeoStoryboard | null>(null);
  const [storyboardHistory, setStoryboardHistory] = useState<
    Array<{ id: string; createdAt: string; storyboard: VeoStoryboard }>
  >(() => {
    try {
      const raw = localStorage.getItem("fv_storyboard_history_v4");
      return raw ? (JSON.parse(raw) as Array<{ id: string; createdAt: string; storyboard: VeoStoryboard }>) : [];
    } catch {
      return [];
    }
  });

  const saveStoryboardToHistory = (sb: VeoStoryboard) => {
    setStoryboardHistory((prev) => {
      const next = [{ id: `sb-${Date.now()}`, createdAt: new Date().toISOString(), storyboard: sb }, ...prev].slice(0, 12);
      try {
        localStorage.setItem("fv_storyboard_history_v4", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleRunVeoDirector = async (forceStoryboard = false) => {
    const clean = (veoPrompt || storyIdea).trim();
    if (!clean || veoLoading) {
      if (!clean) setVeoError("Kripya video/storyboard ke liye prompt likhein.");
      return;
    }
    setVeoLoading(true);
    setVeoError("");
    setVeoNotice("");
    setVeoVideoUrl("");
    setVeoStoryboard(null);
    try {
      const res = await generateVeoVideoOrStoryboard({
        prompt: clean,
        style: veoStyle,
        aspectRatio: veoAspect,
        forceStoryboard,
      });
      if (res.mode === "video" && res.videoUrl) {
        setVeoVideoUrl(res.videoUrl);
        incrementUserStat("totalVideos", 1);
      } else if (res.storyboard) {
        setVeoStoryboard(res.storyboard);
        saveStoryboardToHistory(res.storyboard);
        if (res.veoNotice) setVeoNotice(res.veoNotice);
        incrementUserStat("totalVideos", 1);
      }
    } catch (err) {
      setVeoError(err instanceof Error ? err.message : "Veo video generation failed.");
    } finally {
      setVeoLoading(false);
    }
  };

  const safeIndex = Math.min(Math.max(0, activeSceneIndex), Math.max(0, scenes.length - 1));
  const activeScene = scenes[safeIndex];

  const copyPrompt = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      setErrorMsg("क्लिपबोर्ड कॉपी की अनुमति नहीं है।");
    }
  };

  const handleFacePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangeFaceLock({ ...faceLock, referenceImageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const buildInstantSceneFromPrompt = (promptText: string, mode: SceneVisualMode): Scene4DItem => {
    const themeId = detectVisualTheme(promptText);
    const themeMeta = VISUAL_THEMES[themeId];
    const sceneNumber = scenes.length + 1;
    const words = promptText.trim();
    const shortTitle = words.length > 42 ? `${words.slice(0, 42)}...` : words;
    const detailed = `${faceLock.style3D} ${mode.toUpperCase()} cinematic scene: ${words}. Volumetric lighting, atmospheric depth parallax, dynamic camera movement, smooth particle trails.`;

    return {
      id: `scene-${Date.now()}-${sceneNumber}`,
      sceneNumber,
      titleHi: shortTitle,
      storyBeatHi: words,
      hindiVoiceover: words,
      cameraMoveHi:
        mode === "4d"
          ? "4D हाइपरस्पेस डॉली, वॉल्यूमेट्रिक लाइट स्वीप व डेप्थ पैरेलैक्स"
          : "स्मूथ 3D ऑर्बिट कैमरा पैन व वॉल्यूमेट्रिक ज़ूम",
      promptPart1: `${detailed} (Part 1: 0-10s). Consistent character ${faceLock.characterName} (${faceLock.faceDetails}), outfit: ${faceLock.outfit}.`,
      promptPart2: `${faceLock.style3D} ${mode.toUpperCase()} scene (10-20s seamless continuation): ${words}. Exact same character ${faceLock.characterName}, identical outfit and rim lighting.`,
      detailedPrompt: detailed,
      subtitles: buildTimedSubtitles(words, 20),
      backdropId: "crimson-beam",
      accentColor: themeMeta.primaryHex,
      durationSec: 20,
      visualMode: mode,
      visualTheme: themeId,
    };
  };

  // #6 Auto-Create Animated 3D/4D Scene (AI Blueprint -> Immediate Live Canvas Playback)
  const handleAutoCreateScene = async (forceTopic?: string, modeOverride?: SceneVisualMode) => {
    if (isAutoCreating || extendingSceneId) return;
    if (!canConsumeQuota("video")) {
      setErrorMsg(LIMIT_REACHED_MESSAGE);
      return;
    }
    const mode = modeOverride ?? visualMode;
    const rawTopic = (forceTopic ?? storyIdea).trim();
    setErrorMsg("");
    setIsAutoCreating(true);
    setVisualMode(mode);

    try {
      consumeQuota("video");
      const bp = await generateSceneBlueprintDirect({
        topic: rawTopic,
        mode,
        durationSec: 20,
        channelName: settings.channelName,
        memoryVault,
      });

      const resolvedTheme: SceneVisualTheme = VALID_THEMES.includes(bp.scene_theme as SceneVisualTheme)
        ? (bp.scene_theme as SceneVisualTheme)
        : detectVisualTheme(`${bp.title_hi} ${bp.detailed_prompt}`);

      const themeMeta = VISUAL_THEMES[resolvedTheme];
      const voText = bp.hindi_voiceover || bp.title_hi || "भविष्य की दुनिया का शानदार लाइव 3D दृश्य!";
      const timedSubs =
        Array.isArray(bp.subtitles) && bp.subtitles.length > 0
          ? bp.subtitles.map((s) => ({
              startSec: Number(s.startSec) || 0,
              endSec: Number(s.endSec) || 5,
              text: String(s.text || ""),
            }))
          : buildTimedSubtitles(voText, 20);

      const isHex = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
      const blueprintColors =
        isHex(bp.sky_top) && isHex(bp.primary_color)
          ? {
              skyTop: bp.sky_top,
              skyMid: isHex(bp.sky_mid) ? bp.sky_mid : bp.sky_top,
              skyBottom: isHex(bp.sky_bottom) ? bp.sky_bottom : "#04060D",
              primaryHex: bp.primary_color,
              secondaryHex: isHex(bp.secondary_color) ? bp.secondary_color : themeMeta.secondaryHex,
            }
          : undefined;

      const newScene: Scene4DItem = {
        id: `bp-scene-${Date.now()}`,
        sceneNumber: 1,
        titleHi: bp.title_hi || rawTopic || `${mode.toUpperCase()} लाइव सीन`,
        storyBeatHi: bp.detailed_prompt || voText,
        hindiVoiceover: voText,
        cameraMoveHi: bp.camera_motion || (mode === "4d" ? "4D इमर्सिव डॉली पैरेलैक्स" : "स्मूथ 3D ऑर्बिट"),
        promptPart1: `${bp.detailed_prompt} | Style: ${bp.lighting_style} | Camera: ${bp.camera_motion}`,
        promptPart2: `Continuation (10-20s): ${bp.detailed_prompt} | Same character ${faceLock.characterName}, dramatic ${mode.toUpperCase()} motion.`,
        detailedPrompt: bp.detailed_prompt,
        blueprintColors,
        subtitles: timedSubs,
        backdropId: "crimson-beam",
        accentColor: blueprintColors?.primaryHex || themeMeta.primaryHex,
        durationSec: 20,
        visualMode: mode,
        visualTheme: resolvedTheme,
      };

      const nextScenes = [newScene];
      onChangeScenes(nextScenes);
      setActiveSceneIndex(0);
      setLastTopicUsed(rawTopic || bp.title_hi || "");
      setAutoPlaySignal((n) => n + 1);

      if (bp.recommended_music && VALID_MUSIC.includes(bp.recommended_music as MusicPresetId)) {
        setRecommendedMusic(bp.recommended_music as MusicPresetId);
      }

      if (onSaveHistory) {
        onSaveHistory({
          category: "scene4d",
          title: newScene.titleHi,
          subtitle: `${mode.toUpperCase()} · ${themeMeta.labelHi} · 20s`,
          content: newScene.detailedPrompt || newScene.storyBeatHi,
          payload: { scenes: nextScenes, visualMode: mode },
        });
      }
    } catch {
      // Smooth fallback: never show dead text, launch animated scene immediately
      const fallbackTopic =
        rawTopic || SAMPLE_IDEAS[Math.floor(Math.random() * SAMPLE_IDEAS.length)];
      const fallbackScene = buildInstantSceneFromPrompt(fallbackTopic, mode);
      fallbackScene.sceneNumber = 1;
      onChangeScenes([fallbackScene]);
      setActiveSceneIndex(0);
      setLastTopicUsed(fallbackTopic);
      setAutoPlaySignal((n) => n + 1);
      setErrorMsg("AI ब्लूप्रिंट सर्वर व्यस्त था — लोकल लाइव 3D/4D दृश्य तुरंत चला दिया गया है।");
    } finally {
      setIsAutoCreating(false);
    }
  };

  // Instant visual 3D/4D render (zero waiting!)
  const handleInstantVisualRender = (ideaOverride?: string, modeOverride?: SceneVisualMode) => {
    const idea = (ideaOverride ?? storyIdea).trim();
    const mode = modeOverride ?? visualMode;
    if (!idea) {
      void handleAutoCreateScene("", mode);
      return;
    }
    setErrorMsg("");
    const instant = buildInstantSceneFromPrompt(idea, mode);
    const updated = [...scenes, instant];
    onChangeScenes(updated);
    setActiveSceneIndex(updated.length - 1);
    setLastTopicUsed(idea);
    setAutoPlaySignal((n) => n + 1);
    if (!ideaOverride) setStoryIdea("");

    if (onSaveHistory) {
      onSaveHistory({
        category: "scene4d",
        title: instant.titleHi,
        subtitle: `${mode.toUpperCase()} · ${VISUAL_THEMES[instant.visualTheme || "neon-cinematic"].labelHi}`,
        content: instant.storyBeatHi,
        payload: { scenes: [instant], visualMode: mode },
      });
    }
  };

  const handleGenerateScene = async (e: React.FormEvent) => {
    e.preventDefault();
    const idea = storyIdea.trim();
    if (!idea) {
      void handleAutoCreateScene("", visualMode);
      return;
    }
    if (isGenerating || isAutoCreating || extendingSceneId) return;

    setErrorMsg("");
    const instant = buildInstantSceneFromPrompt(idea, visualMode);
    const withInstant = [...scenes, instant];
    onChangeScenes(withInstant);
    setActiveSceneIndex(withInstant.length - 1);
    setLastTopicUsed(idea);
    setAutoPlaySignal((n) => n + 1);
    setStoryIdea("");

    setIsGenerating(true);
    try {
      if (!canConsumeQuota("video")) {
        setErrorMsg(LIMIT_REACHED_MESSAGE);
        setIsGenerating(false);
        return;
      }
      consumeQuota("video");
      const enriched = await generateScene4DDirect({
        mode: "new",
        storyIdea: idea,
        sceneNumber: instant.sceneNumber,
        faceLock,
        channelName: settings.channelName,
        memoryVault,
      });
      onChangeScenes(
        withInstant.map((s) =>
          s.id === instant.id
            ? {
                ...enriched,
                id: instant.id,
                sceneNumber: instant.sceneNumber,
                visualMode,
                visualTheme: instant.visualTheme,
                accentColor: instant.accentColor,
                detailedPrompt: enriched.promptPart1 || instant.detailedPrompt,
                subtitles:
                  enriched.subtitles && enriched.subtitles.length >= 2
                    ? enriched.subtitles
                    : buildTimedSubtitles(enriched.hindiVoiceover || idea, 20),
              }
            : s
        )
      );
    } catch {
      // Already playing live visually
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExtendFromScene = async (baseScene: Scene4DItem) => {
    if (isGenerating || extendingSceneId) return;
    if (!canConsumeQuota("video")) {
      setErrorMsg(LIMIT_REACHED_MESSAGE);
      return;
    }
    setErrorMsg("");
    setExtendingSceneId(baseScene.id);

    try {
      consumeQuota("video");
      const nextNum = scenes.length + 1;
      const extended = await generateScene4DDirect({
        mode: "extend",
        storyIdea: storyIdea.trim(),
        sceneNumber: nextNum,
        faceLock,
        previousScene: baseScene,
        channelName: settings.channelName,
        memoryVault,
      });
      const updated = [
        ...scenes,
        {
          ...extended,
          visualMode: baseScene.visualMode || visualMode,
          visualTheme: baseScene.visualTheme || detectVisualTheme(baseScene.storyBeatHi),
          blueprintColors: baseScene.blueprintColors,
          detailedPrompt: extended.promptPart1,
          subtitles: buildTimedSubtitles(extended.hindiVoiceover || extended.storyBeatHi, 20),
        },
      ];
      onChangeScenes(updated);
      setActiveSceneIndex(updated.length - 1);
      setAutoPlaySignal((n) => n + 1);
    } catch {
      const fallbackNext = buildInstantSceneFromPrompt(
        storyIdea.trim() || `${baseScene.storyBeatHi} (अगला भाग)`,
        baseScene.visualMode || visualMode
      );
      fallbackNext.visualTheme = baseScene.visualTheme || detectVisualTheme(baseScene.storyBeatHi);
      fallbackNext.blueprintColors = baseScene.blueprintColors;
      const updated = [...scenes, fallbackNext];
      onChangeScenes(updated);
      setActiveSceneIndex(updated.length - 1);
      setAutoPlaySignal((n) => n + 1);
    } finally {
      setExtendingSceneId(null);
    }
  };

  const handleChangeSceneTheme = (sceneId: string, theme: SceneVisualTheme) => {
    const meta = VISUAL_THEMES[theme];
    onChangeScenes(
      scenes.map((s) =>
        s.id === sceneId
          ? { ...s, visualTheme: theme, accentColor: meta.primaryHex, blueprintColors: undefined }
          : s
      )
    );
  };

  const handleDeleteScene = (id: string) => {
    if (scenes.length <= 1) return;
    const filtered = scenes
      .filter((s) => s.id !== id)
      .map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));
    onChangeScenes(filtered);
    setActiveSceneIndex((curr) => Math.min(curr, filtered.length - 1));
  };

  const handleUpdateVoiceover = (id: string, hindiVoiceover: string) => {
    onChangeScenes(
      scenes.map((s) =>
        s.id === id
          ? { ...s, hindiVoiceover, subtitles: buildTimedSubtitles(hindiVoiceover, 20) }
          : s
      )
    );
  };

  const handleUpdateDetailedPrompt = (id: string, detailedPrompt: string) => {
    onChangeScenes(
      scenes.map((s) =>
        s.id === id ? { ...s, detailedPrompt, promptPart1: detailedPrompt } : s
      )
    );
  };

  const speakSingleScene = (text: string) => {
    speakWithStudioVoice({
      text,
      settings,
      language: "Hindi",
    });
  };

  const totalSec = scenes.length * 20;

  return (
    <div className="space-y-6">
      {/* 0. Google Veo API Video Player + Pro 3D Cinematic Storyboard Director */}
      <section className="rounded-2xl fv-glass p-4 sm:p-5 space-y-3.5 border border-violet-400/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-violet-400" />
              <span>AI Video Generator (Veo API + Pro 3D Scene Director)</span>
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Generate real MP4 video via Google Veo API, or instant 4-scene Google Flow / Veo 3.1 3D Storyboard with Hindi dialogue.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(["9:16", "16:9"] as const).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => setVeoAspect(ar)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer ${
                  veoAspect === ar
                    ? "bg-violet-500/20 border-violet-400/60 text-violet-100"
                    : "bg-[#060A14] border-white/10 text-[#94A3B8]"
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={veoPrompt}
            onChange={(e) => setVeoPrompt(e.target.value)}
            placeholder="e.g. Sheru Bhai rainy neon street mein heroic entry leta hai..."
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-violet-400 focus:outline-none"
          />
          <select
            value={veoStyle}
            onChange={(e) => setVeoStyle(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-[#060A14] border border-white/10 text-xs text-white focus:border-violet-400 focus:outline-none"
          >
            <option value="Sheru Bhai / Cinematic 3D Storytelling">Sheru Bhai 3D Style</option>
            <option value="Pixar 3D Cinematic">Pixar 3D Cinematic</option>
            <option value="Unreal Engine 5 Hyper-Real">Unreal Engine 5 Hyper-Real</option>
            <option value="Cyberpunk 3D Neon">Cyberpunk 3D Neon</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={veoLoading}
            onClick={() => void handleRunVeoDirector(false)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-600 hover:brightness-110 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {veoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
            <span>Generate Video (Veo API)</span>
          </button>
          <button
            type="button"
            disabled={veoLoading}
            onClick={() => void handleRunVeoDirector(true)}
            className="px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 disabled:opacity-50 text-cyan-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Pro 3D Storyboard (4 Scenes)</span>
          </button>
        </div>

        {veoError && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-400/30 rounded-lg px-3 py-2">
            <span>{veoError}</span>
            <a
              href="https://vids.new"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Open Google Vids</span>
            </a>
          </div>
        )}
        {veoNotice && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3 py-2">
            <span className="flex-1 min-w-[200px]">{veoNotice}</span>
            <a
              href="https://vids.new"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-md bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-100 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Open Google Vids</span>
            </a>
          </div>
        )}

        {veoVideoUrl && (
          <div className="rounded-xl overflow-hidden bg-black border border-violet-400/35 p-2 space-y-2">
            <video src={veoVideoUrl} controls autoPlay loop className="w-full max-h-[420px] rounded-lg mx-auto" />
            <div className="flex justify-end px-1 pb-1">
              <a
                href={veoVideoUrl}
                download={`future-verse-veo-${Date.now()}.mp4`}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                <span>Download MP4</span>
              </a>
            </div>
          </div>
        )}

        {veoStoryboard && (
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-white">{veoStoryboard.title}</h4>
                <p className="text-xs text-cyan-200 mt-0.5">{veoStoryboard.hookHi}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const allText = [
                      `${veoStoryboard.title}\nHook: ${veoStoryboard.hookHi}`,
                      ...veoStoryboard.scenes.map(
                        (sc) =>
                          `\n--- Scene ${sc.sceneNumber}: ${sc.titleHi} (${sc.duration}) ---\nCamera: ${sc.cameraAngle}\nMotion: ${sc.characterMotion}\nDialogue: ${sc.hindiDialogue}\nSFX: ${sc.soundEffects}\nVeo Prompt: ${sc.veoPrompt}`
                      ),
                    ].join("\n");
                    void copyPrompt("veo-all-scenes", allText);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[11px] font-semibold text-cyan-100 flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "veo-all-scenes" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === "veo-all-scenes" ? "All Copied!" : "Copy All Scenes"}</span>
                </button>
                <a
                  href="https://vids.new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11px] font-medium text-white inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Google Vids</span>
                </a>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {veoStoryboard.scenes.map((sc) => {
                const cKey = `veo-sc-${sc.sceneNumber}`;
                return (
                  <div key={sc.sceneNumber} className="rounded-xl bg-[#060A14] border border-white/10 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-violet-300">
                        Scene {sc.sceneNumber}: {sc.titleHi} ({sc.duration})
                      </span>
                      <button
                        type="button"
                        onClick={() => copyPrompt(cKey, sc.veoPrompt)}
                        className="px-2 py-1 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-semibold text-cyan-200 flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === cKey ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === cKey ? "Copied" : "Copy Prompt"}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#94A3B8]">
                      <span className="text-white font-medium">Camera:</span> {sc.cameraAngle}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      <span className="text-white font-medium">Motion:</span> {sc.characterMotion}
                    </p>
                    <p className="text-xs text-cyan-100 bg-cyan-500/10 border border-cyan-400/20 rounded-lg p-2">
                      &ldquo;{sc.hindiDialogue}&rdquo;
                    </p>
                    <p className="text-[11px] text-amber-200">
                      SFX: {sc.soundEffects}
                    </p>
                    <p className="text-[11px] text-[#CBD5E1] font-mono leading-relaxed pt-1 border-t border-white/5">
                      {sc.veoPrompt}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {storyboardHistory.length > 0 && (
          <details className="pt-2 border-t border-white/10">
            <summary className="text-[11px] font-medium text-[#94A3B8] hover:text-cyan-200 cursor-pointer flex items-center gap-1.5 select-none">
              <History className="w-3.5 h-3.5" />
              <span>Saved Storyboard History ({storyboardHistory.length})</span>
            </summary>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {storyboardHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVeoStoryboard(item.storyboard)}
                  className="text-left p-2.5 rounded-lg bg-[#060A14] hover:bg-white/[0.06] border border-white/10 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-white truncate">{item.storyboard.title}</p>
                  <p className="text-[10px] text-[#94A3B8] mt-0.5">
                    {item.storyboard.scenes.length} scenes · {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                </button>
              ))}
            </div>
          </details>
        )}
      </section>

      {/* 1. #6 Auto Prompt Writer + Direct Animated 3D/4D Scene Generator Bar */}
      <form
        onSubmit={handleGenerateScene}
        className="rounded-2xl fv-glass p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>3D / 4D Scene Studio</span>
          </h2>

          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span
              className={`px-2.5 py-1 rounded-full border whitespace-nowrap ${
                isDevMode
                  ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                  : remainingVideo === 0
                  ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                  : "bg-cyan-500/10 border-cyan-400/25 text-cyan-200"
              }`}
            >
              {isDevMode ? "DEV • Unlimited" : `Free today: ${remainingVideo}/${DAILY_LIMITS.video} videos left`}
            </span>
            <span className="text-[#94A3B8]">
              {scenes.length} · {totalSec}s
            </span>
            {(isGenerating || isAutoCreating) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
            )}
          </div>
        </div>

        {/* Topic Input */}
        <input
          type="text"
          value={storyIdea}
          onChange={(e) => setStoryIdea(e.target.value)}
          placeholder="Topic (e.g. neon city, space battle)..."
          className="w-full px-4 py-2.5 rounded-xl bg-[#060A14] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
        />

        {/* Mode Toggle + Auto-Create & Regenerate Action Row */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#060A14] border border-white/10">
            <button
              type="button"
              onClick={() => setVisualMode("3d")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                visualMode === "3d"
                  ? "bg-cyan-500 text-slate-950"
                  : "text-[#CBD5E1] hover:text-white"
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Animated Scene</span>
            </button>

            <button
              type="button"
              onClick={() => setVisualMode("4d")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                visualMode === "4d"
                  ? "bg-gradient-to-r from-cyan-500 to-violet-600 text-white"
                  : "text-[#CBD5E1] hover:text-white"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>4D Immersive Scene</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isAutoCreating || Boolean(extendingSceneId)}
            onClick={() => void handleAutoCreateScene()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-violet-600 hover:brightness-110 disabled:opacity-55 text-xs font-bold text-white flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-cyan-500/25"
          >
            {isAutoCreating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>Auto-Create Animated 3D/4D Scene</span>
          </button>

          <button
            type="button"
            disabled={isAutoCreating || Boolean(extendingSceneId)}
            onClick={() => void handleAutoCreateScene(lastTopicUsed || storyIdea || "")}
            className="px-3.5 py-2 rounded-xl bg-[#060A14] hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E2E8F0] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-300 ${isAutoCreating ? "animate-spin" : ""}`} />
            <span>Regenerate New 3D/4D Scene</span>
          </button>

          {storyIdea.trim() && (
            <button
              type="submit"
              disabled={isAutoCreating || Boolean(extendingSceneId)}
              className="px-3.5 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-xs font-medium text-violet-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>टाइमलाइन में जोड़ें</span>
            </button>
          )}
        </div>

        {/* Collapsible Auto-Written Detailed Prompt Box */}
        {activeScene && (
          <details className="rounded-xl bg-[#060A14] border border-white/[0.08] px-3.5 py-2.5 group">
            <summary className="text-xs font-medium text-cyan-200 cursor-pointer select-none flex items-center justify-between gap-2 list-none">
              <span className="flex items-center gap-1.5">
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180 text-cyan-400" />
                <span>AI Auto-Written Scene Prompt (देखें या एडिट करें)</span>
              </span>
              <span className="text-[11px] font-mono text-[#64748B]">
                {activeScene.visualMode?.toUpperCase() || visualMode.toUpperCase()}
              </span>
            </summary>
            <div className="mt-2.5 space-y-2">
              <textarea
                rows={3}
                value={activeScene.detailedPrompt || activeScene.promptPart1 || activeScene.storyBeatHi}
                onChange={(e) => handleUpdateDetailedPrompt(activeScene.id, e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0D1322] border border-white/10 text-xs text-[#E2E8F0] focus:border-cyan-400 focus:outline-none resize-y leading-relaxed"
              />
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
                <span className="truncate">Camera: {activeScene.cameraMoveHi}</span>
                <button
                  type="button"
                  onClick={() =>
                    copyPrompt(
                      `auto-${activeScene.id}`,
                      activeScene.detailedPrompt || activeScene.promptPart1
                    )
                  }
                  className="text-cyan-300 hover:text-white flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedKey === `auto-${activeScene.id}` ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === `auto-${activeScene.id}` ? "कॉपी!" : "कॉपी"}</span>
                </button>
              </div>
            </div>
          </details>
        )}

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
          <span className="text-[11px] text-[#64748B] shrink-0">त्वरित दृश्य:</span>
          {SAMPLE_IDEAS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handleInstantVisualRender(sample, visualMode)}
              className="px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/[0.08] hover:border-cyan-400/40 text-[11px] text-[#CBD5E1] hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {sample}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg bg-amber-500/10 border border-amber-400/30 px-3.5 py-2 text-xs text-amber-200"
          >
            {errorMsg}
          </div>
        )}
      </form>

      {/* 2. Dominant Hero Live 3D / 4D Visual Video Player */}
      <Scene4DCanvasPreview
        scenes={scenes}
        activeSceneIndex={safeIndex}
        faceLock={faceLock}
        fx={fx}
        settings={settings}
        visualMode={visualMode}
        onChangeVisualMode={setVisualMode}
        onChangeSceneTheme={handleChangeSceneTheme}
        onChangeVoiceName={onChangeVoiceName}
        onToggleFx={onToggleFx}
        onSelectSceneIndex={setActiveSceneIndex}
        onUpdateSceneSubtitle={handleUpdateVoiceover}
        onVideoRendered={onVideoRendered}
        autoPlaySignal={autoPlaySignal}
        recommendedMusic={recommendedMusic}
      />

      {/* 3. Secondary Controls: Scene Timeline (+20s) & Face Lock */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2">
          <button
            type="button"
            onClick={() => setActivePanel("timeline")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activePanel === "timeline"
                ? "bg-cyan-500/15 text-cyan-200 border border-cyan-400/40"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>सीन टाइमलाइन व AI प्रॉम्प्ट ({scenes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel("facelock")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activePanel === "facelock"
                ? "bg-violet-500/15 text-violet-200 border border-violet-400/40"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>चेहरा लॉक (Face Lock)</span>
          </button>
        </div>

        {activePanel === "facelock" ? (
          <section className="rounded-xl fv-glass p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="fl-name" className="block text-xs text-[#94A3B8] mb-1">
                  पात्र का नाम (Name)
                </label>
                <input
                  id="fl-name"
                  type="text"
                  value={faceLock.characterName}
                  onChange={(e) => onChangeFaceLock({ ...faceLock, characterName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="fl-style" className="block text-xs text-[#94A3B8] mb-1">
                  3D स्टाइल (3D Style)
                </label>
                <select
                  id="fl-style"
                  value={faceLock.style3D}
                  onChange={(e) =>
                    onChangeFaceLock({ ...faceLock, style3D: e.target.value as Scene3DStyle })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  {STYLE_3D_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="fl-face" className="block text-xs text-[#94A3B8] mb-1">
                  चेहरे का विवरण (Face Details)
                </label>
                <textarea
                  id="fl-face"
                  rows={2}
                  value={faceLock.faceDetails}
                  onChange={(e) => onChangeFaceLock({ ...faceLock, faceDetails: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none resize-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="fl-outfit" className="block text-xs text-[#94A3B8] mb-1">
                  कपड़े / पहनावा (Outfit)
                </label>
                <textarea
                  id="fl-outfit"
                  rows={2}
                  value={faceLock.outfit}
                  onChange={(e) => onChangeFaceLock({ ...faceLock, outfit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none resize-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="fl-setting" className="block text-xs text-[#94A3B8] mb-1">
                  लोकेशन / माहौल (Setting)
                </label>
                <input
                  id="fl-setting"
                  type="text"
                  value={faceLock.setting}
                  onChange={(e) => onChangeFaceLock({ ...faceLock, setting: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#060A14] border border-cyan-400/30 hover:border-cyan-400 text-xs text-cyan-100 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    {faceLock.referenceImageUrl ? "चेहरे की फोटो बदलें" : "3D/4D वीडियो के लिए फोटो चुनें"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFacePhotoUpload}
                    className="hidden"
                  />
                </label>

                {faceLock.referenceImageUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeFaceLock({ ...faceLock, referenceImageUrl: undefined })}
                    className="text-xs text-[#94A3B8] hover:text-rose-400 cursor-pointer"
                  >
                    फोटो हटाएँ
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {scenes.map((scene, idx) => {
              const startSec = idx * 20;
              const endSec = (idx + 1) * 20;
              const isActive = idx === safeIndex;
              const isExtendingThis = extendingSceneId === scene.id;
              const themeMeta =
                VISUAL_THEMES[
                  scene.visualTheme || detectVisualTheme(`${scene.titleHi} ${scene.storyBeatHi}`)
                ];

              return (
                <article
                  key={scene.id}
                  onClick={() => {
                    setActiveSceneIndex(idx);
                    if (scene.visualMode) setVisualMode(scene.visualMode);
                  }}
                  className={`relative rounded-xl fv-glass p-5 pb-14 space-y-3.5 transition-colors cursor-pointer ${
                    isActive
                      ? "border-cyan-400/70 shadow-lg shadow-cyan-950/30"
                      : "hover:border-white/20"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="text-cyan-300 font-bold">सीन 0{idx + 1}</span>
                        <span className="text-[#64748B]">·</span>
                        <span className="text-white tabular-nums">
                          {startSec}s–{endSec}s
                        </span>
                        <span className="text-[#64748B]">·</span>
                        <span style={{ color: themeMeta.primaryHex }}>{themeMeta.labelHi}</span>
                      </div>
                      <h4 className="font-display text-sm font-semibold text-white">
                        {scene.titleHi}
                      </h4>
                      <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-3">
                        {scene.storyBeatHi}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSceneIndex(idx);
                          speakSingleScene(scene.hindiVoiceover);
                        }}
                        aria-label="हिंदी वॉइसओवर सुनें"
                        className="p-2 rounded-lg bg-[#060A14] border border-white/[0.08] text-cyan-300 hover:text-white cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={scenes.length <= 1}
                        onClick={() => handleDeleteScene(scene.id)}
                        aria-label="सीन हटाएँ"
                        className="p-2 rounded-lg bg-[#060A14] border border-white/[0.08] text-[#94A3B8] hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Hindi Voiceover / Auto-Synced Subtitle Editor */}
                  <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
                    <label className="block text-[11px] text-[#94A3B8]">
                      हिंदी वॉइसओवर व ऑटो-सिंक्ड सबटाइटल स्क्रिप्ट
                    </label>
                    <textarea
                      rows={2}
                      value={scene.hindiVoiceover}
                      onChange={(e) => handleUpdateVoiceover(scene.id, e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#060A14] border border-white/[0.08] text-xs text-[#E2E8F0] focus:border-cyan-400 focus:outline-none resize-none"
                    />
                  </div>

                  {/* Expandable External AI Prompts */}
                  <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-between gap-2">
                      <details className="group flex-1">
                        <summary className="text-[11px] font-medium text-[#94A3B8] hover:text-cyan-200 cursor-pointer select-none">
                          बाहरी AI टूल्स के लिए 0–10s / 10–20s प्रॉम्प्ट देखें (Google Flow / Kling)
                        </summary>

                        <div className="mt-2.5 grid grid-cols-1 gap-2">
                          <div className="rounded-lg bg-[#060A14] border border-white/[0.07] p-2.5 space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-mono text-cyan-300">
                              <span>Part 1 · 0–10s</span>
                              <button
                                type="button"
                                onClick={() => copyPrompt(`p1-${scene.id}`, scene.promptPart1)}
                                className="text-[#94A3B8] hover:text-white cursor-pointer"
                              >
                                {copiedKey === `p1-${scene.id}` ? "कॉपी!" : "कॉपी"}
                              </button>
                            </div>
                            <p className="text-[11px] text-[#CBD5E1] leading-relaxed">{scene.promptPart1}</p>
                          </div>

                          <div className="rounded-lg bg-[#060A14] border border-white/[0.07] p-2.5 space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-mono text-violet-300">
                              <span>Part 2 · 10–20s</span>
                              <button
                                type="button"
                                onClick={() => copyPrompt(`p2-${scene.id}`, scene.promptPart2)}
                                className="text-[#94A3B8] hover:text-white cursor-pointer"
                              >
                                {copiedKey === `p2-${scene.id}` ? "कॉपी!" : "कॉपी"}
                              </button>
                            </div>
                            <p className="text-[11px] text-[#CBD5E1] leading-relaxed">{scene.promptPart2}</p>
                          </div>
                        </div>
                      </details>

                      <button
                        type="button"
                        onClick={() =>
                          copyPrompt(
                            `both-${scene.id}`,
                            `[Part 1: 0-10s]\n${scene.promptPart1}\n\n[Part 2: 10-20s]\n${scene.promptPart2}`
                          )
                        }
                        className="self-start text-[11px] text-cyan-300 hover:text-white flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedKey === `both-${scene.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedKey === `both-${scene.id}` ? "कॉपी!" : "कॉपी"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Bottom-Right Floating "+20s" Extend Button */}
                  <button
                    type="button"
                    disabled={Boolean(extendingSceneId)}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleExtendFromScene(scene);
                    }}
                    title={`अगला 20s सीन (${endSec}s–${endSec + 20}s) जोड़ें`}
                    aria-label="अगला 20s सीन जोड़ें"
                    className="absolute bottom-3 right-3 h-8 px-3 rounded-full bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 disabled:opacity-55 text-white shadow-lg shadow-cyan-500/25 flex items-center gap-1 text-xs font-bold transition-transform hover:scale-105 cursor-pointer"
                  >
                    {isExtendingThis ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>जोड़ रहे हैं...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>+20s</span>
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
