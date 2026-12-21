import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Box,
  Brain,
  CalendarCheck,
  Clapperboard,
  Code2,
  FileText,
  History,
  Image as ImageIcon,
  Lock,
  Megaphone,
  Menu,
  Palette,
  Settings as SettingsIcon,
  Sparkles,
  TrendingUp,
  Trophy,
  Wand2,
  X,
} from "lucide-react";
import {
  AssistantAction,
  CodeStudioResult,
  DEFAULT_4D_FX,
  DEFAULT_FACE_LOCK,
  DEFAULT_SETTINGS,
  DEMO_VIDEO_SCENES,
  FaceLockProfile,
  HistoryItem,
  INITIAL_4D_SCENES,
  INITIAL_SAVED_PROJECTS,
  MemoryVaultData,
  MetadataResult,
  SavedProject,
  Scene4DFxState,
  Scene4DItem,
  StudioLanguage,
  StudioSettings,
  StudioTab,
  ThumbnailConfig,
  ThumbnailHook,
  VideoPackage,
  VideoScene,
  VoiceGender,
} from "./types/studio";
import {
  load4DFx,
  load4DScenes,
  loadFaceLock,
  loadSavedProjects,
  loadStudioSettings,
  resetStudioStorage,
  save4DFx,
  save4DScenes,
  saveFaceLock,
  saveProjects,
  saveStudioSettings,
} from "./utils/storage";
import {
  addHistoryEntry,
  clearHistoryStorage,
  loadHistoryItems,
  saveHistoryItems,
} from "./utils/historyStore";
import {
  clearMemoryVault,
  loadMemoryVaultFromIndexedDB,
  loadMemoryVaultSync,
  saveMemoryVault,
} from "./utils/memoryVault";
import { SettingsModal } from "./components/SettingsModal";
import { VoiceAssistantView } from "./components/VoiceAssistantView";
import { MetadataGeneratorView } from "./components/MetadataGeneratorView";
import { MotionVideoMakerView } from "./components/MotionVideoMakerView";
import { Scene4DBuilderView } from "./components/Scene4DBuilderView";
import { ThumbnailStudioView } from "./components/ThumbnailStudioView";
import { ContentPlannerView } from "./components/ContentPlannerView";
import { MemoryVaultView } from "./components/MemoryVaultView";
import { PhotoGeneratorView } from "./components/PhotoGeneratorView";
import { YouTubeSeoView } from "./components/YouTubeSeoView";
import { HistoryView } from "./components/HistoryView";
import { CodeStudioView } from "./components/CodeStudioView";
import { CreatorToolsHubView } from "./components/CreatorToolsHubView";
import { ChatExtrasModal, ExtrasModalMode } from "./components/ChatExtrasModal";
import { DevPasscodeGate } from "./components/DevControlPanel";
import { FutureVerseAvatar } from "./components/FutureVerseAvatar";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { useLiveDevConfig } from "./utils/devConfigStore";
import { useDailyUsage } from "./utils/usageLimits";
import { STUDIO_THEMES, useStudioTheme } from "./utils/themeStore";
import { videoPackageTo4DScenes } from "./utils/videoIntent";

const NAV_ITEMS: Array<{
  id: StudioTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "assistant", label: "Future Verse AI", shortLabel: "Chat", icon: Bot },
  { id: "code", label: "Code Studio", shortLabel: "Code", icon: Code2 },
  { id: "scene4d", label: "3D/4D Studio", shortLabel: "3D/4D Video", icon: Box },
  { id: "photo", label: "Photo Generator", shortLabel: "Photo", icon: Wand2 },
  { id: "creator", label: "Creator Tools", shortLabel: "Creator", icon: Sparkles },
  { id: "seo", label: "YouTube SEO", shortLabel: "SEO", icon: TrendingUp },
  { id: "thumbnail", label: "Thumbnail Maker", shortLabel: "Thumbnail", icon: ImageIcon },
  { id: "history", label: "History", shortLabel: "History", icon: History },
  { id: "metadata", label: "Title & Script", shortLabel: "Script", icon: FileText },
  { id: "video", label: "Motion Video", shortLabel: "Video", icon: Clapperboard },
  { id: "planner", label: "Planner & Export", shortLabel: "Export", icon: CalendarCheck },
  { id: "memory", label: "Memory Vault", shortLabel: "Memory", icon: Brain },
];

