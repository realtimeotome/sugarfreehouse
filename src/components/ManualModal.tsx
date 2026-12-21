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
type VillaZoneId = "cinema" | "reading" | "dining" | "pool" | "fog";
type CollageObjectId = "player" | "sky" | "apple" | "lock";

interface CertificatePopup {
  kind: "resident" | "architect";
  holderName: string;
  serialNo: string;
  issuedAt: string;
}

const GUEST_TABS = [
  { num: "01", code: "LOGOUT?", title: "진입" },
  { num: "02", code: "CUTAWAY", title: "단면도" },
  { num: "03", code: "OBJECTS", title: "사물들" },
  { num: "04", code: "PASS", title: "입주증" },
] as const;

const ADMIN_TABS = [
  { num: "01", code: "LV.99", title: "관제" },
  { num: "02", code: "CUTAWAY", title: "단면도" },
  { num: "03", code: "MEMORY", title: "용량·백업" },
  { num: "04", code: "PASS", title: "건축가" },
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
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Spread 01 interactive floating dialog bubble
  const [bubbleLine, setBubbleLine] = useState<string | null>(null);
  const [pokeCount, setPokeCount] = useState(0);

  // Spread 02 interactive 2F glass villa cutaway zone
  const [selectedZone, setSelectedZone] = useState<VillaZoneId>("cinema");

  // Spread 03 Guest floating objects collage
  const [activeObj, setActiveObj] = useState<CollageObjectId>("player");

  // Spread 04 Live Holographic Collector Pass
  const [guestChecks, setGuestChecks] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [adminChecks, setAdminChecks] = useState<[boolean, boolean, boolean]>([
    true,
    false,
    false,
  ]);
  const [nickname, setNickname] = useState("");
  const [passNotice, setPassNotice] = useState<string | null>(null);
  const [certPopup, setCertPopup] = useState<CertificatePopup | null>(null);

  const tabs = edition === "admin" ? ADMIN_TABS : GUEST_TABS;
  const totalSpreads = tabs.length;
  const totalLogs = stats.moviesCount + stats.booksCount + stats.foodsCount;

  const storageInfo = useMemo(() => measureLocalStorageKb(), []);
  const storagePercent = Math.min(100, Math.max(2, (storageInfo.usedKb / 5000) * 100));
  const memoryBlocks = useMemo(() => {
    // 32 crystal memory cells representing browser 5,000 KB quota
    const filled = Math.min(32, Math.max(1, Math.round((storageInfo.usedKb / 5000) * 32)));
    return Array.from({ length: 32 }, (_, idx) => idx < filled);
  }, [storageInfo.usedKb]);

  const zoneData = useMemo(
    () => ({
      cinema: {
        floor: "1F WEST",
        label: "TV · 영화 기록실",
        en: "MEMORY ARCHIVE",
        metric: `${stats.moviesCount}편`,
        keyName: "sugarfreehouse_movies_v1",
        guestCopy:
          "목록에서는 일부러 포스터를 감춰두었습니다. 제목만 보고 끌리는 걸 눌러야 비로소 유리 케이스와 긴 혼잣말이 열립니다. 재관람 횟수까지 세고 있다는 건 조금 수상하지만, 그게 이 집의 방식입니다.",
        adminCopy:
          "Watched / Watchlist 2탭, 재관람(+1), 즐겨찾기, 영구 무드 태그 편집 가능. 4a단계에서 Supabase movies 테이블로 이관됩니다.",
      },
      dining: {
        floor: "1F EAST",
        label: "TABLE · 먹은 거 & 카페",
        en: "ZERO-CALORIE MENU",
        metric: `${stats.foodsCount}곳`,
        keyName: "sugarfreehouse_foods_v1",
        guestCopy:
          "칼로리는 서버에 기록되지 않지만 사진 비율은 1픽셀도 잘리지 않습니다. 지도 버튼(Open Map ↗)을 누르면 주인장이 실제로 다녀온 골목 좌표로 날아갑니다.",
        adminCopy:
          "Cards ↔ Index 뷰, nofollow 지도 링크 적용 완료. 4a단계에서 동네·정확한 날짜 항목별 비공개 옵션을 추가할 예정입니다.",
      },
      reading: {
        floor: "2F WEST",
        label: "BOOKSHELF · 독서 기록실",
        en: "TRANSLUCENT LIBRARY",
        metric: `${stats.booksCount}권`,
        keyName: "sugarfreehouse_books_v1",
        guestCopy:
          "책이 두꺼울수록 유리 책등도 실제로 두꺼워집니다. 팝업 우측 위 Shelf 스위치를 누르면 서재가 통째로 반투명해집니다. 밑줄 친 문장만 몰래 읽고 도망쳐도 괜찮습니다.",
        adminCopy:
          "Finished / Reading / To Read 3탭, 원클릭 상태 전환, 밑줄 인용구 저장 지원. 4a단계에서 Supabase books 테이블로 이관됩니다.",
      },
      pool: {
        floor: "OUTDOOR",
        label: "POOL · 1인칭 진입 수면",
        en: "SPAWN POINT",
        metric: "3단계 .GLB",
        keyName: "sugarfree-house-v1.glb (R2)",
        guestCopy:
          "원래는 이곳 인피니티 풀의 징검다리 위에서 눈을 뜨게 될 예정입니다. 지금은 임시 워프 버튼으로 집 안의 방들을 미리 드나들 수 있습니다.",
        adminCopy:
          "3단계 Three.js + Blender 단일 .glb(8~15MB) 연결 지점. Draco + Basis(KTX2) 디코더 셀프호스팅 및 팝업 오픈 시 WebGL 일시정지 예정.",
      },
      fog: {
        floor: "1F·2F FOG",
        label: "????? · 해동 중인 구역",
        en: "6 ROOMS + SECRET",
        metric: "6종 대기",
        keyName: "NEXT: My Recipes → 2F SecretPortal",
        guestCopy:
          "주방 레시피, 파우더룸 향수, 작업실 스크랩, 드레스룸 룩북, 그리고 침실의 새벽 꿈 기록까지 — 아직 얇은 안개 속에서 천천히 해동 중입니다.",
        adminCopy:
          "다음 제작은 1F KitchenBar 'My Recipes'! 새 아카이브마다 LOCAL_BACKUP_KEYS 등록 필수. 2F 침실 비밀 포털(2호점 my-cyworld-chat)은 5단계 완전 분리.",
      },
    }),
    [stats.booksCount, stats.foodsCount, stats.moviesCount],
  );

  const activeZone = zoneData[selectedZone];
  const guestCheckedCount = guestChecks.filter(Boolean).length;
  const adminCheckedCount = adminChecks.filter(Boolean).length;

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
    stageRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [spreadIdx, edition]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (certPopup) {
          setCertPopup(null);
          return;
        }
        handleClose();
      } else if (e.key === "ArrowRight" && !certPopup) {
        setSpreadIdx((prev) => Math.min(totalSpreads - 1, prev + 1));
      } else if (e.key === "ArrowLeft" && !certPopup) {
        setSpreadIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [certPopup, handleClose, totalSpreads]);

  const jumpTo = (fn: () => void) => {
    setCertPopup(null);
    onClose();
    fn();
  };

  const issueCertificate = () => {
    if (edition === "guest" && guestCheckedCount < 3) {
      setPassNotice("아래 3개 스위치를 모두 켜야 투명 카드의 서리가 완전히 걷힙니다.");
      return;
    }
    setPassNotice(null);
    setCertPopup(
      edition === "admin"
        ? {
            kind: "architect",
            holderName: "SUGARFREE · OWNER",
            serialNo: "LV99-ARCHITECT",
            issuedAt: formatIssuedDate(),
          }
        : {
            kind: "resident",
            holderName: nickname.trim() || "DREAM VISITOR",
            serialNo: `SFH-${String(totalLogs + 101).padStart(4, "0")}`,
            issuedAt: formatIssuedDate(),
          },
    );
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-950/16 p-2.5 backdrop-blur-[5px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={edition === "admin" ? "SUGARFREE OS Owner Manual" : "SUGARFREE OS Manual"}
    >
      {/* === MASTER FRUTIGER AERO HYPER-ZINE FRAME === */}
      <div
        className={`relative flex h-[90dvh] w-full max-w-[1000px] flex-col overflow-hidden rounded-[24px] border border-white/95 bg-[linear-gradient(155deg,rgba(232,248,255,0.82)_0%,rgba(255,255,255,0.68)_46%,rgba(218,252,240,0.74)_100%)] break-keep shadow-[0_34px_90px_-18px_rgba(12,74,110,0.36),0_0_0_1px_rgba(255,255,255,0.75),inset_0_2px_2px_rgba(255,255,255,1)] backdrop-blur-[18px] ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* === PRINT & FRUTIGER AERO ART BACKGROUND LAYER === */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {/* Top-right Sky Halftone Screen */}
          <div
            className="absolute -top-6 -right-6 h-80 w-96 opacity-45"
            style={{
              backgroundImage:
                "radial-gradient(rgba(14, 165, 233, 0.34) 1.5px, transparent 1.5px)",
              backgroundSize: "9px 9px",
              maskImage: "radial-gradient(circle at 82% 18%, black 12%, transparent 72%)",
              WebkitMaskImage: "radial-gradient(circle at 82% 18%, black 12%, transparent 72%)",
            }}
          />

          {/* Bottom-left Aqua Halftone Accent */}
          <div
            className="absolute -bottom-8 -left-8 h-64 w-72 opacity-30"
            style={{
              backgroundImage:
                "radial-gradient(rgba(16, 185, 129, 0.36) 1.4px, transparent 1.4px)",
              backgroundSize: "10px 10px",
              maskImage: "radial-gradient(circle at 18% 82%, black 10%, transparent 70%)",
              WebkitMaskImage: "radial-gradient(circle at 18% 82%, black 10%, transparent 70%)",
            }}
          />

          {/* Luminous Sweeping Frutiger Aero Wave Ribbons */}
          <svg
            viewBox="0 0 1000 220"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 h-40 w-full opacity-80"
          >
            <defs>
              <linearGradient id="zineWaveA" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
                <stop offset="48%" stopColor="#7dd3fc" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.45" />
              </linearGradient>
              <linearGradient id="zineWaveB" x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.86" />
                <stop offset="52%" stopColor="#bae6fd" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0.42" />
              </linearGradient>
            </defs>
            <path
              d="M0 135 C 210 38, 430 198, 695 96 C 835 42, 925 66, 1000 106 L 1000 220 L 0 220 Z"
              fill="url(#zineWaveA)"
            />
            <path
              d="M0 162 C 290 205, 535 66, 800 136 C 900 162, 960 144, 1000 124 L 1000 220 L 0 220 Z"
              fill="url(#zineWaveB)"
            />
            <path
              d="M0 152 C 260 76, 515 182, 770 106 C 885 72, 948 88, 1000 112"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeOpacity="0.9"
            />
          </svg>

          {/* Floating Glossy Soap Bubbles with Specular Crescents */}
          <div className="animate-bubble-slow absolute top-14 left-6 h-14 w-14 rounded-full border border-white/90 bg-[radial-gradient(circle_at_28%_26%,rgba(255,255,255,0.95),rgba(186,230,253,0.22)_58%,rgba(110,231,183,0.26)_100%)] shadow-[inset_0_2px_6px_rgba(255,255,255,1)]" />
          <div className="animate-bubble-mid absolute right-8 bottom-14 h-20 w-20 rounded-full border border-white/90 bg-[radial-gradient(circle_at_30%_26%,rgba(255,255,255,0.95),rgba(125,211,252,0.22)_60%,rgba(167,243,208,0.26)_100%)] shadow-[inset_0_2px_8px_rgba(255,255,255,1)]" />
          <div className="animate-bubble-slow absolute top-36 right-12 h-7 w-7 rounded-full border border-white/90 bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.95),rgba(186,230,253,0.2)_65%,transparent)]" />

          {/* Four-corner Print Registration Crosshairs */}
          <span className="absolute top-14 left-3 font-mono text-[10px] text-sky-900/30">+</span>
          <span className="absolute top-14 right-3 font-mono text-[10px] text-sky-900/30">+</span>
          <span className="absolute bottom-12 left-3 font-mono text-[10px] text-sky-900/30">+</span>
          <span className="absolute right-3 bottom-12 font-mono text-[10px] text-sky-900/30">+</span>

          {/* Vertical Edge Broadcast Text */}
          <div className="absolute top-1/2 right-1 hidden -translate-y-1/2 rotate-90 font-mono text-[8.5px] font-medium tracking-[0.28em] text-sky-900/35 uppercase select-none lg:block">
            {edition === "admin"
              ? "LOCALHOST OWNER CONSOLE // CLEARANCE LV.99"
              : "BROADCASTING LIVE FROM A PARALLEL BEDROOM // 0.00G"}
          </div>
        </div>

        {/* === 1. LIQUID AQUA TOP CHROME BAR === */}
        <div className="aero-window-header relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* 3D Liquid Aqua Orb */}
            <span
              className={`aero-liquid-pill flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white shadow-sm ${
                edition === "admin"
                  ? "bg-gradient-to-b from-lime-300 via-emerald-400 to-teal-500"
                  : "bg-gradient-to-b from-sky-200 via-sky-400 to-cyan-500"
              }`}
            />
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate font-mono text-xs font-semibold tracking-wider text-sky-950 uppercase">
                {edition === "admin" ? "SFH // OWNER_LV99.HLP" : "SFH // GLASSHOUSE.HLP"}
              </h2>
              <span
                className={`hidden shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider sm:inline-block ${
                  edition === "admin"
                    ? "border-emerald-300 bg-emerald-100/80 text-emerald-900"
                    : "border-sky-300/80 bg-white/80 text-sky-900"
                }`}
              >
                {edition === "admin" ? "ADMIN MODE" : "GUEST MODE"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Glossy Liquid Aqua Chapter Pills */}
            <div className="hidden items-center gap-1 rounded-full border border-white/90 bg-white/45 p-0.5 shadow-inner sm:flex">
              {tabs.map((tab, idx) => {
                const active = idx === spreadIdx;
                return (
                  <button
                    key={tab.num}
                    type="button"
                    onClick={() => {
                      setSpreadIdx(idx);
                      setPassNotice(null);
                    }}
                    className={`aero-liquid-pill cursor-pointer rounded-full px-3 py-1 font-mono text-[10px] transition-all ${
                      active
                        ? edition === "admin"
                          ? "bg-gradient-to-b from-emerald-400 to-teal-600 font-bold text-white shadow-[0_3px_10px_rgba(16,185,129,0.4)]"
                          : "bg-gradient-to-b from-sky-400 to-cyan-600 font-bold text-white shadow-[0_3px_10px_rgba(14,165,233,0.4)]"
                        : "font-medium text-sky-900/75 hover:bg-white/75"
                    }`}
                  >
                    <span className="relative z-10">
                      {tab.num} {tab.title}
                    </span>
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
                  setBubbleLine(null);
                  setCertPopup(null);
                }}
                className="aero-aqua-bevel cursor-pointer rounded-full border border-white px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-950 transition-transform hover:scale-[1.03] active:scale-95"
              >
                {adminPreviewGuest ? "← 관리자" : "구경시점"}
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close manual"
              className="flex h-7 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/90 bg-white/50 text-sky-950 shadow-[inset_0_1px_0_#fff] transition-all hover:bg-rose-400/90 hover:text-white active:scale-95"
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

        {/* Mobile Chapter Pills */}
        <div className="relative z-20 flex shrink-0 gap-1 overflow-x-auto border-b border-white/70 bg-white/35 px-3 py-1.5 sm:hidden">
          {tabs.map((tab, idx) => (
            <button
              key={tab.num}
              type="button"
              onClick={() => setSpreadIdx(idx)}
              className={`shrink-0 cursor-pointer rounded-full px-3 py-1 font-mono text-[10px] ${
                idx === spreadIdx
                  ? "bg-sky-500 font-bold text-white"
                  : "bg-white/65 text-sky-900"
              }`}
            >
              {tab.num} {tab.title}
            </button>
          ))}
        </div>

        {/* === 2. ART-DIRECTED STAGE CANVAS (NO GENERIC SAAS GRIDS!) === */}
        <div
          ref={stageRef}
          className="aero-scroll relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-8 sm:py-5"
        >
          {/* =================================================================
              SPREAD 01 — CURVED CRT SKY VIEWPORT + OVERLAPPING DREAM DIALOG
             ================================================================= */}
          {spreadIdx === 0 && (
            <div className="animate-fade-soft mx-auto flex max-w-[880px] flex-col gap-4">
              {/* Asymmetric Editorial Poster Top: Left Giant Type / Right Curved Wii-Style Sky Viewport */}
              <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[minmax(0,1fr)_310px]">
                {/* Left: Monumental Retro-Futurist Display Typography */}
                <div className="relative">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-sky-800/80 uppercase">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    <span>
                      {edition === "admin"
                        ? "OWNER OVERRIDE // LV.99"
                        : "SIGNAL 00 // ZERO GRAVITY"}
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-[44px] leading-[0.88] font-normal tracking-tight text-sky-950 drop-shadow-[0_4px_18px_rgba(255,255,255,0.95)] sm:text-[62px]">
                    {edition === "admin" ? (
                      <>
                        ADMIN
                        <span className="block bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-500 bg-clip-text italic text-transparent">
                          GLASSHOUSE
                        </span>
                      </>
                    ) : (
                      <>
                        ZERO GRAVITY
                        <span className="block bg-gradient-to-r from-sky-600 via-cyan-500 to-emerald-500 bg-clip-text italic text-transparent">
                          GLASSHOUSE
                        </span>
                      </>
                    )}
                  </h3>

                  <p className="mt-2.5 font-mono text-[11px] italic text-sky-900/72">
                    {edition === "admin"
                      ? "sweet on the surface, weird in the source code."
                      : "you weren't supposed to find this, yet here you are."}
                  </p>
                </div>

                {/* Right: Bespoke Frutiger Aero Curved Sky-Horizon CRT Window (Pure Vector Art!) */}
                <div className="relative mx-auto w-full max-w-[310px]">
                  <div className="relative overflow-hidden rounded-[22px] border-[3px] border-white/95 shadow-[0_20px_42px_-12px_rgba(14,116,144,0.38),inset_0_2px_4px_rgba(255,255,255,0.9)]">
                    <svg viewBox="0 0 320 185" className="block h-auto w-full" aria-hidden="true">
                      <defs>
                        <linearGradient id="crtSky" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0ea5e9" />
                          <stop offset="52%" stopColor="#7dd3fc" />
                          <stop offset="76%" stopColor="#e0f7ff" />
                          <stop offset="100%" stopColor="#a7f3d0" />
                        </linearGradient>
                        <radialGradient id="crtSun" cx="52%" cy="32%" r="48%">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                          <stop offset="42%" stopColor="#e0f2fe" stopOpacity="0.58" />
                          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                        </radialGradient>
                        <linearGradient id="crtWater" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.55" />
                          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.88" />
                        </linearGradient>
                        <linearGradient id="crtGlassReflect" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      {/* Luminous Frutiger Aero Sky & Sun Flare */}
                      <rect width="320" height="185" fill="url(#crtSky)" />
                      <ellipse cx="166" cy="58" rx="130" ry="74" fill="url(#crtSun)" />

                      {/* Soft Horizon Clouds */}
                      <ellipse cx="72" cy="96" rx="68" ry="22" fill="#ffffff" opacity="0.62" />
                      <ellipse cx="242" cy="90" rx="78" ry="24" fill="#ffffff" opacity="0.56" />
                      <ellipse cx="164" cy="108" rx="95" ry="18" fill="#ffffff" opacity="0.72" />

                      {/* Rolling Emerald-Aqua Horizon Hill & Glass Water */}
                      <path
                        d="M0 128 Q 92 108, 178 124 T 320 118 L 320 185 L 0 185 Z"
                        fill="#34d399"
                        opacity="0.45"
                      />
                      <path
                        d="M0 138 Q 160 126, 320 138 L 320 185 L 0 185 Z"
                        fill="url(#crtWater)"
                      />
                      <ellipse cx="166" cy="148" rx="64" ry="8" fill="#ffffff" opacity="0.45" />

                      {/* Floating Glossy Prism Spheres inside the Sky */}
                      <circle cx="64" cy="48" r="14" fill="#ffffff" fillOpacity="0.35" stroke="#ffffff" strokeWidth="1.2" />
                      <circle cx="59" cy="43" r="4" fill="#ffffff" opacity="0.85" />
                      <circle cx="258" cy="54" r="9" fill="#ffffff" fillOpacity="0.35" stroke="#ffffff" strokeWidth="1" />

                      {/* Tiny Y2K Pointer Cursor Floating in the Sky */}
                      <g transform="translate(202, 74) rotate(-8)">
                        <path
                          d="M4 2 L4 22 L9 17 L13 25 L16 23 L12 15 L19 15 Z"
                          fill="#ffffff"
                          stroke="#0c4a6e"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                      </g>

                      {/* Curved Glossy CRT Screen Reflection */}
                      <path d="M0 0 H320 V68 Q160 98 0 64 Z" fill="url(#crtGlassReflect)" />
                    </svg>

                    {/* Tiny Glowing Caption inside CRT */}
                    <span className="absolute bottom-2.5 left-3 font-mono text-[9px] font-semibold tracking-widest text-white drop-shadow-[0_1px_4px_rgba(12,74,110,0.8)]">
                      {edition === "admin" ? "CH.99 · LOCALHOST" : "CH.01 · DAYDREAM OS"}
                    </span>
                    <span className="absolute right-3 bottom-2.5 rounded-full bg-white/30 px-2 py-0.5 font-mono text-[8.5px] font-semibold text-white backdrop-blur-xs">
                      LIVE
                    </span>
                  </div>

                  {/* Overlapping Floating Micro-Sticker Tag on CRT Corner */}
                  <div className="aero-liquid-pill absolute -top-2.5 right-3 rotate-2 rounded-full border border-white bg-gradient-to-b from-lime-300 to-emerald-500 px-3 py-0.5 font-mono text-[9.5px] font-bold text-white shadow-md">
                    <span className="relative z-10">0.00g SUGAR</span>
                  </div>
                </div>
              </div>

              {/* Lower Half: Layered Floating Glossy Aqua System Prompt + Overlapping Speech Bubble */}
              <div className="relative mt-1">
                <div className="overflow-hidden rounded-[16px] border-2 border-sky-400/80 bg-white/88 shadow-[0_20px_48px_-14px_rgba(2,132,199,0.34),inset_0_1px_0_#fff]">
                  {/* Classic Glossy Liquid Aqua Window Bar */}
                  <div
                    className={`aero-liquid-pill flex items-center justify-between px-4 py-1.5 text-white ${
                      edition === "admin"
                        ? "bg-gradient-to-b from-emerald-400 via-teal-500 to-emerald-600"
                        : "bg-gradient-to-b from-sky-400 via-sky-500 to-cyan-600"
                    }`}
                  >
                    <span className="relative z-10 font-mono text-[11px] font-bold tracking-wide">
                      {edition === "admin"
                        ? "CLEARANCE LV.99 · 주인장 확인됨"
                        : "SIGNAL 00 · 입장 전 필독 (안 읽어도 됨)"}
                    </span>
                    <span className="relative z-10 font-mono text-[10px] opacity-90">
                      NOINDEX · ON
                    </span>
                  </div>

                  <div className="grid grid-cols-1 items-center gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto]">
                    <div>
                      <p className="text-[16px] font-bold tracking-tight text-sky-950 sm:text-[18px]">
                        {edition === "admin"
                          ? "오늘도 유리창을 0.02만큼 더 투명하게 깎으러 오셨습니까?"
                          : "혹시 지금 현실에서 잠깐 로그아웃하셨습니까?"}
                      </p>
                      <p className="mt-1.5 text-[12.5px] leading-[1.72] font-normal text-sky-950/85">
                        {edition === "admin"
                          ? "영화·독서·음식의 편집과 삭제, 캘린더 비공개(Private) 일정, 방명록 청소 권한이 전부 해제되었습니다. 단, 4a단계 진짜 로그인을 붙이기 전까지 이 자물쇠는 로컬호스트 전용 장난감이라는 사실을 잊지 마세요."
                          : "그렇다면 매우 정확한 주소로 떨어지셨습니다. 여기는 당분 0.00g, 중력 0.00G, 쓸데없는 진심 100%로 가동되는 주머니 크기의 유리온실입니다. 아무것도 팔지 않지만, 남의 기록을 훔쳐보는 동안 기분이 탄산수처럼 맑아질 수는 있습니다."}
                      </p>
                    </div>

                    {/* 3 Tactile Bevel OS Action Buttons */}
                    <div className="flex flex-wrap gap-2 md:flex-col">
                      <button
                        type="button"
                        onClick={() =>
                          edition === "admin"
                            ? setSpreadIdx(2)
                            : setBubbleLine(
                                "입장 완료 · 픽셀에 수분 공급됨. 상단 '02 단면도'를 눌러 2층 집 구조를 열어보세요.",
                              )
                        }
                        className="aero-aqua-bevel cursor-pointer rounded-lg border border-sky-400/85 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-sky-950 transition-transform hover:scale-[1.03] active:scale-95"
                      >
                        {edition === "admin" ? "메모리 맵 보기" : "들어갈래"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          edition === "admin"
                            ? jumpTo(onOpenAdmin)
                            : setBubbleLine("이미 유리창 안쪽에 발을 들이셨습니다. 천천히 구경하다 가세요.")
                        }
                        className="cursor-pointer rounded-lg border border-sky-200 bg-white/90 px-3.5 py-1.5 font-mono text-[11px] font-medium text-sky-900 shadow-xs transition-all hover:bg-sky-50 active:scale-95"
                      >
                        {edition === "admin" ? "JSON 백업 창" : "안 갈래"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = pokeCount + 1;
                          setPokeCount(next);
                          setBubbleLine(
                            edition === "admin"
                              ? "구경하는 지인들에게 어떻게 보이는지는 우상단 '구경시점' 버튼으로 바로 확인할 수 있습니다."
                              : next === 1
                                ? "지도 밖 로컬호스트의 조용한 구석입니다. 알고리즘한테는 비밀로 해주세요."
                                : `여기가 어딘데 ×${next} · 와이파이가 터지는 동안은 마음껏 머물러도 됩니다.`,
                          );
                        }}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-1.5 font-mono text-[11px] font-light text-slate-600 transition-all hover:text-sky-900 active:scale-95"
                      >
                        {edition === "admin" ? "구경시점 팁" : "여기가 어딘데"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Overlapping Glossy MSN-Style Speech Bubble */}
                <div className="mt-2.5 flex justify-end sm:-mt-2.5 sm:pr-4">
                  <div className="aero-aqua-bevel relative flex max-w-[520px] items-center gap-2.5 rounded-full border border-white px-4 py-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-gradient-to-b from-lime-300 to-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]" />
                    <p className="text-[11.5px] font-medium text-sky-950">
                      {bubbleLine ??
                        (edition === "admin"
                          ? "캘린더 기본값 PRIVATE 적용 완료 · 월 1회 JSON 백업이 진짜 원본입니다."
                          : "유리를 두드리지 마세요. 대신 안쪽 구경과 방명록은 24시간 자유입니다.")}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              SPREAD 02 — BESPOKE 2-FLOOR ISOMETRIC GLASS VILLA CUTAWAY SVG!
             ================================================================= */}
          {spreadIdx === 1 && (
            <div className="animate-fade-soft mx-auto flex max-w-[880px] flex-col gap-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-sky-700 uppercase">
                    {edition === "admin"
                      ? "ISOMETRIC ARCHITECTURAL INVENTORY · 3/9 OPEN"
                      : "FLOOR 01–02 // INTERACTIVE GLASS CUTAWAY"}
                  </span>
                  <h3 className="mt-0.5 font-display text-3xl leading-none text-sky-950 sm:text-4xl">
                    수상할 정도로 깔끔한 폴더들의 단면도
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => jumpTo(onEnterHouse)}
                  className="aero-aqua-btn cursor-pointer rounded-full px-4 py-2 text-xs font-semibold text-white transition-transform hover:scale-[1.03] active:scale-95"
                >
                  <span className="relative z-10">실제 빌라 구역으로 워프 ↗</span>
                </button>
              </div>

              {/* BESPOKE ISOMETRIC 2-FLOOR CURVED GLASS BEACH VILLA DIAGRAM */}
              <div className="relative overflow-hidden rounded-[22px] border border-white/95 bg-[radial-gradient(circle_at_50%_20%,rgba(255,255,255,0.85),rgba(186,230,253,0.42)_65%,rgba(167,243,208,0.36)_100%)] p-3 shadow-[0_18px_40px_-14px_rgba(14,116,144,0.24),inset_0_1px_1px_#fff] sm:p-5">
                <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1fr)_265px]">
                  {/* Interactive SVG Cutaway Illustration */}
                  <div className="relative">
                    <svg
                      viewBox="0 0 560 285"
                      className="block h-auto w-full select-none"
                      aria-label="2-Floor Glass Villa Cutaway Map"
                    >
                      <defs>
                        <linearGradient id="poolGlow" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.65" />
                          <stop offset="100%" stopColor="#34d399" stopOpacity="0.45" />
                        </linearGradient>
                        <linearGradient id="slabGlass" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
                          <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.52" />
                        </linearGradient>
                      </defs>

                      {/* Faint Isometric Floor Grid */}
                      <ellipse cx="280" cy="242" rx="236" ry="32" fill="url(#poolGlow)" stroke="#ffffff" strokeWidth="1.6" />
                      <ellipse cx="280" cy="245" rx="180" ry="18" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeDasharray="4 4" />

                      {/* 1F Curved Glass Floor Slab */}
                      <path
                        d="M92 184 C 92 152, 468 152, 468 184 L 468 206 C 468 232, 92 232, 92 206 Z"
                        fill="url(#slabGlass)"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                      />
                      {/* 1F Curved Glass Curtain Walls */}
                      <path
                        d="M96 122 L 96 184 M 280 112 L 280 174 M 464 122 L 464 184"
                        stroke="#0284c7"
                        strokeOpacity="0.28"
                        strokeWidth="1.5"
                      />
                      {/* Spiral Stair Glass Cylinder (Right) */}
                      <ellipse cx="426" cy="116" rx="26" ry="11" fill="#e0f2fe" fillOpacity="0.7" stroke="#ffffff" strokeWidth="1.4" />
                      <path d="M400 116 V 192 M 452 116 V 192" stroke="#38bdf8" strokeOpacity="0.6" strokeWidth="1.5" />
                      <path d="M405 182 Q 426 168 447 156 Q 426 144 405 132" fill="none" stroke="#0284c7" strokeOpacity="0.45" strokeWidth="1.6" />

                      {/* 2F Curved Glass Floor Slab */}
                      <path
                        d="M104 114 C 104 84, 456 84, 456 114 L 456 130 C 456 154, 104 154, 104 130 Z"
                        fill="url(#slabGlass)"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                      />
                      {/* 2F Glass Roof & Study Circular Skylight */}
                      <path
                        d="M116 56 C 116 32, 444 32, 444 56 L 444 68 C 444 88, 116 88, 116 68 Z"
                        fill="#ffffff"
                        fillOpacity="0.58"
                        stroke="#ffffff"
                        strokeWidth="1.6"
                      />
                      <ellipse cx="196" cy="54" rx="34" ry="11" fill="#bae6fd" fillOpacity="0.6" stroke="#ffffff" strokeWidth="1.5" />

                      {/* Floor Tag Micro-Labels */}
                      <text x="52" y="106" fontSize="10" fill="#0c4a6e" fillOpacity="0.55" fontFamily="monospace">2F</text>
                      <text x="52" y="182" fontSize="10" fill="#0c4a6e" fillOpacity="0.55" fontFamily="monospace">1F</text>
                      <text x="44" y="246" fontSize="9" fill="#0369a1" fillOpacity="0.65" fontFamily="monospace">POOL</text>

                      {/* Interactive Clickable Hotspot Beacons with Leader Lines */}
                      {[
                        { id: "reading" as const, x: 194, y: 102, lx: 122, ly: 24, label: "2F BOOKSHELF" },
                        { id: "fog" as const, x: 356, y: 98, lx: 432, ly: 24, label: "????? (6 ROOMS)" },
                        { id: "cinema" as const, x: 176, y: 174, lx: 92, ly: 146, label: "1F TV" },
                        { id: "dining" as const, x: 332, y: 174, lx: 472, ly: 152, label: "1F TABLE" },
                        { id: "pool" as const, x: 280, y: 240, lx: 382, ly: 268, label: "SPAWN POOL" },
                      ].map((pt) => {
                        const isSelected = selectedZone === pt.id;
                        return (
                          <g
                            key={pt.id}
                            onClick={() => setSelectedZone(pt.id)}
                            className="cursor-pointer"
                          >
                            <line
                              x1={pt.x}
                              y1={pt.y}
                              x2={pt.lx}
                              y2={pt.ly}
                              stroke={isSelected ? "#0284c7" : "#0c4a6e"}
                              strokeOpacity={isSelected ? "0.8" : "0.3"}
                              strokeWidth={isSelected ? "1.6" : "1"}
                              strokeDasharray={isSelected ? undefined : "3 3"}
                            />
                            {isSelected && (
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r="15"
                                fill={pt.id === "fog" ? "#34d399" : "#38bdf8"}
                                fillOpacity="0.28"
                              />
                            )}
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isSelected ? "8.5" : "6.5"}
                              fill={
                                isSelected
                                  ? pt.id === "fog"
                                    ? "#10b981"
                                    : "#0284c7"
                                  : "#ffffff"
                              }
                              stroke={pt.id === "fog" ? "#059669" : "#0284c7"}
                              strokeWidth="2"
                            />
                            <text
                              x={pt.lx}
                              y={pt.ly - 5}
                              textAnchor="middle"
                              fontSize="9.5"
                              fontWeight={isSelected ? "700" : "500"}
                              fill={isSelected ? "#0c4a6e" : "#0c4a6e"}
                              fillOpacity={isSelected ? "1" : "0.68"}
                              fontFamily="monospace"
                            >
                              {pt.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>

                    {/* Quick Tap Pills Below SVG for Touch Ergonomics */}
                    <div className="mt-1 flex flex-wrap justify-center gap-1.5">
                      {(["cinema", "reading", "dining", "pool", "fog"] as const).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSelectedZone(id)}
                          className={`cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-[10px] transition-all ${
                            selectedZone === id
                              ? "border-sky-400 bg-sky-500 font-semibold text-white shadow-xs"
                              : "border-white/90 bg-white/70 text-sky-900 hover:bg-white"
                          }`}
                        >
                          {zoneData[id].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Right: Printed Translucent Specimen Slip (NOT a generic dashboard card!) */}
                  <div className="relative flex flex-col justify-between rounded-[16px] border border-dashed border-sky-900/25 bg-white/82 p-4 shadow-[0_14px_28px_-14px_rgba(14,116,144,0.22)]">
                    <div>
                      <div className="flex items-center justify-between font-mono text-[9.5px] text-sky-900/60">
                        <span>{activeZone.floor}</span>
                        <span className="rounded bg-sky-100/90 px-1.5 py-0.5 font-bold text-sky-900">
                          {activeZone.metric}
                        </span>
                      </div>
                      <p className="mt-2 font-display text-2xl leading-tight text-sky-950">
                        {activeZone.en}
                      </p>
                      <p className="text-xs font-semibold text-sky-800">{activeZone.label}</p>

                      <div className="my-3 border-t border-dashed border-sky-900/20" />

                      <p className="text-[12.5px] leading-[1.75] font-normal text-sky-950/90">
                        {edition === "admin" ? activeZone.adminCopy : activeZone.guestCopy}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-dashed border-sky-900/20 pt-2.5 font-mono text-[9.5px] text-sky-900/65">
                      {edition === "admin" ? `KEY: ${activeZone.keyName}` : "STATUS: CLICK BEACONS TO INSPECT"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              SPREAD 03 — GUEST: FLOATING Y2K OBJECT COLLAGE / ADMIN: CRYSTAL MEMORY MAP
             ================================================================= */}
          {spreadIdx === 2 && edition === "guest" && (
            <div className="animate-fade-soft mx-auto flex max-w-[880px] flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-3xl text-sky-950 sm:text-4xl">
                  만지지는 말고, 다 구경해.
                </h3>
                <span className="font-mono text-[10px] italic text-sky-800/75">
                  touch nothing, look at everything — click each object
                </span>
              </div>

              {/* Asymmetric Floating Collage Desk (Objects scattered naturally with callouts!) */}
              <div className="relative overflow-hidden rounded-[22px] border border-white/95 bg-[linear-gradient(to_right,rgba(14,165,233,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(14,165,233,0.06)_1px,transparent_1px)] bg-[size:22px_22px] bg-white/46 p-5 shadow-[inset_0_1px_1px_#fff]">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {/* Floating Object 1: Silver-Aqua Y2K Portable MP3 Player */}
                  <button
                    type="button"
                    onClick={() => setActiveObj("player")}
                    className={`group flex cursor-pointer items-center gap-4 rounded-[20px] border p-4 text-left transition-all hover:-translate-y-1 sm:-rotate-1 ${
                      activeObj === "player"
                        ? "border-sky-400 bg-white/92 shadow-[0_18px_36px_-12px_rgba(14,165,233,0.36)]"
                        : "border-white/90 bg-white/62 hover:bg-white/85"
                    }`}
                  >
                    <div className="relative flex h-16 w-24 shrink-0 items-center justify-between rounded-2xl border-2 border-white bg-gradient-to-b from-slate-100 via-white to-sky-100 px-2.5 shadow-[0_10px_20px_-6px_rgba(14,116,144,0.28),inset_0_1px_2px_#fff]">
                      <div className="h-10 w-10 rounded-lg border border-sky-300/70 bg-gradient-to-br from-sky-100 via-cyan-100 to-emerald-100 p-1.5">
                        <div className="flex h-full items-end justify-center gap-0.5">
                          <span className="eq-bar-1 h-full w-1 origin-bottom rounded-full bg-sky-600" />
                          <span className="eq-bar-2 h-full w-1 origin-bottom rounded-full bg-cyan-500" />
                          <span className="eq-bar-3 h-full w-1 origin-bottom rounded-full bg-emerald-500" />
                        </div>
                      </div>
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-sky-200 bg-white shadow-inner">
                        <div className="h-3 w-3 rounded-full bg-sky-200/80" />
                      </div>
                    </div>
                    <div>
                      <span className="font-mono text-[9.5px] font-semibold text-sky-700">
                        ↗ 지금 무슨 주파수 듣고 있어?
                      </span>
                      <p className="mt-0.5 text-sm font-bold text-sky-950">6곡 오디오 플레이어</p>
                      <p className="mt-0.5 font-mono text-[10px] font-light text-sky-900/65">
                        방을 옮겨 다녀도 음악 유지
                      </p>
                    </div>
                  </button>

                  {/* Floating Object 2: Tilted Mini Aero Sky Window */}
                  <button
                    type="button"
                    onClick={() => setActiveObj("sky")}
                    className={`group flex cursor-pointer items-center gap-4 rounded-[20px] border p-4 text-left transition-all hover:-translate-y-1 sm:translate-y-2 sm:rotate-1 ${
                      activeObj === "sky"
                        ? "border-sky-400 bg-white/92 shadow-[0_18px_36px_-12px_rgba(14,165,233,0.36)]"
                        : "border-white/90 bg-white/62 hover:bg-white/85"
                    }`}
                  >
                    <div className="flex h-16 w-16 shrink-0 flex-col overflow-hidden rounded-xl border-2 border-white bg-white shadow-[0_10px_20px_-6px_rgba(14,116,144,0.28)]">
                      <div className="flex h-4 items-center justify-end bg-gradient-to-r from-sky-400 to-cyan-500 px-1.5 font-mono text-[9px] font-bold text-white">
                        ×
                      </div>
                      <div className="flex flex-1 items-center justify-center bg-gradient-to-b from-sky-200/70 via-white to-emerald-100/70 font-mono text-[9px] font-bold text-sky-900">
                        CLEAR
                      </div>
                    </div>
                    <div>
                      <span className="font-mono text-[9.5px] font-semibold text-sky-700">
                        ↗ 전부 지워버리고 싶을 때
                      </span>
                      <p className="mt-0.5 text-sm font-bold text-sky-950">상단 우측 × 버튼</p>
                      <p className="mt-0.5 font-mono text-[10px] font-light text-sky-900/65">
                        위젯 증발 · 하늘만 감상
                      </p>
                    </div>
                  </button>

                  {/* Floating Object 3: Soap-Bubble Blue Glass Apple */}
                  <button
                    type="button"
                    onClick={() => setActiveObj("apple")}
                    className={`group flex cursor-pointer items-center gap-4 rounded-[20px] border p-4 text-left transition-all hover:-translate-y-1 sm:rotate-1 ${
                      activeObj === "apple"
                        ? "border-emerald-400 bg-white/92 shadow-[0_18px_36px_-12px_rgba(16,185,129,0.34)]"
                        : "border-white/90 bg-white/62 hover:bg-white/85"
                    }`}
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[radial-gradient(circle_at_30%_26%,rgba(255,255,255,0.98),rgba(186,230,253,0.52)_62%,rgba(110,231,183,0.42))] shadow-[0_10px_22px_-6px_rgba(14,165,233,0.3)]">
                      <Image
                        src="/images/guestbook-apple-blue.png"
                        alt="Guestbook Apple"
                        width={40}
                        height={48}
                        className="h-12 w-auto object-contain"
                      />
                    </div>
                    <div>
                      <span className="font-mono text-[9.5px] font-semibold text-emerald-700">
                        ↗ 생존신고용 유리 사과
                      </span>
                      <p className="mt-0.5 text-sm font-bold text-sky-950">즉시 공개 방명록</p>
                      <p className="mt-0.5 font-mono text-[10px] font-light text-sky-900/65">
                        가입 없음 · 답글 가능
                      </p>
                    </div>
                  </button>

                  {/* Floating Object 4: Pixel-Crystal "?" Charm */}
                  <button
                    type="button"
                    onClick={() => setActiveObj("lock")}
                    className={`group flex cursor-pointer items-center gap-4 rounded-[20px] border p-4 text-left transition-all hover:-translate-y-1 sm:translate-y-2 sm:-rotate-1 ${
                      activeObj === "lock"
                        ? "border-sky-400 bg-white/92 shadow-[0_18px_36px_-12px_rgba(14,165,233,0.36)]"
                        : "border-white/90 bg-white/62 hover:bg-white/85"
                    }`}
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white bg-gradient-to-br from-sky-100 via-white to-lime-100 shadow-[0_10px_20px_-6px_rgba(14,116,144,0.22)]">
                      <span className="font-mono text-3xl font-black text-sky-700 drop-shadow-[2px_2px_0_rgba(186,230,253,1)]">
                        ?
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-[9.5px] font-semibold text-sky-700">
                        ↗ 왜 나는 못 고치지?
                      </span>
                      <p className="mt-0.5 text-sm font-bold text-sky-950">잠긴 자물쇠 구역</p>
                      <p className="mt-0.5 font-mono text-[10px] font-light text-sky-900/65">
                        편집 권한은 주인장 전용
                      </p>
                    </div>
                  </button>
                </div>

                {/* Glossy Speech Readout */}
                <div className="aero-aqua-bevel mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-white px-4 py-3 sm:flex-row sm:items-center">
                  <p className="text-[12.5px] leading-relaxed font-medium text-sky-950">
                    {activeObj === "player" &&
                      "무음의 유리는 조금 외롭습니다. 우측 Music 위젯에서 재생을 켜면 방을 옮겨 다녀도 6곡 플레이리스트가 이어집니다."}
                    {activeObj === "sky" &&
                      "상단 우측 ×를 누르면 모든 위젯이 수증기처럼 사라지고 하늘만 남습니다. 생각 정리할 때 가장 좋은 버튼입니다."}
                    {activeObj === "apple" &&
                      "좌측 파란 유리 사과를 누르고 한 줄 남기면 승인 대기 없이 바로 벽에 붙습니다. 왔다 갔다는 증거를 남겨주세요."}
                    {activeObj === "lock" &&
                      "이곳은 유리 너머의 구경 모드(READ-ONLY)입니다. 기록 추가·삭제·비공개 일정은 상단 자물쇠 너머의 주인장 구역입니다."}
                  </p>
                  {activeObj === "apple" && (
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenGuestbook)}
                      className="aero-aqua-btn shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold text-white"
                    >
                      <span className="relative z-10">사과 열기 →</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ADMIN SPREAD 03 — Y2K CRYSTAL MEMORY BLOCK ANALYZER (용량 · 백업 관제!) */}
          {spreadIdx === 2 && edition === "admin" && (
            <div className="animate-fade-soft mx-auto max-w-[880px] space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-emerald-700 uppercase">
                    CRYSTAL MEMORY DEFRAGMENTER // LOCAL STORAGE
                  </span>
                  <h3 className="mt-0.5 font-display text-3xl text-sky-950">
                    실시간 용량 · 백업 메모리 맵
                  </h3>
                </div>
                <span className="aero-aqua-bevel rounded-full border border-white px-3.5 py-1 font-mono text-[11px] font-bold text-emerald-900">
                  {storageInfo.usedKb} KB / 5,000 KB ({Math.round(storagePercent)}%)
                </span>
              </div>

              {/* Y2K Segmented Crystal Memory Block Map */}
              <div className="rounded-[20px] border border-white/95 bg-white/74 p-5 shadow-[0_18px_40px_-14px_rgba(14,165,233,0.24),inset_0_1px_0_#fff]">
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-sky-900/65">
                  <span>32-SECTOR GLASS MEMORY GRID (UTF-16 EST.)</span>
                  <span className="text-emerald-700">STATUS: HEALTHY</span>
                </div>

                {/* 32 Glowing Crystal Blocks */}
                <div className="grid grid-cols-16 gap-1 rounded-xl border border-sky-200/80 bg-sky-50/75 p-2 shadow-inner">
                  {memoryBlocks.map((used, i) => (
                    <span
                      key={i}
                      className={`h-5 rounded-[4px] border transition-all ${
                        used
                          ? "border-white bg-gradient-to-b from-lime-300 via-emerald-400 to-cyan-500 shadow-[0_0_8px_rgba(52,211,153,0.65)]"
                          : "border-white/75 bg-white/60"
                      }`}
                    />
                  ))}
                </div>

                {/* Per-Key Breakdown Pills */}
                <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4">
                  {storageInfo.perKey.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-xl border border-white bg-sky-50/60 px-3 py-2"
                    >
                      <span className="truncate text-sky-900/70">{item.key}</span>
                      <span className="ml-1 shrink-0 font-bold text-sky-950">{item.kb}KB</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Shields + One-Click Backup Strip */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_280px]">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    "쓰기 실패 롤백",
                    "안전 Merge 복구",
                    "EXIF·1MB·SVG 차단",
                    "NOINDEX · 보안헤더",
                  ].map((g) => (
                    <div
                      key={g}
                      className="flex items-center justify-between rounded-xl border border-white/90 bg-white/70 px-3 py-2.5 text-xs font-medium text-sky-950"
                    >
                      <span>{g}</span>
                      <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-b from-lime-300 to-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]" />
                    </div>
                  ))}
                </div>

                <div className="flex flex-col justify-between rounded-[16px] border border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-sky-50/85 p-4">
                  <p className="text-xs leading-relaxed font-medium text-sky-950">
                    월 1회 Export JSON이 진짜 원본입니다. 맥 + 외부 클라우드 1곳에 이중 보관하세요.
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpTo(onOpenAdmin)}
                    className="aero-start-btn mt-3 w-full cursor-pointer rounded-xl py-2 text-xs font-bold text-white"
                  >
                    <span className="relative z-10">JSON 백업 창 열기 →</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              SPREAD 04 — LIVE-ILLUMINATING HOLOGRAPHIC COLLECTOR PASS!
             ================================================================= */}
          {spreadIdx === 3 && (
            <div className="animate-fade-soft mx-auto grid max-w-[880px] grid-cols-1 items-center gap-5 md:grid-cols-[minmax(0,1fr)_320px]">
              {/* Left: Tactile Translucent Switchboard */}
              <div className="space-y-4">
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-sky-700 uppercase">
                    {edition === "admin"
                      ? "ARCHITECT CLEARANCE // ROADMAP"
                      : "COLLECTOR CARD PRINTER // 3 SIGNALS"}
                  </span>
                  <h3 className="mt-0.5 font-display text-3xl text-sky-950">
                    {edition === "admin" ? "건축가 인증서 발급" : "유리 입주증 프린터"}
                  </h3>
                  <p className="mt-1 text-xs font-light text-sky-900/78">
                    {edition === "admin"
                      ? "마일스톤 스위치를 켜고 마스터 건축가 홀로그램 패스를 확인하세요."
                      : "스위치를 하나씩 켤 때마다 오른쪽 유리 카드의 서리가 걷히며 빛이 들어옵니다."}
                  </p>
                </div>

                <div className="space-y-2">
                  {(edition === "admin"
                    ? [
                        "01 · 아카이브 9종 완성하기 (3/9 · 다음 My Recipes)",
                        "02 · 블렌더 2층 유리 비치 빌라 (.glb) 연결",
                        "03 · 4a(Supabase) → 4b(R2) → 4c(Vercel) 실배포",
                      ]
                    : [
                        "01 · 음악 플레이어에서 한 곡 이상 틀어보았다",
                        "02 · 1층 혹은 2층 아카이브를 훔쳐보았다",
                        "03 · 파란 유리 사과 방명록에 흔적을 남겼다",
                      ]
                  ).map((text, idx) => {
                    const on = edition === "admin" ? adminChecks[idx] : guestChecks[idx];
                    return (
                      <button
                        key={text}
                        type="button"
                        onClick={() => {
                          setPassNotice(null);
                          if (edition === "admin") {
                            setAdminChecks((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            });
                          } else {
                            setGuestChecks((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            });
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-left text-xs transition-all ${
                          on
                            ? "border-emerald-300 bg-white/92 font-medium text-sky-950 shadow-sm"
                            : "border-white/85 bg-white/55 font-normal text-sky-900/80 hover:bg-white/80"
                        }`}
                      >
                        <span>{text}</span>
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

                {edition === "guest" && (
                  <input
                    type="text"
                    maxLength={20}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="카드에 새길 닉네임 입력 (선택)"
                    aria-label="Card nickname"
                    className="h-10 w-full rounded-xl border border-white bg-white/82 px-3.5 text-[15px] font-light text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white sm:text-xs"
                  />
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={issueCertificate}
                    className="aero-start-btn flex h-10 cursor-pointer items-center justify-center rounded-full px-6 text-xs font-bold tracking-wide text-white"
                  >
                    <span className="relative z-10">
                      {edition === "admin" ? "건축가 패스 확대 ✦" : "입주증 발급 & 확대 ✦"}
                    </span>
                  </button>
                  <span className="font-mono text-[10px] text-sky-900/60">
                    {edition === "admin"
                      ? `${adminCheckedCount}/3 MILESTONES`
                      : `${guestCheckedCount}/3 SIGNALS`}
                  </span>
                </div>

                {passNotice && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-1.5 text-[11px] text-amber-900">
                    {passNotice}
                  </p>
                )}
              </div>

              {/* Right: LIVE PREVIEW HOLOGRAPHIC ACRYLIC CARD (Clears frost as switches turn ON!) */}
              <div className="relative mx-auto w-full max-w-[320px]">
                <div
                  className={`relative overflow-hidden rounded-[22px] border-2 border-white p-5 shadow-[0_24px_54px_-14px_rgba(14,116,144,0.36),inset_0_2px_2px_#fff] transition-all duration-500 ${
                    edition === "admin" || guestCheckedCount === 3
                      ? "bg-gradient-to-br from-white/95 via-sky-100/90 to-emerald-100/90"
                      : "bg-white/65"
                  }`}
                >
                  {(edition === "admin" || guestCheckedCount === 3) && (
                    <div
                      aria-hidden="true"
                      className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/85 to-transparent"
                    />
                  )}

                  {/* Frosted Veil that clears progressively as switches turn ON! */}
                  <div
                    className={`relative z-10 transition-all duration-500 ${
                      edition === "admin" || guestCheckedCount === 3
                        ? "blur-0 opacity-100"
                        : guestCheckedCount === 2
                          ? "blur-[1px] opacity-85"
                          : guestCheckedCount === 1
                            ? "blur-[2.5px] opacity-70"
                            : "blur-[4px] opacity-55"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[9px] font-bold text-sky-900">
                      <span className="rounded-full border border-white bg-white/85 px-2 py-0.5">
                        {edition === "admin" ? "ARCHITECT LV.99" : "RESIDENT PASS"}
                      </span>
                      <span>
                        {edition === "admin"
                          ? "LV99-SFH"
                          : `SFH-${String(totalLogs + 101).padStart(4, "0")}`}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/85 shadow-sm">
                        <Image
                          src="/images/guestbook-apple-blue.png"
                          alt="Emblem"
                          width={34}
                          height={42}
                          className="h-9 w-auto object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[8.5px] text-sky-900/55 uppercase">HOLDER</p>
                        <p className="truncate font-display text-xl text-sky-950">
                          {edition === "admin"
                            ? "SUGARFREE · OWNER"
                            : nickname.trim() || "DREAM VISITOR"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-white/90 bg-white/65 p-2 text-center font-mono text-[9.5px]">
                      <div>
                        <p className="text-[8px] text-sky-900/50">LOGS</p>
                        <p className="font-bold text-sky-950">{totalLogs}</p>
                      </div>
                      <div>
                        <p className="text-[8px] text-sky-900/50">SUGAR</p>
                        <p className="font-bold text-emerald-700">0.00g</p>
                      </div>
                      <div>
                        <p className="text-[8px] text-sky-900/50">DATE</p>
                        <p className="font-bold text-sky-950">{formatIssuedDate().slice(5)}</p>
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-center font-mono text-[9.5px] text-sky-900/55">
                  {edition === "admin" || guestCheckedCount === 3
                    ? "✦ HOLOGRAPHIC PRISM ACTIVE"
                    : "LOCKED · FLIP ALL 3 SWITCHES TO CLEAR FROST"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* === 3. BOTTOM BAR === */}
        <div className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-t border-white/80 bg-white/48 px-4 py-2 backdrop-blur-md sm:px-6">
          <button
            type="button"
            disabled={spreadIdx === 0}
            onClick={() => setSpreadIdx((prev) => Math.max(0, prev - 1))}
            className="aero-aqua-bevel flex h-8 cursor-pointer items-center gap-1 rounded-full border border-white px-3.5 font-mono text-[10.5px] font-semibold text-sky-950 transition-transform hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-35"
          >
            ‹ PREV
          </button>

          <span className="font-mono text-[10px] font-medium tracking-widest text-sky-900/65 uppercase">
            {tabs[spreadIdx]?.num} / 0{totalSpreads} · {tabs[spreadIdx]?.code}
          </span>

          <button
            type="button"
            disabled={spreadIdx === totalSpreads - 1}
            onClick={() => setSpreadIdx((prev) => Math.min(totalSpreads - 1, prev + 1))}
            className="aero-aqua-bevel flex h-8 cursor-pointer items-center gap-1 rounded-full border border-white px-3.5 font-mono text-[10.5px] font-semibold text-sky-950 transition-transform hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-35"
          >
            NEXT ›
          </button>
        </div>

        {/* === 4. FULL-SIZE HOLOGRAPHIC COLLECTOR PASS POPUP === */}
        {certPopup && (
          <div
            className="animate-backdrop-in absolute inset-0 z-30 flex items-center justify-center bg-sky-950/22 p-4 backdrop-blur-[5px]"
            onClick={() => setCertPopup(null)}
          >
            <div
              className="animate-modal-pop relative w-full max-w-[410px] overflow-hidden rounded-[24px] border-2 border-white bg-gradient-to-br from-white/96 via-sky-100/92 to-emerald-100/88 p-6 shadow-[0_32px_72px_-14px_rgba(12,74,110,0.45),inset_0_2px_2px_#fff]"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                aria-hidden="true"
                className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/85 to-transparent"
              />
              <div className="relative z-10">
                <div className="flex items-center justify-between font-mono text-[9.5px] font-bold text-sky-900">
                  <span className="rounded-full border border-white bg-white/85 px-2.5 py-0.5 uppercase">
                    {certPopup.kind === "architect"
                      ? "MASTER ARCHITECT PASS"
                      : "OFF-GRID RESIDENT PASS"}
                  </span>
                  <span>{certPopup.serialNo}</span>
                </div>

                <div className="mt-4 flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/85 shadow-sm">
                    <Image
                      src="/images/guestbook-apple-blue.png"
                      alt="Glass Emblem"
                      width={42}
                      height={52}
                      className="h-11 w-auto object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] text-sky-900/55 uppercase">ISSUED TO</p>
                    <p className="truncate font-display text-2xl text-sky-950">
                      {certPopup.holderName}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-relaxed font-normal text-sky-950/90">
                  {certPopup.kind === "architect"
                    ? "이 홀로그램 패스는 SUGARFREEHOUSE 2층 유리 비치 빌라의 최고 건축가 권한을 증명합니다. 오늘도 백업과 함께 맑은 로컬호스트 되세요."
                    : "이 홀로그램 패스는 귀하가 백일몽 OS의 모든 신호를 통과한 정식 무가당 입주민임을 증명합니다. 와이파이가 닿는 날이면 언제든 다시 놀러 오세요."}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/95 bg-white/65 p-2.5 text-center font-mono text-[10px]">
                  <div>
                    <p className="text-[8px] text-sky-900/50">ISSUED</p>
                    <p className="font-semibold text-sky-950">{certPopup.issuedAt}</p>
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
                  {certPopup.kind === "resident" && (
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenGuestbook)}
                      className="cursor-pointer rounded-full border border-white bg-white/85 px-3.5 py-1.5 text-xs font-medium text-sky-950 hover:bg-white"
                    >
                      방명록에 인사하기
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCertPopup(null)}
                    className="aero-aqua-btn cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold text-white"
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
