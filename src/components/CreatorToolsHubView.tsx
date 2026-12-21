import React, { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Film,
  Flame,
  Image as ImageIcon,
  Loader2,
  Mic,
  Music,
  Search,
  Sparkles,
  TrendingUp,
  Youtube,
} from "lucide-react";
import {
  CreatorToolMode,
  CreatorToolResult,
  HistoryItem,
  LyricsMood,
  MemoryVaultData,
  StudioLanguage,
  ThumbnailConfig,
  YouTubeChannelStats,
  YouTubeVideoItem,
} from "../types/studio";
import { incrementUserStat } from "../utils/badgesStore";
import {
  callYouTubeChecker,
  generateCreatorToolContent,
} from "../utils/geminiClient";
import { ThumbnailStudioView } from "./ThumbnailStudioView";
import { YouTubeSeoView } from "./YouTubeSeoView";

type HubToolId =
  | "youtube-checker"
  | "seo"
  | "voiceover"
  | "movie-recap"
  | "image-prompt"
  | "thumbnail"
  | "lyrics";

interface CreatorToolsHubViewProps {
  defaultLanguage: StudioLanguage;
  defaultFormat: "short" | "long";
  channelName: string;
  memoryVault: MemoryVaultData;
  thumbnailConfig: ThumbnailConfig;
  onChangeThumbnailConfig: (next: ThumbnailConfig) => void;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
}

const HUB_TABS: Array<{ id: HubToolId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "youtube-checker", label: "YT Live Checker", icon: Youtube },
  { id: "voiceover", label: "Voiceover Script", icon: Mic },
  { id: "seo", label: "Titles & SEO", icon: TrendingUp },
  { id: "movie-recap", label: "Movie Recap", icon: Film },
  { id: "image-prompt", label: "Image/Logo Prompts", icon: ImageIcon },
  { id: "thumbnail", label: "Thumbnail Studio", icon: Sparkles },
  { id: "lyrics", label: "Song Lyricist", icon: Music },
];

function safeYtUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