// Clean 5-item mobile bottom navigation bar
const MOBILE_BOTTOM_TABS: StudioTab[] = ["assistant", "scene4d", "photo", "thumbnail", "history"];

export default function App() {
  const { isDevMode } = useDailyUsage();
  const { config: liveDevConfig } = useLiveDevConfig();
  const { theme, cycleTheme } = useStudioTheme();
  const activeThemeMeta = STUDIO_THEMES.find((t) => t.id === theme) || STUDIO_THEMES[0];
  const [settings, setSettings] = useState<StudioSettings>(() => loadStudioSettings());
  const [activeTab, setActiveTab] = useState<StudioTab>("assistant");
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [extrasModal, setExtrasModal] = useState<ExtrasModalMode>(null);
  const [dismissedBanner, setDismissedBanner] = useState<string>("");

  const [metadataResult, setMetadataResult] = useState<MetadataResult | null>(null);
  const [metadataSeedTopic, setMetadataSeedTopic] = useState<string>("");
  const [metadataSeedFormat, setMetadataSeedFormat] = useState<"short" | "long">("short");
  const [metadataAutoKey, setMetadataAutoKey] = useState<number>(0);
  const [codeStudioSeed, setCodeStudioSeed] = useState<CodeStudioResult | null>(null);

  const [videoScenes, setVideoScenes] = useState<VideoScene[]>(DEMO_VIDEO_SCENES);
  const [latestRenderedVideo, setLatestRenderedVideo] = useState<{
    url: string;
    filename: string;
  } | null>(null);

  const [thumbnailConfig, setThumbnailConfig] = useState<ThumbnailConfig>({
    headline: "5 फ्री AI टूल्स",
    subline: "बिना एक रुपया खर्च किए",
    callout: "2026 क्रिएटर गाइड",
    badgeTag: "4K",
    preset: "gaming-neon",
    aspect: "16:9",
    textPosX: 0.08,
    textPosY: 0.48,
    layout: "split",
    backdropId: "slate-cobalt",
    accentColor: "#22D3EE",
    textColor: "#FFFFFF",
    vignette: 0.65,
    fontSize: 104,
    previewTitle: "5 मुफ्त AI टूल्स जो आपकी पूरी एडिटिंग टीम का काम करेंगे",
  });

  const [projects, setProjects] = useState<SavedProject[]>(() => loadSavedProjects());
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>(() => loadHistoryItems());
  const [memoryVault, setMemoryVault] = useState<MemoryVaultData>(() => loadMemoryVaultSync());
  const [faceLock, setFaceLock] = useState<FaceLockProfile>(() => loadFaceLock());
  const [scenes4D, setScenes4D] = useState<Scene4DItem[]>(() => load4DScenes());
  const [fx4D, setFx4D] = useState<Scene4DFxState>(() => load4DFx());

  useEffect(() => {
    let active = true;
    loadMemoryVaultFromIndexedDB().then((idbVault) => {
      if (!active || !idbVault) return;
      setMemoryVault((curr) => {
        const currScore =
          curr.facts.length * 10 + curr.chatHistory.length + (curr.customInstruction ? 5 : 0);
        const idbScore =
          idbVault.facts.length * 10 + idbVault.chatHistory.length + (idbVault.customInstruction ? 5 : 0);
        if (idbVault.updatedAt >= curr.updatedAt || idbScore > currScore) {
          return idbVault;
        }
        return curr;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const updateMemoryVault = useCallback(
    (updater: (prev: MemoryVaultData) => MemoryVaultData) => {
      setMemoryVault((prev) => {
        const next = updater(prev);
        void saveMemoryVault(next);
        return next;
      });
    },
    []
  );

  const handleAddHistory = useCallback((entry: Omit<HistoryItem, "id" | "createdAt">) => {
    setHistoryItems((prev) => addHistoryEntry(prev, entry));
  }, []);

  const handleDeleteHistory = useCallback((id: string) => {
    setHistoryItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveHistoryItems(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    clearHistoryStorage();
    setHistoryItems([]);
  }, []);

  const handleOpenHistoryItem = useCallback((item: HistoryItem) => {
    if (item.category === "scene4d") {
      const payload = item.payload as { scenes?: Scene4DItem[] } | undefined;
      if (payload?.scenes && Array.isArray(payload.scenes) && payload.scenes.length > 0) {
        setScenes4D(payload.scenes);
      }
      setActiveTab("scene4d");
      return;
    }
    if (item.category === "thumbnail") {
      const payload = item.payload as ThumbnailConfig | undefined;
      if (payload && typeof payload.headline === "string") {
        setThumbnailConfig(payload);
      }
      setActiveTab("thumbnail");
      return;
    }
    if (item.category === "code") {
      const payload = item.payload as CodeStudioResult | undefined;
      if (payload && typeof payload.code === "string") {
        setCodeStudioSeed(payload);
      }
      setActiveTab("code");
      return;
    }
    if (item.category === "photo") {
      setActiveTab("photo");
      return;
    }
    if (item.category === "seo") {
      setActiveTab("seo");
      return;
    }
    if (item.category === "script") {
      setActiveTab("metadata");
      return;
    }
    setActiveTab("assistant");
  }, []);

  useEffect(() => {
    saveStudioSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveFaceLock(faceLock);
  }, [faceLock]);

  useEffect(() => {
    save4DScenes(scenes4D);
  }, [scenes4D]);

  useEffect(() => {
    save4DFx(fx4D);
  }, [fx4D]);

  const handleSaveSettings = (next: StudioSettings) => {
    setSettings(next);
  };

  const handleLanguageChange = (lang: StudioLanguage) => {
    setSettings((prev) => ({ ...prev, language: lang }));
  };

  const handleVoiceNameChange = (voiceName: string) => {
    setSettings((prev) => ({ ...prev, voiceName }));
  };

  const handleVoiceGenderChange = (voiceGender: VoiceGender) => {
    try {
      localStorage.setItem("fv_voice_gender", voiceGender);
    } catch {
      // ignore
    }
    setSettings((prev) => ({
      ...prev,
      voiceGender,
      voiceName: "",
      speechPitch: voiceGender === "male" ? 0.65 : 1.05,
      speechRate: voiceGender === "male" ? 0.92 : 1.0,
    }));
  };

  const handleSendVideoPackageTo4D = (pkg: VideoPackage) => {
    const converted = videoPackageTo4DScenes(pkg);
    setScenes4D(converted);
    setActiveTab("scene4d");
  };

  const handleSendPhotoToFaceLock = (dataUrl: string) => {
    setFaceLock((prev) => ({ ...prev, referenceImageUrl: dataUrl }));
  };

  const handleResetAll = () => {
    resetStudioStorage();
    clearHistoryStorage();
    setSettings(DEFAULT_SETTINGS);
    setProjects(INITIAL_SAVED_PROJECTS);
    setHistoryItems([]);
    setVideoScenes(DEMO_VIDEO_SCENES);
    setFaceLock(DEFAULT_FACE_LOCK);
    setScenes4D(INITIAL_4D_SCENES);
    setFx4D(DEFAULT_4D_FX);
    setMetadataResult(null);
  };

  const handleAssistantAction = (action: AssistantAction) => {
    if (action.type === "open_tab" && action.tab) {
      setActiveTab(action.tab);
      return;
    }

    if (action.type === "generate_metadata") {
      setActiveTab("metadata");
      if (action.topic) {
        setMetadataSeedTopic(action.topic);
        setMetadataSeedFormat(action.format || "short");
        setMetadataAutoKey((k) => k + 1);
      }
      return;
    }

    if (action.type === "create_video_scenes") {
      if (action.topic) {
        const topicHeadline = action.topic.slice(0, 36);
        setVideoScenes([
          {
            id: `voice-scene-1-${Date.now()}`,
            headline: topicHeadline,
            caption: "पहले 3 सेकंड में दर्शकों का ध्यान खींचें",
            durationSec: 4,
            accentColor: "#22D3EE",
            bgPresetId: "slate-cobalt",
            motionStyle: "kinetic",
          },
          {
            id: `voice-scene-2-${Date.now()}`,
            headline: "सबसे ज़रूरी बात",
            caption: `${action.topic} से क्रिएटर का समय कैसे बचता है`,
            durationSec: 4,
            accentColor: "#A855F7",
            bgPresetId: "creator-desk",
            motionStyle: "spotlight",
          },
          {
            id: `voice-scene-3-${Date.now()}`,
            headline: "चैनल सब्सक्राइब करें",
            caption: `रोज़ नए आइडिया के लिए ${settings.channelName} से जुड़ें`,
            durationSec: 3,
            accentColor: "#10B981",
            bgPresetId: "stage-spotlight",
            motionStyle: "pulse",
          },
        ]);
      }
      setActiveTab("video");
    }
  };

  const handleSendScriptToVideo = (scenes: VideoScene[]) => {
    setVideoScenes(scenes);
    setActiveTab("video");
  };

  const handleSendHookToThumbnail = (hook: ThumbnailHook, title: string) => {
    setThumbnailConfig((prev) => ({
      ...prev,
      headline: hook.headline,
      subline: hook.subline,
      previewTitle: title,
    }));
    setActiveTab("thumbnail");
  };

  const handleSaveProject = (project: SavedProject) => {
    setProjects((prev) => [project, ...prev]);
    handleAddHistory({
      category: "script",
      title: project.title,
      subtitle: `${project.format} · ${project.language}`,
      content: project.scriptText || project.description,
    });
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === "code" && !isDevMode) return true; // Keep visible with Lock icon so developer can unlock
    if (!liveDevConfig.features.videoTab && (item.id === "video" || item.id === "scene4d")) {
      return false;
    }
    if (
      !liveDevConfig.features.creatorTools &&
      (item.id === "creator" || item.id === "seo" || item.id === "thumbnail" || item.id === "metadata")
    ) {
      return false;
    }
    return true;
  });

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const mobileBottomItems = MOBILE_BOTTOM_TABS.filter((id) =>
    visibleNavItems.some((item) => item.id === id)
  ).map((id) => NAV_ITEMS.find((item) => item.id === id)!);
  const langLabel =
    settings.language === "Hindi"
      ? "हिंदी"
      : settings.language === "Hinglish"
      ? "हिंग्लिश"
      : "इंग्लिश";
  const showWhatsNewBanner =
    Boolean(liveDevConfig.whatsNewBanner.trim()) &&
    dismissedBanner !== liveDevConfig.whatsNewBanner.trim();

  return (
    <div className="min-h-screen text-[#F4F5F7] flex">
      {/* डेस्कटॉप साइडबार */}
      <aside className="hidden lg:flex lg:w-[252px] shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#080C18]/90 backdrop-blur-xl sticky top-0 h-screen">
        <div className="p-5 space-y-6 overflow-y-auto no-scrollbar">
          <div className="flex items-center gap-3 px-1">
            <FutureVerseAvatar size={36} />
            <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap">
              Future Verse AI
            </span>
          </div>

          <nav className="space-y-1" aria-label="स्टूडियो टूल्स">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const locked = item.id === "code" && !isDevMode;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-cyan-500/20 to-violet-600/15 border border-cyan-400/25 text-white"
                      : "text-[#94A3B8] hover:text-white hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? "text-cyan-300" : "text-[#64748B]"}`}
                  />
                  <span className="truncate flex-1 text-left">{item.label}</span>
                  {locked && <Lock className="w-3 h-3 text-amber-300/80 shrink-0" />}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/[0.07] space-y-2">
          <div className="px-2 pb-1">
            <p className="text-xs font-medium text-white truncate">{settings.channelName}</p>
            <p className="text-[11px] text-[#64748B] truncate">
              {langLabel} · Creator Studio
            </p>
          </div>
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[#CBD5E1] hover:text-white hover:bg-white/[0.05] flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <SettingsIcon className="w-4 h-4 text-cyan-400/80" />
            <span>स्टूडियो सेटिंग्स</span>
          </button>
        </div>
      </aside>

      {/* मोबाइल मेन्यू ड्रॉअर */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[82vw] bg-[#080C18] border-r border-white/[0.08] p-5 flex flex-col justify-between h-full">
            <div className="space-y-6 overflow-y-auto no-scrollbar">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <FutureVerseAvatar size={30} />
                  <span className="font-display text-base font-semibold text-white whitespace-nowrap">
                    Future Verse AI
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="मेन्यू बंद करें"
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const locked = item.id === "code" && !isDevMode;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 ${
                        active
                          ? "bg-gradient-to-r from-cyan-500/20 to-violet-600/15 border border-cyan-400/25 text-white"
                          : "text-[#94A3B8]"
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? "text-cyan-300" : "text-[#64748B]"}`} />
                      <span className="flex-1 text-left">{item.label}</span>
                      {locked && <Lock className="w-3 h-3 text-amber-300/80 shrink-0" />}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-white/[0.08] space-y-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[#CBD5E1] flex items-center gap-2.5"
              >
                <SettingsIcon className="w-4 h-4 text-cyan-400" />
                <span>स्टूडियो सेटिंग्स</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* मुख्य स्टूडियो क्षेत्र */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-8 border-b border-white/[0.08] bg-[#040711]/88 backdrop-blur-xl flex items-center justify-between gap-4">
          <div className="absolute top-0 inset-x-0 h-[2px] fv-rgb-strip pointer-events-none" />
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="नेविगेशन मेन्यू खोलें"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#CBD5E1] hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 text-sm min-w-0">
              <FutureVerseAvatar size={28} className="lg:hidden" />
              <span className="hidden sm:inline text-[#64748B] whitespace-nowrap">Future Verse AI</span>
              <span className="hidden sm:inline text-[#475569]">/</span>
              <h1 className="font-display font-semibold text-white truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${activeThemeMeta.label} (tap to switch)`}
              aria-label={`Switch theme (${activeThemeMeta.label})`}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-[#E2E8F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ background: activeThemeMeta.swatch }}
              />
              <Palette className="w-3.5 h-3.5 text-cyan-300 hidden sm:inline" />
              <span className="hidden md:inline text-[11px]">{activeThemeMeta.label}</span>
            </button>
            <button
              type="button"
              onClick={() => setExtrasModal("whatsnew")}
              title="What's New in Future Verse AI v3.0"
              aria-label="What's New v3.0"
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/35 text-[11px] font-medium text-fuchsia-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
              <span className="hidden md:inline">What's New v3.0</span>
              <span className="md:hidden">v3.0</span>
            </button>
            <button
              type="button"
              onClick={() => setExtrasModal("profile")}
              title="Creator Profile & Badges"
              aria-label="Profile & Badges"
              className="px-2 py-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/22 border border-amber-400/30 text-[11px] font-medium text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden lg:inline">Badges</span>
            </button>
            {isDevMode && (
              <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 whitespace-nowrap">
                Unlimited (Dev Mode)
              </span>
            )}
            <PWAInstallButton compact className="lg:hidden px-2 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-[11px] font-medium text-cyan-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0" />
            {isDevMode && (
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                aria-label="Code Studio"
                title="Code Studio (Unlocked)"
                className={`lg:hidden px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                  activeTab === "code"
                    ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                    : "bg-white/[0.05] border-white/[0.1] text-[#CBD5E1]"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Code</span>
              </button>
            )}
            {liveDevConfig.features.creatorTools && (
              <button
                type="button"
                onClick={() => setActiveTab("creator")}
                aria-label="Creator Tools"
                title="Creator Tools Hub"
                className={`lg:hidden px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                  activeTab === "creator" || activeTab === "seo"
                    ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                    : "bg-white/[0.05] border-white/[0.1] text-[#CBD5E1]"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Creator</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              सेटिंग्स
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1360px] w-full mx-auto space-y-5">
          {showWhatsNewBanner && (
            <div className="rounded-xl bg-gradient-to-r from-cyan-500/15 via-violet-500/15 to-fuchsia-500/15 border border-cyan-400/35 px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-cyan-100 min-w-0">
                <Megaphone className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="truncate font-medium">{liveDevConfig.whatsNewBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setDismissedBanner(liveDevConfig.whatsNewBanner.trim())}
                aria-label="Dismiss banner"
                className="p-1 text-[#CBD5E1] hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === "assistant" && (
            <VoiceAssistantView
              settings={settings}
              memoryVault={memoryVault}
              onUpdateMemoryVault={updateMemoryVault}
              onOpenMemoryVault={() => setActiveTab("memory")}
              onChangeLanguage={handleLanguageChange}
              onChangeVoiceName={handleVoiceNameChange}
              onChangeVoiceGender={handleVoiceGenderChange}
              onSendVideoPackageTo4D={handleSendVideoPackageTo4D}
              onExecuteAction={handleAssistantAction}
              onSaveHistory={handleAddHistory}
              onOpenExtras={setExtrasModal}
            />
          )}

          {activeTab === "code" && (
            isDevMode ? (
              <CodeStudioView
                memoryVault={memoryVault}
                incomingProject={codeStudioSeed}
                onSaveHistory={handleAddHistory}
              />
            ) : (
              <DevPasscodeGate
                title="Code Studio Locked"
                subtitle="Code Editor aur Live Dev Services sirf Developer Passcode se unlock hote hain. Access ke liye passcode enter karein."
              />
            )
          )}

          {activeTab === "photo" && (
            <PhotoGeneratorView
              defaultAspect={settings.defaultAspect}
              onSendToFaceLock={handleSendPhotoToFaceLock}
              onSaveHistory={handleAddHistory}
            />
          )}

          {activeTab === "creator" && (
            <CreatorToolsHubView
              defaultLanguage={settings.language}
              defaultFormat={settings.defaultAspect === "16:9" ? "long" : "short"}
              channelName={settings.channelName}
              memoryVault={memoryVault}
              thumbnailConfig={thumbnailConfig}
              onChangeThumbnailConfig={setThumbnailConfig}
              onSaveHistory={handleAddHistory}
            />
          )}

          {activeTab === "seo" && (
            <YouTubeSeoView
              defaultLanguage={settings.language}
              defaultFormat={settings.defaultAspect === "16:9" ? "long" : "short"}
              channelName={settings.channelName}
              memoryVault={memoryVault}
              onSaveHistory={handleAddHistory}
            />
          )}

          {activeTab === "metadata" && (
            <MetadataGeneratorView
              settings={settings}
              memoryVault={memoryVault}
              initialTopic={metadataSeedTopic}
              initialFormat={metadataSeedFormat}
              autoTriggerKey={metadataAutoKey}
              result={metadataResult}
              onResultChange={setMetadataResult}
              onSendToVideoMaker={handleSendScriptToVideo}
              onSendToThumbnail={handleSendHookToThumbnail}
              onSaveProject={handleSaveProject}
            />
          )}

          {activeTab === "video" && (
            <MotionVideoMakerView
              scenes={videoScenes}
              defaultAspect={settings.defaultAspect}
              channelName={settings.channelName}
              onScenesChange={setVideoScenes}
              onVideoRendered={(url, filename) => setLatestRenderedVideo({ url, filename })}
            />
          )}

          {activeTab === "scene4d" && (
            <Scene4DBuilderView
              settings={settings}
              memoryVault={memoryVault}
              faceLock={faceLock}
              scenes={scenes4D}
              fx={fx4D}
              onChangeFaceLock={setFaceLock}
              onChangeScenes={setScenes4D}
              onChangeVoiceName={handleVoiceNameChange}
              onToggleFx={(key) => setFx4D((prev) => ({ ...prev, [key]: !prev[key] }))}
              onVideoRendered={(url, filename) => setLatestRenderedVideo({ url, filename })}
              onSaveHistory={handleAddHistory}
            />
          )}

          {activeTab === "thumbnail" && (
            <ThumbnailStudioView
              config={thumbnailConfig}
              channelName={settings.channelName}
              onChange={setThumbnailConfig}
              onSaveHistory={handleAddHistory}
            />
          )}

          {activeTab === "history" && (
            <HistoryView
              items={historyItems}
              onOpenItem={handleOpenHistoryItem}
              onDeleteItem={handleDeleteHistory}
              onClearAll={handleClearHistory}
            />
          )}

          {activeTab === "planner" && (
            <ContentPlannerView
              projects={projects}
              settings={settings}
              latestRenderedVideo={latestRenderedVideo}
              onUpdateProjects={setProjects}
            />
          )}

          {activeTab === "memory" && (
            <MemoryVaultView
              vault={memoryVault}
              onUpdateVault={updateMemoryVault}
            />
          )}
        </main>

        {activeTab !== "assistant" && (
          <footer className="hidden lg:block py-3 px-6 text-center">
            <p className="text-[11px] text-[#64748B] select-none">
              Future Verse AI hai, isse galtiyan ho sakti hain. Zaroori jaankari khud check karein. · Built by Developer Ayan
            </p>
          </footer>
        )}
      </div>

      {/* #12 Clean 5-Item Mobile Bottom Navigation Bar */}
      <nav
        aria-label="मोबाइल स्टूडियो टैब"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] bg-[#060913]/92 backdrop-blur-xl border-t border-white/[0.08] grid grid-cols-5"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors ${
                active ? "text-cyan-300" : "text-[#64748B]"
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? "text-cyan-300" : ""}`} />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* सेटिंग्स मोडल */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        memoryFactsCount={memoryVault.facts.length}
        onClearMemory={async () => {
          const fresh = await clearMemoryVault();
          setMemoryVault(fresh);
        }}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onResetAll={handleResetAll}
      />

      <ChatExtrasModal
        mode={extrasModal}
        language={settings.language}
        onClose={() => setExtrasModal(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
