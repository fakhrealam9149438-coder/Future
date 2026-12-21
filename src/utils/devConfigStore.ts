import { useCallback, useEffect, useState } from "react";
import { ChatModelId } from "../types/studio";

export type DevAccentPreset = "default" | "neon-blue" | "red" | "green" | "purple";

export interface LiveDevFeatures {
  voiceOutput: boolean;
  creatorTools: boolean;
  videoTab: boolean;
}

export interface LiveDevConfig {
  accentPreset: DevAccentPreset;
  welcomeMessage: string;
  customSystemInstruction: string;
  defaultModel: ChatModelId;
  features: LiveDevFeatures;
  whatsNewBanner: string;
}

const STORAGE_KEY = "future_verse_dev_config_v1";
const UPDATE_EVENT = "fv-dev-config-changed";

export const DEFAULT_LIVE_DEV_CONFIG: LiveDevConfig = {
  accentPreset: "default",
  welcomeMessage: "",
  customSystemInstruction: "",
  defaultModel: "gemini",
  features: {
    voiceOutput: true,
    creatorTools: true,
    videoTab: true,
  },
  whatsNewBanner: "",
};

export const DEV_ACCENT_OPTIONS: Array<{
  id: DevAccentPreset;
  label: string;
  swatch: string;
}> = [
  { id: "default", label: "RGB Default", swatch: "linear-gradient(90deg, #22d3ee, #a855f7, #ec4899, #10b981)" },
  { id: "neon-blue", label: "Neon Blue", swatch: "linear-gradient(90deg, #00e5ff, #3b82f6, #06b6d4)" },
  { id: "red", label: "Red", swatch: "linear-gradient(90deg, #ef4444, #f97316, #fb7185)" },
  { id: "green", label: "Green", swatch: "linear-gradient(90deg, #10b981, #22c55e, #34d399)" },
  { id: "purple", label: "Purple", swatch: "linear-gradient(90deg, #a855f7, #8b5cf6, #ec4899)" },
];

export function applyDevAccentToDom(preset: DevAccentPreset): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!preset || preset === "default") {
    root.removeAttribute("data-fv-accent");
  } else {
    root.setAttribute("data-fv-accent", preset);
  }
}

export function loadLiveDevConfig(): LiveDevConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LIVE_DEV_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LiveDevConfig>;
    const validAccents: DevAccentPreset[] = ["default", "neon-blue", "red", "green", "purple"];
    const accentPreset = validAccents.includes(parsed.accentPreset as DevAccentPreset)
      ? (parsed.accentPreset as DevAccentPreset)
      : "default";
    return {
      accentPreset,
      welcomeMessage: typeof parsed.welcomeMessage === "string" ? parsed.welcomeMessage : "",
      customSystemInstruction:
        typeof parsed.customSystemInstruction === "string" ? parsed.customSystemInstruction : "",
      defaultModel: parsed.defaultModel === "openrouter/free" ? "openrouter/free" : "gemini",
      features: {
        voiceOutput: parsed.features?.voiceOutput !== false,
        creatorTools: parsed.features?.creatorTools !== false,
        videoTab: parsed.features?.videoTab !== false,
      },
      whatsNewBanner: typeof parsed.whatsNewBanner === "string" ? parsed.whatsNewBanner : "",
    };
  } catch {
    return DEFAULT_LIVE_DEV_CONFIG;
  }
}

export function saveLiveDevConfig(next: LiveDevConfig): LiveDevConfig {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  applyDevAccentToDom(next.accentPreset);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  }
  return next;
}

export function resetLiveDevConfig(): LiveDevConfig {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  applyDevAccentToDom("default");
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  }
  return DEFAULT_LIVE_DEV_CONFIG;
}

export interface ParsedCommandResult {
  next: LiveDevConfig;
  summary: string;
  didMatch: boolean;
}

/**
 * Natural Hindi / English live command parser for Dev Panel (no redeploy needed).
 */
