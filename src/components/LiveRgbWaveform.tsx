import React, { useEffect, useRef, useState } from "react";

interface LiveRgbWaveformProps {
  active: boolean;
  label?: string;
}

const BAR_COLORS = [
  "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.85)]",
  "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]",
  "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.85)]",
  "bg-pink-400 shadow-[0_0_10px_rgba(244,114,182,0.9)]",
  "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]",
  "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.85)]",
  "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.85)]",
];

const FALLBACK_DELAYS = ["0ms", "120ms", "240ms", "80ms", "200ms", "150ms", "280ms"];

export const LiveRgbWaveform: React.FC<LiveRgbWaveformProps> = ({
  active,
  label = "Sun raha hoon...",
}) => {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [usingFallback, setUsingFallback] = useState(true);

  useEffect(() => {
    if (!active) {
      setUsingFallback(true);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        stream = null;
      }
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    };

    const startAnalyser = async () => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setUsingFallback(true);
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          cleanup();
          return;
        }
        const AudioCtxCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtxCtor) {
          setUsingFallback(true);
          return;
        }

        audioCtx = new AudioCtxCtor();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        setUsingFallback(false);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          for (let i = 0; i < 7; i++) {
            const el = barRefs.current[i];
            if (!el) continue;
            const bin = Math.min(data.length - 1, 1 + i * 2);
            const raw = (data[bin] || 0) / 255;
            const boosted = Math.min(1, 0.22 + raw * 1.15);
            el.style.transform = `scaleY(${boosted.toFixed(3)})`;
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        // Gracefully keep CSS fallback waveform animated if mic stream isn't granted to AnalyserNode
        if (!cancelled) setUsingFallback(true);
      }
    };

    void startAnalyser();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl fv-rgb-ring"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse shrink-0" />
        <span className="text-xs font-medium text-cyan-100 truncate">{label}</span>
      </div>

      <div className="flex items-center gap-1.5 h-6 shrink-0" aria-hidden="true">
        {BAR_COLORS.map((colorClass, idx) => (
          <span
            key={idx}
            ref={(el) => {
              barRefs.current[idx] = el;
            }}
            className={`w-1 h-5 rounded-full transition-transform duration-75 ${colorClass} ${
              usingFallback ? "fv-wave-fallback-bar" : ""
            }`}
            style={
              usingFallback
                ? { animationDelay: FALLBACK_DELAYS[idx] }
                : { transform: "scaleY(0.28)" }
            }
          />
        ))}
      </div>
    </div>
  );
};
