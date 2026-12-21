import { useCallback, useEffect, useState } from "react";

export interface UserStats {
  totalChats: number;
  totalQuizzes: number;
  bestQuizScore: number;
  totalStories: number;
  totalCreatorPrompts: number;
  totalVideos: number;
  displayName: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  subtitle: string;
  unlocked: boolean;
  tier: "starter" | "creator" | "legend";
}

const STATS_KEY = "fv_user_profile_stats_v1";
const STATS_EVENT = "fv-user-stats-updated";

export const DEFAULT_USER_STATS: UserStats = {
  totalChats: 0,
  totalQuizzes: 0,
  bestQuizScore: 0,
  totalStories: 0,
  totalCreatorPrompts: 0,
  totalVideos: 0,
  displayName: "Future Creator",
};

export function loadUserStats(): UserStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_USER_STATS;
    const p = JSON.parse(raw) as Partial<UserStats>;
    return {
      totalChats: Number(p.totalChats) || 0,
      totalQuizzes: Number(p.totalQuizzes) || 0,
      bestQuizScore: Number(p.bestQuizScore) || 0,
      totalStories: Number(p.totalStories) || 0,
      totalCreatorPrompts: Number(p.totalCreatorPrompts) || 0,
      totalVideos: Number(p.totalVideos) || 0,
      displayName: typeof p.displayName === "string" && p.displayName.trim() ? p.displayName.trim() : "Future Creator",
    };
  } catch {
    return DEFAULT_USER_STATS;
  }
}

export function incrementUserStat(
  key: "totalChats" | "totalQuizzes" | "totalStories" | "totalCreatorPrompts" | "totalVideos",
  by = 1
): UserStats {
  const cur = loadUserStats();
  const next = { ...cur, [key]: (cur[key] || 0) + by };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(STATS_EVENT));
  return next;
}

export function recordQuizResult(score: number): UserStats {
  const cur = loadUserStats();
  const next: UserStats = {
    ...cur,
    totalQuizzes: cur.totalQuizzes + 1,
    bestQuizScore: Math.max(cur.bestQuizScore, score),
  };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(STATS_EVENT));
  return next;
}

export function updateProfileName(displayName: string): UserStats {
  const cur = loadUserStats();
  const next: UserStats = { ...cur, displayName: displayName.trim() || "Future Creator" };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(STATS_EVENT));
  return next;
}

export function getRankInfo(stats: UserStats): { label: string; nextAt: number; xp: number; progress: number } {
  const xp =
    stats.totalChats * 10 +
    stats.totalCreatorPrompts * 20 +
    stats.totalVideos * 25 +
    stats.totalQuizzes * 30 +
    stats.totalStories * 20;

  if (xp >= 500) {
    return { label: "Future Legend", nextAt: 1000, xp, progress: 100 };
  }
  if (xp >= 150) {
    return { label: "Pro Creator", nextAt: 500, xp, progress: Math.min(100, Math.round(((xp - 150) / 350) * 100)) };
  }
  if (xp >= 40) {
    return { label: "Rising Star", nextAt: 150, xp, progress: Math.min(100, Math.round(((xp - 40) / 110) * 100)) };
  }
  return { label: "Beginner", nextAt: 40, xp, progress: Math.min(100, Math.round((xp / 40) * 100)) };
}

export function computeBadges(stats: UserStats): AchievementBadge[] {
  return [
    {
      id: "first-chat",
      title: "Beginner",
      subtitle: "Send your first AI chat message",
      unlocked: stats.totalChats >= 1,
      tier: "starter",
    },
    {
      id: "chatter",
      title: "Smart Explorer",
      subtitle: "Ask 10+ questions to Future Verse AI",
      unlocked: stats.totalChats >= 10,
      tier: "starter",
    },
    {
      id: "quiz-master",
      title: "Quiz Challenger",
      subtitle: "Finish a Student Quiz Master session",
      unlocked: stats.totalQuizzes >= 1,
      tier: "creator",
    },
    {
      id: "story-hero",
      title: "Story Adventurer",
      subtitle: "Play the Interactive Story Game",
      unlocked: stats.totalStories >= 1,
      tier: "creator",
    },
    {
      id: "pro-creator",
      title: "Pro Creator",
      subtitle: "Generate 3+ scripts, lyrics, or video scenes",
      unlocked: stats.totalCreatorPrompts + stats.totalVideos >= 3,
      tier: "creator",
    },
    {
      id: "future-legend",
      title: "Future Legend",
      subtitle: "Earn 500+ total Creator XP",
      unlocked: getRankInfo(stats).xp >= 500,
      tier: "legend",
    },
  ];
}

export function useUserStats() {
  const [stats, setStats] = useState<UserStats>(() => loadUserStats());

  useEffect(() => {
    const sync = () => setStats(loadUserStats());
    window.addEventListener(STATS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STATS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setName = useCallback((name: string) => {
    setStats(updateProfileName(name));
  }, []);

  return {
    stats,
    rank: getRankInfo(stats),
    badges: computeBadges(stats),
    setName,
  };
}
