import React, { useEffect, useRef, useState } from "react";
import { Download, Loader2, Monitor, RotateCcw, Smartphone, Sparkles, Upload, Wand2 } from "lucide-react";
import {
  HistoryItem,
  STUDIO_BACKDROPS,
  ThumbnailConfig,
  ThumbnailPreset,
} from "../types/studio";
import { askFutureVerseAssistant } from "../utils/geminiClient";
import { useStudioTheme } from "../utils/themeStore";
import { drawAILogoOnCanvas } from "./AILogo";

const THUMB_DRAFT_KEY = "fv_thumbnail_draft_v4";

type ThumbStamp = "🔥" | "😂" | "😱" | "⚡" | "ARROW ↗" | "AI_LOGO";
const STAMP_OPTIONS: Array<{ id: ThumbStamp; label: string }> = [
  { id: "🔥", label: "🔥" },
  { id: "😂", label: "😂" },
  { id: "😱", label: "😱" },
  { id: "⚡", label: "⚡" },
  { id: "ARROW ↗", label: "ARROW ↗" },
  { id: "AI_LOGO", label: "AI Logo" },
];

interface ThumbnailStudioViewProps {
  config: ThumbnailConfig;
  channelName: string;
  onChange: (next: ThumbnailConfig) => void;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
}

const ACCENTS = ["#22D3EE", "#A855F7", "#FACC15", "#EF4444", "#10B981", "#FFFFFF"];
const BADGE_PRESETS = ["NEW", "4K", "EP 1", "VIRAL", "2026"];

const THUMB_PRESETS: Array<{
  id: ThumbnailPreset;
  label: string;
  accentColor: string;
  textColor: string;
  vignette: number;
  backdropId: string;
  badgeTag: string;
  layout: ThumbnailConfig["layout"];
  glow: boolean;
}> = [
  {
    id: "gaming-neon",
    label: "Gaming Neon",
    accentColor: "#22D3EE",
    textColor: "#FFFFFF",
    vignette: 0.72,
    backdropId: "slate-cobalt",
    badgeTag: "4K",
    layout: "center",
    glow: true,
  },
  {
    id: "shock-reaction",
    label: "Shock/Reaction",
    accentColor: "#FACC15",
    textColor: "#FFFFFF",
    vignette: 0.58,
    backdropId: "crimson-beam",
    badgeTag: "NEW",
    layout: "split",
    glow: false,
  },
  {
    id: "cinematic-story",
    label: "Cinematic Story",
    accentColor: "#A855F7",
    textColor: "#FFFFFF",
    vignette: 0.82,
    backdropId: "stage-spotlight",
    badgeTag: "EP 1",
    layout: "bottom",
    glow: true,
  },
  {
    id: "clean-tech",
    label: "Clean Tech",
    accentColor: "#22D3EE",
    textColor: "#F8FAFC",
    vignette: 0.52,
    backdropId: "creator-desk",
    badgeTag: "2026",
    layout: "split",
    glow: false,
  },
  {
    id: "minimal-fact",
    label: "Minimal Fact",
    accentColor: "#10B981",
    textColor: "#FFFFFF",
    vignette: 0.65,
    backdropId: "emerald-studio",
    badgeTag: "NEW",
    layout: "center",
    glow: false,
  },
];

