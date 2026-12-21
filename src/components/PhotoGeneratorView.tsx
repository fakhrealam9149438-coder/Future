import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  DEFAULT_STUDIO_EDITOR,
  HistoryItem,
  PhotoEngineId,
  PhotoQuality,
  PhotoStylePreset,
  StudioEditorState,
} from "../types/studio";
import {
  buildPollinationsUrl,
  enhanceCinematicPrompt,
  PHOTO_STYLE_PRESETS,
} from "../utils/cinematicPrompt";
import { generatePhotoDirect } from "../utils/geminiClient";
import {
  canConsumeQuota,
  consumeQuota,
  DAILY_LIMITS,
  LIMIT_REACHED_MESSAGE,
  useDailyUsage,
} from "../utils/usageLimits";
import { LiveStudioEditor } from "./LiveStudioEditor";

interface PhotoGeneratorViewProps {
  defaultAspect: "9:16" | "16:9";
  onSendToFaceLock?: (dataUrl: string) => void;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
}

interface GeneratedPhotoItem {
  id: string;
  prompt: string;
  quality: PhotoQuality;
  aspectRatio: "16:9" | "9:16" | "1:1";
  imageUrl: string;
  enhancedPrompt?: string;
  engine?: PhotoEngineId;
  styleLabel?: string;
  createdAt: string;
}

const QUALITY_META: Record<
  PhotoQuality,
  {
    label: string;
    shortLabel: string;
    subtitle: string;
    resolutionLabel: string;
    steps: string[];
    exportDims: Record<"16:9" | "9:16" | "1:1", [number, number]>;
  }
> = {
  "4k": {
    label: "4K Ultra HD",
    shortLabel: "4K Ultra HD",
    subtitle: "Ultra detailed, realistic, cinematic lighting, 3840×2160 aesthetic",
    resolutionLabel: "3840×2160",
    steps: [
      "Processing 4K textures...",
      "Refining cinematic lighting...",
      "Balancing ultra-realistic shadows...",
      "Rendering 3840×2160 aesthetic...",
    ],
    exportDims: {
      "16:9": [3840, 2160],
      "9:16": [2160, 3840],
      "1:1": [2048, 2048],
    },
  },
  "3k": {
    label: "3K High Definition",
    shortLabel: "3K HD",
    subtitle: "Crisp details, vivid color, 3072×1728 aesthetic",
    resolutionLabel: "3072×1728",
    steps: [
      "Enhancing 3K crisp details...",
      "Balancing vivid color grading...",
      "Sharpening micro-contrast...",
      "Rendering 3072×1728 frame...",
    ],
    exportDims: {
      "16:9": [3072, 1728],
      "9:16": [1728, 3072],
      "1:1": [1728, 1728],
    },
  },
  "2d": {
    label: "2D Illustration/Anime",
    shortLabel: "2D Anime",
    subtitle: "Flat art, vector, manga, hand-drawn comic style",
    resolutionLabel: "2048×1152",
    steps: [
      "Rendering 2D lines...",
      "Inking clean vector contours...",
      "Applying anime cel-shading...",
      "Finalizing hand-drawn illustration...",
    ],
    exportDims: {
      "16:9": [2048, 1152],
      "9:16": [1152, 2048],
      "1:1": [1600, 1600],
    },
  },
};

const QUICK_PROMPTS: Array<{ label: string; quality: PhotoQuality; prompt: string }> = [
  {
    label: "4K भविष्य का शहर",
    quality: "4k",
    prompt:
      "Futuristic Mumbai skyline at twilight after rain, glowing neon cyan and purple skybridges, cinematic wide lens, photorealistic reflections",
  },
  {
    label: "3K क्रिएटर स्टूडियो",
    quality: "3k",
    prompt:
      "Sleek modern YouTube creator desk setup in a dark moody room with soft cyan and purple rim light, condenser mic, crisp product photography",
  },
  {
    label: "2D एनीमे हीरो",
    quality: "2d",
    prompt:
      "Confident young Indian sci-fi hero wearing a sleek dark tech jacket with cyan visor glow standing on a rooftop, vivid anime manga illustration style",
  },
];

