import React, { useRef, useState } from "react";
import { Check, Copy, Download, Search, Star, Trash2, Upload } from "lucide-react";
import { playUiClick, playUiSuccess } from "../utils/uiSound";
import {
  exportFullBackupJson,
  importFullBackupJson,
  useWorkspaceStore,
} from "../utils/workspaceStore";

export const FavoritesVaultView: React.FC = () => {
  const { favorites, removeFavorite } = useWorkspaceStore();
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  const filtered = favorites.filter((f) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return f.text.toLowerCase().includes(q) || (f.sourceLabel || "").toLowerCase().includes(q);
  });

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      playUiSuccess();
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importFullBackupJson(String(reader.result || ""));
      if (res.ok) {
        setBackupMsg(`Restored ${res.count} saved items! Reloading...`);
        playUiSuccess();
        setTimeout(() => window.location.reload(), 900);
      } else {
        setBackupMsg(`Import failed: ${res.error}`);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-5 fv-reveal">
      <section className="fv-bento-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--fv-text)] flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-400 fill-amber-400/30" />
              <span>Favorites Vault &amp; Backup</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--fv-text-muted)]">
              All your starred AI replies plus full JSON backup export/import.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                playUiClick();
                exportFullBackupJson();
                setBackupMsg("Backup JSON downloaded.");
              }}
              className="px-3.5 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] hover:border-cyan-400/50 text-xs font-medium text-[var(--fv-text)] flex items-center gap-1.5 cursor-pointer fv-tactile"
            >
              <Download className="w-3.5 h-3.5 text-cyan-500" />
              <span>Export Backup (.json)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playUiClick();
                importRef.current?.click();
              }}
              className="px-3.5 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] hover:border-violet-400/50 text-xs font-medium text-[var(--fv-text)] flex items-center gap-1.5 cursor-pointer fv-tactile"
            >
              <Upload className="w-3.5 h-3.5 text-violet-400" />
              <span>Import Backup</span>
            </button>
          </div>
        </div>

        {backupMsg && (
          <p className="text-xs text-emerald-600 dark:text-emerald-300 font-medium">{backupMsg}</p>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-[var(--fv-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search starred replies..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-sm text-[var(--fv-text)] placeholder:text-[var(--fv-text-muted)] focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="fv-bento-card p-10 text-center space-y-2">
          <Star className="w-8 h-8 text-[var(--fv-text-muted)] mx-auto" />
          <p className="text-sm font-medium text-[var(--fv-text)]">No starred replies yet</p>
          <p className="text-xs text-[var(--fv-text-muted)]">
            Tap the star button under any AI chat reply to save it here permanently.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article key={item.id} className="fv-bento-card p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--fv-text-muted)]">
                  <span>{item.sourceLabel || "Chat Reply"}</span>
                  <span>{new Date(item.savedAt).toLocaleDateString("en-IN")}</span>
                </div>
                <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm text-[var(--fv-text)] leading-relaxed">
                  {item.text}
                </pre>
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[var(--fv-border)]">
                <button
                  type="button"
                  onClick={() => void handleCopy(item.id, item.text)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center gap-1 cursor-pointer fv-tactile"
                >
                  {copiedId === item.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === item.id ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    removeFavorite(item.id);
                  }}
                  aria-label="Remove favorite"
                  className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer fv-tactile"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
