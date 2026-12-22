"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type DirectoryTargetId =
  | "movies"
  | "books"
  | "foods"
  | "recipes"
  | "beauty"
  | "routines"
  | "works"
  | "diary"
  | "closet"
  | "lookbook"
  | "memo"
  | "guestbook"
  | "music"
  | "manual";

export interface DirectoryCounts {
  movies: number;
  books: number;
  foods: number;
  recipes: number;
  beauty: number;
  routines: number;
  works: number;
  diary: number;
  closet: number;
  lookbook: number;
  memo: number;
}

interface DirectoryModalProps {
  counts: DirectoryCounts;
  isAdmin: boolean;
  onSelectTarget: (target: DirectoryTargetId) => void;
  onClose: () => void;
}

type FloorSection = "all" | "1F" | "2F" | "desktop";

interface DirectoryItem {
  id: DirectoryTargetId;
  floor: "1F" | "2F" | "desktop";
  zoneCode: string;
  objectName: string;
  appFile: string;
  title: string;
  subtitle: string;
  img: string;
  countLabel: string;
  hasPrivateSupport?: boolean;
  keywords: string;
}

function GlassFolderIcon({ open = false }: { open?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5 shrink-0 text-sky-600/85"
      aria-hidden="true"
    >
      {open ? (
        <>
          <path
            d="M1.8 4.4C1.8 3.63 2.43 3 3.2 3H6.1L7.3 4.3H12.8C13.57 4.3 14.2 4.93 14.2 5.7V6.6H3.2L1.8 12.2V4.4Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M1.8 12.2L3.1 6.7H14.4L13.1 12.2C12.97 12.73 12.5 13.1 11.95 13.1H2.8C2.17 13.1 1.66 12.69 1.8 12.2Z"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <path
          d="M1.8 4.4C1.8 3.63 2.43 3 3.2 3H6.1L7.3 4.3H12.8C13.57 4.3 14.2 4.93 14.2 5.7V11.6C14.2 12.37 13.57 13 12.8 13H3.2C2.43 13 1.8 12.37 1.8 11.6V4.4Z"
          fill="currentColor"
          fillOpacity="0.15"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function DirectoryModal({
  counts,
  isAdmin,
  onSelectTarget,
  onClose,
}: DirectoryModalProps) {
  const [selectedFloor, setSelectedFloor] = useState<FloorSection>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredId, setHoveredId] = useState<DirectoryTargetId | null>(null);

  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 190);
  }, [isClosing, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleClose]);

  const allItems = useMemo<DirectoryItem[]>(
    () => [
      // === 1F GROUND FLOOR ===
      {
        id: "movies",
        floor: "1F",
        zoneCode: "1F · LOUNGE",
        objectName: "TV",
        appFile: "Cinema.app",
        title: "Cinema Archive",
        subtitle: "Watched films, watchlist & jewel-case posters",
        img: "/images/manual/cd-disc.webp",
        countLabel: `${counts.movies} films`,
        keywords: "movie film cinema tv lounge watch",
      },
      {
        id: "foods",
        floor: "1F",
        zoneCode: "1F · DINING",
        objectName: "DiningTable",
        appFile: "Dining.app",
        title: "Dining Archive",
        subtitle: "Cafes, restaurants, map pins & revisit logs",
        img: "/images/manual/green-grapes.webp",
        countLabel: `${counts.foods} spots`,
        keywords: "food cafe dining restaurant meal dessert map",
      },
      {
        id: "recipes",
        floor: "1F",
        zoneCode: "1F · KITCHEN",
        objectName: "KitchenBar",
        appFile: "Recipes.app",
        title: "My Recipes",
        subtitle: "Home cooking checklist, steps & personal twists",
        img: "/images/cutouts/egg-carton.webp",
        countLabel: `${counts.recipes} recipes`,
        keywords: "recipe cook kitchen food drink ingredient",
      },
      {
        id: "beauty",
        floor: "1F",
        zoneCode: "1F · VANITY",
        objectName: "PowderVanity",
        appFile: "PowderVanity.app",
        title: "Beauty & Scent",
        subtitle: "Perfumes, skincare shelf, empties & wishlist",
        img: "/images/cutouts/pastel-soaps-stack.webp",
        countLabel: `${counts.beauty} items`,
        keywords: "beauty perfume scent skincare makeup cosmetic vanity",
      },
      {
        id: "routines",
        floor: "1F",
        zoneCode: "1F · MIRROR",
        objectName: "VanityMirror",
        appFile: "VanityMirror.app",
        title: "Daily Routine",
        subtitle: "AM/PM habits, streaks, droplet calendar & todos",
        img: "/images/cutouts/vanity-mirror-led.webp",
        countLabel: `${counts.routines} habits`,
        hasPrivateSupport: true,
        keywords: "routine habit mirror todo timer streak checklist",
      },
      // === 2F UPPER FLOOR ===
      {
        id: "books",
        floor: "2F",
        zoneCode: "2F · STUDY",
        objectName: "Bookshelf",
        appFile: "Reading.app",
        title: "Reading Archive",
        subtitle: "Glass spine bookshelf, quotes & reading logs",
        img: "/images/manual/mint-soap.webp",
        countLabel: `${counts.books} books`,
        keywords: "book reading shelf study novel quote library",
      },
      {
        id: "works",
        floor: "2F",
        zoneCode: "2F · DESK",
        objectName: "WorkDesk",
        appFile: "WorkDesk.app",
        title: "Scrapbook",
        subtitle: "Illustrations, graphic works, photos & animated GIFs",
        img: "/images/manual/retro-pc.webp",
        countLabel: `${counts.works} pieces`,
        hasPrivateSupport: true,
        keywords: "scrapbook art work illustration gif masonry blocks desk",
      },
      {
        id: "diary",
        floor: "2F",
        zoneCode: "2F · BEDROOM",
        objectName: "Bed",
        appFile: "NightNotes.app",
        title: "Night Notes",
        subtitle: "Midnight diary entries, dream logs & quiet thoughts",
        img: "/images/cutouts/moon-36.webp",
        countLabel: `${counts.diary} notes`,
        hasPrivateSupport: true,
        keywords: "diary dream night notes bedroom journal private",
      },
      {
        id: "closet",
        floor: "2F",
        zoneCode: "2F · DRESSING",
        objectName: "Closet",
        appFile: "Closet.app",
        title: "Wardrobe & Wishlist",
        subtitle: "Owned fashion pieces, square photo cards & wishlist",
        img: "/images/cutouts/denim-jeans.webp",
        countLabel: `${counts.closet} pieces`,
        hasPrivateSupport: true,
        keywords: "closet wardrobe fashion clothes wishlist owned price",
      },
      {
        id: "lookbook",
        floor: "2F",
        zoneCode: "2F · MIRROR",
        objectName: "DressMirror",
        appFile: "DressMirror.app",
        title: "Lookbook",
        subtitle: "Mirror-shot OOTD waterfall & outfit wearing credits",
        img: "/images/cutouts/vanity-mirror-classic.webp",
        countLabel: `${counts.lookbook} looks`,
        hasPrivateSupport: true,
        keywords: "lookbook ootd mirror outfit style wearing fashion",
      },
      // === DESKTOP OS TOOLS ===
      {
        id: "memo",
        floor: "desktop",
        zoneCode: "OS · BUBBLE",
        objectName: "MEMO.TXT",
        appFile: "MEMO.TXT",
        title: "Quick Memo",
        subtitle: "Pinned sticky thoughts, links & quick scratchpad",
        img: "/images/cutouts/bubble-iridescent-orb.webp",
        countLabel: `${counts.memo} memos`,
        hasPrivateSupport: true,
        keywords: "memo note scratchpad quick pin desktop",
      },
      {
        id: "guestbook",
        floor: "desktop",
        zoneCode: "OS · APPLE",
        objectName: "GuestbookObj",
        appFile: "Guestbook.app",
        title: "Guestbook",
        subtitle: "Leave an instant note or reply on the blue glass apple",
        img: "/images/guestbook-apple-blue.png",
        countLabel: "Open Wall",
        keywords: "guestbook apple visitor message comment",
      },
      {
        id: "music",
        floor: "desktop",
        zoneCode: "OS · IPOD",
        objectName: "CDPlayer",
        appFile: "MusicPlayer.app",
        title: "Music Player",
        subtitle: "6-track house soundtrack (plays continuously)",
        img: "/images/manual/ipod-classic.webp",
        countLabel: "6 tracks",
        keywords: "music audio ipod mp3 song playlist soundtrack",
      },
      {
        id: "manual",
        floor: "desktop",
        zoneCode: "OS · ZINE",
        objectName: "SUGARFREE ZINE",
        appFile: "ZineManual.app",
        title: "House Guide Zine",
        subtitle: "8-page translucent glass magazine & backup console",
        img: "/images/manual/sparkling-glass.webp",
        countLabel: "8 pages",
        keywords: "manual guide zine help backup storage",
      },
    ],
    [counts],
  );

  const totalArchiveLogs =
    counts.movies +
    counts.books +
    counts.foods +
    counts.recipes +
    counts.beauty +
    counts.routines +
    counts.works +
    counts.diary +
    counts.closet +
    counts.lookbook;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (selectedFloor !== "all" && item.floor !== selectedFloor) return false;
      if (q) {
        const hay =
          `${item.title} ${item.subtitle} ${item.zoneCode} ${item.objectName} ${item.appFile} ${item.keywords}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allItems, selectedFloor, searchQuery]);

  const explorerPath =
    selectedFloor === "all"
      ? "C:\\SugarFreeHouse\\"
      : selectedFloor === "1F"
        ? "C:\\SugarFreeHouse\\1F_Ground\\"
        : selectedFloor === "2F"
          ? "C:\\SugarFreeHouse\\2F_Upper\\"
          : "C:\\SugarFreeHouse\\Desktop_OS\\";

  const activePreviewItem =
    allItems.find((i) => i.id === hoveredId) ?? filteredItems[0] ?? allItems[0];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Central Hall Directory Explorer"
    >
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Frosted Keychain / Central Hub Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/90 via-sky-100/75 to-emerald-100/75 p-1 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/cutouts/house-keychain-silver.webp"
                alt=""
                aria-hidden="true"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Central Hall
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/38 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/75 sm:inline-block">
                  10 ROOMS · {totalArchiveLogs} LOGS
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\CentralHall.app
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Central Hall Directory"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/32 text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/85 hover:text-white active:scale-95"
          >
            <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
              <path
                d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        {/* Y2K Translucent OS Explorer Address Bar & Filter */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/60 bg-white/24 px-4 py-2 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedFloor("all")}
              disabled={selectedFloor === "all"}
              title="Up to root"
              className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-white/85 bg-white/55 px-2 font-mono text-[10.5px] text-sky-950 transition-colors hover:bg-white disabled:cursor-default disabled:opacity-45"
            >
              ↑ Up
            </button>
            <div className="flex h-7 min-w-0 flex-1 items-center rounded-md border border-white/85 bg-white/65 px-2.5 font-mono text-[11px] font-light text-sky-950 shadow-[inset_0_1px_2px_rgba(14,116,144,0.08)]">
              <span className="truncate">{explorerPath}</span>
            </div>
          </div>

          <div className="relative flex h-7 items-center">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter rooms & apps..."
              className="h-full w-44 rounded-md border border-white/85 bg-white/60 pr-2 pl-6 font-mono text-[11px] font-light text-sky-950 placeholder:text-sky-900/45 focus:border-sky-300 focus:bg-white/85 focus:outline-none sm:w-52"
            />
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="pointer-events-none absolute left-2 h-3 w-3 text-sky-900/48"
              aria-hidden="true"
            >
              <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
              <path
                d="M10.5 10.5L13.5 13.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* 2-Pane Split: Left Folder Tree + Right File Detail List (Non-overlapping responsive) */}
        <div className="aero-scroll flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-12 lg:overflow-hidden">
          {/* Left Tree Sidebar */}
          <aside className="flex shrink-0 flex-col justify-between border-b border-white/60 bg-white/18 p-3.5 lg:col-span-4 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
            <div>
              <p className="mb-2 px-1.5 font-mono text-[9.5px] font-light tracking-widest text-sky-900/55 uppercase">
                Folders
              </p>

              <nav aria-label="House folder tree" className="space-y-1 font-mono text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setSelectedFloor("all")}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-all ${
                    selectedFloor === "all"
                      ? "border border-white bg-white/88 font-normal text-sky-950 shadow-xs"
                      : "font-light text-sky-900/78 hover:bg-white/45"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    <GlassFolderIcon open={selectedFloor === "all"} />
                    <span className="truncate">SugarFreeHouse (Root)</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-sky-800/65">{allItems.length}</span>
                </button>

                <div className="space-y-1 pl-3">
                  {(
                    [
                      { key: "1F", branch: "├─", label: "1F_Ground", count: 5 },
                      { key: "2F", branch: "├─", label: "2F_Upper", count: 5 },
                      { key: "desktop", branch: "└─", label: "Desktop_OS", count: 4 },
                    ] as const
                  ).map((folder) => {
                    const active = selectedFloor === folder.key;
                    return (
                      <button
                        key={folder.key}
                        type="button"
                        onClick={() => setSelectedFloor(folder.key)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-all ${
                          active
                            ? "border border-sky-200/90 bg-sky-100/78 font-normal text-sky-950 shadow-xs"
                            : "font-light text-sky-900/75 hover:bg-white/45"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5 truncate">
                          <span className="text-sky-900/35">{folder.branch}</span>
                          <GlassFolderIcon open={active} />
                          <span className="truncate">{folder.label}</span>
                        </span>
                        <span className="shrink-0 text-[10px] text-sky-800/65">{folder.count}</span>
                      </button>
                    );
                  })}
                </div>
              </nav>
            </div>

            {/* Bottom Live Item Preview Card */}
            {activePreviewItem && (
              <div className="mt-4 rounded-xl border border-white/85 bg-white/48 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-white/78 p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activePreviewItem.img}
                      alt={activePreviewItem.title}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[9.5px] font-light text-sky-900/60">
                      {activePreviewItem.appFile}
                    </p>
                    <p className="truncate text-xs font-medium text-sky-950">
                      {activePreviewItem.title}
                    </p>
                    <p className="font-mono text-[10px] font-normal text-sky-700">
                      {activePreviewItem.countLabel}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-snug font-light text-sky-900/75">
                  {activePreviewItem.subtitle}
                </p>
              </div>
            )}
          </aside>

          {/* Right File Detail List */}
          <div className="aero-scroll flex shrink-0 flex-col p-3.5 lg:col-span-8 lg:min-h-0 lg:overflow-y-auto">
            {/* Table Header */}
            <div className="grid grid-cols-[minmax(0,1fr)_84px_48px] items-center gap-2 border-b border-white/70 px-2.5 pb-1.5 font-mono text-[9.5px] font-light tracking-wider text-sky-900/55 uppercase sm:grid-cols-[minmax(0,1fr)_110px_84px_48px]">
              <span>Name</span>
              <span className="hidden sm:inline">3D Object</span>
              <span className="text-right">Items</span>
              <span className="text-right">Go</span>
            </div>

            {filteredItems.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
                <p className="font-mono text-xs text-sky-900/60">0 items match filter.</p>
              </div>
            ) : (
              <div className="mt-1.5 space-y-1">
                {filteredItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(item.id)}
                    onFocus={() => setHoveredId(item.id)}
                    onClick={() => onSelectTarget(item.id)}
                    className="group grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_84px_48px] items-center gap-2 rounded-lg border border-transparent px-2.5 py-2 text-left transition-all hover:border-white/90 hover:bg-white/62 sm:grid-cols-[minmax(0,1fr)_110px_84px_48px]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.img}
                        alt=""
                        aria-hidden="true"
                        className="h-6 w-6 shrink-0 object-contain"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] font-medium text-sky-950 group-hover:text-sky-700">
                            {item.title}
                          </span>
                          {isAdmin && item.hasPrivateSupport && (
                            <span
                              className="font-mono text-[9.5px] text-indigo-700"
                              title="Supports Private owner entries"
                            >
                              🔒
                            </span>
                          )}
                        </div>
                        <span className="block truncate font-mono text-[9.5px] font-light text-sky-900/55">
                          {item.appFile} · {item.zoneCode}
                        </span>
                      </div>
                    </div>

                    <span className="hidden truncate font-mono text-[10.5px] font-light text-sky-900/68 sm:inline">
                      {item.objectName}
                    </span>

                    <span className="truncate text-right font-mono text-[10.5px] font-normal text-sky-950/85">
                      {item.countLabel}
                    </span>

                    <span className="text-right font-mono text-xs text-sky-700/75 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-950">
                      Open
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom OS Status Footer */}
        <footer className="flex shrink-0 items-center justify-between border-t border-white/55 bg-white/25 px-4 py-1.5 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
          <span>
            CENTRAL HALL · {filteredItems.length} OF {allItems.length} LOCATIONS SHOWN
          </span>
          <span>CLICK ANY ROOM TO TELEPORT ↗</span>
        </footer>
      </div>
    </div>
  );
}
