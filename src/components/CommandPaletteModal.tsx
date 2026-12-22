import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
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
  Moon,
  Palette,
  Search,
  Settings,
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
import { StudioTab } from "../types/studio";
import { LogoVariant, NeonPaletteId, StudioColorMode } from "../utils/themeStore";
import { playUiClick } from "../utils/uiSound";
import { ExtrasModalMode } from "./ChatExtrasModal";

interface CommandItem {
  id: string;
  label: string;
  group: "Tools" | "Quick Actions" | "Preferences";
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  isDevMode: boolean;
  colorMode: StudioColorMode;
  soundEnabled: boolean;
  liteMode?: boolean;
  logoVariant?: LogoVariant;
  neonPalette?: NeonPaletteId;
  onClose: () => void;
  onSelectTab: (tab: StudioTab) => void;
  onOpenSettings: () => void;
  onOpenExtras: (mode: ExtrasModalMode) => void;
  onToggleColorMode: () => void;
  onCycleTheme: () => void;
  onToggleSound: () => void;
  onToggleLiteMode?: () => void;
  onToggleLogoVariant?: () => void;
  onCycleNeonPalette?: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  isDevMode,
  colorMode,
  soundEnabled,
  liteMode = false,
  logoVariant = "infinity",
  neonPalette = "cyber-blue",
  onClose,
  onSelectTab,
  onOpenSettings,
  onOpenExtras,
  onToggleColorMode,
  onCycleTheme,
  onToggleSound,
  onToggleLiteMode,
  onToggleLogoVariant,
  onCycleNeonPalette,
}) => {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<CommandItem[]>(
    () => [
      {
        id: "tab-home",
        label: "Neural Circuit Home",
        group: "Tools",
        hint: "Dashboard & Log",
        icon: Home,
        onSelect: () => onSelectTab("home"),
      },
      {
        id: "tab-assistant",
        label: "Future Verse AI Chat",
        group: "Tools",
        hint: "Voice & Smart AI",
        icon: Bot,
        onSelect: () => onSelectTab("assistant"),
      },
      {
        id: "tab-agents",
        label: "15 AI Agents Studio (Ultra v2.0)",
        group: "Tools",
        hint: "6-Step Pipeline",
        icon: Workflow,
        onSelect: () => onSelectTab("agents"),
      },
      {
        id: "tab-translate",
        label: "Smart Translator",
        group: "Tools",
        hint: "17+ Languages",
        icon: Languages,
        onSelect: () => onSelectTab("translate"),
      },
      {
        id: "tab-favorites",
        label: "Favorites Vault (Starred)",
        group: "Tools",
        hint: "Saved Replies",
        icon: Star,
        onSelect: () => onSelectTab("favorites"),
      },
      {
        id: "tab-creator",
        label: "Creator Tools Hub",
        group: "Tools",
        hint: "YT Checker, Recap, Lyrics",
        icon: Sparkles,
        onSelect: () => onSelectTab("creator"),
      },
      {
        id: "tab-scene4d",
        label: "3D / 4D Video Studio",
        group: "Tools",
        hint: "Veo & Storyboard",
        icon: Box,
        onSelect: () => onSelectTab("scene4d"),
      },
      {
        id: "tab-photo",
        label: "Photo Generator",
        group: "Tools",
        hint: "4K / 3K / 2D",
        icon: Wand2,
        onSelect: () => onSelectTab("photo"),
      },
      {
        id: "tab-code",
        label: isDevMode ? "Code Studio" : "Code Studio (Locked)",
        group: "Tools",
        hint: isDevMode ? "Unlocked" : "Passcode required",
        icon: isDevMode ? Code2 : Lock,
        onSelect: () => onSelectTab("code"),
      },
      {
        id: "tab-seo",
        label: "YouTube SEO",
        group: "Tools",
        hint: "Titles & Tags",
        icon: TrendingUp,
        onSelect: () => onSelectTab("seo"),
      },
      {
        id: "tab-thumbnail",
        label: "Thumbnail Maker",
        group: "Tools",
        hint: "16:9 Canvas",
        icon: ImageIcon,
        onSelect: () => onSelectTab("thumbnail"),
      },
      {
        id: "tab-metadata",
        label: "Title & Script Generator",
        group: "Tools",
        icon: FileText,
        onSelect: () => onSelectTab("metadata"),
      },
      {
        id: "tab-video",
        label: "Motion Video Maker",
        group: "Tools",
        icon: Clapperboard,
        onSelect: () => onSelectTab("video"),
      },
      {
        id: "tab-history",
        label: "Saved History",
        group: "Tools",
        icon: History,
        onSelect: () => onSelectTab("history"),
      },
      {
        id: "tab-planner",
        label: "Planner & Export",
        group: "Tools",
        icon: CalendarCheck,
        onSelect: () => onSelectTab("planner"),
      },
      {
        id: "tab-memory",
        label: "Memory Vault",
        group: "Tools",
        icon: Brain,
        onSelect: () => onSelectTab("memory"),
      },
      {
        id: "act-quiz",
        label: "Student Quiz Master",
        group: "Quick Actions",
        hint: "4-option MCQs",
        icon: Trophy,
        onSelect: () => onOpenExtras("quiz"),
      },
      {
        id: "act-story",
        label: "Interactive Story Game",
        group: "Quick Actions",
        hint: "A/B choices",
        icon: Sparkles,
        onSelect: () => onOpenExtras("story"),
      },
      {
        id: "act-profile",
        label: "Creator Profile & Badges",
        group: "Quick Actions",
        hint: "XP & Ranks",
        icon: Trophy,
        onSelect: () => onOpenExtras("profile"),
      },
      {
        id: "act-whatsnew",
        label: "What's New in v4.2 Ultra",
        group: "Quick Actions",
        icon: Sparkles,
        onSelect: () => onOpenExtras("whatsnew"),
      },
      {
        id: "act-settings",
        label: "Studio Settings",
        group: "Quick Actions",
        icon: Settings,
        onSelect: onOpenSettings,
      },
      {
        id: "pref-mode",
        label: colorMode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
        group: "Preferences",
        hint: `Now: ${colorMode}`,
        icon: colorMode === "dark" ? Sun : Moon,
        onSelect: onToggleColorMode,
      },
      ...(onCycleNeonPalette
        ? [
            {
              id: "pref-neon",
              label: "Cycle Neon Color Theme",
              group: "Preferences" as const,
              hint: neonPalette,
              icon: Palette,
              onSelect: onCycleNeonPalette,
            },
          ]
        : []),
      ...(onToggleLogoVariant
        ? [
            {
              id: "pref-logo",
              label:
                logoVariant === "infinity"
                  ? "Switch Logo to Quantum Star"
                  : "Switch Logo to Infinity Prism",
              group: "Preferences" as const,
              hint: "Pure Symbol",
              icon: Sparkles,
              onSelect: onToggleLogoVariant,
            },
          ]
        : []),
      ...(onToggleLiteMode
        ? [
            {
              id: "pref-lite",
              label: liteMode ? "Disable Lite Mode (Battery Saver)" : "Enable Lite Mode (Battery Saver)",
              group: "Preferences" as const,
              hint: liteMode ? "ON" : "OFF",
              icon: BatteryCharging,
              onSelect: onToggleLiteMode,
            },
          ]
        : []),
      {
        id: "pref-theme",
        label: "Cycle Base Surface Theme",
        group: "Preferences",
        icon: Palette,
        onSelect: onCycleTheme,
      },
      {
        id: "pref-sound",
        label: soundEnabled ? "Mute Soft UI Sound" : "Enable Soft UI Sound",
        group: "Preferences",
        hint: soundEnabled ? "ON" : "OFF",
        icon: soundEnabled ? Volume2 : VolumeX,
        onSelect: onToggleSound,
      },
    ],
    [
      isDevMode,
      colorMode,
      soundEnabled,
      liteMode,
      logoVariant,
      neonPalette,
      onSelectTab,
      onOpenSettings,
      onOpenExtras,
      onToggleColorMode,
      onCycleTheme,
      onToggleSound,
      onToggleLiteMode,
      onToggleLogoVariant,
      onCycleNeonPalette,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint || "").toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const runItem = (item: CommandItem) => {
    playUiClick();
    onClose();
    item.onSelect();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Command Palette"
      onClick={onClose}
    >
      <div
        className="fv-liquid-glass fv-reveal w-full max-w-xl rounded-2xl overflow-hidden text-[var(--fv-text)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--fv-border)]">
          <Search className="w-4 h-4 text-cyan-500 dark:text-cyan-300 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter" && filtered[activeIndex]) {
                e.preventDefault();
                runItem(filtered[activeIndex]);
              }
            }}
            placeholder="Jump to tool, agent, theme, or action..."
            className="flex-1 min-w-0 bg-transparent text-sm text-[var(--fv-text)] placeholder:text-[var(--fv-text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Command Palette"
            className="p-1.5 rounded-lg text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] cursor-pointer fv-tactile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--fv-text-muted)]">
              No matching tool or action found.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(item)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer fv-tactile ${
                    active
                      ? "bg-cyan-500/18 text-[var(--fv-text)]"
                      : "hover:bg-[var(--fv-surface-2)] text-[var(--fv-text-muted)] hover:text-[var(--fv-text)]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-cyan-500 dark:text-cyan-300" : "text-[var(--fv-text-muted)]"
                      }`}
                    />
                    <span className="text-sm font-medium truncate">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--fv-text-muted)] shrink-0">
                    {item.hint && <span className="hidden sm:inline">{item.hint}</span>}
                    <span aria-hidden="true">·</span>
                    <span>{item.group}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--fv-border)] flex items-center justify-between text-[11px] text-[var(--fv-text-muted)]">
          <span>Use ↑↓ and Enter to jump</span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};
