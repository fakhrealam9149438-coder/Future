import React, { useMemo, useState } from "react";
import {
  Box,
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  History,
  Image as ImageIcon,
  MessageSquare,
  Search,
  Trash2,
  TrendingUp,
  Wand2,
} from "lucide-react";
import { HistoryCategory, HistoryItem } from "../types/studio";
import { filterHistoryByCategory } from "../utils/historyStore";

interface HistoryViewProps {
  items: HistoryItem[];
  onOpenItem: (item: HistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

const FILTER_TABS: Array<{ id: "all" | HistoryCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "code", label: "Code" },
  { id: "seo", label: "SEO" },
  { id: "script", label: "Scripts" },
  { id: "scene4d", label: "3D/4D Scenes" },
  { id: "photo", label: "Photos" },
  { id: "thumbnail", label: "Thumbnails" },
  { id: "chat", label: "Chats" },
];

function getCategoryMeta(cat: HistoryCategory) {
  switch (cat) {
    case "code":
      return { label: "Code Studio", color: "text-cyan-300", icon: Code2 };
    case "seo":
      return { label: "YouTube SEO", color: "text-cyan-300", icon: TrendingUp };
    case "script":
      return { label: "Script", color: "text-amber-300", icon: FileText };
    case "scene4d":
      return { label: "3D/4D Scene", color: "text-cyan-300", icon: Box };
    case "photo":
      return { label: "Photo", color: "text-purple-300", icon: Wand2 };
    case "thumbnail":
      return { label: "Thumbnail", color: "text-emerald-300", icon: ImageIcon };
    default:
      return { label: "Chat", color: "text-sky-300", icon: MessageSquare };
  }
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  items,
  onOpenItem,
  onDeleteItem,
  onClearAll,
}) => {
  const [filter, setFilter] = useState<"all" | HistoryCategory>("all");
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(
    () => filterHistoryByCategory(items, filter, query),
    [items, filter, query]
  );

  const handleCopy = async (item: HistoryItem) => {
    try {
      await navigator.clipboard.writeText(`${item.title}\n\n${item.content}`);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((c) => (c === item.id ? null : c)), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Controls */}
      <div className="rounded-2xl bg-[#0D1322]/90 border border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070A12] border border-white/10 text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!confirmClear) {
                  setConfirmClear(true);
                  window.setTimeout(() => setConfirmClear(false), 3500);
                } else {
                  onClearAll();
                  setConfirmClear(false);
                }
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                confirmClear
                  ? "bg-rose-600 border-rose-500 text-white"
                  : "bg-[#070A12] border-white/10 text-rose-300 hover:border-rose-400/50"
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{confirmClear ? "दोबारा दबाकर सब हटाएँ" : "Clear All"}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {FILTER_TABS.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-cyan-500/20 border-cyan-400 text-white"
                    : "bg-[#070A12] border-white/[0.08] text-[#94A3B8] hover:text-white"
                }`}
              >
                {t.label}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] font-mono text-[#64748B] shrink-0">
            {filtered.length} / {items.length}
          </span>
        </div>
      </div>

      {/* Saved Items List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0D1322]/75 border border-white/[0.08] p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 mx-auto flex items-center justify-center text-cyan-400">
            <History className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-white">No saved items yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const meta = getCategoryMeta(item.category);
            const Icon = meta.icon;
            const dateLabel = new Date(item.createdAt).toLocaleDateString("hi-IN", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-[#0D1322]/90 border border-white/[0.08] hover:border-cyan-400/35 p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`font-semibold flex items-center gap-1.5 ${meta.color}`}>
                      <Icon className="w-3.5 h-3.5" />
                      <span>{meta.label}</span>
                    </span>
                    <span className="font-mono text-[#64748B]">{dateLabel}</span>
                  </div>

                  {item.thumbnailUrl && (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="w-full h-32 object-cover rounded-lg border border-white/[0.08]"
                    />
                  )}

                  <div>
                    <h4 className="font-display text-sm font-semibold text-white line-clamp-1">
                      {item.title}
                    </h4>
                    {item.subtitle && (
                      <p className="text-[11px] text-cyan-300/80 mt-0.5 truncate">{item.subtitle}</p>
                    )}
                    <p className="text-xs text-[#94A3B8] mt-1.5 line-clamp-3 leading-relaxed">
                      {item.content}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs font-medium text-cyan-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open / Edit</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      aria-label="कॉपी करें"
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#CBD5E1] cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label="हटाएँ"
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-[#94A3B8] hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
