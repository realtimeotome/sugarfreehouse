"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LOCAL_BACKUP_KEYS } from "@/lib/localStorageSafety";

export interface ManualStats {
  moviesCount: number;
  booksCount: number;
  foodsCount: number;
}

interface ManualModalProps {
  isAdmin: boolean;
  stats: ManualStats;
  onClose: () => void;
  onOpenGuestbook: () => void;
  onOpenAdmin: () => void;
  onEnterHouse: () => void;
}

type ManualEdition = "guest" | "admin";

interface CertificatePopup {
  kind: "resident" | "architect";
  holderName: string;
  serialNo: string;
  issuedAt: string;
}

const GUEST_TABS = [
  { num: "01", label: "ENTER?", en: "DREAM DIALOG" },
  { num: "02", label: "ESCAPE", en: "3 ROUTES" },
  { num: "03", label: "SIGNAL", en: "CALLOUT MAP" },
  { num: "04", label: "PASS", en: "PULSE · ID" },
] as const;

const ADMIN_TABS = [
  { num: "01", label: "OVERRIDE", en: "LV.99 BRIEF" },
  { num: "02", label: "ROUTES", en: "3/9 ARCHIVES" },
  { num: "03", label: "STORAGE", en: "BACKUP · KB" },
  { num: "04", label: "PASS", en: "ARCHITECT" },
] as const;

function measureLocalStorageKb(): { usedKb: number; perKey: { key: string; kb: number }[] } {
  if (typeof window === "undefined") return { usedKb: 0, perKey: [] };
  let totalBytes = 0;
  const perKey: { key: string; kb: number }[] = [];
  for (const key of LOCAL_BACKUP_KEYS) {
    try {
      const raw = window.localStorage.getItem(key) ?? "";
      const bytes = raw.length * 2;
      totalBytes += bytes;
      perKey.push({
        key: key.replace(/^sugarfreehouse_/, "").replace(/_v1$/, ""),
        kb: Math.round((bytes / 1024) * 10) / 10,
      });
    } catch {
      // Ignore storage read errors
    }
  }
  return { usedKb: Math.round((totalBytes / 1024) * 10) / 10, perKey };
}

function formatIssuedDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

