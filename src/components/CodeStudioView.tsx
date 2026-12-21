import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  Pencil,
  RotateCcw,
  RotateCw,
  Send,
  Smartphone,
  Sparkles,
  SquareSplitHorizontal,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  CodeLanguageId,
  CodeStudioResult,
  HistoryItem,
  MemoryVaultData,
} from "../types/studio";
import {
  buildPreviewSrcDoc,
  getMimeTypeForFilename,
  getTokenClass,
  isLanguagePreviewable,
  tokenizeCodeLine,
} from "../utils/codeHighlighter";
import {
  clearCodeStudioState,
  loadCodeStudioState,
  saveCodeStudioState,
} from "../utils/codeStudioStore";
import { generateCodeStudioDirect } from "../utils/geminiClient";
import { useSpeechToText } from "../utils/speechToText";
import {
  canConsumeQuota,
  consumeQuota,
  DAILY_LIMITS,
  LIMIT_REACHED_MESSAGE,
  useDailyUsage,
} from "../utils/usageLimits";
import { LiveRgbWaveform } from "./LiveRgbWaveform";

interface CodeStudioViewProps {
  memoryVault: MemoryVaultData;
  incomingProject?: CodeStudioResult | null;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
}

type ViewMode = "split" | "code" | "preview";

const LANGUAGE_OPTIONS: Array<{ id: CodeLanguageId; label: string }> = [
  { id: "auto", label: "Auto / Web (HTML+CSS+JS)" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "javascript", label: "JavaScript" },
  { id: "react", label: "React (JSX)" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "json", label: "JSON" },
  { id: "sql", label: "SQL" },
];

const STARTER_CHIPS: Array<{ label: string; prompt: string; lang: CodeLanguageId }> = [
  {
    label: "Glowing Calculator",
    prompt: "Ek sleek dark neon interactive calculator web app banao with glass buttons and keyboard support",
    lang: "html",
  },
  {
    label: "Snake Game",
    prompt: "Ek smooth dark neon Snake Game banao with live score, pause button, aur mobile touch arrow controls",
    lang: "html",
  },
  {
    label: "Portfolio Landing Page",
    prompt: "Ayan ke liye ek modern dark RGB futuristic developer portfolio website banao with hero, skills, projects cards aur contact button",
    lang: "html",
  },
  {
    label: "Todo App (Local)",
    prompt: "Ek clean mobile-friendly Todo list app banao with add, complete, delete aur localStorage save",
    lang: "html",
  },
  {
    label: "Login Card (Glass UI)",
    prompt: "Ek futuristic glassmorphism login/signup card banao with password toggle, neon hover button aur smooth animations",
    lang: "html",
  },
  {
    label: "Python FastAPI Demo",
    prompt: "Write a clean Python FastAPI REST API for managing creator notes with CRUD endpoints and validation",
    lang: "python",
  },
];

const QUICK_EDIT_CHIPS = [
  "Button laal kar do",
  "Dark neon theme lagao",
  "Smooth animations add karo",
  "Mobile responsive fix karo",
];

