import React from "react";

interface FutureVerseAvatarProps {
  size?: number;
  isSpeaking?: boolean;
  isListening?: boolean;
  isThinking?: boolean;
  className?: string;
}

/**
 * Futuristic Glowing Cosmic Orb / "FV" Geometric Core Logo.
 * Uses compositor-only CSS transforms and lightweight SVG geometry
 * for smooth 60fps performance on 4GB RAM Android devices.
 */
export const FutureVerseAvatar: React.FC<FutureVerseAvatarProps> = ({
  size = 36,
  isSpeaking = false,
  isListening = false,
  isThinking = false,
  className = "",
}) => {
  const uid = React.useId().replace(/:/g, "");
  const stateClass = isSpeaking
    ? "fv-talk-glow"
    : isListening
    ? "fv-listen-glow"
    : isThinking
    ? "fv-think-pulse"
    : "fv-idle-pulse";

  const ringSpeedClass = isThinking
    ? "fv-orbit-spin-fast"
    : isSpeaking
    ? "fv-orbit-spin-med"
    : "fv-orbit-spin";

  const coreAccent = isListening
    ? "#F43F5E"
    : isThinking
    ? "#C084FC"
    : isSpeaking
    ? "#22D3EE"
    : "#38BDF8";

  const secondaryAccent = isListening ? "#FB7185" : isThinking ? "#22D3EE" : "#A855F7";

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 inline-flex items-center justify-center rounded-full select-none ${stateClass} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="w-full h-full overflow-visible"
      >
        <defs>
          <radialGradient id={`fv-orb-bg-${uid}`} cx="36%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#1E2B4D" />
            <stop offset="48%" stopColor="#0D1428" />
            <stop offset="100%" stopColor="#05070E" />
          </radialGradient>
          <radialGradient id={`fv-orb-aura-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={coreAccent} stopOpacity="0.45" />
            <stop offset="58%" stopColor={secondaryAccent} stopOpacity="0.22" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`fv-orb-rgb-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isListening ? "#FB7185" : "#22D3EE"} />
            <stop offset="38%" stopColor="#818CF8" />
            <stop offset="72%" stopColor={isListening ? "#F43F5E" : "#EC4899"} />
            <stop offset="100%" stopColor={isListening ? "#FBBF24" : "#10B981"} />
          </linearGradient>
          <linearGradient id={`fv-fv-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#CFFAFE" />
            <stop offset="100%" stopColor="#E9D5FF" />
          </linearGradient>
        </defs>

        {/* Soft Cosmic Ambient Aura */}
        <circle cx="32" cy="32" r="31" fill={`url(#fv-orb-aura-${uid})`} />

        {/* Outer Rotating RGB Orbital Ring */}
        <g className={ringSpeedClass} style={{ transformOrigin: "32px 32px" }}>
          <circle
            cx="32"
            cy="32"
            r="28.5"
            fill="none"
            stroke={`url(#fv-orb-rgb-${uid})`}
            strokeWidth="2"
            strokeDasharray="46 18 22 14"
            strokeLinecap="round"
          />
          <circle cx="60.5" cy="32" r="2.2" fill={coreAccent} />
        </g>

        {/* Counter-Rotating Inner Geometric Ring */}
        <g className="fv-orbit-spin-rev" style={{ transformOrigin: "32px 32px" }}>
          <circle
            cx="32"
            cy="32"
            r="24"
            fill="none"
            stroke={`url(#fv-orb-rgb-${uid})`}
            strokeOpacity="0.55"
            strokeWidth="1"
            strokeDasharray="12 10"
          />
        </g>

        {/* Deep Cosmic Glass Core Sphere */}
        <circle
          cx="32"
          cy="32"
          r="21.5"
          fill={`url(#fv-orb-bg-${uid})`}
          stroke={`url(#fv-orb-rgb-${uid})`}
          strokeWidth="1.4"
          strokeOpacity="0.9"
        />

        {/* Subtle Specular Glass Highlight */}
        <ellipse
          cx="26"
          cy="20"
          rx="10"
          ry="4.5"
          fill="#FFFFFF"
          opacity="0.14"
          transform="rotate(-18 26 20)"
        />

        {/* Crisp Geometric "FV" Monogram */}
        <text
          x="32"
          y="33.5"
          textAnchor="middle"
          dominantBaseline="central"
          fill={`url(#fv-fv-grad-${uid})`}
          style={{
            fontFamily: "var(--font-display, system-ui, sans-serif)",
            fontSize: "19px",
            fontWeight: 800,
            letterSpacing: "-0.04em",
          }}
        >
          FV
        </text>
      </svg>
    </div>
  );
};
