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
  Home,
  Image as ImageIcon,
  Languages,
  Lock,
  Megaphone,
  Menu,
  Mic,
  Moon,
  Palette,
  Search,
  Settings as SettingsIcon,
  Sparkles,
  Star,
  Sun,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
  Workflow,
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
import { AgentsHubView } from "./components/AgentsHubView";
import { SmartTranslatorView } from "./components/SmartTranslatorView";
import { FavoritesVaultView } from "./components/FavoritesVaultView";
import { NeuralCircuitHomeView } from "./components/NeuralCircuitHomeView";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import { ParticleBackground, SectionCurveDivider } from "./components/ParticleBackground";
import { ChatExtrasModal, ExtrasModalMode } from "./components/ChatExtrasModal";
import { DevPasscodeGate } from "./components/DevControlPanel";
import { FutureVerseAvatar } from "./components/FutureVerseAvatar";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { useLiveDevConfig } from "./utils/devConfigStore";
import { useDailyUsage } from "./utils/usageLimits";
import { NEON_PALETTES, STUDIO_THEMES, useStudioTheme } from "./utils/themeStore";
import { playUiClick, useUiSound } from "./utils/uiSound";
import { videoPackageTo4DScenes } from "./utils/videoIntent";
import { hasSeenV42Changelog, markV42ChangelogSeen } from "./utils/workspaceStore";

const NAV_ITEMS: Array<{
  id: StudioTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", label: "Neural Home", shortLabel: "Home", icon: Home },
  { id: "assistant", label: "Future Verse AI", shortLabel: "Chat", icon: Bot },
  { id: "agents", label: "15 AI Agents Studio", shortLabel: "Agents", icon: Workflow },
  { id: "translate", label: "Smart Translator", shortLabel: "Translate", icon: Languages },
  { id: "favorites", label: "Favorites Vault", shortLabel: "Saved", icon: Star },
  { id: "code", label: "Code Studio", shortLabel: "Code", icon: Code2 },
  { id: "scene4d", label: "3D/4D Studio", shortLabel: "3D/4D", icon: Box },
  { id: "photo", label: "Photo Generator", shortLabel: "Photo", icon: Wand2 },
  { id: "creator", label: "Creator Tools", shortLabel: "Creator", icon: Sparkles },
  { id: "seo", label: "YouTube SEO", shortLabel: "SEO", icon: TrendingUp },
  { id: "thumbnail", label: "Thumbnail Maker", shortLabel: "Thumb", icon: ImageIcon },
  { id: "history", label: "History", shortLabel: "History", icon: History },
  { id: "metadata", label: "Title & Script", shortLabel: "Script", icon: FileText },
  { id: "video", label: "Motion Video", shortLabel: "Video", icon: Clapperboard },
  { id: "planner", label: "Planner & Export", shortLabel: "Export", icon: CalendarCheck },
  { id: "memory", label: "Memory Vault", shortLabel: "Memory", icon: Brain },
];

