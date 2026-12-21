import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Palette,
  RotateCcw,
  Sliders,
  Type,
  Undo2,
  X,
} from "lucide-react";
import {
  DEFAULT_STUDIO_EDITOR,
  FilterPresetId,
  StudioEditorState,
  SubtitlePosition,
} from "../types/studio";

export const FILTER_PRESETS: Array<{
  id: FilterPresetId;
  label: string;
  brightness: number;
  contrast: number;
  saturation: number;
  vignette: number;
}> = [
  { id: "original", label: "Original", brightness: 100, contrast: 100, saturation: 100, vignette: 0.35 },
  { id: "cinematic", label: "Cinematic", brightness: 96, contrast: 122, saturation: 112, vignette: 0.65 },
  { id: "neon-cyber", label: "Neon Cyber", brightness: 105, contrast: 132, saturation: 165, vignette: 0.55 },
  { id: "vintage", label: "Vintage", brightness: 98, contrast: 92, saturation: 72, vignette: 0.72 },
  { id: "high-contrast", label: "High Contrast", brightness: 104, contrast: 145, saturation: 118, vignette: 0.45 },
  { id: "bw", label: "B&W", brightness: 102, contrast: 128, saturation: 0, vignette: 0.6 },
];

export function buildCanvasFilterString(editor: StudioEditorState): string {
  const sepia = editor.filterPreset === "vintage" ? "sepia(0.32)" : "";
  const hue = editor.filterPreset === "neon-cyber" ? "hue-rotate(-14deg)" : "";
  return `brightness(${editor.brightness}%) contrast(${editor.contrast}%) saturate(${editor.saturation}%) ${sepia} ${hue}`.trim();
}

interface LiveStudioEditorProps {
  mode: "photo" | "video";
  state: StudioEditorState;
  photoSrc?: string;
  activeSubtitleText?: string;
  onChange: (next: StudioEditorState) => void;
  onChangeSubtitleText?: (nextText: string) => void;
  onClose?: () => void;
  onExportVideo?: () => void;
}

const COLOR_SWATCHES = ["#FFFFFF", "#22D3EE", "#A855F7", "#FACC15", "#F43F5E", "#10B981"];

