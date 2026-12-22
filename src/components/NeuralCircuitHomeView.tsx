import React, { useEffect, useState } from "react";
import {
  Activity,
  Brain,
  Cpu,
  Languages,
  MessageSquare,
  Settings,
  Sparkles,
  Square,
  Terminal,
  Volume2,
  Workflow,
} from "lucide-react";
import { StudioSettings } from "../types/studio";
import { getActiveVoiceEngineLabel, speakWithStudioVoice, stopStudioVoice } from "../utils/hindiVoice";
import { pushSystemLog, useSystemLogs } from "../utils/systemLog";
import { useStudioTheme } from "../utils/themeStore";
import { playUiClick } from "../utils/uiSound";
import { AILogo } from "./AILogo";

interface NeuralCircuitHomeViewProps {
  settings: StudioSettings;
  memoryFactsCount: number;
  isSpeaking: boolean;
  onSpeakingChange: (speaking: boolean) => void;
  onOpenMemory: () => void;
  onOpenAgents: () => void;
  onOpenSoul: () => void;
  onOpenChat: () => void;
  onOpenTranslate: () => void;
  onOpenSettings: () => void;
}

const ORB_DOT_ANGLES_OUTER = Array.from({ length: 24 }, (_, i) => (i * 360) / 24);
const ORB_DOT_ANGLES_MID = Array.from({ length: 16 }, (_, i) => (i * 360) / 16 + 11);