export function ManualModal({
  isAdmin,
  stats,
  onClose,
  onOpenGuestbook,
  onOpenAdmin,
  onEnterHouse,
}: ManualModalProps) {
  const [adminPreviewGuest, setAdminPreviewGuest] = useState(false);
  const edition: ManualEdition = isAdmin && !adminPreviewGuest ? "admin" : "guest";

  const [spreadIdx, setSpreadIdx] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  // Interactive retro-futurist dialogue & toys
  const [dialogReply, setDialogReply] = useState<string | null>(null);
  const [ignoreCount, setIgnoreCount] = useState(0);
  const [selectedRoute, setSelectedRoute] = useState<"cinema" | "reading" | "dining" | "mystery">(
    "cinema",
  );
  const [activeCallout, setActiveCallout] = useState<"music" | "wipe" | "apple" | "lock">("music");

  // Mission & Holographic Certificate
  const [guestSignals, setGuestSignals] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [adminMilestones, setAdminMilestones] = useState<[boolean, boolean, boolean]>([
    true,
    false,
    false,
  ]);
  const [nicknameDraft, setNicknameDraft] = useState("");
  const [missionHint, setMissionHint] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<CertificatePopup | null>(null);

  const tabs = edition === "admin" ? ADMIN_TABS : GUEST_TABS;
  const totalSpreads = tabs.length;
  const totalLogs = stats.moviesCount + stats.booksCount + stats.foodsCount;

  const storageInfo = useMemo(() => measureLocalStorageKb(), []);
  const storagePercent = Math.min(100, Math.max(2, (storageInfo.usedKb / 5000) * 100));
  const storageHealth =
    storageInfo.usedKb > 3800
      ? { label: "백업 권장", tone: "border-rose-200 bg-rose-50/85 text-rose-800" }
      : storageInfo.usedKb > 2200
        ? { label: "보통", tone: "border-amber-200 bg-amber-50/85 text-amber-800" }
        : { label: "여유", tone: "border-emerald-200 bg-emerald-50/85 text-emerald-800" };

  const routeMap = useMemo(
    () => ({
      cinema: {
        code: "ROUTE 01",
        zone: "1F LOUNGE · TV",
        en: "MEMORY ARCHIVE",
        ko: "영화 기록실",
        count: `${stats.moviesCount}편`,
        keyName: "sugarfreehouse_movies_v1",
        guestText:
          "목록 화면에서는 일부러 포스터를 숨겨두었습니다. 제목을 눌러 안으로 들어가야만 유리 주얼케이스 속 포스터와 긴 감상문이 열립니다.",
        adminText:
          "Watched / Watchlist 2탭, 재관람(+1), 즐겨찾기, 영구 무드 태그가 열려 있습니다. 4a단계에서 Supabase movies 테이블로 이관됩니다.",
      },
      reading: {
        code: "ROUTE 02",
        zone: "2F STUDY · BOOKSHELF",
        en: "QUIET SHELF",
        ko: "독서 기록실",
        count: `${stats.booksCount}권`,
        keyName: "sugarfreehouse_books_v1",
        guestText:
          "팝업 우측 위 Shelf 아이콘을 눌러보세요. 책의 쪽수에 비례해 두께가 달라지는 반투명 유리 책장이 펼쳐집니다. 밑줄 친 문장도 함께 잠들어 있습니다.",
        adminText:
          "Finished / Reading / To Read 3탭, 원클릭 상태 전환, 밑줄 인용구 저장이 가능합니다. 4a단계에서 books 테이블로 이관됩니다.",
      },
      dining: {
        code: "ROUTE 03",
        zone: "1F DINING · TABLE",
        en: "ZERO-CALORIE MENU",
        ko: "먹은 거 · 카페",
        count: `${stats.foodsCount}곳`,
        keyName: "sugarfreehouse_foods_v1",
        guestText:
          "사진을 자르거나 늘리지 않고 원본 비율 그대로 보관하는 유리 메뉴판입니다. 지도 버튼(Open Map ↗)을 누르면 실제 그 골목으로 날아갑니다.",
        adminText:
          "Cards ↔ Index 뷰와 nofollow 지도 링크가 적용되어 있습니다. 4a단계에서 동네·날짜 항목별 비공개 옵션을 붙일 예정입니다.",
      },
      mystery: {
        code: "ROUTE ??",
        zone: "1F·2F FOG ZONE",
        en: "DEFROSTING 6 ROOMS",
        ko: "아직 안개 속인 6개 구역",
        count: "공사 중",
        keyName: "NEXT: My Recipes → 3D .glb → 2호점",
        guestText:
          "주방 레시피 북, 파우더룸 향수, 작업실 스크랩북, 드레스룸 옷장, 침실 새벽 메모, 그리고 직접 걸어다니는 2층 비치 빌라가 차례로 해동될 예정입니다.",
        adminText:
          "다음 제작은 1F KitchenBar 'My Recipes'! 새 아카이브마다 LOCAL_BACKUP_KEYS 등록 필수. 2F 침실 비밀 포털(2호점)은 5단계에서 완전 분리 연결합니다.",
      },
    }),
    [stats.booksCount, stats.foodsCount, stats.moviesCount],
  );

  const currentRoute = routeMap[selectedRoute];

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
    bodyRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [spreadIdx, edition]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (certificate) {
          setCertificate(null);
          return;
        }
        handleClose();
      } else if (e.key === "ArrowRight" && !certificate) {
        setSpreadIdx((prev) => Math.min(totalSpreads - 1, prev + 1));
      } else if (e.key === "ArrowLeft" && !certificate) {
        setSpreadIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [certificate, handleClose, totalSpreads]);

  const jumpTo = (fn: () => void) => {
    setCertificate(null);
    onClose();
    fn();
  };

  const guestDoneCount = guestSignals.filter(Boolean).length;
  const adminDoneCount = adminMilestones.filter(Boolean).length;

  const handleIssueGuestPass = () => {
    if (guestDoneCount < 3) {
      setMissionHint("신호 3개를 모두 켜야 투명 홀로그램 입주증이 발급됩니다.");
      return;
    }
    setMissionHint(null);
    setCertificate({
      kind: "resident",
      holderName: nicknameDraft.trim() || "DREAM VISITOR",
      serialNo: `SFH-${String(totalLogs + 101).padStart(4, "0")}`,
      issuedAt: formatIssuedDate(),
    });
  };

  const handleIssueArchitectPass = () => {
    setMissionHint(null);
    setCertificate({
      kind: "architect",
      holderName: "SUGARFREE · OWNER",
      serialNo: "LV99-ARCHITECT",
      issuedAt: formatIssuedDate(),
    });
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/14 p-2.5 backdrop-blur-[4px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={edition === "admin" ? "SUGARFREE OS Owner Manual" : "SUGARFREE OS Manual"}
    >
      {/* Retro-Futurist Frutiger Aero Glass Zine Window */}
      <div
        className={`relative flex h-[90dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-[22px] border border-white/90 bg-gradient-to-br from-sky-100/62 via-white/52 to-emerald-100/48 break-keep shadow-[0_32px_80px_-16px_rgba(12,74,110,0.32),0_0_0_1px_rgba(255,255,255,0.68),inset_0_1px_2px_rgba(255,255,255,1)] backdrop-blur-[16px] ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* === LAYERED FRUTIGER AERO GRAPHIC BACKDROP (Halftone Dots + Sweeping Waves + Floating Soap Bubbles) === */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {/* Subtle Sky Halftone Dot Matrix (Top-Right) */}
          <div
            className="absolute -top-8 -right-8 h-72 w-80 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(rgba(14, 165, 233, 0.36) 1.5px, transparent 1.5px)",
              backgroundSize: "10px 10px",
              maskImage: "radial-gradient(circle at 80% 20%, black 15%, transparent 72%)",
              WebkitMaskImage: "radial-gradient(circle at 80% 20%, black 15%, transparent 72%)",
            }}
          />

          {/* Sweeping Translucent Frutiger Aero Wave Ribbons (Bottom) */}
          <svg
            viewBox="0 0 1000 180"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 h-32 w-full opacity-75"
          >
            <defs>
              <linearGradient id="aeroWave1" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.68" />
                <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.52" />
              </linearGradient>
              <linearGradient id="aeroWave2" x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
                <stop offset="55%" stopColor="#bae6fd" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0.48" />
              </linearGradient>
            </defs>
            <path
              d="M0 98 C 220 20, 440 165, 690 78 C 825 32, 920 55, 1000 92 L 1000 180 L 0 180 Z"
              fill="url(#aeroWave1)"
            />
            <path
              d="M0 124 C 280 170, 520 42, 790 112 C 890 138, 955 120, 1000 104 L 1000 180 L 0 180 Z"
              fill="url(#aeroWave2)"
            />
            <path
              d="M0 118 C 260 56, 510 156, 760 88 C 875 56, 945 72, 1000 96"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.85"
              strokeWidth="2.2"
            />
          </svg>

          {/* Drifting Glossy Soap Bubbles */}
          <div className="animate-bubble-slow absolute top-16 left-5 h-16 w-16 rounded-full border border-white/85 bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.92),rgba(186,230,253,0.22)_58%,rgba(110,231,183,0.28)_100%)] shadow-[inset_0_2px_6px_rgba(255,255,255,0.95)]" />
          <div className="animate-bubble-mid absolute right-10 bottom-16 h-24 w-24 rounded-full border border-white/85 bg-[radial-gradient(circle_at_32%_26%,rgba(255,255,255,0.92),rgba(125,211,252,0.2)_60%,rgba(167,243,208,0.26)_100%)] shadow-[inset_0_2px_8px_rgba(255,255,255,0.95)]" />
          <div className="animate-bubble-slow absolute top-44 right-6 h-9 w-9 rounded-full border border-white/85 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.95),rgba(186,230,253,0.18)_65%,transparent)]" />

          {/* Vertical Rotated Retro-Futurist Side Typography */}
          <div className="absolute top-1/2 right-1.5 hidden -translate-y-1/2 rotate-90 font-mono text-[9px] font-medium tracking-[0.26em] text-sky-900/38 uppercase select-none lg:block">
            {edition === "admin"
              ? "OWNER CLEARANCE LV.99 · DO NOT LEAK ENV"
              : "INTERNET IS A PARALLEL BEDROOM · ZERO GRAVITY"}
          </div>
        </div>

        {/* === 1. GLOSSY Y2K TOP BAR + OVERLAPPING PLASTIC TABS === */}
        <div className="aero-window-header relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Glossy 3D Aero Jewel Orb */}
            <span
              className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/90 shadow-sm ${
                edition === "admin"
                  ? "bg-gradient-to-b from-lime-300 via-emerald-400 to-teal-500"
                  : "bg-gradient-to-b from-sky-200 via-sky-400 to-cyan-500"
              }`}
            >
              <span className="h-1.5 w-2.5 -translate-y-1 rounded-full bg-white/75" />
            </span>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-mono text-xs font-semibold tracking-wider text-sky-950 uppercase sm:text-[13px]">
                  {edition === "admin"
                    ? "SUGARFREE OS // OWNER_CONSOLE.HLP"
                    : "SUGARFREE OS // DAYDREAM_GUIDE.HLP"}
                </h2>
                <span
                  className={`hidden shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold sm:inline-block ${
                    edition === "admin"
                      ? "border-emerald-300 bg-emerald-100/80 text-emerald-900"
                      : "border-sky-300/80 bg-white/75 text-sky-900"
                  }`}
                >
                  {edition === "admin" ? "LV.99 ADMIN" : "OFF-GRID GUEST"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Glossy Chapter Pill Switcher Right in Chrome */}
            <div className="hidden items-center gap-1 rounded-xl border border-white/80 bg-white/35 p-0.5 sm:flex">
              {tabs.map((tab, idx) => {
                const active = idx === spreadIdx;
                return (
                  <button
                    key={tab.num}
                    type="button"
                    onClick={() => {
                      setSpreadIdx(idx);
                      setMissionHint(null);
                    }}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] transition-all ${
                      active
                        ? edition === "admin"
                          ? "bg-gradient-to-b from-emerald-400 to-teal-500 font-semibold text-white shadow-[0_3px_10px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.6)]"
                          : "bg-gradient-to-b from-sky-400 to-cyan-500 font-semibold text-white shadow-[0_3px_10px_rgba(14,165,233,0.35),inset_0_1px_0_rgba(255,255,255,0.6)]"
                        : "font-medium text-sky-900/75 hover:bg-white/65"
                    }`}
                  >
                    {tab.num}.{tab.label}
                  </button>
                );
              })}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setAdminPreviewGuest((prev) => !prev);
                  setSpreadIdx(0);
                  setDialogReply(null);
                  setCertificate(null);
                }}
                className="cursor-pointer rounded-lg border border-white/85 bg-white/60 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-950 transition-all hover:bg-white active:scale-95"
              >
                {adminPreviewGuest ? "← 관리자" : "구경시점"}
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close manual"
              className="flex h-7 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/85 bg-white/45 text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/90 hover:text-white active:scale-95"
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
          </div>
        </div>

        {/* Mobile-only Compact Tab Strip */}
        <div className="relative z-10 flex shrink-0 gap-1 overflow-x-auto border-b border-white/65 bg-white/30 px-3 py-1.5 sm:hidden">
          {tabs.map((tab, idx) => (
            <button
              key={tab.num}
              type="button"
              onClick={() => setSpreadIdx(idx)}
              className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] ${
                idx === spreadIdx
                  ? "bg-sky-500 font-semibold text-white"
                  : "bg-white/50 text-sky-900"
              }`}
            >
              {tab.num}.{tab.label}
            </button>
          ))}
        </div>

        {/* === 2. MAIN ART-ZINE POSTER STAGE === */}
        <div
          ref={bodyRef}
          className="aero-scroll relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8 sm:py-6"
        >
          {/* =================================================================
              SPREAD 01 — DREAMCORE OS WARNING DIALOG + RETRO-FUTURIST POSTER
             ================================================================= */}
          {spreadIdx === 0 && (
            <div className="animate-fade-soft mx-auto flex max-w-[840px] flex-col gap-3.5">
              {/* Giant Retro-Futurist Magazine Headline (Breaking out of SaaS boxiness!) */}
              <div className="relative pt-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/65 px-3 py-0.5 font-mono text-[10px] font-semibold tracking-widest text-sky-900 uppercase shadow-xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {edition === "admin"
                      ? "BROADCASTING FROM LOCALHOST // LV.99"
                      : "SECRET POCKET OF THE INTERNET // 0.00g SUGAR"}
                  </span>
                  <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/60">
                    {edition === "admin"
                      ? "running on sparkling water"
                      : "daydream OS 2.0 · noindex active"}
                  </span>
                </div>

                <h3 className="mt-2 font-display text-[32px] leading-[1.02] font-normal tracking-tight text-sky-950 drop-shadow-[0_2px_10px_rgba(255,255,255,0.95)] sm:text-[43px]">
                  {edition === "admin" ? (
                    <>
                      THE GLASS IS YOURS{" "}
                      <span className="bg-gradient-to-r from-emerald-600 via-cyan-600 to-sky-600 bg-clip-text italic text-transparent">
                        TO BREAK.
                      </span>
                    </>
                  ) : (
                    <>
                      CAN A GLASSHOUSE BECOME{" "}
                      <span className="bg-gradient-to-r from-sky-600 via-cyan-500 to-emerald-500 bg-clip-text italic text-transparent">
                        YOUR HIDEOUT?
                      </span>
                    </>
                  )}
                </h3>
                <p className="mt-2 text-xs font-normal text-sky-900/80 sm:text-sm">
                  {edition === "admin"
                    ? "겉은 달콤하고 소스 코드는 꽤 수상한 개인 서버 — 지금 모든 스위치가 당신 손에 있습니다."
                    : "원래 찾으면 안 되는 곳인데, 결국 와버렸네. 신발이랑 현실은 문 앞에 벗어두고 와."}
                </p>
              </div>

              {/* Centerpiece: Floating Classic Glossy OS Warning Dialog + Overlapping Speech Bubble */}
              <div className="relative mx-auto w-full max-w-[660px] pt-1 pb-2">
                {/* Floating Pointer Arrow Above Dialog (Liminal/Dreamcore Homage, Pure Aqua Glass) */}
                <div className="mb-2 flex justify-center" aria-hidden="true">
                  <svg viewBox="0 0 36 38" fill="none" className="h-9 w-9 drop-shadow-[0_6px_12px_rgba(14,165,233,0.35)]">
                    <defs>
                      <linearGradient id="dreamArrow" x1="18" y1="2" x2="18" y2="36" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#7dd3fc" />
                        <stop offset="100%" stopColor={edition === "admin" ? "#10b981" : "#0284c7"} />
                      </linearGradient>
                    </defs>
                    <path
                      d="M12 3H24V20H32L18 35L4 20H12V3Z"
                      fill="url(#dreamArrow)"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                {/* Classic 2004 Glossy Aqua-Blue Warning Window */}
                <div className="overflow-hidden rounded-[14px] border-2 border-sky-500/75 bg-white/88 shadow-[0_22px_50px_-14px_rgba(2,132,199,0.38),inset_0_1px_0_rgba(255,255,255,1)]">
                  {/* Glossy Blue/Emerald OS Title Bar */}
                  <div
                    className={`flex items-center justify-between px-3.5 py-2 text-white ${
                      edition === "admin"
                        ? "bg-gradient-to-b from-emerald-400 via-teal-500 to-emerald-600"
                        : "bg-gradient-to-b from-sky-400 via-sky-500 to-cyan-600"
                    }`}
                  >
                    <span className="font-mono text-xs font-bold tracking-wide drop-shadow-xs">
                      {edition === "admin" ? "System Override!" : "Warning!"}
                    </span>
                    <span className="flex h-5 w-5 items-center justify-center rounded-[5px] border border-white/75 bg-white/20 font-mono text-[11px] font-bold">
                      ?
                    </span>
                  </div>

                  {/* Dialog Body — Surreal "이게 소개인가...?" Voice */}
                  <div className="px-5 py-5 text-center sm:px-7">
                    <p
                      className={`font-display text-2xl font-normal sm:text-[28px] ${
                        edition === "admin" ? "text-emerald-800" : "text-sky-700"
                      }`}
                    >
                      {edition === "admin"
                        ? "이 유리온실의 모든 잠금을 해제하시겠습니까?"
                        : "이 백일몽에 입장하시겠습니까?"}
                    </p>
                    <p className="mx-auto mt-2.5 max-w-[500px] text-[13px] leading-relaxed font-normal text-sky-950/85">
                      {edition === "admin"
                        ? "영화·독서·음식 아카이브 편집과 삭제, 캘린더 비공개(Private) 일정, 방명록 청소 권한이 활성화되었습니다. 4a단계 진짜 로그인 연결 전까지는 이 문을 로컬에서만 열어두세요."
                        : "당분은 0g이지만 약간의 집착과 반짝이는 잡동사니가 실온 보관되어 있습니다. 알고리즘한테 여기 왔다고 말하지 않는 조건으로, 유리 너머의 모든 기록을 무료 개방합니다."}
                    </p>

                    {/* 3 Interactive Classic Bevel OS Buttons */}
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          edition === "admin"
                            ? setSpreadIdx(2)
                            : setDialogReply(
                                "입장 승인 완료 · 픽셀에 수분 공급 중. 위쪽 02.ESCAPE 탭에서 도피 경로를 골라보세요.",
                              )
                        }
                        className="min-w-[104px] cursor-pointer rounded-md border border-sky-400/80 bg-gradient-to-b from-white via-sky-50 to-sky-100/90 px-4 py-1.5 font-mono text-xs font-semibold text-sky-950 shadow-[inset_0_1px_0_#fff,0_2px_6px_rgba(14,165,233,0.18)] transition-all hover:border-sky-500 hover:from-sky-50 hover:to-sky-200/80 active:translate-y-[1px]"
                      >
                        {edition === "admin" ? "용량부터 확인" : "Yes (입장)"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          edition === "admin"
                            ? jumpTo(onEnterHouse)
                            : setDialogReply(
                                "거절이 거부되었습니다. 이미 투명한 유리창 안쪽에 서 계십니다.",
                              )
                        }
                        className="min-w-[104px] cursor-pointer rounded-md border border-sky-300/75 bg-gradient-to-b from-white to-slate-100/90 px-4 py-1.5 font-mono text-xs font-medium text-sky-900 shadow-[inset_0_1px_0_#fff] transition-all hover:bg-white active:translate-y-[1px]"
                      >
                        {edition === "admin" ? "3D 빌라 이동" : "No (나가기)"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = ignoreCount + 1;
                          setIgnoreCount(next);
                          setDialogReply(
                            edition === "admin"
                              ? "무시하셔도 되지만, 월 1회 Export JSON 백업만큼은 무시하지 마세요."
                              : next === 1
                                ? "Ignore를 눌렀지만 설명서는 계속 떠 있습니다. 호기심으로 다뤄주세요."
                                : `Ignore ×${next} · 사실 이 버튼은 그냥 누르는 맛이 좋으라고 만들어뒀습니다.`,
                          );
                        }}
                        className="min-w-[104px] cursor-pointer rounded-md border border-slate-300/80 bg-gradient-to-b from-slate-50 to-slate-100/90 px-4 py-1.5 font-mono text-xs font-light text-slate-600 shadow-[inset_0_1px_0_#fff] transition-all hover:text-sky-900 active:translate-y-[1px]"
                      >
                        Ignore
                      </button>
                    </div>
                  </div>
                </div>

                {/* Overlapping Floating Glossy Notification Speech Bubble */}
                <div className="mt-3 flex justify-end sm:-mt-3 sm:pr-2">
                  <div className="relative max-w-[440px] rounded-2xl border border-white/95 bg-gradient-to-b from-white/94 via-sky-50/88 to-emerald-50/82 px-4 py-2.5 shadow-[0_12px_28px_-8px_rgba(14,116,144,0.28),inset_0_1px_1px_rgba(255,255,255,1)]">
                    <span className="absolute -top-2.5 left-4 rounded-full border border-white bg-gradient-to-r from-sky-400 to-cyan-500 px-2 py-0.5 font-mono text-[9px] font-bold text-white shadow-xs">
                      1 message
                    </span>
                    <p className="pt-1 text-xs font-medium text-sky-950">
                      {dialogReply ??
                        (edition === "admin"
                          ? "캘린더 기본값은 Private로 잠겼습니다. 안심하고 메모하세요."
                          : "유리를 두드리지 마세요. 대신 안쪽 구경은 와이파이 터지는 동안 무제한.")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Tiny Retro-Futurist Fine-Print Spec Footer */}
              <div className="border-t border-white/75 pt-2.5 text-center font-mono text-[9.5px] leading-relaxed tracking-wider text-sky-900/62 uppercase">
                MADE OF GLASS, LIGHT, AND MILD OBSESSION · ARCHIVED: {totalLogs} LOGS · SEARCH
                ENGINE: BLOCKED · TOUCH NOTHING, LOOK AT EVERYTHING (EXCEPT THE BLUE APPLE)
              </div>
            </div>
          )}

          {/* =================================================================
              SPREAD 02 — "CHOOSE YOUR ESCAPE ROUTE." (3-WIRE RETRO AD POSTER)
             ================================================================= */}
          {spreadIdx === 1 && (
            <div className="animate-fade-soft mx-auto flex max-w-[840px] flex-col gap-4">
              {/* Top Retro Poster Header + Curving Signal Wires SVG */}
              <div className="text-center">
                <p className="font-mono text-[10px] font-semibold tracking-[0.22em] text-sky-800/75 uppercase">
                  {edition === "admin"
                    ? "FLOOR INVENTORY // 3 OF 9 ACTIVE"
                    : "PARALLEL BEDROOM NAVIGATION"}
                </p>
                <h3 className="mt-1 font-display text-[32px] leading-none font-normal tracking-tight text-sky-950 sm:text-[44px]">
                  CHOOSE YOUR ESCAPE ROUTE.
                </h3>
                <p className="mt-1.5 text-xs font-light text-sky-900/78">
                  {edition === "admin"
                    ? "각 경로를 눌러 저장 키와 현재 보관 건수를 확인하세요."
                    : "어느 주파수로 도망치시겠습니까? 아래 유리 포드를 눌러 내부를 엿보세요."}
                </p>

                {/* Thin Sweeping Retro Signal Cables SVG */}
                <svg
                  viewBox="0 0 600 46"
                  fill="none"
                  className="mx-auto mt-1 h-10 w-full max-w-[560px]"
                  aria-hidden="true"
                >
                  <circle cx="300" cy="6" r="4.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
                  <path
                    d="M300 10 C 300 28, 100 14, 100 44"
                    stroke={selectedRoute === "cinema" ? "#0284c7" : "#0c4a6e"}
                    strokeOpacity={selectedRoute === "cinema" ? "0.85" : "0.28"}
                    strokeWidth={selectedRoute === "cinema" ? "2" : "1.2"}
                  />
                  <path
                    d="M300 10 L 300 44"
                    stroke={selectedRoute === "reading" ? "#059669" : "#0c4a6e"}
                    strokeOpacity={selectedRoute === "reading" ? "0.85" : "0.28"}
                    strokeWidth={selectedRoute === "reading" ? "2" : "1.2"}
                  />
                  <path
                    d="M300 10 C 300 28, 500 14, 500 44"
                    stroke={selectedRoute === "dining" ? "#0891b2" : "#0c4a6e"}
                    strokeOpacity={selectedRoute === "dining" ? "0.85" : "0.28"}
                    strokeWidth={selectedRoute === "dining" ? "2" : "1.2"}
                  />
                </svg>
              </div>

              {/* 3 Interactive Escape Route Glass Pods */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(["cinema", "reading", "dining"] as const).map((key) => {
                  const item = routeMap[key];
                  const active = selectedRoute === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedRoute(key)}
                      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[16px] border p-4 text-left transition-all active:scale-[0.98] ${
                        active
                          ? "border-sky-400 bg-gradient-to-b from-white/95 via-sky-50/88 to-emerald-50/78 shadow-[0_16px_32px_-12px_rgba(14,165,233,0.38)]"
                          : "border-white/85 bg-white/52 hover:bg-white/78"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9px] font-bold tracking-widest text-sky-700">
                          {item.code}
                        </span>
                        <span className="rounded-full border border-white bg-white/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-950">
                          {item.count}
                        </span>
                      </div>
                      <div className="mt-3">
                        <p className="font-display text-xl text-sky-950">{item.en}</p>
                        <p className="text-xs font-semibold text-sky-900">{item.ko}</p>
                        <p className="mt-0.5 font-mono text-[9.5px] font-light text-sky-900/60">
                          {item.zone}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mysterious 4th Callout Strip ("?????" Dreamcore Pointer) */}
              <button
                type="button"
                onClick={() => setSelectedRoute("mystery")}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-2.5 text-left transition-all ${
                  selectedRoute === "mystery"
                    ? "border-emerald-400 bg-emerald-50/80 shadow-xs"
                    : "border-sky-900/25 bg-white/40 hover:bg-white/68"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md bg-sky-950 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-100">
                    ?????
                  </span>
                  <span className="text-xs font-medium text-sky-950">
                    안개 속에 숨겨진 나머지 6개 방 & 3D 유리 빌라 본체 보기
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-sky-800">TAP ↘</span>
              </button>

              {/* Editorial Inspector Box for Selected Route */}
              <div className="flex flex-col justify-between gap-4 rounded-[16px] border border-white/90 bg-white/75 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,1)] sm:flex-row sm:items-center sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold text-sky-700">
                      {currentRoute.zone}
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/50">·</span>
                    <span className="font-mono text-[10px] text-sky-900/70">
                      {edition === "admin" ? currentRoute.keyName : currentRoute.count}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed font-normal text-sky-950">
                    {edition === "admin" ? currentRoute.adminText : currentRoute.guestText}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => jumpTo(onEnterHouse)}
                  className="aero-aqua-btn shrink-0 cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.03] active:scale-95"
                >
                  <span className="relative z-10">빌라 구역으로 워프 →</span>
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              SPREAD 03 — GUEST: DREAM-COLLAGE CALLOUTS / ADMIN: LIVE STORAGE CONSOLE
             ================================================================= */}
          {spreadIdx === 2 && edition === "guest" && (
            <div className="animate-fade-soft mx-auto flex max-w-[840px] flex-col gap-4">
              {/* Layered Y2K Collage Canvas (Breaking free of flat card grids!) */}
              <div className="relative overflow-hidden rounded-[20px] border border-white/90 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.88),rgba(186,230,253,0.42)_55%,rgba(167,243,208,0.34)_100%)] p-5 shadow-[0_18px_40px_-14px_rgba(14,116,144,0.22),inset_0_1px_1px_rgba(255,255,255,1)] sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold tracking-widest text-sky-900/70 uppercase">
                    INTERACTIVE OBJECT CALLOUTS · CLICK ANY FLOATING OBJECT
                  </span>
                  <span className="font-mono text-[10px] text-sky-800/65">4 SIGNALS</span>
                </div>

                {/* 4 Asymmetric Floating Glossy Object Nodes */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Node 1: Metallic Mini-Player ("what are you listening to now?") */}
                  <button
                    type="button"
                    onClick={() => setActiveCallout("music")}
                    className={`group relative flex cursor-pointer items-center gap-3.5 rounded-[18px] border p-4 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
                      activeCallout === "music"
                        ? "border-sky-400 bg-white/90 shadow-[0_14px_28px_-10px_rgba(14,165,233,0.35)]"
                        : "border-white/85 bg-white/58 hover:bg-white/80"
                    }`}
                  >
                    {/* Mini Y2K Metallic MP3 Player Vector */}
                    <div className="flex h-14 w-20 shrink-0 items-center justify-between rounded-xl border border-white bg-gradient-to-b from-slate-100 via-white to-sky-100 px-2 shadow-[inset_0_1px_2px_#fff,0_6px_14px_rgba(14,116,144,0.18)]">
                      <div className="h-9 w-9 rounded-md border border-sky-200 bg-gradient-to-br from-sky-100 to-cyan-200/80 p-1">
                        <div className="flex h-full items-end justify-center gap-0.5">
                          <span className="h-2.5 w-1 rounded-full bg-sky-600" />
                          <span className="h-5 w-1 rounded-full bg-cyan-500" />
                          <span className="h-3.5 w-1 rounded-full bg-emerald-500" />
                        </div>
                      </div>
                      <div className="flex h-7 w-7 items-center justify-center rounded-full border border-sky-200/80 bg-white shadow-inner">
                        <div className="h-2.5 w-2.5 rounded-full bg-sky-200" />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] italic text-sky-700">
                        what are you listening to now?
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-sky-950">
                        우측 6곡 음악 플레이어
                      </p>
                      <p className="font-mono text-[10px] font-light text-sky-900/60">
                        ▶ 방을 옮겨도 끊기지 않음
                      </p>
                    </div>
                  </button>

                  {/* Node 2: Tilted Glossy Wallpaper Window ("×") */}
                  <button
                    type="button"
                    onClick={() => setActiveCallout("wipe")}
                    className={`group relative flex cursor-pointer items-center gap-3.5 rounded-[18px] border p-4 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98] sm:translate-y-2 ${
                      activeCallout === "wipe"
                        ? "border-sky-400 bg-white/90 shadow-[0_14px_28px_-10px_rgba(14,165,233,0.35)]"
                        : "border-white/85 bg-white/58 hover:bg-white/80"
                    }`}
                  >
                    <div className="flex h-14 w-14 shrink-0 flex-col overflow-hidden rounded-xl border border-sky-300/80 bg-white/85 shadow-sm">
                      <div className="flex h-4 items-center justify-end bg-gradient-to-r from-sky-400 to-cyan-400 px-1.5 text-[9px] font-bold text-white">
                        ×
                      </div>
                      <div className="flex flex-1 items-center justify-center bg-gradient-to-b from-sky-50 to-emerald-50 font-mono text-[9px] text-sky-800">
                        SKY
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] italic text-sky-700">
                        free yourself from all widgets
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-sky-950">
                        상단 우측 × 월페이퍼 모드
                      </p>
                      <p className="font-mono text-[10px] font-light text-sky-900/60">
                        ✦ 창을 전부 투명하게 접기
                      </p>
                    </div>
                  </button>

                  {/* Node 3: Floating Blue Glass Apple inside Soap Bubble */}
                  <button
                    type="button"
                    onClick={() => setActiveCallout("apple")}
                    className={`group relative flex cursor-pointer items-center gap-3.5 rounded-[18px] border p-4 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
                      activeCallout === "apple"
                        ? "border-emerald-400 bg-white/90 shadow-[0_14px_28px_-10px_rgba(16,185,129,0.32)]"
                        : "border-white/85 bg-white/58 hover:bg-white/80"
                    }`}
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.95),rgba(186,230,253,0.45))] shadow-[0_8px_18px_rgba(14,165,233,0.22)]">
                      <Image
                        src="/images/guestbook-apple-blue.png"
                        alt="Guestbook Apple"
                        width={36}
                        height={44}
                        className="h-10 w-auto object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] italic text-emerald-700">
                        leave a tiny signal here
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-sky-950">
                        파란 유리 사과 방명록
                      </p>
                      <p className="font-mono text-[10px] font-light text-sky-900/60">
                        ✦ 가입 없이 즉시 게시 · 답글 가능
                      </p>
                    </div>
                  </button>

                  {/* Node 4: Pixel "?" Mystery Lock */}
                  <button
                    type="button"
                    onClick={() => setActiveCallout("lock")}
                    className={`group relative flex cursor-pointer items-center gap-3.5 rounded-[18px] border p-4 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98] sm:translate-y-2 ${
                      activeCallout === "lock"
                        ? "border-sky-400 bg-white/90 shadow-[0_14px_28px_-10px_rgba(14,165,233,0.35)]"
                        : "border-white/85 bg-white/58 hover:bg-white/80"
                    }`}
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white bg-gradient-to-br from-sky-100 via-white to-lime-100 font-mono text-2xl font-bold text-sky-700 shadow-sm">
                      ?
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] italic text-sky-700">
                        touch nothing, look at everything
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-sky-950">
                        왜 수정 버튼이 없나요?
                      </p>
                      <p className="font-mono text-[10px] font-light text-sky-900/60">
                        🔒 상단 자물쇠는 주인장 전용
                      </p>
                    </div>
                  </button>
                </div>

                {/* Live Glowing Callout Readout Bar */}
                <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-white/95 bg-white/82 px-4 py-3.5 shadow-[inset_0_1px_0_#fff] sm:flex-row sm:items-center">
                  <p className="text-xs leading-relaxed font-normal text-sky-950">
                    {activeCallout === "music" &&
                      "우측 하단 Music 위젯에서 재생을 누르시면 6곡 플레이리스트가 흐릅니다. 팝업을 열어 곡을 고르거나 시크바를 움직일 수 있어요."}
                    {activeCallout === "wipe" &&
                      "화면이 복잡해 보일 때 상단 우측 × 버튼을 눌러보세요. 모든 창이 잠깐 증발하고 오직 배경과 상하단 유리 바만 남습니다."}
                    {activeCallout === "apple" &&
                      "좌측 파란 유리 사과를 누르면 방명록이 열립니다. 승인 대기 없이 바로 올라가니, 여기 다녀갔다는 흔적을 한 줄 남겨주세요!"}
                    {activeCallout === "lock" &&
                      "구경 모드에서는 열람·검색·필터·방명록 작성만 가능합니다. 상단 자물쇠 뒤편의 편집·삭제·비공개 일정은 주인장 전용 구역입니다."}
                  </p>
                  {activeCallout === "apple" && (
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenGuestbook)}
                      className="aero-aqua-btn shrink-0 cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <span className="relative z-10">방명록 열기 →</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-center font-display text-lg italic text-sky-900/78 drop-shadow-[0_1px_8px_rgba(255,255,255,0.95)]">
                All the shiny things are behind the glass.
              </p>
            </div>
          )}

          {/* ADMIN SPREAD 03 — LIVE STORAGE & BACKUP TELEMETRY (Preserved & Upgraded!) */}
          {spreadIdx === 2 && edition === "admin" && (
            <div className="animate-fade-soft mx-auto max-w-[840px] space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] font-semibold tracking-widest text-emerald-800/75 uppercase">
                    LOCALHOST STORAGE & SAFETY TELEMETRY
                  </p>
                  <h3 className="mt-0.5 font-display text-3xl text-sky-950">
                    실시간 용량 · 백업 관제판
                  </h3>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 font-mono text-[10px] font-semibold ${storageHealth.tone}`}
                >
                  {storageHealth.label} · {storageInfo.usedKb} KB / 5,000 KB
                </span>
              </div>

              {/* Glossy Storage Gauge */}
              <div className="rounded-[18px] border border-white/90 bg-white/70 p-4 shadow-[0_14px_30px_-14px_rgba(14,165,233,0.22),inset_0_1px_0_#fff] sm:p-5">
                <div className="flex items-center justify-between font-mono text-[11px] text-sky-900/75">
                  <span>BROWSER STORAGE FOOTPRINT (UTF-16 EST.)</span>
                  <span className="font-semibold text-sky-950">{Math.round(storagePercent)}%</span>
                </div>
                <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full border border-white bg-sky-100/70 p-0.5 shadow-inner">
                  <div
                    style={{ width: `${storagePercent}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]"
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4">
                  {storageInfo.perKey.map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-white/85 bg-white/65 px-3 py-2"
                    >
                      <p className="truncate text-sky-900/60">{item.key}</p>
                      <p className="mt-0.5 text-xs font-semibold text-sky-950">{item.kb} KB</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Safeguard Chips */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  "쓰기 실패 롤백 · 안전 Merge 복구",
                  "이미지 EXIF 제거 · 1MB · SVG 차단",
                  "NOINDEX 검색 차단 · 기본 보안 헤더",
                  "캘린더 PRIVATE · 방명록 즉시공개",
                ].map((label) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/85 bg-white/65 px-3.5 py-2.5 text-xs text-sky-950"
                  >
                    <span>{label}</span>
                    <span className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-800">
                      ON
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-emerald-200/85 bg-gradient-to-r from-emerald-50/85 via-white/80 to-sky-50/80 p-4">
                <div className="text-xs leading-relaxed text-sky-950">
                  <p className="font-semibold">원본 = 내 JSON 파일 (월 1회 맥 + 클라우드 이중 보관)</p>
                  <p className="font-light text-sky-900/80">
                    Import JSON은 기존 기록을 덮어쓰지 않고 ID 기준으로 안전하게 합칩니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => jumpTo(onOpenAdmin)}
                  className="aero-start-btn shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  <span className="relative z-10">JSON 백업 창 열기 →</span>
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              SPREAD 04 — LIVE PULSE & HOLOGRAPHIC PASS (Guest & Admin)
             ================================================================= */}
          {spreadIdx === 3 && (
            <div className="animate-fade-soft mx-auto max-w-[820px] space-y-5">
              {/* Top Glossy Telemetry Counters */}
              <div className="grid grid-cols-3 gap-3 text-center font-mono">
                {[
                  { label: "CINEMA", val: stats.moviesCount, sub: "1F TV" },
                  { label: "READING", val: stats.booksCount, sub: "2F SHELF" },
                  { label: "DINING", val: stats.foodsCount, sub: "1F TABLE" },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-2xl border border-white/90 bg-white/68 py-3 shadow-[inset_0_1px_0_#fff]"
                  >
                    <p className="text-[9px] font-semibold tracking-widest text-sky-800/65">
                      {c.label}
                    </p>
                    <p className="mt-0.5 font-display text-2xl text-sky-950">{c.val}</p>
                    <p className="text-[9px] font-light text-sky-900/50">{c.sub}</p>
                  </div>
                ))}
              </div>

              {/* Mission Signal Board -> Holographic Pass */}
              <div className="rounded-[20px] border border-white/90 bg-white/74 p-5 shadow-[0_18px_40px_-14px_rgba(14,165,233,0.24),inset_0_1px_0_#fff] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-semibold tracking-widest text-sky-700 uppercase">
                      {edition === "admin"
                        ? "MASTER ARCHITECT MILESTONES"
                        : "OFF-GRID RESIDENT VERIFICATION"}
                    </p>
                    <h3 className="mt-0.5 font-display text-2xl text-sky-950 sm:text-3xl">
                      {edition === "admin"
                        ? "빌라 완성 로드맵 · 건축가 인증서"
                        : "투명 홀로그램 입주증 발급기"}
                    </h3>
                  </div>
                  <span className="rounded-full border border-sky-200 bg-sky-50/90 px-3 py-1 font-mono text-[10px] font-bold text-sky-900">
                    {edition === "admin" ? `${adminDoneCount} / 3` : `${guestDoneCount} / 3`}
                  </span>
                </div>

                <div className="mt-4 space-y-2">
                  {(edition === "admin"
                    ? [
                        "STAGE 1 · 내부 아카이브 9종 완성하기 (현재 3/9 · 다음은 My Recipes)",
                        "STAGE 3 · 블렌더 2층 유리 비치 빌라(.glb) & 1인칭 터치 탐험 연결",
                        "STAGE 4 · 4a(Supabase) → 4b(R2) → 4c(Vercel) 1호점 실배포 가동",
                      ]
                    : [
                        "SIGNAL 01 · 우측 플레이어에서 노래를 한 곡 이상 틀어보았다 (혹은 틀 예정이다)",
                        "SIGNAL 02 · 1층 혹은 2층 아카이브 방을 하나 이상 훔쳐보았다",
                        "SIGNAL 03 · 파란 유리 사과 방명록에 생존신고를 남겼다 (혹은 남길 것이다)",
                      ]
                  ).map((label, idx) => {
                    const on =
                      edition === "admin" ? adminMilestones[idx] : guestSignals[idx];
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => {
                          setMissionHint(null);
                          if (edition === "admin") {
                            setAdminMilestones((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            });
                          } else {
                            setGuestSignals((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            });
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-xs transition-all ${
                          on
                            ? "border-emerald-300 bg-gradient-to-r from-white to-emerald-50/85 text-sky-950 shadow-xs"
                            : "border-white/85 bg-white/50 text-sky-900/80 hover:bg-white/80"
                        }`}
                      >
                        <span>{label}</span>
                        <span
                          className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                            on ? "bg-emerald-400" : "bg-sky-900/20"
                          }`}
                        >
                          <span
                            className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                              on ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {edition === "guest" ? (
                  <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                    <input
                      type="text"
                      maxLength={20}
                      value={nicknameDraft}
                      onChange={(e) => setNicknameDraft(e.target.value)}
                      placeholder="입주증에 각인할 닉네임 (선택 · 미입력 시 DREAM VISITOR)"
                      aria-label="Nickname for resident pass"
                      className="h-10 min-w-0 flex-1 rounded-xl border border-sky-200/85 bg-white/85 px-3.5 text-[15px] font-light text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleIssueGuestPass}
                      className="aero-start-btn flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl px-5 text-xs font-bold tracking-wide text-white"
                    >
                      <span className="relative z-10">홀로그램 입주증 발급 ✦</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-sky-900/10 pt-3.5">
                    <span className="font-mono text-[10px] text-sky-900/65">
                      .env 비밀 키 채팅/Git 금지 · 2호점(my-cyworld-chat) 완전 분리
                    </span>
                    <button
                      type="button"
                      onClick={handleIssueArchitectPass}
                      className="aero-start-btn cursor-pointer rounded-xl px-5 py-2 text-xs font-bold text-white"
                    >
                      <span className="relative z-10">건축가 인증서 발급 ✦</span>
                    </button>
                  </div>
                )}

                {missionHint && (
                  <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/85 px-3 py-1.5 text-[11px] text-amber-900">
                    {missionHint}
                  </p>
                )}
              </div>

              <p className="text-center font-mono text-[10px] tracking-wider text-sky-900/58">
                END OF TRANSMISSION — STAY HYDRATED.
              </p>
            </div>
          )}
        </div>

        {/* === 3. BOTTOM PREV / NEXT BAR === */}
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-t border-white/75 bg-white/42 px-4 py-2.5 backdrop-blur-md sm:px-6">
          <button
            type="button"
            disabled={spreadIdx === 0}
            onClick={() => setSpreadIdx((prev) => Math.max(0, prev - 1))}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/90 bg-white/70 px-3 font-mono text-[11px] font-semibold text-sky-950 transition-all hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            ‹ PREV
          </button>

          <div className="flex items-center gap-1.5">
            {tabs.map((t, idx) => (
              <button
                key={t.num}
                type="button"
                aria-label={`Go to spread ${idx + 1}`}
                onClick={() => setSpreadIdx(idx)}
                className={`h-2 cursor-pointer rounded-full transition-all ${
                  idx === spreadIdx
                    ? edition === "admin"
                      ? "w-6 bg-emerald-500"
                      : "w-6 bg-sky-500"
                    : "w-2 bg-sky-900/25 hover:bg-sky-900/45"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={spreadIdx === totalSpreads - 1}
            onClick={() => setSpreadIdx((prev) => Math.min(totalSpreads - 1, prev + 1))}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/90 bg-white/70 px-3 font-mono text-[11px] font-semibold text-sky-950 transition-all hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            NEXT ›
          </button>
        </div>

        {/* === 4. HOLOGRAPHIC ACRYLIC CERTIFICATE POPUP === */}
        {certificate && (
          <div
            className="animate-backdrop-in absolute inset-0 z-30 flex items-center justify-center bg-sky-950/20 p-4 backdrop-blur-[4px]"
            onClick={() => setCertificate(null)}
          >
            <div
              className={`animate-modal-pop relative w-full max-w-[400px] overflow-hidden rounded-[22px] border-2 border-white p-6 shadow-[0_28px_64px_-14px_rgba(14,74,104,0.42),inset_0_2px_2px_#fff] ${
                certificate.kind === "architect"
                  ? "bg-gradient-to-br from-white/95 via-emerald-100/88 to-sky-100/88"
                  : "bg-gradient-to-br from-white/95 via-sky-100/90 to-emerald-100/86"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                aria-hidden="true"
                className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/85 to-transparent"
              />

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="rounded-full border border-white bg-white/80 px-2.5 py-0.5 font-mono text-[9px] font-bold tracking-widest text-sky-900 uppercase">
                    {certificate.kind === "architect"
                      ? "MASTER ARCHITECT PASS"
                      : "OFF-GRID RESIDENT PASS"}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-sky-800">
                    {certificate.serialNo}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/75 shadow-sm">
                    <Image
                      src="/images/guestbook-apple-blue.png"
                      alt="Glass Emblem"
                      width={42}
                      height={52}
                      className="h-11 w-auto object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] tracking-wider text-sky-900/55 uppercase">
                      ISSUED TO
                    </p>
                    <p className="truncate font-display text-2xl text-sky-950">
                      {certificate.holderName}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-relaxed font-normal text-sky-950/90">
                  {certificate.kind === "architect"
                    ? "이 홀로그램 패스는 SUGARFREEHOUSE 2층 유리 비치 빌라의 최고 건축가 권한을 증명합니다. 오늘도 백업과 함께 맑은 로컬호스트 되세요."
                    : "이 홀로그램 패스는 귀하가 백일몽 OS 2.0의 모든 신호를 통과한 정식 무가당 입주민임을 증명합니다. 와이파이가 닿는 날이면 언제든 다시 놀러 오세요."}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/90 bg-white/60 p-2.5 text-center font-mono text-[10px]">
                  <div>
                    <p className="text-[8px] text-sky-900/50">ISSUED</p>
                    <p className="font-semibold text-sky-950">{certificate.issuedAt}</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-sky-900/50">SUGAR</p>
                    <p className="font-semibold text-emerald-700">0.00g</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-sky-900/50">LOGS</p>
                    <p className="font-semibold text-sky-950">{totalLogs}</p>
                  </div>
                </div>

                <div className="mt-4 flex justify-end gap-2">
                  {certificate.kind === "resident" && (
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenGuestbook)}
                      className="cursor-pointer rounded-xl border border-white bg-white/80 px-3 py-1.5 text-xs font-medium text-sky-950 hover:bg-white"
                    >
                      방명록에 인사하기
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCertificate(null)}
                    className="aero-aqua-btn cursor-pointer rounded-xl px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    <span className="relative z-10">소장 완료 ✓</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
