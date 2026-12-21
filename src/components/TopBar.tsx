"use client";

import { useVisitorCount } from "@/hooks/useVisitorCount";
import type { ViewMode } from "@/types/desktop";

interface TopBarProps {
  viewMode: ViewMode;
  isDesktopHidden: boolean;
  isAdmin: boolean;
  onManualClick: () => void;
  onAdminClick: () => void;
  onToggleDesktopHidden: () => void;
}

export function TopBar({
  viewMode,
  isDesktopHidden,
  isAdmin,
  onManualClick,
  onAdminClick,
  onToggleDesktopHidden,
}: TopBarProps) {
  const visitorDisplay = useVisitorCount();

  return (
    <header className="aero-bar-top relative z-30 shrink-0 w-full pt-[env(safe-area-inset-top)]">
      <div className="flex h-10 w-full items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left OS Titlebar Indicator */}
        <div className="flex min-w-0 items-center gap-2 text-[11px] font-medium tracking-[0.14em] text-sky-950/80 sm:text-xs">
          <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/55 blur-[2px]" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-lime-300 to-emerald-500 ring-1 ring-white/85" />
          </span>
          <span className="truncate select-none uppercase">SugarFree OS</span>
          <span className="hidden text-sky-900/35 sm:inline">/</span>
          <span className="hidden font-mono text-[11px] font-light tracking-normal text-sky-900/65 sm:inline">
            {viewMode === "main" ? "Desktop" : "3D House"}
          </span>
        </div>

        {/* Right: Visitor Counter + Admin Lock Button + X Toggle */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isDesktopHidden && viewMode === "main" && (
            <span className="hidden rounded-md border border-white/65 bg-white/25 px-2 py-0.5 text-[11px] font-medium text-sky-950/80 sm:inline-block">
              Wallpaper Mode
            </span>
          )}

          {/* Mini Glass Visitor Counter */}
          <div
            aria-label="Visitor count"
            title="Visitors"
            className="flex h-7 items-center gap-1.5 rounded-lg border border-white/60 bg-white/22 px-2 font-mono text-[10px] font-light shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] sm:px-2.5 sm:text-[11px]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
            <span className="hidden font-light tracking-wider text-sky-900/60 sm:inline">
              VISITOR
            </span>
            <span
              suppressHydrationWarning
              className="font-normal tabular-nums tracking-widest text-sky-950/90"
            >
              {visitorDisplay}
            </span>
          </div>

          {/* Small Glass Manual / Guide Button */}
          <button
            type="button"
            onClick={onManualClick}
            aria-label={isAdmin ? "Open Owner Manual" : "Open User Manual"}
            data-tooltip={isAdmin ? "편집장 교정지 펼치기" : "사용설명서 잡지 펼치기"}
            className="group flex h-7 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/60 bg-white/20 font-mono text-xs font-medium text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 hover:bg-white/48 hover:text-sky-950 active:scale-95"
          >
            <span className="transition-transform duration-200 group-hover:scale-110">?</span>
          </button>

          {/* Small Glass Admin Lock Button */}
          <button
            type="button"
            onClick={onAdminClick}
            aria-label={isAdmin ? "Admin mode active" : "Admin login"}
            data-tooltip={
              isAdmin
                ? "Owner Mode ON · 백업 & 잠금 관리"
                : "주인장 전용 열쇠 · 살짝 잠겨 있음"
            }
            className={`group flex h-7 w-8 cursor-pointer items-center justify-center rounded-lg border transition-all duration-200 ${
              isAdmin
                ? "border-emerald-300/85 bg-gradient-to-b from-lime-200/75 to-emerald-300/60 text-emerald-950 shadow-[0_0_10px_rgba(52,211,153,0.35)]"
                : "border-white/60 bg-white/20 text-sky-950/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] hover:bg-white/45 hover:text-sky-950"
            }`}
          >
            {isAdmin ? (
              /* Unlocked Padlock Icon */
              <svg
                viewBox="0 0 16 16"
                fill="none"
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110"
                aria-hidden="true"
              >
                <rect
                  x="3.2"
                  y="7.2"
                  width="9.6"
                  height="6.4"
                  rx="1.8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M5.5 7.2V5.3C5.5 3.9 6.6 2.8 8 2.8C9.1 2.8 10 3.4 10.35 4.35"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="10.4" r="1" fill="currentColor" />
              </svg>
            ) : (
              /* Closed Padlock Icon */
              <svg
                viewBox="0 0 16 16"
                fill="none"
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110"
                aria-hidden="true"
              >
                <rect
                  x="3.2"
                  y="7.2"
                  width="9.6"
                  height="6.4"
                  rx="1.8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M5.5 7.2V5.3C5.5 3.9 6.6 2.8 8 2.8C9.4 2.8 10.5 3.9 10.5 5.3V7.2"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="10.4" r="1" fill="currentColor" />
              </svg>
            )}
          </button>

          {/* X Toggle: Hide/Show Widgets & Title */}
          <button
            type="button"
            onClick={onToggleDesktopHidden}
            aria-label={isDesktopHidden ? "Show widgets and title" : "Hide widgets and title"}
            data-tooltip={
              isDesktopHidden
                ? "숨긴 바탕화면 위젯 다시 꺼내기"
                : "위젯을 수증기처럼 숨기고 하늘만 보기"
            }
            className={`group flex h-7 w-8 cursor-pointer items-center justify-center rounded-lg border transition-all duration-200 ${
              isDesktopHidden
                ? "border-emerald-300/85 bg-gradient-to-b from-lime-200/75 to-emerald-300/60 text-emerald-950 shadow-[0_0_10px_rgba(52,211,153,0.35)]"
                : "border-white/60 bg-white/20 text-sky-950/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] hover:bg-white/45 hover:text-sky-950"
            }`}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                isDesktopHidden ? "rotate-45" : "group-hover:scale-110"
              }`}
              aria-hidden="true"
            >
              <path
                d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
