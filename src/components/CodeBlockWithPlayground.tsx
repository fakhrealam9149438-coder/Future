import React, { useMemo, useState } from "react";
import { Check, Copy, Download, Play, X } from "lucide-react";

interface CodeBlockWithPlaygroundProps {
  text: string;
}

type Segment =
  | { type: "text"; content: string }
  | { type: "code"; lang: string; content: string };

function parseSegments(raw: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", content: raw.slice(lastIndex, match.index) });
    }
    segments.push({
      type: "code",
      lang: (match[1] || "text").toLowerCase(),
      content: match[2].trimEnd(),
    });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < raw.length) {
    segments.push({ type: "text", content: raw.slice(lastIndex) });
  }
  return segments;
}

function buildPreviewDoc(lang: string, code: string): string {
  if (lang === "html" || /<!doctype html|<html/i.test(code)) {
    return code;
  }
  if (lang === "css") {
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui;background:#0a0f1e;color:#f1f5f9;padding:24px}${code}</style></head><body><h3>Live CSS Preview</h3><button class="btn">Sample Button</button><div class="card">Preview Box</div></body></html>`;
  }
  if (lang === "js" || lang === "javascript") {
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:monospace;background:#0a0f1e;color:#67e8f9;padding:16px}pre{white-space:pre-wrap;margin:0;line-height:1.6}</style></head><body><pre id="out"></pre><script>const out=document.getElementById('out');const _log=console.log;console.log=(...a)=>{out.textContent+=a.map(x=>typeof x==='object'?JSON.stringify(x,null,2):String(x)).join(' ')+'\\n';_log(...a);};try{${code.replace(/<\/script>/gi, "<\\/script>")}}catch(e){out.style.color='#fb7185';out.textContent='Error: '+e.message;}</script></body></html>`;
  }
  return code;
}

function isRunnableLang(lang: string, code: string): boolean {
  return (
    lang === "html" ||
    lang === "htm" ||
    lang === "css" ||
    lang === "js" ||
    lang === "javascript" ||
    /<!doctype html|<html|<div|<button|<svg/i.test(code)
  );
}

/**
 * Safely renders chat message text using React nodes (zero innerHTML / dangerouslySetInnerHTML)
 * and equips fenced code blocks with Copy + Mini Code Playground ("Run Code") sandboxed preview.
 */
export const CodeBlockWithPlayground: React.FC<CodeBlockWithPlaygroundProps> = ({ text }) => {
  const segments = useMemo(() => parseSegments(text), [text]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [openPreviewIdx, setOpenPreviewIdx] = useState<number | null>(null);

  const handleCopy = async (code: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = (lang: string, code: string) => {
    const extMap: Record<string, string> = {
      html: "html",
      htm: "html",
      css: "css",
      js: "js",
      javascript: "js",
      ts: "ts",
      typescript: "ts",
      tsx: "tsx",
      jsx: "jsx",
      py: "py",
      python: "py",
      json: "json",
      sql: "sql",
      md: "md",
    };
    const ext = extMap[lang] || "txt";
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `future-verse-code.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2.5 whitespace-pre-wrap break-words">
      {segments.map((seg, idx) => {
        if (seg.type === "text") {
          return (
            <span key={idx} className="whitespace-pre-wrap break-words">
              {seg.content}
            </span>
          );
        }

        const runnable = isRunnableLang(seg.lang, seg.content);
        const isOpen = openPreviewIdx === idx;
        return (
          <div
            key={idx}
            className="rounded-xl overflow-hidden border border-cyan-400/25 bg-[#050814] my-2"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#0B1120] border-b border-white/10">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                {seg.lang || "code"}
              </span>
              <div className="flex items-center gap-1.5">
                {runnable && (
                  <button
                    type="button"
                    onClick={() => setOpenPreviewIdx(isOpen ? null : idx)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                      isOpen
                        ? "bg-rose-500/20 border border-rose-400/40 text-rose-200"
                        : "bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30"
                    }`}
                  >
                    {isOpen ? <X className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{isOpen ? "Close" : "Run Code"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(seg.content, idx)}
                  className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-[#CBD5E1] flex items-center gap-1 cursor-pointer"
                >
                  {copiedIdx === idx ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-300" />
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
                  onClick={() => handleDownload(seg.lang, seg.content)}
                  title="Download code file"
                  className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-cyan-500/20 border border-white/10 text-[10px] text-cyan-200 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            <pre className="p-3 text-[12px] leading-relaxed font-mono text-cyan-50 overflow-x-auto">
              <code>{seg.content}</code>
            </pre>

            {isOpen && runnable && (
              <div className="border-t border-emerald-400/25 bg-white">
                <div className="px-3 py-1 bg-[#070B16] text-[10px] font-mono text-emerald-300 flex items-center justify-between">
                  <span>Live Sandboxed Preview</span>
                  <span className="text-[#64748B]">isolated</span>
                </div>
                <iframe
                  title={`code-preview-${idx}`}
                  sandbox="allow-scripts"
                  srcDoc={buildPreviewDoc(seg.lang, seg.content)}
                  className="w-full h-56 border-0 bg-white"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
