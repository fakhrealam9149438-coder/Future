import React from "react";

const PARTICLES = [
  { top: "12%", left: "10%", size: 4, color: "var(--fv-accent-1)", dur: "14s", delay: "0s" },
  { top: "24%", left: "82%", size: 5, color: "var(--fv-accent-2)", dur: "17s", delay: "-3s" },
  { top: "56%", left: "16%", size: 3, color: "var(--fv-accent-4)", dur: "15s", delay: "-6s" },
  { top: "70%", left: "88%", size: 4, color: "var(--fv-accent-3)", dur: "18s", delay: "-2s" },
  { top: "38%", left: "48%", size: 3, color: "var(--fv-accent-1)", dur: "20s", delay: "-8s" },
  { top: "84%", left: "42%", size: 4, color: "var(--fv-accent-2)", dur: "16s", delay: "-4s" },
  { top: "18%", left: "58%", size: 3, color: "var(--fv-accent-3)", dur: "19s", delay: "-9s" },
  { top: "64%", left: "66%", size: 3, color: "var(--fv-accent-4)", dur: "15s", delay: "-1s" },
];

export const ParticleBackground: React.FC = () => (
  <div
    aria-hidden="true"
    className="fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none"
  >
    {PARTICLES.map((p, i) => (
      <span
        key={i}
        className="fv-particle-dot"
        style={
          {
            top: p.top,
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            "--fv-p-dur": p.dur,
            animationDelay: p.delay,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
);

export const SectionCurveDivider: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div aria-hidden="true" className={`w-full overflow-hidden leading-none pointer-events-none ${className}`}>
    <svg
      viewBox="0 0 1200 28"
      preserveAspectRatio="none"
      className="w-full h-5 sm:h-7"
    >
      <defs>
        <linearGradient id="fv-curve-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="var(--fv-accent-1)" stopOpacity="0" />
          <stop offset="35%" stopColor="var(--fv-accent-1)" stopOpacity="0.4" />
          <stop offset="65%" stopColor="var(--fv-accent-2)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--fv-accent-3)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,20 Q300,2 600,18 T1200,12"
        fill="none"
        stroke="url(#fv-curve-grad)"
        strokeWidth="1.5"
      />
    </svg>
  </div>
);
