import React from "react";
import { LogoVariant, NeonPaletteId, useStudioTheme } from "../utils/themeStore";

export type AILogoState = "idle" | "thinking" | "speaking" | "error";

interface AILogoProps {
  variant?: LogoVariant;
  size?: number;
  state?: AILogoState;
  palette?: NeonPaletteId;
  liteMode?: boolean;
  className?: string;
}

const PALETTE_STOPS: Record<NeonPaletteId, [string, string, string]> = {
  "cyber-blue": ["#00F5FF", "#8B5CF6", "#EC4899"],
  "royal-gold": ["#FFD700", "#FF9900", "#FFF3B0"],
  "neon-red": ["#FF1744", "#FF5252", "#FF9100"],
};

/**
 * Pure-Symbol Animated AI Logo System (zero text/letters).
 * Supports "infinity" (Infinity Cyber Prism) and "star" (4-Point Quantum Star)
 * with state-reactive mood animations and Battery Saver (Lite Mode) pausing.
 */
export const AILogo: React.FC<AILogoProps> = ({
  variant,
  size = 36,
  state = "idle",
  palette,
  liteMode,
  className = "",
}) => {
  const ctx = useStudioTheme();
  const activeVariant: LogoVariant = variant || ctx.logoVariant;
  const activePalette: NeonPaletteId = palette || ctx.neonPalette;
  const isLite = liteMode ?? ctx.liteMode;
  const uid = React.useId().replace(/:/g, "");

  const isError = state === "error";
  const [c1, c2, c3] = isError
    ? ["#F59E0B", "#EF4444", "#FB7185"]
    : PALETTE_STOPS[activePalette] || PALETTE_STOPS["cyber-blue"];

  const animate = !isLite && !isError;
  const stateClass = isError
    ? "fv-logo-error"
    : !animate
    ? ""
    : state === "thinking"
    ? "fv-logo-think"
    : state === "speaking"
    ? "fv-logo-speak"
    : "fv-logo-breathe";

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 inline-flex items-center justify-center rounded-2xl select-none ${stateClass} ${className}`}
      aria-hidden="true"
    >
      {/* Concentric Sound-Wave Pulse Ring while Speaking */}
      {animate && state === "speaking" && (
        <span
          className="absolute inset-0 rounded-full fv-logo-speak-ring pointer-events-none"
          style={{ borderColor: c1 }}
        />
      )}

      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="w-full h-full overflow-visible"
      >
        <defs>
          <linearGradient id={`fv-sym-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={c1} />
            <stop offset="52%" stopColor={c2} />
            <stop offset="100%" stopColor={c3} />
          </linearGradient>
          <radialGradient id={`fv-sym-bg-${uid}`} cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#1E2538" />
            <stop offset="58%" stopColor="#111624" />
            <stop offset="100%" stopColor="#090C14" />
          </radialGradient>
          <radialGradient id={`fv-sym-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={c1} stopOpacity="0.4" />
            <stop offset="62%" stopColor={c2} stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Soft Aura */}
        <circle cx="32" cy="32" r="30" fill={`url(#fv-sym-glow-${uid})`} />

        {activeVariant === "infinity" ? (
          <>
            {/* Subtle Diamond / Prism Glass Frame */}
            <path
              d="M32 6 L56 32 L32 58 L8 32 Z"
              fill={`url(#fv-sym-bg-${uid})`}
              stroke={`url(#fv-sym-grad-${uid})`}
              strokeWidth={isError ? "2" : "1.6"}
              strokeLinejoin="round"
              strokeOpacity={isError ? "0.95" : "0.78"}
            />
            {/* Inner Glass Prism Facet */}
            <path
              d="M32 11 L50 32 L32 53 L14 32 Z"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.09"
              strokeWidth="0.9"
            />
            {/* Sleek Geometric Neon Infinity Ribbon (∞) */}
            <path
              d="M17.5 32 C17.5 25.5 24.5 25.5 28.5 30 L35.5 34 C39.5 38.5 46.5 38.5 46.5 32 C46.5 25.5 39.5 25.5 35.5 30 L28.5 34 C24.5 38.5 17.5 38.5 17.5 32 Z"
              fill="none"
              stroke={`url(#fv-sym-grad-${uid})`}
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Softly Traveling Energy Node */}
            <g
              className={animate ? (state === "thinking" ? "fv-orbit-spin-fast" : "fv-orbit-spin-med") : ""}
              style={{ transformOrigin: "32px 32px" }}
            >
              <circle cx="32" cy="8.5" r="2.6" fill={c3} />
            </g>
            {/* Bright Center Intersection Core */}
            <circle cx="32" cy="32" r="2.1" fill="#FFFFFF" opacity="0.92" />
          </>
        ) : (
          <>
            {/* Dark Glass Medallion Disc */}
            <circle
              cx="32"
              cy="32"
              r="25"
              fill={`url(#fv-sym-bg-${uid})`}
              stroke={`url(#fv-sym-grad-${uid})`}
              strokeWidth={isError ? "2" : "1.5"}
              strokeOpacity={isError ? "0.95" : "0.75"}
            />
            {/* Symmetrical 4-Point Quantum Star */}
            <path
              d="M32 11 C33.5 23.5 40.5 30.5 53 32 C40.5 33.5 33.5 40.5 32 53 C30.5 40.5 23.5 33.5 11 32 C23.5 30.5 30.5 23.5 32 11 Z"
              fill={`url(#fv-sym-grad-${uid})`}
              opacity="0.96"
            />
            {/* Crisp Bright Micro-Core */}
            <circle cx="32" cy="32" r="3.4" fill="#FFFFFF" />
            {/* 2 Diagonal Satellite Spark Dots */}
            <g
              className={animate ? (state === "thinking" ? "fv-orbit-spin-fast" : "fv-orbit-spin") : ""}
              style={{ transformOrigin: "32px 32px" }}
            >
              <circle cx="46" cy="18" r="2.4" fill={c1} />
              <circle cx="18" cy="46" r="2.1" fill={c3} />
            </g>
          </>
        )}
      </svg>
    </div>
  );
};

