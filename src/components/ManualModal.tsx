"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PLAYLIST } from "@/data/playlist";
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
type CatalogKey = "ipod" | "apple" | "key" | "water";
type RoomKey = "cinema" | "reading" | "dining" | "upcoming";

interface CertificatePopup {
  kind: "resident" | "architect";
  holderName: string;
  serialNo: string;
  issuedAt: string;
}

const ASCII_WAVE_BG = [
  " . . . : : : ~ ~ ~ ~ . . . : : : ~ ~ ~ ~ . . . : : : ~ ~ ~ ~ ",
  " . : ~ = = ~ : . . . : ~ = = ~ : . . . : ~ = = ~ : . . . : ~ ",
  " : ~ = + + = ~ : . : ~ = + + = ~ : . : ~ = + + = ~ : . : ~ = ",
  " ~ = + * * + = ~ : ~ = + * * + = ~ : ~ = + * * + = ~ : ~ = + ",
  " . : ~ = = ~ : . . . : ~ = = ~ : . . . : ~ = = ~ : . . . : ~ ",
  " . . . : : : ~ ~ ~ ~ . . . : : : ~ ~ ~ ~ . . . : : : ~ ~ ~ ~ ",
  " : ~ = + + = ~ : . : ~ = + + = ~ : . : ~ = + + = ~ : . : ~ = ",
  " ~ = + * * + = ~ : ~ = + * * + = ~ : ~ = + * * + = ~ : ~ = + ",
].join("\n");

const FORTUNE_SLIPS = [
  "우측 상단 ×를 누르면 고민 대신 위젯이 전부 수증기처럼 증발합니다.",
  "수분 섭취를 잊지 마세요. 이 집은 당분 0.00g 탄산수로 돌아갑니다.",
  "파란 유리 사과에 남긴 글은 승인 없이 바로 벽에 붙습니다.",
  "Reading Archive 우상단 Shelf 버튼을 누르면 책등이 쪽수만큼 두꺼워집니다.",
  "원래 찾으면 안 되는 주소였는데, 와이파이가 여기까지 닿아버렸습니다.",
  "알고리즘에게 여기 왔다고 말하지 마세요. 검색엔진 출입금지 구역입니다.",
  "노래를 틀어둔 채 3D 빌라 구역으로 넘어가도 음악은 끊기지 않습니다.",
  "만지지는 말고, 다 구경해. (단, 파란 사과는 마음껏 눌러도 됩니다.)",
] as const;

