"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { safeLocalStorageSet } from "@/lib/localStorageSafety";

interface MemoIconProps {
  memoCount: number;
  onClick: () => void;
  enableDrag?: boolean;
}

interface MemoOffset {
  dx: number;
  dy: number;
}

const MEMO_POS_STORAGE_KEY = "sugarfreehouse_memo_pos_v1";
const DRAG_THRESHOLD_PX = 6;
const TOP_BAR_SAFE_PX = 44;
const BOTTOM_BAR_SAFE_PX = 52;
const EDGE_SAFE_PX = 8;

function loadSavedOffset(): MemoOffset {
  if (typeof window === "undefined") return { dx: 0, dy: 0 };
  try {
    const raw = window.localStorage.getItem(MEMO_POS_STORAGE_KEY);
    if (!raw) return { dx: 0, dy: 0 };
    const parsed = JSON.parse(raw) as Partial<MemoOffset>;
    if (
      typeof parsed.dx === "number" &&
      Number.isFinite(parsed.dx) &&
      typeof parsed.dy === "number" &&
      Number.isFinite(parsed.dy)
    ) {
      return { dx: parsed.dx, dy: parsed.dy };
    }
  } catch {
    // Ignore malformed saved coordinates
  }
  return { dx: 0, dy: 0 };
}

export function MemoIcon({ memoCount, onClick, enableDrag = false }: MemoIconProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState<MemoOffset>({ dx: 0, dy: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const offsetRef = useRef<MemoOffset>({ dx: 0, dy: 0 });
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originDx: number;
    originDy: number;
    homeLeft: number;
    homeTop: number;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const clampToViewport = useCallback(
    (
      dx: number,
      dy: number,
      homeLeft: number,
      homeTop: number,
      width: number,
      height: number,
    ): MemoOffset => {
      if (typeof window === "undefined") return { dx, dy };
      const minLeft = EDGE_SAFE_PX;
      const maxLeft = Math.max(minLeft, window.innerWidth - width - EDGE_SAFE_PX);
      const minTop = TOP_BAR_SAFE_PX;
      const maxTop = Math.max(minTop, window.innerHeight - height - BOTTOM_BAR_SAFE_PX);

      const clampedLeft = Math.min(maxLeft, Math.max(minLeft, homeLeft + dx));
      const clampedTop = Math.min(maxTop, Math.max(minTop, homeTop + dy));
      return {
        dx: Math.round(clampedLeft - homeLeft),
        dy: Math.round(clampedTop - homeTop),
      };
    },
    [],
  );

  // Hydrate saved position after mount and re-clamp on window resize
  useEffect(() => {
    if (!enableDrag) return;
    const el = buttonRef.current;
    if (!el) return;

    const saved = loadSavedOffset();
    if (saved.dx !== 0 || saved.dy !== 0) {
      const rect = el.getBoundingClientRect();
      const homeLeft = rect.left - offsetRef.current.dx;
      const homeTop = rect.top - offsetRef.current.dy;
      const clamped = clampToViewport(saved.dx, saved.dy, homeLeft, homeTop, rect.width, rect.height);
      offsetRef.current = clamped;
      setOffset(clamped);
    }

    const handleResize = () => {
      const node = buttonRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const homeLeft = rect.left - offsetRef.current.dx;
      const homeTop = rect.top - offsetRef.current.dy;
      const clamped = clampToViewport(
        offsetRef.current.dx,
        offsetRef.current.dy,
        homeLeft,
        homeTop,
        rect.width,
        rect.height,
      );
      if (clamped.dx !== offsetRef.current.dx || clamped.dy !== offsetRef.current.dy) {
        offsetRef.current = clamped;
        setOffset(clamped);
        safeLocalStorageSet(MEMO_POS_STORAGE_KEY, JSON.stringify(clamped));
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [enableDrag, clampToViewport]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!enableDrag) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = buttonRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const cur = offsetRef.current;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originDx: cur.dx,
      originDy: cur.dy,
      homeLeft: rect.left - cur.dx,
      homeTop: rect.top - cur.dy,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    suppressNextClickRef.current = false;
    el.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - drag.startClientX;
    const deltaY = e.clientY - drag.startClientY;

    if (!drag.moved) {
      if (Math.hypot(deltaX, deltaY) <= DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      suppressNextClickRef.current = true;
      setIsDragging(true);
    }

    const next = clampToViewport(
      drag.originDx + deltaX,
      drag.originDy + deltaY,
      drag.homeLeft,
      drag.homeTop,
      drag.width,
      drag.height,
    );
    offsetRef.current = next;
    setOffset(next);
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const el = buttonRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
    const didMove = drag.moved;
    dragStateRef.current = null;
    if (didMove) {
      setIsDragging(false);
      safeLocalStorageSet(MEMO_POS_STORAGE_KEY, JSON.stringify(offsetRef.current));
    }
  };

  const handleClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    onClick();
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      aria-label="Open Quick Memo Notepad"
      data-tooltip={
        enableDrag
          ? `비눗방울 메모장 · MEMO.TXT (${memoCount}개 · 끌어서 이동 가능)`
          : `비눗방울 메모장 · MEMO.TXT (${memoCount}개)`
      }
      style={
        enableDrag
          ? {
              transform: `translate3d(${offset.dx}px, ${offset.dy}px, 0)`,
              willChange: isDragging ? "transform" : undefined,
            }
          : undefined
      }
      className={`group relative inline-flex w-fit select-none items-center justify-center bg-transparent p-1 outline-none focus-visible:opacity-90 ${
        enableDrag ? "touch-none" : ""
      } ${
        isDragging
          ? "z-40 cursor-grabbing"
          : offset.dx !== 0 || offset.dy !== 0
            ? "z-30 cursor-grab"
            : "z-20 cursor-pointer"
      }`}
    >
      <div className="relative flex h-[112px] w-[94px] items-center justify-center">
        <Image
          src="/images/cutouts/bubble-iridescent-orb.webp"
          alt="Quick Memo"
          width={160}
          height={160}
          priority
          draggable={false}
          className={`h-[96px] w-auto object-contain transition-all duration-200 ${
            isDragging
              ? "scale-108 rotate-3 drop-shadow-[0_22px_28px_rgba(14,165,233,0.4)]"
              : "drop-shadow-[0_10px_16px_rgba(24,96,138,0.16)] group-hover:-translate-y-1 group-hover:scale-105 group-hover:drop-shadow-[0_14px_24px_rgba(14,165,233,0.3)] group-active:scale-95"
          }`}
        />
      </div>
    </button>
  );
}
