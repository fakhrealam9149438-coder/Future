import React, { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { MemoryVaultData, StudioSettings } from "../types/studio";
import { askFutureVerseAssistant } from "../utils/geminiClient";
import { speakWithStudioVoice, stopStudioVoice } from "../utils/hindiVoice";
import { useSpeechToText } from "../utils/speechToText";
import { playUiClick, playUiSuccess } from "../utils/uiSound";
import {
  addTranslationRecord,
  clearTranslationHistory,
  loadTranslationHistory,
  TranslationRecord,
} from "../utils/workspaceStore";

const LANGUAGES = [
  "Hindi (हिंदी)",
  "Hinglish",
  "English",
  "Bhojpuri (भोजपुरी)",
  "Urdu (اردو)",
  "Bengali (বাংলা)",
  "Marathi (मराठी)",
  "Tamil (தமிழ்)",
  "Telugu (తెలుగు)",
  "Gujarati (ગુજરાતી)",
  "Punjabi (ਪੰਜਾਬੀ)",
  "Spanish",
  "French",
  "Japanese",
  "Korean",
  "Chinese",
  "Arabic",
  "Any Custom Language",
];

type TranslateTone = "Natural / Casual" | "Formal / Professional" | "Simple / Easy to Understand";

interface SmartTranslatorViewProps {
  settings: StudioSettings;
  memoryVault: MemoryVaultData;
  initialText?: string;
}

export const SmartTranslatorView: React.FC<SmartTranslatorViewProps> = ({
  settings,
  memoryVault,
  initialText = "",
}) => {
  const [sourceLang, setSourceLang] = useState("Auto-Detect");
  const [targetLang, setTargetLang] = useState("Hindi (हिंदी)");
  const [customTarget, setCustomTarget] = useState("");
  const [tone, setTone] = useState<TranslateTone>("Natural / Casual");
  const [sourceText, setSourceText] = useState(initialText);
  const [translatedText, setTranslatedText] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [history, setHistory] = useState<TranslationRecord[]>(() => loadTranslationHistory());

  useEffect(() => {
    if (initialText) setSourceText(initialText);
  }, [initialText]);

  const mic = useSpeechToText({
    initialLang: "hi-IN",
    onResult: (text) => {
      setSourceText(text);
    },
  });

  const handleSwap = () => {
    playUiClick();
    if (sourceLang === "Auto-Detect") {
      setSourceLang(targetLang === "Any Custom Language" ? customTarget || "Hindi (हिंदी)" : targetLang);
      setTargetLang("English");
    } else {
      const oldSrc = sourceLang;
      setSourceLang(targetLang === "Any Custom Language" ? customTarget || "English" : targetLang);
      setTargetLang(oldSrc);
    }
    if (translatedText) {
      setSourceText(translatedText);
      setTranslatedText(sourceText);
    }
  };

  const handleTranslate = async () => {
    const clean = sourceText.trim();
    if (!clean || loading) return;
    const resolvedTarget =
      targetLang === "Any Custom Language" ? customTarget.trim() || "Hindi" : targetLang;

    playUiClick();
    setLoading(true);
    setErrorMsg("");

    try {
      const prompt = `Translate the following text accurately from ${sourceLang} into ${resolvedTarget}.
Tone: ${tone}.
Return ONLY the clean translated text with no extra notes, quotes, or explanations:

${clean}`;

      const res = await askFutureVerseAssistant({
        message: prompt,
        language: settings.language,
        channelName: settings.channelName,
        niche: settings.channelNiche,
        history: [],
        memoryVault,
        tone: "medium",
      });

      const out = res.reply.trim();
      setTranslatedText(out);
      setHistory(
        addTranslationRecord({
          sourceLang,
          targetLang: resolvedTarget,
          tone,
          sourceText: clean.slice(0, 500),
          translatedText: out.slice(0, 800),
        })
      );
      playUiSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "अनुवाद नहीं हो सका। कृपया दोबारा कोशिश करें।");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    try {
      await navigator.clipboard.writeText(translatedText);
      setCopied(true);
      playUiSuccess();
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleSpeak = () => {
    if (speaking) {
      stopStudioVoice();
      setSpeaking(false);
      return;
    }
    if (!translatedText) return;
    const langHint = targetLang.toLowerCase().includes("english") ? "English" : "Hindi";
    speakWithStudioVoice({
      text: translatedText,
      settings,
      language: langHint,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  return (
    <div className="space-y-5 fv-reveal">
      <section className="fv-bento-card p-5 sm:p-6 space-y-5 relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[2px] fv-rgb-strip pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--fv-text)] flex items-center gap-2">
              <Languages className="w-5 h-5 text-cyan-500 dark:text-cyan-300" />
              <span>Universal Smart Translator</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--fv-text-muted)]">
              Auto-detect any language and translate cleanly with voice input &amp; read-aloud.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                "Natural / Casual",
                "Formal / Professional",
                "Simple / Easy to Understand",
              ] as TranslateTone[]
            ).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  playUiClick();
                  setTone(t);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer fv-tactile whitespace-nowrap ${
                  tone === t
                    ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-700 dark:text-cyan-100"
                    : "bg-[var(--fv-surface-2)] border-[var(--fv-border)] text-[var(--fv-text-muted)] hover:text-[var(--fv-text)]"
                }`}
              >
                {t.split(" / ")[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Language Selector Row */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
          <select
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            aria-label="Source language"
            className="w-full px-3 py-2.5 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-xs sm:text-sm text-[var(--fv-text)] focus:border-cyan-400 focus:outline-none"
          >
            <option value="Auto-Detect">Auto-Detect</option>
            {LANGUAGES.filter((l) => l !== "Any Custom Language").map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSwap}
            title="Swap languages"
            aria-label="Swap languages"
            className="p-2.5 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] hover:border-cyan-400/60 text-cyan-500 dark:text-cyan-300 cursor-pointer fv-tactile"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            aria-label="Target language"
            className="w-full px-3 py-2.5 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-xs sm:text-sm text-[var(--fv-text)] focus:border-cyan-400 focus:outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        {targetLang === "Any Custom Language" && (
          <input
            type="text"
            value={customTarget}
            onChange={(e) => setCustomTarget(e.target.value)}
            placeholder="Type any target language (e.g., Rajasthani, German, Russian, Nepali)..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--fv-surface-2)] border border-cyan-400/40 text-sm text-[var(--fv-text)] placeholder:text-[var(--fv-text-muted)] focus:outline-none"
          />
        )}

        {/* Dual Text Panes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[var(--fv-border)] bg-[var(--fv-surface-2)]/70 p-3.5 space-y-2.5 flex flex-col">
            <div className="flex items-center justify-between text-xs text-[var(--fv-text-muted)]">
              <span>{sourceLang}</span>
              <button
                type="button"
                onClick={mic.toggleListening}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer fv-tactile ${
                  mic.isListening
                    ? "bg-rose-500/20 border-rose-400 text-rose-300"
                    : "bg-[var(--fv-surface)] border-[var(--fv-border)] text-[var(--fv-text)]"
                }`}
              >
                {mic.isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                <span>{mic.isListening ? "Listening..." : "Voice Input"}</span>
              </button>
            </div>
            <textarea
              rows={5}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Enter or speak any text to translate..."
              className="flex-1 w-full bg-transparent text-sm text-[var(--fv-text)] placeholder:text-[var(--fv-text-muted)] focus:outline-none resize-none leading-relaxed"
            />
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--fv-border)]">
              <span className="text-[11px] text-[var(--fv-text-muted)] tabular-nums">
                {sourceText.length} chars
              </span>
              <button
                type="button"
                disabled={loading || !sourceText.trim()}
                onClick={() => void handleTranslate()}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-45 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer fv-tactile"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
                <span>{loading ? "Translating..." : "Translate"}</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--fv-border)] bg-[var(--fv-surface-2)]/70 p-3.5 space-y-2.5 flex flex-col">
            <div className="flex items-center justify-between text-xs text-[var(--fv-text-muted)]">
              <span>
                {targetLang === "Any Custom Language" ? customTarget || "Custom Language" : targetLang}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!translatedText}
                  onClick={handleSpeak}
                  className="px-2.5 py-1 rounded-lg bg-[var(--fv-surface)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center gap-1 cursor-pointer disabled:opacity-40 fv-tactile"
                >
                  {speaking ? <Square className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3 text-cyan-500" />}
                  <span>{speaking ? "Stop" : "Listen"}</span>
                </button>
                <button
                  type="button"
                  disabled={!translatedText}
                  onClick={() => void handleCopy()}
                  className="px-2.5 py-1 rounded-lg bg-[var(--fv-surface)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center gap-1 cursor-pointer disabled:opacity-40 fv-tactile"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-[120px] whitespace-pre-wrap break-words text-sm text-[var(--fv-text)] leading-relaxed">
              {translatedText || (
                <span className="text-[var(--fv-text-muted)]">
                  Your translation will appear here...
                </span>
              )}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-3"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => void handleTranslate()}
              className="px-3 py-1 rounded-lg bg-rose-500/20 font-semibold cursor-pointer whitespace-nowrap"
            >
              दोबारा कोशिश करें
            </button>
          </div>
        )}
      </section>

      {/* Recent Translation History */}
      {history.length > 0 && (
        <section className="fv-bento-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[var(--fv-text)]">
              Recent Translations
            </h3>
            <button
              type="button"
              onClick={() => {
                clearTranslationHistory();
                setHistory([]);
              }}
              className="px-2.5 py-1 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
          <div className="space-y-2">
            {history.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--fv-border)] bg-[var(--fv-surface-2)]/60 p-3 space-y-1"
              >
                <div className="text-[11px] text-[var(--fv-text-muted)]">
                  {item.sourceLang} → {item.targetLang} · {item.tone.split(" / ")[0]}
                </div>
                <p className="text-xs text-[var(--fv-text-muted)] truncate">{item.sourceText}</p>
                <p className="text-sm text-[var(--fv-text)] whitespace-pre-wrap break-words">
                  {item.translatedText}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
