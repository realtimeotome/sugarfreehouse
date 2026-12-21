"use client";

import { useSyncExternalStore } from "react";
import type { ViewMode } from "@/types/desktop";

interface BottomTaskbarProps {
  viewMode: ViewMode;
  onStartClick: () => void;
}

function subscribeClock(callback: () => void) {
  const interval = setInterval(callback, 1000);
  return () => clearInterval(interval);
}

function getFormattedCurrentTime(): string {
  const date = new Date();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function getServerTime(): string {
  return "--:--";
}

export function BottomTaskbar({ viewMode, onStartClick }: BottomTaskbarProps) {
  const timeText = useSyncExternalStore(subscribeClock, getFormattedCurrentTime, getServerTime);

  const addressPath =
    viewMode === "main" ? "C:\\SugarFreeHouse\\Main" : "C:\\SugarFreeHouse\\House";

  return (
    <footer className="aero-bar-bottom relative z-30 shrink-0 w-full pb-[env(safe-area-inset-bottom)]">
      {/* Unified full-width ultra-transparent glass bar divided into 3 sections */}
      <div className="grid h-12 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-stretch divide-x divide-white/45">
        {/* 1) 왼쪽: 광택 도는 에어로 스타일 Start 버튼 칸 */}
        <div className="flex items-center px-2 sm:px-3.5">
          <button
            type="button"
            onClick={onStartClick}
            aria-label={viewMode === "main" ? "Enter 3D Space" : "Return to Main"}
            data-tooltip={
              viewMode === "main" ? "2층 유리 빌라 안으로 입장하기" : "메인 바탕화면으로 돌아가기"
            }
            className="aero-start-btn flex h-8 cursor-pointer items-center justify-center rounded-lg px-3.5 text-xs font-bold tracking-wide text-white sm:h-8.5 sm:px-4.5 sm:text-sm"
          >
            <span className="relative z-10 drop-shadow-[0_1px_1px_rgba(11,94,45,0.45)]">
              Start!
            </span>
          </button>
        </div>

        {/* 2) 가운데: 감성 주소란 칸 */}
        <div className="flex min-w-0 items-center px-2.5 sm:px-4">
          <div className="aero-address-slot flex h-8 w-full min-w-0 items-center gap-2 rounded-lg px-2.5 sm:px-3.5">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="h-4 w-4 shrink-0 text-sky-500"
              aria-hidden="true"
            >
              <path
                d="M2.5 6.25C2.5 5.2835 3.2835 4.5 4.25 4.5H7.7C8.22 4.5 8.71 4.73 9.04 5.13L9.82 6.08C10.05 6.35 10.39 6.5 10.74 6.5H15.75C16.7165 6.5 17.5 7.2835 17.5 8.25V14.25C17.5 15.2165 16.7165 16 15.75 16H4.25C3.2835 16 2.5 15.2165 2.5 14.25V6.25Z"
                fill="url(#folderGrad)"
                stroke="#0284c7"
                strokeOpacity="0.4"
                strokeWidth="1.1"
              />
              <defs>
                <linearGradient id="folderGrad" x1="2.5" y1="4.5" x2="17.5" y2="16" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#bae6fd" />
                  <stop offset="0.55" stopColor="#38bdf8" />
                  <stop offset="1" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
            <span
              className="truncate font-mono text-[11px] font-light tracking-tight text-sky-950/90 sm:text-xs"
              title={addressPath}
            >
              {addressPath}
            </span>
          </div>
        </div>

        {/* 3) 오른쪽: 실시간 현재 시간 (시:분) 칸 */}
        <div className="flex items-center justify-center px-3.5 sm:px-5">
          <time
            suppressHydrationWarning
            className="font-mono text-xs font-normal tabular-nums tracking-wider text-sky-950/90 sm:text-sm"
            aria-label="Current time"
          >
            {timeText}
          </time>
        </div>
      </div>
    </footer>
  );
}