export function parseDevCommand(input: string, current: LiveDevConfig): ParsedCommandResult {
  const raw = input.trim();
  const lower = raw.toLowerCase();
  if (!raw) {
    return { next: current, summary: "Koi command likhein.", didMatch: false };
  }

  let next: LiveDevConfig = {
    ...current,
    features: { ...current.features },
  };
  const changes: string[] = [];

  if (/\b(reset|default karo|reset to default|sab default)\b/i.test(raw)) {
    return {
      next: DEFAULT_LIVE_DEV_CONFIG,
      summary: "Sabhi settings default par reset ho gayi.",
      didMatch: true,
    };
  }

  // Accent color commands
  if (/(neon\s*blue|blue\s*(accent|theme|color)|neela)/i.test(lower)) {
    next.accentPreset = "neon-blue";
    changes.push("Accent → Neon Blue");
  } else if (/\b(red|laal)\b/i.test(lower) && /(accent|theme|color|rang|karo|lagao)/i.test(lower)) {
    next.accentPreset = "red";
    changes.push("Accent → Red");
  } else if (/\b(green|hara)\b/i.test(lower) && /(accent|theme|color|rang|karo|lagao)/i.test(lower)) {
    next.accentPreset = "green";
    changes.push("Accent → Green");
  } else if (/\b(purple|violet|baingani)\b/i.test(lower) && /(accent|theme|color|rang|karo|lagao)/i.test(lower)) {
    next.accentPreset = "purple";
    changes.push("Accent → Purple");
  } else if (/(rgb default|default color|default accent|normal rgb)/i.test(lower)) {
    next.accentPreset = "default";
    changes.push("Accent → RGB Default");
  } else if (/^neon\s*blue$/i.test(lower)) {
    next.accentPreset = "neon-blue";
    changes.push("Accent → Neon Blue");
  } else if (/^red$/i.test(lower)) {
    next.accentPreset = "red";
    changes.push("Accent → Red");
  } else if (/^green$/i.test(lower)) {
    next.accentPreset = "green";
    changes.push("Accent → Green");
  } else if (/^purple$/i.test(lower)) {
    next.accentPreset = "purple";
    changes.push("Accent → Purple");
  }

  // Model switching
  if (/(openrouter|free model)/i.test(lower)) {
    next.defaultModel = "openrouter/free";
    changes.push("Default Model → openrouter/free");
  } else if (/(gemini|flash lite)/i.test(lower) && /(model|switch|set|use|karo|lagao)/i.test(lower)) {
    next.defaultModel = "gemini";
    changes.push("Default Model → Gemini 3.5 Flash Lite");
  }

  // Feature toggles
  const wantsOff = /\b(off|band|hide|disable|chhupao)\b/i.test(lower);
  const wantsOn = /\b(on|chalu|show|enable|dikhao)\b/i.test(lower);

  if (/(voice|awaz|aawaz|tts|speak)/i.test(lower) && (wantsOff || wantsOn)) {
    next.features.voiceOutput = wantsOn && !wantsOff;
    changes.push(`Voice Output → ${next.features.voiceOutput ? "ON" : "OFF"}`);
  }
  if (/(creator\s*tools|seo|thumbnail|script)/i.test(lower) && (wantsOff || wantsOn)) {
    next.features.creatorTools = wantsOn && !wantsOff;
    changes.push(`Creator Tools → ${next.features.creatorTools ? "ON" : "OFF"}`);
  }
  if (/(video\s*tab|video|3d|4d)/i.test(lower) && (wantsOff || wantsOn)) {
    next.features.videoTab = wantsOn && !wantsOff;
    changes.push(`Video Tab → ${next.features.videoTab ? "ON" : "OFF"}`);
  }

  // Welcome message
  const welcomeMatch = raw.match(/^(?:welcome|greeting|welcome message|swagat)\s*[:=-]?\s+(.+)$/i);
  if (welcomeMatch?.[1]) {
    next.welcomeMessage = welcomeMatch[1].trim().slice(0, 260);
    changes.push("Welcome Message updated");
  }

  // System instruction
  const instMatch = raw.match(/^(?:instruction|system|prompt|nirdesh|rule)\s*[:=-]?\s+(.+)$/i);
  if (instMatch?.[1]) {
    next.customSystemInstruction = instMatch[1].trim().slice(0, 1200);
    changes.push("AI System Instructions updated");
  }

  // What's New banner
  const bannerMatch = raw.match(/^(?:banner|whats new|what's new|update|announcement|notice)\s*[:=-]?\s+(.+)$/i);
  if (bannerMatch?.[1]) {
    const val = bannerMatch[1].trim();
    if (/^(clear|hide|remove|off|band)$/i.test(val)) {
      next.whatsNewBanner = "";
      changes.push("What's New Banner hidden");
    } else {
      next.whatsNewBanner = val.slice(0, 220);
      changes.push("What's New Banner updated");
    }
  }

  if (changes.length === 0) {
    return {
      next: current,
      summary:
        "Command samajh nahi aaya. Try: 'accent green', 'voice off', 'video tab off', 'model openrouter', 'welcome Namaste!', 'banner Update v2 live!' ya 'reset'.",
      didMatch: false,
    };
  }

  return {
    next,
    summary: `Updated: ${changes.join(" · ")}`,
    didMatch: true,
  };
}

export function useLiveDevConfig() {
  const [config, setConfig] = useState<LiveDevConfig>(() => loadLiveDevConfig());

  useEffect(() => {
    applyDevAccentToDom(config.accentPreset);
  }, [config.accentPreset]);

  useEffect(() => {
    const sync = () => {
      const latest = loadLiveDevConfig();
      setConfig(latest);
      applyDevAccentToDom(latest.accentPreset);
    };
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const updateConfig = useCallback((updater: (prev: LiveDevConfig) => LiveDevConfig) => {
    setConfig((prev) => {
      const next = updater(prev);
      saveLiveDevConfig(next);
      return next;
    });
  }, []);

  const resetConfig = useCallback(() => {
    const fresh = resetLiveDevConfig();
    setConfig(fresh);
  }, []);

  return { config, updateConfig, resetConfig };
}
