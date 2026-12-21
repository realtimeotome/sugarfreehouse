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

interface MiniPopupState {
  title: string;
  tag: string;
  body: string;
  footnote?: string;
  actionLabel?: string;
  onAction?: () => void;
  isCertificate?: boolean;
}

const GUEST_PAGES = [
  { num: "01", label: "입장권 · 효능", en: "ADMISSION" },
  { num: "02", label: "공간 도감", en: "ALBUM" },
  { num: "03", label: "행복 · 주의", en: "GUIDE" },
  { num: "04", label: "3대 미션", en: "PLAY" },
  { num: "05", label: "사양 · FAQ", en: "DISC" },
] as const;

const ADMIN_PAGES = [
  { num: "01", label: "출입증 · 효능", en: "CLEARANCE" },
  { num: "02", label: "아카이브 도감", en: "INVENTORY" },
  { num: "03", label: "운영 · 경고", en: "OPS RULE" },
  { num: "04", label: "완성 3대 미션", en: "ROADMAP" },
  { num: "05", label: "용량 · 퀵런처", en: "CONSOLE" },
] as const;

const GUEST_ALBUM_ITEMS = [
  {
    code: "001",
    name: "메인 바탕화면",
    en: "SUGARFREE OS / Desktop",
    price: "관람료 0원",
    status: "개방됨",
    tag: "MAIN",
    desc: "맑은 하늘과 초투명 유리 위젯이 떠 있는 시작 화면. 우측 상단 × 버튼을 누르면 위젯이 싹 사라져서 배경만 멍하니 구경할 수 있다.",
    tip: "서울 실시간 날씨, Git 업데이트, 6곡 음악 플레이어가 살아 움직입니다.",
  },
  {
    code: "002",
    name: "1F 거실 · 영화 기록",
    en: "Cinema Archive (TV)",
    price: "무가당 100%",
    status: "개방됨",
    tag: "1F TV",
    desc: "별점과 재관람 횟수(↻ ×N)가 차곡차곡 쌓여 있는 유리 주얼케이스. 심란할 땐 영화 목록을 훑어보며 한숨 돌려 보면 어떨까?",
    tip: "목록은 텍스트로 깔끔하게, 개별 영화를 눌러야 포스터가 열립니다.",
  },
  {
    code: "003",
    name: "2F 서재 · 독서 기록",
    en: "Reading Archive (Bookshelf)",
    price: "쪽수 비례 책등",
    status: "개방됨",
    tag: "2F SHELF",
    desc: "책의 쪽수에 따라 두께가 달라지는 반투명 유리 책장. 밑줄 친 문장이 유리 상자 안에 곱게 보관되어 있다.",
    tip: "팝업 오른쪽 위 Shelf 아이콘을 누르면 유리 책장 뷰로 변신합니다!",
  },
  {
    code: "004",
    name: "1F 다이닝 · 먹은 거",
    en: "Dining Archive (DiningTable)",
    price: "칼로리 미표기",
    status: "개방됨",
    tag: "1F CAFE",
    desc: "카페, 파스타, 디저트, 심야 라멘이 모여 있는 유리 메뉴판. 사진 비율을 절대 자르지 않고 원본 그대로 보여준다.",
    tip: "상세 화면의 Open Map ↗ 버튼으로 실제 지도 위치도 볼 수 있습니다.",
  },
  {
    code: "005",
    name: "미개방 공사 구역",
    en: "Recipes · Beauty · Scrapbook · Closet · Bed",
    price: "입주 예정",
    status: "건축 중",
    tag: "NEXT 6",
    desc: "레시피 북, 뷰티·향수, 스크랩북, 위시리스트 & 룩북, 새벽 일기장, 그리고 2층 유리 비치 빌라 3D 모델이 순차적으로 연결될 예정.",
    tip: "우측 Updates 위젯을 보면 주인장이 밤새 무엇을 고쳤는지 실시간으로 뜹니다.",
  },
] as const;

const GUEST_HAPPINESS_LIST = [
  { badge: "ⓐ", text: "우측 상단 × 버튼 눌러 월페이퍼 모드로 멍 때리기" },
  { badge: "ⓑ", text: "Music 위젯 재생 버튼 누르고 6곡 플레이리스트 틀어놓기" },
  { badge: "ⓒ", text: "좌측 파란 유리 사과(Guestbook) 클릭해서 흔적 남기기" },
  { badge: "ⓓ", text: "하단 광택 초록 Start! 버튼 눌러 3D 빌라 공간으로 점프하기" },
  { badge: "ⓔ", text: "Reading Archive 우상단 Shelf 눌러 유리 책등 두께 구경하기" },
  { badge: "ⓕ", text: "Dining Archive에서 맛있어 보이는 메뉴 사진 훔쳐보기" },
  { badge: "ⓖ", text: "Calendar · Weather 팝업에서 화살표 눌러 서울 날씨 슬라이드 보기" },
  { badge: "ⓗ", text: "아무 이유 없이 투명 유리 버튼 눌러보며 Y2K 감성 충전하기" },
] as const;

const ADMIN_OPS_LIST = [
  { badge: "ⓐ", text: "기록을 여러 개 추가한 날엔 Owner Mode → Export JSON으로 백업하기" },
  { badge: "ⓑ", text: "내보낸 JSON 파일이 진짜 원본! 맥 + 외부 클라우드 1곳에 이중 보관하기" },
  { badge: "ⓒ", text: "Import JSON은 기존 기록을 덮어쓰지 않고 ID 기준 안전 병합(Merge)됨" },
  { badge: "ⓓ", text: "캘린더 일정은 기본값이 Private(비공개) — 공개할 것만 Public 선택" },
  { badge: "ⓔ", text: "사진은 자동 EXIF 위치정보 삭제 · 투명 PNG 흰 배경 · 1MB 이하 압축 적용" },
  { badge: "ⓕ", text: "4a단계(Supabase 진짜 로그인) 연결 전까지는 인터넷 공개 배포 금지" },
  { badge: "ⓖ", text: "비밀 키(.env)는 채팅창·GitHub 절대 금지, 로컬 .env.local에만 직접 입력" },
] as const;

const GUEST_FAQ_ITEMS = [
  {
    q: "이 사이트는 대체 무엇을 하는 곳인가요?",
    a: "확실한 건 여기가 검색엔진에 걸리지 않는 소수 지인 전용 개인 아카이브라는 것입니다. 영화·책·카페·음악을 투명한 2층 유리 비치 빌라 안에 모아두는 프로젝트예요.",
  },
  {
    q: "왜 글쓰기나 수정 버튼이 안 보이나요?",
    a: "관람객(READ-ONLY) 모드에서는 눈으로 구경하고, 필터링하고, 검색하고, 방명록을 남기는 것만 가능합니다. 아카이브 편집과 삭제는 상단 자물쇠를 연 주인장 전용 권한이에요.",
  },
  {
    q: "방명록에 쓴 글은 바로 올라가나요?",
    a: "네! 파란 유리 사과를 눌러 글을 남기면 즉시 반영됩니다. 대댓글도 달 수 있으니 자유롭게 생존신고를 남겨주세요. (단, 청소 권한은 주인장 단독입니다.)",
  },
  {
    q: "3D 비치 빌라는 언제 걸어다닐 수 있나요?",
    a: "현재 1단계 내부 아카이브 팝업을 먼저 꽉 채우는 중이고, 3단계에서 블렌더(.glb) 2층 곡선 유리 빌라와 1인칭 터치 이동을 연결할 예정입니다.",
  },
] as const;