/**
 * Stamps the pure-symbol AI logo cleanly onto an HTML5 Canvas (used by Share Cards & Thumbnail Studio).
 */
export function drawAILogoOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  variant: LogoVariant = "infinity",
  palette: NeonPaletteId = "cyber-blue"
): void {
  const [c1, c2, c3] = PALETTE_STOPS[palette] || PALETTE_STOPS["cyber-blue"];
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 64;
  ctx.scale(scale, scale);

  const grad = ctx.createLinearGradient(0, 0, 64, 64);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.52, c2);
  grad.addColorStop(1, c3);

  if (variant === "infinity") {
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.lineTo(56, 32);
    ctx.lineTo(32, 58);
    ctx.lineTo(8, 32);
    ctx.closePath();
    ctx.fillStyle = "#111624";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = grad;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(17.5, 32);
    ctx.bezierCurveTo(17.5, 25.5, 24.5, 25.5, 28.5, 30);
    ctx.lineTo(35.5, 34);
    ctx.bezierCurveTo(39.5, 38.5, 46.5, 38.5, 46.5, 32);
    ctx.bezierCurveTo(46.5, 25.5, 39.5, 25.5, 35.5, 30);
    ctx.lineTo(28.5, 34);
    ctx.bezierCurveTo(24.5, 38.5, 17.5, 38.5, 17.5, 32);
    ctx.closePath();
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = grad;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(32, 32, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(32, 32, 25, 0, Math.PI * 2);
    ctx.fillStyle = "#111624";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = grad;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(32, 11);
    ctx.bezierCurveTo(33.5, 23.5, 40.5, 30.5, 53, 32);
    ctx.bezierCurveTo(40.5, 33.5, 33.5, 40.5, 32, 53);
    ctx.bezierCurveTo(30.5, 40.5, 23.5, 33.5, 11, 32);
    ctx.bezierCurveTo(23.5, 30.5, 30.5, 23.5, 32, 11);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(32, 32, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(46, 18, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = c1;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(18, 46, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = c3;
    ctx.fill();
  }

  ctx.restore();
}
