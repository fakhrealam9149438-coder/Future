import { useEffect, useState } from "react";

export interface PromptTemplate {
  id: string;
  label: string;
  prompt: string;
}

export interface FavoriteItem {
  id: string;
  text: string;
  sourceLabel?: string;
  savedAt: string;
}

export interface TranslationRecord {
  id: string;
  sourceLang: string;
  targetLang: string;
  tone: string;
  sourceText: string;
  translatedText: string;
  createdAt: string;
}

export interface CustomAgentDef {
  id: string;
  name: string;
  emoji: string;
  role: string;
  systemPrompt: string;
  createdAt: string;
}

export interface PipelineHistoryEntry {
  id: string;
  topic: string;
  language: string;
  completedCount: number;
  createdAt: string;
  fullText: string;
}

const TEMPLATES_KEY = "fv_prompt_templates_v4";
const FAVORITES_KEY = "fv_favorites_vault_v4";
const TRANSLATIONS_KEY = "fv_translation_history_v4";
const CUSTOM_AGENTS_KEY = "fv_custom_agents_v4";
const PIPELINE_HIST_KEY = "fv_pipeline_history_v4";
const CHANGELOG_V42_KEY = "fv_seen_changelog_v4_2";
const WORKSPACE_EVENT = "fv-workspace-updated";

export const DEFAULT_TEMPLATES: PromptTemplate[] = [
  {
    id: "tpl-sheru",
    label: "Sheru Bhai 3D Script",
    prompt: "Sheru Bhai 3D comedy video ke liye 4-scene Hindi script + Google Flow Veo 3.1 prompts likho",
  },
  {
    id: "tpl-recap",
    label: "Chinese Movie Recap",
    prompt: "Ek suspenseful Chinese sci-fi action movie ka engaging Hindi explainer/recap script banao",
  },
  {
    id: "tpl-viral",
    label: "Viral Title & Tags",
    prompt: "YouTube Short ke liye 7 viral high-CTR titles, SEO description aur 12 tags do topic: ",
  },
  {
    id: "tpl-quiz",
    label: "Class 5 Quiz",
    prompt: "Class 5 Science aur GK ke 5 mazedaar 4-option MCQ quiz questions answer ke saath banao",
  },
  {
    id: "tpl-bug",
    label: "Fix Code Bug",
    prompt: "Neeche diye gaye code ka bug dhoondo, root cause batao aur clean fixed code do:\n",
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(WORKSPACE_EVENT));
  }
}

export function loadPromptTemplates(): PromptTemplate[] {
  const saved = safeRead<PromptTemplate[]>(TEMPLATES_KEY, []);
  return saved.length > 0 ? saved : DEFAULT_TEMPLATES;
}

export function addPromptTemplate(label: string, prompt: string): PromptTemplate[] {
  const curr = loadPromptTemplates();
  const next: PromptTemplate[] = [
    ...curr,
    { id: `tpl-${Date.now()}`, label: label.trim(), prompt: prompt.trim() },
  ];
  safeWrite(TEMPLATES_KEY, next);
  return next;
}

export function deletePromptTemplate(id: string): PromptTemplate[] {
  const next = loadPromptTemplates().filter((t) => t.id !== id);
  safeWrite(TEMPLATES_KEY, next);
  return next;
}

export function loadFavorites(): FavoriteItem[] {
  return safeRead<FavoriteItem[]>(FAVORITES_KEY, []);
}

export function toggleFavorite(text: string, sourceLabel?: string): { items: FavoriteItem[]; starred: boolean } {
  const clean = text.trim();
  const curr = loadFavorites();
  const exists = curr.find((f) => f.text === clean);
  if (exists) {
    const next = curr.filter((f) => f.id !== exists.id);
    safeWrite(FAVORITES_KEY, next);
    return { items: next, starred: false };
  }
  const next: FavoriteItem[] = [
    { id: `fav-${Date.now()}`, text: clean, sourceLabel, savedAt: new Date().toISOString() },
    ...curr,
  ].slice(0, 120);
  safeWrite(FAVORITES_KEY, next);
  return { items: next, starred: true };
}

export function removeFavorite(id: string): FavoriteItem[] {
  const next = loadFavorites().filter((f) => f.id !== id);
  safeWrite(FAVORITES_KEY, next);
  return next;
}

export function loadTranslationHistory(): TranslationRecord[] {
  return safeRead<TranslationRecord[]>(TRANSLATIONS_KEY, []);
}

