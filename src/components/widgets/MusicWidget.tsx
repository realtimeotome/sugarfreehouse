"use client";

import { formatAudioTime, type AudioPlayerController } from "@/hooks/useAudioPlayer";

interface EqualizerBarsProps {
  isPlaying: boolean;
  className?: string;
}

export function EqualizerBars({ isPlaying, className = "" }: EqualizerBarsProps) {
  return (
    <div
      className={`flex h-4 items-end gap-[3px] px-0.5 ${className}`}
      aria-label={isPlaying ? "Playing equalizer" : "Paused equalizer"}
    >
      <span
        className={`w-[3px] origin-bottom rounded-full bg-gradient-to-t from-emerald-500 to-lime-300 transition-opacity duration-200 ${
          isPlaying ? "h-4 eq-bar-1 opacity-100" : "h-1.5 opacity-45"
        }`}
      />
      <span
        className={`w-[3px] origin-bottom rounded-full bg-gradient-to-t from-sky-500 to-cyan-300 transition-opacity duration-200 ${
          isPlaying ? "h-4 eq-bar-2 opacity-100" : "h-2.5 opacity-45"
        }`}
      />
      <span
        className={`w-[3px] origin-bottom rounded-full bg-gradient-to-t from-teal-500 to-emerald-300 transition-opacity duration-200 ${
          isPlaying ? "h-4 eq-bar-3 opacity-100" : "h-2 opacity-45"
        }`}
      />
      <span
        className={`w-[3px] origin-bottom rounded-full bg-gradient-to-t from-sky-400 to-lime-300 transition-opacity duration-200 ${
          isPlaying ? "h-4 eq-bar-4 opacity-100" : "h-1.5 opacity-45"
        }`}
      />
    </div>
  );
}

interface MusicWidgetProps {
  player: AudioPlayerController;
  onClick: () => void;
}

export function MusicWidget({ player, onClick }: MusicWidgetProps) {
  const { currentTrack, isPlaying, currentTime, duration, togglePlay } = player;
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="aero-glass aero-glass-interactive group w-full cursor-pointer rounded-[14px] p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
    >
      {/* Widget Header + Animated Top-Right Equalizer */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-gradient-to-b from-sky-300 to-cyan-500 shadow-[0_0_8px_rgba(14,165,233,0.5)]" />
          <span className="text-xs font-medium tracking-wide text-sky-950/85">Music</span>
        </div>

        <EqualizerBars isPlaying={isPlaying} />
      </div>

      {/* Play/Pause Button + Current MP3 Track Info */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="aero-aqua-btn flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-white transition-transform hover:scale-105 active:scale-95"
        >
          {isPlaying ? (
            <svg viewBox="0 0 20 20" fill="currentColor" className="relative z-10 h-5 w-5">
              <rect x="5.5" y="4.5" width="3.2" height="11" rx="1.2" />
              <rect x="11.3" y="4.5" width="3.2" height="11" rx="1.2" />
            </svg>
          ) : (
            <svg viewBox="0 0 20 20" fill="currentColor" className="relative z-10 ml-0.5 h-5 w-5">
              <path d="M6.2 4.8C6.2 4.1 6.95 3.68 7.55 4.04L15.4 8.74C15.98 9.09 15.98 9.91 15.4 10.26L7.55 14.96C6.95 15.32 6.2 14.9 6.2 14.2V4.8Z" />
            </svg>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-sky-950">{currentTrack.title}</p>
          <p className="truncate text-xs font-light text-sky-900/70">
            {isPlaying
              ? `${formatAudioTime(currentTime)} · ${currentTrack.artist}`
              : `${currentTrack.artist} · MP3`}
          </p>
          {/* Thin Live Glass Progress Bar */}
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-sm border border-white/60 bg-white/25">
            <div
              className="h-full rounded-sm bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 transition-[width] duration-200"
              style={{ width: `${duration > 0 ? progressPercent : isPlaying ? 35 : 0}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
