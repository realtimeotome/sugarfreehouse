"use client";

interface HouseSpaceViewProps {
  onReturnMain: () => void;
  onOpenDirectory: () => void;
  onOpenMovies: () => void;
  onOpenBooks: () => void;
  onOpenFoods: () => void;
  onOpenRecipes: () => void;
  onOpenBeauty: () => void;
  onOpenRoutines: () => void;
  onOpenWorks: () => void;
  onOpenDiary: () => void;
  onOpenCloset: () => void;
  onOpenLookbook: () => void;
}

export function HouseSpaceView({
  onReturnMain,
  onOpenDirectory,
  onOpenMovies,
  onOpenBooks,
  onOpenFoods,
  onOpenRecipes,
  onOpenBeauty,
  onOpenRoutines,
  onOpenWorks,
  onOpenDiary,
  onOpenCloset,
  onOpenLookbook,
}: HouseSpaceViewProps) {
  return (
    <section
      aria-label="3D Beach Villa Space"
      className="relative flex h-full w-full items-center justify-center px-4 py-6"
    >
      {/*
        [Future 3D Canvas Slot]
        Replace this placeholder card with a React Three Fiber <Canvas> when the Blender (.glb) model is ready.
      */}
      <div className="aero-glass aero-scroll mx-auto flex max-h-full w-full max-w-lg flex-col items-center overflow-y-auto rounded-2xl px-6 py-7 text-center sm:px-9 sm:py-8">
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

        {/* Interactive Furniture Preview Slots (Temporary until Blender .glb replaces this card) */}
        <div className="mt-5 w-full space-y-2 border-t border-white/55 pt-4 text-left">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-light tracking-widest text-sky-900/55 uppercase">
              Interactive Objects · Preview
            </p>
            <button
              type="button"
              onClick={onOpenDirectory}
              className="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-300/85 bg-white/65 px-2.5 py-1 font-mono text-[10px] font-normal text-sky-950 shadow-xs transition-all hover:border-white hover:bg-white/90 active:scale-[0.98]"
            >
              <span>Central Hall Directory</span>
              <span className="transition-transform group-hover:translate-x-0.5">↗</span>
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onOpenMovies}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(14,165,233,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400/65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-sky-300 to-emerald-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Cinema Archive</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    1F Lounge · TV
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenBooks}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(16,185,129,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-lime-300 to-emerald-500" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Reading Archive</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    2F Study · Bookshelf
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenFoods}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(14,165,233,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400/65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-sky-300 to-lime-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Dining Archive</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    1F Dining · DiningTable
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenRecipes}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(16,185,129,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime-400/65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-lime-300 to-teal-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">My Recipes</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    1F Kitchen · KitchenBar
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenBeauty}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(14,165,233,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-300/70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-sky-200 to-cyan-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Beauty &amp; Scent</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    1F Vanity · PowderVanity
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenRoutines}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(14,165,233,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-300/70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-white to-sky-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Daily Routine</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    1F Vanity · VanityMirror
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenWorks}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(14,165,233,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400/65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-sky-300 to-indigo-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Scrapbook</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    2F Study · WorkDesk
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenDiary}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(99,102,241,0.26)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400/60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-indigo-300 to-sky-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Night Notes</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    2F Bedroom · Bed
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCloset}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(14,165,233,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-300/70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-sky-200 to-indigo-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Wardrobe &amp; Wishlist</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    2F Dressing · Closet
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenLookbook}
              className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-white/75 bg-white/30 px-3.5 py-2.5 text-left transition-all hover:border-white hover:bg-white/55 hover:shadow-[0_8px_22px_-8px_rgba(6,182,212,0.28)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300/70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-b from-white to-cyan-400" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-sky-950">Lookbook</p>
                  <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                    2F Dressing · DressMirror
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-light text-sky-900/70 transition-transform group-hover:translate-x-0.5">
                ›
              </span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onReturnMain}
          className="aero-aqua-btn mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold tracking-wide text-white transition-transform hover:scale-[1.03] active:scale-[0.98] sm:text-sm"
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