const FILE_DROPDOWN_ITEMS = [
  { name: "house.glb", note: "초안 · 벽이 없음" },
  { name: "house_final.glb", note: "수영장 물이 자꾸 샘" },
  { name: "house_final2.glb", note: "유리 투명도 0.02 조절" },
  { name: "house_realfinal_ok.glb", note: "3단계 연결 예정" },
  { name: "dont_open.png", note: "사실 아무것도 없음" },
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
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Interactive Zine Toys
  const [blinkieNote, setBlinkieNote] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<(typeof FILE_DROPDOWN_ITEMS)[number]>(
    FILE_DROPDOWN_ITEMS[2],
  );
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogKey>("ipod");
  const [selectedRoom, setSelectedRoom] = useState<RoomKey>("cinema");
  const [fortuneIdx, setFortuneIdx] = useState(0);
  const [pcBubbleAlt, setPcBubbleAlt] = useState(false);

  // Appendix Holographic Card State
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

  const totalSpreads = 4;
  const totalLogs = stats.moviesCount + stats.booksCount + stats.foodsCount;

  const storageInfo = useMemo(() => measureLocalStorageKb(), []);
  const storagePercent = Math.min(100, Math.max(2, (storageInfo.usedKb / 5000) * 100));
  const memoryBlocks = useMemo(() => {
    const filled = Math.min(32, Math.max(1, Math.round((storageInfo.usedKb / 5000) * 32)));
    return Array.from({ length: 32 }, (_, idx) => idx < filled);
  }, [storageInfo.usedKb]);

  const spreadFolios = [
    { left: "P.01", right: "P.02", topic: edition === "admin" ? "EDITOR'S PROOF" : "COVER & INDEX" },
    { left: "P.03", right: "P.04", topic: "CATALOG & ROOMS" },
    { left: "P.05", right: "P.06", topic: edition === "admin" ? "STORAGE & GUARD" : "FEATURE & SOUND" },
    { left: "P.07", right: "P.08", topic: "SPECIAL APPENDIX" },
  ] as const;

  const catalogItems: Record<
    CatalogKey,
    {
      img: string;
      tag: string;
      stamp: string;
      micro: string;
      title: string;
      copy: string;
      action?: { label: string; run: () => void };
    }
  > = {
    ipod: {
      img: "/images/manual/ipod-classic.png",
      tag: "music",
      stamp: "6 TRACKS",
      micro: "audio",
      title: "3세대 아이팟 · 우측 플레이어",
      copy: "우측 하단 Music 위젯을 누르면 6곡 플레이리스트가 흐릅니다. 3D 빌라 구역으로 넘어가도 노래는 끊기지 않습니다. 무음의 유리는 조금 적적하니까요.",
    },
    apple: {
      img: "/images/guestbook-apple-blue.png",
      tag: "guestbook",
      stamp: "INSTANT",
      micro: "notes",
      title: "파란 유리 사과 · 즉시 공개 방명록",
      copy: "좌측 하단의 투명한 사과를 누르면 가입도 승인 대기도 없이 바로 글이 벽에 붙습니다. 답글도 가능하니 왔다 갔다는 증거를 가볍게 남겨주세요.",
      action: { label: "방명록 바로 열기 ↗", run: () => jumpTo(onOpenGuestbook) },
    },
    key: {
      img: "/images/manual/first-car-key.png",
      tag: "key",
      stamp: edition === "admin" ? "UNLOCKED" : "OWNER ONLY",
      micro: "access",
      title: edition === "admin" ? "주인장 열쇠 · 편집 해제됨" : "열쇠고리 · 상단 자물쇠 & Start!",
      copy:
        edition === "admin"
          ? "현재 관리자 모드가 열려 영화·독서·음식 편집과 삭제, 캘린더 비공개 일정, 방명록 청소가 모두 가능합니다. 4a단계 로그인 전엔 로컬 전용!"
          : "하단 초록 Start! 버튼은 2층 빌라 아카이브로 가는 열쇠이고, 상단 자물쇠는 주인장 전용 편집 키입니다. 구경 모드에서는 눈으로 다 보실 수 있어요.",
      action: { label: "3D 빌라 구역 입장 ↗", run: () => jumpTo(onEnterHouse) },
    },
    water: {
      img: "/images/manual/sparkling-glass.png",
      tag: "clear",
      stamp: "0.00g",
      micro: "sky ×",
      title: "탄산수 한 잔 · 상단 × 월페이퍼 모드",
      copy: "화면에 떠 있는 창들이 번거로우십니까? 상단 우측 ×를 누르면 모든 위젯이 탄산 기포처럼 흩어지고 오직 하늘과 배경만 남습니다.",
    },
  };

  const roomItems: Record<
    RoomKey,
    {
      floor: string;
      name: string;
      en: string;
      count: string;
      img: string;
      storageKey: string;
      guestNote: string;
      adminNote: string;
    }
  > = {
    cinema: {
      floor: "1F · TV",
      name: "영화 기록실",
      en: "Cinema Archive",
      count: `${stats.moviesCount}편`,
      img: "/images/manual/cd-disc.png",
      storageKey: "sugarfreehouse_movies_v1",
      guestNote: "목록에서는 포스터를 숨겨두었습니다. 제목을 눌러 안으로 들어가야 유리 케이스와 긴 감상문이 열립니다.",
      adminNote: "Watched/Watchlist 2탭 · 재관람(+1) · 영구 무드 태그. 4a단계 Supabase movies 이관 예정.",
    },
    reading: {
      floor: "2F · SHELF",
      name: "독서 기록실",
      en: "Reading Archive",
      count: `${stats.booksCount}권`,
      img: "/images/manual/mint-soap.png",
      storageKey: "sugarfreehouse_books_v1",
      guestNote: "팝업 우상단 Shelf 아이콘을 누르면 쪽수에 비례해 두께가 달라지는 투명 유리 책장이 펼쳐집니다.",
      adminNote: "Finished/Reading/To Read 3탭 · 밑줄 인용구 · 원클릭 상태 전환. 4a단계 books 이관 예정.",
    },
    dining: {
      floor: "1F · TABLE",
      name: "먹은 거 · 카페",
      en: "Dining Archive",
      count: `${stats.foodsCount}곳`,
      img: "/images/manual/green-grapes.png",
      storageKey: "sugarfreehouse_foods_v1",
      guestNote: "사진 비율을 1픽셀도 자르지 않는 0칼로리 메뉴판. Open Map ↗ 링크로 실제 골목 좌표까지 연결됩니다.",
      adminNote: "Cards↔Index 뷰 · nofollow 지도 링크 완료. 4a단계 동네/날짜 항목별 비공개 옵션 추가 예정.",
    },
    upcoming: {
      floor: "1F·2F · ?????",
      name: "해동 중인 6개 구역",
      en: "Defrosting Rooms",
      count: "6종 대기",
      img: "/images/manual/ufo-silver.png",
      storageKey: "NEXT: My Recipes → 3D .glb → 2호점",
      guestNote: "주방 레시피, 파우더룸 향수, 작업실 스크랩, 드레스룸 옷장, 침실 새벽 메모, 그리고 2층 유리 빌라 3D 본체가 준비 중입니다.",
      adminNote: "다음 제작은 1F KitchenBar 'My Recipes'! 새 아카이브마다 LOCAL_BACKUP_KEYS 등록 필수. 2F 비밀 포털(2호점)은 5단계 분리.",
    },
  };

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
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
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
  }, [certPopup, handleClose]);

  const jumpTo = (fn: () => void) => {
    setCertPopup(null);
    onClose();
    fn();
  };

  const guestCheckedCount = guestChecks.filter(Boolean).length;
  const adminCheckedCount = adminChecks.filter(Boolean).length;

  const issuePass = () => {
    if (edition === "guest" && guestCheckedCount < 3) {
      setPassNotice("3개 스위치를 모두 켜야 부록 카드의 서리가 완전히 걷힙니다.");
      return;
    }
    setPassNotice(null);
    setCertPopup(
      edition === "admin"
        ? {
            kind: "architect",
            holderName: "SUGARFREE · EDITOR",
            serialNo: "LV99-PROOF",
            issuedAt: formatIssuedDate(),
          }
        : {
            kind: "resident",
            holderName: nickname.trim() || "READER NO.01",
            serialNo: `SFH-${String(totalLogs + 101).padStart(4, "0")}`,
            issuedAt: formatIssuedDate(),
          },
    );
  };

  const activeCatalog = catalogItems[selectedCatalog];
  const activeRoom = roomItems[selectedRoom];
  const folio = spreadFolios[spreadIdx];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-950/18 p-2 backdrop-blur-[5px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={edition === "admin" ? "SUGARFREE ZINE Editor's Proof" : "SUGARFREE ZINE Manual"}
    >
      {/* === OPEN 2-PAGE JAPANESE TRANSLUCENT GLASS-PAPER MAGAZINE === */}
      <div
        className={`relative flex h-[90dvh] w-full max-w-[1040px] flex-col overflow-hidden rounded-[18px] border border-white/95 bg-[#f7fbfe]/90 break-keep shadow-[0_36px_90px_-20px_rgba(12,74,110,0.42),0_0_0_1px_rgba(255,255,255,0.8),inset_0_1px_0_#ffffff] backdrop-blur-[18px] ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* === SUBTLE TRANSLUCENT PAPER BLEED-THROUGH LAYER (透け感: mirrored backside ink!) === */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          {/* Ghost mirrored typography bleeding very faintly from the backside of the paper */}
          <div className="absolute top-12 right-10 -scale-x-100 font-display text-[88px] leading-none text-sky-900/[0.04]">
            SUGARFREE
          </div>
          <div className="absolute bottom-16 left-12 -scale-x-100 font-mono text-[11px] tracking-[0.28em] text-sky-900/[0.05]">
            ISSUE 01 · ZERO GRAVITY · OFF-GRID ARCHIVE
          </div>
          {/* Ghost swimming dolphin bleeding faintly behind paper */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/manual/dolphin.png"
            alt=""
            className="absolute right-[14%] bottom-8 w-56 -scale-x-100 object-contain opacity-[0.075] mix-blend-multiply"
          />
          {/* Open-book center spine shadow on desktop 2-page spread */}
          <div className="zine-spine-shadow absolute inset-y-0 left-1/2 hidden w-12 -translate-x-1/2 md:block" />
        </div>

        {/* === 1. MAGAZINE RUNNING HEADER BAR === */}
        <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-b border-sky-900/15 bg-white/65 px-4 py-2 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 font-mono text-[10px] tracking-wider text-sky-950">
            <span className="font-bold">SUGARFREE ZINE</span>
            <span className="text-sky-900/35">/</span>
            <span className="hidden text-sky-900/70 sm:inline">ISSUE NO.01 · {folio.topic}</span>
            <span
              className={`rounded-xs border px-1.5 py-0.5 text-[9px] font-bold ${
                edition === "admin"
                  ? "border-emerald-500/60 bg-emerald-50 text-emerald-800"
                  : "border-sky-400/50 bg-sky-50 text-sky-800"
              }`}
            >
              {edition === "admin" ? "편집장 교정지 · LV.99" : "독자용 본호"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Folio Indicator */}
            <span className="hidden font-mono text-[10px] text-sky-900/65 sm:inline">
              {folio.left} — {folio.right}
            </span>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setAdminPreviewGuest((prev) => !prev);
                  setSpreadIdx(0);
                  setCertPopup(null);
                  setPassNotice(null);
                }}
                className="cursor-pointer border border-sky-900/25 bg-white/85 px-2 py-0.5 font-mono text-[10px] font-medium text-sky-950 transition-colors hover:bg-sky-50"
              >
                {adminPreviewGuest ? "← 교정지 복귀" : "독자용 보기"}
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close zine"
              className="flex h-6 w-7 cursor-pointer items-center justify-center border border-sky-900/20 bg-white/80 font-mono text-xs text-sky-950 transition-colors hover:bg-sky-950 hover:text-white"
            >
              ×
            </button>
          </div>
        </header>

        {/* === 2. OPEN 2-PAGE SPREAD CANVAS === */}
        <div
          ref={scrollRef}
          className="aero-scroll relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {/* =================================================================
              SPREAD 1 (P.01 — P.02): COVER STORY & ( PNG ) TABLE OF CONTENTS
             ================================================================= */}
          {spreadIdx === 0 && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.01): MAGAZINE COVER + MIXED PNG TYPO + BLINKIES */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-7 md:border-r md:border-b-0">
                {/* Top Bleed Pale Summer Sky Photo Strip + Floating Cloud */}
                <div className="relative">
                  <div className="relative h-36 w-full overflow-hidden border border-sky-900/15 sm:h-40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/sky-clouds.jpg"
                      alt="Japanese summer sky"
                      className="h-full w-full object-cover opacity-90"
                    />
                    <span className="absolute top-2 left-2.5 bg-white/80 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-widest text-sky-950">
                      {edition === "admin" ? "PROOF COPY // LV.99" : "VOL.01 // ZERO GRAVITY"}
                    </span>
                    <span className="absolute bottom-2 left-2.5 bg-white/75 px-1.5 py-0.5 font-mono text-[9px] text-sky-950/85">
                      off-grid · noindex
                    </span>
                  </div>

                  {/* Overlapping Floating Cloud & Sparkling Water Glass */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/manual/sparkling-glass.png"
                    alt="Sparkling glass"
                    className="pointer-events-none absolute -right-2 -bottom-9 h-24 w-auto object-contain drop-shadow-[0_10px_14px_rgba(14,116,144,0.22)]"
                  />
                </div>

                {/* Mixed-Typography Cover Headline WITH REAL CD PNG REPLACING LETTER "O" */}
                <div className="relative mt-6">
                  {edition === "admin" && (
                    <span className="mb-1.5 inline-block -rotate-2 border-2 border-emerald-600/80 px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-emerald-700">
                      EDITOR&apos;S PROOF · 승인됨
                    </span>
                  )}

                  <h3 className="font-display text-[44px] leading-[0.9] font-normal tracking-tight text-sky-950 sm:text-[52px]">
                    <span className="block">SUGAR FREE</span>
                    <span className="mt-1 flex items-center gap-0.5">
                      <span>H</span>
                      {/* Real iridescent CD-ROM replacing the O! */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/manual/cd-disc.png"
                        alt="O"
                        className="inline-block h-[42px] w-[42px] object-contain sm:h-[48px] sm:w-[48px]"
                      />
                      <span>USE</span>
                      <span className="ml-2 self-end pb-1 font-mono text-[10px] font-light tracking-normal text-sky-800/75">
                        (가이드)
                      </span>
                    </span>
                  </h3>

                  <p className="mt-2 font-mono text-[10.5px] italic text-sky-800/80">
                    {edition === "admin"
                      ? "sweet on the surface, pristine in the source code."
                      : "welcome to my home — softly encrypted, slightly chaotic."}
                  </p>
                </div>

                {/* Tight Japanese Magazine Bottom-Left Editorial Column */}
                <div className="mt-5 space-y-3 border-t border-sky-900/15 pt-3.5">
                  <p className="text-[12px] leading-[1.82] font-normal text-sky-950/90">
                    {edition === "admin"
                      ? "편집장 로그인 확인됨. 현재 영화·독서·음식 전 구역의 생성·수정·삭제, 캘린더 비공개(Private) 일정, 방명록 청소 권한이 열려 있습니다. 4a단계 진짜 로그인을 붙이기 전까지 이 교정지는 로컬호스트에서만 열어두시고, 월 1회 Export JSON 백업을 잊지 마세요."
                      : "원래 찾으면 안 되는 주소였는데, 결국 여기까지 와버리셨습니다. 신발과 알고리즘은 문 앞에 벗어두고 천천히 페이지를 넘겨보세요. 당분 0.00g의 탄산수와 수상할 정도로 깔끔한 폴더들, 그리고 만질 순 없지만 다 훔쳐볼 수 있는 기록들이 실온 보관 중입니다."}
                  </p>

                  {/* Y2K Silver-Aqua Mini Blinkie Stamp Strips (Clickable!) */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setBlinkieNote(
                          "검색엔진 출입금지(NOINDEX) 작동 중 — 알고리즘은 이 집 주소를 모릅니다.",
                        )
                      }
                      className="zine-blinkie cursor-pointer px-2.5 py-1 font-mono text-[9.5px] font-semibold tracking-wide text-sky-950 transition-transform hover:-translate-y-0.5 active:scale-95"
                    >
                      ✦ an apple a day keeps the algorithm away
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBlinkieNote(
                          edition === "admin"
                            ? `현재 총 ${totalLogs}건의 기록이 로컬에 보관 중입니다. (P.05에서 용량 확인)`
                            : "수분 섭취 잊지 마세요 · 이 유리온실은 탄산수로 구동 중입니다.",
                        )
                      }
                      className="zine-blinkie cursor-pointer px-2.5 py-1 font-mono text-[9.5px] font-semibold tracking-wide text-emerald-900 transition-transform hover:-translate-y-0.5 active:scale-95"
                    >
                      ★ 0.00g sugar · running on sparkling water
                    </button>
                  </div>

                  {blinkieNote && (
                    <p className="font-mono text-[10px] text-sky-700">↳ {blinkieNote}</p>
                  )}
                </div>
              </section>

              {/* RIGHT PAGE (P.02): TABLE OF CONTENTS WITH REAL ( PNG ) COLUMN + FILE DROPDOWN */}
              <section className="relative flex flex-col justify-between p-5 sm:p-7">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <h4 className="font-display text-2xl tracking-wide text-sky-950">
                      TABLE OF CONTENTS
                    </h4>
                    <span className="font-mono text-[10px] text-sky-900/60">P.02 · 목차</span>
                  </div>

                  {/* Two-Column Zine TOC: Left Blue Hyperlinked Subjects / Right ( PNG ) Cutouts */}
                  <div className="mt-5 grid grid-cols-[minmax(0,1fr)_96px] items-center gap-3">
                    <div className="space-y-3.5">
                      {(edition === "admin"
                        ? [
                            {
                              sub: "Subject 01",
                              title: "(01) 편집장 열쇠 & 소품 카탈로그",
                              page: "P.03",
                              target: 1,
                            },
                            {
                              sub: "Subject 02",
                              title: "(02) 1F·2F 아카이브 & 로컬 키 목록",
                              page: "P.04",
                              target: 1,
                            },
                            {
                              sub: "Subject 03",
                              title: "(03) 실시간 용량·메모리 & 보안 교정표",
                              page: "P.05–06",
                              target: 2,
                            },
                            {
                              sub: "Subject 04",
                              title: "(04) 특별 부록 · 건축가 인증서 & 축복",
                              page: "P.07–08",
                              target: 3,
                            },
                          ]
                        : [
                            {
                              sub: "Subject 01",
                              title: "(01) 이 집의 주요 사물 4종 카탈로그",
                              page: "P.03",
                              target: 1,
                            },
                            {
                              sub: "Subject 02",
                              title: "(02) 포스터 숨긴 거실 · 두꺼워지는 책장",
                              page: "P.04",
                              target: 1,
                            },
                            {
                              sub: "Subject 03",
                              title: "(03) 이상한 체류 수칙 & 6곡 사운드 화보",
                              page: "P.05–06",
                              target: 2,
                            },
                            {
                              sub: "Subject 04",
                              title: "(04) 특별 부록 · 오려 쓰는 투명 입주증",
                              page: "P.07–08",
                              target: 3,
                            },
                          ]
                      ).map((row) => (
                        <button
                          key={row.sub}
                          type="button"
                          onClick={() => setSpreadIdx(row.target)}
                          className="group block w-full cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border border-sky-300/80 bg-sky-50/90 px-2.5 py-0.5 font-mono text-[9.5px] font-semibold text-sky-900 transition-colors group-hover:bg-sky-500 group-hover:text-white">
                              {row.sub}
                            </span>
                            <span className="font-mono text-[9.5px] text-sky-900/50">
                              {row.page}
                            </span>
                          </div>
                          <p className="mt-1 text-[13px] font-medium text-[#1d4ed8] underline decoration-[#1d4ed8]/45 underline-offset-4 transition-colors group-hover:text-sky-600 group-hover:decoration-sky-500">
                            {row.title}
                          </p>
                        </button>
                      ))}
                    </div>

                    {/* Right Vertical Column of Real PNG Cutouts inside Tall Thin Parentheses ( PNG )! */}
                    <div className="flex flex-col items-center gap-2.5">
                      {[
                        { src: "/images/manual/ipod-classic.png", alt: "iPod", target: 1 },
                        { src: "/images/manual/retro-pc.png", alt: "Retro PC", target: 2 },
                        { src: "/images/manual/first-car-key.png", alt: "Key", target: 1 },
                        { src: "/images/manual/water-jug.png", alt: "Water", target: 3 },
                      ].map((obj) => (
                        <button
                          key={obj.src}
                          type="button"
                          onClick={() => setSpreadIdx(obj.target)}
                          className="group flex cursor-pointer items-center justify-center gap-1 transition-transform hover:scale-105 active:scale-95"
                          title={`Jump to section (${obj.alt})`}
                        >
                          <span className="font-display text-3xl font-light text-sky-900/45 select-none">
                            (
                          </span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={obj.src}
                            alt={obj.alt}
                            className="h-12 w-12 object-contain drop-shadow-[0_4px_6px_rgba(14,116,144,0.16)]"
                          />
                          <span className="font-display text-3xl font-light text-sky-900/45 select-none">
                            )
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Raw 90s/00s Windows File Dropdown Easter Egg! */}
                <div className="mt-5 border-t border-sky-900/15 pt-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] text-sky-900/60">
                      ARCHIVE_FILE_INDEX.EXE
                    </span>
                    <span className="font-mono text-[9.5px] text-sky-800/75">
                      {selectedFile.note}
                    </span>
                  </div>

                  <div className="relative mt-1.5">
                    <button
                      type="button"
                      onClick={() => setDropdownOpen((prev) => !prev)}
                      className="flex w-full cursor-pointer items-center justify-between border border-sky-900/35 bg-white px-2.5 py-1 font-mono text-[11px] text-sky-950 shadow-[inset_1px_1px_0_rgba(12,74,110,0.12)]"
                    >
                      <span>{selectedFile.name}</span>
                      <span className="border-l border-sky-900/20 pl-2 text-[10px]">
                        {dropdownOpen ? "▲" : "▼"}
                      </span>
                    </button>

                    {dropdownOpen && (
                      <div className="absolute right-0 bottom-full left-0 z-30 mb-0.5 border border-sky-900/40 bg-white shadow-md">
                        {FILE_DROPDOWN_ITEMS.map((item) => (
                          <button
                            key={item.name}
                            type="button"
                            onClick={() => {
                              setSelectedFile(item);
                              setDropdownOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between px-2.5 py-1 text-left font-mono text-[11px] ${
                              selectedFile.name === item.name
                                ? "bg-[#1d4ed8] text-white"
                                : "text-sky-950 hover:bg-sky-100"
                            }`}
                          >
                            <span>{item.name}</span>
                            <span className="text-[9.5px] opacity-75">{item.note}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =================================================================
              SPREAD 2 (P.03 — P.04): 2000s CIRCULAR CATALOG & ASCII ROOM INDEX
             ================================================================= */}
          {spreadIdx === 1 && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.03): 2000s CIRCULAR SPOTLIGHT OBJECT CATALOG */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-6 md:border-r md:border-b-0">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <div>
                      <span className="font-mono text-[9.5px] tracking-widest text-sky-700 uppercase">
                        OBJECT SPECIMENS
                      </span>
                      <h3 className="font-display text-2xl leading-tight text-sky-950">
                        이 집의 주요 사물 4종
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] text-sky-900/55">P.03 · TAP ITEM</span>
                  </div>

                  {/* 4 Circular Ice-Blue Spotlight Medallions (Y2K Circular Catalog Energy!) */}
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {(["ipod", "apple", "key", "water"] as const).map((k) => {
                      const item = catalogItems[k];
                      const active = selectedCatalog === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSelectedCatalog(k)}
                          className="group relative flex cursor-pointer flex-col items-center text-center"
                        >
                          <div
                            className={`relative flex h-28 w-28 items-center justify-center rounded-full border transition-all duration-200 ${
                              active
                                ? "scale-[1.03] border-sky-500 bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#d9f1fe_65%,#bae6fd_100%)] shadow-[0_12px_26px_-10px_rgba(14,165,233,0.4)]"
                                : "border-sky-900/15 bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#eef8fe_70%,#e0f2fe_100%)] hover:border-sky-400"
                            }`}
                          >
                            {/* Micro label sitting right on circle rim */}
                            <span className="absolute -top-2 left-2 bg-white/95 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-sky-900">
                              {item.micro}
                            </span>
                            <span className="absolute -right-1 bottom-1.5 rounded-full border border-sky-300/80 bg-white/95 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-sky-800">
                              {item.stamp}
                            </span>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.img}
                              alt={item.title}
                              className="h-[72px] w-[72px] object-contain drop-shadow-[0_6px_10px_rgba(14,116,144,0.2)] transition-transform duration-200 group-hover:scale-105"
                            />
                          </div>
                          <span
                            className={`mt-1.5 font-mono text-[10.5px] ${
                              active
                                ? "font-bold text-[#1d4ed8] underline underline-offset-4"
                                : "text-sky-900/75"
                            }`}
                          >
                            {item.tag}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Editorial Hairline Footnote Caption (No SaaS card box!) */}
                <div className="mt-4 border-t border-b border-sky-900/20 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-sky-950">{activeCatalog.title}</p>
                    {activeCatalog.action && (
                      <button
                        type="button"
                        onClick={activeCatalog.action.run}
                        className="cursor-pointer font-mono text-[10.5px] font-semibold text-[#1d4ed8] underline underline-offset-2 hover:text-sky-600"
                      >
                        {activeCatalog.action.label}
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed font-normal text-sky-950/88">
                    {activeCatalog.copy}
                  </p>
                </div>
              </section>

              {/* RIGHT PAGE (P.04): BLUE ASCII ART BACKDROP + IKEA-MAGAZINE ROOM INDEX */}
              <section className="relative flex flex-col justify-between overflow-hidden p-5 sm:p-6">
                {/* Subtle Electric Blue Monospace ASCII Art Background Texture */}
                <pre
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-10 overflow-hidden font-mono text-[10px] leading-[1.35] text-sky-500/[0.15] select-none"
                >
                  {ASCII_WAVE_BG}
                </pre>

                <div className="relative z-10">
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <div>
                      <span className="font-mono text-[9.5px] tracking-widest text-sky-700 uppercase">
                        THE GLASS ROOMS · 3 / 9 OPEN
                      </span>
                      <h3 className="font-display text-2xl leading-tight text-sky-950">
                        2층 유리 빌라 공간 안내
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] text-sky-900/55">P.04</span>
                  </div>

                  {/* Clean Hairline Editorial Room Directory with Real Cutout Thumbnails */}
                  <div className="mt-4 divide-y divide-sky-900/12 border-b border-sky-900/15">
                    {(["cinema", "reading", "dining", "upcoming"] as const).map((rk) => {
                      const rm = roomItems[rk];
                      const active = selectedRoom === rk;
                      return (
                        <button
                          key={rk}
                          type="button"
                          onClick={() => setSelectedRoom(rk)}
                          className={`group flex w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left transition-colors ${
                            active ? "bg-sky-100/55 px-2" : "hover:bg-white/60 hover:px-1.5"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={rm.img}
                              alt={rm.name}
                              className="h-10 w-10 shrink-0 object-contain drop-shadow-xs"
                            />
                            <div className="min-w-0">
                              <p className="font-mono text-[9.5px] text-sky-800/75">{rm.floor}</p>
                              <p className="truncate text-[13px] font-semibold text-sky-950">
                                {rm.name}{" "}
                                <span className="font-mono text-[10px] font-light text-sky-900/60">
                                  {rm.en}
                                </span>
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10.5px] font-semibold text-[#1d4ed8]">
                            {rm.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Room Editorial Note */}
                  <div className="mt-3.5 flex items-start gap-3 bg-white/70 p-3 border-l-2 border-sky-500">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[9.5px] font-semibold text-sky-800">
                        {edition === "admin"
                          ? `STORAGE KEY: ${activeRoom.storageKey}`
                          : `EDITOR'S NOTE · ${activeRoom.floor}`}
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-sky-950/90">
                        {edition === "admin" ? activeRoom.adminNote : activeRoom.guestNote}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bottom Magazine Lime-Mint Strip (Ref: SONGS 4 U editorial footer bar!) */}
                <div className="relative z-10 mt-5 flex items-center justify-between gap-2 bg-gradient-to-r from-lime-200/90 via-emerald-200/85 to-sky-200/85 px-3.5 py-2 text-sky-950">
                  <div className="font-mono text-[10.5px] font-bold tracking-wider">
                    ROOMS 4 U : <span className="font-normal">1F TV · 2F SHELF · 1F TABLE</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpTo(onEnterHouse)}
                    className="cursor-pointer font-mono text-[10.5px] font-bold text-[#1d4ed8] underline underline-offset-2 hover:text-sky-950"
                  >
                    빌라 입장 ↗
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* =================================================================
              SPREAD 3 (P.05 — P.06):
              GUEST -> FEATURE ESSAY + RETRO PC SPEECH + FORTUNE SLIP + IPOD PLAYLIST
              ADMIN -> EDITOR'S STORAGE TELEMETRY + 32-SECTOR MEMORY + PROOF STAMPS
             ================================================================= */}
          {spreadIdx === 2 && edition === "guest" && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.05): RETRO PC SPEECH BUBBLE + 2-COL ESSAY + FORTUNE PAPER SLIP */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-7 md:border-r md:border-b-0">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-bold tracking-widest text-sky-900 uppercase">
                      FEATURE // 체류 수칙 (아닐수도)
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.05</span>
                  </div>

                  {/* Real Retro PC Cutout + Crisp Oval White Speech Bubble with Blue Underlined Text */}
                  <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/retro-pc.png"
                      alt="Retro Desktop PC"
                      className="h-28 w-auto shrink-0 object-contain drop-shadow-[0_8px_14px_rgba(12,74,110,0.18)]"
                    />
                    <button
                      type="button"
                      onClick={() => setPcBubbleAlt((prev) => !prev)}
                      className="cursor-pointer rounded-[999px] border border-sky-900/25 bg-white px-4 py-3 text-center shadow-xs transition-transform hover:scale-[1.02] active:scale-95"
                    >
                      <p className="font-display text-[15px] leading-snug text-[#1d4ed8] underline decoration-[#1d4ed8]/60 underline-offset-4">
                        {pcBubbleAlt
                          ? "Don't tell the algorithm you're here."
                          : "You are allowed to wander around whatever you'd like."}
                      </p>
                      <span className="mt-1 block font-mono text-[8.5px] text-sky-900/50">
                        (말풍선을 눌러보세요)
                      </span>
                    </button>
                  </div>

                  {/* Tight 2-Column Japanese Magazine Editorial Copy */}
                  <div className="mt-4 grid grid-cols-1 gap-3.5 border-t border-sky-900/15 pt-3.5 text-[11.5px] leading-[1.78] text-sky-950/90 sm:grid-cols-2">
                    <p>
                      <strong className="block font-semibold text-sky-950">
                        01. 유리창 너머의 규칙
                      </strong>
                      이 집의 모든 기록은 눈으로 읽고, 검색하고, 태그로 걸러내는 용도로 열려
                      있습니다. 수정과 삭제 자물쇠는 평행우주 침실의 주인장만 열 수 있도록 잠겨
                      있습니다.
                    </p>
                    <p>
                      <strong className="block font-semibold text-sky-950">
                        02. 오래 머물러도 괜찮음
                      </strong>
                      아무것도 사지 않아도 되며, 가입할 필요도 없습니다. 가끔 너무 투명해서 어지러울
                      때는 상단 우측 × 버튼을 눌러 위젯을 전부 접어두세요.
                    </p>
                  </div>
                </div>

                {/* Interactive Fortune-Cookie Paper Slip (Pull a New Note!) */}
                <div className="mt-5">
                  <div className="flex items-center justify-between font-mono text-[9.5px] text-sky-900/60">
                    <span>LUCKY PAPER SLIP · #{fortuneIdx + 1} / {FORTUNE_SLIPS.length}</span>
                    <button
                      type="button"
                      onClick={() => setFortuneIdx((i) => (i + 1) % FORTUNE_SLIPS.length)}
                      className="cursor-pointer font-semibold text-[#1d4ed8] underline underline-offset-2 hover:text-sky-600"
                    >
                      새 쪽지 뽑기 ↻
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFortuneIdx((i) => (i + 1) % FORTUNE_SLIPS.length)}
                    className="mt-1.5 flex w-full cursor-pointer items-center justify-between gap-3 border border-sky-900/20 bg-white px-4 py-2.5 text-left shadow-[2px_3px_0_rgba(14,116,144,0.12)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    <span className="h-3 w-1 shrink-0 bg-sky-500" />
                    <span className="flex-1 text-xs font-medium text-sky-950">
                      {FORTUNE_SLIPS[fortuneIdx]}
                    </span>
                    <span className="font-mono text-[9px] text-sky-900/45">
                      {String(fortuneIdx + 11).padStart(2, "0")}
                    </span>
                  </button>
                </div>
              </section>

              {/* RIGHT PAGE (P.06): 3RD-GEN IPOD SOUND EDITORIAL + REAL 6-TRACK PLAYLIST */}
              <section className="relative flex flex-col justify-between p-5 sm:p-7">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-bold tracking-widest text-sky-900 uppercase">
                      SOUND FEATURE // NOW IN ROTATION
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.06</span>
                  </div>

                  {/* Overlapping Real 3rd-Gen iPod + Blue Ice Cutout */}
                  <div className="relative mt-4 flex items-center justify-center py-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/cloud-cumulus.png"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 right-2 w-40 object-contain opacity-55"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/ipod-classic.png"
                      alt="3rd Gen iPod"
                      className="relative z-10 h-36 w-auto -rotate-3 object-contain drop-shadow-[0_14px_18px_rgba(12,74,110,0.25)]"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/blue-ice.png"
                      alt="Blue Ice"
                      className="relative z-20 -ml-5 mt-14 h-16 w-auto object-contain drop-shadow-md"
                    />
                  </div>

                  {/* Crisp Magazine Tracklist from Real PLAYLIST */}
                  <div className="mt-3 border-t border-sky-900/20 pt-2.5">
                    <p className="mb-2 font-mono text-[9.5px] font-bold tracking-widest text-sky-800 uppercase">
                      SONGS 4 U · 6 TRACKS IN HOUSE PLAYER
                    </p>
                    <ol className="divide-y divide-sky-900/10 font-mono text-[11px]">
                      {PLAYLIST.map((track, idx) => (
                        <li
                          key={track.id}
                          className="flex items-center justify-between gap-2 py-1 text-sky-950"
                        >
                          <span className="truncate">
                            <span className="mr-2 text-sky-700/70">0{idx + 1}</span>
                            <span className="font-sans font-medium">{track.title}</span>
                            <span className="ml-1.5 text-[10px] text-sky-900/55">
                              — {track.artist}
                            </span>
                          </span>
                          <span className="shrink-0 text-[10px] text-sky-900/50">
                            {track.durationLabel}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                <p className="mt-4 border-t border-sky-900/15 pt-2.5 font-mono text-[10px] text-sky-900/70">
                  ※ 바탕화면 우측 하단 Music 위젯에서 재생하면 방을 이동해도 음악이 이어집니다.
                </p>
              </section>
            </div>
          )}

          {/* ADMIN SPREAD 3 (P.05 — P.06): EDITOR'S STORAGE & BACKUP PROOF SHEET */}
          {spreadIdx === 2 && edition === "admin" && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.05): LIVE STORAGE TELEMETRY & 32-SECTOR CRYSTAL MEMORY */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-7 md:border-r md:border-b-0">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-bold tracking-widest text-emerald-800 uppercase">
                      EDITOR&apos;S PROOF // LOCAL STORAGE
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.05</span>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <h3 className="font-display text-2xl text-sky-950">실시간 용량 검표표</h3>
                    <span className="font-mono text-xs font-bold text-emerald-800">
                      {storageInfo.usedKb} KB / 5,000 KB ({Math.round(storagePercent)}%)
                    </span>
                  </div>

                  {/* 32-Sector Crystal Memory Strip */}
                  <div className="mt-3 border border-sky-900/20 bg-white/80 p-2">
                    <div className="grid grid-cols-16 gap-1">
                      {memoryBlocks.map((used, i) => (
                        <span
                          key={i}
                          className={`h-4 border ${
                            used
                              ? "border-emerald-500/70 bg-gradient-to-b from-lime-300 to-emerald-500"
                              : "border-sky-900/10 bg-sky-50/70"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* 8-Key Hairline Print Table */}
                  <div className="mt-4 divide-y divide-sky-900/12 border-t border-b border-sky-900/20 font-mono text-[10.5px]">
                    {storageInfo.perKey.map((item) => (
                      <div key={item.key} className="flex items-center justify-between py-1.5">
                        <span className="text-sky-900/80">{item.key}</span>
                        <span className="font-semibold text-sky-950">{item.kb} KB</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 bg-emerald-100/75 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-emerald-950">
                    원본 = 월 1회 Export JSON (이중 보관)
                  </span>
                  <button
                    type="button"
                    onClick={() => jumpTo(onOpenAdmin)}
                    className="cursor-pointer font-mono text-[10.5px] font-bold text-[#1d4ed8] underline underline-offset-2"
                  >
                    백업 창 열기 ↗
                  </button>
                </div>
              </section>

              {/* RIGHT PAGE (P.06): PROOF STAMPS & NEXT ISSUE SCHEDULE */}
              <section className="relative flex flex-col justify-between p-5 sm:p-7">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-bold tracking-widest text-emerald-800 uppercase">
                      SECURITY PROOF & NEXT ISSUE
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.06</span>
                  </div>

                  {/* Active Guard Stamp Checklist */}
                  <div className="mt-4 space-y-2">
                    {[
                      "쓰기 실패 롤백 · 안전 Merge 백업 복구",
                      "이미지 EXIF 제거 · 1MB 상한 · SVG 차단",
                      "NOINDEX 검색 차단 · 기본 보안 헤더 4종",
                      "캘린더 기본값 PRIVATE · 방명록 즉시공개",
                      "4a단계 Supabase Auth 전까지 공개 배포 금지",
                    ].map((line, i) => (
                      <div
                        key={line}
                        className="flex items-center justify-between gap-2 border-b border-dashed border-sky-900/15 pb-1.5 text-xs text-sky-950"
                      >
                        <span>{line}</span>
                        <span
                          className={`shrink-0 border px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                            i === 4
                              ? "border-amber-500/70 text-amber-800"
                              : "border-emerald-500/70 text-emerald-800"
                          }`}
                        >
                          {i === 4 ? "RULE" : "PASS"}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Next Issue Editorial Schedule with Real Water Jug + UFO Cutouts */}
                  <div className="mt-5 flex items-center gap-3.5 border border-sky-900/15 bg-white/75 p-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/water-jug.png"
                      alt="Water Jug"
                      className="h-20 w-auto shrink-0 object-contain"
                    />
                    <div className="space-y-1 text-[11.5px] leading-relaxed text-sky-950">
                      <p className="font-mono text-[9.5px] font-bold text-sky-700">
                        NEXT ISSUE SCHEDULE
                      </p>
                      <p>· 다음 아카이브: 1F KitchenBar &apos;My Recipes&apos;</p>
                      <p>· 3단계: 블렌더 2층 빌라 .glb + 터치 이동</p>
                      <p>· 4a→4b→4c: Supabase · R2 · Vercel 실배포</p>
                      <p>· 5단계: 2호점(my-cyworld-chat) 완전 분리</p>
                    </div>
                  </div>
                </div>

                <p className="mt-4 font-mono text-[9.5px] text-sky-900/60">
                  ※ .env 비밀 키는 채팅창·GitHub 절대 업로드 금지 · 4c 토큰 만료일은 달력에 기록
                </p>
              </section>
            </div>
          )}

          {/* =================================================================
              SPREAD 4 (P.07 — P.08): SPECIAL APPENDIX PASS & Y2K GUARDIAN ENDING
             ================================================================= */}
          {spreadIdx === 3 && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.07): SCISSORS-CUT MAGAZINE APPENDIX HOLOGRAPHIC PASS */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-7 md:border-r md:border-b-0">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-bold tracking-widest text-sky-900 uppercase">
                      ✂ SPECIAL APPENDIX // 특별 부록
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.07</span>
                  </div>

                  {/* Dashed Scissors-Cut Coupon Frame */}
                  <div className="mt-4 border border-dashed border-sky-900/35 bg-white/65 p-4">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="font-bold text-sky-950">
                        {edition === "admin" ? "마스터 건축가 부록 카드" : "오려 쓰는 투명 입주증"}
                      </span>
                      <span className="text-sky-700">
                        {edition === "admin"
                          ? `${adminCheckedCount}/3`
                          : `${guestCheckedCount}/3`}
                      </span>
                    </div>

                    {/* 3 Clean Switches */}
                    <div className="mt-3 space-y-1.5">
                      {(edition === "admin"
                        ? [
                            "01 · 아카이브 9종 채우기 (현재 3/9)",
                            "02 · 블렌더 3D 비치 빌라(.glb) 연결",
                            "03 · 4a→4b→4c 1호점 실배포 가동",
                          ]
                        : [
                            "01 · 우측 플레이어에서 노래를 틀어보았다",
                            "02 · 1층 혹은 2층 아카이브를 구경했다",
                            "03 · 파란 유리 사과 방명록에 인사했다",
                          ]
                      ).map((label, idx) => {
                        const on = edition === "admin" ? adminChecks[idx] : guestChecks[idx];
                        return (
                          <button
                            key={label}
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
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 border px-3 py-1.5 text-left text-[11.5px] transition-colors ${
                              on
                                ? "border-emerald-400/80 bg-emerald-50/75 font-medium text-sky-950"
                                : "border-sky-900/15 bg-white/80 text-sky-900/80 hover:bg-sky-50/60"
                            }`}
                          >
                            <span>{label}</span>
                            <span className="font-mono text-[10px] font-bold text-emerald-700">
                              {on ? "[✓]" : "[ ]"}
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
                        placeholder="부록 카드에 새길 닉네임 (선택)"
                        aria-label="Nickname for pass"
                        className="mt-2.5 h-8 w-full border border-sky-900/25 bg-white px-2.5 text-[15px] text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-500 sm:text-xs"
                      />
                    )}

                    {/* Live Frost-Clearing Collector Card Preview */}
                    <div
                      className={`relative mt-3 overflow-hidden border border-sky-300/80 p-3.5 transition-all duration-500 ${
                        edition === "admin" || guestCheckedCount === 3
                          ? "bg-gradient-to-br from-white via-sky-100/90 to-emerald-100/85 shadow-md"
                          : "bg-sky-50/55"
                      }`}
                    >
                      {(edition === "admin" || guestCheckedCount === 3) && (
                        <div
                          aria-hidden="true"
                          className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/85 to-transparent"
                        />
                      )}
                      <div
                        className={`relative z-10 flex items-center justify-between gap-3 transition-all duration-500 ${
                          edition === "admin" || guestCheckedCount === 3
                            ? "blur-0 opacity-100"
                            : guestCheckedCount === 2
                              ? "blur-[1px] opacity-85"
                              : "blur-[3px] opacity-60"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/images/guestbook-apple-blue.png"
                            alt="Apple"
                            className="h-10 w-auto shrink-0 object-contain"
                          />
                          <div className="min-w-0">
                            <p className="font-mono text-[8.5px] font-bold tracking-widest text-sky-700">
                              {edition === "admin" ? "LV99-PROOF" : `SFH-${String(totalLogs + 101).padStart(4, "0")}`}
                            </p>
                            <p className="truncate font-display text-lg text-sky-950">
                              {edition === "admin"
                                ? "SUGARFREE · EDITOR"
                                : nickname.trim() || "READER NO.01"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[9.5px] text-emerald-700">
                          0.00g
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="font-mono text-[9.5px] text-sky-900/60">
                        {passNotice ?? "※ 3개 체크 시 서리가 걷힙니다"}
                      </span>
                      <button
                        type="button"
                        onClick={issuePass}
                        className="aero-start-btn shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-[11px] font-bold text-white"
                      >
                        <span className="relative z-10">크게 보기 / 소장 ✦</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* RIGHT PAGE (P.08): NOSTALGIC Y2K GUARDIAN CHARM ENDING */}
              <section className="relative flex flex-col items-center justify-between p-5 text-center sm:p-7">
                <div className="flex w-full items-baseline justify-between border-b border-sky-900/20 pb-2">
                  <span className="font-mono text-[10px] font-bold tracking-widest text-sky-900 uppercase">
                    BACK COVER // STAY HYDRATED
                  </span>
                  <span className="font-mono text-[10px] text-sky-900/55">P.08</span>
                </div>

                {/* Soft Inner-Bevel Y2K Guardian Charm Frame */}
                <div className="relative my-4 flex w-full max-w-[330px] flex-col items-center overflow-hidden border-4 border-sky-200/80 bg-gradient-to-b from-sky-100/80 via-white/90 to-emerald-50/75 px-5 py-6 shadow-[inset_0_0_24px_rgba(14,165,233,0.18),0_12px_28px_-12px_rgba(14,116,144,0.22)]">
                  {/* Real Wings + Milk Bottle + Rainbow Bubble Still-Life Composition */}
                  <div className="relative flex h-36 w-full items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/angel-wings.png"
                      alt="White Angel Wings"
                      className="h-32 w-auto object-contain opacity-95 drop-shadow-[0_6px_14px_rgba(14,165,233,0.22)]"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/milk-bottle.png"
                      alt="Glass Milk Bottle"
                      className="absolute h-24 w-auto object-contain drop-shadow-[0_10px_14px_rgba(12,74,110,0.22)]"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/bubble-rainbow.png"
                      alt="Rainbow Soap Bubble"
                      className="animate-bubble-mid pointer-events-none absolute top-1 right-6 h-11 w-11 object-contain"
                    />
                  </div>

                  <p className="mt-2 font-display text-lg leading-snug text-sky-950">
                    Here&apos;s a little glasshouse to watch over you and your localhost to keep it
                    crisp ~ Ok!
                  </p>
                  <p className="mt-2 text-[11.5px] leading-relaxed font-normal text-sky-900/80">
                    오늘도 수분 섭취 잊지 마세요.
                    <br />
                    와이파이가 닿는 날이면 언제든 다시 펼쳐보세요.
                  </p>
                </div>

                {/* Bottom Quick Actions */}
                <div className="flex w-full flex-wrap items-center justify-center gap-3 border-t border-sky-900/15 pt-3 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => jumpTo(onOpenGuestbook)}
                    className="cursor-pointer font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-sky-600"
                  >
                    파란 사과 방명록 남기기 ↗
                  </button>
                  <span className="text-sky-900/30">·</span>
                  <button
                    type="button"
                    onClick={() => jumpTo(onEnterHouse)}
                    className="cursor-pointer font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-sky-600"
                  >
                    2층 빌라 구역으로 ↗
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>

        {/* === 3. WII-STYLE GLOSSY ROUNDED BACK / NEXT FOOTER BAR === */}
        <footer className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-t border-sky-900/15 bg-white/75 px-4 py-2.5 backdrop-blur-md sm:px-6">
          <button
            type="button"
            disabled={spreadIdx === 0}
            onClick={() => setSpreadIdx((prev) => Math.max(0, prev - 1))}
            className="aero-aqua-bevel flex h-8 cursor-pointer items-center gap-1 rounded-full border border-sky-300/80 px-4 font-mono text-[11px] font-semibold text-sky-950 transition-transform hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-35"
          >
            ‹ Back
          </button>

          {/* Page Spread Dots */}
          <div className="flex items-center gap-2">
            {spreadFolios.map((f, idx) => (
              <button
                key={f.left}
                type="button"
                onClick={() => setSpreadIdx(idx)}
                className={`cursor-pointer rounded-full px-2.5 py-0.5 font-mono text-[10px] transition-all ${
                  idx === spreadIdx
                    ? edition === "admin"
                      ? "bg-emerald-600 font-bold text-white"
                      : "bg-sky-600 font-bold text-white"
                    : "text-sky-900/65 hover:bg-sky-100/80"
                }`}
              >
                {f.left}–{f.right}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={spreadIdx === totalSpreads - 1}
            onClick={() => setSpreadIdx((prev) => Math.min(totalSpreads - 1, prev + 1))}
            className="aero-aqua-bevel flex h-8 cursor-pointer items-center gap-1 rounded-full border border-sky-300/80 px-4 font-mono text-[11px] font-semibold text-sky-950 transition-transform hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-35"
          >
            Next ›
          </button>
        </footer>

        {/* === 4. FULL-SIZE HOLOGRAPHIC APPENDIX CARD POPUP === */}
        {certPopup && (
          <div
            className="animate-backdrop-in absolute inset-0 z-30 flex items-center justify-center bg-sky-950/24 p-4 backdrop-blur-[5px]"
            onClick={() => setCertPopup(null)}
          >
            <div
              className="animate-modal-pop relative w-full max-w-[400px] overflow-hidden rounded-[22px] border-2 border-white bg-gradient-to-br from-white/96 via-sky-100/92 to-emerald-100/88 p-6 shadow-[0_32px_72px_-14px_rgba(12,74,110,0.45),inset_0_2px_2px_#fff]"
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
                      ? "EDITOR · ARCHITECT PASS"
                      : "SPECIAL APPENDIX PASS"}
                  </span>
                  <span>{certPopup.serialNo}</span>
                </div>

                <div className="mt-4 flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white bg-white/85 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/guestbook-apple-blue.png"
                      alt="Apple Emblem"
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
                    ? "SUGARFREE ZINE 창간호 특별 부록 — 본 카드는 2층 유리 비치 빌라 편집장의 최고 권한을 증명합니다. 월 1회 JSON 백업과 함께 평온한 개발 되세요."
                    : "SUGARFREE ZINE 창간호 특별 부록 — 귀하는 이 유리온실의 모든 페이지를 훔쳐본 정식 입주민입니다. 와이파이가 닿는 날 다시 놀러 오세요."}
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
