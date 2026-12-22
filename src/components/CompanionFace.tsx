import React from "react";
import { CompanionMood } from "../types/studio";
import { useStudioTheme } from "../utils/themeStore";

interface CompanionFaceProps {
  mood: CompanionMood;
  isSpeaking: boolean;
  isListening: boolean;
  isThinking: boolean;
  speechLevel: number; // 0 to 1
}

/**
 * Large centerpiece Futuristic Glowing Cosmic Orb with Pure-Symbol AI Core.
 * Renders the user-selected Infinity Prism or 4-Point Quantum Star (zero text/letters)
 * using GPU-composited CSS animations for smooth 4GB RAM Android performance.
 */
export const CompanionFace: React.FC<CompanionFaceProps> = ({
  mood,
  isSpeaking,
  isListening,
  isThinking,
  speechLevel,
}) => {
  const uid = React.useId().replace(/:/g, "");
  const { logoVariant, neonPalette } = useStudioTheme();

  const paletteColors =
    neonPalette === "royal-gold"
      ? ["#FFD700", "#FF9900", "#FFF3B0"]
      : neonPalette === "neon-red"
      ? ["#FF1744", "#FF5252", "#FF9100"]
      : ["#22D3EE", "#A855F7", "#EC4899"];

  const primaryNeon = isListening
    ? "#F43F5E"
    : isThinking
    ? paletteColors[1]
    : isSpeaking
    ? paletteColors[0]
    : mood === "excited" || mood === "happy"
    ? paletteColors[0]
    : paletteColors[0];

  const secondaryNeon = isListening ? "#FB7185" : isThinking ? paletteColors[0] : paletteColors[1];
  const tertiaryNeon = isListening ? "#FBBF24" : paletteColors[2];

  const dynamicScale = isSpeaking
    ? 1 + Math.min(0.08, Math.max(0.02, speechLevel * 0.06))
    : isListening
    ? 1.03
    : 1;

  const orbitSpeedOuter = isThinking
    ? "fv-orbit-spin-fast"
    : isSpeaking
    ? "fv-orbit-spin-med"
    : "fv-orbit-spin";

  const eqActive = isSpeaking || isListening;
  const barDelays = [0, 0.14, 0.08, 0.22, 0.05, 0.18, 0.11];

  return (
    <div
      className={`relative flex flex-col items-center justify-center select-none w-full max-w-[290px] sm:max-w-[310px] fv-float ${
        isSpeaking ? "fv-stage-speaking" : ""
      }`}
    >
      {/* Soft Cosmic Ambient Halo */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full blur-3xl transition-opacity duration-500"
        style={{
          background: isListening
            ? "radial-gradient(circle, rgba(244,63,94,0.36) 0%, rgba(168,85,247,0.22) 52%, transparent 76%)"
            : isThinking
            ? "radial-gradient(circle, rgba(168,85,247,0.38) 0%, rgba(34,211,238,0.22) 54%, transparent 78%)"
            : isSpeaking
            ? "radial-gradient(circle, rgba(34,211,238,0.38) 0%, rgba(236,72,153,0.22) 54%, transparent 78%)"
            : "radial-gradient(circle, rgba(34,211,238,0.22) 0%, rgba(168,85,247,0.16) 52%, transparent 78%)",
          opacity: isSpeaking || isListening || isThinking ? 1 : 0.78,
        }}
      />

      <svg
        viewBox="0 0 300 300"
        className="relative z-10 w-full h-auto overflow-visible drop-shadow-[0_18px_40px_rgba(0,0,0,0.68)]"
        role="img"
        aria-label={`Future Verse AI Core (${
          isSpeaking ? "बोल रहा है" : isListening ? "सुन रहा है" : isThinking ? "सोच रहा है" : "तैयार है"
        })`}
      >
        <defs>
          <radialGradient id={`fv-stage-sphere-${uid}`} cx="36%" cy="28%" r="74%">
            <stop offset="0%" stopColor="#1E2B52" />
            <stop offset="44%" stopColor="#0D152B" />
            <stop offset="82%" stopColor="#060A16" />
            <stop offset="100%" stopColor="#03050C" />
          </radialGradient>

          <radialGradient id={`fv-stage-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={primaryNeon} stopOpacity="0.34" />
            <stop offset="56%" stopColor={secondaryNeon} stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`fv-stage-rgb1-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primaryNeon} />
            <stop offset="35%" stopColor="#818CF8" />
            <stop offset="70%" stopColor={tertiaryNeon} />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>

          <linearGradient id={`fv-stage-rgb2-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={secondaryNeon} />
            <stop offset="50%" stopColor={primaryNeon} />
            <stop offset="100%" stopColor={tertiaryNeon} />
          </linearGradient>

          <linearGradient id={`fv-stage-text-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor="#CFFAFE" />
            <stop offset="100%" stopColor="#E9D5FF" />
          </linearGradient>
        </defs>

        {/* Wide Ambient Radial Glow */}
        <circle cx="150" cy="150" r="144" fill={`url(#fv-stage-glow-${uid})`} />

        {/* Subtle Tilted Gyroscope Orbit 1 */}
        <g transform="rotate(-24 150 150)">
          <ellipse
            cx="150"
            cy="150"
            rx="132"
            ry="52"
            fill="none"
            stroke={`url(#fv-stage-rgb1-${uid})`}
            strokeOpacity={eqActive || isThinking ? "0.7" : "0.34"}
            strokeWidth={eqActive || isThinking ? "2.2" : "1.5"}
            strokeDasharray="120 26 48 20"
          />
        </g>

        {/* Subtle Tilted Gyroscope Orbit 2 */}
        <g transform="rotate(28 150 150)">
          <ellipse
            cx="150"
            cy="150"
            rx="128"
            ry="46"
            fill="none"
            stroke={`url(#fv-stage-rgb2-${uid})`}
            strokeOpacity={eqActive || isThinking ? "0.58" : "0.26"}
            strokeWidth="1.4"
            strokeDasharray="64 22 36 18"
          />
        </g>

        {/* Outer Rotating Cosmic RGB Ring */}
        <g className={orbitSpeedOuter} style={{ transformOrigin: "150px 150px" }}>
          <circle
            cx="150"
            cy="150"
            r="116"
            fill="none"
            stroke={`url(#fv-stage-rgb1-${uid})`}
            strokeWidth="3.2"
            strokeDasharray="165 42 75 34"
            strokeLinecap="round"
            opacity="0.92"
          />
          <circle cx="266" cy="150" r="5" fill={primaryNeon} />
          <circle cx="34" cy="150" r="3.8" fill={tertiaryNeon} />
        </g>

        {/* Counter-Rotating Precision Geometric Ring */}
        <g className="fv-orbit-spin-rev" style={{ transformOrigin: "150px 150px" }}>
          <circle
            cx="150"
            cy="150"
            r="100"
            fill="none"
            stroke={`url(#fv-stage-rgb2-${uid})`}
            strokeWidth="1.8"
            strokeDasharray="18 14"
            opacity={isThinking ? "0.95" : "0.58"}
          />
          <circle cx="150" cy="50" r="3.5" fill={secondaryNeon} />
        </g>

        {/* Inner Breathing Core Orb */}
        <g
          style={{
            transform: `scale(${dynamicScale})`,
            transformOrigin: "150px 150px",
            transition: "transform 160ms ease-out",
          }}
        >
          {/* Main Cosmic Glass Sphere */}
          <circle
            cx="150"
            cy="150"
            r="84"
            fill={`url(#fv-stage-sphere-${uid})`}
            stroke={`url(#fv-stage-rgb1-${uid})`}
            strokeWidth="2.8"
          />

          {/* Inner Geometric Hexagon Crest */}
          <polygon
            points="150,76 214,113 214,187 150,224 86,187 86,113"
            fill="none"
            stroke={`url(#fv-stage-rgb2-${uid})`}
            strokeOpacity={isThinking || eqActive ? "0.55" : "0.28"}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />

          {/* Glass Specular Sheen */}
          <ellipse
            cx="128"
            cy="104"
            rx="38"
            ry="15"
            fill="#FFFFFF"
            opacity="0.1"
            transform="rotate(-18 128 104)"
          />

          {/* Pure-Symbol AI Core Emblem (zero text/letters) */}
          <g
            transform={`translate(150, ${eqActive || isThinking ? 136 : 150})`}
            style={{ transition: "transform 220ms ease" }}
          >
            {logoVariant === "star" ? (
              <>
                <path
                  d="M0 -42 C6 -16 16 -6 42 0 C16 6 6 16 0 42 C-6 16 -16 6 -42 0 C-16 -6 -6 -16 0 -42 Z"
                  fill={`url(#fv-stage-rgb1-${uid})`}
                />
                <path
                  d="M0 -24 C3.5 -9 9 -3.5 24 0 C9 3.5 3.5 9 0 24 C-3.5 9 -9 3.5 -24 0 C-9 -3.5 -3.5 -9 0 -24 Z"
                  fill={`url(#fv-stage-text-${uid})`}
                  opacity="0.92"
                />
                <circle cx="0" cy="0" r="6" fill="#FFFFFF" />
              </>
            ) : (
              <>
                <path
                  d="M-40 0 C-40 -22 -14 -22 0 0 C14 22 40 22 40 0 C40 -22 14 -22 0 0 C-14 22 -40 22 -40 0 Z"
                  fill="none"
                  stroke={`url(#fv-stage-rgb1-${uid})`}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M-40 0 C-40 -22 -14 -22 0 0 C14 22 40 22 40 0 C40 -22 14 -22 0 0 C-14 22 -40 22 -40 0 Z"
                  fill="none"
                  stroke={`url(#fv-stage-text-${uid})`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.9"
                />
                <circle cx="0" cy="0" r="5" fill="#FFFFFF" />
              </>
            )}
          </g>

          {/* Reactive Equalizer Bars (Speaking / Listening) */}
          {eqActive && (
            <g transform="translate(150, 188)">
              {barDelays.map((delay, idx) => {
                const x = -36 + idx * 12;
                const color =
                  idx % 3 === 0 ? primaryNeon : idx % 3 === 1 ? secondaryNeon : tertiaryNeon;
                return (
                  <rect
                    key={idx}
                    x={x - 2.6}
                    y={-11}
                    width="5.2"
                    height="22"
                    rx="2.6"
                    fill={color}
                    className="fv-wave-fallback-bar"
                    style={{
                      transformOrigin: `${x}px 0px`,
                      animationDelay: `${delay}s`,
                      animationDuration: isSpeaking ? "0.58s" : "0.82s",
                    }}
                  />
                );
              })}
            </g>
          )}

          {/* Soft Thinking Pulse Dots */}
          {isThinking && !eqActive && (
            <g transform="translate(150, 188)">
              {[-18, 0, 18].map((x, idx) => (
                <circle
                  key={x}
                  cx={x}
                  cy="0"
                  r="4.5"
                  fill={idx === 1 ? secondaryNeon : primaryNeon}
                  className="fv-think-dot"
                  style={{ animationDelay: `${idx * 0.18}s` }}
                />
              ))}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};
