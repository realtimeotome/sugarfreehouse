"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PLAYLIST } from "@/data/playlist";
import type { AudioPlayerController } from "@/hooks/useAudioPlayer";
import {
  createLocalBackupJson,
  getLastBackupTimestamp,
  LOCAL_BACKUP_KEYS,
  recordLastBackupTimestamp,
} from "@/lib/localStorageSafety";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface ManualStats {
  moviesCount: number;
  booksCount: number;
  foodsCount: number;
  recipesCount: number;
  beautyCount: number;
  routinesCount: number;
  worksCount: number;
  diaryCount: number;
  closetCount: number;
  lookbookCount: number;
}

interface ManualModalProps {
  isAdmin: boolean;
  audioPlayer: AudioPlayerController;
  stats: ManualStats;
  onClose: () => void;
  onOpenGuestbook: () => void;
  onOpenAdmin: () => void;
  onEnterHouse: () => void;
}

type ManualEdition = "guest" | "admin";
type CatalogKey = "ipod" | "apple" | "key" | "water";
type RoomKey =
  | "cinema"
  | "reading"
  | "dining"
  | "recipes"
  | "beauty"
  | "routines"
  | "works"
  | "diary"
  | "closet"
  | "lookbook"
  | "directory";

interface TasteSelection {
  drink: "FIZZ" | "STILL" | null;
  time: "MIDNIGHT" | "DAYLIGHT" | null;
  room: "CINEMA" | "READING" | null;
}

interface CertificatePopup {
  holderName: string;
  vibeCode: string;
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

const HOUSE_WHISPER_TIPS = [
  "2층 서재에 들어섰다면 목록에서 멈추지 말 것. 우측 상단의 Shelf 버튼을 누르는 순간, 책의 실제 쪽수만큼 두꺼워지는 투명 유리 책장이 눈앞에 펼쳐지니까요.",
  "영화 아카이브의 바깥 목록엔 의도적으로 포스터를 숨겨두었습니다. 궁금한 제목을 가볍게 눌러 안으로 들어갈 것—주얼케이스 속 진짜 포스터는 호기심 있는 방문자에게만 허락됩니다.",
  "영화 상세 화면의 ‘↻ ×N’ 표식을 그냥 지나치는 건 하수의 방식. 유독 숫자가 높은 작품 하나쯤은, 주인이 계절마다 꺼내 입는 빈티지 코트 같은 존재입니다.",
  "데스크톱 우측 상단의 작은 × 버튼을 눌러보셨나요? 화면을 채우던 위젯들이 수증기처럼 흩어지고, 오직 투명한 하늘과 창문만 남는 완벽한 휴식이 시작됩니다.",
  "이 페이지 옆, P.06의 아이팟 트랙 리스트는 단순한 장식이 아닙니다. 제목을 터치해 보세요. 잡지를 넘기며 바로 흐르는 사운드트랙만큼 근사한 부록도 드무니까요.",
  "식당 아카이브의 ‘Want to Try’ 탭은 일종의 미식 예고편. 상세 화면의 Open Map ↗을 따라가면 주인이 몰래 찜해둔 골목의 좌표까지 우아하게 훔쳐볼 수 있습니다.",
  "파란 유리 사과 방명록에 인사를 남기는 건 언제든 환영입니다. 단, 번잡한 링크 대신 짧은 문장 하나만 얹어둘 것—이 유리온실은 오직 취향으로만 대화하니까요.",
  "오른쪽 위 ‘Updates’ 위젯에서 ‘+5’를 눌러보세요. 어제와 오늘, 이 집의 어느 유리창이 새로 닦였는지 가장 정직한 공사 일지가 거기 숨어 있습니다.",
] as const;

const GUEST_FILE_DROPDOWN = [
  { name: "mood_today_final.jpg", note: "구름 많고 맑음" },
  { name: "secret_playlist.m3u", note: "P.06에서 바로 재생 가능" },
  { name: "glass_water_00.png", note: "당분 0.00g · 얼음 가득" },
  { name: "wifi_signal.log", note: "닿는 동안 자유 체류" },
  { name: "do_not_click.txt", note: "결국 눌러보셨군요" },
] as const;

const ADMIN_FILE_DROPDOWN = [
  { name: "house.glb", note: "초안 · 벽이 없음" },
  { name: "house_final.glb", note: "수영장 물이 자꾸 샘" },
  { name: "house_final2.glb", note: "유리 투명도 0.02 조절" },
  { name: "house_realfinal_ok.glb", note: "3단계 연결 예정" },
  { name: "dont_open.png", note: ".env는 절대 올리지 말 것" },
] as const;

const OWNER_LAUNCH_CHECKLIST = [
  { id: "stage1", stage: "1단계", text: "내부 대형 아카이브 11종 + Central Hall 완료 ✓" },
  { id: "stage4a", stage: "4a", text: "Supabase 서울 DB · Auth · 전 테이블 RLS 완료 ✓" },
  { id: "stage3", stage: "3단계", text: "블렌더 2층 빌라 .glb + Draco/Basis 셀프호스팅" },
  { id: "stage4b", stage: "4b", text: "Cloudflare R2 공개/비공개 창고 · 1080px WebP · MP3 완료 ✓" },
  { id: "stage4c", stage: "4c", text: "Vercel 서울 실배포 · Private Updates PAT 완료 ✓" },
  { id: "stage5", stage: "5단계", text: "2호점(my-cyworld-chat) 별도 폴더·DB 완전 분리" },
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
  audioPlayer,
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

  // Interactive Zine State
  const [blinkieNote, setBlinkieNote] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [guestFileIdx, setGuestFileIdx] = useState(1);
  const [adminFileIdx, setAdminFileIdx] = useState(2);
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogKey>("ipod");
  const [selectedRoom, setSelectedRoom] = useState<RoomKey>("cinema");
  const [fortuneIdx, setFortuneIdx] = useState(0);
  const [pcBubbleAlt, setPcBubbleAlt] = useState(false);

  // Guest Taste Pass State
  const [taste, setTaste] = useState<TasteSelection>({
    drink: null,
    time: null,
    room: null,
  });
  const [nickname, setNickname] = useState("");
  const [passNotice, setPassNotice] = useState<string | null>(null);
  const [certPopup, setCertPopup] = useState<CertificatePopup | null>(null);

  // Admin Practical Backup & Pre-Launch Checklist State
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => getLastBackupTimestamp());
  const [quickBackupFeedback, setQuickBackupFeedback] = useState<string | null>(null);
  const [doneChecklist, setDoneChecklist] = useState<Set<string>>(() => new Set());

  const totalSpreads = 4;
  const totalLogs =
    stats.moviesCount +
    stats.booksCount +
    stats.foodsCount +
    stats.recipesCount +
    stats.beautyCount +
    stats.routinesCount +
    stats.worksCount +
    stats.diaryCount +
    stats.closetCount +
    stats.lookbookCount;

  const storageInfo = useMemo(() => measureLocalStorageKb(), []);
  const storagePercentExact = Math.min(100, (storageInfo.usedKb / 5000) * 100);
  const storagePercentLabel =
    storagePercentExact > 0 && storagePercentExact < 0.1
      ? "< 0.1"
      : storagePercentExact.toFixed(1);

  const getStorageKeyStyle = (key: string) => {
    if (key.includes("guestbook")) {
      return {
        bar: "bg-gradient-to-b from-indigo-200 via-sky-200 to-indigo-300/90",
        dot: "bg-indigo-300",
      };
    }
    if (key.includes("movie")) {
      return {
        bar: "bg-gradient-to-b from-sky-300 via-sky-400 to-sky-500/90",
        dot: "bg-sky-400",
      };
    }
    if (key.includes("book")) {
      return {
        bar: "bg-gradient-to-b from-cyan-300 via-teal-300 to-teal-400/90",
        dot: "bg-teal-400",
      };
    }
    if (key.includes("diary") || key.includes("memo")) {
      return {
        bar: "bg-gradient-to-b from-indigo-300 via-sky-300 to-indigo-400/90",
        dot: "bg-indigo-400",
      };
    }
    if (key.includes("closet") || key.includes("lookbook")) {
      return {
        bar: "bg-gradient-to-b from-sky-200 via-cyan-300 to-indigo-300/90",
        dot: "bg-cyan-400",
      };
    }
    if (key.includes("work")) {
      return {
        bar: "bg-gradient-to-b from-blue-300 via-sky-400 to-indigo-400/90",
        dot: "bg-blue-400",
      };
    }
    if (key.includes("routine")) {
      return {
        bar: "bg-gradient-to-b from-indigo-200 via-sky-300 to-cyan-300/90",
        dot: "bg-sky-300",
      };
    }
    if (key.includes("beauty")) {
      return {
        bar: "bg-gradient-to-b from-sky-200 via-cyan-200 to-indigo-200/90",
        dot: "bg-cyan-300",
      };
    }
    if (key.includes("recipe")) {
      return {
        bar: "bg-gradient-to-b from-amber-200 via-lime-200 to-emerald-300/90",
        dot: "bg-lime-400",
      };
    }
    if (key.includes("food")) {
      return {
        bar: "bg-gradient-to-b from-lime-300 via-emerald-300 to-emerald-400/90",
        dot: "bg-emerald-400",
      };
    }
    return {
      bar: "bg-gradient-to-b from-slate-200 via-sky-200 to-slate-300/90",
      dot: "bg-slate-300",
    };
  };

