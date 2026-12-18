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

    const handlePointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };

    const animate = () => {
      // Very gentle, whisper-subtle light shift that slowly follows the pointer
      currentX += (targetX - currentX) * 0.045;
      currentY += (targetY - currentY) * 0.045;
      trailX += (targetX - trailX) * 0.022;
      trailY += (targetY - trailY) * 0.022;

      if (cursorGlowRef.current) {
        cursorGlowRef.current.style.transform = `translate3d(${currentX - 160}px, ${currentY - 160}px, 0)`;
      }
      if (cursorTintRef.current) {
        cursorTintRef.current.style.transform = `translate3d(${trailX - 130}px, ${trailY - 120}px, 0)`;
      }

      rafId = window.requestAnimationFrame(animate);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-all duration-700"
    >
      {backgroundImageUrl ? (
        <div
          className="absolute inset-0 bg-cover bg-center transition-transform duration-700"
          style={{
            backgroundImage: `url(${backgroundImageUrl})`,
            transform: isHouse ? "scale(1.03)" : "scale(1)",
          }}
        />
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

      {/* Barely-there interactive sheen that subtly drifts toward the cursor */}
      <div
        ref={cursorGlowRef}
        className="absolute top-0 left-0 h-[320px] w-[320px] rounded-full opacity-40 blur-3xl will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(186, 230, 253, 0.22) 0%, rgba(224, 242, 254, 0.08) 45%, transparent 72%)",
        }}
      />
      <div
        ref={cursorTintRef}
        className="absolute top-0 left-0 h-[260px] w-[260px] rounded-full opacity-35 blur-3xl will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(167, 243, 208, 0.2) 0%, rgba(209, 250, 229, 0.06) 48%, transparent 74%)",
        }}
      />

      {/* Soft static ambient highlights for glass contrast */}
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
    </div>
  );
}
