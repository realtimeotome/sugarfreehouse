"use client";

interface ManualIconProps {
  isAdmin: boolean;
  onClick: () => void;
}

export function ManualIcon({ isAdmin, onClick }: ManualIconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isAdmin ? "Open Owner Manual" : "Open User Manual"}
      data-tooltip={
        isAdmin
          ? "편집장 교정지 · LV.99 용량 검표 & 원클릭 백업"
          : "SUGARFREE ZINE · 이 집의 비밀 사용설명서"
      }
      className="group inline-flex w-fit cursor-pointer flex-col items-center justify-center gap-1 bg-transparent p-1 outline-none focus-visible:opacity-90 active:scale-95"
    >
      <div className="relative flex h-[96px] w-[94px] items-center justify-center transition-all duration-250 group-hover:-translate-y-1.5 group-hover:scale-105">
        {/* Glossy Y2K Crystal CD-ROM + Glass Booklet Jewel Case */}
        <svg
          viewBox="0 0 110 106"
          fill="none"
          className="h-[96px] w-[98px] drop-shadow-[0_12px_18px_rgba(20,96,136,0.22)] transition-all duration-250 group-hover:drop-shadow-[0_16px_26px_rgba(14,165,233,0.34)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="manualDiscBody" x1="22" y1="14" x2="96" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="28%" stopColor="#bae6fd" stopOpacity="0.88" />
              <stop offset="56%" stopColor="#a7f3d0" stopOpacity="0.84" />
              <stop offset="82%" stopColor="#e0f2fe" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="manualDiscBeam" x1="34" y1="20" x2="88" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="manualCaseGlass" x1="8" y1="16" x2="72" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
              <stop offset="48%" stopColor="#e0f2fe" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#d1fae5" stopOpacity="0.58" />
            </linearGradient>
            <linearGradient id="manualCaseSheen" x1="12" y1="18" x2="46" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="manualOrb" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={isAdmin ? "#bef264" : "#7dd3fc"} />
              <stop offset="100%" stopColor={isAdmin ? "#10b981" : "#0ea5e9"} />
            </linearGradient>
          </defs>

          {/* Peeking Iridescent Optical CD-ROM Disc */}
          <g className="origin-[66px_53px] transition-transform duration-500 ease-out group-hover:translate-x-[3px] group-hover:rotate-[24deg]">
            <circle
              cx="66"
              cy="53"
              r="34"
              fill="url(#manualDiscBody)"
              stroke="#ffffff"
              strokeOpacity="0.95"
              strokeWidth="1.6"
            />
            <path
              d="M66 19A34 34 0 0 1 97 39L66 53Z"
              fill="url(#manualDiscBeam)"
              opacity="0.72"
            />
            <path
              d="M66 87A34 34 0 0 1 35 67L66 53Z"
              fill="#ffffff"
              opacity="0.45"
            />
            <circle
              cx="66"
              cy="53"
              r="13.5"
              fill="#ffffff"
              fillOpacity="0.52"
              stroke="#38bdf8"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <circle
              cx="66"
              cy="53"
              r="6.2"
              fill="#e0f2fe"
              fillOpacity="0.75"
              stroke="#ffffff"
              strokeWidth="1.2"
            />
          </g>

          {/* Translucent Frosted Jewel-Case Manual Sleeve */}
          <rect
            x="9"
            y="14"
            width="62"
            height="78"
            rx="11"
            fill="url(#manualCaseGlass)"
            stroke="#ffffff"
            strokeOpacity="0.95"
            strokeWidth="1.6"
          />
          {/* Crystal Spine Edge */}
          <rect
            x="13"
            y="18"
            width="6"
            height="70"
            rx="3"
            fill="#ffffff"
            fillOpacity="0.58"
          />
          {/* Glossy Top Sheen */}
          <path
            d="M11 25C11 19.5 15.5 15 21 15H60C65.5 15 70 19.5 70 25V44C54 50 28 52 11 46V25Z"
            fill="url(#manualCaseSheen)"
          />

          {/* Tiny Glossy Status Orb & Emblem */}
          <circle cx="30" cy="30" r="4.5" fill="url(#manualOrb)" stroke="#ffffff" strokeWidth="1.2" />
          <rect x="39" y="27.5" width="21" height="3.2" rx="1.6" fill="#0c4a6e" fillOpacity="0.32" />
          <rect x="39" y="33" width="14" height="2.4" rx="1.2" fill="#0c4a6e" fillOpacity="0.2" />

          {/* Center Glass Question Badge */}
          <circle
            cx="43"
            cy="56"
            r="13.5"
            fill="#ffffff"
            fillOpacity="0.78"
            stroke="#38bdf8"
            strokeOpacity="0.42"
            strokeWidth="1.3"
          />
          <text
            x="43"
            y="61.5"
            textAnchor="middle"
            fill={isAdmin ? "#047857" : "#0369a1"}
            fontSize="16"
            fontWeight="700"
            fontFamily="var(--font-display-ui), Georgia, serif"
          >
            {isAdmin ? "★" : "?"}
          </text>

          {/* Bottom Micro Barcode Lines */}
          <rect x="26" y="76" width="34" height="2.2" rx="1.1" fill="#0c4a6e" fillOpacity="0.22" />
          <rect x="31" y="81" width="24" height="2" rx="1" fill="#0c4a6e" fillOpacity="0.16" />
        </svg>
      </div>
      <span className="rounded-md border border-white/75 bg-white/42 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-sky-950/85 shadow-[0_4px_12px_rgba(14,165,233,0.12)] backdrop-blur-md transition-colors group-hover:bg-white/72">
        {isAdmin ? "MANUAL · LV99" : "MANUAL.HLP"}
      </span>
    </button>
  );
}
