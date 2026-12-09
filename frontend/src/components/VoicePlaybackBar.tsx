import React from "react";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import { useSpeech } from "../context/SpeechContext";

export const VoicePlaybackBar: React.FC = () => {
  const {
    isSupported,
    activeLabel,
    isPlaying,
    isPaused,
    rate,
    pause,
    resume,
    stop,
    cycleRate,
  } = useSpeech();

  if (!isSupported || (!isPlaying && !isPaused)) return null;

  return (
    <div
      role="region"
      aria-label="Voice playback controls"
      aria-live="polite"
      data-testid="voice-playback-bar"
      className="no-print fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)] sm:max-w-md rounded-lg border border-sky-blue bg-light-surface shadow-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-sky-tint text-on-sky-tint shrink-0">
          <Volume2 className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-bold text-alberta-navy truncate">
            {isPaused ? "Paused" : "Reading aloud"}
          </div>
          <div className="text-xs text-light-on-surface-variant truncate">
            {activeLabel || "Selected text"}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="voice-play-pause-btn"
          onClick={isPaused ? resume : pause}
          aria-label={isPaused ? "Resume reading" : "Pause reading"}
          title={isPaused ? "Resume" : "Pause"}
          className="inline-flex items-center justify-center p-2 rounded border border-border-subtle bg-light-surface text-alberta-navy hover:bg-light-surface-dim cursor-pointer"
        >
          {isPaused ? (
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          data-testid="voice-rate-btn"
          onClick={cycleRate}
          aria-label={`Playback speed ${rate}x. Click to change speed.`}
          title="Change reading speed"
          className="px-2 py-1.5 rounded border border-border-subtle bg-light-surface text-xs font-bold text-alberta-navy hover:bg-light-surface-dim cursor-pointer tabular-nums"
        >
          {rate}x
        </button>

        <button
          type="button"
          data-testid="voice-stop-btn"
          onClick={stop}
          aria-label="Stop reading aloud"
          title="Stop"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-subtle bg-alberta-navy text-on-alberta-navy text-xs font-semibold hover:opacity-90 cursor-pointer"
        >
          <Square className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>Stop</span>
        </button>
      </div>
    </div>
  );
};