export const PhotoGeneratorView: React.FC<PhotoGeneratorViewProps> = ({
  defaultAspect,
  onSendToFaceLock,
  onSaveHistory,
}) => {
  const [prompt, setPrompt] = useState("");
  const [quality, setQuality] = useState<PhotoQuality>("4k");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">(defaultAspect);
  const [cinematicLook, setCinematicLook] = useState(true);
  const [stylePreset, setStylePreset] = useState<PhotoStylePreset>("hollywood");
  const [engine, setEngine] = useState<PhotoEngineId>("gemini");
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressIndex, setProgressIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [gallery, setGallery] = useState<GeneratedPhotoItem[]>([]);
  const [activePhoto, setActivePhoto] = useState<GeneratedPhotoItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editorState, setEditorState] = useState<StudioEditorState>({
    ...DEFAULT_STUDIO_EDITOR,
    aspect: defaultAspect,
  });
  const { remainingPhoto, isDevMode } = useDailyUsage();

  const qualityInfo = QUALITY_META[quality];

  useEffect(() => {
    if (!isGenerating) {
      setProgressIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setProgressIndex((idx) => (idx + 1) % qualityInfo.steps.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isGenerating, qualityInfo.steps.length]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setErrorMsg("Prompt likho.");
      return;
    }
    if (isGenerating) return;
    if (engine === "gemini" && !canConsumeQuota("photo")) {
      setErrorMsg(LIMIT_REACHED_MESSAGE);
      return;
    }

    setErrorMsg("");
    setIsGenerating(true);
    setProgressIndex(0);
    setIsEditorOpen(false);

    const activePreset =
      PHOTO_STYLE_PRESETS.find((p) => p.id === stylePreset) || PHOTO_STYLE_PRESETS[0];

    try {
      if (engine === "pollinations") {
        const finalPrompt = enhanceCinematicPrompt(trimmed, quality, stylePreset, cinematicLook);
        const directUrl = buildPollinationsUrl(finalPrompt, aspectRatio);

        await new Promise<void>((resolve, reject) => {
          const loader = new Image();
          loader.crossOrigin = "anonymous";
          loader.onload = () => resolve();
          loader.onerror = () => reject(new Error("Pollinations Free image load nahi hui. Dobara try karein ya Gemini engine chunein."));
          loader.src = directUrl;
        });

        const item: GeneratedPhotoItem = {
          id: `fv-photo-poll-${Date.now()}`,
          prompt: trimmed,
          quality,
          aspectRatio,
          imageUrl: directUrl,
          enhancedPrompt: finalPrompt,
          engine: "pollinations",
          styleLabel: cinematicLook ? activePreset.label : undefined,
          createdAt: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
        };
        setActivePhoto(item);
        setGallery((prev) => [item, ...prev].slice(0, 12));
        setEditorState((prev) => ({ ...prev, aspect: aspectRatio }));

        if (onSaveHistory) {
          onSaveHistory({
            category: "photo",
            title: trimmed.slice(0, 48),
            subtitle: `Flux Free · ${QUALITY_META[quality].shortLabel} · ${aspectRatio}`,
            content: finalPrompt,
            thumbnailUrl: directUrl,
          });
        }
        return;
      }

      consumeQuota("photo");
      const result = await generatePhotoDirect({
        prompt: trimmed,
        quality,
        aspectRatio,
        cinematicLook,
        stylePreset,
      });

      const item: GeneratedPhotoItem = {
        id: `fv-photo-${Date.now()}`,
        prompt: trimmed,
        quality,
        aspectRatio,
        imageUrl: result.imageUrl,
        enhancedPrompt: result.enhancedPrompt,
        engine: "gemini",
        styleLabel: cinematicLook ? activePreset.label : undefined,
        createdAt: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
      };
      setActivePhoto(item);
      setGallery((prev) => [item, ...prev].slice(0, 12));
      setEditorState((prev) => ({ ...prev, aspect: aspectRatio }));

      if (onSaveHistory) {
        onSaveHistory({
          category: "photo",
          title: trimmed.slice(0, 48),
          subtitle: `${QUALITY_META[quality].shortLabel} · ${aspectRatio}${cinematicLook ? ` · ${activePreset.label}` : ""}`,
          content: result.enhancedPrompt || trimmed,
          thumbnailUrl: result.imageUrl,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "फोटो तैयार करने में समस्या आई। कृपया फिर प्रयास करें।"
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = (item: GeneratedPhotoItem) => {
    const info = QUALITY_META[item.quality];
    const [targetW, targetH] = info.exportDims[item.aspectRatio];
    const filename = `future-verse-ai-${item.quality}-${Date.now()}.png`;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no ctx");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        const imgRatio = img.width / img.height;
        const targetRatio = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = filename;
        link.click();
      } catch {
        const link = document.createElement("a");
        link.href = item.imageUrl;
        link.download = filename;
        link.click();
      }
    };
    img.onerror = () => {
      const link = document.createElement("a");
      link.href = item.imageUrl;
      link.download = filename;
      link.click();
    };
    img.src = item.imageUrl;
  };

  const handleCopyPrompt = async (item: GeneratedPhotoItem) => {
    try {
      await navigator.clipboard.writeText(item.enhancedPrompt || item.prompt);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((c) => (c === item.id ? null : c)), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDelete = (id: string) => {
    setGallery((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activePhoto?.id === id) {
        setActivePhoto(next[0] || null);
      }
      return next;
    });
  };

  const previewAspectClass =
    (activePhoto?.aspectRatio || aspectRatio) === "9:16"
      ? "aspect-[9/16] max-w-[340px] mx-auto"
      : (activePhoto?.aspectRatio || aspectRatio) === "1:1"
      ? "aspect-square max-w-[460px] mx-auto"
      : "aspect-video w-full";

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* बायाँ पैनल: प्रॉम्प्ट और क्वालिटी कंट्रोल */}
      <form
        onSubmit={handleGenerate}
        className="xl:col-span-5 rounded-2xl fv-glass p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-cyan-400" />
            <h3 className="font-display text-base font-semibold text-white">
              Photo Generator
            </h3>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono border whitespace-nowrap ${
              isDevMode
                ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                : remainingPhoto === 0
                ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                : "bg-cyan-500/10 border-cyan-400/25 text-cyan-200"
            }`}
          >
            {isDevMode ? "DEV • Unlimited" : `${remainingPhoto}/${DAILY_LIMITS.photo} photos left`}
          </span>
        </div>

        <div className="space-y-2">
          <label htmlFor="photo-prompt" className="block text-xs font-medium text-[#CBD5E1]">
            Prompt
          </label>
          <textarea
            id="photo-prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your photo..."
            className="w-full px-4 py-3 rounded-xl bg-[#060A14] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none resize-none leading-relaxed"
          />
        </div>

        {/* #19 Image Engine Switcher */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#CBD5E1]">Image Engine</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setEngine("gemini")}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                engine === "gemini"
                  ? "bg-cyan-500/20 border-cyan-400 text-white"
                  : "bg-[#060A14] border-white/[0.08] text-[#94A3B8] hover:text-white"
              }`}
            >
              Gemini / Default
            </button>
            <button
              type="button"
              onClick={() => setEngine("pollinations")}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer truncate ${
                engine === "pollinations"
                  ? "bg-emerald-500/20 border-emerald-400 text-emerald-100"
                  : "bg-[#060A14] border-white/[0.08] text-[#94A3B8] hover:text-white"
              }`}
            >
              Pollinations Free (Flux)
            </button>
          </div>
          {engine === "pollinations" && (
            <p className="text-[11px] text-emerald-300/90">
              Unlimited free Flux engine · Gemini quota use nahi hoga.
            </p>
          )}
        </div>

        {/* #18 Cinematic Look Toggle & Style Preset Selector */}
        <div className="rounded-xl bg-[#060A14]/90 border border-white/[0.08] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-white">Cinematic Look</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={cinematicLook}
              onClick={() => setCinematicLook((v) => !v)}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                cinematicLook ? "bg-gradient-to-r from-cyan-500 to-violet-500" : "bg-white/15"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  cinematicLook ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="photo-style-preset" className="block text-[11px] text-[#94A3B8]">
              Style Preset
            </label>
            <select
              id="photo-style-preset"
              value={stylePreset}
              onChange={(e) => setStylePreset(e.target.value as PhotoStylePreset)}
              className="w-full px-3 py-2 rounded-lg bg-[#0D1322] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {PHOTO_STYLE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} — {p.shortDesc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="photo-quality" className="block text-xs font-medium text-[#CBD5E1]">
            क्वालिटी चुनें (Quality Selector)
          </label>
          <select
            id="photo-quality"
            value={quality}
            onChange={(e) => setQuality(e.target.value as PhotoQuality)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/[0.1] text-sm text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="4k">4K Ultra HD</option>
            <option value="3k">3K High Definition</option>
            <option value="2d">2D Illustration / Anime</option>
          </select>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#CBD5E1]">फ्रेम साइज़ (Aspect Ratio)</span>
          <div className="grid grid-cols-3 gap-2">
            {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspectRatio(ratio)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  aspectRatio === ratio
                    ? "bg-cyan-500/20 border-cyan-400 text-white"
                    : "bg-[#060A14] border-white/[0.08] text-[#94A3B8] hover:text-white"
                }`}
              >
                {ratio === "16:9" ? "16:9 थंबनेल" : ratio === "9:16" ? "9:16 शॉर्ट्स" : "1:1 स्क्वायर"}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={isGenerating}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-violet-600 hover:brightness-110 disabled:opacity-55 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-cyan-500/25"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{qualityInfo.steps[progressIndex]}</span>
            </>
          ) : (
            <>
              <ImageIcon className="w-4 h-4" />
              <span>Generate Photo ({qualityInfo.shortLabel})</span>
            </>
          )}
        </button>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-rose-500/10 border border-rose-400/30 px-4 py-2.5 text-xs text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        <div className="pt-3 border-t border-white/[0.07]">
          <div className="flex flex-col gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setPrompt(q.prompt);
                  setQuality(q.quality);
                }}
                className="text-left px-3 py-2 rounded-xl bg-[#060A14] border border-white/[0.07] hover:border-cyan-400/50 text-xs text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
              >
                <span className="font-medium text-white">{q.label}</span>
                <span className="text-[#64748B] ml-2">· {QUALITY_META[q.quality].shortLabel}</span>
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* दायाँ पैनल: लाइव प्रीव्यू, Live Editor, डाउनलोड और गैलरी */}
      <div className="xl:col-span-7 space-y-6">
        <section className="rounded-2xl fv-glass p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">फोटो प्रीव्यू</h3>
              <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
                {activePhoto
                  ? `${QUALITY_META[activePhoto.quality].label}${
                      activePhoto.styleLabel ? ` · ${activePhoto.styleLabel}` : ""
                    }${activePhoto.engine === "pollinations" ? " · Flux Free" : ""} · ${activePhoto.createdAt}`
                  : `${qualityInfo.label} · ${qualityInfo.exportDims[aspectRatio].join("×")}`}
              </p>
            </div>

            {activePhoto && !isGenerating && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditorState((prev) => ({ ...prev, aspect: activePhoto.aspectRatio }));
                    setIsEditorOpen((v) => !v);
                  }}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isEditorOpen
                      ? "bg-violet-500/25 border-violet-400 text-white"
                      : "bg-[#060A14] border-cyan-400/40 text-cyan-200 hover:text-white"
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Edit in Studio</span>
                </button>

                {onSendToFaceLock && (
                  <button
                    type="button"
                    onClick={() => {
                      onSendToFaceLock(activePhoto.imageUrl);
                      setSentNotice(true);
                      window.setTimeout(() => setSentNotice(false), 1800);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#060A14] border border-white/[0.1] hover:border-violet-400 text-xs text-[#E2E8F0] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5 text-violet-300" />
                    <span>{sentNotice ? "4D में जुड़ गई!" : "4D प्रीव्यू में भेजें"}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleCopyPrompt(activePhoto)}
                  className="px-3 py-2 rounded-xl bg-[#060A14] border border-white/[0.1] hover:border-white/[0.25] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedId === activePhoto.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === activePhoto.id ? "कॉपी!" : "प्रॉम्प्ट"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(activePhoto)}
                  className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            )}
          </div>

          <div
            className={`relative rounded-xl overflow-hidden bg-[#04060D] border border-white/[0.08] flex items-center justify-center ${previewAspectClass}`}
          >
            {isGenerating ? (
              <div className="p-8 flex flex-col items-center justify-center text-center gap-4">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-cyan-400/25 border-t-cyan-400 border-r-violet-500 animate-spin" />
                  <Wand2 className="w-6 h-6 text-cyan-400" />
                </div>
                <p className="text-sm font-semibold text-white">
                  {qualityInfo.steps[progressIndex]}
                </p>
              </div>
            ) : activePhoto ? (
              <img
                src={activePhoto.imageUrl}
                alt={activePhoto.prompt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-8 text-center space-y-2 max-w-sm">
                <div className="mx-auto w-12 h-12 rounded-xl bg-[#0D1322] border border-white/[0.08] flex items-center justify-center text-cyan-400">
                  <ImageIcon className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium text-white">
                  Photo preview
                </p>
              </div>
            )}
          </div>

          {activePhoto && !isGenerating && isEditorOpen && (
            <div className="pt-2">
              <LiveStudioEditor
                mode="photo"
                state={editorState}
                photoSrc={activePhoto.imageUrl}
                onChange={setEditorState}
                onClose={() => setIsEditorOpen(false)}
              />
            </div>
          )}
        </section>

        {/* हाल में बनाई गई फोटो गैलरी */}
        {gallery.length > 0 && (
          <section className="rounded-2xl fv-glass p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span className="font-semibold text-white">इस सेशन की बनी हुई फोटो</span>
              <span className="font-mono tabular-nums">{gallery.length} फोटो</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {gallery.map((item) => {
                const selected = activePhoto?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setActivePhoto(item);
                      setEditorState((prev) => ({ ...prev, aspect: item.aspectRatio }));
                    }}
                    className={`group relative rounded-xl overflow-hidden border bg-[#060A14] cursor-pointer transition-colors ${
                      selected ? "border-cyan-400" : "border-white/[0.08] hover:border-white/[0.2]"
                    }`}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.prompt}
                      referrerPolicy="no-referrer"
                      className="w-full h-28 object-cover"
                    />
                    <div className="p-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#CBD5E1] truncate">
                        {QUALITY_META[item.quality].shortLabel} · {item.aspectRatio}
                      </span>
                      <button
                        type="button"
                        aria-label="फोटो हटाएँ"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(item.id);
                        }}
                        className="text-[#64748B] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