export const CodeStudioView: React.FC<CodeStudioViewProps> = ({
  memoryVault,
  incomingProject,
  onSaveHistory,
}) => {
  const { remainingCode, isDevMode } = useDailyUsage();
  const initial = useMemo(() => loadCodeStudioState(), []);

  const [current, setCurrent] = useState<CodeStudioResult | null>(initial.current);
  const [undoStack, setUndoStack] = useState<CodeStudioResult[]>(initial.history);
  const [language, setLanguage] = useState<CodeLanguageId>(
    initial.current?.language || "auto"
  );
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) return "split";
    return initial.current && isLanguagePreviewable(initial.current.code, initial.current.language)
      ? "preview"
      : "code";
  });
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [previewKey, setPreviewKey] = useState(0);
  const [manualEdit, setManualEdit] = useState(false);

  const promptInputRef = useRef<HTMLInputElement | null>(null);
  const basePromptBeforeMicRef = useRef("");

  const mic = useSpeechToText({
    initialLang: "hi-IN",
    onResult: (transcript) => {
      const prefix = basePromptBeforeMicRef.current
        ? `${basePromptBeforeMicRef.current} `
        : "";
      setPrompt(`${prefix}${transcript}`);
    },
  });

  // Load project sent from History
  useEffect(() => {
    if (!incomingProject) return;
    setCurrent(incomingProject);
    setLanguage(incomingProject.language);
    setManualEdit(false);
    setPreviewKey((k) => k + 1);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setViewMode(
        isLanguagePreviewable(incomingProject.code, incomingProject.language) ? "preview" : "code"
      );
    }
  }, [incomingProject]);

  // Persist workspace safely to localStorage
  useEffect(() => {
    saveCodeStudioState({
      current,
      history: undoStack,
      lastPrompt: prompt,
    });
  }, [current, undoStack, prompt]);

  const codeLines = useMemo(() => (current?.code || "").split("\n"), [current?.code]);
  const previewable = Boolean(
    current && isLanguagePreviewable(current.code, current.language)
  );
  const previewSrcDoc = useMemo(
    () => (current ? buildPreviewSrcDoc(current.code, current.language) : ""),
    [current]
  );

  const handleRunPrompt = async (customPrompt?: string, customLang?: CodeLanguageId) => {
    const activePrompt = (customPrompt ?? prompt).trim();
    if (!activePrompt || isGenerating) return;

    if (!canConsumeQuota("code")) {
      setErrorMsg(LIMIT_REACHED_MESSAGE);
      return;
    }

    setErrorMsg("");
    setIsGenerating(true);
    if (mic.isListening) mic.stopListening();

    const targetLang = customLang ?? language;
    const isFreshStarter = Boolean(customPrompt && customLang && !current);

    try {
      const result = await generateCodeStudioDirect({
        prompt: activePrompt,
        language: targetLang,
        existingCode: isFreshStarter ? "" : current?.code || "",
        existingFilename: isFreshStarter ? "" : current?.filename || "",
        existingLanguage: isFreshStarter ? "" : current?.language || "",
        memoryVault,
      });

      consumeQuota("code");

      if (current) {
        setUndoStack((prev) => [current, ...prev].slice(0, 8));
      }

      setCurrent(result);
      setLanguage(result.language);
      setManualEdit(false);
      setPreviewKey((k) => k + 1);
      setPrompt("");
      basePromptBeforeMicRef.current = "";

      if (
        typeof window !== "undefined" &&
        window.innerWidth < 1024 &&
        isLanguagePreviewable(result.code, result.language)
      ) {
        setViewMode("preview");
      }

      onSaveHistory?.({
        category: "code",
        title: result.title,
        subtitle: `${result.filename} · ${result.language.toUpperCase()}`,
        content: result.summary,
        payload: result,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Code generate karne mein samasya aayi. Dobara try karein."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyCode = async () => {
    if (!current?.code) return;
    try {
      await navigator.clipboard.writeText(current.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setErrorMsg("Clipboard copy fail hua. Kripya manually select karke copy karein.");
    }
  };

  const handleDownloadFile = () => {
    if (!current?.code) return;
    const filename = current.filename || "index.html";
    const mime = getMimeTypeForFilename(filename);
    const blob = new Blob([current.code], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFixWithPrompt = () => {
    if (!prompt.trim()) {
      setPrompt("Fix bugs & improve design: ");
      basePromptBeforeMicRef.current = "Fix bugs & improve design: ";
    }
    promptInputRef.current?.focus();
    promptInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [prev, ...rest] = undoStack;
    setCurrent(prev);
    setUndoStack(rest);
    setLanguage(prev.language);
    setPreviewKey((k) => k + 1);
    setManualEdit(false);
  };

  const handleReset = () => {
    clearCodeStudioState();
    setCurrent(null);
    setUndoStack([]);
    setPrompt("");
    setErrorMsg("");
    setManualEdit(false);
    setLanguage("auto");
  };

  const showCodePane = viewMode === "split" || viewMode === "code";
  const showPreviewPane = viewMode === "split" || viewMode === "preview";

  return (
    <div className="space-y-4">
      {/* Top Studio Control Bar */}
      <div className="fv-glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-600/25 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
              <Code2 className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                Live Code Studio
              </h2>
              <p className="text-[11px] text-[#94A3B8] truncate">
                Claude Code style · Live edit & instant preview
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono border whitespace-nowrap ${
                isDevMode
                  ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                  : remainingCode === 0
                  ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                  : "bg-cyan-500/10 border-cyan-400/25 text-cyan-200"
              }`}
            >
              {isDevMode ? "DEV • Unlimited" : `${remainingCode}/${DAILY_LIMITS.code} left`}
            </span>

            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                title="Undo last AI edit"
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
            )}

            {current && (
              <button
                type="button"
                onClick={handleReset}
                title="New empty project"
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-rose-500/15 border border-white/[0.1] hover:border-rose-400/35 text-xs text-[#CBD5E1] hover:text-rose-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>
            )}
          </div>
        </div>

        {/* Language + Mobile/Desktop View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="code-lang-select" className="text-[11px] text-[#94A3B8] shrink-0">
              Language
            </label>
            <select
              id="code-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as CodeLanguageId)}
              className="px-2.5 py-1.5 rounded-lg bg-[#060A14] border border-white/[0.12] text-xs text-cyan-100 focus:border-cyan-400 focus:outline-none max-w-[220px]"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#060A14] border border-white/[0.08]"
            role="tablist"
            aria-label="Code Studio View Mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "code"}
              onClick={() => setViewMode("code")}
              className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "code"
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                  : "text-[#94A3B8] hover:text-white border border-transparent"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "preview"}
              onClick={() => setViewMode("preview")}
              className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "preview"
                  ? "bg-violet-500/25 text-violet-100 border border-violet-400/40"
                  : "text-[#94A3B8] hover:text-white border border-transparent"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Live Preview</span>
              {previewable && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "split"}
              onClick={() => setViewMode("split")}
              className={`hidden lg:flex px-3 py-1 rounded-lg text-xs font-medium items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "split"
                  ? "bg-white/10 text-white border border-white/20"
                  : "text-[#94A3B8] hover:text-white border border-transparent"
              }`}
            >
              <SquareSplitHorizontal className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty State with Quick Starters */}
      {!current && !isGenerating && (
        <div className="rounded-2xl bg-[#0D1322]/90 border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Instant Build · Zero Setup</span>
            </p>
            <h3 className="font-display text-base sm:text-lg font-semibold text-white">
              Kya banana hai? Koi idea chuno ya niche prompt likho.
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {STARTER_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => handleRunPrompt(chip.prompt, chip.lang)}
                className="text-left p-3.5 rounded-xl bg-[#060A14] hover:bg-[#0F172A] border border-white/[0.08] hover:border-cyan-400/45 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-white group-hover:text-cyan-200 transition-colors">
                    {chip.label}
                  </span>
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/[0.06] text-[#94A3B8]">
                    {chip.lang}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] mt-1 line-clamp-2">{chip.prompt}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* AI Change Summary Banner */}
      {current?.summary && (
        <div className="rounded-xl bg-gradient-to-r from-cyan-500/10 via-[#0D1322] to-violet-500/10 border border-cyan-400/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
            <p className="text-xs sm:text-sm text-[#E2E8F0]">
              <span className="font-semibold text-white">{current.title}:</span>{" "}
              {current.summary}
            </p>
          </div>
          {current && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_EDIT_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => handleRunPrompt(chip)}
                  className="px-2 py-0.5 rounded-lg bg-white/[0.05] hover:bg-cyan-500/20 border border-white/[0.08] hover:border-cyan-400/35 text-[10px] text-cyan-100 cursor-pointer whitespace-nowrap disabled:opacity-45"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Split / Toggle Workspace */}
      {(current || isGenerating) && (
        <div
          className={`grid gap-4 ${
            viewMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
          }`}
        >
          {/* CODE VIEW */}
          {showCodePane && (
            <section className="rounded-2xl bg-[#070B14] border border-white/[0.1] overflow-hidden flex flex-col min-h-[380px] max-h-[620px]">
              <div className="px-3.5 py-2.5 bg-[#0D1322] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span className="text-xs font-mono font-semibold text-white truncate">
                    {current?.filename || "generating..."}
                  </span>
                  {current && (
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-400/25 shrink-0">
                      {current.language} · {codeLines.length} lines
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!current}
                    onClick={() => setManualEdit((v) => !v)}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                      manualEdit
                        ? "bg-amber-500/20 border-amber-400/45 text-amber-200"
                        : "bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-[#CBD5E1]"
                    }`}
                    title="Edit code directly"
                  >
                    <Pencil className="w-3 h-3" />
                    <span className="hidden sm:inline">{manualEdit ? "Done" : "Edit"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!current}
                    onClick={handleFixWithPrompt}
                    className="px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-[11px] font-medium text-violet-100 flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-40"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span className="hidden sm:inline">Fix / Edit</span>
                  </button>

                  <button
                    type="button"
                    disabled={!current}
                    onClick={handleCopyCode}
                    className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-medium text-[#E2E8F0] flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-40"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!current}
                    onClick={handleDownloadFile}
                    className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-medium text-cyan-100 flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-40"
                  >
                    <Download className="w-3 h-3" />
                    <span className="hidden sm:inline">Download</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto relative">
                {isGenerating && (
                  <div className="absolute inset-0 z-10 bg-[#070B14]/80 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <Loader2 className="w-7 h-7 text-cyan-300 animate-spin" />
                    <p className="text-sm font-medium text-white">
                      {current ? "Existing code update ho raha hai..." : "Clean code likha ja raha hai..."}
                    </p>
                  </div>
                )}

                {manualEdit && current ? (
                  <textarea
                    value={current.code}
                    onChange={(e) =>
                      setCurrent((prev) =>
                        prev ? { ...prev, code: e.target.value } : prev
                      )
                    }
                    spellCheck={false}
                    className="w-full h-full min-h-[340px] p-4 bg-[#070B14] text-slate-100 font-mono text-xs leading-6 focus:outline-none resize-none"
                  />
                ) : (
                  <pre className="p-3 sm:p-4 font-mono text-[12px] leading-6 overflow-x-auto m-0">
                    <code>
                      {codeLines.map((line, idx) => (
                        <div key={idx} className="flex min-w-max">
                          <span
                            aria-hidden="true"
                            className="select-none w-9 pr-3 text-right text-slate-600 shrink-0 tabular-nums"
                          >
                            {idx + 1}
                          </span>
                          <span className="whitespace-pre">
                            {tokenizeCodeLine(line, current?.language || "html").map(
                              (tok, tIdx) => (
                                <span key={tIdx} className={getTokenClass(tok.kind)}>
                                  {tok.text}
                                </span>
                              )
                            )}
                          </span>
                        </div>
                      ))}
                    </code>
                  </pre>
                )}
              </div>
            </section>
          )}

          {/* LIVE PREVIEW VIEW */}
          {showPreviewPane && (
            <section className="rounded-2xl bg-[#0D1322] border border-white/[0.1] overflow-hidden flex flex-col min-h-[380px] max-h-[620px]">
              <div className="px-3.5 py-2.5 bg-[#0D1322] border-b border-white/[0.08] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex items-center gap-1" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  </span>
                  <span className="text-[11px] font-mono text-[#94A3B8] truncate ml-1">
                    Live Preview · Sandboxed
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("desktop")}
                    aria-label="Desktop preview"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      previewDevice === "desktop"
                        ? "bg-cyan-500/20 border-cyan-400/40 text-cyan-200"
                        : "bg-white/[0.04] border-white/[0.08] text-[#94A3B8]"
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("mobile")}
                    aria-label="Mobile preview"
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      previewDevice === "mobile"
                        ? "bg-cyan-500/20 border-cyan-400/40 text-cyan-200"
                        : "bg-white/[0.04] border-white/[0.08] text-[#94A3B8]"
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewKey((k) => k + 1)}
                    aria-label="Refresh preview"
                    title="Reload Preview"
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[#CBD5E1] cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-[#060913] flex items-stretch justify-center overflow-auto p-2 sm:p-3">
                {previewable ? (
                  <div
                    className={`h-full min-h-[340px] rounded-xl overflow-hidden border border-white/[0.12] bg-white shadow-2xl transition-all ${
                      previewDevice === "mobile" ? "w-full max-w-[375px]" : "w-full"
                    }`}
                  >
                    <iframe
                      key={`${previewKey}-${current?.filename || "preview"}`}
                      title="Code Studio Live Preview"
                      srcDoc={previewSrcDoc}
                      sandbox="allow-scripts allow-forms allow-modals"
                      className="w-full h-full min-h-[340px] border-0 bg-white"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-8 space-y-2 max-w-sm m-auto">
                    <div className="w-11 h-11 rounded-xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center text-cyan-300">
                      <Code2 className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-semibold text-white">
                      {current ? `${current.language.toUpperCase()} code ready hai` : "No preview yet"}
                    </p>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">
                      Live sandboxed preview HTML, CSS, aur JavaScript ke liye chalta hai. Non-web files ko Code view se copy ya download karein.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Prompt / Follow-up Iteration Bar */}
      <div className="fv-glass rounded-2xl p-3.5 space-y-2.5">
        {current && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-cyan-300 font-medium truncate">
              Editing existing file: <span className="font-mono text-white">{current.filename}</span>
            </span>
            <span className="text-[#64748B] hidden sm:inline">
              Follow-up likho jaise “button laal kar do”
            </span>
          </div>
        )}

        <LiveRgbWaveform
          active={mic.isListening}
          label={mic.lang === "hi-IN" ? "Hindi voice prompt sun raha hoon..." : "Listening..."}
        />

        {mic.error && <p className="text-[11px] text-amber-300">{mic.error}</p>}
        {errorMsg && (
          <div
            className="rounded-lg bg-rose-500/10 border border-rose-400/30 px-3 py-2 text-xs text-rose-200"
            role="alert"
          >
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRunPrompt();
          }}
          className="flex items-center gap-2"
        >
          <input
            ref={promptInputRef}
            type="text"
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              basePromptBeforeMicRef.current = e.target.value;
            }}
            placeholder={
              current
                ? "Follow-up edit likho (e.g. button laal kar do, dark mode lagao)..."
                : "Kya code banana hai? (e.g. Glowing landing page, Calculator, Game)..."
            }
            disabled={isGenerating}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/[0.12] text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
          />

          <button
            type="button"
            onClick={() => {
              basePromptBeforeMicRef.current = prompt.trim();
              mic.toggleListening();
            }}
            disabled={isGenerating}
            aria-label={mic.isListening ? "Stop mic" : "Speak coding prompt"}
            title={mic.isListening ? "Listening..." : "Voice Prompt"}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
              mic.isListening
                ? "bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse"
                : "bg-[#060A14] border-white/[0.12] text-[#CBD5E1] hover:text-cyan-200 hover:border-cyan-400/60"
            }`}
          >
            {mic.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="submit"
            disabled={!prompt.trim() || isGenerating}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-45 text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">{current ? "Apply Edit" : "Generate"}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
