"use client";

import { useEffect, useRef, useState } from "react";

interface TooltipState {
  text: string;
  x: number;
  y: number;
}

interface ClickRipple {
  id: number;
  x: number;
  y: number;
}

const TOOLTIP_DELAY_MS = 350;
const RIPPLE_DURATION_MS = 460;

export function DesktopCursorEffects() {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [ripples, setRipples] = useState<ClickRipple[]>([]);

  const timerRef = useRef<number | null>(null);
  const activeTargetRef = useRef<HTMLElement | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rippleIdRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!finePointerQuery.matches) return;

    const clearTooltip = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      activeTargetRef.current = null;
      setTooltip(null);
    };

    const scheduleTooltip = (target: HTMLElement, text: string) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      activeTargetRef.current = target;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (activeTargetRef.current !== target) return;
        setTooltip({
          text,
          x: pointerPosRef.current.x,
          y: pointerPosRef.current.y,
        });
      }, TOOLTIP_DELAY_MS);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointerPosRef.current = { x: e.clientX, y: e.clientY };

      const el = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-tooltip]") : null;
      const text = el?.getAttribute("data-tooltip")?.trim() || null;

      if (!el || !text) {
        if (activeTargetRef.current !== null) clearTooltip();
        return;
      }

      if (activeTargetRef.current !== el) {
        setTooltip(null);
        scheduleTooltip(el, text);
      } else {
        setTooltip((prev) =>
          prev ? { text, x: e.clientX, y: e.clientY } : null,
        );
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      clearTooltip();
      if (e.button !== 0) return;

      const id = ++rippleIdRef.current;
      const x = e.clientX;
      const y = e.clientY;
      setRipples((prev) => [...prev.slice(-4), { id, x, y }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, RIPPLE_DURATION_MS);
    };

    const handleBlurOrScroll = () => clearTooltip();

    document.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("blur", handleBlurOrScroll);
    window.addEventListener("scroll", handleBlurOrScroll, true);

    return () => {
      clearTooltip();
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("blur", handleBlurOrScroll);
      window.removeEventListener("scroll", handleBlurOrScroll, true);
    };
  }, []);

  // Clamp tooltip inside viewport bounds safely
  const clampedTooltip = tooltip
    ? (() => {
        const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
        const vh = typeof window !== "undefined" ? window.innerHeight : 820;
        const estWidth = Math.min(360, Math.max(120, tooltip.text.length * 10 + 40));
        const estHeight = 36;
        const left =
          tooltip.x + 14 + estWidth > vw - 12
            ? Math.max(12, tooltip.x - estWidth - 10)
            : tooltip.x + 14;
        const top =
          tooltip.y + 18 + estHeight > vh - 12
            ? Math.max(12, tooltip.y - estHeight - 10)
            : tooltip.y + 18;
        return { text: tooltip.text, left, top };
      })()
    : null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
    >
      {/* Subtle Translucent Aqua Click Water-Ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          style={{ left: r.x, top: r.y }}
          className="aero-click-ripple fixed -translate-x-1/2 -translate-y-1/2 rounded-full border border-sky-400/75 bg-sky-200/20 shadow-[0_0_12px_rgba(56,189,248,0.28),inset_0_0_6px_rgba(255,255,255,0.85)]"
        />
      ))}

      {/* Selective Frosted-Glass Hover Tooltip (Windows Aero / OS Tooltip Hybrid) */}
      {clampedTooltip && (
        <div
          role="tooltip"
          style={{ left: clampedTooltip.left, top: clampedTooltip.top }}
          className="animate-fade-soft fixed w-max max-w-[360px] break-keep rounded-[4px] border border-sky-900/22 bg-gradient-to-b from-white/96 via-sky-50/94 to-sky-100/88 px-2.5 py-1 text-[10.5px] leading-snug font-normal text-sky-950/90 shadow-[0_6px_16px_-4px_rgba(12,74,110,0.22),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-md"
        >
          {clampedTooltip.text}
        </div>
      )}
    </div>
  );
}