function formatNum(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw || "0";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export const CreatorToolsHubView: React.FC<CreatorToolsHubViewProps> = ({
  defaultLanguage,
  defaultFormat,
  channelName,
  memoryVault,
  thumbnailConfig,
  onChangeThumbnailConfig,
  onSaveHistory,
}) => {
  const [activeTool, setActiveTool] = useState<HubToolId>("youtube-checker");

  // Shared Generator State
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState<"short" | "long">(defaultFormat);
  const [mood, setMood] = useState<LyricsMood>("Motivational");
  const [language, setLanguage] = useState<StudioLanguage>(defaultLanguage);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<CreatorToolResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // YouTube Live Checker State
  const [ytMode, setYtMode] = useState<"channel" | "trending" | "search">("channel");
  const [ytQuery, setYtQuery] = useState("");
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState("");
  const [ytSetupGuide, setYtSetupGuide] = useState("");
  const [ytChannel, setYtChannel] = useState<YouTubeChannelStats | null>(null);
  const [ytVideos, setYtVideos] = useState<YouTubeVideoItem[]>([]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleRunYouTubeCheck = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (ytMode !== "trending" && !ytQuery.trim()) {
      setYtError(ytMode === "channel" ? "Channel name ya @handle enter karein." : "Search topic likhein.");
      return;
    }
    setYtLoading(true);
    setYtError("");
    setYtSetupGuide("");
    setYtChannel(null);
    setYtVideos([]);
    try {
      const data = await callYouTubeChecker({
        mode: ytMode,
        query: ytQuery.trim(),
        regionCode: "IN",
      });
      if (data.channel) setYtChannel(data.channel);
      if (data.videos) setYtVideos(data.videos);
    } catch (err) {
      const e2 = err as Error & { setupGuide?: string };
      setYtError(e2.message || "YouTube checker failed.");
      if (e2.setupGuide) setYtSetupGuide(e2.setupGuide);
    } finally {
      setYtLoading(false);
    }
  };

  const handleGenerateTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    const modeMap: Record<string, CreatorToolMode> = {
      voiceover: "voiceover",
      "movie-recap": "movie_recap",
      "image-prompt": "image_logo_prompt",
      lyrics: "lyrics",
    };
    const mode = modeMap[activeTool];
    if (!mode) return;

    setLoading(true);
    setErrorMsg("");
    setResult(null);
    try {
      const out = await generateCreatorToolContent({
        mode,
        topic: topic.trim(),
        format,
        mood,
        language,
      });
      setResult(out);
      incrementUserStat("totalCreatorPrompts", 1);
      if (onSaveHistory) {
        onSaveHistory({
          category: "script",
          title: out.title || topic.slice(0, 48),
          subtitle: `Creator Tools · ${mode}`,
          content: out.fullText,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {HUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTool(t.id);
                setErrorMsg("");
                setResult(null);
              }}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                active
                  ? "bg-gradient-to-r from-cyan-500/20 to-violet-500/20 border-cyan-400/55 text-white shadow-sm"
                  : "bg-[#090E1C] border-white/[0.08] text-[#94A3B8] hover:text-white"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? "text-cyan-300" : "text-[#64748B]"}`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* YouTube Live Checker */}
      {activeTool === "youtube-checker" && (
        <div className="rounded-2xl fv-glass p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <Youtube className="w-5 h-5 text-rose-400" />
                <span>YouTube Live Checker (Public Data API v3)</span>
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Check public channel subscribers, views, video count, trending India videos & top search results.
              </p>
            </div>
            <div className="flex gap-1 p-1 rounded-lg bg-[#060A14] border border-white/10">
              {([
                { id: "channel", label: "Channel" },
                { id: "trending", label: "Trending IN" },
                { id: "search", label: "Top Videos" },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setYtMode(m.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    ytMode === m.id ? "bg-rose-500/25 text-rose-100" : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleRunYouTubeCheck} className="flex flex-col sm:flex-row gap-2">
            {ytMode !== "trending" && (
              <input
                type="text"
                value={ytQuery}
                onChange={(e) => setYtQuery(e.target.value)}
                placeholder={
                  ytMode === "channel"
                    ? "e.g. @MrBeast, @TechnicalGuruji, ya channel name..."
                    : "e.g. AI video editing tutorial Hindi..."
                }
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-rose-400 focus:outline-none"
              />
            )}
            <button
              type="submit"
              disabled={ytLoading}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {ytLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : ytMode === "trending" ? (
                <Flame className="w-4 h-4" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>{ytMode === "trending" ? "Load Trending Videos" : "Check Live Data"}</span>
            </button>
          </form>

          {ytError && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-amber-200">{ytError}</p>
              {ytSetupGuide && <p className="text-xs text-[#CBD5E1] leading-relaxed">{ytSetupGuide}</p>}
            </div>
          )}

          {ytChannel && (
            <div className="rounded-xl bg-[#060A14] border border-white/10 p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              {ytChannel.thumbnail && (
                <img
                  src={ytChannel.thumbnail}
                  alt={ytChannel.title}
                  className="w-16 h-16 rounded-full object-cover border border-white/15 shrink-0"
                />
              )}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-display text-base font-bold text-white">{ytChannel.title}</h4>
                  {ytChannel.customUrl && (
                    <span className="text-xs text-cyan-300 font-mono">{ytChannel.customUrl}</span>
                  )}
                </div>
                <p className="text-xs text-[#94A3B8] line-clamp-2">{ytChannel.description}</p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <div className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10">
                    <span className="text-[10px] text-[#94A3B8] block">Subscribers</span>
                    <span className="text-sm font-bold text-rose-300">
                      {ytChannel.hiddenSubscriberCount ? "Hidden" : formatNum(ytChannel.subscriberCount)}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10">
                    <span className="text-[10px] text-[#94A3B8] block">Total Views</span>
                    <span className="text-sm font-bold text-cyan-300">{formatNum(ytChannel.viewCount)}</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10">
                    <span className="text-[10px] text-[#94A3B8] block">Videos</span>
                    <span className="text-sm font-bold text-emerald-300">{formatNum(ytChannel.videoCount)}</span>
                  </div>
                </div>
              </div>
              {safeYtUrl(ytChannel.url) && (
                <a
                  href={safeYtUrl(ytChannel.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white flex items-center gap-1.5 shrink-0"
                >
                  <span>Open Channel</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {ytVideos.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ytVideos.map((v) => {
                const safeHref = safeYtUrl(v.url);
                return (
                  <a
                    key={v.id}
                    href={safeHref || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex gap-3 p-3 rounded-xl bg-[#060A14] border border-white/10 hover:border-rose-400/45 transition-colors"
                  >
                    {v.thumbnail && (
                      <img
                        src={v.thumbnail}
                        alt={v.title}
                        className="w-28 h-16 rounded-lg object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-semibold text-white line-clamp-2">{v.title}</p>
                      <p className="text-[11px] text-[#94A3B8] truncate">{v.channelTitle}</p>
                      <p className="text-[10px] font-mono text-cyan-300">
                        {formatNum(v.viewCount)} views · {formatNum(v.likeCount)} likes
                      </p>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTool === "seo" && (
        <YouTubeSeoView
          defaultLanguage={defaultLanguage}
          defaultFormat={defaultFormat}
          channelName={channelName}
          memoryVault={memoryVault}
          onSaveHistory={onSaveHistory}
        />
      )}

      {activeTool === "thumbnail" && (
        <ThumbnailStudioView
          config={thumbnailConfig}
          channelName={channelName}
          onChange={onChangeThumbnailConfig}
          onSaveHistory={onSaveHistory}
        />
      )}

      {(activeTool === "voiceover" ||
        activeTool === "movie-recap" ||
        activeTool === "image-prompt" ||
        activeTool === "lyrics") && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleGenerateTool} className="xl:col-span-5 rounded-2xl fv-glass p-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              {activeTool === "voiceover" && "Hindi Voiceover Script Generator"}
              {activeTool === "movie-recap" && "Movie Explainer / Recap Studio"}
              {activeTool === "image-prompt" && "AI Image / Logo Prompt Generator"}
              {activeTool === "lyrics" && "AI Music / Song Lyricist"}
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as StudioLanguage)}
                className="px-3 py-2 rounded-lg bg-[#060A14] border border-white/10 text-xs text-white"
              >
                <option value="Hindi">Hindi (देवनागरी)</option>
                <option value="Hinglish">Hinglish</option>
                <option value="English">English</option>
              </select>

              {activeTool === "voiceover" && (
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as "short" | "long")}
                  className="px-3 py-2 rounded-lg bg-[#060A14] border border-white/10 text-xs text-white"
                >
                  <option value="short">Shorts / Reel (60s)</option>
                  <option value="long">Long Video (6-10 min)</option>
                </select>
              )}

              {activeTool === "lyrics" && (
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value as LyricsMood)}
                  className="px-3 py-2 rounded-lg bg-[#060A14] border border-white/10 text-xs text-white"
                >
                  <option value="Motivational">Motivational</option>
                  <option value="Sad">Sad / Emotional</option>
                  <option value="Rap">Rap / Hip-Hop</option>
                  <option value="Romantic">Romantic</option>
                </select>
              )}
            </div>

            <textarea
              rows={5}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                activeTool === "voiceover"
                  ? "e.g. Duniya ke 3 sabse mysterious planets ke baare mein viral voiceover script..."
                  : activeTool === "movie-recap"
                  ? "e.g. Movie title ya storyline likhein (Intro Hook + Story Breakdown + Outro milega)..."
                  : activeTool === "image-prompt"
                  ? "e.g. Futuristic gaming channel logo for Future Verse AI with neon cyan glow..."
                  : "e.g. Ek garib ladke ke sapno aur mehnat par dil chhu lene wala gaana..."
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none resize-y"
            />

            <button
              type="submit"
              disabled={!topic.trim() || loading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? "Generate ho raha hai..." : "Generate Now"}</span>
            </button>

            {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
          </form>

          <div className="xl:col-span-7 rounded-2xl fv-glass p-5 min-h-[280px]">
            {!result ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center text-[#94A3B8] space-y-2">
                <Sparkles className="w-8 h-8 text-cyan-400/60" />
                <p className="text-sm">Topic daalo aur instant pro-level creator output pao.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-white/10">
                  <h4 className="font-display text-lg font-bold text-white">{result.title}</h4>
                  <button
                    type="button"
                    onClick={() => handleCopy("all", result.fullText)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-xs font-semibold text-cyan-100 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "all" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "all" ? "Copied!" : "Copy All"}</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {result.sections.map((sec, idx) => (
                    <div key={idx} className="rounded-xl bg-[#060A14] border border-white/10 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-cyan-300">{sec.label}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`s-${idx}`, sec.content)}
                          className="text-[11px] text-[#94A3B8] hover:text-white flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === `s-${idx}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedKey === `s-${idx}` ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                      <p className="text-xs sm:text-sm text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
                        {sec.content}
                      </p>
                    </div>
                  ))}
                </div>

                {result.hashtags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {result.hashtags.map((h) => (
                      <span
                        key={h}
                        className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-400/30 text-[11px] text-violet-200"
                      >
                        {h.startsWith("#") ? h : `#${h}`}
                      </span>
                    ))}
                  </div>
                )}

                {result.extraTip && (
                  <p className="text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-400/25 rounded-xl p-3">
                    Pro Tip: {result.extraTip}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
