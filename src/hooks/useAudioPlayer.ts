"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PLAYLIST, type TrackItem } from "@/data/playlist";

export interface AudioPlayerController {
  tracks: TrackItem[];
  currentIndex: number;
  currentTrack: TrackItem;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  audioNotice: string | null;
  togglePlay: () => void;
  selectTrack: (index: number, autoPlay?: boolean) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (seconds: number) => void;
  setVolume: (nextVolume: number) => void;
  toggleMute: () => void;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function useAudioPlayer(): AudioPlayerController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedSrcRef = useRef<string | null>(null);
  const shouldAutoPlayRef = useRef(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.75);
  const [isMuted, setIsMuted] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const currentTrack = PLAYLIST[currentIndex] ?? PLAYLIST[0];

  const playCurrentSource = useCallback((track: TrackItem) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (loadedSrcRef.current !== track.src) {
      loadedSrcRef.current = track.src;
      audio.src = track.src;
      audio.load();
    }

    audio.play().catch(() => {
      setIsPlaying(false);
      setAudioNotice(`Drop "${track.src.replace(/^\/audio\//, "")}" into public/audio/ to play`);
    });
  }, []);

  // Initialize HTMLAudioElement once on client (preload="none" avoids 404s before MP3s are added)
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "none";
    audio.volume = 0.75;
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };

    const handleLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setAudioNotice(null);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setAudioNotice(null);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleEnded = () => {
      shouldAutoPlayRef.current = true;
      setCurrentIndex((prev) => (prev + 1) % PLAYLIST.length);
    };

    const handleError = () => {
      setIsPlaying(false);
      setDuration(0);
      setCurrentTime(0);
      loadedSrcRef.current = null;
      setAudioNotice("No MP3 file found yet — drop .mp3 files into public/audio/");
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      audio.removeAttribute("src");
      audioRef.current = null;
      loadedSrcRef.current = null;
    };
  }, []);

  // Auto-play when track changes from user selection or track ended
  useEffect(() => {
    if (!shouldAutoPlayRef.current || !currentTrack) return;
    shouldAutoPlayRef.current = false;
    playCurrentSource(currentTrack);
  }, [currentTrack, playCurrentSource]);

  // Sync volume & mute state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (!audio.paused) {
      audio.pause();
      return;
    }

    playCurrentSource(currentTrack);
  }, [currentTrack, playCurrentSource]);

  const selectTrack = useCallback(
    (index: number, autoPlay = true) => {
      const clamped = ((index % PLAYLIST.length) + PLAYLIST.length) % PLAYLIST.length;
      const targetTrack = PLAYLIST[clamped];
      setAudioNotice(null);
      setCurrentTime(0);
      setDuration(0);

      if (clamped === currentIndex) {
        if (autoPlay && targetTrack) {
          const audio = audioRef.current;
          if (audio && loadedSrcRef.current === targetTrack.src) {
            audio.currentTime = 0;
          }
          playCurrentSource(targetTrack);
        }
        return;
      }

      shouldAutoPlayRef.current = autoPlay;
      setCurrentIndex(clamped);
    },
    [currentIndex, playCurrentSource],
  );

  const nextTrack = useCallback(() => {
    selectTrack(currentIndex + 1, true);
  }, [currentIndex, selectTrack]);

  const prevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    selectTrack(currentIndex - 1, true);
  }, [currentIndex, selectTrack]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.min(1, Math.max(0, nextVolume));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  return {
    tracks: PLAYLIST,
    currentIndex,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    audioNotice,
    togglePlay,
    selectTrack,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
  };
}
