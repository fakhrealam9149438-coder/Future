import React from "react";
import { AILogo, AILogoState } from "./AILogo";

interface FutureVerseAvatarProps {
  size?: number;
  isSpeaking?: boolean;
  isListening?: boolean;
  isThinking?: boolean;
  isError?: boolean;
  className?: string;
}

/**
 * Unified Pure-Symbol Animated AI Logo Wrapper.
 * Automatically honors the user's selected Logo Variant (Infinity Prism | Quantum Star),
 * Neon Color Theme (Cyber Blue | Royal Gold | Neon Red), and Lite Mode (Battery Saver).
 */
export const FutureVerseAvatar: React.FC<FutureVerseAvatarProps> = ({
  size = 36,
  isSpeaking = false,
  isListening = false,
  isThinking = false,
  isError = false,
  className = "",
}) => {
  const state: AILogoState = isError
    ? "error"
    : isSpeaking
    ? "speaking"
    : isThinking || isListening
    ? "thinking"
    : "idle";

  return <AILogo size={size} state={state} className={className} />;
};