export const ThumbnailStudioView: React.FC<ThumbnailStudioViewProps> = ({
  config,
  channelName,
  onChange,
  onSaveHistory,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const { logoVariant, neonPalette } = useStudioTheme();
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [feedMode, setFeedMode] = useState<"mobile" | "desktop">("desktop");
  const [ytTheme, setYtTheme] = useState<"dark" | "light">("dark");
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [imageFit, setImageFit] = useState<"cover" | "fit">("cover");
  const [darkOverlay, setDarkOverlay] = useState<number>(0.25);
  const [useCustomGrad, setUseCustomGrad] = useState<boolean>(false);
  const [gradStart, setGradStart] = useState<string>("#0F172A");
  const [gradEnd, setGradEnd] = useState<string>("#6D28D9");
  const [activeStamps, setActiveStamps] = useState<ThumbStamp[]>(["AI_LOGO"]);
  const [aiSuggestLoading, setAiSuggestLoading] = useState(false);
  const [aiSuggestNote, setAiSuggestNote] = useState("");
  const hydratedDraftRef = useRef(false);

  // Restore saved draft once on mount
  useEffect(() => {
    if (hydratedDraftRef.current) return;
    hydratedDraftRef.current = true;
    try {
      const raw = localStorage.getItem(THUMB_DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        imageFit?: "cover" | "fit";
        darkOverlay?: number;
        useCustomGrad?: boolean;
        gradStart?: string;
        gradEnd?: string;
        activeStamps?: ThumbStamp[];
        ytTheme?: "dark" | "light";
      };
      if (parsed.imageFit === "cover" || parsed.imageFit === "fit") setImageFit(parsed.imageFit);
      if (typeof parsed.darkOverlay === "number") setDarkOverlay(parsed.darkOverlay);
      if (typeof parsed.useCustomGrad === "boolean") setUseCustomGrad(parsed.useCustomGrad);
      if (typeof parsed.gradStart === "string") setGradStart(parsed.gradStart);
      if (typeof parsed.gradEnd === "string") setGradEnd(parsed.gradEnd);
      if (Array.isArray(parsed.activeStamps)) setActiveStamps(parsed.activeStamps);
      if (parsed.ytTheme === "dark" || parsed.ytTheme === "light") setYtTheme(parsed.ytTheme);
    } catch {
      // ignore
    }
  }, []);

  // Auto-save draft preferences
  useEffect(() => {
    if (!hydratedDraftRef.current) return;
    try {
      localStorage.setItem(
        THUMB_DRAFT_KEY,
        JSON.stringify({ imageFit, darkOverlay, useCustomGrad, gradStart, gradEnd, activeStamps, ytTheme })
      );
    } catch {
      // ignore
    }
  }, [imageFit, darkOverlay, useCustomGrad, gradStart, gradEnd, activeStamps, ytTheme]);

  const aspect = config.aspect || "16:9";
  const canvasW = aspect === "9:16" ? 720 : 1280;
  const canvasH = aspect === "9:16" ? 1280 : 720;

  const textPosX =
    typeof config.textPosX === "number"
      ? config.textPosX
      : config.layout === "center"
      ? 0.5
      : 0.08;
  const textPosY =
    typeof config.textPosY === "number"
      ? config.textPosY
      : config.layout === "bottom"
      ? 0.72
      : 0.48;

  const selectedBackdrop =
    STUDIO_BACKDROPS.find((b) => b.id === config.backdropId) || STUDIO_BACKDROPS[0];
  const activeImgSrc = config.customImageUrl || selectedBackdrop.src;

  useEffect(() => {
    if (!activeImgSrc) {
      setLoadedImage(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = activeImgSrc;
    img.onload = () => setLoadedImage(img);
    img.onerror = () => setLoadedImage(null);
  }, [activeImgSrc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvasW;
    const h = canvasH;

    // Background Gradient (preset backdrop or custom 2-color gradient)
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (useCustomGrad) {
      grad.addColorStop(0, gradStart);
      grad.addColorStop(1, gradEnd);
    } else {
      grad.addColorStop(0, selectedBackdrop.gradient[0]);
      grad.addColorStop(0.55, selectedBackdrop.gradient[1]);
      grad.addColorStop(1, selectedBackdrop.gradient[2]);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (loadedImage && loadedImage.naturalWidth > 0) {
      const imgAspect = loadedImage.naturalWidth / loadedImage.naturalHeight;
      const canvasAspect = w / h;
      let drawW = w;
      let drawH = h;
      if (imageFit === "cover") {
        if (imgAspect > canvasAspect) {
          drawW = h * imgAspect;
        } else {
          drawH = w / imgAspect;
        }
      } else {
        if (imgAspect > canvasAspect) {
          drawH = w / imgAspect;
        } else {
          drawW = h * imgAspect;
        }
      }
      ctx.drawImage(loadedImage, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
    }

    // Gallery dark overlay (0–70%)
    if (darkOverlay > 0) {
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(0.7, darkOverlay))})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Preset accent tint glow
    const activePreset = THUMB_PRESETS.find((p) => p.id === config.preset);
    if (activePreset?.glow) {
      const glow = ctx.createRadialGradient(w * 0.25, h * 0.3, 30, w * 0.25, h * 0.3, w * 0.6);
      glow.addColorStop(0, `${config.accentColor}44`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    // Vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.12, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, `rgba(6,9,19,${Math.max(0.1, config.vignette * 0.3)})`);
    vig.addColorStop(1, `rgba(4,6,14,${Math.min(0.94, config.vignette * 0.96)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (config.layout === "split") {
      const side = ctx.createLinearGradient(0, 0, w * 0.78, 0);
      side.addColorStop(0, "rgba(6,9,19,0.92)");
      side.addColorStop(0.7, "rgba(6,9,19,0.52)");
      side.addColorStop(1, "rgba(6,9,19,0)");
      ctx.fillStyle = side;
      ctx.fillRect(0, 0, w, h);
    } else if (config.layout === "bottom") {
      const bottomScrim = ctx.createLinearGradient(0, h * 0.35, 0, h);
      bottomScrim.addColorStop(0, "rgba(6,9,19,0)");
      bottomScrim.addColorStop(1, "rgba(6,9,19,0.95)");
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, 0, w, h);
    } else if (config.layout === "versus") {
      ctx.fillStyle = "rgba(6,9,19,0.65)";
      ctx.fillRect(0, 0, w / 2, h);
      ctx.strokeStyle = config.accentColor;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(w * 0.52, 0);
      ctx.lineTo(w * 0.48, h);
      ctx.stroke();
    }

    // Top-right Badge Tag (NEW / 4K / EP 1)
    if (config.badgeTag?.trim()) {
      const badge = config.badgeTag.trim().toUpperCase();
      ctx.save();
      ctx.font = `800 ${aspect === "9:16" ? 30 : 34}px "JetBrains Mono", "Noto Sans Devanagari", monospace`;
      const bm = ctx.measureText(badge);
      const bw = bm.width + 44;
      const bh = 54;
      const bx = w - bw - 34;
      const by = 32;
      ctx.fillStyle = config.accentColor;
      ctx.shadowColor = config.accentColor;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle =
        config.accentColor === "#FFFFFF" || config.accentColor === "#FACC15" || config.accentColor === "#22D3EE"
          ? "#060913"
          : "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge, bx + bw / 2, by + bh / 2 + 1);
      ctx.restore();
    }

    const words = (config.headline || "5 फ्री AI टूल्स").trim().toUpperCase().split(/\s+/);
    const lines: string[] = [];
    if (words.length <= 2) {
      lines.push(words.join(" "));
    } else {
      const mid = Math.ceil(words.length / 2);
      lines.push(words.slice(0, mid).join(" "));
      lines.push(words.slice(mid).join(" "));
    }

    const fontPx = aspect === "9:16" ? Math.round(config.fontSize * 0.78) : config.fontSize;
    const isCentered = config.layout === "center" || textPosX > 0.3;
    const x = textPosX * w;
    const y = textPosY * h;

    // Callout pill above headline
    if (config.callout.trim()) {
      ctx.save();
      ctx.font = `700 ${aspect === "9:16" ? 24 : 28}px "JetBrains Mono", "Noto Sans Devanagari", monospace`;
      const calloutText = config.callout.trim().toUpperCase();
      const metrics = ctx.measureText(calloutText);
      const boxW = metrics.width + 36;
      const boxH = 46;
      const boxX = isCentered ? Math.max(24, Math.min(w - boxW - 24, x - boxW / 2)) : Math.min(w - boxW - 24, x);
      const boxY = Math.max(24, y - fontPx * 0.9 - 58);

      ctx.fillStyle = config.accentColor;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 8);
      ctx.fill();
      ctx.fillStyle =
        config.accentColor === "#FFFFFF" || config.accentColor === "#FACC15" || config.accentColor === "#22D3EE"
          ? "#060913"
          : "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(calloutText, boxX + 18, boxY + boxH / 2 + 1);
      ctx.restore();
    }

    // Bold Draggable Headline
    ctx.save();
    ctx.font = `800 ${fontPx}px "Bricolage Grotesque", "Noto Sans Devanagari", system-ui, sans-serif`;
    ctx.textAlign = isCentered ? "center" : "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(10, Math.round(fontPx * 0.14));
    ctx.strokeStyle = "rgba(4,6,14,0.92)";
    ctx.shadowColor = activePreset?.glow ? config.accentColor : "rgba(0,0,0,0.78)";
    ctx.shadowBlur = activePreset?.glow ? 26 : 20;
    ctx.shadowOffsetY = 6;

    const lineGap = fontPx * 1.12;
    const startY = y - ((lines.length - 1) * lineGap) / 2;
    lines.forEach((line, idx) => {
      const ly = startY + idx * lineGap;
      ctx.strokeText(line, x, ly);
      ctx.fillStyle = idx === 1 ? config.accentColor : config.textColor;
      ctx.fillText(line, x, ly);
    });
    ctx.restore();

    if (config.subline.trim()) {
      ctx.save();
      ctx.font = `600 ${aspect === "9:16" ? 28 : 34}px "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif`;
      ctx.textAlign = isCentered ? "center" : "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#E2E8F0";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 12;
      const subY = Math.min(h - 32, startY + lines.length * lineGap + 12);
      ctx.fillText(config.subline.trim().toUpperCase(), x, subY);
      ctx.restore();
    }

    // Quick Stamps (emojis, ARROW ↗, and pure-symbol AI Logo watermark)
    let stampIdx = 0;
    for (const stamp of activeStamps) {
      if (stamp === "AI_LOGO") {
        const logoSize = aspect === "9:16" ? 72 : 84;
        drawAILogoOnCanvas(ctx, w - logoSize - 28, h - logoSize - 26, logoSize, logoVariant, neonPalette);
      } else if (stamp === "ARROW ↗") {
        ctx.save();
        ctx.font = `900 ${aspect === "9:16" ? 74 : 96}px system-ui, sans-serif`;
        ctx.fillStyle = "#FF3B30";
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 5;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        const ax = w - 42;
        const ay = Math.max(180, h - 130);
        ctx.strokeText("↗", ax, ay);
        ctx.fillText("↗", ax, ay);
        ctx.restore();
      } else {
        ctx.save();
        ctx.font = `${aspect === "9:16" ? 68 : 84}px system-ui, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        const sx = 34 + stampIdx * 96;
        const sy = h - 30;
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.shadowBlur = 14;
        ctx.fillText(stamp, sx, sy);
        ctx.restore();
        stampIdx += 1;
      }
    }

    ctx.strokeStyle = "rgba(34,211,238,0.22)";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    try {
      setPreviewUrl(canvas.toDataURL("image/png"));
    } catch {
      // ignore
    }
  }, [
    config,
    loadedImage,
    selectedBackdrop,
    canvasW,
    canvasH,
    aspect,
    textPosX,
    textPosY,
    imageFit,
    darkOverlay,
    useCustomGrad,
    gradStart,
    gradEnd,
    activeStamps,
    logoVariant,
    neonPalette,
  ]);

  const toggleStamp = (stamp: ThumbStamp) => {
    setActiveStamps((prev) =>
      prev.includes(stamp) ? prev.filter((s) => s !== stamp) : [...prev, stamp]
    );
  };

  const handleAiSuggest = async () => {
    if (aiSuggestLoading) return;
    setAiSuggestLoading(true);
    setAiSuggestNote("");
    try {
      const topic = config.previewTitle || config.headline || "Viral AI Creator Video";
      const res = await askFutureVerseAssistant({
        message: `Suggest ONE catchy YouTube thumbnail text & color combo for topic: "${topic}". Respond STRICTLY as valid JSON only (no markdown): {"headline":"2-4 punchy words","subline":"short 3-5 words","callout":"2 word tag","accent":"#22D3EE","gradStart":"#0F172A","gradEnd":"#7C3AED"}`,
        language: "Hinglish",
        channelName,
        niche: "YouTube Creator",
        history: [],
        memoryVault: { facts: [], customInstruction: "", chatHistory: [], updatedAt: new Date().toISOString() },
      });
      const jsonMatch = res.reply.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as {
          headline?: string;
          subline?: string;
          callout?: string;
          accent?: string;
          gradStart?: string;
          gradEnd?: string;
        };
        const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
        onChange({
          ...config,
          headline: parsed.headline?.slice(0, 32) || config.headline,
          subline: parsed.subline?.slice(0, 42) || config.subline,
          callout: parsed.callout?.slice(0, 22) || config.callout,
          accentColor: isHex(parsed.accent) ? parsed.accent : config.accentColor,
        });
        if (isHex(parsed.gradStart) && isHex(parsed.gradEnd)) {
          setGradStart(parsed.gradStart);
          setGradEnd(parsed.gradEnd);
          setUseCustomGrad(true);
        }
        setAiSuggestNote("AI suggested a fresh high-CTR text & gradient combo!");
      } else {
        setAiSuggestNote("Try again — AI returned plain text.");
      }
    } catch {
      setAiSuggestNote("AI Helper temporarily busy. Please retry.");
    } finally {
      setAiSuggestLoading(false);
    }
  };

  const handleResetCanvas = () => {
    setImageFit("cover");
    setDarkOverlay(0.25);
    setUseCustomGrad(false);
    setGradStart("#0F172A");
    setGradEnd("#6D28D9");
    setActiveStamps(["AI_LOGO"]);
    setAiSuggestNote("");
    onChange({
      ...config,
      headline: "5 फ्री AI टूल्स",
      subline: "बिना एक रुपया खर्च किए",
      callout: "2026 क्रिएटर गाइड",
      badgeTag: "4K",
      customImageUrl: undefined,
      accentColor: "#22D3EE",
      vignette: 0.65,
      fontSize: 104,
      textPosX: 0.08,
      textPosY: 0.48,
      layout: "split",
    });
  };

  const updatePosFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.14, Math.min(0.88, (e.clientY - rect.top) / rect.height));
    onChange({ ...config, textPosX: Number(nx.toFixed(3)), textPosY: Number(ny.toFixed(3)) });
  };

  const applyPreset = (preset: (typeof THUMB_PRESETS)[number]) => {
    onChange({
      ...config,
      preset: preset.id,
      accentColor: preset.accentColor,
      textColor: preset.textColor,
      vignette: preset.vignette,
      backdropId: preset.backdropId,
      badgeTag: preset.badgeTag,
      layout: preset.layout,
      textPosX: preset.layout === "center" ? 0.5 : 0.08,
      textPosY: preset.layout === "bottom" ? 0.72 : 0.48,
      customImageUrl: undefined,
    });
  };

  const handleUploadBackdrop = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onChange({ ...config, customImageUrl: url });
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `future-verse-ai-thumbnail-${aspect.replace(":", "x")}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();

    if (onSaveHistory) {
      onSaveHistory({
        category: "thumbnail",
        title: config.headline || "Thumbnail",
        subtitle: `${aspect} · ${config.badgeTag || "PNG"}`,
        content: `${config.headline} — ${config.subline} (${config.callout})`,
        payload: config,
      });
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* बायाँ कैनवास और प्रीव्यू */}
      <div className="xl:col-span-7 space-y-6">
        <div className="rounded-2xl fv-glass p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Thumbnail Maker ({canvasW}×{canvasH})</span>
            </h2>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#060A14] border border-white/10">
                {(["16:9", "9:16"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onChange({ ...config, aspect: ratio })}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono cursor-pointer ${
                      aspect === ratio
                        ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/40"
                        : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {ratio === "16:9" ? "16:9" : "9:16 Shorts"}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportPng}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 text-xs font-bold text-white flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-cyan-500/20"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .png</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-white/[0.1] bg-[#04060D] p-2 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={canvasW}
              height={canvasH}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updatePosFromPointer(e);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updatePosFromPointer(e);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className={`rounded-lg touch-none cursor-grab active:cursor-grabbing select-none ${
                aspect === "9:16"
                  ? "w-full max-w-[320px] aspect-[9/16]"
                  : "w-full h-auto block aspect-video"
              }`}
            />
          </div>
        </div>

        <div className="rounded-2xl fv-glass p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Feed Preview
            </h3>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setYtTheme((t) => (t === "dark" ? "light" : "dark"))}
                className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                  ytTheme === "light"
                    ? "bg-white text-slate-900 border-slate-300"
                    : "bg-[#0F0F0F] text-white border-white/15"
                }`}
              >
                YT {ytTheme === "dark" ? "Dark" : "Light"}
              </button>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#060A14] border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setFeedMode("desktop")}
                  className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer ${
                    feedMode === "desktop" ? "bg-white/10 text-white" : "text-[#94A3B8]"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>डेस्कटॉप</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFeedMode("mobile")}
                  className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer ${
                    feedMode === "mobile" ? "bg-white/10 text-white" : "text-[#94A3B8]"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>मोबाइल</span>
                </button>
              </div>
            </div>
          </div>

          <div
            className={`rounded-xl p-3 border transition-colors ${
              feedMode === "mobile" ? "max-w-[300px]" : "max-w-[390px]"
            } ${
              ytTheme === "light"
                ? "bg-white border-slate-300 text-slate-900"
                : "bg-[#0F0F0F] border-white/15 text-white"
            }`}
          >
            <div
              className={`relative rounded-lg overflow-hidden bg-black border border-white/[0.08] ${
                aspect === "9:16" ? "aspect-[9/16] max-w-[200px]" : "aspect-video"
              }`}
            >
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="YouTube फ़ीड थंबनेल प्रीव्यू"
                  className="w-full h-full object-cover"
                />
              )}
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 font-mono text-[11px] tabular-nums text-white">
                {aspect === "9:16" ? "0:45" : "08:42"}
              </span>
            </div>
            <div className="mt-3 flex gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 to-violet-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                {channelName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-1">
                <p
                  className={`text-sm font-semibold line-clamp-2 leading-snug ${
                    ytTheme === "light" ? "text-slate-900" : "text-white"
                  }`}
                >
                  {config.previewTitle}
                </p>
                <p className={`text-xs ${ytTheme === "light" ? "text-slate-600" : "text-[#94A3B8]"}`}>
                  {channelName} · 14K व्यूज़ · 2 घंटे पहले
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* दायाँ डिज़ाइन कंट्रोल पैनल */}
      <div className="xl:col-span-5 rounded-2xl fv-glass p-5 sm:p-6 space-y-5">
        <h3 className="font-display text-base font-semibold text-white">
          स्टाइल प्रीसेट, बैज व टेक्स्ट
        </h3>

        {/* 5 Ready-Made Thumbnail Presets */}
        <div className="space-y-2">
          <label className="block text-xs text-[#94A3B8]">Style Presets</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {THUMB_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border cursor-pointer truncate transition-colors ${
                  config.preset === p.id
                    ? "bg-cyan-500/20 border-cyan-400 text-white"
                    : "bg-[#060A14] border-white/[0.08] text-[#CBD5E1] hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">
              मुख्य बड़ी हेडिंग (Hindi / English)
            </label>
            <input
              type="text"
              value={config.headline}
              onChange={(e) => onChange({ ...config, headline: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/[0.1] text-sm font-semibold text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {/* Badge Tag Selector */}
          <div className="space-y-2">
            <label className="block text-xs text-[#94A3B8]">Badge Tag (कोने का बैज)</label>
            <div className="flex flex-wrap items-center gap-1.5">
              {BADGE_PRESETS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    onChange({ ...config, badgeTag: config.badgeTag === tag ? "" : tag })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer ${
                    config.badgeTag === tag
                      ? "bg-violet-500/30 border-violet-400 text-white"
                      : "bg-[#060A14] border-white/[0.08] text-[#94A3B8]"
                  }`}
                >
                  {tag}
                </button>
              ))}
              <input
                type="text"
                value={config.badgeTag || ""}
                onChange={(e) => onChange({ ...config, badgeTag: e.target.value.slice(0, 12) })}
                placeholder="Custom"
                className="w-24 px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/10 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">रंगीन कॉलआउट टैग</label>
              <input
                type="text"
                value={config.callout}
                onChange={(e) => onChange({ ...config, callout: e.target.value })}
                placeholder="2026 अपडेट"
                className="w-full px-3.5 py-2 rounded-xl bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">नीचे की सब-लाइन</label>
              <input
                type="text"
                value={config.subline}
                onChange={(e) => onChange({ ...config, subline: e.target.value })}
                placeholder="बिना वॉटरमार्क"
                className="w-full px-3.5 py-2 rounded-xl bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">फ़ीड प्रीव्यू टाइटल</label>
            <input
              type="text"
              value={config.previewTitle}
              onChange={(e) => onChange({ ...config, previewTitle: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">लेआउट डिज़ाइन</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "split", label: "बायाँ स्प्लिट" },
                  { id: "center", label: "सेंटर फोकस" },
                  { id: "bottom", label: "नीचे की पट्टी" },
                  { id: "versus", label: "VS तुलना" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...config,
                      layout: item.id,
                      textPosX: item.id === "center" ? 0.5 : 0.08,
                      textPosY: item.id === "bottom" ? 0.72 : 0.48,
                    })
                  }
                  className={`py-2 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    config.layout === item.id
                      ? "bg-cyan-500/20 border-cyan-400 text-white"
                      : "bg-[#060A14] border-white/[0.08] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs text-[#94A3B8] mb-1.5">
                <span>टेक्स्ट साइज</span>
                <span className="font-mono tabular-nums text-white">{config.fontSize}px</span>
              </div>
              <input
                type="range"
                min={76}
                max={142}
                value={config.fontSize}
                onChange={(e) => onChange({ ...config, fontSize: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8] mb-1.5">
                <span>डार्क शैडो</span>
                <span className="font-mono tabular-nums text-white">
                  {Math.round(config.vignette * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={0.95}
                step={0.05}
                value={config.vignette}
                onChange={(e) => onChange({ ...config, vignette: Number(e.target.value) })}
                className="w-full accent-violet-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-2">हाइलाइट रंग</label>
            <div className="flex items-center gap-2.5">
              {ACCENTS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`हाइलाइट रंग ${hex}`}
                  onClick={() => onChange({ ...config, accentColor: hex })}
                  className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                    config.accentColor === hex ? "border-white scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-2">बैकग्राउंड चुनें</label>
            <div className="grid grid-cols-3 gap-2">
              {STUDIO_BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() =>
                    onChange({ ...config, backdropId: bg.id, customImageUrl: undefined })
                  }
                  className={`h-14 rounded-lg border overflow-hidden relative text-[10px] font-medium text-white flex items-end p-1.5 cursor-pointer ${
                    config.backdropId === bg.id && !config.customImageUrl
                      ? "border-cyan-400"
                      : "border-white/[0.1] hover:border-white/[0.25]"
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${bg.gradient[0]}, ${bg.gradient[1]})`,
                  }}
                >
                  {bg.src && (
                    <img
                      src={bg.src}
                      alt={bg.label}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-65"
                    />
                  )}
                  <span className="relative z-10 truncate">{bg.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Stamps (incl. pure-symbol AI Logo stamp) */}
          <div className="space-y-2">
            <label className="block text-xs text-[#94A3B8]">Quick Stamps &amp; AI Logo Watermark</label>
            <div className="flex flex-wrap gap-1.5">
              {STAMP_OPTIONS.map((st) => {
                const active = activeStamps.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleStamp(st.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      active
                        ? "bg-cyan-500/25 border-cyan-400 text-white"
                        : "bg-[#060A14] border-white/[0.08] text-[#CBD5E1] hover:text-white"
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Color Custom Gradient Picker */}
          <div className="rounded-xl bg-[#060A14] border border-white/[0.08] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#CBD5E1] font-medium">Custom 2-Color Gradient</span>
              <button
                type="button"
                onClick={() => setUseCustomGrad((v) => !v)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono border cursor-pointer ${
                  useCustomGrad
                    ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                    : "bg-white/5 border-white/10 text-[#94A3B8]"
                }`}
              >
                {useCustomGrad ? "ACTIVE" : "OFF"}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                <input
                  type="color"
                  value={gradStart}
                  onChange={(e) => {
                    setGradStart(e.target.value);
                    setUseCustomGrad(true);
                  }}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
                <span>Start</span>
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                <input
                  type="color"
                  value={gradEnd}
                  onChange={(e) => {
                    setGradEnd(e.target.value);
                    setUseCustomGrad(true);
                  }}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
                <span>End</span>
              </label>
            </div>
          </div>

          {/* Upload + Cover/Fit + Dark Overlay 0-70% */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#060A14] border border-cyan-400/30 hover:border-cyan-400 text-xs font-medium text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                <span>{config.customImageUrl ? "फोटो बदलें" : "अपनी फोटो अपलोड करें"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBackdrop}
                  className="hidden"
                />
              </label>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#060A14] border border-white/10">
                {(["cover", "fit"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setImageFit(m)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize cursor-pointer ${
                      imageFit === m ? "bg-cyan-500/25 text-cyan-200" : "text-[#94A3B8]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8] mb-1">
                <span>Dark Overlay (Gallery Readability)</span>
                <span className="font-mono tabular-nums text-white">{Math.round(darkOverlay * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.7}
                step={0.05}
                value={darkOverlay}
                onChange={(e) => setDarkOverlay(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            {/* AI Helper + Reset */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={aiSuggestLoading}
                onClick={() => void handleAiSuggest()}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500/25 to-violet-600/25 hover:brightness-110 border border-cyan-400/45 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {aiSuggestLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-cyan-300" />}
                <span>AI Suggest Text &amp; Colors</span>
              </button>
              <button
                type="button"
                onClick={handleResetCanvas}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 text-xs font-medium text-[#CBD5E1] hover:text-rose-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
            {aiSuggestNote && <p className="text-[11px] text-emerald-300">{aiSuggestNote}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
