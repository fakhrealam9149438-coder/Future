import React, { useState } from "react";
import {
  Check,
  Loader2,
  Lock,
  Megaphone,
  Palette,
  RotateCcw,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Unlock,
} from "lucide-react";
import { ChatModelId } from "../types/studio";
import {
  DEV_ACCENT_OPTIONS,
  parseDevCommand,
  useLiveDevConfig,
} from "../utils/devConfigStore";
import { verifyDeveloperPasscode } from "../utils/geminiClient";
import { setDeveloperMode, useDailyUsage } from "../utils/usageLimits";

interface DevPasscodeGateProps {
  title?: string;
  subtitle?: string;
  onUnlocked?: () => void;
  compact?: boolean;
}

export const DevPasscodeGate: React.FC<DevPasscodeGateProps> = ({
  title = "Developer Access Locked",
  subtitle = "Code Studio aur Live Dev Controls sirf authorized developer ke liye locked hain. Continue karne ke liye DEV passcode enter karein.",
  onUnlocked,
  compact = false,
}) => {
  const [passcode, setPasscode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");

  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = passcode.trim();
    if (!trimmed || verifying) return;
    setVerifying(true);
    setError("");
    try {
      const res = await verifyDeveloperPasscode(trimmed);
      if (res.ok) {
        setDeveloperMode(true);
        setPasscode("");
        if (onUnlocked) onUnlocked();
      } else {
        setError("Galat Developer Passcode.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className={
        compact
          ? "rounded-xl bg-[#070A12] border border-cyan-400/25 p-3.5 space-y-2.5"
          : "max-w-lg mx-auto my-8 rounded-2xl bg-[#0A0F1E]/95 border border-cyan-400/30 p-6 sm:p-8 space-y-5 shadow-2xl fv-glass"
      }
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1 min-w-0">
          <h3 className={compact ? "text-sm font-semibold text-white" : "font-display text-lg font-semibold text-white"}>
            {title}
          </h3>
          <p className="text-xs text-[#94A3B8] leading-relaxed">{subtitle}</p>
        </div>
      </div>

      <form onSubmit={handleUnlock} className="flex flex-col sm:flex-row gap-2">
        <input
          type="password"
          value={passcode}
          onChange={(e) => {
            setPasscode(e.target.value);
            setError("");
          }}
          placeholder="Enter Developer Passcode..."
          autoComplete="off"
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#060913] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!passcode.trim() || verifying}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unlock className="w-4 h-4" />}
          <span>Unlock</span>
        </button>
      </form>

      {error && (
        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
};

export const DevControlPanel: React.FC = () => {
  const { isDevMode } = useDailyUsage();
  const { config, updateConfig, resetConfig } = useLiveDevConfig();
  const [commandInput, setCommandInput] = useState("");
  const [commandFeedback, setCommandFeedback] = useState("");
  const [commandOk, setCommandOk] = useState(true);
  const [savedToast, setSavedToast] = useState(false);

  if (!isDevMode) {
    return (
      <DevPasscodeGate
        compact
        title="Developer Panel (Locked)"
        subtitle="Live Dev Command bar, theme accents, feature toggles aur Code Studio unlock karne ke liye passcode daalein."
      />
    );
  }

  const handleRunCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseDevCommand(commandInput, config);
    setCommandOk(res.didMatch);
    setCommandFeedback(res.summary);
    if (res.didMatch) {
      updateConfig(() => res.next);
      setCommandInput("");
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 1600);
    }
  };

  return (
    <div className="space-y-4 pt-3 border-t border-cyan-400/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-300" />
          <span>Live Dev Command & Control Panel</span>
        </div>
        <div className="flex items-center gap-2">
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-mono">
              <Check className="w-3 h-3" /> Live Applied
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              resetConfig();
              setCommandFeedback("All live dev settings reset to default.");
              setCommandOk(true);
            }}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/35 text-[11px] text-amber-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset to Default</span>
          </button>
        </div>
      </div>

      {/* Natural Language Live Command Bar */}
      <form onSubmit={handleRunCommand} className="space-y-1.5">
        <label className="text-[11px] font-medium text-[#CBD5E1] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
          <span>Live Command (Hindi / English — No Redeploy Needed)</span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="e.g. 'accent green', 'voice off', 'video tab off', 'banner v2 live!'"
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#060913] border border-cyan-400/30 text-xs text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!commandInput.trim()}
            className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-slate-950 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Apply</span>
          </button>
        </div>
        {commandFeedback && (
          <p className={`text-[11px] ${commandOk ? "text-emerald-300" : "text-amber-300"}`}>
            {commandFeedback}
          </p>
        )}
      </form>

      {/* Theme Accent Color Override + Custom RGB Glow Picker */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-medium text-[#CBD5E1] flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-cyan-300" />
          <span>Live Theme Accent & Custom RGB Glow</span>
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {DEV_ACCENT_OPTIONS.map((opt) => {
            const active = config.accentPreset === opt.id && !config.glowColor;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateConfig((prev) => ({ ...prev, accentPreset: opt.id, glowColor: "" }))}
                className={`p-2 rounded-lg border text-left transition-all cursor-pointer space-y-1.5 ${
                  active
                    ? "bg-white/10 border-cyan-400/70"
                    : "bg-[#060913] border-white/[0.08] hover:border-white/25"
                }`}
              >
                <span className="block h-2 w-full rounded-full" style={{ background: opt.swatch }} />
                <span className="block text-[10px] font-medium text-white truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#060913] border border-white/10 text-[11px] text-[#CBD5E1]">
            <span>Glow Color</span>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={config.glowColor || "#22d3ee"}
                onChange={(e) => updateConfig((prev) => ({ ...prev, glowColor: e.target.value }))}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
              />
              {config.glowColor && (
                <button
                  type="button"
                  onClick={() => updateConfig((prev) => ({ ...prev, glowColor: "" }))}
                  className="text-[10px] text-rose-300 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </label>

          <label className="flex flex-col gap-1 px-2.5 py-1.5 rounded-lg bg-[#060913] border border-white/10 text-[10px] text-[#CBD5E1]">
            <div className="flex justify-between">
              <span>BG Darkness</span>
              <span className="font-mono text-cyan-300">{config.bgDarkness}%</span>
            </div>
            <input
              type="range"
              min={40}
              max={100}
              value={config.bgDarkness}
              onChange={(e) => updateConfig((prev) => ({ ...prev, bgDarkness: Number(e.target.value) }))}
              className="accent-cyan-400 cursor-pointer"
            />
          </label>

          <div className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#060913] border border-white/10">
            {(["slow", "normal", "fast"] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => updateConfig((prev) => ({ ...prev, glowSpeed: spd }))}
                className={`flex-1 py-1 rounded text-[10px] font-semibold capitalize cursor-pointer ${
                  config.glowSpeed === spd
                    ? "bg-cyan-500/20 border border-cyan-400/50 text-cyan-200"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {spd}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Default Active Model & Feature Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-[#CBD5E1] flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-cyan-300" />
            <span>Default Active Model</span>
          </label>
          <select
            value={config.defaultModel}
            onChange={(e) =>
              updateConfig((prev) => ({
                ...prev,
                defaultModel: e.target.value as ChatModelId,
              }))
            }
            className="w-full px-3 py-2 rounded-lg bg-[#060913] border border-white/10 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="gemini">Gemini 3.5 Flash Lite (Default)</option>
            <option value="openrouter/free">OpenRouter Auto Free (openrouter/free)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-[#CBD5E1]">Feature Toggles</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {([
              { key: "voiceOutput", label: "Voice" },
              { key: "creatorTools", label: "Creator" },
              { key: "videoTab", label: "Video" },
              { key: "webSearch", label: "Search" },
            ] as const).map((item) => {
              const on = config.features[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    updateConfig((prev) => ({
                      ...prev,
                      features: { ...prev.features, [item.key]: !prev.features[item.key] },
                    }))
                  }
                  className={`py-2 px-1.5 rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer ${
                    on
                      ? "bg-emerald-500/15 border-emerald-400/45 text-emerald-200"
                      : "bg-rose-500/10 border-rose-400/35 text-rose-200"
                  }`}
                >
                  {item.label}: {on ? "ON" : "OFF"}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Welcome Message & What's New Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-[#CBD5E1]">App Welcome Message</label>
          <input
            type="text"
            value={config.welcomeMessage}
            onChange={(e) => updateConfig((prev) => ({ ...prev, welcomeMessage: e.target.value }))}
            placeholder="Default greeting..."
            className="w-full px-3 py-2 rounded-lg bg-[#060913] border border-white/10 text-xs text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-[#CBD5E1] flex items-center gap-1">
            <Megaphone className="w-3 h-3 text-cyan-300" />
            <span>What&apos;s New Banner Text</span>
          </label>
          <input
            type="text"
            value={config.whatsNewBanner}
            onChange={(e) => updateConfig((prev) => ({ ...prev, whatsNewBanner: e.target.value }))}
            placeholder="Leave empty to hide banner..."
            className="w-full px-3 py-2 rounded-lg bg-[#060913] border border-white/10 text-xs text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Custom AI System Instructions */}
      <div className="space-y-1">
        <label className="text-[11px] font-medium text-[#CBD5E1]">Live AI System Instructions</label>
        <textarea
          rows={2}
          value={config.customSystemInstruction}
          onChange={(e) =>
            updateConfig((prev) => ({ ...prev, customSystemInstruction: e.target.value }))
          }
          placeholder="Extra instructions applied to every chat reply live (no redeploy needed)..."
          className="w-full px-3 py-2 rounded-lg bg-[#060913] border border-white/10 text-xs text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none resize-y"
        />
      </div>
    </div>
  );
};