export const NeuralCircuitHomeView: React.FC<NeuralCircuitHomeViewProps> = ({
  settings,
  memoryFactsCount,
  isSpeaking,
  onSpeakingChange,
  onOpenMemory,
  onOpenAgents,
  onOpenSoul,
  onOpenChat,
  onOpenTranslate,
  onOpenSettings,
}) => {
  const { logoVariant, neonPalette, liteMode } = useStudioTheme();
  const logs = useSystemLogs();
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [orbNotice, setOrbNotice] = useState<string>("");

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      pushSystemLog("Network connection restored", "ok");
    };
    const goOffline = () => {
      setOnline(false);
      pushSystemLog("Offline mode active (Browser Voice)", "warn");
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const voiceLabel = getActiveVoiceEngineLabel(settings);
  const activeModel =
    typeof window !== "undefined" && localStorage.getItem("fv_chat_model") === "openrouter/free"
      ? "OpenRouter Auto Free"
      : "Gemini 3.5 Flash Lite";
  const orbState = !online ? "error" : isSpeaking ? "speaking" : "idle";

  const handleVoiceCheck = () => {
    playUiClick();
    if (isSpeaking) {
      stopStudioVoice();
      onSpeakingChange(false);
      return;
    }
    setOrbNotice("");
    const sample =
      settings.voiceGender === "female"
        ? "नमस्ते! Future Verse AI Neural Core सक्रिय है। मैं आपकी कैसे मदद करूँ?"
        : "नमस्ते! Future Verse AI Neural Core सक्रिय है। बताइए, आज क्या बनाएँ?";
    speakWithStudioVoice({
      text: sample,
      settings,
      onStart: () => onSpeakingChange(true),
      onEnd: () => onSpeakingChange(false),
      onError: () => onSpeakingChange(false),
      onFallbackNotice: (notice) => setOrbNotice(notice),
    });
  };

  const leftNodes = [
    {
      id: "memory",
      title: "MEMORY",
      sub: `${memoryFactsCount} Facts`,
      icon: Brain,
      yPct: 16,
      onClick: () => {
        playUiClick();
        pushSystemLog("Opened Memory Vault", "info");
        onOpenMemory();
      },
    },
    {
      id: "skills",
      title: "SKILLS",
      sub: "15 Agents",
      icon: Workflow,
      yPct: 39,
      onClick: () => {
        playUiClick();
        pushSystemLog("Opened 15-Agent Studio", "info");
        onOpenAgents();
      },
    },
    {
      id: "soul",
      title: "SOUL",
      sub: "Persona",
      icon: Sparkles,
      yPct: 62,
      onClick: () => {
        playUiClick();
        pushSystemLog("Opened AI Persona Chat", "info");
        onOpenSoul();
      },
    },
    {
      id: "settings",
      title: "SETTINGS",
      sub: "Triple Voice",
      icon: Settings,
      yPct: 85,
      onClick: () => {
        playUiClick();
        onOpenSettings();
      },
    },
  ];

  return (
    <div className="space-y-5 fv-reveal">
      {/* Main Neural Circuit Hero Surface */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--fv-border)] bg-gradient-to-br from-[#050a0f] via-[#081214] to-[#050a0f] p-4 sm:p-7 shadow-2xl">
        {/* Subtle circuit grid overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "34px 34px",
          }}
        />
        {/* Ambient radial neon wash synced to active theme */}
        <div
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full blur-3xl opacity-35"
          style={{ background: "radial-gradient(circle, var(--fv-accent-1), transparent 70%)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full blur-3xl opacity-25"
          style={{ background: "radial-gradient(circle, var(--fv-accent-2), transparent 70%)" }}
        />

        {/* Top header bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: online ? "var(--fv-accent-1)" : "#ef4444",
                boxShadow: online ? "0 0 10px var(--fv-accent-1)" : "0 0 10px #ef4444",
              }}
            />
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/90 truncate">
              FUTURE VERSE · NEURAL CIRCUIT
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full border border-white/15 bg-white/[0.05] font-mono text-[10px] font-semibold text-cyan-200 whitespace-nowrap">
            v4.2 Ultra
          </span>
        </div>

        {/* Circuit Layout: Left 4 Nodes + SVG Trace Lines + Center/Right Neural Orb */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[190px_72px_1fr] items-center gap-4 md:gap-0 py-6 sm:py-8">
          {/* Left Column: 4 Glowing Hex/Pill Circuit Buttons */}
          <div className="grid grid-cols-2 md:grid-cols-1 gap-2.5 sm:gap-3.5 order-2 md:order-1">
            {leftNodes.map((node) => {
              const Icon = node.icon;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={node.onClick}
                  className="group relative flex items-center gap-2.5 px-3.5 py-2.5 sm:py-3 rounded-2xl bg-[#07131a]/90 border border-white/12 hover:border-cyan-400/60 transition-all text-left cursor-pointer fv-tactile overflow-hidden"
                  style={{
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 24px -14px rgba(0,0,0,0.8)",
                  }}
                >
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-white/15 transition-transform group-hover:scale-105"
                    style={{
                      background:
                        "linear-gradient(135deg, color-mix(in srgb, var(--fv-accent-1) 24%, transparent), color-mix(in srgb, var(--fv-accent-2) 18%, transparent))",
                      boxShadow: "0 0 14px color-mix(in srgb, var(--fv-accent-1) 22%, transparent)",
                    }}
                  >
                    <Icon className="w-4 h-4 text-white" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block font-mono text-[11px] font-bold tracking-wider text-white truncate">
                      {node.title}
                    </span>
                    <span className="block text-[10px] text-[#94A3B8] truncate">{node.sub}</span>
                  </div>
                  <span
                    className="hidden md:block w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: "var(--fv-accent-1)",
                      boxShadow: "0 0 8px var(--fv-accent-1)",
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Glowing SVG Circuit Connector Lines (Desktop/Tablet) */}
          <div className="hidden md:flex items-center justify-center h-[280px] order-2 pointer-events-none">
            <svg viewBox="0 0 72 280" className="w-full h-full overflow-visible" fill="none">
              <defs>
                <linearGradient id="fvCircuitGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="var(--fv-accent-1)" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="var(--fv-accent-2)" stopOpacity="0.7" />
                </linearGradient>
              </defs>
              {[34, 104, 174, 244].map((y, idx) => (
                <g key={y}>
                  <path
                    d={`M 0 ${y} C 28 ${y}, 34 140, 72 140`}
                    stroke="url(#fvCircuitGrad)"
                    strokeWidth="1.6"
                    strokeDasharray="6 6"
                    className={liteMode ? "" : "fv-circuit-flow"}
                    style={{ animationDelay: `${idx * 0.25}s` }}
                  />
                  <circle cx="0" cy={y} r="3" fill="var(--fv-accent-1)" />
                </g>
              ))}
              <circle cx="72" cy="140" r="4" fill="var(--fv-accent-1)" opacity="0.9" />
            </svg>
          </div>

          {/* Center/Right Hero: Dotted Animated Neural Orb */}
          <div className="flex flex-col items-center justify-center gap-5 order-1 md:order-3">
            <button
              type="button"
              onClick={handleVoiceCheck}
              aria-label={isSpeaking ? "Stop speaking" : "Tap Neural Orb to test voice"}
              className="relative w-52 h-52 sm:w-64 sm:h-64 flex items-center justify-center cursor-pointer focus:outline-none group"
            >
              {/* Soft outer halo */}
              <div
                className={`absolute inset-4 rounded-full opacity-35 blur-2xl transition-transform duration-300 ${
                  isSpeaking && !liteMode ? "scale-125" : "group-hover:scale-110"
                }`}
                style={{
                  background:
                    "radial-gradient(circle, var(--fv-accent-1) 0%, var(--fv-accent-2) 55%, transparent 75%)",
                }}
              />

              {/* Pure SVG Dotted Neural Orb */}
              <svg viewBox="0 0 240 240" className="w-full h-full">
                <defs>
                  <radialGradient id="fvOrbCore" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="var(--fv-accent-1)" stopOpacity="0.28" />
                    <stop offset="55%" stopColor="var(--fv-accent-2)" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#050a0f" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <circle cx="120" cy="120" r="98" fill="url(#fvOrbCore)" />

                {/* Outer dashed ring */}
                <g
                  className={
                    liteMode
                      ? ""
                      : isSpeaking
                      ? "fv-orb-spin-fast"
                      : "fv-orb-spin"
                  }
                  style={{ transformOrigin: "120px 120px" }}
                >
                  <circle
                    cx="120"
                    cy="120"
                    r="102"
                    fill="none"
                    stroke="var(--fv-accent-1)"
                    strokeWidth="1.2"
                    strokeOpacity="0.45"
                    strokeDasharray="4 10"
                  />
                  {ORB_DOT_ANGLES_OUTER.map((deg, idx) => {
                    const rad = (deg * Math.PI) / 180;
                    const x = 120 + Math.cos(rad) * 92;
                    const y = 120 + Math.sin(rad) * 92;
                    return (
                      <circle
                        key={`o-${deg}`}
                        cx={x}
                        cy={y}
                        r={idx % 3 === 0 ? 2.6 : 1.5}
                        fill={idx % 4 === 0 ? "var(--fv-accent-2)" : "var(--fv-accent-1)"}
                        opacity={idx % 3 === 0 ? 0.95 : 0.55}
                      />
                    );
                  })}
                </g>

                {/* Middle counter-rotating dotted ring */}
                <g
                  className={liteMode ? "" : "fv-orb-spin-rev"}
                  style={{ transformOrigin: "120px 120px" }}
                >
                  <circle
                    cx="120"
                    cy="120"
                    r="72"
                    fill="none"
                    stroke="var(--fv-accent-2)"
                    strokeWidth="1.4"
                    strokeOpacity="0.5"
                    strokeDasharray="18 12"
                  />
                  {ORB_DOT_ANGLES_MID.map((deg, idx) => {
                    const rad = (deg * Math.PI) / 180;
                    const x = 120 + Math.cos(rad) * 72;
                    const y = 120 + Math.sin(rad) * 72;
                    return (
                      <circle
                        key={`m-${deg}`}
                        cx={x}
                        cy={y}
                        r={idx % 2 === 0 ? 2.2 : 1.2}
                        fill="var(--fv-accent-1)"
                        opacity="0.85"
                      />
                    );
                  })}
                </g>

                {/* Inner glowing pulse ring */}
                <circle
                  cx="120"
                  cy="120"
                  r="52"
                  fill="rgba(5, 10, 15, 0.72)"
                  stroke="var(--fv-accent-1)"
                  strokeWidth="1.6"
                  strokeOpacity={isSpeaking ? "0.95" : "0.6"}
                />
              </svg>

              {/* Center Pure-Symbol AI Logo Core */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <AILogo
                  size={62}
                  variant={logoVariant}
                  palette={neonPalette}
                  state={orbState}
                />
                <span className="mt-1.5 font-mono text-[10px] tracking-[0.22em] uppercase text-cyan-200/90">
                  {isSpeaking ? "SPEAKING" : online ? "READY" : "OFFLINE"}
                </span>
              </div>
            </button>

            {/* Primary Actions below orb */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  onOpenChat();
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-cyan-500/20 fv-tactile"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Open Chat</span>
              </button>
              <button
                type="button"
                onClick={handleVoiceCheck}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer fv-tactile ${
                  isSpeaking
                    ? "bg-rose-500/20 border-rose-400/50 text-rose-200"
                    : "bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-white"
                }`}
              >
                {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
                <span>{isSpeaking ? "Stop Speaking" : "Test Voice"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  onOpenTranslate();
                }}
                className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-xs font-medium text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer fv-tactile"
              >
                <Languages className="w-3.5 h-3.5 text-cyan-300" />
                <span>Translate</span>
              </button>
            </div>

            {orbNotice && (
              <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 px-3 py-1 rounded-full text-center max-w-sm">
                {orbNotice}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Two Compact Dark-Glass Telemetry Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: INTELLIGENCE BRIEF */}
        <div className="rounded-2xl border border-[var(--fv-border)] bg-[#081214]/92 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-300" />
              <h2 className="font-mono text-xs font-bold tracking-widest uppercase text-white">
                INTELLIGENCE BRIEF
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-300">
              <Activity className="w-3 h-3" />
              {online ? "ONLINE" : "OFFLINE"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#050a0f] border border-white/[0.07] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#64748B]">Active AI Model</p>
              <p className="mt-1 font-semibold text-white truncate">{activeModel}</p>
            </div>
            <div className="rounded-xl bg-[#050a0f] border border-white/[0.07] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#64748B]">Voice Engine</p>
              <p className="mt-1 font-semibold text-cyan-200 truncate">{voiceLabel}</p>
            </div>
            <div className="rounded-xl bg-[#050a0f] border border-white/[0.07] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#64748B]">Autonomous Agents</p>
              <p className="mt-1 font-mono font-bold text-white">15 Active</p>
            </div>
            <div className="rounded-xl bg-[#050a0f] border border-white/[0.07] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#64748B]">Memory Synced</p>
              <p className="mt-1 font-mono font-bold text-white">{memoryFactsCount} Facts</p>
            </div>
          </div>
        </div>

        {/* Card 2: SYSTEM LOG */}
        <div className="rounded-2xl border border-[var(--fv-border)] bg-[#081214]/92 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-300" />
              <h2 className="font-mono text-xs font-bold tracking-widest uppercase text-white">
                SYSTEM LOG
              </h2>
            </div>
            <span className="text-[10px] font-mono text-[#64748B]">LIVE</span>
          </div>

          <div className="rounded-xl bg-[#050a0f] border border-white/[0.07] p-3 max-h-[126px] overflow-y-auto space-y-1.5 font-mono text-[11px]">
            {logs.map((entry) => (
              <div key={entry.id} className="flex items-start gap-2 leading-snug">
                <span className="text-[#64748B] shrink-0">{entry.time}</span>
                <span
                  className={
                    entry.level === "ok"
                      ? "text-emerald-300"
                      : entry.level === "warn"
                      ? "text-amber-300"
                      : "text-cyan-200"
                  }
                >
                  &gt; {entry.text}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
