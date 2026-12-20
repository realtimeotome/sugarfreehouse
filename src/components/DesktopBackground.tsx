"use client";

import { useEffect, useRef } from "react";
import type { ViewMode } from "@/types/desktop";

interface DesktopBackgroundProps {
  viewMode: ViewMode;
  /**
   * To replace the temporary gradient with a real wallpaper image later,
   * pass an image path (e.g. "/images/wallpaper.jpg") or update DEFAULT_WALLPAPER_URL below.
   */
  backgroundImageUrl?: string | null;
}

const DEFAULT_WALLPAPER_URL: string | null = null;

export function DesktopBackground({
  viewMode,
  backgroundImageUrl = DEFAULT_WALLPAPER_URL,
}: DesktopBackgroundProps) {
  const isHouse = viewMode === "house";
  const hasWallpaper = Boolean(backgroundImageUrl);
  const cursorGlowRef = useRef<HTMLDivElement>(null);
  const cursorTintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.45;
    let currentX = targetX;
    let currentY = targetY;
    let trailX = targetX;
    let trailY = targetY;
    let rafId = 0;

    const applyTransforms = () => {
      if (cursorGlowRef.current) {
        cursorGlowRef.current.style.transform = `translate3d(${currentX - 175}px, ${currentY - 175}px, 0)`;
      }
      if (cursorTintRef.current) {
        cursorTintRef.current.style.transform = `translate3d(${trailX - 145}px, ${trailY - 135}px, 0)`;
      }
    };

    const animate = () => {
      currentX += (targetX - currentX) * 0.058;
      currentY += (targetY - currentY) * 0.058;
      trailX += (targetX - trailX) * 0.03;
      trailY += (targetY - trailY) * 0.03;

      applyTransforms();

      // Pause rAF when glow settles at cursor to save CPU/battery when idle
      const glowDelta = Math.abs(targetX - currentX) + Math.abs(targetY - currentY);
      const trailDelta = Math.abs(targetX - trailX) + Math.abs(targetY - trailY);
      if (glowDelta > 0.35 || trailDelta > 0.35) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        rafId = 0;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    applyTransforms();
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-all duration-700"
    >
      {backgroundImageUrl ? (
        <>
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-transform duration-700"
            style={{
              backgroundImage: `url("${backgroundImageUrl}")`,
              transform: isHouse ? "scale(1.03)" : "scale(1)",
            }}
          />
          {/* Subtle top/bottom atmospheric scrim so ultra-clear glass bars stay readable on any wallpaper */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0) 14%, rgba(255, 255, 255, 0) 86%, rgba(255, 255, 255, 0.16) 100%)",
            }}
          />
        </>
      ) : (
        /* Soft pearl-white, pale sky & mint temporary gradient background */
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            background: isHouse
              ? "linear-gradient(168deg, #ccebfb 0%, #e4f5fc 36%, #f0faf7 68%, #fbfefe 100%)"
              : "linear-gradient(168deg, #d3eefb 0%, #e9f6fc 34%, #f2fbf8 66%, #fcfefe 100%)",
          }}
        />
      )}

      {/* Soft interactive sheen that gently drifts toward the cursor */}
      <div
        ref={cursorGlowRef}
        className={`absolute top-0 left-0 h-[350px] w-[350px] rounded-full blur-3xl will-change-transform ${
          hasWallpaper ? "opacity-35 mix-blend-soft-light" : "opacity-60"
        }`}
        style={{
          background:
            "radial-gradient(circle, rgba(125, 211, 252, 0.3) 0%, rgba(186, 230, 253, 0.12) 45%, transparent 72%)",
        }}
      />
      <div
        ref={cursorTintRef}
        className={`absolute top-0 left-0 h-[290px] w-[290px] rounded-full blur-3xl will-change-transform ${
          hasWallpaper ? "opacity-30 mix-blend-soft-light" : "opacity-55"
        }`}
        style={{
          background:
            "radial-gradient(circle, rgba(134, 239, 172, 0.28) 0%, rgba(187, 247, 208, 0.1) 48%, transparent 74%)",
        }}
      />

      {/* Static ambient highlights only for the temporary gradient (disabled when a real wallpaper is set) */}
      {!hasWallpaper && (
        <>
          <div
            className="absolute -top-28 -left-24 h-[380px] w-[380px] rounded-full opacity-40 blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(125, 211, 252, 0.24) 0%, rgba(224, 242, 254, 0.1) 52%, transparent 75%)",
            }}
          />
          <div
            className="absolute top-[22%] -right-24 h-[360px] w-[360px] rounded-full opacity-40 blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(134, 239, 172, 0.22) 0%, rgba(209, 250, 229, 0.1) 55%, transparent 76%)",
            }}
          />
          <div
            className="absolute -bottom-32 left-1/2 h-[360px] w-[620px] -translate-x-1/2 rounded-full opacity-85 blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(255, 255, 255, 0.96) 0%, rgba(240, 250, 255, 0.45) 55%, transparent 80%)",
            }}
          />
        </>
      )}
    </div>
  );
}
