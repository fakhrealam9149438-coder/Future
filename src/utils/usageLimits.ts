import { useEffect, useState } from "react";

export type UsageQuotaType = "chat" | "photo" | "video" | "code";

/**
 * Easy-to-edit daily free limits per user (resets every day at local midnight).
 */
export const DAILY_LIMITS: Record<UsageQuotaType, number> = {
  chat: 25,
  photo: 5,
  video: 3,
  code: 15,
};

export const LIMIT_REACHED_MESSAGE =
  "Aaj ki free limit poori ho gayi hai! Kal dobara try karein ya tab tak apne saved projects aur built-in editor ka use karein.";

const STORAGE_KEY_PREFIX = "future_verse_usage_";
const UPDATE_EVENT = "fv-usage-updated";

export interface DailyUsageSnapshot {
  date: string;
  chat: number;
  photo: number;
  video: number;
  code: number;
}

export function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDailyUsage(): DailyUsageSnapshot {
  const today = getLocalDateKey();
  const fallback: DailyUsageSnapshot = { date: today, chat: 0, photo: 0, video: 0, code: 0 };

  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${today}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DailyUsageSnapshot>;
    return {
      date: today,
      chat: typeof parsed.chat === "number" && parsed.chat >= 0 ? Math.floor(parsed.chat) : 0,
      photo: typeof parsed.photo === "number" && parsed.photo >= 0 ? Math.floor(parsed.photo) : 0,
      video: typeof parsed.video === "number" && parsed.video >= 0 ? Math.floor(parsed.video) : 0,
      code: typeof parsed.code === "number" && parsed.code >= 0 ? Math.floor(parsed.code) : 0,
    };
  } catch {
    return fallback;
  }
}

function saveDailyUsage(snapshot: DailyUsageSnapshot): void {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${snapshot.date}`, JSON.stringify(snapshot));
    // Clean up old date keys quietly to keep localStorage lightweight on 4GB RAM Android
    const keepKey = `${STORAGE_KEY_PREFIX}${snapshot.date}`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_KEY_PREFIX) && k !== keepKey) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore quota error
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  }
}

const DEV_MODE_STORAGE_KEY = "isDeveloperMode";

export function isDeveloperModeEnabled(): boolean {
  try {
    return localStorage.getItem(DEV_MODE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setDeveloperMode(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(DEV_MODE_STORAGE_KEY, "true");
    } else {
      localStorage.setItem(DEV_MODE_STORAGE_KEY, "false");
    }
  } catch {
    // ignore storage errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  }
}

export function getRemainingQuota(type: UsageQuotaType, snapshot = getDailyUsage()): number {
  if (type === "chat") return Number.POSITIVE_INFINITY;
  return Math.max(0, DAILY_LIMITS[type] - snapshot[type]);
}

export function canConsumeQuota(type: UsageQuotaType): boolean {
  if (type === "chat") return true;
  if (isDeveloperModeEnabled()) return true;
  return getRemainingQuota(type) > 0;
}

export function consumeQuota(type: UsageQuotaType): DailyUsageSnapshot {
  const current = getDailyUsage();
  if (type === "chat" || isDeveloperModeEnabled()) return current;
  const next: DailyUsageSnapshot = {
    ...current,
    [type]: Math.min(DAILY_LIMITS[type], current[type] + 1),
  };
  saveDailyUsage(next);
  return next;
}

export function useDailyUsage() {
  const [usage, setUsage] = useState<DailyUsageSnapshot>(() => getDailyUsage());
  const [isDevMode, setIsDevMode] = useState<boolean>(() => isDeveloperModeEnabled());

  useEffect(() => {
    const sync = () => {
      setUsage(getDailyUsage());
      setIsDevMode(isDeveloperModeEnabled());
    };
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener("storage", sync);
    // Automatically refresh if day rolls over past midnight while app stays open
    const interval = window.setInterval(() => {
      const today = getLocalDateKey();
      setUsage((prev) => (prev.date === today ? prev : getDailyUsage()));
    }, 60_000);

    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener("storage", sync);
      window.clearInterval(interval);
    };
  }, []);

  return {
    usage,
    isDevMode,
    remainingChat: getRemainingQuota("chat", usage),
    remainingPhoto: getRemainingQuota("photo", usage),
    remainingVideo: getRemainingQuota("video", usage),
    remainingCode: getRemainingQuota("code", usage),
  };
}