function measureLocalStorageKb(): { usedKb: number; perKey: { key: string; kb: number }[] } {
  if (typeof window === "undefined") return { usedKb: 0, perKey: [] };
  let totalBytes = 0;
  const perKey: { key: string; kb: number }[] = [];
  for (const key of LOCAL_BACKUP_KEYS) {
    try {
      const raw = window.localStorage.getItem(key) ?? "";
      const bytes = raw.length * 2; // UTF-16 approximate browser quota footprint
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

export function ManualModal({
  isAdmin,
  stats,
  onClose,
  onOpenGuestbook,
  onOpenAdmin,
  onEnterHouse,
}: ManualModalProps) {
  // Visitors are locked to Guest Edition; Admins start in Admin Edition and can preview Guest Edition
  const [adminPreviewGuest, setAdminPreviewGuest] = useState(false);
  const edition: ManualEdition = isAdmin && !adminPreviewGuest ? "admin" : "guest";

  const [pageIdx, setPageIdx] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  // Interactive toys state
  const [ticketStamped, setTicketStamped] = useState(false);
  const [selectedAlbumIdx, setSelectedAlbumIdx] = useState(0);
  const [checkedGuide, setCheckedGuide] = useState<Set<string>>(() => new Set());
  const [guestMissions, setGuestMissions] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [adminMissions, setAdminMissions] = useState<[boolean, boolean, boolean]>([
    true,
    false,
    false,
  ]);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [discSpinning, setDiscSpinning] = useState(true);
  const [miniPopup, setMiniPopup] = useState<MiniPopupState | null>(null);

  const pages = edition === "admin" ? ADMIN_PAGES : GUEST_PAGES;
  const totalPages = pages.length;

  const storageInfo = useMemo(() => measureLocalStorageKb(), []);

  const adminAlbumItems = useMemo(
    () => [
      {
        code: "001",
        name: "Cinema Archive (1F TV)",
        en: "sugarfreehouse_movies_v1",
        price: `${stats.moviesCount}편 보관`,
        status: "구현 완료",
        tag: "DONE",
        desc: "Watched / Watchlist 2탭, 연도·무드 태그, 재관람(↻ ×N), 상세 주얼케이스 포스터(object-contain). 쓰기 실패 롤백 적용됨.",
        tip: "4a단계에서 Supabase `movies` & `movie_tags` 테이블로 이관됩니다.",
      },
      {
        code: "002",
        name: "Reading Archive (2F 책장)",
        en: "sugarfreehouse_books_v1",
        price: `${stats.booksCount}권 보관`,
        status: "구현 완료",
        tag: "DONE",
        desc: "Finished / Reading / To Read 3탭, Index ↔ Shelf 유리 책등 두께 자동 계산, 밑줄 인용구, 원클릭 상태 전환 지원.",
        tip: "4a단계에서 Supabase `books` & `book_tags` 테이블로 이관됩니다.",
      },
      {
        code: "003",
        name: "Dining Archive (1F 식탁)",
        en: "sugarfreehouse_foods_v1",
        price: `${stats.foodsCount}곳 보관`,
        status: "구현 완료",
        tag: "DONE",
        desc: "Visited / Want to Try 2탭, Cards ↔ Index 뷰, 카테고리·지도 링크(nofollow)·재방문 카운트 지원.",
        tip: "4a단계에서 동네·날짜·지도 링크 항목별 공개 옵션 추가 예정.",
      },
      {
        code: "004",
        name: "남은 6개 아카이브",
        en: "Recipes · Beauty · Scrapbook · Closet · Bed · Hall",
        price: "6종 대기중",
        status: "다음 순서",
        tag: "STAGE 1",
        desc: "다음 순서는 1F KitchenBar 'My Recipes'! 새 아카이브를 만들 때마다 반드시 LOCAL_BACKUP_KEYS에 키를 등록하고 safeLocalStorageSet 반환값을 확인한다.",
        tip: "AGENTS.md 규칙 덕분에 커밋마다 PROJECT_SPEC.md 최상단이 자동 갱신됩니다.",
      },
      {
        code: "005",
        name: "2F SecretPortal · 2호점",
        en: "my-cyworld-chat (port 3001)",
        price: "완전 분리",
        status: "5단계 예정",
        tag: "SECRET",
        desc: "비밀 AI 채팅방은 폴더·GitHub·Vercel·Supabase 모두 1호점과 완전 분리 운영. 관리자 로그인 상태일 때만 2F 침실 포털 버튼이 노출된다.",
        tip: "Supabase Auth(MFA) 또는 Vercel Authentication + OpenRouter ZDR(도구 OFF) 예정.",
      },
    ],
    [stats.booksCount, stats.foodsCount, stats.moviesCount],
  );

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
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [pageIdx, edition]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (miniPopup) {
          setMiniPopup(null);
          return;
        }
        handleClose();
      } else if (e.key === "ArrowRight" && !miniPopup) {
        setPageIdx((prev) => Math.min(totalPages - 1, prev + 1));
      } else if (e.key === "ArrowLeft" && !miniPopup) {
        setPageIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose, miniPopup, totalPages]);

  const toggleGuideItem = (badge: string) => {
    setCheckedGuide((prev) => {
      const next = new Set(prev);
      if (next.has(badge)) next.delete(badge);
      else next.add(badge);
      return next;
    });
  };

  const activeAlbumList = edition === "admin" ? adminAlbumItems : GUEST_ALBUM_ITEMS;
  const activeAlbumItem = activeAlbumList[selectedAlbumIdx] ?? activeAlbumList[0];

  const guestMissionCount = guestMissions.filter(Boolean).length;
  const adminMissionCount = adminMissions.filter(Boolean).length;

  const tickerText =
    edition === "admin"
      ? "✦ OWNER CLEARANCE LV.99 UNLOCKED ✦ 확실한 건 이 빌라의 모든 편집 권한이 지금 당신 손끝에 있다는 것입니다 ✦ 기억력에 기대지 마시고 월 1회 JSON 백업에 기대세요 ✦ 캘린더 기본값 PRIVATE ✦ 4a단계 전 공개 배포 금지 ✦ "
      : "✦ ZERO SUGAR · 100% WHIMSY ✦ 확실한 건 당신이 지금 지구상에서 가장 투명한 비치 빌라에 접속했다는 것입니다 ✦ 벽에 기대지 마시고 아카이브에 기대세요 ✦ 검색엔진 출입금지 구역 (NOINDEX) ✦ 지인도 구경할 권리가 있다 ✦ ";

  const triggerQuickJump = (fn: () => void) => {
    setMiniPopup(null);
    onClose();
    fn();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/12 p-2.5 backdrop-blur-[4px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={edition === "admin" ? "SUGARFREE OS Owner Manual" : "SUGARFREE OS User Manual"}
    >
      {/* Large Crystal Frutiger Aero Manual Window */}
      <div
        className={`relative flex h-[90dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-[20px] border border-white/85 bg-sky-50/38 shadow-[0_28px_70px_-14px_rgba(14,74,104,0.28),0_0_0_1px_rgba(255,255,255,0.55),inset_0_1px_1px_rgba(255,255,255,0.98)] backdrop-blur-[14px] ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Window Title Bar */}
        <div className="aero-window-header flex shrink-0 items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`h-3 w-3 shrink-0 rounded-full ring-2 ring-white/85 ${
                edition === "admin"
                  ? "bg-gradient-to-br from-lime-300 via-emerald-400 to-teal-500 shadow-[0_0_10px_rgba(16,185,129,0.55)]"
                  : "bg-gradient-to-br from-sky-300 via-cyan-400 to-emerald-400 shadow-[0_0_10px_rgba(14,165,233,0.45)]"
              }`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-medium text-sky-950">
                  {edition === "admin"
                    ? "SUGARFREE OS · 관리자 극비 설명서"
                    : "SUGARFREE OS · 공식 사용설명서"}
                </h2>
                <span
                  className={`hidden shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wider uppercase sm:inline-block ${
                    edition === "admin"
                      ? "border-emerald-300/80 bg-emerald-100/70 text-emerald-800"
                      : "border-sky-200/85 bg-white/55 text-sky-800"
                  }`}
                >
                  {edition === "admin" ? "OWNER · LV.99" : "GUEST EDITION"}
                </span>
              </div>
              <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                {edition === "admin"
                  ? "C:\\SugarFreeHouse\\OWNER_MANUAL_CLASSIFIED.hlp"
                  : "C:\\SugarFreeHouse\\README_WELCOME_GUEST.hlp"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Admin-only quick toggle to preview Guest edition */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setAdminPreviewGuest((prev) => !prev);
                  setPageIdx(0);
                  setSelectedAlbumIdx(0);
                  setMiniPopup(null);
                }}
                className="cursor-pointer rounded-lg border border-white/80 bg-white/45 px-2.5 py-1 font-mono text-[10px] font-medium text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all hover:bg-white/75 active:scale-95"
                title="Switch between Owner Manual and Guest Preview"
              >
                {adminPreviewGuest ? "← 관리자용 복귀" : "구경모드 미리보기"}
              </button>
            )}

            <span className="hidden rounded-md border border-white/70 bg-white/38 px-2 py-0.5 font-mono text-[10px] font-normal text-sky-900/75 sm:inline-block">
              PAGE {pages[pageIdx]?.num} / 0{totalPages}
            </span>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close manual"
              className="flex h-7 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/35 text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/85 hover:text-white active:scale-95"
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

        {/* 2. Silky Frosted Glass Marquee Ticker */}
        <div className="shrink-0 overflow-hidden border-b border-white/65 bg-gradient-to-r from-sky-100/45 via-white/55 to-emerald-100/45 py-1.5">
          <div className="animate-manual-ticker font-mono text-[10px] font-normal tracking-wide text-sky-900/80">
            <span className="pr-8">{tickerText}</span>
            <span className="pr-8" aria-hidden="true">
              {tickerText}
            </span>
          </div>
        </div>

        {/* 3. Page Navigation Tabs */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/60 bg-white/24 px-3 py-2 sm:px-5">
          {pages.map((p, idx) => {
            const active = idx === pageIdx;
            return (
              <button
                key={p.num}
                type="button"
                onClick={() => {
                  setPageIdx(idx);
                  setMiniPopup(null);
                }}
                className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                  active
                    ? edition === "admin"
                      ? "border-emerald-300/90 bg-gradient-to-b from-white/85 to-emerald-50/75 font-medium text-emerald-950 shadow-[0_4px_12px_-4px_rgba(16,185,129,0.28)]"
                      : "border-white bg-gradient-to-b from-white/88 to-sky-50/75 font-medium text-sky-950 shadow-[0_4px_12px_-4px_rgba(14,165,233,0.26)]"
                    : "border-white/55 bg-white/22 font-light text-sky-900/72 hover:bg-white/48"
                }`}
              >
                <span className="font-mono text-[10px] opacity-65">{p.num}</span>
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* 4. Scrollable Page Canvas */}
        <div
          ref={scrollBodyRef}
          className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6"
        >
          {/* ==========================================================
              PAGE 01 — ADMISSION TICKET + MONSTER CAN INTRO + EFFICACY
             ========================================================== */}
          {pageIdx === 0 && (
            <div className="animate-fade-soft mx-auto grid max-w-[880px] grid-cols-1 gap-5 md:grid-cols-[295px_minmax(0,1fr)]">
              {/* Left: Thermal Glass Admission Ticket (Ref #2) */}
              <div className="relative flex flex-col justify-between overflow-hidden rounded-[16px] border border-white/90 bg-gradient-to-b from-white/82 via-sky-50/65 to-white/78 p-4 shadow-[0_14px_34px_-12px_rgba(18,84,116,0.22),inset_0_1px_0_rgba(255,255,255,1)]">
                {/* Top Ticket Header */}
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] font-medium text-sky-900/70">
                    <span>2026-00-00 24:00 (Localhost)</span>
                    <span className="rounded bg-sky-950/8 px-1.5 py-0.5 text-[9px]">
                      {edition === "admin" ? "[주인장 발권]" : "[전체 발권]"}
                    </span>
                  </div>
                  <div className="my-2 border-t border-dashed border-sky-900/25" />

                  <p className="font-mono text-[10px] font-medium tracking-wide text-sky-800/80">
                    {edition === "admin"
                      ? "3D, 관리자 전용 · ALL WRITE ACCESS"
                      : "2D→3D, 전 지인 관람 가능 · READ-ONLY"}
                  </p>

                  <h3 className="mt-1.5 text-[21px] leading-tight font-bold tracking-tight text-sky-950">
                    {edition === "admin"
                      ? "무가당 빌라 주인장 출입증"
                      : "무가당 유리 비치 빌라 (자막)"}
                  </h3>
                  <p className="mt-0.5 font-mono text-[11px] font-normal text-sky-900/72">
                    {edition === "admin"
                      ? "(Owner) SugarFreeHouse Control Pass"
                      : "(Sub.) Confused Zero-Sugar Villa Club"}
                  </p>

                  {/* Inverted High-Contrast Ticket Date Bar (Ref #2 Signature!) */}
                  <div className="mt-3 rounded-md bg-sky-950 px-2.5 py-1.5 font-mono text-[11px] font-medium tracking-tight text-sky-50 shadow-xs">
                    {edition === "admin"
                      ? "2026.00.99 (백업할 땐 언제든 · LV.99)"
                      : "2026.00.32 (심란할 땐 언제든 입장)"}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-xs font-medium text-sky-950">
                    <span>
                      {edition === "admin" ? "내 맥북, 로컬호스트 1번" : "내 방, 모니터 앞 1번"}
                    </span>
                    <span className="font-mono text-[10px] text-sky-700">NO.0001</span>
                  </div>
                </div>

                {/* Perforated Tear Line + Interactive Stamp */}
                <div className="relative mt-4 border-t border-dashed border-sky-900/28 pt-3.5">
                  {ticketStamped && (
                    <div className="animate-stamp-pop pointer-events-none absolute -top-7 right-2 rounded-lg border-2 border-emerald-500/80 bg-white/85 px-2.5 py-1 text-center font-mono text-[10px] font-bold tracking-wider text-emerald-700 shadow-sm backdrop-blur-xs">
                      <div>VERIFIED</div>
                      <div className="text-[8px] font-medium">
                        {edition === "admin" ? "주인장 인증" : "무가당 승인"}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    {/* Crisp Barcode SVG */}
                    <div className="flex h-8 flex-1 items-end gap-[2px] opacity-60" aria-hidden="true">
                      {[3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 2, 1].map((w, i) => (
                        <span
                          key={i}
                          style={{ width: `${w * 2}px` }}
                          className="h-full rounded-[0.5px] bg-sky-950"
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setTicketStamped((prev) => !prev)}
                      className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-medium transition-all active:scale-95 ${
                        ticketStamped
                          ? "border-emerald-300 bg-emerald-100/80 text-emerald-900"
                          : "border-sky-300/85 bg-white/80 text-sky-950 hover:bg-sky-100/75"
                      }`}
                    >
                      {ticketStamped ? "검표 완료 ✓" : "도장 찍기 ✦"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Monster Can Direct-Translation Intro (Ref #3) + Efficacy Signboard (Ref #8) */}
              <div className="flex flex-col gap-4">
                {/* Monster Ultra Can Poetry Box (Ref #3) */}
                <div className="relative overflow-hidden rounded-[16px] border border-white/85 bg-white/46 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-sky-800 uppercase">
                      {edition === "admin"
                        ? "ULTRA OWNER CLEARANCE®"
                        : "ULTRA SUGARFREE DREAMS®"}
                    </span>
                    <span className="rounded-full border border-sky-200/85 bg-sky-50/80 px-2 py-0.5 font-mono text-[9px] text-sky-800">
                      ZERO SUGAR · 0 KCAL
                    </span>
                  </div>

                  {edition === "admin" ? (
                    <p className="text-[13.5px] leading-[1.82] font-normal text-sky-950">
                      어떤 이들은 자기만의 웹사이트를 짓는 일을 사서 고생이라고 부르곤 합니다.{" "}
                      <span className="font-mono font-medium text-sky-800">Double-backup,</span>{" "}
                      <mark className="rounded-xs bg-sky-200/75 px-1 py-0.5 text-sky-950">
                        하지만 내 영화와 책과 맛집을 알고리즘 없는 유리 빌라 안에 영구 보관할 수
                        있다면 이야기가 달라지죠.
                      </mark>{" "}
                      확실한 건 지금 이 시스템의 모든 편집 권한, 방명록 청소, 비공개 일정 스위치가
                      오직 당신에게만 열려 있다는 것입니다. 그래서 이번 관리자 모드는 황홀하게
                      편리하면서도 쓸데없이 안전하게 설계되었습니다.
                    </p>
                  ) : (
                    <p className="text-[13.5px] leading-[1.82] font-normal text-sky-950">
                      어떤 이들은 개인 홈페이지를 디지털 피난처로 부르곤 합니다.{" "}
                      <span className="font-mono font-medium text-sky-800">Double-glass,</span>{" "}
                      <mark className="rounded-xs bg-sky-200/75 px-1 py-0.5 text-sky-950">
                        투명한 유리창 너머로 남의 취향을 훔쳐보면 기분이 묘하게 맑아진다고들 하죠.
                      </mark>{" "}
                      확실한 건 이 하트 모양 대신 물방울로 채운 제로슈거 비치 빌라가 당신의 심심한
                      새벽에 완벽한 조합이라는 것입니다. 그래서 이번 버전은 황홀하게 시원하면서도
                      상큼하게, 오직 소수 지인만을 위해 개방되었습니다.
                    </p>
                  )}
                </div>

                {/* Deadpan Efficacy Poster (Ref #8: 푸딩의 효능 (아닐수도...)) */}
                <div className="relative overflow-hidden rounded-[16px] border border-white/85 bg-gradient-to-br from-white/74 via-sky-50/55 to-emerald-50/48 p-5 shadow-[0_12px_28px_-14px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.98)]">
                  <div className="flex items-end justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <h4 className="font-display text-2xl font-normal tracking-tight text-sky-950 sm:text-[26px]">
                        {edition === "admin"
                          ? "관리자 모드의 효능"
                          : "슈가프리하우스의 효능"}
                      </h4>
                      <span className="font-display text-xs text-sky-800/70">
                        {edition === "admin" ? "(진짜임...)" : "(아닐수도...)"}
                      </span>
                    </div>

                    {/* Glossy Aero Cloud Pill (Ref #8 "Jelly Poe" homage) */}
                    <span className="rounded-full border border-white/90 bg-gradient-to-b from-sky-300 via-sky-400 to-cyan-500 px-3 py-1 font-display text-xs text-white shadow-[0_4px_12px_rgba(14,165,233,0.35),inset_0_1px_1px_rgba(255,255,255,0.85)]">
                      SugarFree
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-2.5 text-[13px] leading-relaxed font-normal text-sky-950/90">
                    {edition === "admin" ? (
                      <>
                        <p>
                          · 영화·독서·음식 아카이브 글쓰기, 수정, 삭제, 즐겨찾기, 재관람(+1)
                          원클릭 기록에 좋습니다
                        </p>
                        <p>
                          · 캘린더 비공개(Private) 일정 관리와 방명록 청소(삭제)에도 도움이 되어
                          특히 주인장에게 적극 추천합니다
                        </p>
                        <p className="pt-1 font-medium text-emerald-900">
                          · 월 1회 Export JSON 백업으로{" "}
                          <span className="underline decoration-emerald-400/80 decoration-2 underline-offset-4">
                            기억을 영구 보존하며 미래의 나를 조종할 수 있습니다
                          </span>
                        </p>
                      </>
                    ) : (
                      <>
                        <p>
                          · 눈의 피로가 덜하며 기분과 데스크톱 화면을 개운하게 해줍니다
                        </p>
                        <p>
                          · 지루함 예방, 심미안 상승, 밤샘 감성 충전에도 도움이 되어 특히 지인분들에게
                          적극 추천합니다
                        </p>
                        <p className="pt-1 font-medium text-sky-950">
                          · 주인장의 취향을 읽을 수 있으며{" "}
                          <span className="underline decoration-sky-400/80 decoration-2 underline-offset-4">
                            좋은 영화와 카페를 추천받을 수 있습니다
                          </span>
                        </p>
                      </>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/70 pt-3">
                    <div className="flex items-center gap-2">
                      <Image
                        src="/images/guestbook-apple-blue.png"
                        alt="Glass Apple"
                        width={28}
                        height={34}
                        className="h-7 w-auto object-contain"
                      />
                      <span className="font-mono text-[10px] text-sky-900/65">
                        {edition === "admin"
                          ? "CLEARANCE VERIFIED · LOCAL PREVIEW"
                          : "※ 과다 구경 시 홈페이지 제작 충동 주의"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMiniPopup(
                          edition === "admin"
                            ? {
                                title: "주인장 효능 검증 결과",
                                tag: "ADMIN NOTICE",
                                body: "현재는 로컬 저장소(localStorage) 단계입니다. 큰 기록을 쌓은 날에는 Owner Mode에서 Export JSON 버튼을 눌러 맥 + 클라우드에 백업해 두세요!",
                                footnote: "※ Import JSON은 기존 데이터를 덮어쓰지 않고 안전하게 병합됩니다.",
                                actionLabel: "Owner 백업 창 열기 →",
                                onAction: () => triggerQuickJump(onOpenAdmin),
                              }
                            : {
                                title: "효능 의심 신고 접수됨",
                                tag: "SIDE EFFECT",
                                body: "확실한 건 이 효능표는 과학적 임상시험을 거치지 않았다는 것입니다. 다만 음악을 틀어놓고 유리 책장을 구경하면 기분이 17% 정도 맑아질 수도 있습니다(아닐수도...).",
                                footnote: "※ 부작용 문의는 파란 유리 사과(Guestbook)로 접수해 주세요.",
                                actionLabel: "파란 사과 방명록 열기 →",
                                onAction: () => triggerQuickJump(onOpenGuestbook),
                              },
                        )
                      }
                      className="cursor-pointer rounded-lg border border-white/85 bg-white/60 px-2.5 py-1 font-mono text-[10px] font-medium text-sky-900 transition-all hover:bg-white active:scale-95"
                    >
                      {edition === "admin" ? "백업 요령 보기 ↗" : "효능 의심하기?"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              PAGE 02 — DS ENCYCLOPEDIA ALBUM (Ref #1) + SERIF BANNER (Ref #7)
             ========================================================== */}
          {pageIdx === 1 && (
            <div className="animate-fade-soft mx-auto max-w-[880px] space-y-5">
              {/* Retro Glass Encyclopedia Card (Ref #1: 음식 앨범 136/255 종류) */}
              <div className="relative overflow-hidden rounded-[18px] border border-white/90 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.75),rgba(224,242,254,0.45)_55%,rgba(209,250,229,0.42)_100%)] p-4 shadow-[0_18px_40px_-14px_rgba(14,116,144,0.22),inset_0_1px_0_rgba(255,255,255,1)] sm:p-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-[170px_minmax(0,1fr)]">
                  {/* Top-left Fraction Box (Ref #1 Signature!) */}
                  <div className="flex flex-col justify-between gap-3 rounded-[14px] border border-dashed border-sky-900/25 bg-white/65 p-3.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <div>
                      <p className="text-xs font-medium text-sky-950">
                        {edition === "admin" ? "아카이브 도감" : "빌라 공간 도감"}
                      </p>
                      <div className="mx-auto my-2 w-20 font-mono text-sky-950">
                        <div className="text-lg leading-none font-semibold">
                          {edition === "admin" ? "003" : "004"}
                        </div>
                        <div className="my-1 border-t border-sky-950/60" />
                        <div className="text-lg leading-none font-light">009</div>
                      </div>
                      <p className="text-[11px] font-light text-sky-900/70">종류</p>
                    </div>

                    <div className="space-y-1 text-left">
                      {activeAlbumList.map((item, idx) => (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => setSelectedAlbumIdx(idx)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-md border px-2 py-1 text-[11px] transition-all ${
                            idx === selectedAlbumIdx
                              ? "border-sky-300 bg-sky-100/80 font-medium text-sky-950"
                              : "border-transparent bg-white/40 font-light text-sky-900/75 hover:bg-white/75"
                          }`}
                        >
                          <span className="truncate">{item.name}</span>
                          <span className="ml-1 shrink-0 font-mono text-[9px] opacity-65">
                            {item.code}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Center Glass Specimen + Description Box */}
                  <div className="flex flex-col justify-between gap-4">
                    <div className="relative flex flex-1 flex-col items-center justify-center rounded-[14px] border border-white/80 bg-white/36 p-5 text-center">
                      <span className="absolute top-3 left-3 rounded-md border border-white/85 bg-white/65 px-2 py-0.5 font-mono text-[10px] text-sky-900">
                        NO.{activeAlbumItem.code} · {activeAlbumItem.tag}
                      </span>
                      <span className="absolute top-3 right-3 rounded-md border border-emerald-200/85 bg-emerald-50/75 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                        {activeAlbumItem.status}
                      </span>

                      {/* Floating Glossy Specimen Emblem */}
                      <div className="my-3 flex h-24 w-24 items-center justify-center rounded-full border border-white/95 bg-gradient-to-br from-white/90 via-sky-100/70 to-emerald-100/70 shadow-[0_14px_28px_-8px_rgba(14,165,233,0.32),inset_0_2px_3px_rgba(255,255,255,1)]">
                        <span className="font-display text-3xl text-sky-900">
                          {activeAlbumItem.code}
                        </span>
                      </div>

                      <p className="font-mono text-[11px] font-light text-sky-800/75">
                        {activeAlbumItem.en}
                      </p>

                      {/* Bottom-right Price / Value Tag (Ref #1 "2,500원" homage!) */}
                      <span className="mt-2 self-end rounded-md border border-white/80 bg-white/60 px-2.5 py-0.5 font-mono text-xs font-medium text-sky-950">
                        {activeAlbumItem.price}
                      </span>
                    </div>

                    {/* Dotted Retro Caption Plate (Ref #1 bottom text box) */}
                    <div className="space-y-1.5">
                      <div className="mx-auto w-fit rounded-lg border border-sky-200/90 bg-gradient-to-b from-white/90 to-sky-100/70 px-5 py-1 text-center text-sm font-semibold text-sky-950 shadow-xs">
                        {activeAlbumItem.name}
                      </div>
                      <div className="rounded-[12px] border border-dashed border-sky-900/25 bg-white/76 p-3.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,1)]">
                        <p className="text-[13px] leading-relaxed font-normal text-sky-950">
                          {activeAlbumItem.desc}
                        </p>
                        <p className="mt-1.5 font-mono text-[11px] font-light text-sky-800/75">
                          TIP · {activeAlbumItem.tip}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Surreal Deadpan Serif Banner (Ref #7: 외계인 처녀와 결혼하세요. www.g365.co.kr) */}
              <div className="flex flex-col items-center justify-between gap-3 rounded-[16px] border border-white/85 bg-white/52 px-6 py-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:flex-row sm:text-left">
                <div>
                  <p className="font-display text-2xl font-normal tracking-tight text-sky-950 sm:text-3xl">
                    {edition === "admin"
                      ? "로컬 백업과 결혼하세요."
                      : "투명한 유리 빌라와 함께하세요."}
                  </p>
                  <p className="mt-1 font-mono text-xs font-medium tracking-wider text-sky-700">
                    {edition === "admin"
                      ? "C:\\SUGARFREEHOUSE\\BACKUP_ONCE_A_MONTH.JSON"
                      : "www.sugarfreehouse.local · 3D BEACH VILLA ARCHIVE"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => triggerQuickJump(onEnterHouse)}
                  className="aero-aqua-btn shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white transition-transform hover:scale-[1.03] active:scale-95"
                >
                  <span className="relative z-10">3D 빌라 구역 입장 →</span>
                </button>
              </div>
            </div>
          )}

          {/* ==========================================================
              PAGE 03 — CIRCLED ALPHABET LIST (Ref #5) + WARNING STICKER (Ref #6)
             ========================================================== */}
          {pageIdx === 2 && (
            <div className="animate-fade-soft mx-auto grid max-w-[880px] grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_305px]">
              {/* Left: Things that bring happiness ⓐ~ⓗ (Ref #5) */}
              <div className="rounded-[16px] border border-white/85 bg-white/52 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.98)]">
                <div className="mb-4 text-center">
                  <h3 className="text-base font-bold tracking-tight text-sky-950 sm:text-lg">
                    {edition === "admin"
                      ? "Things that protect this house"
                      : "Things that bring happiness here"}
                  </h3>
                  <p className="text-xs font-medium text-sky-800/80">
                    {edition === "admin"
                      ? "(주인장이 꼭 지켜야 하는 것들 · 눌러서 체크)"
                      : "(슈가프리하우스에서 행복해지는 것들 · 눌러서 체크)"}
                  </p>
                </div>

                <ul className="space-y-1.5">
                  {(edition === "admin" ? ADMIN_OPS_LIST : GUEST_HAPPINESS_LIST).map((item) => {
                    const checked = checkedGuide.has(item.badge);
                    return (
                      <li key={item.badge}>
                        <button
                          type="button"
                          onClick={() => toggleGuideItem(item.badge)}
                          className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-[13px] transition-all ${
                            checked
                              ? "border-emerald-300/85 bg-emerald-50/70 text-emerald-950 shadow-xs"
                              : "border-white/70 bg-white/40 text-sky-950 hover:bg-white/72"
                          }`}
                        >
                          <span
                            className={`mt-0.5 shrink-0 font-mono text-sm leading-none font-bold ${
                              checked ? "text-emerald-600" : "text-sky-700"
                            }`}
                          >
                            {item.badge}
                          </span>
                          <span
                            className={`flex-1 leading-snug ${
                              checked ? "line-through opacity-75" : "font-normal"
                            }`}
                          >
                            {item.text}
                          </span>
                          {checked && (
                            <span className="shrink-0 font-mono text-[10px] font-semibold text-emerald-700">
                              DONE
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-sky-900/65">
                  <span>
                    CHECKED: {checkedGuide.size} /{" "}
                    {edition === "admin" ? ADMIN_OPS_LIST.length : GUEST_HAPPINESS_LIST.length}
                  </span>
                  {checkedGuide.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setCheckedGuide(new Set())}
                      className="cursor-pointer underline hover:text-sky-950"
                    >
                      체크 초기화
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Hip Warning Sticker Parody — Crystal Aqua Edition (Ref #6) */}
              <div className="flex flex-col overflow-hidden rounded-[16px] border-2 border-sky-400/70 bg-white/82 shadow-[0_16px_36px_-12px_rgba(14,165,233,0.28)]">
                {/* Pictogram Top Half */}
                <div className="relative flex flex-col items-center justify-center bg-gradient-to-b from-white/95 to-sky-50/70 px-5 pt-5 pb-4 text-center">
                  {/* Minimalist "Don't Lean" Pictogram with Aqua Diagonal Slash */}
                  <svg
                    viewBox="0 0 120 96"
                    fill="none"
                    className="h-24 w-28"
                    aria-hidden="true"
                  >
                    {/* Diagonal Prohibition Line */}
                    <line
                      x1="12"
                      y1="8"
                      x2="108"
                      y2="88"
                      stroke="#38bdf8"
                      strokeWidth="6"
                      strokeLinecap="round"
                      opacity="0.72"
                    />
                    {/* Wall & Floor */}
                    <line x1="16" y1="86" x2="96" y2="86" stroke="#0c4a6e" strokeWidth="2.5" />
                    <line x1="90" y1="12" x2="90" y2="86" stroke="#0c4a6e" strokeWidth="4.5" />
                    {/* Leaning Figure */}
                    <circle cx="67" cy="24" r="8" fill="#0c4a6e" />
                    <path
                      d="M68 34C76 34 83 41 83 49C83 56 76 58 75 64L70 84H61L65 60C61 54 60 44 63 36C64 34.5 66 34 68 34Z"
                      fill="#0c4a6e"
                    />
                    {/* Tiny Glossy Sparkle Hat */}
                    <circle cx="72" cy="15" r="3" fill="#34d399" />
                  </svg>

                  <p className="mt-2 text-[15px] leading-snug font-bold tracking-tight text-sky-950">
                    {edition === "admin" ? (
                      <>
                        기억력에 기대지 마시고
                        <br />
                        JSON 백업에 기대세요
                      </>
                    ) : (
                      <>
                        벽에 기대지 마시고
                        <br />
                        아카이브에 기대세요
                      </>
                    )}
                  </p>
                </div>

                {/* Bottom Aqua-Emerald Ad Strip (Ref #6 Hip Poster Footer) */}
                <div className="flex flex-1 flex-col justify-between bg-gradient-to-br from-sky-500 via-cyan-500 to-emerald-500 p-4 text-white">
                  <div className="text-center">
                    <p className="text-lg font-extrabold tracking-wide drop-shadow-xs">
                      {edition === "admin" ? "주인장전용 관제실" : "지인전용 유리빌라"}
                    </p>
                    <p className="mt-1 font-mono text-[11px] font-medium tracking-wider text-sky-50/95">
                      {edition === "admin"
                        ? "[OWNER LV.99] 000-0000-BACKUP"
                        : "[관람문의] BLUE-APPLE-GUESTBOOK"}
                    </p>
                  </div>

                  <div className="mt-3 space-y-1 border-t border-white/30 pt-2.5 text-[11px] leading-snug font-normal text-white/95">
                    {edition === "admin" ? (
                      <>
                        <p>※ 4a단계 전까지 현재 자물쇠는 로컬 미리보기용!</p>
                        <p>※ .env 비밀 키는 채팅창·GitHub 절대 금지 ※</p>
                      </>
                    ) : (
                      <>
                        <p>※ 심심, 밤샘, 감성충전, 영화 추천이 필요할 때!</p>
                        <p>※ 지인도 예쁜 아카이브를 구경할 권리가 있다 ※</p>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      edition === "admin"
                        ? triggerQuickJump(onOpenAdmin)
                        : setMiniPopup({
                            title: "주인장 호출 결과",
                            tag: "24H HOTLINE",
                            body: "현재 주인장은 Seoul 어딘가에서 유리창 투명도를 0.02씩 조절하고 있습니다. 급한 용무나 감상평은 파란 유리 사과(Guestbook)에 남겨주세요!",
                            actionLabel: "방명록 바로 열기 →",
                            onAction: () => triggerQuickJump(onOpenGuestbook),
                          })
                    }
                    className="mt-3 w-full cursor-pointer rounded-lg border border-white/80 bg-white/22 py-1.5 font-mono text-[11px] font-semibold text-white backdrop-blur-xs transition-all hover:bg-white/35 active:scale-95"
                  >
                    {edition === "admin" ? "백업 창 바로 열기 →" : "문의하기 [주인장 호출]"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              PAGE 04 — Y2K 3 MISSIONS (Ref #9) + MANIFESTO POSTER (Ref #4)
             ========================================================== */}
          {pageIdx === 3 && (
            <div className="animate-fade-soft mx-auto max-w-[880px] space-y-5">
              {/* Y2K Flash-Game Mission Briefing Frame (Ref #9: 체리마루가 되기 위해서는...) */}
              <div className="relative overflow-hidden rounded-[22px] border-2 border-white/90 bg-gradient-to-br from-white/78 via-sky-50/65 to-emerald-50/58 p-5 text-center shadow-[0_20px_44px_-16px_rgba(14,165,233,0.28),inset_0_1px_1px_rgba(255,255,255,1)] sm:p-7">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/85 bg-white/75 px-3 py-0.5 font-mono text-[10px] font-medium text-sky-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Y2K INTERACTIVE MISSION · CLICK TO COMPLETE
                </span>

                <h3 className="mt-3 text-base leading-relaxed font-semibold text-sky-950 sm:text-lg">
                  {edition === "admin" ? (
                    <>
                      SUGARFREEHOUSE 완전체를 가동하기 위해서는
                      <br />
                      3가지의 미션을 모두 성공하셔야 해요
                    </>
                  ) : (
                    <>
                      SUGARFREEHOUSE 정식 입주민이 되기 위해서는
                      <br />
                      3가지의 미션을 모두 성공하셔야 해요
                    </>
                  )}
                </h3>

                <div className="mx-auto mt-4 grid max-w-[680px] grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {(edition === "admin"
                    ? [
                        { id: 0, title: "아카이브 9종 채우기!,", sub: "다음은 My Recipes" },
                        { id: 1, title: "3D 유리 빌라 올리기!,", sub: "Blender .glb 연결" },
                        { id: 2, title: "4a→4b→4c 실배포하기!", sub: "Supabase · R2 · Vercel" },
                      ]
                    : [
                        { id: 0, title: "노래 한 곡 틀어두기!,", sub: "우측 Music 플레이어" },
                        { id: 1, title: "아카이브 하나 구경하기!,", sub: "영화 · 독서 · 음식" },
                        { id: 2, title: "파란 사과에 인사하기!", sub: "Guestbook 생존신고" },
                      ]
                  ).map((m, idx) => {
                    const checked =
                      edition === "admin" ? adminMissions[idx] : guestMissions[idx];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (edition === "admin") {
                            setAdminMissions((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            });
                          } else {
                            setGuestMissions((prev) => {
                              const next: [boolean, boolean, boolean] = [...prev];
                              next[idx] = !next[idx];
                              return next;
                            });
                          }
                        }}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-[14px] border p-3.5 text-center transition-all active:scale-95 ${
                          checked
                            ? "border-emerald-300 bg-gradient-to-b from-emerald-50/90 to-sky-50/80 shadow-[0_8px_20px_-8px_rgba(16,185,129,0.3)]"
                            : "border-white/85 bg-white/55 hover:bg-white/82"
                        }`}
                      >
                        <span
                          className={`mb-1.5 flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                            checked
                              ? "bg-emerald-500 text-white"
                              : "border border-sky-300 bg-white text-sky-700"
                          }`}
                        >
                          {checked ? "✓" : `0${idx + 1}`}
                        </span>
                        <span className="text-xs font-semibold text-sky-950">{m.title}</span>
                        <span className="mt-0.5 font-mono text-[10px] font-light text-sky-900/65">
                          {m.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-3.5 text-xs font-light text-sky-900/75">
                  3가지 미션을 모두 성공해 보세요.. (현재{" "}
                  <strong className="font-mono font-semibold text-sky-950">
                    {edition === "admin" ? adminMissionCount : guestMissionCount} / 3
                  </strong>
                  )
                </p>

                {/* Glossy Y2K PLAY Jelly Button (Ref #9 signature!) */}
                <button
                  type="button"
                  onClick={() => {
                    const doneCount =
                      edition === "admin" ? adminMissionCount : guestMissionCount;
                    if (doneCount < 3) {
                      setMiniPopup({
                        title: "아직 미션이 남았습니다!",
                        tag: `PROGRESS ${doneCount}/3`,
                        body: "위 3가지 미션 카드를 모두 눌러 체크하시면 무가당 홀로그램 인증서가 즉시 발급됩니다.",
                      });
                      return;
                    }
                    setMiniPopup({
                      title:
                        edition === "admin"
                          ? "SUGARFREE MASTER ARCHITECT PASS"
                          : "SUGARFREE RESIDENT PASS",
                      tag: "HOLOGRAPHIC CERTIFICATE · NO.0001",
                      body:
                        edition === "admin"
                          ? "축하합니다! 당신은 무가당 유리 비치 빌라의 공식 건축가이자 최고 관리자(LV.99)입니다. 오늘도 백업과 함께 평온한 개발 되세요."
                          : "축하합니다! 3가지 미션을 모두 통과하여 SUGARFREEHOUSE 정식 무가당 입주민으로 승인되었습니다. 심란할 땐 언제든 다시 놀러 오세요!",
                      footnote: "ISSUED BY SUGARFREE OS · ZERO SUGAR 100% WHIMSY",
                      isCertificate: true,
                    });
                  }}
                  className="aero-start-btn mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full px-8 py-2.5 font-display text-xl tracking-[0.14em] text-white"
                >
                  <span className="relative z-10">PLAY</span>
                </button>
              </div>

              {/* Bold Korean Manifesto Poster Strip (Ref #4: 예술병자는 ... 병자이다. 병자이다.) */}
              <div className="relative overflow-hidden rounded-[16px] border border-white/85 bg-white/76 px-5 pt-4 pb-2 shadow-[inset_0_1px_0_rgba(255,255,255,1)] sm:px-7">
                <p className="mb-2 font-mono text-[9px] tracking-wider text-sky-900/50 uppercase">
                  ※ SUGARFREEHOUSE PSYCHOLOGICAL DEFINITION · DO NOT TAKE TOO SERIOUSLY
                </p>
                <p className="text-[19px] leading-[1.32] font-extrabold tracking-tight text-sky-950 sm:text-[23px]">
                  {edition === "admin"
                    ? "풀스택 빌더는 이성을 잃은 채 투명한 유리창과 물방울 UI를 다듬으며, 언젠가 이 2층 비치 빌라가 자신의 일상을 완벽하게 정리해줄 것이라 믿는 집착 장인이다."
                    : "아카이브 중독자는 이성을 잃은 채 허무맹랑한 유리 비치 빌라를 동경하며, 예쁜 웹사이트 구경이 자신의 하루를 구원해줄 것이라 믿는 낭만 병자이다."}
                </p>
                <p
                  aria-hidden="true"
                  className="-mb-2.5 mt-0.5 truncate text-[19px] leading-none font-extrabold tracking-tight text-sky-950/28 select-none sm:text-[23px]"
                >
                  {edition === "admin"
                    ? "장인이다. 장인이다. 장인이다. 장인이다. 장인이다."
                    : "병자이다. 병자이다. 병자이다. 병자이다. 병자이다."}
                </p>
              </div>
            </div>
          )}

          {/* ==========================================================
              PAGE 05 — SPINNING GLASS CD-ROM + FAQ (Guest) / LIVE STORAGE CONSOLE (Admin)
             ========================================================== */}
          {pageIdx === 4 && (
            <div className="animate-fade-soft mx-auto grid max-w-[880px] grid-cols-1 gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
              {/* Left: Interactive Spinning Glass CD-ROM Disc + System Specs */}
              <div className="flex flex-col items-center justify-between rounded-[16px] border border-white/85 bg-white/48 p-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                <button
                  type="button"
                  onClick={() => setDiscSpinning((prev) => !prev)}
                  title="Click to pause/resume optical disc spin"
                  className="group relative flex h-40 w-40 cursor-pointer items-center justify-center rounded-full border-2 border-white/95 bg-[conic-gradient(from_40deg,#ffffff,#bae6fd,#a7f3d0,#e0f2fe,#ffffff,#cffafe,#ffffff)] shadow-[0_16px_32px_-10px_rgba(14,165,233,0.34),inset_0_1px_2px_rgba(255,255,255,1)] transition-transform hover:scale-105 active:scale-95"
                >
                  <div
                    className={`flex h-full w-full items-center justify-center rounded-full ${
                      discSpinning ? "animate-cd-spin" : ""
                    }`}
                  >
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-sky-300/60 bg-white/65 backdrop-blur-xs">
                      <div className="h-6 w-6 rounded-full border-2 border-white bg-sky-100/80" />
                    </div>
                  </div>
                  <span className="pointer-events-none absolute bottom-2 rounded-full border border-white/85 bg-white/80 px-2 py-0.5 font-mono text-[9px] text-sky-900">
                    {discSpinning ? "SPINNING · CLICK" : "PAUSED · CLICK"}
                  </span>
                </button>

                <div className="mt-4 w-full space-y-1.5 border-t border-white/70 pt-3.5 text-left font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-sky-900/55">SYSTEM</span>
                    <span className="font-medium text-sky-950">SUGARFREE OS</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sky-900/55">SUGAR</span>
                    <span className="font-medium text-emerald-700">0.00g (100% WHIMSY)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sky-900/55">SEARCH</span>
                    <span className="font-medium text-sky-950">NOINDEX (비공개)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sky-900/55">EDITION</span>
                    <span className="font-medium text-sky-950">
                      {edition === "admin" ? "OWNER LV.99" : "GUEST READ-ONLY"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Guest FAQ Accordion OR Admin Live Storage & Quick Launcher */}
              {edition === "admin" ? (
                <div className="flex flex-col justify-between gap-4 rounded-[16px] border border-white/85 bg-white/48 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-sky-950">
                        실시간 로컬 저장소 점유율 (Supabase 이전 전)
                      </h3>
                      <span className="font-mono text-xs font-semibold text-sky-900">
                        {storageInfo.usedKb} KB / 5,000 KB
                      </span>
                    </div>

                    {/* Storage Gauge Bar */}
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-white/80 bg-white/55">
                      <div
                        style={{
                          width: `${Math.min(100, Math.max(2, (storageInfo.usedKb / 5000) * 100))}%`,
                        }}
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 transition-all"
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                      {storageInfo.perKey.map((item) => (
                        <div
                          key={item.key}
                          className="flex items-center justify-between rounded-lg border border-white/70 bg-white/45 px-2.5 py-1.5"
                        >
                          <span className="truncate text-sky-900/75">{item.key}</span>
                          <span className="shrink-0 font-medium text-sky-950">{item.kb} KB</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick Ops Buttons */}
                  <div className="space-y-2 border-t border-white/70 pt-3.5">
                    <p className="font-mono text-[10px] tracking-wider text-sky-900/60 uppercase">
                      Quick Owner Actions
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => triggerQuickJump(onOpenAdmin)}
                        className="cursor-pointer rounded-xl border border-emerald-200/90 bg-emerald-50/75 px-3 py-2 text-xs font-medium text-emerald-950 transition-all hover:bg-emerald-100/80 active:scale-95"
                      >
                        JSON 백업 열기
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerQuickJump(onEnterHouse)}
                        className="cursor-pointer rounded-xl border border-white/85 bg-white/60 px-3 py-2 text-xs font-medium text-sky-950 transition-all hover:bg-white active:scale-95"
                      >
                        3D 빌라 구역
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdminPreviewGuest(true);
                          setPageIdx(0);
                        }}
                        className="cursor-pointer rounded-xl border border-white/85 bg-white/45 px-3 py-2 text-xs font-medium text-sky-900 transition-all hover:bg-white/80 active:scale-95"
                      >
                        구경모드 미리보기
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 rounded-[16px] border border-white/85 bg-white/48 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                  <div className="mb-1 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-sky-950">
                      자주 묻는 질문 (FAQ · 번역체 주의)
                    </h3>
                    <span className="font-mono text-[10px] text-sky-900/55">CLICK TO OPEN</span>
                  </div>

                  {GUEST_FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div
                        key={item.q}
                        className="overflow-hidden rounded-xl border border-white/75 bg-white/45 transition-all"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-sky-950 hover:bg-white/55"
                        >
                          <span>
                            <span className="mr-1.5 font-mono text-sky-600">Q{idx + 1}.</span>
                            {item.q}
                          </span>
                          <span className="shrink-0 font-mono text-sky-700">
                            {isOpen ? "−" : "+"}
                          </span>
                        </button>
                        {isOpen && (
                          <p className="border-t border-white/65 bg-white/35 px-3.5 py-2.5 text-xs leading-relaxed font-light text-sky-950/85">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 5. Footer Navigation Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/70 bg-white/32 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            disabled={pageIdx === 0}
            onClick={() => setPageIdx((prev) => Math.max(0, prev - 1))}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/80 bg-white/55 px-3 font-mono text-[11px] font-medium text-sky-950 transition-all hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <span>‹ Prev</span>
          </button>

          <div className="flex items-center gap-1.5">
            {pages.map((p, idx) => (
              <button
                key={p.num}
                type="button"
                aria-label={`Go to page ${idx + 1}`}
                onClick={() => setPageIdx(idx)}
                className={`h-2 cursor-pointer rounded-full transition-all ${
                  idx === pageIdx
                    ? edition === "admin"
                      ? "w-6 bg-emerald-500"
                      : "w-6 bg-sky-500"
                    : "w-2 bg-sky-900/22 hover:bg-sky-900/40"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={pageIdx === totalPages - 1}
            onClick={() => setPageIdx((prev) => Math.min(totalPages - 1, prev + 1))}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/80 bg-white/55 px-3 font-mono text-[11px] font-medium text-sky-950 transition-all hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <span>Next ›</span>
          </button>
        </div>

        {/* 6. Nested Interactive Crystal Mini-Popup Overlay */}
        {miniPopup && (
          <div
            className="animate-backdrop-in absolute inset-0 z-20 flex items-center justify-center bg-sky-950/15 p-4 backdrop-blur-[3px]"
            onClick={() => setMiniPopup(null)}
          >
            <div
              className={`animate-modal-pop relative w-full max-w-sm overflow-hidden rounded-[18px] border border-white/90 p-5 shadow-[0_24px_56px_-12px_rgba(14,74,104,0.35),inset_0_1px_1px_rgba(255,255,255,1)] ${
                miniPopup.isCertificate
                  ? "bg-gradient-to-br from-white/92 via-sky-100/88 to-emerald-100/88"
                  : "bg-white/88 backdrop-blur-xl"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {miniPopup.isCertificate && (
                <div
                  aria-hidden="true"
                  className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                />
              )}

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-sky-200/90 bg-sky-50/90 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-sky-800 uppercase">
                    {miniPopup.tag}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMiniPopup(null)}
                    aria-label="Close popup"
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-sky-200/70 bg-white/70 text-xs text-sky-900 hover:bg-rose-400 hover:text-white"
                  >
                    ×
                  </button>
                </div>

                <h4 className="mt-2.5 font-display text-xl font-normal text-sky-950">
                  {miniPopup.title}
                </h4>
                <p className="mt-2 text-xs leading-relaxed font-normal text-sky-950/88">
                  {miniPopup.body}
                </p>

                {miniPopup.footnote && (
                  <p className="mt-2.5 rounded-lg border border-white/80 bg-white/55 px-2.5 py-1.5 font-mono text-[10px] text-sky-900/72">
                    {miniPopup.footnote}
                  </p>
                )}

                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setMiniPopup(null)}
                    className="cursor-pointer rounded-lg border border-sky-200/80 bg-white/75 px-3 py-1.5 text-xs font-medium text-sky-900 hover:bg-white"
                  >
                    닫기
                  </button>
                  {miniPopup.actionLabel && miniPopup.onAction && (
                    <button
                      type="button"
                      onClick={miniPopup.onAction}
                      className="aero-aqua-btn cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <span className="relative z-10">{miniPopup.actionLabel}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
