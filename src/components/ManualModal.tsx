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

const GUEST_CHAPTERS = [
  { num: "01", title: "입장 안내", sub: "OFF-GRID BRIEF" },
  { num: "02", title: "공간 구조도", sub: "FLOOR MAP" },
  { num: "03", title: "조작 설명", sub: "CONTROLS" },
  { num: "04", title: "상태 · 입주증", sub: "PASS & PULSE" },
] as const;

const ADMIN_CHAPTERS = [
  { num: "01", title: "관제 브리핑", sub: "CLEARANCE 99" },
  { num: "02", title: "건축 현황도", sub: "BLUEPRINT" },
  { num: "03", title: "용량 · 백업", sub: "TELEMETRY" },
  { num: "04", title: "완성 인증", sub: "ROADMAP" },
] as const;

const STATUS_CYCLE = [
  "Polishing the glass",
  "Running on sparkling water",
  "Floating in low gravity",
  "Sorting shiny things",
] as const;

const GUEST_CONTROLS = [
  {
    id: "wallpaper",
    badge: "×",
    name: "월페이퍼 감상 모드",
    loc: "상단바 우측 끝",
    desc: "화면에 떠 있는 모든 창이 방해되십니까? 우측 상단의 ×를 누르시면 위젯과 타이틀이 공기 중으로 투명하게 접혀 오직 배경 풍경만 남습니다. 다시 누르면 원상 복구됩니다.",
    note: "TIP · 멍 때리기에 최적화된 무중력 화면입니다.",
  },
  {
    id: "music",
    badge: "▶",
    name: "6곡 플레이리스트",
    loc: "우측 하단 Music 위젯",
    desc: "소리 없는 유리는 조금 심심합니다. 재생 버튼을 누르시면 주인장이 골라둔 6곡이 순서대로 흐릅니다. 위젯을 클릭해 창을 열면 트랙 선택과 볼륨 조절이 가능합니다.",
    note: "TIP · 재생한 채로 다른 방을 구경해도 음악이 끊기지 않습니다.",
  },
  {
    id: "guestbook",
    badge: "🍎",
    name: "파란 사과 방명록",
    loc: "좌측 하단 유리 사과",
    desc: "투명한 파란 사과를 클릭하시면 방문 기록장이 열립니다. 별도의 가입이나 승인 대기 없이 남긴 글이 즉시 게시되며, 기존 글에 답글을 달아 대화를 이어갈 수도 있습니다.",
    note: "NOTICE · 글 삭제(청소) 권한은 주인장 단독입니다.",
  },
  {
    id: "house",
    badge: "Start!",
    name: "2층 비치 빌라 입장",
    loc: "하단 좌측 초록 버튼 / 중앙 빈 공간",
    desc: "하단의 광택 초록 버튼이나 바탕화면 가운데 빈 공간을 누르면 집 내부 아카이브 구역으로 이동합니다. 현재 영화·독서·음식 기록실이 개방되어 있습니다.",
    note: "NEXT · 3단계에서 직접 둘러보는 3D 빌라로 업그레이드됩니다.",
  },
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

  const [chapterIdx, setChapterIdx] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Original interactive elements state
  const [statusIdx, setStatusIdx] = useState(0);
  const [frostCleared, setFrostCleared] = useState(false);
  const [rippleKey, setRippleKey] = useState(0);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("cinema");
  const [selectedControlId, setSelectedControlId] = useState<string>("wallpaper");

  // Mission & Holographic Certificate state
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
  const [certificate, setCertificate] = useState<CertificatePopup | null>(null);
  const [missionHint, setMissionHint] = useState<string | null>(null);

  const chapters = edition === "admin" ? ADMIN_CHAPTERS : GUEST_CHAPTERS;
  const totalChapters = chapters.length;
  const totalLogs = stats.moviesCount + stats.booksCount + stats.foodsCount;

  const storageInfo = useMemo(() => measureLocalStorageKb(), []);
  const storagePercent = Math.min(100, Math.max(2, (storageInfo.usedKb / 5000) * 100));
  const storageHealth =
    storageInfo.usedKb > 3800
      ? { label: "백업 권장", tone: "border-rose-200 bg-rose-50/80 text-rose-800" }
      : storageInfo.usedKb > 2200
        ? { label: "보통", tone: "border-amber-200 bg-amber-50/80 text-amber-800" }
        : { label: "여유로움", tone: "border-emerald-200 bg-emerald-50/80 text-emerald-800" };

  const floorRooms = useMemo(
    () => [
      {
        id: "desktop",
        floor: "OS",
        zone: "MAIN DESKTOP",
        name: "메인 바탕화면",
        status: "개방",
        countLabel: "위젯 5종",
        storageKey: "calendar_events / guestbook",
        guestDesc:
          "실시간 서울 날씨와 달력, 최근 업데이트 기록, 6곡 음악 플레이어, 그리고 파란 유리 사과 방명록이 모여 있는 첫 화면입니다.",
        adminDesc:
          "캘린더 일정은 기본값이 비공개(Private)로 잠겨 있습니다. 상단 자물쇠(Owner Mode) 안에서 전체 JSON 백업·안전 병합 복구가 가능합니다.",
      },
      {
        id: "cinema",
        floor: "1F",
        zone: "LOUNGE · TV",
        name: "영화 기록실",
        status: "개방",
        countLabel: `${stats.moviesCount}편`,
        storageKey: "sugarfreehouse_movies_v1",
        guestDesc:
          "본 영화와 보고 싶은 영화를 연도별·분위기 태그별로 정리해 둔 유리 목록입니다. 제목을 눌러 상세 창을 열면 포스터와 긴 감상문이 나타납니다.",
        adminDesc:
          "재관람(+1), 즐겨찾기, 영구 커스텀 태그 저장이 활성화되어 있습니다. 포스터는 540px JPEG(1MB 이하·EXIF 제거)로 자동 압축됩니다.",
      },
      {
        id: "dining",
        floor: "1F",
        zone: "DINING · TABLE",
        name: "먹은 거 · 카페",
        status: "개방",
        countLabel: `${stats.foodsCount}곳`,
        storageKey: "sugarfreehouse_foods_v1",
        guestDesc:
          "다녀온 카페와 식당, 가보고 싶은 곳을 사진 카드와 메뉴판 리스트로 볼 수 있습니다. 사진은 자르거나 늘리지 않고 원본 비율 그대로 보관합니다.",
        adminDesc:
          "지도 링크는 http/https 전용 + nofollow가 적용되어 있습니다. 4a단계에서 동네·날짜 항목별 비공개 옵션을 추가할 예정입니다.",
      },
      {
        id: "reading",
        floor: "2F",
        zone: "STUDY · BOOKSHELF",
        name: "독서 기록실",
        status: "개방",
        countLabel: `${stats.booksCount}권`,
        storageKey: "sugarfreehouse_books_v1",
        guestDesc:
          "완독·읽는 중·읽고 싶은 책이 3개 탭으로 나뉘어 있습니다. 우상단 Shelf 아이콘을 누르면 책 쪽수에 따라 두께가 달라지는 투명 유리 책장이 펼쳐집니다.",
        adminDesc:
          "밑줄 문장(Quote), 재독 카운트, 원클릭 상태 전환(Start Reading / Finish Book)이 열려 있습니다.",
      },
      {
        id: "upcoming",
        floor: "1F·2F",
        zone: "UNDER CONSTRUCTION",
        name: "준비 중인 6개 구역",
        status: "공사 중",
        countLabel: "6종 예정",
        storageKey: "LOCAL_BACKUP_KEYS 등록 필수",
        guestDesc:
          "주방 레시피 북, 파우더룸 뷰티·향수, 작업실 스크랩북, 드레스룸 위시리스트·룩북, 침실 새벽 메모, 그리고 직접 걸어다니는 3D 비치 빌라가 차례로 열릴 예정입니다.",
        adminDesc:
          "다음 제작 순서는 1F KitchenBar 'My Recipes'입니다. 새 아카이브 추가 시 LOCAL_BACKUP_KEYS 등록과 쓰기 실패 롤백 확인을 반드시 챙기세요.",
      },
    ],
    [stats.booksCount, stats.foodsCount, stats.moviesCount],
  );

  const selectedRoom = floorRooms.find((r) => r.id === selectedRoomId) ?? floorRooms[0];
  const selectedControl =
    GUEST_CONTROLS.find((c) => c.id === selectedControlId) ?? GUEST_CONTROLS[0];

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
  }, [chapterIdx, edition]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (certificate) {
          setCertificate(null);
          return;
        }
        handleClose();
      } else if (e.key === "ArrowRight" && !certificate) {
        setChapterIdx((prev) => Math.min(totalChapters - 1, prev + 1));
      } else if (e.key === "ArrowLeft" && !certificate) {
        setChapterIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [certificate, handleClose, totalChapters]);

  const jumpTo = (fn: () => void) => {
    setCertificate(null);
    onClose();
    fn();
  };

  const guestDoneCount = guestSignals.filter(Boolean).length;
  const adminDoneCount = adminMilestones.filter(Boolean).length;

  const handleIssueGuestPass = () => {
    if (guestDoneCount < 3) {
      setMissionHint("3개의 스위치를 모두 켜야 유리 입주증이 발급됩니다.");
      return;
    }
    setMissionHint(null);
    setCertificate({
      kind: "resident",
      holderName: nicknameDraft.trim() || "ANONYMOUS VISITOR",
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
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/12 p-2.5 backdrop-blur-[4px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={edition === "admin" ? "SUGARFREEHOUSE Owner Manual" : "SUGARFREEHOUSE Manual"}
    >
      {/* Frosted Acrylic Product Leaflet & Control Console Shell */}
      <div
        className={`relative flex h-[88dvh] w-full max-w-[960px] flex-col overflow-hidden rounded-[22px] border border-white/88 bg-gradient-to-br from-white/62 via-sky-50/46 to-emerald-50/38 break-keep shadow-[0_30px_76px_-18px_rgba(14,74,104,0.28),0_0_0_1px_rgba(255,255,255,0.6),inset_0_1px_1px_rgba(255,255,255,1)] backdrop-blur-[16px] ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Window Chrome */}
        <div className="aero-window-header flex shrink-0 items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/90 ${
                edition === "admin"
                  ? "bg-gradient-to-br from-lime-300 to-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                  : "bg-gradient-to-br from-sky-300 to-cyan-500 shadow-[0_0_10px_rgba(14,165,233,0.45)]"
              }`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-medium text-sky-950">
                  {edition === "admin"
                    ? "SUGARFREEHOUSE · 관리자 설명서"
                    : "SUGARFREEHOUSE · 사용설명서"}
                </h2>
                <span
                  className={`hidden shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-medium tracking-wider uppercase sm:inline-block ${
                    edition === "admin"
                      ? "border-emerald-300/80 bg-emerald-100/65 text-emerald-800"
                      : "border-sky-200/85 bg-white/60 text-sky-800"
                  }`}
                >
                  {edition === "admin" ? "OWNER LV.99" : "VISITOR EDITION"}
                </span>
              </div>
              <p className="truncate font-mono text-[10px] font-light text-sky-900/58">
                {edition === "admin"
                  ? "C:\\SugarFreeHouse\\Owner_Console.hlp"
                  : "C:\\SugarFreeHouse\\Glasshouse_Leaflet.hlp"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setAdminPreviewGuest((prev) => !prev);
                  setChapterIdx(0);
                  setCertificate(null);
                  setMissionHint(null);
                }}
                className="cursor-pointer rounded-lg border border-white/85 bg-white/50 px-2.5 py-1 font-mono text-[10px] font-medium text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-white/82 active:scale-95"
              >
                {adminPreviewGuest ? "← 관리자용으로" : "구경모드 시점 보기"}
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close manual"
              className="flex h-7 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/80 bg-white/38 text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/85 hover:text-white active:scale-95"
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

        {/* Main Split Layout: Left Glass Index Rail + Right Editorial Stage */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Left Index Spine */}
          <aside className="flex shrink-0 flex-col justify-between border-b border-white/65 bg-white/24 p-3 md:w-[216px] md:border-r md:border-b-0 md:p-4">
            <div className="space-y-3">
              {/* Clickable Live Status Micro-Badge */}
              <button
                type="button"
                onClick={() => setStatusIdx((prev) => (prev + 1) % STATUS_CYCLE.length)}
                title="Click to cycle glasshouse status"
                className="hidden w-full cursor-pointer items-center gap-2 rounded-xl border border-white/80 bg-white/48 px-3 py-2 text-left transition-all hover:bg-white/75 md:flex"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-gradient-to-b from-sky-300 to-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]" />
                <div className="min-w-0">
                  <p className="font-mono text-[9px] tracking-widest text-sky-900/50 uppercase">
                    STATUS
                  </p>
                  <p className="truncate font-mono text-[10px] font-medium text-sky-950">
                    {STATUS_CYCLE[statusIdx]}
                  </p>
                </div>
              </button>

              {/* Chapter Navigation */}
              <nav
                aria-label="Manual chapters"
                className="flex gap-1.5 overflow-x-auto md:flex-col md:overflow-visible"
              >
                {chapters.map((ch, idx) => {
                  const active = idx === chapterIdx;
                  return (
                    <button
                      key={ch.num}
                      type="button"
                      onClick={() => {
                        setChapterIdx(idx);
                        setMissionHint(null);
                      }}
                      className={`group flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all md:w-full md:py-2.5 ${
                        active
                          ? edition === "admin"
                            ? "border-emerald-300/90 bg-gradient-to-r from-white/88 to-emerald-50/75 text-emerald-950 shadow-[0_8px_18px_-10px_rgba(16,185,129,0.32)]"
                            : "border-white bg-gradient-to-r from-white/90 to-sky-50/80 text-sky-950 shadow-[0_8px_18px_-10px_rgba(14,165,233,0.3)]"
                          : "border-white/45 bg-white/18 text-sky-900/72 hover:border-white/75 hover:bg-white/46"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium">{ch.title}</p>
                        <p className="hidden font-mono text-[9px] font-light tracking-wider opacity-60 md:block">
                          {ch.sub}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] font-light opacity-60">{ch.num}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Bottom Compact Telemetry Card (Desktop rail only) */}
            <div className="mt-4 hidden space-y-2 rounded-xl border border-white/75 bg-white/36 p-3 font-mono text-[10px] md:block">
              <div className="flex items-center justify-between text-sky-900/65">
                <span>ARCHIVED</span>
                <span className="font-semibold text-sky-950">{totalLogs} LOGS</span>
              </div>
              <div className="flex items-center justify-between text-sky-900/65">
                <span>SEARCH</span>
                <span className="text-sky-950">NOINDEX</span>
              </div>
              <div className="flex items-center justify-between text-sky-900/65">
                <span>SUGAR</span>
                <span className="text-emerald-700">0.00g</span>
              </div>
            </div>
          </aside>

          {/* Right Editorial Content Stage */}
          <div
            ref={stageRef}
            className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6"
          >
            {/* ================================================================
                CHAPTER 01 — WELCOME LEAFLET (Guest) / OWNER BRIEFING (Admin)
               ================================================================ */}
            {chapterIdx === 0 && edition === "guest" && (
              <div className="animate-fade-soft space-y-5">
                {/* Editorial Hero + Interactive Water-Droplet Refraction Lens */}
                <div className="relative overflow-hidden rounded-[18px] border border-white/88 bg-gradient-to-br from-white/74 via-sky-50/52 to-emerald-50/46 p-5 shadow-[0_14px_34px_-14px_rgba(14,116,144,0.2),inset_0_1px_0_rgba(255,255,255,1)] sm:p-6">
                  <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_148px]">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/85 bg-white/75 px-2.5 py-0.5 font-mono text-[10px] font-medium text-sky-800">
                        OFF-GRID GLASSHOUSE · NO. 01
                      </span>
                      <h3 className="mt-3 font-display text-2xl leading-snug font-normal text-sky-950 sm:text-[28px]">
                        신발과 알고리즘은
                        <br />문 앞에 벗어두고 들어오세요.
                      </h3>
                      <p className="mt-1 font-mono text-[11px] font-light text-sky-800/72">
                        welcome to my home — softly encrypted, slightly chaotic.
                      </p>
                    </div>

                    {/* Interactive Glass Droplet Refraction Orb */}
                    <button
                      type="button"
                      onClick={() => setRippleKey((k) => k + 1)}
                      title="Tap to ripple the glass lens"
                      className="group relative mx-auto flex h-32 w-32 cursor-pointer items-center justify-center rounded-full border border-white/95 bg-[radial-gradient(circle_at_32%_28%,rgba(255,255,255,0.98),rgba(186,230,253,0.58)_52%,rgba(167,243,208,0.48)_100%)] shadow-[0_18px_36px_-10px_rgba(14,165,233,0.34),inset_0_2px_6px_rgba(255,255,255,1)] transition-transform hover:scale-105 active:scale-95"
                    >
                      {rippleKey > 0 && (
                        <span
                          key={rippleKey}
                          className="animate-ripple-expand pointer-events-none absolute inset-0 rounded-full border-2 border-sky-300/80"
                        />
                      )}
                      <span className="pointer-events-none absolute top-4 left-6 h-5 w-9 -rotate-24 rounded-full bg-white/75 blur-[1px]" />
                      <div className="text-center">
                        <p className="font-mono text-[9px] tracking-widest text-sky-900/55 uppercase">
                          CLARITY
                        </p>
                        <p className="font-display text-2xl text-sky-950">100%</p>
                        <p className="font-mono text-[9px] text-sky-800/65">TAP LENS</p>
                      </div>
                    </button>
                  </div>

                  {/* Original Translated-Leaflet Intro Copy */}
                  <div className="mt-4 space-y-2.5 border-t border-white/75 pt-4 text-[13.5px] leading-[1.82] font-normal text-sky-950/90">
                    <p>
                      축하합니다! 귀하는 검색엔진에도 걸리지 않는 인터넷의 좁은 유리 틈새를 정확히
                      찾아오셨습니다. 본 공간은{" "}
                      <span className="font-medium text-sky-900">
                        당분 0.00g의 탄산수와 약간의 집착
                      </span>
                      으로 구동되는 소수 지인용 개인 아카이브입니다.
                    </p>
                    <p>
                      무언가를 결제하거나 회원가입할 필요는 전혀 없습니다. 다만 유리창을 너무 세게
                      두드리지 않는 선에서, 주인장이 실온 보관 중인 영화·책·카페·음악을 마음껏
                      둘러보고 가실 수 있습니다.
                    </p>
                  </div>
                </div>

                {/* Appliance Rating Specs Row */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-[14px] border border-white/80 bg-white/46 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <p className="font-mono text-[10px] text-sky-900/55">SUGAR CONTENT</p>
                    <p className="mt-1 font-display text-2xl text-sky-950">0.00 g</p>
                    <p className="mt-0.5 text-[11px] font-light text-sky-900/75">
                      당분 미포함 · 무드만 포함
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-white/80 bg-white/46 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <p className="font-mono text-[10px] text-sky-900/55">ACCESS LEVEL</p>
                    <p className="mt-1 font-display text-2xl text-sky-950">Read-Only</p>
                    <p className="mt-0.5 text-[11px] font-light text-sky-900/75">
                      전 구역 구경 · 방명록 자유 작성
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-white/80 bg-white/46 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <p className="font-mono text-[10px] text-sky-900/55">STAY LIMIT</p>
                    <p className="mt-1 font-display text-2xl text-sky-950">Unlimited</p>
                    <p className="mt-0.5 text-[11px] font-light text-sky-900/75">
                      와이파이 터지는 동안 자유 체류
                    </p>
                  </div>
                </div>

                {/* Interactive Frosted Glass Wipe Note */}
                <div className="flex flex-col items-start justify-between gap-3 rounded-[14px] border border-white/82 bg-white/42 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10px] tracking-wider text-sky-900/55 uppercase">
                      HIDDEN NOTE BEHIND FROSTED GLASS
                    </p>
                    <p
                      className={`mt-1 text-sm font-medium text-sky-950 transition-all duration-500 ${
                        frostCleared ? "blur-0 opacity-100" : "blur-[5px] opacity-65 select-none"
                      }`}
                    >
                      &ldquo;원래 찾으면 안 되는 곳인데, 결국 와버렸네. 편하게 구경하고 수분 섭취
                      잊지 마세요.&rdquo;
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFrostCleared((prev) => !prev)}
                    className={`shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 font-mono text-[11px] font-medium transition-all active:scale-95 ${
                      frostCleared
                        ? "border-emerald-300 bg-emerald-50/85 text-emerald-900"
                        : "border-sky-300/85 bg-white/75 text-sky-950 hover:bg-white"
                    }`}
                  >
                    {frostCleared ? "서리 다시 끼우기" : "유리창 닦기 ✦"}
                  </button>
                </div>
              </div>
            )}

            {chapterIdx === 0 && edition === "admin" && (
              <div className="animate-fade-soft space-y-5">
                <div className="rounded-[18px] border border-emerald-200/85 bg-gradient-to-br from-white/78 via-emerald-50/48 to-sky-50/46 p-5 shadow-[0_14px_34px_-14px_rgba(16,185,129,0.2),inset_0_1px_0_rgba(255,255,255,1)] sm:p-6">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-100/70 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-900">
                    OWNER CLEARANCE LV.99 · ALL WRITE LOCKS OPEN
                  </span>
                  <h3 className="mt-3 font-display text-2xl leading-snug font-normal text-sky-950 sm:text-[28px]">
                    수상할 정도로 깔끔한 폴더들의 주인장,
                    <br />
                    관제실에 오신 것을 환영합니다.
                  </h3>
                  <p className="mt-1 font-mono text-[11px] font-light text-emerald-800/80">
                    sweet on the surface, pristine in the source code.
                  </p>

                  <div className="mt-4 space-y-2.5 border-t border-white/75 pt-4 text-[13.5px] leading-[1.82] font-normal text-sky-950/90">
                    <p>
                      현재 관리자 잠금이 해제되어 영화·독서·음식 아카이브의{" "}
                      <span className="font-medium text-emerald-900">
                        글쓰기·수정·삭제·즐겨찾기·재관람(+1)
                      </span>
                      , 캘린더 비공개 일정 등록, 그리고 방명록 청소(삭제) 권한이 모두 열려 있습니다.
                    </p>
                    <p>
                      지금은 브라우저 로컬 저장소 기반의 1단계 제작 모드입니다. 4a단계에서 진짜
                      로그인(Supabase Auth)을 붙이기 전까지는 현재 자물쇠를 로컬 작업용으로만
                      사용하고, 기록이 쌓일 때마다{" "}
                      <span className="font-medium text-sky-900">Export JSON</span>으로 원본을
                      챙겨두세요.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-[14px] border border-emerald-200/75 bg-white/52 p-3.5">
                    <p className="font-mono text-[10px] text-emerald-800/70">WRITE PERMISSION</p>
                    <p className="mt-1 font-display text-2xl text-emerald-950">Unlocked</p>
                    <p className="mt-0.5 text-[11px] font-light text-sky-900/75">
                      전 아카이브 편집 · 방명록 삭제
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-white/80 bg-white/52 p-3.5">
                    <p className="font-mono text-[10px] text-sky-900/55">CALENDAR DEFAULT</p>
                    <p className="mt-1 font-display text-2xl text-sky-950">Private</p>
                    <p className="mt-0.5 text-[11px] font-light text-sky-900/75">
                      새 일정 기본 비공개 (실수 방지)
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-amber-200/80 bg-amber-50/45 p-3.5">
                    <p className="font-mono text-[10px] text-amber-800/80">DEPLOY GUARD</p>
                    <p className="mt-1 font-display text-2xl text-amber-950">Local Only</p>
                    <p className="mt-0.5 text-[11px] font-light text-amber-900/80">
                      4a단계 Auth 전 공개 배포 금지
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================
                CHAPTER 02 — INTERACTIVE 2-FLOOR GLASSHOUSE BLUEPRINT
               ================================================================ */}
            {chapterIdx === 1 && (
              <div className="animate-fade-soft space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] tracking-widest text-sky-900/55 uppercase">
                      {edition === "admin"
                        ? "ARCHITECTURAL INVENTORY · 3 / 9 OPEN"
                        : "INTERACTIVE FLOOR SCHEMATIC · TAP ANY ZONE"}
                    </p>
                    <h3 className="mt-0.5 font-display text-2xl text-sky-950">
                      {edition === "admin" ? "2층 빌라 건축 현황도" : "2층 유리 빌라 공간 구조도"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpTo(onEnterHouse)}
                    className="aero-aqua-btn cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white transition-transform hover:scale-[1.03] active:scale-95"
                  >
                    <span className="relative z-10">빌라 내부 입장 →</span>
                  </button>
                </div>

                {/* Translucent Architectural Grid Schematic */}
                <div className="rounded-[18px] border border-white/85 bg-[linear-gradient(to_right,rgba(14,165,233,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(14,165,233,0.06)_1px,transparent_1px)] bg-[size:20px_20px] bg-white/44 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.98)]">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {floorRooms.map((room) => {
                      const active = room.id === selectedRoom.id;
                      const isUpcoming = room.id === "upcoming";
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => setSelectedRoomId(room.id)}
                          className={`group flex cursor-pointer flex-col justify-between rounded-[14px] border p-3.5 text-left transition-all active:scale-[0.99] ${
                            isUpcoming ? "sm:col-span-2 lg:col-span-2" : ""
                          } ${
                            active
                              ? "border-sky-400/90 bg-gradient-to-br from-white/92 via-sky-50/85 to-emerald-50/75 shadow-[0_12px_24px_-12px_rgba(14,165,233,0.34)]"
                              : "border-white/80 bg-white/55 hover:border-white hover:bg-white/80"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md border border-sky-200/80 bg-sky-50/85 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-sky-900">
                              {room.floor} · {room.zone}
                            </span>
                            <span
                              className={`h-2 w-2 rounded-full ${
                                isUpcoming ? "bg-sky-300" : "bg-emerald-400"
                              }`}
                            />
                          </div>
                          <div className="mt-3">
                            <p className="text-sm font-semibold text-sky-950">{room.name}</p>
                            <p className="mt-0.5 font-mono text-[10px] font-light text-sky-900/65">
                              {room.countLabel} · {room.status}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Room Detail Inspector Drawer */}
                <div className="rounded-[16px] border border-white/88 bg-white/62 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,1)] sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-900/10 pb-3">
                    <div>
                      <span className="font-mono text-[10px] text-sky-700">
                        SELECTED ZONE · {selectedRoom.floor} / {selectedRoom.zone}
                      </span>
                      <h4 className="text-base font-semibold text-sky-950">{selectedRoom.name}</h4>
                    </div>
                    <span className="rounded-lg border border-white/85 bg-white/75 px-2.5 py-1 font-mono text-[11px] font-medium text-sky-900">
                      {edition === "admin" ? selectedRoom.storageKey : selectedRoom.countLabel}
                    </span>
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed font-normal text-sky-950/90">
                    {edition === "admin" ? selectedRoom.adminDesc : selectedRoom.guestDesc}
                  </p>
                </div>
              </div>
            )}

            {/* ================================================================
                CHAPTER 03 — OPERATING CONTROLS (Guest) / STORAGE TELEMETRY (Admin)
               ================================================================ */}
            {chapterIdx === 2 && edition === "guest" && (
              <div className="animate-fade-soft space-y-5">
                <div>
                  <p className="font-mono text-[10px] tracking-widest text-sky-900/55 uppercase">
                    APPLIANCE OPERATING CONTROLS · SELECT BUTTON
                  </p>
                  <h3 className="mt-0.5 font-display text-2xl text-sky-950">
                    각 부위의 명칭 및 사용법
                  </h3>
                </div>

                {/* 4 Interactive Glass Control Pads */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {GUEST_CONTROLS.map((ctrl) => {
                    const active = ctrl.id === selectedControl.id;
                    return (
                      <button
                        key={ctrl.id}
                        type="button"
                        onClick={() => setSelectedControlId(ctrl.id)}
                        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border p-4 text-center transition-all active:scale-95 ${
                          active
                            ? "border-sky-400/90 bg-gradient-to-b from-white/92 to-sky-50/85 shadow-[0_12px_24px_-12px_rgba(14,165,233,0.34)]"
                            : "border-white/75 bg-white/44 hover:bg-white/72"
                        }`}
                      >
                        <span className="flex h-11 min-w-11 items-center justify-center rounded-xl border border-white/90 bg-gradient-to-b from-white/95 to-sky-100/75 px-2.5 font-mono text-sm font-semibold text-sky-950 shadow-xs">
                          {ctrl.badge}
                        </span>
                        <span className="text-xs font-medium text-sky-950">{ctrl.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Control Explanation Card */}
                <div className="rounded-[16px] border border-white/88 bg-white/60 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,1)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-base font-semibold text-sky-950">{selectedControl.name}</h4>
                    <span className="rounded-md border border-sky-200/80 bg-sky-50/80 px-2 py-0.5 font-mono text-[10px] text-sky-800">
                      위치: {selectedControl.loc}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[13.5px] leading-[1.8] font-normal text-sky-950/90">
                    {selectedControl.desc}
                  </p>
                  <p className="mt-3 rounded-lg border border-white/80 bg-white/55 px-3 py-2 font-mono text-[11px] text-sky-900/75">
                    {selectedControl.note}
                  </p>
                </div>

                {/* Sleek Pirated-Frequency / Private Notice Footer */}
                <div className="flex flex-col items-start justify-between gap-3 rounded-[16px] border border-sky-200/85 bg-gradient-to-r from-sky-100/55 via-white/65 to-emerald-100/45 p-4 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3">
                    <Image
                      src="/images/guestbook-apple-blue.png"
                      alt="Guestbook"
                      width={34}
                      height={42}
                      className="h-10 w-auto shrink-0 object-contain"
                    />
                    <div className="text-xs leading-relaxed text-sky-950">
                      <p className="font-semibold">비공개 주파수 안내 · DO NOT TAP ON THE GLASS</p>
                      <p className="font-light text-sky-900/80">
                        본 주소는 소수 지인에게만 열려 있습니다. 검색엔진 진입은 차단되어 있으며,
                        인사말은 파란 유리 사과에 편하게 남겨주세요.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpTo(onOpenGuestbook)}
                    className="shrink-0 cursor-pointer rounded-xl border border-white/90 bg-white/80 px-3.5 py-2 text-xs font-semibold text-sky-950 shadow-xs transition-all hover:bg-white active:scale-95"
                  >
                    방명록 열기 →
                  </button>
                </div>
              </div>
            )}

            {chapterIdx === 2 && edition === "admin" && (
              <div className="animate-fade-soft space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] tracking-widest text-emerald-800/70 uppercase">
                      LIVE LOCAL STORAGE & SAFETY TELEMETRY
                    </p>
                    <h3 className="mt-0.5 font-display text-2xl text-sky-950">
                      실시간 용량 · 보안 상태 관제판
                    </h3>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${storageHealth.tone}`}
                  >
                    {storageHealth.label} · {storageInfo.usedKb} KB / 5,000 KB
                  </span>
                </div>

                {/* Live Storage Meter */}
                <div className="rounded-[16px] border border-white/88 bg-white/58 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,1)]">
                  <div className="flex items-center justify-between font-mono text-[11px] text-sky-900/75">
                    <span>BROWSER STORAGE FOOTPRINT (UTF-16 EST.)</span>
                    <span className="font-semibold text-sky-950">
                      {Math.round(storagePercent)}%
                    </span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full border border-white/85 bg-white/65">
                    <div
                      style={{ width: `${storagePercent}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 transition-all"
                    />
                  </div>

                  {/* Per-Key KB Breakdown */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4">
                    {storageInfo.perKey.map((item) => (
                      <div
                        key={item.key}
                        className="flex flex-col justify-between rounded-xl border border-white/80 bg-white/55 px-2.5 py-2"
                      >
                        <span className="truncate text-sky-900/65">{item.key}</span>
                        <span className="mt-0.5 text-xs font-semibold text-sky-950">
                          {item.kb} KB
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active Safeguards Status Grid */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    { name: "쓰기 실패 롤백 · 안전 Merge 복구", state: "ACTIVE" },
                    { name: "이미지 EXIF 제거 · 1MB · SVG 차단", state: "ACTIVE" },
                    { name: "NOINDEX 검색 차단 · 기본 보안 헤더", state: "ACTIVE" },
                    { name: "캘린더 PRIVATE · 방명록 즉시공개", state: "ACTIVE" },
                  ].map((guard) => (
                    <div
                      key={guard.name}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/48 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-normal text-sky-950">{guard.name}</span>
                      <span className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50/85 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-800">
                        {guard.state}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Quick Owner Backup / Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-emerald-200/80 bg-gradient-to-r from-emerald-50/75 via-white/70 to-sky-50/70 p-4">
                  <div className="text-xs leading-relaxed text-sky-950">
                    <p className="font-semibold">원본 = 내 JSON 백업 파일</p>
                    <p className="font-light text-sky-900/80">
                      월 1회 Export JSON 후 맥 로컬 + 외부 클라우드 1곳에 이중 보관하세요. Import
                      JSON은 기존 기록을 지우지 않고 안전하게 합칩니다.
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

            {/* ================================================================
                CHAPTER 04 — LIVE PULSE + INTERACTIVE HOLOGRAPHIC CERTIFICATE
               ================================================================ */}
            {chapterIdx === 3 && edition === "guest" && (
              <div className="animate-fade-soft space-y-5">
                {/* Live Glasshouse Telemetry Strip */}
                <div className="grid grid-cols-3 gap-2.5 rounded-[16px] border border-white/85 bg-white/52 p-3.5 text-center font-mono shadow-[inset_0_1px_0_rgba(255,255,255,1)]">
                  <div className="rounded-xl border border-white/75 bg-white/45 py-2.5">
                    <p className="text-[9px] text-sky-900/55">CINEMA</p>
                    <p className="mt-0.5 font-display text-xl text-sky-950">
                      {stats.moviesCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/75 bg-white/45 py-2.5">
                    <p className="text-[9px] text-sky-900/55">READING</p>
                    <p className="mt-0.5 font-display text-xl text-sky-950">{stats.booksCount}</p>
                  </div>
                  <div className="rounded-xl border border-white/75 bg-white/45 py-2.5">
                    <p className="text-[9px] text-sky-900/55">DINING</p>
                    <p className="mt-0.5 font-display text-xl text-sky-950">{stats.foodsCount}</p>
                  </div>
                </div>

                {/* Original Glass Switchboard -> Holographic Resident Card */}
                <div className="rounded-[18px] border border-white/88 bg-gradient-to-br from-white/72 via-sky-50/54 to-emerald-50/48 p-5 shadow-[0_14px_34px_-14px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,1)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] tracking-widest text-sky-800/70 uppercase">
                        OFF-GRID RESIDENT REGISTRATION
                      </p>
                      <h3 className="mt-0.5 font-display text-2xl text-sky-950">
                        무가당 유리 입주증 발급기
                      </h3>
                    </div>
                    <span className="rounded-full border border-sky-200/85 bg-white/75 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-sky-900">
                      SIGNAL {guestDoneCount} / 3
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs font-light text-sky-900/80">
                    아래 3개의 확인 스위치를 모두 켜고 닉네임을 적으면, 오늘 날짜가 각인된 투명
                    홀로그램 입주증을 즉시 발급해 드립니다.
                  </p>

                  {/* 3 Tactile Aqua Hardware Switches */}
                  <div className="mt-4 space-y-2">
                    {[
                      "SIGNAL 01 · 우측 플레이어에서 음악을 한 곡 이상 틀어보았다 (혹은 지금 틀 예정이다)",
                      "SIGNAL 02 · 1층 혹은 2층 아카이브 방을 하나 이상 구경해 보았다",
                      "SIGNAL 03 · 파란 유리 사과 방명록에 조용히 흔적을 남겼다 (혹은 남길 것이다)",
                    ].map((label, idx) => {
                      const on = guestSignals[idx];
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setMissionHint(null);
                            setGuestSignals((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            });
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                            on
                              ? "border-emerald-300/90 bg-white/88 text-sky-950 shadow-xs"
                              : "border-white/75 bg-white/42 text-sky-900/80 hover:bg-white/68"
                          }`}
                        >
                          <span className="font-normal">{label}</span>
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

                  {/* Optional Nickname + Issue Button */}
                  <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                    <input
                      type="text"
                      maxLength={20}
                      value={nicknameDraft}
                      onChange={(e) => setNicknameDraft(e.target.value)}
                      placeholder="입주증에 새길 닉네임 (선택 · 미입력 시 익명)"
                      aria-label="Nickname for resident pass"
                      className="h-10 min-w-0 flex-1 rounded-xl border border-white/85 bg-white/65 px-3.5 text-[15px] font-light text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleIssueGuestPass}
                      className="aero-aqua-btn flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl px-5 text-xs font-semibold tracking-wide text-white transition-transform hover:scale-[1.02] active:scale-95"
                    >
                      <span className="relative z-10">입주증 발급받기 ✦</span>
                    </button>
                  </div>

                  {missionHint && (
                    <p className="mt-2.5 rounded-lg border border-amber-200/85 bg-amber-50/75 px-3 py-1.5 text-[11px] text-amber-900">
                      {missionHint}
                    </p>
                  )}
                </div>

                <p className="text-center font-mono text-[10px] font-light text-sky-900/55">
                  End of transmission — stay hydrated.
                </p>
              </div>
            )}

            {chapterIdx === 3 && edition === "admin" && (
              <div className="animate-fade-soft space-y-5">
                <div className="rounded-[18px] border border-emerald-200/85 bg-gradient-to-br from-white/76 via-emerald-50/48 to-sky-50/48 p-5 shadow-[0_14px_34px_-14px_rgba(16,185,129,0.22),inset_0_1px_0_rgba(255,255,255,1)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] tracking-widest text-emerald-800/75 uppercase">
                        ARCHITECT ROADMAP SWITCHBOARD
                      </p>
                      <h3 className="mt-0.5 font-display text-2xl text-sky-950">
                        빌라 완성 마일스톤 & 건축가 인증서
                      </h3>
                    </div>
                    <span className="rounded-full border border-emerald-300/85 bg-white/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-900">
                      {adminDoneCount} / 3 CHECKED
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {[
                      "STAGE 1 · 내부 아카이브 9종 완성하기 (현재 3/9 · 다음은 1F My Recipes)",
                      "STAGE 3 · 블렌더 2층 유리 비치 빌라(.glb) & 1인칭 터치 탐험 연결하기",
                      "STAGE 4 · 4a(Supabase) → 4b(Cloudflare R2) → 4c(Vercel) 1호점 실배포",
                    ].map((label, idx) => {
                      const on = adminMilestones[idx];
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() =>
                            setAdminMilestones((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            })
                          }
                          className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                            on
                              ? "border-emerald-300/90 bg-white/88 text-emerald-950 shadow-xs"
                              : "border-white/75 bg-white/44 text-sky-900/80 hover:bg-white/72"
                          }`}
                        >
                          <span className="font-normal">{label}</span>
                          <span
                            className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                              on ? "bg-emerald-500" : "bg-sky-900/20"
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

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/75 pt-4">
                    <span className="font-mono text-[10px] text-sky-900/65">
                      TOTAL ARCHIVED: {totalLogs} LOGS · 2호점(my-cyworld-chat) 완전 분리 유지
                    </span>
                    <button
                      type="button"
                      onClick={handleIssueArchitectPass}
                      className="aero-start-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    >
                      <span className="relative z-10">건축가 인증서 보기 ✦</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-[14px] border border-white/80 bg-white/48 p-4 text-xs leading-relaxed text-sky-950/85">
                  <p className="font-mono text-[10px] font-semibold tracking-wider text-sky-900/60 uppercase">
                    PRE-LAUNCH REMINDERS
                  </p>
                  <ul className="mt-1.5 space-y-1 font-light">
                    <li>· 모든 비밀 키(.env.local)는 채팅·GitHub 업로드 절대 금지</li>
                    <li>· 4c 배포 시 Private GitHub Updates 토큰 만료일을 캘린더에 기재</li>
                    <li>· 2호점(5단계)은 별도 폴더·저장소·Supabase로 끝까지 분리</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Prev / Next Strip */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/70 bg-white/30 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            disabled={chapterIdx === 0}
            onClick={() => setChapterIdx((prev) => Math.max(0, prev - 1))}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/85 bg-white/58 px-3 font-mono text-[11px] font-medium text-sky-950 transition-all hover:bg-white/88 disabled:cursor-not-allowed disabled:opacity-35"
          >
            ‹ Prev
          </button>

          <span className="font-mono text-[10px] font-light text-sky-900/65">
            CHAPTER {chapters[chapterIdx]?.num} / 0{totalChapters} ·{" "}
            {chapters[chapterIdx]?.sub}
          </span>

          <button
            type="button"
            disabled={chapterIdx === totalChapters - 1}
            onClick={() => setChapterIdx((prev) => Math.min(totalChapters - 1, prev + 1))}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/85 bg-white/58 px-3 font-mono text-[11px] font-medium text-sky-950 transition-all hover:bg-white/88 disabled:cursor-not-allowed disabled:opacity-35"
          >
            Next ›
          </button>
        </div>

        {/* Holographic Acrylic Certificate Popup */}
        {certificate && (
          <div
            className="animate-backdrop-in absolute inset-0 z-20 flex items-center justify-center bg-sky-950/18 p-4 backdrop-blur-[4px]"
            onClick={() => setCertificate(null)}
          >
            <div
              className={`animate-modal-pop relative w-full max-w-[400px] overflow-hidden rounded-[22px] border-2 border-white/95 p-6 shadow-[0_28px_64px_-14px_rgba(14,74,104,0.38),inset_0_2px_2px_rgba(255,255,255,1)] ${
                certificate.kind === "architect"
                  ? "bg-gradient-to-br from-white/94 via-emerald-100/86 to-sky-100/86"
                  : "bg-gradient-to-br from-white/94 via-sky-100/88 to-emerald-100/84"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Subtle Holographic Prism Light Sweep */}
              <div
                aria-hidden="true"
                className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent"
              />

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="rounded-full border border-white/90 bg-white/75 px-2.5 py-0.5 font-mono text-[9px] font-semibold tracking-widest text-sky-900 uppercase">
                    {certificate.kind === "architect"
                      ? "MASTER ARCHITECT PASS"
                      : "OFF-GRID RESIDENT PASS"}
                  </span>
                  <span className="font-mono text-[10px] font-medium text-sky-800/80">
                    {certificate.serialNo}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/70 shadow-sm">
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

                <p className="mt-4 text-xs leading-relaxed font-normal text-sky-950/88">
                  {certificate.kind === "architect"
                    ? "본 인증서는 SUGARFREEHOUSE 2층 유리 비치 빌라의 최고 건축가 권한을 증명합니다. 오늘도 백업과 함께 맑은 하루 되세요."
                    : "본 인증서는 귀하가 SUGARFREEHOUSE의 모든 안내를 통과한 정식 무가당 입주민임을 증명합니다. 와이파이가 닿는 날이면 언제든 다시 놀러 오세요."}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/85 bg-white/55 p-2.5 text-center font-mono text-[10px]">
                  <div>
                    <p className="text-[8px] text-sky-900/50">ISSUED</p>
                    <p className="font-medium text-sky-950">{certificate.issuedAt}</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-sky-900/50">SUGAR</p>
                    <p className="font-medium text-emerald-700">0.00g</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-sky-900/50">LOGS</p>
                    <p className="font-medium text-sky-950">{totalLogs}</p>
                  </div>
                </div>

                <div className="mt-4 flex justify-end gap-2">
                  {certificate.kind === "resident" && (
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenGuestbook)}
                      className="cursor-pointer rounded-xl border border-white/90 bg-white/75 px-3 py-1.5 text-xs font-medium text-sky-950 hover:bg-white"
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