export function addTranslationRecord(entry: Omit<TranslationRecord, "id" | "createdAt">): TranslationRecord[] {
  const next: TranslationRecord[] = [
    { ...entry, id: `tr-${Date.now()}`, createdAt: new Date().toISOString() },
    ...loadTranslationHistory(),
  ].slice(0, 40);
  safeWrite(TRANSLATIONS_KEY, next);
  return next;
}

export function clearTranslationHistory(): void {
  safeWrite(TRANSLATIONS_KEY, []);
}

export function loadCustomAgents(): CustomAgentDef[] {
  return safeRead<CustomAgentDef[]>(CUSTOM_AGENTS_KEY, []);
}

export function addCustomAgent(agent: Omit<CustomAgentDef, "id" | "createdAt">): CustomAgentDef[] {
  const next: CustomAgentDef[] = [
    { ...agent, id: `cagent-${Date.now()}`, createdAt: new Date().toISOString() },
    ...loadCustomAgents(),
  ];
  safeWrite(CUSTOM_AGENTS_KEY, next);
  return next;
}

export function deleteCustomAgent(id: string): CustomAgentDef[] {
  const next = loadCustomAgents().filter((a) => a.id !== id);
  safeWrite(CUSTOM_AGENTS_KEY, next);
  return next;
}

export function loadPipelineHistory(): PipelineHistoryEntry[] {
  return safeRead<PipelineHistoryEntry[]>(PIPELINE_HIST_KEY, []);
}

export function addPipelineHistory(entry: Omit<PipelineHistoryEntry, "id" | "createdAt">): PipelineHistoryEntry[] {
  const next: PipelineHistoryEntry[] = [
    { ...entry, id: `pipe-${Date.now()}`, createdAt: new Date().toISOString() },
    ...loadPipelineHistory(),
  ].slice(0, 20);
  safeWrite(PIPELINE_HIST_KEY, next);
  return next;
}

export function hasSeenV42Changelog(): boolean {
  try {
    return localStorage.getItem(CHANGELOG_V42_KEY) === "true";
  } catch {
    return true;
  }
}

export function markV42ChangelogSeen(): void {
  try {
    localStorage.setItem(CHANGELOG_V42_KEY, "true");
  } catch {
    // ignore
  }
}

/**
 * Exports all Future Verse AI localStorage settings, chats, templates, favorites,
 * custom agents, and histories into one portable JSON backup file.
 */
export function exportFullBackupJson(): void {
  const data: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("fv_") || k.startsWith("future_verse"))) {
        const v = localStorage.getItem(k);
        if (v !== null) data[k] = v;
      }
    }
  } catch {
    // ignore
  }
  const payload = {
    app: "Future Verse AI ULTRA MASTER v4.2",
    exportedAt: new Date().toISOString(),
    data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `future-verse-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function importFullBackupJson(rawJson: string): { ok: boolean; count: number; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as { data?: Record<string, unknown> };
    if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.data !== "object") {
      return { ok: false, count: 0, error: "Invalid backup JSON format." };
    }
    let count = 0;
    for (const [k, v] of Object.entries(parsed.data)) {
      if ((k.startsWith("fv_") || k.startsWith("future_verse")) && typeof v === "string") {
        localStorage.setItem(k, v);
        count += 1;
      }
    }
    window.dispatchEvent(new CustomEvent(WORKSPACE_EVENT));
    return { ok: true, count };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : "Could not parse backup file.",
    };
  }
}

export function useWorkspaceStore() {
  const [templates, setTemplates] = useState<PromptTemplate[]>(() => loadPromptTemplates());
  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => loadFavorites());
  const [customAgents, setCustomAgents] = useState<CustomAgentDef[]>(() => loadCustomAgents());

  useEffect(() => {
    const sync = () => {
      setTemplates(loadPromptTemplates());
      setFavorites(loadFavorites());
      setCustomAgents(loadCustomAgents());
    };
    window.addEventListener(WORKSPACE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(WORKSPACE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    templates,
    favorites,
    customAgents,
    addTemplate: (label: string, prompt: string) => setTemplates(addPromptTemplate(label, prompt)),
    deleteTemplate: (id: string) => setTemplates(deletePromptTemplate(id)),
    toggleFavorite: (text: string, sourceLabel?: string) => {
      const res = toggleFavorite(text, sourceLabel);
      setFavorites(res.items);
      return res.starred;
    },
    removeFavorite: (id: string) => setFavorites(removeFavorite(id)),
  };
}