export default function App() {
  const { isDevMode } = useDailyUsage();
  const { config: liveDevConfig } = useLiveDevConfig();
  const {
    theme,
    cycleTheme,
    colorMode,
    toggleColorMode,
    logoVariant,
    setLogoVariant,
    neonPalette,
    setNeonPalette,
    liteMode,
    toggleLiteMode,
  } = useStudioTheme();
  const { soundEnabled, toggleSound } = useUiSound();
  const activeThemeMeta = STUDIO_THEMES.find((t) => t.id === theme) || STUDIO_THEMES[0];
  const [settings, setSettings] = useState<StudioSettings>(() => loadStudioSettings());
  const [activeTab, setActiveTab] = useState<StudioTab>("home");
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsSection, setSettingsSection] = useState<"all" | "voice">("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [assistantSpeaking, setAssistantSpeaking] = useState<boolean>(false);
  const [extrasModal, setExtrasModal] = useState<ExtrasModalMode>(null);
  const [dismissedBanner, setDismissedBanner] = useState<string>("");
  const [translateSeedText, setTranslateSeedText] = useState<string>("");

  // Show dismissible What's New v4.2 Ultra popup once per user
  useEffect(() => {
    if (!hasSeenV42Changelog()) {
      const t = window.setTimeout(() => {
        setExtrasModal("whatsnew");
      }, 600);
      return () => window.clearTimeout(t);
    }
  }, []);

  // Sync Neural Orb & AI Logo speaking state with Triple Voice Engine playback anywhere in app
  useEffect(() => {
    const onVoiceState = (ev: Event) => {
      const detail = (ev as CustomEvent<{ speaking?: boolean }>).detail;
      if (detail && typeof detail.speaking === "boolean") {
        setAssistantSpeaking(detail.speaking);
      }
    };
    window.addEventListener("fv-voice-engine-state", onVoiceState);
    return () => window.removeEventListener("fv-voice-engine-state", onVoiceState);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
    <div className="min-h-screen text-[var(--fv-text)] flex relative">
      <ParticleBackground />
      {/* डेस्कटॉप साइडबार */}
      <aside className="hidden lg:flex lg:w-[252px] shrink-0 flex-col justify-between border-r border-[var(--fv-border)] bg-[var(--fv-surface)]/92 sticky top-0 h-screen">
        <div className="p-5 space-y-6 overflow-y-auto no-scrollbar">
          <div className="flex items-center gap-3 px-1">
            <FutureVerseAvatar size={36} isSpeaking={assistantSpeaking} />
            <span className="font-display text-base font-semibold tracking-tight text-[var(--fv-text)] whitespace-nowrap">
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
                  onClick={() => {
                    playUiClick();
                    setActiveTab(item.id);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-all whitespace-nowrap cursor-pointer fv-tactile ${
                    active
                      ? "bg-gradient-to-r from-cyan-500/20 to-violet-600/15 border border-cyan-400/35 text-[var(--fv-text)]"
                      : "text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] hover:bg-[var(--fv-surface-2)] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? "text-cyan-500 dark:text-cyan-300" : "text-[var(--fv-text-muted)]"}`}
                  />
                  <span className="truncate flex-1 text-left">{item.label}</span>
                  {locked && <Lock className="w-3 h-3 text-amber-400/80 shrink-0" />}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-[var(--fv-border)] space-y-2">
          <div className="px-2 pb-1">
            <p className="text-xs font-medium text-[var(--fv-text)] truncate">{settings.channelName}</p>
            <p className="text-[11px] text-[var(--fv-text-muted)] truncate">
              {langLabel} · Creator Studio
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                playUiClick();
                toggleColorMode();
              }}
              className="px-2.5 py-2 rounded-xl bg-[var(--fv-surface-2)] hover:brightness-105 border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center justify-center gap-1.5 cursor-pointer fv-tactile"
            >
              {colorMode === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
              <span>{colorMode === "dark" ? "Light" : "Dark"}</span>
            </button>
            <button
              type="button"
              onClick={toggleSound}
              className="px-2.5 py-2 rounded-xl bg-[var(--fv-surface-2)] hover:brightness-105 border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center justify-center gap-1.5 cursor-pointer fv-tactile"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-[var(--fv-text-muted)]" />}
              <span>{soundEnabled ? "Sound" : "Muted"}</span>
            </button>
          </div>
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => {
              playUiClick();
              setSettingsOpen(true);
            }}
            className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] hover:bg-[var(--fv-surface-2)] flex items-center gap-2.5 transition-colors cursor-pointer fv-tactile"
          >
            <SettingsIcon className="w-4 h-4 text-cyan-500 dark:text-cyan-400/80" />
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
          <div className="relative z-10 w-68 max-w-[82vw] fv-liquid-glass border-r border-[var(--fv-border)] p-5 flex flex-col justify-between h-full text-[var(--fv-text)]">
            <div className="space-y-6 overflow-y-auto no-scrollbar">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <FutureVerseAvatar size={30} isSpeaking={assistantSpeaking} />
                  <span className="font-display text-base font-semibold text-[var(--fv-text)] whitespace-nowrap">
                    Future Verse AI
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="मेन्यू बंद करें"
                  className="p-1.5 rounded-lg text-[var(--fv-text-muted)] hover:text-[var(--fv-text)]"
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
                        playUiClick();
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 fv-tactile ${
                        active
                          ? "bg-gradient-to-r from-cyan-500/20 to-violet-600/15 border border-cyan-400/35 text-[var(--fv-text)]"
                          : "text-[var(--fv-text-muted)] hover:text-[var(--fv-text)]"
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? "text-cyan-500 dark:text-cyan-300" : "text-[var(--fv-text-muted)]"}`} />
                      <span className="flex-1 text-left">{item.label}</span>
                      {locked && <Lock className="w-3 h-3 text-amber-400/80 shrink-0" />}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[var(--fv-border)] space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    toggleColorMode();
                  }}
                  className="px-2.5 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center justify-center gap-1.5 cursor-pointer fv-tactile"
                >
                  {colorMode === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
                  <span>{colorMode === "dark" ? "Light" : "Dark"}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleSound}
                  className="px-2.5 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center justify-center gap-1.5 cursor-pointer fv-tactile"
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-[var(--fv-text-muted)]" />}
                  <span>{soundEnabled ? "Sound" : "Muted"}</span>
                </button>
              </div>
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] flex items-center gap-2.5"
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
        <header className="sticky top-0 z-30 h-14 px-3.5 sm:px-8 fv-progressive-header flex items-center justify-between gap-2 sm:gap-4">
          <div className="absolute top-0 inset-x-0 h-[2px] fv-rgb-strip pointer-events-none" />
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setMobileMenuOpen(true);
              }}
              aria-label="नेविगेशन मेन्यू खोलें"
              className="lg:hidden p-2 -ml-1.5 rounded-lg text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] fv-tactile"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <FutureVerseAvatar size={28} isSpeaking={assistantSpeaking} className="lg:hidden" />
              <span className="hidden sm:inline text-[var(--fv-text-muted)] whitespace-nowrap">Future Verse AI</span>
              <span className="hidden sm:inline text-[var(--fv-text-muted)]/60">/</span>
              <h1 className="font-display font-semibold text-[var(--fv-text)] truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setCommandOpen(true);
              }}
              title="Quick Command Palette (Ctrl+K)"
              aria-label="Quick Command Palette"
              className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-[var(--fv-surface-2)] hover:brightness-105 border border-[var(--fv-border)] text-xs text-[var(--fv-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 fv-tactile"
            >
              <Search className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-300" />
              <span className="hidden md:inline text-[11px] text-[var(--fv-text-muted)] font-mono">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playUiClick();
                toggleColorMode();
              }}
              title={`Switch to ${colorMode === "dark" ? "Light" : "Dark"} mode`}
              aria-label="Toggle Dark or Light Mode"
              className="p-1.5 rounded-xl bg-[var(--fv-surface-2)] hover:brightness-105 border border-[var(--fv-border)] text-[var(--fv-text)] transition-colors shrink-0 cursor-pointer fv-tactile"
            >
              {colorMode === "dark" ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                playUiClick();
                cycleTheme();
              }}
              title={`Theme: ${activeThemeMeta.label} (tap to switch)`}
              aria-label={`Switch theme (${activeThemeMeta.label})`}
              className="hidden sm:flex px-2 py-1.5 rounded-xl bg-[var(--fv-surface-2)] hover:brightness-105 border border-[var(--fv-border)] text-xs text-[var(--fv-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer items-center gap-1.5 fv-tactile"
            >
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ background: activeThemeMeta.swatch }}
              />
              <Palette className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-300 hidden md:inline" />
            </button>
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setExtrasModal("whatsnew");
              }}
              title="What's New in Future Verse AI v4.2 Ultra"
              aria-label="What's New v4.2 Ultra"
              className="hidden md:inline-flex px-2.5 py-1.5 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/35 text-[11px] font-medium text-fuchsia-700 dark:text-fuchsia-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer items-center gap-1 fv-tactile"
            >
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-500 dark:text-fuchsia-300" />
              <span>v4.2 Ultra</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setExtrasModal("profile");
              }}
              title="Creator Profile & Badges"
              aria-label="Profile & Badges"
              className="px-2 py-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/22 border border-amber-400/30 text-[11px] font-medium text-amber-700 dark:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 fv-tactile"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
              <span className="hidden xl:inline">Badges</span>
            </button>
            {isDevMode && (
              <span className="hidden xl:inline-flex px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 border border-emerald-400/40 text-emerald-700 dark:text-emerald-200 whitespace-nowrap">
                Unlimited (Dev Mode)
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setSettingsOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-[var(--fv-surface-2)] hover:brightness-105 border border-[var(--fv-border)] text-xs font-medium text-[var(--fv-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer fv-tactile"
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

          {activeTab === "home" && (
            <NeuralCircuitHomeView
              settings={settings}
              memoryFactsCount={memoryVault.facts.length}
              isSpeaking={assistantSpeaking}
              onSpeakingChange={setAssistantSpeaking}
              onOpenMemory={() => setActiveTab("memory")}
              onOpenAgents={() => setActiveTab("agents")}
              onOpenSoul={() => setActiveTab("assistant")}
              onOpenChat={() => setActiveTab("assistant")}
              onOpenTranslate={() => setActiveTab("translate")}
              onOpenSettings={() => {
                setSettingsSection("all");
                setSettingsOpen(true);
              }}
            />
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
              onSpeakingChange={setAssistantSpeaking}
              onTranslateText={(txt) => {
                setTranslateSeedText(txt);
                setActiveTab("translate");
              }}
            />
          )}

          {activeTab === "agents" && (
            <AgentsHubView
              language={settings.language}
              channelName={settings.channelName}
              niche={settings.channelNiche}
              memoryVault={memoryVault}
              onSaveHistory={handleAddHistory}
              onSendToThumbnail={(headline, subline, previewTitle) => {
                setThumbnailConfig((prev) => ({
                  ...prev,
                  headline,
                  subline,
                  previewTitle,
                }));
                setActiveTab("thumbnail");
              }}
            />
          )}

          {activeTab === "translate" && (
            <SmartTranslatorView
              settings={settings}
              memoryVault={memoryVault}
              initialText={translateSeedText}
            />
          )}

          {activeTab === "favorites" && <FavoritesVaultView />}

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
          <footer className="hidden lg:block pb-4 px-6 text-center space-y-2">
            <SectionCurveDivider />
            <p className="text-[11px] text-[var(--fv-text-muted)] select-none">
              Future Verse AI hai, isse galtiyan ho sakti hain. Zaroori jaankari khud check karein. · Built by Developer Ayan
            </p>
          </footer>
        )}
      </div>

      {/* Clean 5-Item Mobile Bottom Navigation Bar: Home, Chat, Voice, Translate, Settings */}
      <nav
        aria-label="मोबाइल स्टूडियो टैब"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] fv-liquid-glass border-t border-[var(--fv-border)] grid grid-cols-5"
      >
        {(
          [
            {
              key: "home",
              label: "Home",
              icon: Home,
              active: activeTab === "home",
              onClick: () => setActiveTab("home"),
            },
            {
              key: "chat",
              label: "Chat",
              icon: Bot,
              active: activeTab === "assistant",
              onClick: () => setActiveTab("assistant"),
            },
            {
              key: "voice",
              label: "Voice",
              icon: Mic,
              active: settingsOpen && settingsSection === "voice",
              onClick: () => {
                setSettingsSection("voice");
                setSettingsOpen(true);
              },
            },
            {
              key: "translate",
              label: "Translate",
              icon: Languages,
              active: activeTab === "translate",
              onClick: () => setActiveTab("translate"),
            },
            {
              key: "settings",
              label: "Settings",
              icon: SettingsIcon,
              active: settingsOpen && settingsSection === "all",
              onClick: () => {
                setSettingsSection("all");
                setSettingsOpen(true);
              },
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                playUiClick();
                item.onClick();
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors fv-tactile ${
                item.active ? "text-cyan-500 dark:text-cyan-300" : "text-[var(--fv-text-muted)]"
              }`}
            >
              <Icon className={`w-4 h-4 ${item.active ? "text-cyan-500 dark:text-cyan-300" : ""}`} />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* सेटिंग्स मोडल */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        initialSection={settingsSection}
        memoryFactsCount={memoryVault.facts.length}
        onClearMemory={async () => {
          const fresh = await clearMemoryVault();
          setMemoryVault(fresh);
        }}
        onClose={() => {
          setSettingsOpen(false);
          setSettingsSection("all");
        }}
        onSave={handleSaveSettings}
        onResetAll={handleResetAll}
      />

      <ChatExtrasModal
        mode={extrasModal}
        language={settings.language}
        onClose={() => {
          if (extrasModal === "whatsnew") {
            markV42ChangelogSeen();
          }
          setExtrasModal(null);
        }}
      />

      <CommandPaletteModal
        isOpen={commandOpen}
        isDevMode={isDevMode}
        colorMode={colorMode}
        soundEnabled={soundEnabled}
        liteMode={liteMode}
        logoVariant={logoVariant}
        neonPalette={neonPalette}
        onClose={() => setCommandOpen(false)}
        onSelectTab={(tab) => setActiveTab(tab)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExtras={(mode) => setExtrasModal(mode)}
        onToggleColorMode={toggleColorMode}
        onCycleTheme={cycleTheme}
        onToggleSound={toggleSound}
        onToggleLiteMode={toggleLiteMode}
        onToggleLogoVariant={() => setLogoVariant(logoVariant === "infinity" ? "star" : "infinity")}
        onCycleNeonPalette={() => {
          const idx = NEON_PALETTES.findIndex((p) => p.id === neonPalette);
          setNeonPalette(NEON_PALETTES[(idx + 1) % NEON_PALETTES.length].id);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
