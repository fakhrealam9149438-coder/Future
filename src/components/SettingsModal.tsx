import React, { useEffect, useRef, useState } from "react";
import {
  BatteryCharging,
  Brain,
  Check,
  Code2,
  Download,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Tv,
  Unlock,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import {
  StudioLanguage,
  StudioSettings,
  VoiceEngineId,
  VoiceGender,
  VoiceProfileId,
} from "../types/studio";
import { verifyDeveloperPasscode } from "../utils/geminiClient";
import {
  EDGE_NEURAL_VOICES,
  formatVoiceOptionLabel,
  loadAutoPitchSpeed,
  loadEdgeVoiceId,
  loadElevenLabsGender,
  loadElevenLabsVoiceId,
  loadVoiceEngine,
  loadVoiceProfile,
  resolveVoicePlaybackConfig,
  saveAutoPitchSpeed,
  saveEdgeVoiceId,
  saveElevenLabsGender,
  saveElevenLabsVoiceId,
  saveVoiceEngine,
  saveVoiceProfile,
  sortVoicesForSelector,
  speakWithStudioVoice,
  stopStudioVoice,
  VOICE_ENGINE_OPTIONS,
  VOICE_PROFILES,
} from "../utils/hindiVoice";
import {
  NEON_PALETTES,
  STUDIO_DENSITIES,
  STUDIO_FONT_SIZES,
  STUDIO_THEMES,
  useStudioTheme,
} from "../utils/themeStore";
import { setDeveloperMode, useDailyUsage } from "../utils/usageLimits";
import { exportFullBackupJson, importFullBackupJson } from "../utils/workspaceStore";
import { AILogo } from "./AILogo";
import { DevControlPanel } from "./DevControlPanel";

interface SettingsModalProps {
  isOpen: boolean;
  settings: StudioSettings;
  memoryFactsCount: number;
  initialSection?: "all" | "voice";
  onClearMemory: () => Promise<void> | void;
  onClose: () => void;
  onSave: (next: StudioSettings) => void;
  onResetAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  memoryFactsCount,
  initialSection = "all",
  onClearMemory,
  onClose,
  onSave,
  onResetAll,
}) => {
  const [confirmClearMem, setConfirmClearMem] = useState(false);
  const [memoryClearedToast, setMemoryClearedToast] = useState(false);
  const { isDevMode } = useDailyUsage();
  const {
    theme,
    setTheme,
    fontSize,
    setFontSize,
    density,
    setDensity,
    logoVariant,
    setLogoVariant,
    neonPalette,
    setNeonPalette,
    liteMode,
    toggleLiteMode,
  } = useStudioTheme();
  const [showDevPrompt, setShowDevPrompt] = useState(false);
  const [devCodeInput, setDevCodeInput] = useState("");
  const [devVerifying, setDevVerifying] = useState(false);
  const [devError, setDevError] = useState("");
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [backupNotice, setBackupNotice] = useState<string>("");
  const [voiceNotice, setVoiceNotice] = useState<string>("");
  const [testPitch, setTestPitch] = useState<number>(0.72);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const voiceSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setDraft({
      ...settings,
      voiceEngine: settings.voiceEngine || loadVoiceEngine(),
      elevenLabsGender: settings.elevenLabsGender || loadElevenLabsGender(),
      elevenLabsVoiceId: settings.elevenLabsVoiceId ?? loadElevenLabsVoiceId(),
      edgeVoiceId: settings.edgeVoiceId || loadEdgeVoiceId(),
      voiceProfile: settings.voiceProfile || loadVoiceProfile(),
      autoPitchSpeed:
        typeof settings.autoPitchSpeed === "boolean"
          ? settings.autoPitchSpeed
          : loadAutoPitchSpeed(),
    });
    setTestPitch(settings.voiceGender === "female" ? 1.12 : 0.72);
    setVoiceNotice("");
    if (isOpen && initialSection === "voice") {
      window.setTimeout(() => {
        voiceSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }, [settings, isOpen, initialSection]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  if (!isOpen) return null;

  const activeEngine: VoiceEngineId = draft.voiceEngine || loadVoiceEngine();
  const activeProfileId: VoiceProfileId = draft.voiceProfile || loadVoiceProfile();
  const autoPitchSpeed =
    typeof draft.autoPitchSpeed === "boolean" ? draft.autoPitchSpeed : loadAutoPitchSpeed();

  const handleEngineChange = (engine: VoiceEngineId) => {
    saveVoiceEngine(engine);
    setVoiceNotice("");
    setDraft((prev) => ({ ...prev, voiceEngine: engine }));
  };

  const handleElevenLabsGenderChange = (gender: VoiceGender) => {
    saveElevenLabsGender(gender);
    setDraft((prev) => ({ ...prev, elevenLabsGender: gender, voiceGender: gender }));
  };

  const handleElevenLabsVoiceIdChange = (voiceId: string) => {
    saveElevenLabsVoiceId(voiceId);
    setDraft((prev) => ({ ...prev, elevenLabsVoiceId: voiceId }));
  };

  const handleEdgeVoiceChange = (voiceId: string) => {
    saveEdgeVoiceId(voiceId);
    const meta = EDGE_NEURAL_VOICES.find((v) => v.id === voiceId);
    setDraft((prev) => ({
      ...prev,
      edgeVoiceId: voiceId,
      voiceGender: meta ? meta.gender : prev.voiceGender,
    }));
  };

  const handleProfileChange = (profileId: VoiceProfileId) => {
    const profile = VOICE_PROFILES.find((p) => p.id === profileId) || VOICE_PROFILES[0];
    saveVoiceProfile(profileId);
    try {
      localStorage.setItem("fv_voice_gender", profile.gender);
    } catch {
      // ignore
    }
    setTestPitch(profile.gender === "female" ? 1.12 : profile.basePitch);
    setDraft((prev) => ({
      ...prev,
      voiceProfile: profileId,
      voiceGender: profile.gender,
      voiceName: "",
      speechPitch: profile.basePitch,
      speechRate: profile.baseRate,
    }));
  };

  const handleGenderChange = (gender: VoiceGender) => {
    const mapped: VoiceProfileId = gender === "female" ? "female" : "ai-male";
    handleProfileChange(mapped);
  };

  const handleToggleAutoPitchSpeed = (enabled: boolean) => {
    saveAutoPitchSpeed(enabled);
    setDraft((prev) => ({ ...prev, autoPitchSpeed: enabled }));
  };

  const runVoiceSampleTest = (gender: VoiceGender) => {
    setVoiceNotice("");
    const clampedMalePitch = Math.max(0.62, Math.min(0.85, testPitch));
    const sampleSettings: StudioSettings = {
      ...draft,
      voiceGender: gender,
      voiceProfile: gender === "female" ? "female" : activeProfileId === "alex" ? "alex" : "ai-male",
      elevenLabsGender: gender,
      edgeVoiceId:
        gender === "female"
          ? draft.language === "English"
            ? "en-IN-NeerjaNeural"
            : "hi-IN-SwaraNeural"
          : draft.language === "English"
          ? "en-IN-PrabhatNeural"
          : "hi-IN-MadhurNeural",
      speechPitch: gender === "female" ? Math.max(1.04, testPitch) : clampedMalePitch,
      speechRate: gender === "female" ? 1.0 : 0.96,
      autoPitchSpeed: false,
    };
    speakWithStudioVoice({
      text:
        gender === "female"
          ? "नमस्ते! मैं Future Verse AI हूँ — यह प्राकृतिक महिला आवाज़ का लाइव टेस्ट है।"
          : "नमस्ते! मैं Future Verse AI हूँ — यह गहरी पुरुष आवाज़ का लाइव टेस्ट है।",
      settings: sampleSettings,
      onFallbackNotice: (notice) => setVoiceNotice(notice),
    });
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const res = importFullBackupJson(text);
      if (res.ok) {
        setBackupNotice(`Restored ${res.count} items! Reloading...`);
        window.setTimeout(() => window.location.reload(), 900);
      } else {
        setBackupNotice(res.error || "Invalid backup file.");
      }
    } catch {
      setBackupNotice("Could not read backup file.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 500);
  };

  const handleExportSettings = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      channelName: draft.channelName,
      channelNiche: draft.channelNiche,
      language: draft.language,
      voiceGender: draft.voiceGender,
      defaultAspect: draft.defaultAspect,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "future-verse-ai-profile.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const voiceConfig = resolveVoicePlaybackConfig(voices, draft, draft.language);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0D1322]/95 border border-white/10 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] sticky top-0 bg-[#0D1322]/95 backdrop-blur-md z-10">
          <div>
            <h2 id="settings-title" className="font-display text-lg font-semibold text-white">
              Future Verse AI सेटिंग्स
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Voice Gender (Male / Female), हिंदी/इंग्लिश आवाज़ और चैनल प्रोफ़ाइल
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="सेटिंग्स बंद करें"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-7">
          {/* आवाज़ और Triple Voice Engine v4.2 */}
          <section ref={voiceSectionRef} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Volume2 className="w-4 h-4 text-cyan-400" />
                <h3>Triple Voice Engine v4.2 (Ultra)</h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => runVoiceSampleTest("male")}
                  className="px-2.5 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-medium text-cyan-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Test Male</span>
                </button>
                <button
                  type="button"
                  onClick={() => runVoiceSampleTest("female")}
                  className="px-2.5 py-1 rounded-md bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/35 text-[11px] font-medium text-fuchsia-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Test Female</span>
                </button>
                <button
                  type="button"
                  onClick={() => stopStudioVoice()}
                  className="px-2.5 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-[11px] font-medium text-rose-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3 h-3" />
                  <span>Stop</span>
                </button>
              </div>
            </div>

            {/* 3-Pill Triple Voice Engine Switcher */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#CBD5E1]">Voice Engine Mode (Auto-Fallback Active)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {VOICE_ENGINE_OPTIONS.map((opt) => {
                  const active = activeEngine === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleEngineChange(opt.id)}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? "bg-gradient-to-br from-cyan-500/20 to-violet-600/20 border-cyan-400 text-white shadow-md shadow-cyan-500/15"
                          : "bg-[#070A12] border-white/[0.08] text-[#CBD5E1] hover:border-white/25"
                      }`}
                    >
                      <span className="block text-xs font-semibold truncate">{opt.label}</span>
                      <span className="block text-[10px] font-mono text-cyan-300/90 mt-0.5">
                        {opt.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
              {voiceNotice && (
                <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3 py-1.5">
                  {voiceNotice}
                </p>
              )}
            </div>

            {/* ElevenLabs Controls */}
            {activeEngine === "elevenlabs" && (
              <div className="rounded-xl bg-[#070A12] border border-cyan-400/25 p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {(["male", "female"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleElevenLabsGenderChange(g)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                        (draft.elevenLabsGender || draft.voiceGender) === g
                          ? "bg-cyan-500/20 border-cyan-400 text-white"
                          : "bg-black/30 border-white/10 text-[#94A3B8] hover:text-white"
                      }`}
                    >
                      {g === "male" ? "Male Preset (Adam)" : "Female Preset (Rachel)"}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-[11px] text-[#CBD5E1] mb-1">
                    Custom ElevenLabs Voice ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={draft.elevenLabsVoiceId || ""}
                    onChange={(e) => handleElevenLabsVoiceIdChange(e.target.value)}
                    placeholder="Leave blank for default preset voice ID"
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-[#64748B]">
                    Uses ELEVENLABS_API_KEY on server. Auto-falls back to Edge Neural → Browser if unavailable.
                  </p>
                </div>
              </div>
            )}

            {/* Edge Neural Controls */}
            {activeEngine === "edge" && (
              <div className="rounded-xl bg-[#070A12] border border-cyan-400/25 p-3.5 space-y-2">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Edge Neural Voice (Free &amp; Unlimited)
                </label>
                <select
                  value={draft.edgeVoiceId || (draft.voiceGender === "female" ? "hi-IN-SwaraNeural" : "hi-IN-MadhurNeural")}
                  onChange={(e) => handleEdgeVoiceChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  {EDGE_NEURAL_VOICES.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.label} · {ev.id}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Pitch Test Slider */}
            <div className="rounded-xl bg-[#070A12] border border-white/[0.08] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
                <span>Pitch Test Slider (Male clamped 0.62–0.85)</span>
                <span className="font-mono tabular-nums text-cyan-300">{testPitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.62}
                max={1.25}
                step={0.01}
                value={testPitch}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTestPitch(val);
                  setDraft((prev) => ({
                    ...prev,
                    speechPitch: prev.voiceGender === "male" ? Math.max(0.62, Math.min(0.85, val)) : val,
                  }));
                }}
                className="w-full accent-cyan-400"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#CBD5E1]">Voice Profile</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {VOICE_PROFILES.map((profile) => {
                  const active = activeProfileId === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => handleProfileChange(profile.id)}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? "bg-cyan-500/20 border-cyan-400 text-white shadow-md shadow-cyan-500/15"
                          : "bg-[#070A12] border-white/[0.08] text-[#CBD5E1] hover:border-white/25"
                      }`}
                    >
                      <span className="block text-xs font-semibold truncate">{profile.label}</span>
                      <span className="block text-[10px] font-mono text-[#94A3B8] mt-0.5">
                        Pitch {profile.basePitch.toFixed(2)} · {profile.baseRate.toFixed(2)}x
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-voice-gender" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Voice Gender (Fallback Sync)
                </label>
                <select
                  id="settings-voice-gender"
                  value={draft.voiceGender}
                  onChange={(e) => handleGenderChange(e.target.value as VoiceGender)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070A12] border border-white/10 text-sm text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="male">Male (पुरुष · गहरी आवाज़)</option>
                  <option value="female">Female (महिला)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  असिस्टेंट की मुख्य भाषा
                </label>
                <select
                  value={draft.language}
                  onChange={(e) => setDraft({ ...draft, language: e.target.value as StudioLanguage })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070A12] border border-white/10 text-sm text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="Hindi">हिंदी (hi-IN)</option>
                  <option value="Hinglish">हिंग्लिश (हिंदी + इंग्लिश)</option>
                  <option value="English">इंग्लिश (en-US)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="settings-voice-select" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                आवाज़ चुनें (Browser Voice Selector)
              </label>
              <select
                id="settings-voice-select"
                value={draft.voiceName}
                onChange={(e) => setDraft({ ...draft, voiceName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#070A12] border border-white/10 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="">
                  {draft.voiceGender === "male"
                    ? "ऑटो (पुरुष · Madhur / Hemant / Rishi / Alex)"
                    : "ऑटो (महिला · Swara / Kalpana / Neerja)"}
                </option>
                {sortVoicesForSelector(voices, draft.voiceGender, draft.language).map((v) => (
                  <option key={`${v.name}-${v.lang}`} value={v.name}>
                    {formatVoiceOptionLabel(v)}
                  </option>
                ))}
              </select>
              {voiceConfig.voice && (
                <p className="mt-1 text-[11px] text-[#64748B] truncate">
                  सक्रिय आवाज़: {voiceConfig.voice.name} ({voiceConfig.voice.lang}) · पिच{" "}
                  {voiceConfig.pitch.toFixed(2)} · गति {voiceConfig.rate.toFixed(2)}x
                  {voiceConfig.fallbackTuningActive ? " (ऑटो डीप ट्यूनिंग)" : ""}
                </p>
              )}
              {voiceConfig.deepMaleFallbackHint && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-400/35 text-[11px] font-medium text-amber-200">
                  {voiceConfig.deepMaleFallbackHint}
                </p>
              )}
            </div>

            {/* Auto Pitch & Speed Toggle */}
            <div className="rounded-xl bg-[#070A12] border border-white/[0.08] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">Auto Pitch &amp; Speed (Mood-Reactive)</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {autoPitchSpeed
                      ? "Auto Pitch & Speed Active — replies adapt dynamically to jokes, action & serious explanations."
                      : "Manual mode — drag sliders below to customize pitch and speed."}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={autoPitchSpeed}
                    onChange={(e) => handleToggleAutoPitchSpeed(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400"
                  />
                  <span className="text-[11px] font-mono text-cyan-300">
                    {autoPitchSpeed ? "ON" : "OFF"}
                  </span>
                </label>
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-4 transition-opacity ${
                  autoPitchSpeed ? "opacity-45 pointer-events-none" : "opacity-100"
                }`}
              >
                <div>
                  <div className="flex justify-between text-xs text-[#CBD5E1] mb-1.5">
                    <span>बोलने की गति (Rate)</span>
                    <span className="font-mono tabular-nums text-[#94A3B8]">
                      {draft.speechRate.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.4}
                    step={0.01}
                    disabled={autoPitchSpeed}
                    value={draft.speechRate}
                    onChange={(e) => setDraft({ ...draft, speechRate: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#CBD5E1] mb-1.5">
                    <span>आवाज़ की गहराई / पिच (Pitch)</span>
                    <span className="font-mono tabular-nums text-[#94A3B8]">
                      {draft.speechPitch.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.35}
                    step={0.01}
                    disabled={autoPitchSpeed}
                    value={draft.speechPitch}
                    onChange={(e) => setDraft({ ...draft, speechPitch: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.autoSpeak}
                onChange={(e) => setDraft({ ...draft, autoSpeak: e.target.checked })}
                className="w-4 h-4 accent-cyan-400"
              />
              <span className="text-sm text-[#CBD5E1]">
                Future Verse AI के हर जवाब को अपने-आप बोलकर सुनाएँ (Auto-Speak)
              </span>
            </label>
          </section>

          <hr className="border-white/[0.07]" />

          {/* चैनल प्रोफ़ाइल */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Tv className="w-4 h-4 text-cyan-400" />
              <h3>चैनल प्रोफ़ाइल</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  आपके चैनल का नाम
                </label>
                <input
                  type="text"
                  value={draft.channelName}
                  onChange={(e) => setDraft({ ...draft, channelName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070A12] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
                  placeholder="जैसे: Future Verse AI"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  चैनल का विषय (Niche)
                </label>
                <input
                  type="text"
                  value={draft.channelNiche}
                  onChange={(e) => setDraft({ ...draft, channelNiche: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070A12] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
                  placeholder="जैसे: टेक, फाइनेंस, एजुकेशन, गेमिंग"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <Sliders className="w-3.5 h-3.5" />
              <span>बिना लॉगिन या PIN के सभी AI फ़ीचर तुरंत उपलब्ध हैं।</span>
            </div>
          </section>

          <hr className="border-white/[0.07]" />

          {/* #28 + v4.2 Pure-Symbol Logo, 3 Neon Palettes, Lite Mode & UI Customization */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Palette className="w-4 h-4 text-cyan-400" />
              <h3>Logo, Neon Themes &amp; UI Customization</h3>
            </div>

            {/* Compact 2-Pill Logo Picker beside 3 Glowing Neon Color Dots */}
            <div className="rounded-xl bg-[#070A12] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#CBD5E1]">AI Logo Style (Pure Symbol)</p>
                <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-black/45 border border-white/[0.08]">
                  {(
                    [
                      { id: "infinity", label: "Infinity Prism" },
                      { id: "star", label: "Quantum Star" },
                    ] as const
                  ).map((opt) => {
                    const active = logoVariant === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLogoVariant(opt.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? "bg-white/12 text-white border border-cyan-400/55 shadow-sm"
                            : "text-[#94A3B8] hover:text-white border border-transparent"
                        }`}
                      >
                        <AILogo size={18} variant={opt.id} palette={neonPalette} state="idle" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#CBD5E1]">Neon Color</p>
                <div className="flex items-center gap-2.5">
                  {NEON_PALETTES.map((pal) => {
                    const active = neonPalette === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        title={pal.label}
                        aria-label={`Neon theme ${pal.label}`}
                        onClick={() => setNeonPalette(pal.id)}
                        className={`w-8 h-8 rounded-full transition-transform cursor-pointer border-2 ${
                          active ? "border-white scale-110 shadow-lg" : "border-white/20 hover:scale-105"
                        }`}
                        style={{
                          background: pal.swatch,
                          boxShadow: active ? `0 0 14px ${pal.colors[0]}` : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Lite Mode (Battery Saver) Toggle */}
            <div className="rounded-xl bg-[#070A12] border border-white/[0.08] p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <BatteryCharging className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">Lite Mode (Battery Saver)</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    Pauses background particles &amp; ambient logo animations for ultra-smooth 4GB RAM speed.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleLiteMode}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer shrink-0 transition-colors ${
                  liteMode
                    ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                    : "bg-white/5 border-white/10 text-[#CBD5E1] hover:text-white"
                }`}
              >
                {liteMode ? "ON" : "OFF"}
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#CBD5E1]">Base Surface Theme</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {STUDIO_THEMES.map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                        active
                          ? "bg-white/[0.08] border-cyan-400/70 shadow-lg shadow-cyan-500/15"
                          : "bg-[#070A12] border-white/[0.08] hover:border-white/25"
                      }`}
                    >
                      <span
                        className="block h-3 w-full rounded-full"
                        style={{ background: opt.swatch }}
                      />
                      <span className="block text-[11px] font-medium text-white truncate">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#CBD5E1]">Font Size</p>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#070A12] border border-white/[0.08]">
                  {STUDIO_FONT_SIZES.map((opt) => {
                    const active = fontSize === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFontSize(opt.id)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                            : "text-[#94A3B8] hover:text-white border border-transparent"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#CBD5E1]">Layout Density</p>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#070A12] border border-white/[0.08]">
                  {STUDIO_DENSITIES.map((opt) => {
                    const active = density === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDensity(opt.id)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                            : "text-[#94A3B8] hover:text-white border border-transparent"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <hr className="border-white/[0.07]" />

          {/* #24 Long-Term Memory Management */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Brain className="w-4 h-4 text-cyan-400" />
                <h3>Long-Term Memory</h3>
              </div>
              <span className="text-[11px] font-mono text-cyan-200 bg-cyan-500/10 border border-cyan-400/25 px-2 py-0.5 rounded-full">
                {memoryFactsCount} saved
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Future Verse AI aapka naam, preferences aur recent topics localStorage mein yaad rakhta hai. Memory sirf tabhi clear hogi jab aap niche tap karenge.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!confirmClearMem ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearMem(true)}
                  className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/35 text-xs font-medium text-rose-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{memoryClearedToast ? "Memory Cleared!" : "Clear Memory"}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearMemory();
                      setConfirmClearMem(false);
                      setMemoryClearedToast(true);
                      window.setTimeout(() => setMemoryClearedToast(false), 2000);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Haan, Clear Karo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearMem(false)}
                    className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#CBD5E1] cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </section>

          <hr className="border-white/[0.07]" />

          {/* #23 About Developer Card + #31 Discrete Developer Access */}
          <section className="rounded-2xl bg-gradient-to-br from-cyan-500/10 via-[#0A1020] to-violet-600/15 border border-cyan-400/25 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
                  <Code2 className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                      About Developer
                    </p>
                    {isDevMode && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 whitespace-nowrap">
                        Unlimited (Dev Mode)
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-sm sm:text-base font-semibold text-white">
                    Future Verse AI — Developed by Ayan
                  </h4>
                  <p className="text-xs text-[#CBD5E1]">
                    Developer / Creator: <span className="font-semibold text-white">Ayan (अयान)</span>
                  </p>
                </div>
              </div>

              {isDevMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setDeveloperMode(false);
                    setShowDevPrompt(false);
                    setDevError("");
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 text-[11px] text-[#CBD5E1] hover:text-rose-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Lock className="w-3 h-3" />
                  <span>Normal Mode</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowDevPrompt((v) => !v);
                    setDevError("");
                  }}
                  className="px-2 py-1 rounded-lg text-[10px] text-[#64748B] hover:text-cyan-300 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Unlock className="w-3 h-3" />
                  <span>Developer Access</span>
                </button>
              )}
            </div>

            {!isDevMode && showDevPrompt && (
              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={devCodeInput}
                    onChange={(e) => {
                      setDevCodeInput(e.target.value);
                      setDevError("");
                    }}
                    placeholder="Enter Developer Passcode..."
                    autoComplete="off"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#070A12] border border-white/10 text-xs text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
                    onKeyDown={async (e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (!devCodeInput.trim() || devVerifying) return;
                        setDevVerifying(true);
                        setDevError("");
                        try {
                          const res = await verifyDeveloperPasscode(devCodeInput.trim());
                          if (res.ok) {
                            setDeveloperMode(true);
                            setDevCodeInput("");
                            setShowDevPrompt(false);
                          }
                        } catch (err) {
                          setDevError(err instanceof Error ? err.message : "Verification failed.");
                        } finally {
                          setDevVerifying(false);
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={!devCodeInput.trim() || devVerifying}
                    onClick={async () => {
                      if (!devCodeInput.trim() || devVerifying) return;
                      setDevVerifying(true);
                      setDevError("");
                      try {
                        const res = await verifyDeveloperPasscode(devCodeInput.trim());
                        if (res.ok) {
                          setDeveloperMode(true);
                          setDevCodeInput("");
                          setShowDevPrompt(false);
                        }
                      } catch (err) {
                        setDevError(err instanceof Error ? err.message : "Verification failed.");
                      } finally {
                        setDevVerifying(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {devVerifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>Unlock</span>
                  </button>
                </div>
                {devError && <p className="text-[11px] text-rose-300">{devError}</p>}
              </div>
            )}

            {isDevMode && <DevControlPanel />}
          </section>

          {/* Export / Import Full Backup (.json) */}
          <section className="rounded-xl bg-[#070A12] border border-white/[0.08] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Full Data Backup (Chats, Templates, Favorites, Custom Agents &amp; Settings)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  exportFullBackupJson();
                  setBackupNotice("Full backup JSON downloaded!");
                }}
                className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-medium text-cyan-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Full Backup (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="px-3 py-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-xs font-medium text-violet-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Backup (.json)</span>
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>
            {backupNotice && <p className="text-[11px] text-emerald-300">{backupNotice}</p>}
          </section>

          {/* बटन */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportSettings}
                className="px-3 py-2 rounded-xl text-xs font-medium text-[#CBD5E1] hover:text-white bg-white/5 hover:bg-white/10 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>प्रोफ़ाइल डाउनलोड</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  onClose();
                }}
                className="px-3 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>सब रीसेट करें</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-500 to-purple-600 hover:brightness-110 text-white transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>सेव हो गया</span>
                  </>
                ) : (
                  <span>सेटिंग्स सेव करें</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
