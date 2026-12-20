"use client";

import { useEffect, useRef, useState } from "react";

const ITEM_GAP_PX = 6; // Tailwind gap-1.5
const GROUP_GAP_PX = 20; // Tailwind gap-x-4 (16px) + 4px breathing buffer

function measureNaturalLineWidth(el: HTMLElement | null): number {
  if (!el) return 0;
  const children = Array.from(el.children) as HTMLElement[];
  if (children.length === 0) return 0;

  let total = 0;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    const style = window.getComputedStyle(child);
    const marginX =
      (Number.parseFloat(style.marginLeft) || 0) + (Number.parseFloat(style.marginRight) || 0);
    total += child.getBoundingClientRect().width + marginX;
    if (i > 0) total += ITEM_GAP_PX;
  }
  return total;
}

/**
 * Detects whether the YEAR group and TAG/MOOD group fit cleanly on a single horizontal line.
 * When the modal narrows to the point where wrapping into 2 lines would occur,
 * returns `isSingleLine = false` so the tag row switches to a clean left-aligned 2nd line
 * without ResizeObserver oscillation.
 */
export function useRibbonSingleLine(depsKey: string) {
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const yearGroupRef = useRef<HTMLDivElement | null>(null);
  const tagGroupRef = useRef<HTMLDivElement | null>(null);
  const [isSingleLine, setIsSingleLine] = useState(true);

  useEffect(() => {
    const container = ribbonRef.current;
    if (!container) return;

    const recompute = () => {
      const containerWidth = container.clientWidth;
      if (containerWidth <= 0) return;

      const yearWidth = measureNaturalLineWidth(yearGroupRef.current);
      const tagWidth = measureNaturalLineWidth(tagGroupRef.current);
      const requiredWidth = yearWidth > 0 ? yearWidth + tagWidth + GROUP_GAP_PX : tagWidth;

      setIsSingleLine(requiredWidth <= containerWidth);
    };

    recompute();
    const rafId = window.requestAnimationFrame(recompute);

    const observer = new ResizeObserver(recompute);
    observer.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [depsKey]);

  return { ribbonRef, yearGroupRef, tagGroupRef, isSingleLine };
}
