"use client";

import type { OwnerPresenceState } from "@/hooks/useOwnerPresence";

interface AboutMeWidgetProps {
  presence?: OwnerPresenceState;
  onClick: () => void;
}

export function AboutMeWidget({ presence, onClick }: AboutMeWidgetProps) {
  const isOnline = presence ? presence.online : true;
  const country = presence?.country ?? "Kr";

  return (
    <button
      type="button"
      onClick={onClick}
      className="aero-glass aero-glass-interactive group w-full cursor-pointer rounded-[14px] p-4 text-left"
    >
      {/* 위젯 상단 라벨 */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isOnline
                ? "bg-gradient-to-b from-lime-300 to-emerald-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"
                : "bg-slate-300/90"
            }`}
          />
          <span className="text-xs font-medium tracking-wide text-sky-950/85">About me</span>
        </div>
        <span className="rounded-md border border-white/70 bg-white/30 px-2 py-0.5 text-[10px] font-medium text-sky-900/75 transition-colors group-hover:bg-white/60">
          Open
        </span>
      </div>

      {/* 왼쪽 네모 프사 자리 + 오른쪽 짧은 텍스트 4줄 */}
      <div className="flex items-center gap-3.5">
        <div className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-white/75 bg-gradient-to-br from-white/55 via-sky-100/45 to-emerald-100/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_4px_10px_rgba(14,165,233,0.1)]">
          {/* 임시 프로필 자리 아이콘 */}
          <svg
            viewBox="0 0 40 40"
            fill="none"
            className="h-10 w-10 text-sky-500/70"
            aria-hidden="true"
          >
            <circle cx="20" cy="15" r="6.5" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M9.5 32C11.2 26.8 15.1 24 20 24C24.9 24 28.8 26.8 30.5 32"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span
            className={`absolute right-1.5 bottom-1.5 h-2.5 w-2.5 rounded-full border border-white ${
              isOnline
                ? "bg-gradient-to-b from-lime-300 to-emerald-500"
                : "bg-slate-300"
            }`}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1 text-xs font-light leading-snug">
          <p className="truncate font-medium text-sky-950">SUGARFREEHOUSE</p>
          <p className="truncate text-sky-900/80">off-grid archive</p>
          <p className="truncate text-sky-900/70">Zero sugar, 100% whimsy.</p>
          <p
            className={`truncate font-normal ${
              isOnline ? "text-emerald-700/85" : "text-slate-500/85"
            }`}
          >
            {isOnline ? `Online · ${country}` : "Offline"}
          </p>
        </div>
      </div>
    </button>
  );
}
