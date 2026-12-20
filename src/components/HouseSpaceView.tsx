"use client";

interface HouseSpaceViewProps {
  onReturnMain: () => void;
}

export function HouseSpaceView({ onReturnMain }: HouseSpaceViewProps) {
  return (
    <section
      aria-label="3D Beach Villa Space"
      className="relative flex h-full w-full items-center justify-center px-4 py-6"
    >
      {/*
        [Future 3D Canvas Slot]
        Replace this placeholder card with a React Three Fiber <Canvas> when the Blender (.glb) model is ready.
      */}
      <div className="aero-glass mx-auto flex w-full max-w-md flex-col items-center rounded-2xl px-6 py-9 text-center sm:px-9 sm:py-11">
        {/* Glass 3D Cube Placeholder Icon */}
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-[14px] border border-white/80 bg-gradient-to-br from-white/65 via-sky-100/50 to-emerald-100/45 shadow-[0_12px_28px_rgba(14,165,233,0.16),inset_0_1px_2px_rgba(255,255,255,0.95)]">
          <svg
            viewBox="0 0 48 48"
            fill="none"
            className="h-11 w-11 text-sky-500"
            aria-hidden="true"
          >
            <path
              d="M24 7L39 15.5V32.5L24 41L9 32.5V15.5L24 7Z"
              fill="url(#villaCube)"
              stroke="#0284c7"
              strokeOpacity="0.45"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M24 7V24M24 24L39 15.5M24 24L9 15.5M24 24V41"
              stroke="white"
              strokeOpacity="0.9"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient
                id="villaCube"
                x1="9"
                y1="7"
                x2="39"
                y2="41"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#e0f2fe" />
                <stop offset="0.55" stopColor="#7dd3fc" />
                <stop offset="1" stopColor="#6ee7b7" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <span className="mb-2 inline-flex items-center gap-1.5 rounded-md border border-white/75 bg-white/38 px-3 py-1 font-mono text-[11px] font-semibold text-sky-900/80">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          .GLB SCENE SLOT
        </span>

        <h2 className="font-display text-2xl font-normal tracking-wide text-sky-950 sm:text-3xl">
          3D Beach Villa Coming Soon
        </h2>
        <p className="mt-2 max-w-xs text-xs font-light leading-relaxed text-sky-900/75 sm:text-sm">
          A Blender (.glb) 3D space will be connected here soon.
        </p>

        <button
          type="button"
          onClick={onReturnMain}
          className="aero-aqua-btn mt-7 inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold tracking-wide text-white transition-transform hover:scale-[1.03] active:scale-[0.98] sm:text-sm"
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            className="relative z-10 h-4 w-4"
            aria-hidden="true"
          >
            <path
              d="M10 3.5L5.5 8L10 12.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="relative z-10">Back to Main</span>
        </button>
      </div>
    </section>
  );
}
