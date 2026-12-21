import React from "react";
import { Download } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = "",
}) => {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void promptInstall();
      }}
      className={
        className ||
        (compact
          ? "px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-medium text-cyan-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          : "w-full px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500/20 to-violet-600/20 hover:brightness-110 border border-cyan-400/30 text-xs font-semibold text-cyan-100 flex items-center justify-center gap-2 transition-all cursor-pointer")
      }
    >
      <Download className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? "Install" : "Install App (PWA)"}</span>
    </button>
  );
};
