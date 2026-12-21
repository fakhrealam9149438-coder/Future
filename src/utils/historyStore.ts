import { HistoryCategory, HistoryItem } from "../types/studio";

const HISTORY_STORAGE_KEY = "future_verse_history_v1";
const MAX_HISTORY_ITEMS = 60;

export function loadHistoryItems(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistoryItems(items: HistoryItem[]): void {
  const capped = items.slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // On low-storage mobile devices, strip heavy inline thumbnails first to keep metadata safe
    try {
      const compact = capped.slice(0, 35).map((item) => ({
        ...item,
        thumbnailUrl:
          item.thumbnailUrl && item.thumbnailUrl.length > 40000
            ? undefined
            : item.thumbnailUrl,
      }));
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore quota error gracefully
    }
  }
}

export function addHistoryEntry(
  current: HistoryItem[],
  entry: Omit<HistoryItem, "id" | "createdAt">
): HistoryItem[] {
  const item: HistoryItem = {
    ...entry,
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };

  // Avoid saving huge duplicate base64 blobs on 4GB RAM Android localStorage
  if (item.thumbnailUrl && item.thumbnailUrl.length > 180000) {
    item.thumbnailUrl = undefined;
  }

  const next = [item, ...current].slice(0, MAX_HISTORY_ITEMS);
  saveHistoryItems(next);
  return next;
}

export function filterHistoryByCategory(
  items: HistoryItem[],
  category: "all" | HistoryCategory,
  searchQuery: string
): HistoryItem[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q) ||
      (item.subtitle || "").toLowerCase().includes(q)
    );
  });
}

export function clearHistoryStorage(): void {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // ignore
  }
}
