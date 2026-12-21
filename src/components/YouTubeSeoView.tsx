import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  Hash,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  HistoryItem,
  MemoryVaultData,
  StudioLanguage,
  YouTubeSeoResult,
} from "../types/studio";
import { generateYouTubeSeoDirect } from "../utils/geminiClient";
import { useSpeechToText } from "../utils/speechToText";
import { LiveRgbWaveform } from "./LiveRgbWaveform";
import {
  canConsumeQuota,
  consumeQuota,
  DAILY_LIMITS,
  LIMIT_REACHED_MESSAGE,
  useDailyUsage,
} from "../utils/usageLimits";

interface YouTubeSeoViewProps {
  defaultLanguage: StudioLanguage;
  defaultFormat: "short" | "long";
  channelName: string;
  memoryVault: MemoryVaultData;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
}

const SAMPLE_TOPICS = [
  "5 Free AI Tools for YouTube Creators 2025",
  "How to Grow a Faceless Shorts Channel Fast",
  "Budget Smartphone Cinematic Video Tips",
];

export const YouTubeSeoView: React.FC<YouTubeSeoViewProps> = ({
  defaultLanguage,
  defaultFormat,
  channelName,
  memoryVault,
  onSaveHistory,
}) => {
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState<StudioLanguage>(defaultLanguage);
  const [format, setFormat] = useState<"short" | "long">(defaultFormat);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<YouTubeSeoResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { remainingChat, isDevMode } = useDailyUsage();

  const baseTopicRef = useRef("");
  const mic = useSpeechToText({
    initialLang: "hi-IN",
    onResult: (transcript) => {
      const prefix = baseTopicRef.current ? `${baseTopicRef.current} ` : "";
      setTopic(`${prefix}${transcript}`);
    },
  });

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = topic.trim();
    if (!clean) {
      setErrorMsg("Video ka topic likho ya mic se bolo.");
      return;
    }
    if (isLoading) return;
    if (!canConsumeQuota("chat")) {
      setErrorMsg(LIMIT_REACHED_MESSAGE);
      return;
    }

    setErrorMsg("");
    setIsLoading(true);

    try {
      consumeQuota("chat");
      const data = await generateYouTubeSeoDirect({
        topic: clean,
        language,
        format,
        channelName,
        memoryVault,
      });
      setResult(data);

      if (onSaveHistory) {
        onSaveHistory({
          category: "seo",
          title: clean.slice(0, 52),
          subtitle: `YouTube SEO · ${format === "short" ? "Shorts 9:16" : "Long 16:9"} · ${language}`,
          content: [
            "TITLES:",
            ...data.titles.map((t, i) => `${i + 1}. ${t}`),
            "",
            "DESCRIPTION:",
            data.description,
            "",
            "TAGS:",
            data.tags.join(", "),
            "",
            "HASHTAGS:",
            data.hashtags.join(" "),
          ].join("\n"),
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "YouTube SEO generate karne mein problem aayi."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const buildAllText = (seo: YouTubeSeoResult) =>
    [
      `TITLES (${seo.topic}):`,
      ...seo.titles.map((t, i) => `${i + 1}. ${t}`),
      "",
      "DESCRIPTION:",
      seo.description,
      "",
      "TAGS:",
      seo.tags.join(", "),
      "",
      "HASHTAGS:",
      seo.hashtags.join(" "),
    ].join("\n");

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Topic & Settings */}
      <form
        onSubmit={handleGenerate}
        className="xl:col-span-5 rounded-2xl fv-glass p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            <h3 className="font-display text-base font-semibold text-white">
              YouTube SEO Generator
            </h3>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono border whitespace-nowrap ${
              isDevMode
                ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                : remainingChat === 0
                ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                : "bg-cyan-500/10 border-cyan-400/25 text-cyan-200"
            }`}
          >
            {isDevMode ? "DEV • Unlimited" : `${remainingChat}/${DAILY_LIMITS.chat} left`}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="seo-topic" className="text-xs font-medium text-[#CBD5E1]">
              Video Topic
            </label>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#060A14] border border-white/[0.08]">
              {(["hi-IN", "en-IN"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => mic.setLang(code)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                    mic.lang === code
                      ? "bg-cyan-500/25 text-cyan-200"
                      : "text-[#64748B] hover:text-white"
                  }`}
                >
                  {code === "hi-IN" ? "HI" : "EN"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2">
            <textarea
              id="seo-topic"
              rows={3}
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                baseTopicRef.current = e.target.value;
              }}
              placeholder="Video ka topic likho ya mic dabao..."
              className="flex-1 px-4 py-3 rounded-xl bg-[#060A14] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none resize-none"
            />
            <button
              type="button"
              onClick={() => {
                baseTopicRef.current = topic.trim();
                mic.toggleListening();
              }}
              aria-label={mic.isListening ? "Stop mic" : "Bolkar likhein"}
              title={mic.isListening ? "Sun raha hai..." : "Bolkar likhein"}
              className={`p-3 rounded-xl border transition-all cursor-pointer shrink-0 ${
                mic.isListening
                  ? "bg-rose-500/25 border-rose-400 text-rose-200 shadow-lg shadow-rose-500/30 animate-pulse"
                  : "bg-[#060A14] border-white/[0.1] text-[#CBD5E1] hover:text-cyan-200 hover:border-cyan-400/60"
              }`}
            >
              {mic.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
          <LiveRgbWaveform
            active={mic.isListening}
            label={mic.lang === "hi-IN" ? "Hindi topic sun raha hoon..." : "Listening (English)..."}
          />
          {mic.error && <p className="text-[11px] text-amber-300">{mic.error}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="seo-lang" className="block text-xs font-medium text-[#CBD5E1]">
              Language
            </label>
            <select
              id="seo-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as StudioLanguage)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#060A14] border border-white/[0.1] text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi</option>
              <option value="English">English</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#CBD5E1]">Format</span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#060A14] border border-white/[0.1]">
              <button
                type="button"
                onClick={() => setFormat("long")}
                className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  format === "long"
                    ? "bg-cyan-500/25 text-white"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                16:9
              </button>
              <button
                type="button"
                onClick={() => setFormat("short")}
                className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  format === "short"
                    ? "bg-violet-500/30 text-white"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                9:16
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-violet-600 hover:brightness-110 disabled:opacity-55 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-cyan-500/25"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating SEO Pack...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Generate YouTube SEO</span>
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

        <div className="pt-3 border-t border-white/[0.07] space-y-2">
          {SAMPLE_TOPICS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setTopic(s);
                baseTopicRef.current = s;
              }}
              className="w-full text-left px-3 py-2 rounded-xl bg-[#060A14] border border-white/[0.07] hover:border-cyan-400/50 text-xs text-[#CBD5E1] hover:text-white transition-colors cursor-pointer truncate"
            >
              {s}
            </button>
          ))}
        </div>
      </form>

      {/* Right: Output Sections */}
      <div className="xl:col-span-7 space-y-4">
        {!result ? (
          <div className="rounded-2xl fv-glass p-10 text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#0D1322] border border-white/[0.08] flex items-center justify-center text-cyan-400">
              <Hash className="w-6 h-6" />
            </div>
            <h4 className="font-display text-base font-semibold text-white">
              Viral YouTube SEO Pack
            </h4>
            <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
              5 viral Titles, SEO Description, comma-separated Tags, aur 10–15 Hashtags one-tap Copy ke saath.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl fv-glass px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{result.topic}</p>
                <p className="text-[11px] text-[#94A3B8]">
                  {result.format === "short" ? "Shorts 9:16" : "Long Video 16:9"} · {result.language}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText("all", buildAllText(result))}
                className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copiedKey === "all" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === "all" ? "Copied!" : "Copy All"}</span>
              </button>
            </div>

            {/* 5 Viral Titles */}
            <section className="rounded-2xl fv-glass p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  5 Viral Titles
                </h4>
                <button
                  type="button"
                  onClick={() => copyText("titles", result.titles.join("\n"))}
                  className="px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/[0.1] hover:border-cyan-400/50 text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "titles" ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === "titles" ? "Copied!" : "Copy"}</span>
                </button>
              </div>
              <div className="space-y-2">
                {result.titles.map((t, i) => (
                  <div
                    key={`${i}-${t}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/[0.07]"
                  >
                    <p className="text-xs sm:text-sm text-white leading-snug">
                      <span className="text-cyan-400 font-mono mr-2">{i + 1}.</span>
                      {t}
                    </p>
                    <button
                      type="button"
                      onClick={() => copyText(`t-${i}`, t)}
                      className="text-[11px] text-[#94A3B8] hover:text-cyan-300 shrink-0 cursor-pointer flex items-center gap-1"
                    >
                      {copiedKey === `t-${i}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* SEO Description */}
            <section className="rounded-2xl fv-glass p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">SEO Description</h4>
                <button
                  type="button"
                  onClick={() => copyText("desc", result.description)}
                  className="px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/[0.1] hover:border-cyan-400/50 text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "desc" ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === "desc" ? "Copied!" : "Copy"}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#E2E8F0] leading-relaxed rounded-xl bg-[#060A14] border border-white/[0.07] p-4">
                {result.description}
              </pre>
            </section>

            {/* Tags */}
            <section className="rounded-2xl fv-glass p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  Tags ({result.tags.length})
                </h4>
                <button
                  type="button"
                  onClick={() => copyText("tags", result.tags.join(", "))}
                  className="px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/[0.1] hover:border-cyan-400/50 text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "tags" ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === "tags" ? "Copied!" : "Copy"}</span>
                </button>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed rounded-xl bg-[#060A14] border border-white/[0.07] p-3.5">
                {result.tags.join(", ")}
              </p>
            </section>

            {/* Hashtags */}
            <section className="rounded-2xl fv-glass p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  Hashtags ({result.hashtags.length})
                </h4>
                <button
                  type="button"
                  onClick={() => copyText("hashtags", result.hashtags.join(" "))}
                  className="px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/[0.1] hover:border-cyan-400/50 text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "hashtags" ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === "hashtags" ? "Copied!" : "Copy"}</span>
                </button>
              </div>
              <p className="text-xs text-cyan-200 leading-relaxed rounded-xl bg-[#060A14] border border-white/[0.07] p-3.5">
                {result.hashtags.join(" ")}
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