export const LiveStudioEditor: React.FC<LiveStudioEditorProps> = ({
  mode,
  state,
  photoSrc,
  activeSubtitleText,
  onChange,
  onChangeSubtitleText,
  onClose,
  onExportVideo,
}) => {
  const [historyStack, setHistoryStack] = useState<StudioEditorState[]>([]);
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);

  const commitChange = (patch: Partial<StudioEditorState>) => {
    setHistoryStack((prev) => [...prev.slice(-14), state]);
    onChange({ ...state, ...patch });
  };

  const handleUndo = () => {
    if (historyStack.length === 0) return;
    const prev = historyStack[historyStack.length - 1];
    setHistoryStack((s) => s.slice(0, -1));
    onChange(prev);
  };

  const handleReset = () => {
    setHistoryStack((prev) => [...prev.slice(-14), state]);
    onChange({ ...DEFAULT_STUDIO_EDITOR, aspect: state.aspect });
  };

  useEffect(() => {
    if (mode !== "photo" || !photoSrc) {
      setLoadedImg(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = photoSrc;
    img.onload = () => setLoadedImg(img);
  }, [mode, photoSrc]);

  useEffect(() => {
    if (mode !== "photo" || !loadedImg || !photoCanvasRef.current) return;
    const canvas = photoCanvasRef.current;
    const dims: Record<"16:9" | "9:16" | "1:1", [number, number]> = {
      "16:9": [1280, 720],
      "9:16": [720, 1280],
      "1:1": [1080, 1080],
    };
    const [w, h] = dims[state.aspect];
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.filter = buildCanvasFilterString(state);

    // Cover fit
    const imgRatio = loadedImg.width / loadedImg.height;
    const canvasRatio = w / h;
    let sw = loadedImg.width;
    let sh = loadedImg.height;
    let sx = 0;
    let sy = 0;
    if (imgRatio > canvasRatio) {
      sw = loadedImg.height * canvasRatio;
      sx = (loadedImg.width - sw) / 2;
    } else {
      sh = loadedImg.width / canvasRatio;
      sy = (loadedImg.height - sh) / 2;
    }
    ctx.drawImage(loadedImg, sx, sy, sw, sh, 0, 0, w, h);
    ctx.restore();

    // Glow/Vignette
    if (state.vignette > 0.02) {
      const vig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.28,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, `rgba(2,6,23,${Math.min(0.92, state.vignette)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    // Custom Text Overlay
    if (state.overlayText.trim()) {
      ctx.save();
      ctx.font = `800 ${state.overlaySize * 1.4}px "Noto Sans Devanagari", "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(4, state.overlaySize * 0.22);
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.shadowColor = state.overlayColor;
      ctx.shadowBlur = 16;
      const ox = state.overlayPosX * w;
      const oy = state.overlayPosY * h;
      ctx.strokeText(state.overlayText.trim(), ox, oy);
      ctx.fillStyle = state.overlayColor;
      ctx.fillText(state.overlayText.trim(), ox, oy);
      ctx.restore();
    }
  }, [mode, loadedImg, state]);

  const handleExportPhoto = () => {
    const canvas = photoCanvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `future-verse-edited-photo-${Date.now()}.png`;
    link.click();
  };

  return (
    <div className="rounded-2xl bg-[#0B1020]/95 backdrop-blur-md border border-cyan-400/25 p-4 sm:p-5 space-y-5 shadow-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <h3 className="font-display text-sm sm:text-base font-bold text-white">
            Live Studio Editor · {mode === "photo" ? "फोटो एडिट करें" : "3D/4D वीडियो एडिट करें"}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={historyStack.length === 0}
            onClick={handleUndo}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs text-[#CBD5E1] flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#CBD5E1] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="एडिटर बंद करें"
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Canvas for Photo mode */}
      {mode === "photo" && photoSrc && (
        <div className="rounded-xl bg-[#04060D] border border-white/10 p-2 sm:p-3 flex items-center justify-center">
          <canvas
            ref={photoCanvasRef}
            className={`rounded-lg shadow-2xl max-h-[380px] w-auto ${
              state.aspect === "9:16"
                ? "aspect-[9/16]"
                : state.aspect === "1:1"
                ? "aspect-square"
                : "aspect-video max-w-full"
            }`}
          />
        </div>
      )}

      {/* Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Aspect Ratio + Filters */}
        <div className="rounded-xl bg-[#070A14] border border-white/[0.08] p-4 space-y-4">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[#CBD5E1]">Aspect Ratio</span>
            <div className="grid grid-cols-3 gap-2">
              {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => commitChange({ aspect: ratio })}
                  className={`py-2 rounded-lg text-xs font-mono border cursor-pointer transition-colors ${
                    state.aspect === ratio
                      ? "bg-cyan-500/20 border-cyan-400 text-white"
                      : "bg-[#0D1220] border-white/[0.08] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
              <Palette className="w-3.5 h-3.5 text-purple-300" />
              <span>Color Filter Presets</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {FILTER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    commitChange({
                      filterPreset: preset.id,
                      brightness: preset.brightness,
                      contrast: preset.contrast,
                      saturation: preset.saturation,
                      vignette: preset.vignette,
                    })
                  }
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer truncate ${
                    state.filterPreset === preset.id
                      ? "bg-purple-500/25 border-purple-400 text-white"
                      : "bg-[#0D1220] border-white/[0.07] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px] text-[#94A3B8]">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Brightness</span>
                <span className="font-mono text-white">{state.brightness}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                value={state.brightness}
                onChange={(e) => onChange({ ...state, brightness: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Contrast</span>
                <span className="font-mono text-white">{state.contrast}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                value={state.contrast}
                onChange={(e) => onChange({ ...state, contrast: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Saturation</span>
                <span className="font-mono text-white">{state.saturation}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                value={state.saturation}
                onChange={(e) => onChange({ ...state, saturation: Number(e.target.value) })}
                className="w-full accent-purple-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Glow / Vignette</span>
                <span className="font-mono text-white">{Math.round(state.vignette * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.05}
                value={state.vignette}
                onChange={(e) => onChange({ ...state, vignette: Number(e.target.value) })}
                className="w-full accent-purple-400"
              />
            </label>
          </div>
        </div>

        {/* Speed/Trim, Subtitle Editor, & Text Overlay */}
        <div className="rounded-xl bg-[#070A14] border border-white/[0.08] p-4 space-y-4">
          {mode === "video" && (
            <>
              <div className="grid grid-cols-2 gap-3 text-[11px] text-[#94A3B8]">
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Speed</span>
                    <span className="font-mono text-cyan-300">{state.speed.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.1}
                    value={state.speed}
                    onChange={(e) => onChange({ ...state, speed: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Trim Duration</span>
                    <span className="font-mono text-cyan-300">{state.trimDurationSec}s</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={60}
                    step={1}
                    value={state.trimDurationSec}
                    onChange={(e) =>
                      onChange({ ...state, trimDurationSec: Number(e.target.value) })
                    }
                    className="w-full accent-purple-400"
                  />
                </label>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                <span className="text-xs font-medium text-[#CBD5E1]">Live Subtitle Editor</span>
                {onChangeSubtitleText && (
                  <input
                    type="text"
                    value={activeSubtitleText || ""}
                    onChange={(e) => onChangeSubtitleText(e.target.value)}
                    placeholder="Subtitle..."
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0D1220] border border-white/10 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(["top", "center", "bottom"] as SubtitlePosition[]).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => commitChange({ subtitlePosition: pos })}
                        className={`px-2 py-1 rounded text-[11px] capitalize cursor-pointer border ${
                          state.subtitlePosition === pos
                            ? "bg-cyan-500/20 border-cyan-400 text-white"
                            : "bg-[#0D1220] border-white/[0.07] text-[#94A3B8]"
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {COLOR_SWATCHES.slice(0, 4).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => commitChange({ subtitleColor: hex })}
                        aria-label={`Subtitle color ${hex}`}
                        className={`w-5 h-5 rounded-full border cursor-pointer ${
                          state.subtitleColor === hex ? "border-white scale-110" : "border-white/20"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
                  <span>Size</span>
                  <input
                    type="range"
                    min={24}
                    max={52}
                    value={state.subtitleSize}
                    onChange={(e) => onChange({ ...state, subtitleSize: Number(e.target.value) })}
                    className="flex-1 accent-cyan-400"
                  />
                  <span className="font-mono text-white w-9 text-right">{state.subtitleSize}px</span>
                </label>
              </div>
            </>
          )}

          {/* Text & Sticker / Watermark Overlay */}
          <div className={`space-y-2 ${mode === "video" ? "pt-2 border-t border-white/[0.07]" : ""}`}>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
              <Type className="w-3.5 h-3.5 text-cyan-300" />
              <span>Custom Text / Watermark Overlay</span>
            </div>
            <input
              type="text"
              value={state.overlayText}
              onChange={(e) => onChange({ ...state, overlayText: e.target.value })}
              placeholder="Text / Watermark..."
              className="w-full px-3 py-1.5 rounded-lg bg-[#0D1220] border border-white/10 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => commitChange({ overlayColor: hex })}
                  aria-label={`Overlay color ${hex}`}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    state.overlayColor === hex ? "border-white scale-110" : "border-white/20"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <label className="flex items-center gap-1.5 ml-auto text-[11px] text-[#94A3B8]">
                <span>Size</span>
                <input
                  type="range"
                  min={18}
                  max={64}
                  value={state.overlaySize}
                  onChange={(e) => onChange({ ...state, overlaySize: Number(e.target.value) })}
                  className="w-20 accent-cyan-400"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[11px] text-[#94A3B8]">
              <label className="space-y-0.5">
                <span>Horizontal (X)</span>
                <input
                  type="range"
                  min={0.1}
                  max={0.9}
                  step={0.02}
                  value={state.overlayPosX}
                  onChange={(e) => onChange({ ...state, overlayPosX: Number(e.target.value) })}
                  className="w-full accent-purple-400"
                />
              </label>
              <label className="space-y-0.5">
                <span>Vertical (Y)</span>
                <input
                  type="range"
                  min={0.08}
                  max={0.92}
                  step={0.02}
                  value={state.overlayPosY}
                  onChange={(e) => onChange({ ...state, overlayPosY: Number(e.target.value) })}
                  className="w-full accent-purple-400"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Export Final Edited Button */}
      <div className="flex justify-end">
        {mode === "photo" ? (
          <button
            type="button"
            onClick={handleExportPhoto}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 hover:brightness-110 text-xs font-bold text-white flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            <Download className="w-4 h-4" />
            <span>Export Final Edited Photo (.png)</span>
          </button>
        ) : (
          onExportVideo && (
            <button
              type="button"
              onClick={onExportVideo}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 hover:brightness-110 text-xs font-bold text-white flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
            >
              <Download className="w-4 h-4" />
              <span>Export Final Edited Video (.mp4/.webm)</span>
            </button>
          )
        )}
      </div>
    </div>
  );
};