  const spreadFolios = [
    { left: "P.01", right: "P.02", topic: edition === "admin" ? "EDITOR'S PROOF" : "COVER & INDEX" },
    { left: "P.03", right: "P.04", topic: "CATALOG & ROOMS" },
    { left: "P.05", right: "P.06", topic: edition === "admin" ? "STORAGE & GUARD" : "FEATURE & SOUND" },
    { left: "P.07", right: "P.08", topic: edition === "admin" ? "OPS CHECKLIST" : "SPECIAL APPENDIX" },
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
      img: "/images/manual/ipod-classic.webp",
      tag: "music",
      stamp: "6 TRACKS",
      micro: "audio",
      title: "3세대 아이팟 · 6곡 사운드 플레이어",
      copy: "우측 하단 Music 위젯이나 이 잡지 P.06에서 바로 재생할 수 있습니다. 3D 빌라 구역으로 넘어가도 노래는 끊기지 않습니다. 무음의 유리는 조금 적적하니까요.",
      action: { label: "P.06에서 노래 틀기 →", run: () => setSpreadIdx(2) },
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
      img: "/images/manual/first-car-key.webp",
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
      img: "/images/manual/sparkling-glass.webp",
      tag: "clear",
      stamp: "0.00g",
      micro: "sky ×",
      title: "탄산수 한 잔 · 상단 × 월페이퍼 모드",
      copy: "화면에 떠 있는 창들이 번거로우십니까? 상단 우측 ×를 누르면 모든 위젯이 탄산 기포처럼 흩어지고 오직 하늘과 배경만 남습니다.",
    },
  };

  // NOTE: Whenever a new archive is added (e.g. My Recipes), update this room directory too!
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
      img: "/images/manual/cd-disc.webp",
      storageKey: "sugarfreehouse_movies_v1",
      guestNote:
        "바깥 목록에서는 스포일러처럼 포스터를 살짝 숨겨두었어요. 궁금한 영화 제목을 클릭해 안으로 들어가면, 투명 주얼케이스 속 포스터와 주인이 적어둔 긴 감상문·재관람 기록까지 천천히 구경하실 수 있습니다.",
      adminNote:
        "Watched / Watchlist 2개 탭과 재관람(+1), 무드 태그가 열려 있어요. 새 영화를 기록하거나 포스터를 올리면 로컬에 자동 저장되며, 추후 4a단계에서 Supabase로 그대로 옮길 예정입니다.",
    },
    reading: {
      floor: "2F · SHELF",
      name: "독서 기록실",
      en: "Reading Archive",
      count: `${stats.booksCount}권`,
      img: "/images/manual/mint-soap.webp",
      storageKey: "sugarfreehouse_books_v1",
      guestNote:
        "문을 열면 실제 책 쪽수에 맞춰 두께가 달라지는 투명 유리 책장이 연도 구분 없이 한 줄로 쭈르륵 펼쳐집니다. 우측 상단 Index 버튼으로 연도별 목록 보기로 전환해 밑줄 문장도 함께 훑어볼 수 있어요.",
      adminNote:
        "Finished / Reading / To Read 3개 탭과 원클릭 상태 전환, 밑줄 인용구 기록을 지원해요. (로컬 저장 키: sugarfreehouse_books_v1)",
    },
    dining: {
      floor: "1F · TABLE",
      name: "먹은 거 · 카페",
      en: "Dining Archive",
      count: `${stats.foodsCount}곳`,
      img: "/images/manual/green-grapes.webp",
      storageKey: "sugarfreehouse_foods_v1",
      guestNote:
        "다녀온 카페와 식당을 사진 비율 하나 자르지 않고 그대로 담아둔 0칼로리 메뉴판이에요. 마음에 드는 곳을 발견하면 상세 화면의 Open Map ↗ 버튼을 눌러 실제 골목 위치까지 바로 확인하실 수 있어요.",
      adminNote:
        "Cards↔Index 전환과 외부 지도 링크(nofollow)가 적용되어 있어요. 추후 4a단계에서 동네·방문일별 공개 여부를 선택하는 옵션이 추가될 예정입니다.",
    },
    recipes: {
      floor: "1F · KITCHEN",
      name: "내 레시피 북",
      en: "My Recipes",
      count: `${stats.recipesCount}개`,
      img: "/images/cutouts/egg-carton.webp",
      storageKey: "sugarfreehouse_recipes_v1",
      guestNote:
        "직접 만들어 먹는 집밥·홈카페 레시피를 모아둔 아크릴 카드함이에요. 상세 화면에서 재료를 하나씩 체크하거나 조리 단계를 눌러 하이라이트하면서 따라 만들어 볼 수 있답니다.",
      adminNote:
        "My Kitchen/Want to Cook 2탭 · 줄바꿈 복붙 재료/순서 · My Twist · +1 Cooked · nofollow 출처 링크 지원. (키: sugarfreehouse_recipes_v1)",
    },
    beauty: {
      floor: "1F · VANITY",
      name: "뷰티 · 향수",
      en: "Beauty & Scent",
      count: `${stats.beautyCount}개`,
      img: "/images/cutouts/pastel-soaps-stack.webp",
      storageKey: "sugarfreehouse_beauty_v1",
      guestNote:
        "1층 파우더룸에 진열된 향수, 스킨케어, 메이크업, 바디·헤어 기록장이에요. 지금 쓰는 선반(On Shelf)부터 다 비운 공병(Empties), 위시리스트까지 향 인상과 재구매 평을 함께 훑어볼 수 있어요.",
      adminNote:
        "On Shelf / Empties / Wishlist 3탭 · 심플 Scent 기록 · 재구매 판정 · 공병 수(+1 Bottle) · nofollow 링크 지원. (키: sugarfreehouse_beauty_v1)",
    },
    routines: {
      floor: "1F · MIRROR",
      name: "데일리 루틴 거울",
      en: "Daily Routine",
      count: `${stats.routinesCount}개`,
      img: "/images/cutouts/vanity-mirror-led.webp",
      storageKey: "sugarfreehouse_routines_v1",
      guestNote:
        "1층 파우더룸 거울을 누르면 열리는 AM·PM 루틴과 오늘의 컨디션 보드예요. 주인이 전체공개로 열어둔 루틴과 물방울 달성 캘린더, 연속 스트릭을 함께 구경할 수 있습니다.",
      adminNote:
        "Mirror Split 보드 · 전체공개/나만보기 분리(기본 Private) · 요일 반복 · Skip 휴식일 · 인라인 타이머 · 투두 특정일자 이동 지원.",
    },
    works: {
      floor: "2F · DESK",
      name: "스크랩북",
      en: "Scrapbook",
      count: `${stats.worksCount}점`,
      img: "/images/manual/retro-pc.webp",
      storageKey: "sugarfreehouse_works_v1",
      guestNote:
        "직접 그린 일러스트, 그래픽, 사진, 움직이는 GIF를 원본 비율 그대로 전시하는 2층 작업실 핀보드예요. 핀터레스트형 Masonry와 Are.na형 Blocks 보기를 자유롭게 전환하고 화살표 키로 작품을 넘겨볼 수 있어요.",
      adminNote:
        "Masonry↔Blocks 전환 · 드래그앤드롭/⌘V 붙여넣기 업로드 · 840px 정지화상 + 1.2MB 이하 애니메이션 GIF 보존 · WIP용 Public/Private 잠금 지원.",
    },
    diary: {
      floor: "2F · BED",
      name: "밤 일기 · 꿈 기록",
      en: "Night Notes",
      count: `${stats.diaryCount}편`,
      img: "/images/cutouts/moon-36.webp",
      storageKey: "sugarfreehouse_diary_v1",
      guestNote:
        "2층 침실에 조용히 놓인 밤 일기와 꿈 기록장이에요. 새 글은 기본 비공개로 잠겨 있고, 주인이 전체공개로 열어둔 밤의 조각들만 달빛 유리 너머로 읽어볼 수 있답니다.",
      adminNote:
        "Diary/Dream/Thought 3분류 · 기본 Private 안전 잠금 · 월별 2단 리더 · 밤 무드 5종 · 사진 첨부 지원. 자유 메모는 메인 화면 MEMO.TXT로 분리됨.",
    },
    closet: {
      floor: "2F · CLOSET",
      name: "옷장 · 패션 위시리스트",
      en: "Wardrobe & Wishlist",
      count: `${stats.closetCount}벌`,
      img: "/images/cutouts/denim-jeans.webp",
      storageKey: "sugarfreehouse_closet_v1",
      guestNote:
        "2층 드레스룸 붙박이장에 정리된 패션 전용 위시리스트와 보유 옷장이에요. 카테고리·브랜드·가격·사이즈 메모와 쇼핑 링크까지 깔끔한 카드와 인덱스로 구경할 수 있어요.",
      adminNote:
        "Wishlist/Owned 2탭 · 패션 8개 카테고리 · 가격/컬러·사이즈 · 1클릭 구매완료 이동 · Public/Private 개별 공개 전환 지원. (키: sugarfreehouse_closet_v1)",
    },
    lookbook: {
      floor: "2F · MIRROR",
      name: "전신 거울 룩북",
      en: "Lookbook",
      count: `${stats.lookbookCount}컷`,
      img: "/images/cutouts/vanity-mirror-classic.webp",
      storageKey: "sugarfreehouse_lookbook_v1",
      guestNote:
        "2층 드레스룸 전신 거울에 모아둔 계절별 코디(OOTD) 룩북이에요. Masonry와 Gallery 보기를 오가며 사진 속 착용 아이템 목록(Wearing)을 한눈에 훔쳐볼 수 있답니다.",
      adminNote:
        "Masonry↔Gallery 전환 · 계절 필터 · Wearing 줄바꿈 입력 · 드래그앤드롭/⌘V 840px 업로드 · 새 룩 기본 Private 안전 잠금(언제든 Public 전환 가능).",
    },
    directory: {
      floor: "1F·2F · HALL",
      name: "중앙 홀 파일 탐색기",
      en: "Central Hall",
      count: "14곳 연결",
      img: "/images/cutouts/house-keychain-silver.webp",
      storageKey: "C:\\SugarFreeHouse\\House\\CentralHall.app",
      guestNote:
        "1·2층 중앙 홀에서 열리는 Y2K 투명 유리 파일 탐색기예요. 1층·2층 모든 방과 바탕화면 도구를 폴더 트리처럼 한눈에 둘러보고 클릭 한 번으로 바로 순간이동할 수 있습니다.",
      adminNote:
        "1단계 내부 아카이브 11종 모두 완성! 3D 빌라 연결 시 1F CentralCounter · 2F 중앙 홀 오브제에서 이 탐색기가 열립니다.",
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

  const handleDirectExportJson = async () => {
    if (!isAdmin) return;
    try {
      let json: string;
      let countSuffix = "";
      if (isSupabaseConfigured()) {
        const res = await fetch("/api/backup/export", { cache: "no-store" });
        if (!res.ok) {
          setQuickBackupFeedback("클라우드 백업 실패 — 관리자 로그인 상태를 확인해 주세요.");
          return;
        }
        const payload = (await res.json()) as {
          app?: string;
          totalRecords?: number;
          data?: Record<string, unknown>;
        };
        if (payload.app !== "SUGARFREEHOUSE" || !payload.data) {
          setQuickBackupFeedback("클라우드 백업 응답 형식이 올바르지 않습니다.");
          return;
        }
        json = JSON.stringify(payload, null, 2);
        countSuffix = ` · ${payload.totalRecords ?? 0}건`;
      } else {
        json = createLocalBackupJson();
      }
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `sugarfreehouse-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      const savedAt = recordLastBackupTimestamp();
      setLastBackupAt(savedAt);
      setQuickBackupFeedback(`클라우드 백업 저장 완료 (${savedAt}${countSuffix})`);
    } catch {
      setQuickBackupFeedback("백업 파일 생성에 실패했습니다.");
    }
  };

  const tasteCount = [taste.drink, taste.time, taste.room].filter(Boolean).length;
  const vibeCode = [taste.time ?? "???", taste.drink ?? "???", taste.room ?? "???"].join(" · ");

  const issueTastePass = () => {
    if (tasteCount < 3) {
      setPassNotice("취향 3가지를 모두 고르면 부록 카드의 서리가 완전히 걷힙니다.");
      return;
    }
    setPassNotice(null);
    setCertPopup({
      holderName: nickname.trim() || "READER NO.01",
      vibeCode,
      serialNo: `SFH-${String(totalLogs + 101).padStart(4, "0")}`,
      issuedAt: formatIssuedDate(),
    });
  };

  const handleTrackClick = (idx: number) => {
    if (audioPlayer.currentIndex === idx) {
      audioPlayer.togglePlay();
    } else {
      audioPlayer.selectTrack(idx, true);
    }
  };

  const activeCatalog = catalogItems[selectedCatalog];
  const activeRoom = roomItems[selectedRoom];
  const folio = spreadFolios[spreadIdx];
  const fileList = edition === "admin" ? ADMIN_FILE_DROPDOWN : GUEST_FILE_DROPDOWN;
  const selectedFile =
    edition === "admin" ? ADMIN_FILE_DROPDOWN[adminFileIdx] : GUEST_FILE_DROPDOWN[guestFileIdx];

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
        {/* === SUBTLE TRANSLUCENT PAPER BLEED-THROUGH LAYER (透け感) === */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          <div className="absolute top-12 right-10 -scale-x-100 font-display text-[88px] leading-none text-sky-900/[0.04]">
            SUGARFREE
          </div>
          <div className="absolute bottom-16 left-12 -scale-x-100 font-mono text-[11px] tracking-[0.28em] text-sky-900/[0.05]">
            ISSUE 01 · ZERO GRAVITY · OFF-GRID ARCHIVE
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/manual/dolphin.webp"
            alt=""
            className="absolute right-[14%] bottom-8 w-56 -scale-x-100 object-contain opacity-[0.075] mix-blend-multiply"
          />
          <div className="zine-spine-shadow absolute inset-y-0 left-1/2 hidden w-12 -translate-x-1/2 md:block" />
        </div>

        {/* === 1. MAGAZINE RUNNING HEADER BAR === */}
        <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-b border-sky-900/15 bg-white/65 px-4 py-2 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 font-mono text-[10px] tracking-wider text-sky-950">
            <span className="font-medium">SUGARFREE ZINE</span>
            <span className="text-sky-900/35">/</span>
            <span className="hidden text-sky-900/70 sm:inline">ISSUE NO.01 · {folio.topic}</span>
            <span
              className={`rounded-xs border px-1.5 py-0.5 text-[9px] font-medium ${
                edition === "admin"
                  ? "border-emerald-500/60 bg-emerald-50 text-emerald-800"
                  : "border-sky-400/50 bg-sky-50 text-sky-800"
              }`}
            >
              {edition === "admin" ? "편집장 교정지 · LV.99" : "독자용 본호"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden font-mono text-[10px] text-sky-900/65 sm:inline">
              {folio.left} — {folio.right}
            </span>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setAdminPreviewGuest((prev) => !prev);
                  setSpreadIdx(0);
                  setDropdownOpen(false);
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
              {/* LEFT PAGE (P.01) */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-7 md:border-r md:border-b-0">
                <div className="relative">
                  <div className="relative h-36 w-full overflow-hidden border border-sky-900/15 sm:h-40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/sky-clouds.webp"
                      alt="Japanese summer sky"
                      className="h-full w-full object-cover opacity-90"
                    />
                    <span className="absolute top-2 left-2.5 bg-white/80 px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-widest text-sky-950">
                      {edition === "admin" ? "PROOF COPY // LV.99" : "VOL.01 // ZERO GRAVITY"}
                    </span>
                    <span className="absolute bottom-2 left-2.5 bg-white/75 px-1.5 py-0.5 font-mono text-[9px] text-sky-950/85">
                      off-grid · noindex
                    </span>
                  </div>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/manual/sparkling-glass.webp"
                    alt="Sparkling glass"
                    className="pointer-events-none absolute -right-2 -bottom-9 h-24 w-auto object-contain drop-shadow-[0_10px_14px_rgba(14,116,144,0.22)]"
                  />
                </div>

                {/* Mixed-Typography Cover Headline (Instrument Serif + Yareu KR + Real CD PNG) */}
                <div className="relative mt-6">
                  <h3 className="font-display text-[44px] leading-[0.9] font-normal tracking-tight text-sky-950 sm:text-[52px]">
                    <span className="block">SUGAR FREE</span>
                    <span className="mt-1 flex items-center gap-0.5">
                      <span>H</span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/manual/cd-disc.webp"
                        alt="O"
                        className="inline-block h-[42px] w-[42px] object-contain sm:h-[48px] sm:w-[48px]"
                      />
                      <span>USE</span>
                      <span className="ml-2 self-end pb-0.5 font-display text-[22px] leading-none font-normal tracking-normal text-sky-800/85">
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

                <div className="mt-5 space-y-3 border-t border-sky-900/15 pt-3.5">
                  <p className="text-[12.5px] leading-[1.85] font-light text-sky-950/90">
                    {edition === "admin"
                      ? "편집장 로그인 확인됨. 현재 영화·독서·음식 전 구역의 생성·수정·삭제, 캘린더 비공개(Private) 일정, 방명록 청소 권한이 열려 있습니다. 4a단계 진짜 로그인을 붙이기 전까지 이 교정지는 로컬호스트에서만 열어두시고, P.05에서 원클릭 JSON 백업을 챙겨두세요."
                      : "원래 찾으면 안 되는 주소였는데, 결국 여기까지 와버리셨습니다. 신발과 알고리즘은 문 앞에 벗어두고 천천히 페이지를 넘겨보세요. 당분 0.00g의 탄산수와 수상할 정도로 깔끔한 폴더들, 그리고 만질 순 없지만 다 훔쳐볼 수 있는 기록들이 실온 보관 중입니다."}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setBlinkieNote(
                          "검색엔진 출입금지(NOINDEX) 작동 중 — 알고리즘은 이 집 주소를 모릅니다.",
                        )
                      }
                      className="zine-blinkie cursor-pointer px-2.5 py-1 font-mono text-[9.5px] font-medium tracking-wide text-sky-950 transition-transform hover:-translate-y-0.5 active:scale-95"
                    >
                      ✦ an apple a day keeps the algorithm away
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBlinkieNote(
                          edition === "admin"
                            ? `현재 총 ${totalLogs}건 보관 중 · 마지막 백업: ${lastBackupAt ?? "기록 없음"}`
                            : "수분 섭취 잊지 마세요 · 이 유리온실은 탄산수로 구동 중입니다.",
                        )
                      }
                      className="zine-blinkie cursor-pointer px-2.5 py-1 font-mono text-[9.5px] font-medium tracking-wide text-emerald-900 transition-transform hover:-translate-y-0.5 active:scale-95"
                    >
                      ★ 0.00g sugar · running on sparkling water
                    </button>
                  </div>

                  {blinkieNote && (
                    <p className="font-mono text-[10px] text-sky-700">↳ {blinkieNote}</p>
                  )}
                </div>
              </section>

              {/* RIGHT PAGE (P.02): TABLE OF CONTENTS + ( WEBP ) CUTOUTS + FILE DROPDOWN */}
              <section className="relative flex flex-col justify-between p-5 sm:p-7">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <h4 className="font-display text-[26px] leading-none tracking-wide text-sky-950">
                      TABLE OF CONTENTS
                    </h4>
                    <span className="font-display text-base font-normal text-sky-900/75">P.02 · 목차</span>
                  </div>

                  <div className="mt-4 grid grid-cols-[minmax(0,1fr)_96px] items-center gap-3">
                    <ol className="divide-y divide-sky-900/12 border-b border-sky-900/12">
                      {(edition === "admin"
                        ? [
                            {
                              num: "01",
                              kicker: "PROPS",
                              title: "편집장 열쇠 & 소품 카탈로그",
                              page: "P.03",
                              target: 1,
                            },
                            {
                              num: "02",
                              kicker: "ROOMS",
                              title: "1F·2F 아카이브 & 로컬 키 목록",
                              page: "P.04",
                              target: 1,
                            },
                            {
                              num: "03",
                              kicker: "STORAGE",
                              title: "실시간 용량·원클릭 백업 & 보안표",
                              page: "P.05–06",
                              target: 2,
                            },
                            {
                              num: "04",
                              kicker: "CONSOLE",
                              title: "실배포 체크리스트 & 주인장 콘솔",
                              page: "P.07–08",
                              target: 3,
                            },
                          ]
                        : [
                            {
                              num: "01",
                              kicker: "CATALOG",
                              title: "이 집의 주요 사물 4종 카탈로그",
                              page: "P.03",
                              target: 1,
                            },
                            {
                              num: "02",
                              kicker: "SPACES",
                              title: "포스터 숨긴 거실 · 두꺼워지는 책장",
                              page: "P.04",
                              target: 1,
                            },
                            {
                              num: "03",
                              kicker: "FEATURE",
                              title: "되는 것·안 되는 것 & 6곡 바로 재생",
                              page: "P.05–06",
                              target: 2,
                            },
                            {
                              num: "04",
                              kicker: "APPENDIX",
                              title: "특별 부록 · 취향 각인 투명 입주증",
                              page: "P.07–08",
                              target: 3,
                            },
                          ]
                      ).map((row) => (
                        <li key={row.num}>
                          <button
                            type="button"
                            onClick={() => setSpreadIdx(row.target)}
                            className="group flex w-full cursor-pointer items-baseline gap-3 py-2.5 text-left transition-colors"
                          >
                            <span className="w-6 shrink-0 font-display text-[25px] leading-none font-normal text-sky-900/35 transition-colors group-hover:text-sky-600">
                              {row.num}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 font-mono text-[9px] tracking-[0.14em] text-sky-900/50">
                                <span>{row.kicker}</span>
                                <span
                                  aria-hidden="true"
                                  className="h-px flex-1 border-b border-dotted border-sky-900/20"
                                />
                                <span className="text-sky-900/65">{row.page}</span>
                              </div>
                              <p className="mt-1 font-display text-[17.5px] leading-snug font-normal text-sky-950 transition-colors group-hover:text-[#1d4ed8]">
                                {row.title}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ol>

                    {/* Right Vertical Column of Real Cutouts inside Tall Serif Parentheses */}
                    <div className="flex flex-col items-center gap-2.5">
                      {[
                        { src: "/images/manual/ipod-classic.webp", alt: "iPod", target: 1 },
                        { src: "/images/manual/retro-pc.webp", alt: "Retro PC", target: 2 },
                        { src: "/images/manual/first-car-key.webp", alt: "Key", target: 1 },
                        { src: "/images/manual/water-jug.webp", alt: "Water", target: 3 },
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

                {/* Bottom Raw 90s File Dropdown (Cute Visitor Files vs Owner .glb Dev Files!) */}
                <div className="mt-5 border-t border-sky-900/15 pt-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] text-sky-900/60">
                      {edition === "admin" ? "DEV_BUILD_INDEX.EXE" : "POCKET_FILES.EXE"}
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
                        {fileList.map((item, idx) => (
                          <button
                            key={item.name}
                            type="button"
                            onClick={() => {
                              if (edition === "admin") setAdminFileIdx(idx);
                              else setGuestFileIdx(idx);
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
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:h-full md:grid-cols-2">
              {/* LEFT PAGE (P.03) */}
              <section className="relative flex min-h-0 flex-col border-b border-sky-900/12 p-5 sm:p-6 md:border-r md:border-b-0">
                <div className="flex shrink-0 items-baseline justify-between border-b border-sky-900/20 pb-2">
                  <div>
                    <span className="font-mono text-[9.5px] tracking-widest text-sky-700 uppercase">
                      OBJECT SPECIMENS
                    </span>
                    <h3 className="font-display text-[28px] leading-tight text-sky-950">
                      이 집의 주요 사물 4종
                    </h3>
                  </div>
                  <span className="font-mono text-[10px] text-sky-900/55">P.03 · TAP ITEM</span>
                </div>

                <div className="flex flex-1 items-center justify-center py-5">
                  <div className="grid w-full grid-cols-2 gap-x-4 gap-y-6">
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
                            <span className="absolute -top-2 left-2 bg-white/95 px-1.5 py-0.5 font-mono text-[9px] font-medium text-sky-900">
                              {item.micro}
                            </span>
                            <span className="absolute -right-1 bottom-1.5 rounded-full border border-sky-300/80 bg-white/95 px-1.5 py-0.5 font-mono text-[8.5px] font-medium text-sky-800">
                              {item.stamp}
                            </span>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.img}
                              alt={item.title}
                              loading="lazy"
                              className="h-[72px] w-[72px] object-contain drop-shadow-[0_6px_10px_rgba(14,116,144,0.2)] transition-transform duration-200 group-hover:scale-105"
                            />
                          </div>
                          <span
                            className={`mt-1.5 font-mono text-[10.5px] ${
                              active
                                ? "font-medium text-[#1d4ed8] underline underline-offset-4"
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

                <div className="shrink-0 border-t border-b border-sky-900/20 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-sky-950">{activeCatalog.title}</p>
                    {activeCatalog.action && (
                      <button
                        type="button"
                        onClick={activeCatalog.action.run}
                        className="cursor-pointer font-mono text-[10.5px] font-medium text-[#1d4ed8] underline underline-offset-2 hover:text-sky-600"
                      >
                        {activeCatalog.action.label}
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed font-light text-sky-950/90">
                    {activeCatalog.copy}
                  </p>
                </div>
              </section>

              {/* RIGHT PAGE (P.04) */}
              <section className="relative flex min-h-0 flex-col overflow-hidden p-5 sm:p-6">
                <pre
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-10 overflow-hidden font-mono text-[10px] leading-[1.35] text-sky-500/[0.15] select-none"
                >
                  {ASCII_WAVE_BG}
                </pre>

                <div className="relative z-10 flex min-h-0 flex-1 flex-col">
                  <div className="flex shrink-0 items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <div>
                      <span className="font-mono text-[9.5px] tracking-widest text-sky-700 uppercase">
                        THE GLASS ROOMS · 11 / 11 OPEN
                      </span>
                      <h3 className="font-display text-[28px] leading-tight text-sky-950">
                        2층 유리 빌라 공간 안내
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] text-sky-900/55">P.04</span>
                  </div>

                  {/* Inner Scrollable Room List (fills full middle band; keeps header & speech bubble pinned) */}
                  <div className="aero-scroll mt-2 max-h-[340px] min-h-0 flex-1 divide-y divide-sky-900/12 overflow-y-auto overscroll-contain border-b border-sky-900/15 pr-1 md:max-h-none">
                    {(["cinema", "reading", "dining", "recipes", "beauty", "routines", "works", "diary", "closet", "lookbook", "directory"] as const).map((rk) => {
                      const rm = roomItems[rk];
                      const active = selectedRoom === rk;
                      return (
                        <button
                          key={rk}
                          type="button"
                          onClick={() => setSelectedRoom(rk)}
                          className={`group flex w-full cursor-pointer items-center justify-between gap-3 py-2 text-left transition-colors ${
                            active ? "bg-sky-100/55 px-2" : "hover:bg-white/60 hover:px-1.5"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={rm.img}
                              alt={rm.name}
                              loading="lazy"
                              className="h-9 w-9 shrink-0 object-contain drop-shadow-xs"
                            />
                            <div className="min-w-0">
                              <p className="font-mono text-[9.5px] text-sky-800/75">{rm.floor}</p>
                              <p className="truncate text-[13px] font-medium text-sky-950">
                                {rm.name}{" "}
                                <span className="font-mono text-[10px] font-light text-sky-900/60">
                                  {rm.en}
                                </span>
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10.5px] font-medium text-[#1d4ed8]">
                            {rm.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Friendly Translucent Glass Speech Bubble */}
                  <div className="relative mt-3 shrink-0 rounded-[20px] border border-sky-300/75 bg-gradient-to-b from-white/92 to-sky-50/80 px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_6px_18px_-10px_rgba(14,116,144,0.22)]">
                    {/* Speech Bubble Pointer Tail */}
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 left-8 h-3.5 w-3.5 rotate-45 border-t border-l border-sky-300/75 bg-white"
                    />
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <p className="font-mono text-[9.5px] font-medium tracking-wider text-sky-800/85">
                        {edition === "admin"
                          ? `KEY · ${activeRoom.storageKey}`
                          : `ROOM GUIDE · ${activeRoom.name} (${activeRoom.floor})`}
                      </p>
                      <button
                        type="button"
                        onClick={() => jumpTo(onEnterHouse)}
                        className="shrink-0 cursor-pointer font-mono text-[9.5px] font-medium text-sky-700 underline decoration-sky-400/70 underline-offset-2 hover:text-sky-950"
                      >
                        빌라 들어가기 ↗
                      </button>
                    </div>
                    <p className="relative z-10 mt-1.5 text-[12px] leading-[1.78] font-light text-sky-950/90">
                      {edition === "admin" ? activeRoom.adminNote : activeRoom.guestNote}
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =================================================================
              SPREAD 3 (P.05 — P.06) — GUEST: SHARP DO/DON'T COLUMN + LIVE IPOD PLAYER!
             ================================================================= */}
          {spreadIdx === 2 && edition === "guest" && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.05) */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-6 md:border-r md:border-b-0">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-medium tracking-widest text-sky-900 uppercase">
                      FEATURE // 되는 것 & 안 되는 것
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.05</span>
                  </div>

                  {/* Real Retro PC Cutout + Oval Speech Bubble */}
                  <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/retro-pc.webp"
                      alt="Retro Desktop PC"
                      loading="lazy"
                      className="h-28 w-auto shrink-0 object-contain drop-shadow-[0_8px_14px_rgba(12,74,110,0.18)]"
                    />
                    <button
                      type="button"
                      onClick={() => setPcBubbleAlt((prev) => !prev)}
                      className="cursor-pointer rounded-[999px] border border-sky-900/25 bg-white px-4 py-3 text-center shadow-xs transition-transform hover:scale-[1.02] active:scale-95"
                    >
                      <p className="font-display text-[17px] leading-snug text-[#1d4ed8] underline decoration-[#1d4ed8]/60 underline-offset-4">
                        {pcBubbleAlt
                          ? "Don't tell the algorithm you're here."
                          : "You are allowed to wander around whatever you'd like."}
                      </p>
                      <span className="mt-1 block font-mono text-[8.5px] text-sky-900/50">
                        (말풍선을 눌러보세요)
                      </span>
                    </button>
                  </div>

                  {/* Sharper, Drier Japanese Magazine "되는 것 / 안 되는 것" 2-Col List */}
                  <div className="mt-4 grid grid-cols-1 gap-3.5 border-t border-sky-900/15 pt-3.5 text-[12px] leading-[1.85] text-sky-950/90 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-display text-base text-emerald-800">
                        이 집에서 되는 것 ○
                      </p>
                      <ul className="space-y-0.5 font-light">
                        <li>· 숨겨둔 영화 포스터 훔쳐보기</li>
                        <li>· 유리 책등 두께 눈으로 재보기</li>
                        <li>· 파란 사과에 생존신고 붙이기</li>
                        <li>· × 눌러 하늘만 보고 멍 때리기</li>
                      </ul>
                    </div>
                    <div>
                      <p className="mb-1 font-display text-base text-sky-900">
                        이 집에서 안 되는 것 ×
                      </p>
                      <ul className="space-y-0.5 font-light">
                        <li>· 검색엔진·알고리즘 데려오기</li>
                        <li>· 자물쇠 열어서 남의 글 고치기</li>
                        <li>· 음식 아카이브 칼로리 따지기</li>
                        <li>· 유리창 너무 세게 두드리기</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Interactive Vogue-Style Secret House Tip */}
                <div className="mt-5">
                  <div className="flex items-center justify-between font-mono text-[9.5px] text-sky-900/60">
                    <span>
                      HOUSE WHISPER · TIP #{fortuneIdx + 1} / {HOUSE_WHISPER_TIPS.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFortuneIdx((i) => (i + 1) % HOUSE_WHISPER_TIPS.length)}
                      className="cursor-pointer font-medium text-[#1d4ed8] underline underline-offset-2 hover:text-sky-600"
                    >
                      다음 비밀 팁 ↻
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFortuneIdx((i) => (i + 1) % HOUSE_WHISPER_TIPS.length)}
                    className="mt-1.5 flex w-full cursor-pointer items-start justify-between gap-3 border border-sky-900/20 bg-white px-4 py-2.5 text-left shadow-[2px_3px_0_rgba(14,116,144,0.12)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    <span className="mt-1 h-3 w-1 shrink-0 bg-sky-500/75" />
                    <span className="flex-1 text-[11.8px] leading-[1.72] font-light text-sky-950">
                      {HOUSE_WHISPER_TIPS[fortuneIdx]}
                    </span>
                    <span className="mt-0.5 shrink-0 font-mono text-[9px] text-sky-900/45">
                      {String(fortuneIdx + 1).padStart(2, "0")}
                    </span>
                  </button>
                </div>
              </section>

              {/* RIGHT PAGE (P.06): 3RD-GEN IPOD LIVE PLAYABLE SOUND SPREAD! */}
              <section className="relative flex flex-col justify-between p-5 sm:p-6">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-medium tracking-widest text-sky-900 uppercase">
                      SOUND FEATURE // CLICK TO PLAY LIVE
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.06</span>
                  </div>

                  {/* Overlapping Real 3rd-Gen iPod + Blue Ice + Cloud */}
                  <div className="relative mt-3 flex items-center justify-center py-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/cloud-cumulus.webp"
                      alt=""
                      loading="lazy"
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 right-2 w-40 object-contain opacity-55"
                    />
                    <button
                      type="button"
                      onClick={() => audioPlayer.togglePlay()}
                      title={audioPlayer.isPlaying ? "Pause music" : "Play music"}
                      className="relative z-10 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/manual/ipod-classic.webp"
                        alt="3rd Gen iPod"
                        loading="lazy"
                        className="h-32 w-auto -rotate-3 object-contain drop-shadow-[0_14px_18px_rgba(12,74,110,0.25)]"
                      />
                    </button>
                  </div>

                  {/* Live Now-Playing Strip */}
                  <div className="mt-2 flex items-center justify-between gap-2 bg-sky-100/70 px-3 py-1.5 font-mono text-[10px]">
                    <span className="truncate font-medium text-sky-950">
                      {audioPlayer.isPlaying ? "▶ PLAYING: " : "⏸ PAUSED: "}
                      {audioPlayer.currentTrack.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => audioPlayer.togglePlay()}
                      className="shrink-0 cursor-pointer font-medium text-[#1d4ed8] underline"
                    >
                      {audioPlayer.isPlaying ? "정지" : "재생"}
                    </button>
                  </div>

                  {/* Clickable Live 6-Track Playlist */}
                  <div className="mt-2.5 border-t border-sky-900/20 pt-2">
                    <p className="mb-1.5 font-mono text-[9.5px] font-medium tracking-widest text-sky-800 uppercase">
                      SONGS 4 U · 곡을 누르면 바로 재생됩니다
                    </p>
                    <ol className="aero-scroll max-h-[210px] divide-y divide-sky-900/10 overflow-y-auto overscroll-contain pr-1 font-mono text-[11px]">
                      {PLAYLIST.map((track, idx) => {
                        const isCurrent = audioPlayer.currentIndex === idx;
                        const isPlayingThis = isCurrent && audioPlayer.isPlaying;
                        return (
                          <li key={track.id}>
                            <button
                              type="button"
                              onClick={() => handleTrackClick(idx)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-2 px-1.5 py-1.5 text-left transition-colors ${
                                isCurrent
                                  ? "bg-sky-500/12 text-[#1d4ed8]"
                                  : "text-sky-950 hover:bg-white/75"
                              }`}
                            >
                              <span className="flex min-w-0 items-center truncate">
                                <span className="mr-2 w-4 shrink-0 text-[10px] font-medium">
                                  {isPlayingThis ? "▶" : `0${idx + 1}`}
                                </span>
                                <span className="truncate font-sans font-medium">
                                  {track.title}
                                </span>
                                <span className="ml-1.5 shrink-0 text-[10px] text-sky-900/55">
                                  — {track.artist}
                                </span>
                              </span>
                              <span className="shrink-0 text-[10px] opacity-65">
                                {isPlayingThis ? "ON AIR" : track.durationLabel}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>

                <p className="mt-3 border-t border-sky-900/15 pt-2 font-mono text-[9.5px] text-sky-900/68">
                  ※ 잡지를 닫거나 3D 빌라로 넘어가도 지금 튼 노래가 그대로 이어집니다.
                </p>
              </section>
            </div>
          )}

          {/* =================================================================
              SPREAD 3 (P.05 — P.06) — ADMIN: DIRECT EXPORT BACKUP + SECURITY PROOF
             ================================================================= */}
          {spreadIdx === 2 && edition === "admin" && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:h-full md:grid-cols-2">
              {/* LEFT PAGE (P.05): LIVE STORAGE + 1-CLICK DIRECT EXPORT JSON */}
              <section className="relative flex min-h-0 flex-col border-b border-sky-900/12 p-5 sm:p-6 md:border-r md:border-b-0">
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex shrink-0 items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-medium tracking-widest text-emerald-800 uppercase">
                      EDITOR&apos;S PROOF // LOCAL STORAGE
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.05</span>
                  </div>

                  <div className="mt-3.5 flex shrink-0 items-baseline justify-between gap-2">
                    <h3 className="font-display text-[28px] leading-none text-sky-950">
                      실시간 용량 검표표
                    </h3>
                    <div className="text-right font-mono">
                      <span className="text-sm font-medium text-sky-950">
                        {storagePercentLabel}%
                      </span>
                      <span className="ml-1.5 text-[10px] text-sky-900/60">
                        ({storageInfo.usedKb} / 5,000 KB)
                      </span>
                    </div>
                  </div>

                  {/* Graduated Crystal Water-Tube Stacked Category Gauge */}
                  <div className="mt-3 shrink-0">
                    <div className="mb-1 flex justify-between px-0.5 font-mono text-[8.5px] text-sky-900/45">
                      <span>0%</span>
                      <span>25%</span>
                      <span>50%</span>
                      <span>75%</span>
                      <span>100%</span>
                    </div>
                    <div className="relative h-6 overflow-hidden rounded-full border border-sky-300/80 bg-gradient-to-b from-sky-50/90 via-white/80 to-sky-100/70 p-0.5 shadow-[inset_0_2px_6px_rgba(14,116,144,0.12),inset_0_-1px_1px_rgba(255,255,255,0.95)]">
                      {/* Ruler Hairline Ticks */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-10 grid grid-cols-4"
                      >
                        <span className="border-r border-sky-900/10" />
                        <span className="border-r border-sky-900/10" />
                        <span className="border-r border-sky-900/10" />
                        <span />
                      </div>
                      {/* Stacked Liquid Segments */}
                      <div className="relative flex h-full w-full overflow-hidden rounded-full">
                        {storageInfo.perKey
                          .filter((item) => item.kb > 0)
                          .map((item) => {
                            const segPct = Math.max(0.8, (item.kb / 5000) * 100);
                            const st = getStorageKeyStyle(item.key);
                            return (
                              <span
                                key={item.key}
                                title={`${item.key}: ${item.kb} KB`}
                                style={{ width: `${Math.min(100, segPct)}%` }}
                                className={`h-full min-w-[6px] transition-all duration-500 ${st.bar}`}
                              />
                            );
                          })}
                      </div>
                      {/* Upper Glossy Glass Tube Sheen */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-1.5 top-0.5 z-20 h-2 rounded-full bg-gradient-to-b from-white/90 to-transparent"
                      />
                    </div>
                  </div>

                  {/* Inner Scrollable Storage Key List (fills full middle band; keeps gauge & backup card pinned) */}
                  <div className="aero-scroll mt-3 max-h-[260px] min-h-0 flex-1 divide-y divide-sky-900/12 overflow-y-auto overscroll-contain border-t border-b border-sky-900/20 pr-1.5 font-mono text-[10.5px] md:max-h-none">
                    {storageInfo.perKey.map((item) => {
                      const st = getStorageKeyStyle(item.key);
                      return (
                        <div key={item.key} className="flex items-center justify-between py-1.5">
                          <span className="flex items-center gap-2 text-sky-900/80">
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 rounded-full ${st.dot} ring-1 ring-sky-900/10`}
                            />
                            {item.key}
                          </span>
                          <span className="font-medium text-sky-950">{item.kb} KB</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Direct 1-Click Export JSON + Last Backup Timestamp */}
                <div className="mt-3.5 shrink-0 space-y-2 border border-emerald-400/50 bg-emerald-50/80 p-3">
                  <div className="flex items-center justify-between font-mono text-[10px] text-emerald-950">
                    <span className="font-medium tracking-wider">LAST BACKUP</span>
                    <span className="font-light">{lastBackupAt ?? "백업 기록 없음 (지금 권장)"}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleDirectExportJson}
                      className="aero-start-btn cursor-pointer rounded-full px-4 py-1.5 font-mono text-[11px] font-medium text-white"
                    >
                      <span className="relative z-10">Export JSON 바로 저장 ↓</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenAdmin)}
                      className="cursor-pointer font-mono text-[10.5px] font-medium text-[#1d4ed8] underline underline-offset-2"
                    >
                      Import/복구 창 열기 ↗
                    </button>
                  </div>
                  {quickBackupFeedback && (
                    <p className="font-mono text-[10px] text-emerald-800">
                      ✓ {quickBackupFeedback}
                    </p>
                  )}
                </div>
              </section>

              {/* RIGHT PAGE (P.06): PROOF STAMPS & WATER JUG REMINDER */}
              <section className="relative flex flex-col justify-between p-5 sm:p-6">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-medium tracking-widest text-emerald-800 uppercase">
                      SECURITY PROOF & DATA SUMMARY
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.06</span>
                  </div>

                  {/* Live Counts Strip */}
                  <div className="mt-3.5 grid grid-cols-5 gap-1.5 border-b border-sky-900/15 pb-3.5 text-center font-mono">
                    <div className="border border-sky-900/15 bg-white/75 py-2">
                      <p className="text-[8px] text-sky-900/55">CINEMA</p>
                      <p className="font-display text-2xl text-sky-950">{stats.moviesCount}</p>
                    </div>
                    <div className="border border-sky-900/15 bg-white/75 py-2">
                      <p className="text-[8px] text-sky-900/55">READING</p>
                      <p className="font-display text-2xl text-sky-950">{stats.booksCount}</p>
                    </div>
                    <div className="border border-sky-900/15 bg-white/75 py-2">
                      <p className="text-[8px] text-sky-900/55">DINING</p>
                      <p className="font-display text-2xl text-sky-950">{stats.foodsCount}</p>
                    </div>
                    <div className="border border-sky-900/15 bg-white/75 py-2">
                      <p className="text-[8px] text-sky-900/55">RECIPES</p>
                      <p className="font-display text-2xl text-sky-950">{stats.recipesCount}</p>
                    </div>
                    <div className="border border-sky-900/15 bg-white/75 py-2">
                      <p className="text-[8px] text-sky-900/55">BEAUTY</p>
                      <p className="font-display text-2xl text-sky-950">{stats.beautyCount}</p>
                    </div>
                  </div>

                  <div className="mt-3.5 space-y-2">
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
                          className={`shrink-0 border px-1.5 py-0.5 font-mono text-[9px] font-medium ${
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
                </div>

                <div className="mt-4 flex items-center gap-3 border border-sky-900/15 bg-white/75 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/manual/water-jug.webp"
                    alt="Water Jug"
                    loading="lazy"
                    className="h-14 w-auto shrink-0 object-contain"
                  />
                  <p className="text-[11px] leading-relaxed text-sky-950/88">
                    <strong>유지보수 규칙:</strong> 새 아카이브를 만들 때마다{" "}
                    <code className="font-mono text-[10px]">LOCAL_BACKUP_KEYS</code>와 이 잡지{" "}
                    <strong>P.04 방 목록</strong>, 그리고{" "}
                    <code className="font-mono text-[10px]">PROJECT_SPEC.md</code> 최상단을 함께
                    갱신합니다.
                  </p>
                </div>
              </section>
            </div>
          )}

          {/* =================================================================
              SPREAD 4 (P.07 — P.08) — GUEST: TASTE PASS & Y2K GUARDIAN CHARM
             ================================================================= */}
          {spreadIdx === 3 && edition === "guest" && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.07): 3 TASTE QUESTIONS -> CUSTOM VIBE HOLOGRAPHIC PASS! */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-6 md:border-r md:border-b-0">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-medium tracking-widest text-sky-900 uppercase">
                      ✂ SPECIAL APPENDIX // 취향 각인 입주증
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.07</span>
                  </div>

                  <div className="mt-4 border border-dashed border-sky-900/35 bg-white/65 p-4">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="font-medium text-sky-950">취향 3가지를 골라보세요</span>
                      <span className="text-sky-700">{tasteCount} / 3</span>
                    </div>

                    {/* 3 Playful 2-Choice Taste Pickers */}
                    <div className="mt-3 space-y-2 font-mono text-[11px]">
                      <div className="grid grid-cols-[54px_1fr_1fr] items-center gap-1.5">
                        <span className="text-[9.5px] font-medium text-sky-900/60">DRINK</span>
                        {(
                          [
                            { val: "FIZZ", label: "탄산 · FIZZ" },
                            { val: "STILL", label: "맹물 · STILL" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => {
                              setPassNotice(null);
                              setTaste((p) => ({ ...p, drink: opt.val }));
                            }}
                            className={`cursor-pointer rounded-[6px] border py-1.5 text-center transition-all ${
                              taste.drink === opt.val
                                ? "border-sky-400/80 bg-gradient-to-b from-white via-sky-100/90 to-cyan-100/85 font-medium text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(56,189,248,0.18)]"
                                : "border-sky-900/15 bg-white/70 text-sky-900/75 hover:border-sky-300/70 hover:bg-white"
                            }`}
                          >
                            {taste.drink === opt.val ? `✦ ${opt.label}` : opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-[54px_1fr_1fr] items-center gap-1.5">
                        <span className="text-[9.5px] font-medium text-sky-900/60">TIME</span>
                        {(
                          [
                            { val: "MIDNIGHT", label: "새벽 · 02:00" },
                            { val: "DAYLIGHT", label: "대낮 · 14:00" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => {
                              setPassNotice(null);
                              setTaste((p) => ({ ...p, time: opt.val }));
                            }}
                            className={`cursor-pointer rounded-[6px] border py-1.5 text-center transition-all ${
                              taste.time === opt.val
                                ? "border-sky-400/80 bg-gradient-to-b from-white via-sky-100/90 to-cyan-100/85 font-medium text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(56,189,248,0.18)]"
                                : "border-sky-900/15 bg-white/70 text-sky-900/75 hover:border-sky-300/70 hover:bg-white"
                            }`}
                          >
                            {taste.time === opt.val ? `✦ ${opt.label}` : opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-[54px_1fr_1fr] items-center gap-1.5">
                        <span className="text-[9.5px] font-medium text-sky-900/60">ROOM</span>
                        {(
                          [
                            { val: "CINEMA", label: "영화 · 1F TV" },
                            { val: "READING", label: "독서 · 2F 책장" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => {
                              setPassNotice(null);
                              setTaste((p) => ({ ...p, room: opt.val }));
                            }}
                            className={`cursor-pointer rounded-[6px] border py-1.5 text-center transition-all ${
                              taste.room === opt.val
                                ? "border-sky-400/80 bg-gradient-to-b from-white via-sky-100/90 to-cyan-100/85 font-medium text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(56,189,248,0.18)]"
                                : "border-sky-900/15 bg-white/70 text-sky-900/75 hover:border-sky-300/70 hover:bg-white"
                            }`}
                          >
                            {taste.room === opt.val ? `✦ ${opt.label}` : opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="카드에 새길 닉네임 (선택)"
                      aria-label="Nickname for pass"
                      className="mt-2.5 h-8 w-full border border-sky-900/25 bg-white px-2.5 text-[15px] text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-500 sm:text-xs"
                    />

                    {/* Live Frost-Clearing Custom Vibe Card */}
                    <div
                      className={`relative mt-3 overflow-hidden border border-sky-300/80 p-3.5 transition-all duration-500 ${
                        tasteCount === 3
                          ? "bg-gradient-to-br from-white via-sky-100/90 to-emerald-100/85 shadow-md"
                          : "bg-sky-50/55"
                      }`}
                    >
                      {tasteCount === 3 && (
                        <div
                          aria-hidden="true"
                          className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/85 to-transparent"
                        />
                      )}
                      <div
                        className={`relative z-10 flex items-center justify-between gap-3 transition-all duration-500 ${
                          tasteCount === 3
                            ? "blur-0 opacity-100"
                            : tasteCount === 2
                              ? "blur-[1px] opacity-85"
                              : "blur-[3px] opacity-60"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/images/guestbook-apple-blue.png"
                            alt="Apple"
                            loading="lazy"
                            className="h-10 w-auto shrink-0 object-contain"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-mono text-[8.5px] font-medium tracking-wider text-sky-700">
                              {vibeCode}
                            </p>
                            <p className="truncate font-display text-xl leading-tight text-sky-950">
                              {nickname.trim() || "READER NO.01"}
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
                        {passNotice ?? "※ 3가지 선택 시 나만의 코드 각인"}
                      </span>
                      <button
                        type="button"
                        onClick={issueTastePass}
                        className="aero-start-btn shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-[11px] font-medium text-white"
                      >
                        <span className="relative z-10">입주증 확대 ✦</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* RIGHT PAGE (P.08): Y2K GUARDIAN CHARM ENDING */}
              <section className="relative flex flex-col items-center justify-between p-5 text-center sm:p-6">
                <div className="flex w-full items-baseline justify-between border-b border-sky-900/20 pb-2">
                  <span className="font-mono text-[10px] font-medium tracking-widest text-sky-900 uppercase">
                    BACK COVER // STAY HYDRATED
                  </span>
                  <span className="font-mono text-[10px] text-sky-900/55">P.08</span>
                </div>

                <div className="relative my-4 flex w-full max-w-[330px] flex-col items-center overflow-hidden border-4 border-sky-200/80 bg-gradient-to-b from-sky-100/80 via-white/90 to-emerald-50/75 px-5 py-6 shadow-[inset_0_0_24px_rgba(14,165,233,0.18),0_12px_28px_-12px_rgba(14,116,144,0.22)]">
                  <div className="relative flex h-36 w-full items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/angel-wings.webp"
                      alt="White Angel Wings"
                      loading="lazy"
                      className="h-32 w-auto object-contain opacity-95 drop-shadow-[0_6px_14px_rgba(14,165,233,0.22)]"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/milk-bottle.webp"
                      alt="Glass Milk Bottle"
                      loading="lazy"
                      className="absolute h-24 w-auto object-contain drop-shadow-[0_10px_14px_rgba(12,74,110,0.22)]"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/bubble-rainbow.webp"
                      alt="Rainbow Soap Bubble"
                      loading="lazy"
                      className="animate-bubble-mid pointer-events-none absolute top-1 right-6 h-11 w-11 object-contain"
                    />
                  </div>

                  <p className="mt-2 font-display text-lg leading-snug text-sky-950">
                    Here&apos;s a little glasshouse to watch over you and your localhost to keep it
                    crisp ~ Ok!
                  </p>
                  <p className="mt-2 text-[12px] leading-relaxed font-light text-sky-900/80">
                    오늘도 수분 섭취 잊지 마세요.
                    <br />
                    와이파이가 닿는 날이면 언제든 다시 펼쳐보세요.
                  </p>
                </div>

                <div className="flex w-full flex-wrap items-center justify-center gap-3 border-t border-sky-900/15 pt-3 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => jumpTo(onOpenGuestbook)}
                    className="cursor-pointer font-medium text-[#1d4ed8] underline underline-offset-4 hover:text-sky-600"
                  >
                    파란 사과 방명록 남기기 ↗
                  </button>
                  <span className="text-sky-900/30">·</span>
                  <button
                    type="button"
                    onClick={() => jumpTo(onEnterHouse)}
                    className="cursor-pointer font-medium text-[#1d4ed8] underline underline-offset-4 hover:text-sky-600"
                  >
                    2층 빌라 구역으로 ↗
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* =================================================================
              SPREAD 4 (P.07 — P.08) — ADMIN: PRE-LAUNCH CHECKLIST & QUICK OPS CONSOLE
             ================================================================= */}
          {spreadIdx === 3 && edition === "admin" && (
            <div className="animate-fade-soft grid min-h-full grid-cols-1 md:grid-cols-2">
              {/* LEFT PAGE (P.07): PRACTICAL PRE-LAUNCH CHECKLIST */}
              <section className="relative flex flex-col justify-between border-b border-sky-900/12 p-5 sm:p-6 md:border-r md:border-b-0">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-medium tracking-widest text-emerald-800 uppercase">
                      PRE-LAUNCH CHECKLIST // 1~5단계
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">
                      P.07 · {doneChecklist.size}/{OWNER_LAUNCH_CHECKLIST.length}
                    </span>
                  </div>

                  <h3 className="mt-3.5 font-display text-[26px] leading-tight text-sky-950">
                    배포 전 실전 체크리스트
                  </h3>
                  <p className="mt-1 text-[11.5px] font-light text-sky-900/75">
                    끝낸 단계를 눌러 점검하세요. (실제 기록은 PROJECT_SPEC.md 최상단 자동 갱신)
                  </p>

                  <div className="mt-3.5 space-y-1.5">
                    {OWNER_LAUNCH_CHECKLIST.map((item) => {
                      const done = doneChecklist.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setDoneChecklist((prev) => {
                              const next = new Set(prev);
                              if (next.has(item.id)) next.delete(item.id);
                              else next.add(item.id);
                              return next;
                            });
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 border px-3 py-2 text-left text-xs transition-colors ${
                            done
                              ? "border-emerald-400/80 bg-emerald-50/80 text-emerald-950"
                              : "border-sky-900/15 bg-white/80 text-sky-950 hover:bg-sky-50/70"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0 bg-sky-950 px-1.5 py-0.5 font-mono text-[9px] font-medium text-white">
                              {item.stage}
                            </span>
                            <span className={done ? "line-through opacity-70" : ""}>
                              {item.text}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-[10px] font-medium text-emerald-700">
                            {done ? "[✓]" : "[ ]"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="mt-4 font-mono text-[9.5px] text-sky-900/60">
                  ※ 4b R2 커스텀 도메인 DNS 및 5단계 Vercel Auth Hobby 프로덕션 여부는 해당 단계 전
                  직접 확인
                </p>
              </section>

              {/* RIGHT PAGE (P.08): OWNER QUICK CONSOLE */}
              <section className="relative flex flex-col justify-between p-5 sm:p-6">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-900/20 pb-2">
                    <span className="font-mono text-[10px] font-medium tracking-widest text-emerald-800 uppercase">
                      OWNER QUICK CONSOLE // LV.99
                    </span>
                    <span className="font-mono text-[10px] text-sky-900/55">P.08</span>
                  </div>

                  <div className="mt-4 flex items-center gap-4 border border-sky-900/15 bg-white/75 p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/manual/ufo-silver.webp"
                      alt="Silver UFO"
                      loading="lazy"
                      className="h-16 w-auto shrink-0 object-contain"
                    />
                    <div>
                      <p className="font-display text-2xl leading-tight text-sky-950">
                        주인장 바로가기 콘솔
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-sky-900/65">
                        TOTAL {totalLogs} LOGS · LAST BACKUP: {lastBackupAt ?? "NONE"}
                      </p>
                    </div>
                  </div>

                  {/* Practical Quick Launchers */}
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleDirectExportJson}
                      className="aero-start-btn cursor-pointer rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-white"
                    >
                      <span className="relative z-10">Export JSON 바로 받기 ↓</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenAdmin)}
                      className="cursor-pointer border border-sky-900/20 bg-white/85 px-3.5 py-2.5 text-left text-xs font-medium text-sky-950 hover:bg-sky-50"
                    >
                      Owner 복구 · 잠금 창 ↗
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo(onEnterHouse)}
                      className="cursor-pointer border border-sky-900/20 bg-white/85 px-3.5 py-2.5 text-left text-xs font-medium text-sky-950 hover:bg-sky-50"
                    >
                      3D 빌라 아카이브 구역 ↗
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo(onOpenGuestbook)}
                      className="cursor-pointer border border-sky-900/20 bg-white/85 px-3.5 py-2.5 text-left text-xs font-medium text-sky-950 hover:bg-sky-50"
                    >
                      방명록 확인 · 청소 ↗
                    </button>
                  </div>

                  {quickBackupFeedback && (
                    <p className="mt-2.5 font-mono text-[10.5px] font-medium text-emerald-800">
                      ✓ {quickBackupFeedback}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-sky-900/15 pt-3 font-mono text-[10.5px]">
                  <span className="text-sky-900/60">방문자 화면이 궁금하다면?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminPreviewGuest(true);
                      setSpreadIdx(0);
                    }}
                    className="cursor-pointer font-medium text-[#1d4ed8] underline underline-offset-4"
                  >
                    독자용 본호 미리보기 →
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
            className="aero-aqua-bevel flex h-8 cursor-pointer items-center gap-1 rounded-full border border-sky-300/80 px-4 font-mono text-[11px] font-medium text-sky-950 transition-transform hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-35"
          >
            ‹ Back
          </button>

          <div className="flex items-center gap-2">
            {spreadFolios.map((f, idx) => (
              <button
                key={f.left}
                type="button"
                onClick={() => setSpreadIdx(idx)}
                className={`cursor-pointer rounded-full border px-2.5 py-0.5 font-mono text-[10px] transition-all ${
                  idx === spreadIdx
                    ? "border-sky-300/90 bg-gradient-to-b from-white via-sky-100/95 to-cyan-100/85 font-medium text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(56,189,248,0.2)]"
                    : "border-transparent text-sky-900/60 hover:border-sky-200/80 hover:bg-white/75"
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
            className="aero-aqua-bevel flex h-8 cursor-pointer items-center gap-1 rounded-full border border-sky-300/80 px-4 font-mono text-[11px] font-medium text-sky-950 transition-transform hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-35"
          >
            Next ›
          </button>
        </footer>

        {/* === 4. FULL-SIZE HOLOGRAPHIC TASTE RESIDENT PASS POPUP (Guest Only) === */}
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
                <div className="flex items-center justify-between font-mono text-[9.5px] font-medium text-sky-900">
                  <span className="rounded-full border border-white bg-white/85 px-2.5 py-0.5 uppercase">
                    SPECIAL APPENDIX PASS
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
                    <p className="font-mono text-[9px] font-medium tracking-wider text-sky-700">
                      {certPopup.vibeCode}
                    </p>
                    <p className="truncate font-display text-3xl leading-tight text-sky-950">
                      {certPopup.holderName}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-relaxed font-normal text-sky-950/90">
                  SUGARFREE ZINE 창간호 특별 부록 — 귀하는{" "}
                  <strong className="font-mono">{certPopup.vibeCode}</strong> 주파수로 등록된 정식
                  무가당 입주민입니다. 와이파이가 닿는 날 다시 놀러 오세요.
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/95 bg-white/65 p-2.5 text-center font-mono text-[10px]">
                  <div>
                    <p className="text-[8px] text-sky-900/50">ISSUED</p>
                    <p className="font-medium text-sky-950">{certPopup.issuedAt}</p>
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
                  <button
                    type="button"
                    onClick={() => jumpTo(onOpenGuestbook)}
                    className="cursor-pointer rounded-full border border-white bg-white/85 px-3.5 py-1.5 text-xs font-medium text-sky-950 hover:bg-white"
                  >
                    방명록에 인사하기
                  </button>
                  <button
                    type="button"
                    onClick={() => setCertPopup(null)}
                    className="aero-aqua-btn cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium text-white"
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
