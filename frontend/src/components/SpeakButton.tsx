import React from "react";
import { Square, Volume2 } from "lucide-react";
import { useSpeech } from "../context/SpeechContext";

interface SpeakButtonProps {
  id: string;
  text: string;
  label: string;
  variant?: "compact" | "icon";
  inverted?: boolean;
  className?: string;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  id,
  text,
  label,
  variant = "compact",
  inverted = false,
  className = "",
}) => {
  const { isSupported, activeId, isPlaying, isPaused, speak } = useSpeech();

  if (!isSupported || !text.trim()) return null;

  const isActive = activeId === id && (isPlaying || isPaused);

  const baseClass =
    "no-print inline-flex items-center justify-center gap-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer shrink-0";

  const sizeClass =
    variant === "icon" ? "p-1.5 min-w-[28px] min-h-[28px]" : "px-2.5 py-1 min-h-[30px]";

  const toneClass = isActive
    ? "border-sky-blue bg-sky-tint text-on-sky-tint"
    : inverted
    ? "border-white/30 bg-white/10 text-white hover:bg-white/20"
    : "border-border-subtle bg-light-surface text-alberta-navy hover:bg-light-surface-dim";

  return (
    <button
      type="button"
      data-testid={`speak-btn-${id}`}
      aria-pressed={isActive}
      aria-label={isActive ? `Stop reading ${label}` : `Listen to ${label}`}
      title={isActive ? `Stop reading ${label}` : `Listen to ${label}`}
      onClick={(e) => {
        e.stopPropagation();
        speak(id, text, label);
      }}
      className={`${baseClass} ${sizeClass} ${toneClass} ${className}`}
    >
      {isActive ? (
        <Square className="w-3 h-3 fill-current" aria-hidden="true" />
      ) : (
        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
      )}
      {variant === "compact" && <span>{isActive ? "Stop" : "Listen"}</span>}
    </button>
  );
};
