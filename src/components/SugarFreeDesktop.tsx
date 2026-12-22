"use client";

import { useState, useSyncExternalStore } from "react";
import { useAdminSession } from "@/hooks/useAdminSession";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useBeautyArchive } from "@/hooks/useBeautyArchive";
import { useClosetArchive } from "@/hooks/useClosetArchive";
import { useDiaryArchive } from "@/hooks/useDiaryArchive";
import { useFoodArchive } from "@/hooks/useFoodArchive";
import { useLookbookArchive } from "@/hooks/useLookbookArchive";
import { useMemoArchive } from "@/hooks/useMemoArchive";
import { useMovieArchive } from "@/hooks/useMovieArchive";
import { useOwnerPresence } from "@/hooks/useOwnerPresence";
import { useReadingArchive } from "@/hooks/useReadingArchive";
import { useRecipeArchive } from "@/hooks/useRecipeArchive";
import { useRoutineArchive } from "@/hooks/useRoutineArchive";
import { useSeoulWeather } from "@/hooks/useSeoulWeather";
import { useUpdateLogs } from "@/hooks/useUpdateLogs";
import { useWorkArchive } from "@/hooks/useWorkArchive";
import {
  clearStorageWarning,
  getLastStorageWarning,
  subscribeStorageWarning,
} from "@/lib/localStorageSafety";
import type { ViewMode, WidgetId } from "@/types/desktop";
import { BeautyArchiveModal } from "./archives/BeautyArchiveModal";
import { ClosetArchiveModal } from "./archives/ClosetArchiveModal";
import { DiaryArchiveModal } from "./archives/DiaryArchiveModal";
import { DirectoryModal, type DirectoryTargetId } from "./archives/DirectoryModal";
import { FoodArchiveModal } from "./archives/FoodArchiveModal";
import { LookbookArchiveModal } from "./archives/LookbookArchiveModal";
import { MovieArchiveModal } from "./archives/MovieArchiveModal";
import { ReadingArchiveModal } from "./archives/ReadingArchiveModal";
import { RecipeArchiveModal } from "./archives/RecipeArchiveModal";
import { RoutineArchiveModal } from "./archives/RoutineArchiveModal";
import { WorksArchiveModal } from "./archives/WorksArchiveModal";
import { BottomTaskbar } from "./BottomTaskbar";
import { DesktopBackground } from "./DesktopBackground";
import { GlassModal } from "./GlassModal";
import { HouseSpaceView } from "./HouseSpaceView";
import { ManualModal } from "./ManualModal";
import { MemoModal } from "./MemoModal";
import { TopBar } from "./TopBar";
import { AboutMeWidget } from "./widgets/AboutMeWidget";
import { CalendarWeatherWidget } from "./widgets/CalendarWeatherWidget";
import { DesktopCursorEffects } from "./DesktopCursorEffects";
import { GuestbookIcon } from "./widgets/GuestbookIcon";
import { ManualIcon } from "./widgets/ManualIcon";
import { MemoIcon } from "./widgets/MemoIcon";
import { MusicWidget } from "./widgets/MusicWidget";
import { UpdatesWidget } from "./widgets/UpdatesWidget";

export function SugarFreeDesktop() {
  const [viewMode, setViewMode] = useState<ViewMode>("main");
  const [isDesktopHidden, setIsDesktopHidden] = useState(false);
  const [activeWidget, setActiveWidget] = useState<WidgetId | null>(null);
  const [activeArchive, setActiveArchive] = useState<
    | "directory"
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
    | null
  >(null);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [isMemoOpen, setIsMemoOpen] = useState(false);

  const { weather, loading: weatherLoading, error: weatherError } = useSeoulWeather();
  const { updates, loading: updatesLoading, refreshUpdates } = useUpdateLogs();
  const audioPlayer = useAudioPlayer();
  const adminSession = useAdminSession();
  const ownerPresence = useOwnerPresence();
  const movieArchive = useMovieArchive();
  const readingArchive = useReadingArchive();
  const foodArchive = useFoodArchive();
  const recipeArchive = useRecipeArchive();
  const beautyArchive = useBeautyArchive();
  const routineArchive = useRoutineArchive();
  const workArchive = useWorkArchive();
  const diaryArchive = useDiaryArchive();
  const closetArchive = useClosetArchive();
  const lookbookArchive = useLookbookArchive();
  const memoArchive = useMemoArchive();

  const visibleMemoCount = adminSession.isAdmin
    ? memoArchive.memos.length
    : memoArchive.memos.filter((m) => m.visibility === "public").length;
  const storageWarning = useSyncExternalStore(
    subscribeStorageWarning,
    getLastStorageWarning,
    () => null,
  );

  const enterHouse = () => {
    setActiveWidget(null);
    setActiveArchive(null);
    setIsManualOpen(false);
    setIsMemoOpen(false);
    setIsDesktopHidden(false);
    setViewMode("house");
  };

  const returnToMain = () => {
    setActiveArchive(null);
    setViewMode("main");
  };

  const handleStartClick = () => {
    if (viewMode === "main") {
      enterHouse();
    } else {
      returnToMain();
    }
  };

  const handleSelectDirectoryTarget = (target: DirectoryTargetId) => {
    if (target === "memo") {
      setActiveArchive(null);
      setIsMemoOpen(true);
      return;
    }
    if (target === "guestbook" || target === "music") {
      setActiveArchive(null);
      setActiveWidget(target);
      return;
    }
    if (target === "manual") {
      setActiveArchive(null);
      setIsManualOpen(true);
      return;
    }
    setActiveArchive(target);
  };

  const handleToggleDesktopHidden = () => {
    setActiveWidget(null);
    setIsDesktopHidden((prev) => !prev);
  };

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden">
      {/* 1. 배경 레이어 (임시 그라데이션 -> 추후 배경 이미지로 교체 가능) */}
      <DesktopBackground viewMode={viewMode} />

      {/* 2. 상단바 (우측 끝 X 버튼으로 위젯/타이틀 숨기기 토글) */}
      <TopBar
        viewMode={viewMode}
        isDesktopHidden={isDesktopHidden}
        isAdmin={adminSession.isAdmin}
        onManualClick={() => {
          setActiveWidget(null);
          setIsManualOpen(true);
        }}
        onAdminClick={() => {
          setIsManualOpen(false);
          setActiveWidget("admin");
        }}
        onToggleDesktopHidden={handleToggleDesktopHidden}
      />

      {/* 3. 중앙 메인 / 3D 공간 스테이지 (부드러운 페이드 전환) */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* === MAIN OS DESKTOP VIEW === */}
        <div
          aria-hidden={viewMode !== "main"}
          className={`absolute inset-0 transition-all duration-500 ease-out ${
            viewMode === "main"
              ? "pointer-events-auto scale-100 opacity-100"
              : "pointer-events-none scale-[0.985] opacity-0"
          }`}
        >
          {/* 위젯 + 타이틀 레이어 (상단 X 버튼으로 숨기기/다시 보이기) */}
          <div
            className={`aero-scroll h-full w-full overflow-y-auto px-3 py-3 transition-all duration-400 ease-out lg:overflow-hidden lg:px-5 lg:py-4 ${
              isDesktopHidden
                ? "pointer-events-none scale-[0.99] opacity-0"
                : "pointer-events-auto scale-100 opacity-100"
            }`}
          >
            {/*
              반응형 레이아웃:
              - 모바일 / 태블릿 세로(< lg): 위젯이 겹치지 않는 반응형 스택/2열 그리드 + 중앙 클릭 진입 영역
              - PC / 아이패드 가로(lg 이상, 1024px+): 3열 OS 바탕화면 배치
                [왼쪽: About me + 캘린더·날씨] | [가운데: 타이틀 + 클릭 가능한 빈 공간] | [오른쪽: 업데이트 내역(위) + 노래 재생(아래)]
            */}
            <div className="mx-auto flex min-h-full max-w-[1440px] flex-col gap-3.5 lg:grid lg:h-full lg:grid-cols-[276px_minmax(0,1fr)_276px] lg:gap-5 xl:grid-cols-[310px_minmax(0,1fr)_310px]">
              {/* 모바일 / 태블릿 세로 전용 상단 타이틀 */}
              <div className="flex flex-col items-center pt-1 text-center lg:hidden">
                <BrandTitle />
              </div>

              {/* Mobile / Tablet Portrait Center Portal Trigger */}
              <button
                type="button"
                onClick={enterHouse}
                aria-label="Enter 3D Beach Villa space"
                className="group relative flex min-h-[116px] w-full cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-white/75 bg-white/14 px-4 py-4 text-center backdrop-blur-[6px] transition-all hover:bg-white/25 active:scale-[0.99] lg:hidden"
              >
                <span className="rounded-lg border border-white/75 bg-white/35 px-3 py-1 text-[11px] font-semibold text-sky-950/80 shadow-sm backdrop-blur-md">
                  Tap center · Enter 3D Villa
                </span>
              </button>

              {/* Responsive Widget Columns */}
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:contents">
                {/* Left Column: About me + Calendar & Weather + Guestbook Icon */}
                <section
                  aria-label="Left widgets"
                  className="flex flex-col gap-3.5 lg:justify-start lg:gap-4"
                >
                  <AboutMeWidget
                    presence={ownerPresence}
                    onClick={() => setActiveWidget("about")}
                  />
                  <CalendarWeatherWidget
                    weather={weather}
                    loading={weatherLoading}
                    error={weatherError}
                    onClick={() => setActiveWidget("weather")}
                  />
                  <div className="hidden items-start gap-2.5 pl-0.5 lg:flex">
                    <ManualIcon
                      isAdmin={adminSession.isAdmin}
                      onClick={() => setIsManualOpen(true)}
                    />
                    <MemoIcon
                      enableDrag
                      memoCount={visibleMemoCount}
                      onClick={() => setIsMemoOpen(true)}
                    />
                    <GuestbookIcon enableDrag onClick={() => setActiveWidget("guestbook")} />
                  </div>
                </section>

                {/* Desktop / iPad Landscape Center Column: Title + Clickable Open Space */}
                <section
                  aria-label="Center title and 3D space trigger"
                  className="hidden min-w-0 flex-col items-center lg:flex lg:h-full"
                >
                  <div className="shrink-0 pt-1 text-center">
                    <BrandTitle />
                  </div>

                  {/* Open Center Space (Future 3D Villa Spot) */}
                  <button
                    type="button"
                    onClick={enterHouse}
                    aria-label="Click center space to enter 3D Beach Villa"
                    className="group relative mt-3 flex w-full flex-1 cursor-pointer items-center justify-center rounded-2xl transition-all duration-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    <div className="pointer-events-none flex flex-col items-center gap-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      <span className="rounded-lg border border-white/75 bg-white/40 px-4 py-1.5 text-xs font-semibold tracking-wide text-sky-950/85 shadow-[0_8px_24px_rgba(14,165,233,0.16)] backdrop-blur-md">
                        Click to enter 3D Beach Villa
                      </span>
                    </div>
                  </button>
                </section>

                {/* Right Column: Updates (Top) + Music (Bottom) */}
                <section
                  aria-label="Right widgets"
                  className="flex flex-col gap-3.5 pb-2 md:pb-0 lg:h-full lg:justify-between lg:gap-4"
                >
                  <UpdatesWidget
                    updates={updates}
                    loading={updatesLoading}
                    onClick={() => {
                      refreshUpdates();
                      setActiveWidget("updates");
                    }}
                  />
                  <MusicWidget
                    player={audioPlayer}
                    onClick={() => setActiveWidget("music")}
                  />
                </section>
              </div>

              {/* Mobile / Portrait Bottom Desktop Icons (below all square widgets) */}
              <div className="flex items-start justify-center gap-4 pb-2 lg:hidden">
                <ManualIcon
                  isAdmin={adminSession.isAdmin}
                  onClick={() => setIsManualOpen(true)}
                />
                <MemoIcon
                  memoCount={visibleMemoCount}
                  onClick={() => setIsMemoOpen(true)}
                />
                <GuestbookIcon onClick={() => setActiveWidget("guestbook")} />
              </div>
            </div>
          </div>
        </div>

        {/* === TEMPORARY 3D HOUSE SPACE VIEW === */}
        <div
          aria-hidden={viewMode !== "house"}
          className={`absolute inset-0 transition-all duration-500 ease-out ${
            viewMode === "house"
              ? "pointer-events-auto scale-100 opacity-100"
              : "pointer-events-none scale-[1.02] opacity-0"
          }`}
        >
          <HouseSpaceView
            onReturnMain={returnToMain}
            onOpenDirectory={() => setActiveArchive("directory")}
            onOpenMovies={() => setActiveArchive("movies")}
            onOpenBooks={() => setActiveArchive("books")}
            onOpenFoods={() => setActiveArchive("foods")}
            onOpenRecipes={() => setActiveArchive("recipes")}
            onOpenBeauty={() => setActiveArchive("beauty")}
            onOpenRoutines={() => setActiveArchive("routines")}
            onOpenWorks={() => setActiveArchive("works")}
            onOpenDiary={() => setActiveArchive("diary")}
            onOpenCloset={() => setActiveArchive("closet")}
            onOpenLookbook={() => setActiveArchive("lookbook")}
          />
        </div>
      </main>

      {/* 4. 하단 작업표시줄 (3칸: Start 버튼 / 감성 주소란 / 실시간 시계) */}
      <BottomTaskbar viewMode={viewMode} onStartClick={handleStartClick} />

      {/* 5. 2000s Glass Popup Window Modal (mounts only when open on client) */}
      {activeWidget && (
        <GlassModal
          activeWidget={activeWidget}
          weather={weather}
          weatherLoading={weatherLoading}
          weatherError={weatherError}
          updates={updates}
          updatesLoading={updatesLoading}
          onRefreshUpdates={refreshUpdates}
          audioPlayer={audioPlayer}
          adminSession={adminSession}
          ownerPresence={ownerPresence}
          onClose={() => setActiveWidget(null)}
        />
      )}

      {/* 6. Large Interior Archive Modals (triggered from 3D House furniture objects) */}
      {activeArchive === "directory" && (
        <DirectoryModal
          isAdmin={adminSession.isAdmin}
          counts={{
            movies: movieArchive.movies.length,
            books: readingArchive.books.length,
            foods: foodArchive.foods.length,
            recipes: recipeArchive.recipes.length,
            beauty: beautyArchive.items.length,
            routines: adminSession.isAdmin
              ? routineArchive.routines.length
              : routineArchive.routines.filter((r) => r.visibility === "public").length,
            works: adminSession.isAdmin
              ? workArchive.works.length
              : workArchive.works.filter((w) => w.visibility === "public").length,
            diary: adminSession.isAdmin
              ? diaryArchive.entries.length
              : diaryArchive.entries.filter((e) => e.visibility === "public").length,
            closet: adminSession.isAdmin
              ? closetArchive.items.length
              : closetArchive.items.filter((i) => i.visibility === "public").length,
            lookbook: adminSession.isAdmin
              ? lookbookArchive.entries.length
              : lookbookArchive.entries.filter((e) => e.visibility === "public").length,
            memo: visibleMemoCount,
          }}
          onSelectTarget={handleSelectDirectoryTarget}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "movies" && (
        <MovieArchiveModal
          archive={movieArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "books" && (
        <ReadingArchiveModal
          archive={readingArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "foods" && (
        <FoodArchiveModal
          archive={foodArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "recipes" && (
        <RecipeArchiveModal
          archive={recipeArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "beauty" && (
        <BeautyArchiveModal
          archive={beautyArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "routines" && (
        <RoutineArchiveModal
          archive={routineArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "works" && (
        <WorksArchiveModal
          archive={workArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "diary" && (
        <DiaryArchiveModal
          archive={diaryArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "closet" && (
        <ClosetArchiveModal
          archive={closetArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {activeArchive === "lookbook" && (
        <LookbookArchiveModal
          archive={lookbookArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setActiveArchive(null)}
        />
      )}
      {/* 6.4 Desktop Quick Memo Notepad (MEMO.TXT) */}
      {isMemoOpen && (
        <MemoModal
          archive={memoArchive}
          isAdmin={adminSession.isAdmin}
          onClose={() => setIsMemoOpen(false)}
        />
      )}
      {/* 6.5 Interactive Y2K / Frutiger Aero OS Manual (Separate Guest & Admin Editions) */}
      {isManualOpen && (
        <ManualModal
          isAdmin={adminSession.isAdmin}
          audioPlayer={audioPlayer}
          stats={{
            moviesCount: movieArchive.movies.length,
            booksCount: readingArchive.books.length,
            foodsCount: foodArchive.foods.length,
            recipesCount: recipeArchive.recipes.length,
            beautyCount: beautyArchive.items.length,
            routinesCount: adminSession.isAdmin
              ? routineArchive.routines.length
              : routineArchive.routines.filter((r) => r.visibility === "public").length,
            worksCount: adminSession.isAdmin
              ? workArchive.works.length
              : workArchive.works.filter((w) => w.visibility === "public").length,
            diaryCount: adminSession.isAdmin
              ? diaryArchive.entries.length
              : diaryArchive.entries.filter((e) => e.visibility === "public").length,
            closetCount: adminSession.isAdmin
              ? closetArchive.items.length
              : closetArchive.items.filter((i) => i.visibility === "public").length,
            lookbookCount: adminSession.isAdmin
              ? lookbookArchive.entries.length
              : lookbookArchive.entries.filter((e) => e.visibility === "public").length,
          }}
          onClose={() => setIsManualOpen(false)}
          onOpenGuestbook={() => {
            setIsManualOpen(false);
            setActiveWidget("guestbook");
          }}
          onOpenAdmin={() => {
            setIsManualOpen(false);
            setActiveWidget("admin");
          }}
          onEnterHouse={enterHouse}
        />
      )}
      {/* 7. Non-intrusive Browser Storage Quota Warning Toast */}
      {storageWarning && (
        <div
          role="alert"
          className="animate-fade-soft fixed top-14 left-1/2 z-[60] flex max-w-md -translate-x-1/2 items-center gap-2.5 rounded-xl border border-amber-200/90 bg-white/92 px-3.5 py-2.5 text-xs text-amber-950 shadow-[0_14px_34px_-8px_rgba(20,76,104,0.22)] backdrop-blur-xl"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
          <p className="min-w-0 flex-1 leading-snug font-normal">{storageWarning}</p>
          <button
            type="button"
            onClick={clearStorageWarning}
            aria-label="Dismiss storage warning"
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-amber-900/60 hover:bg-amber-100/80 hover:text-amber-950"
          >
            ×
          </button>
        </div>
      )}
      {/* 8. Desktop Custom Frosted-Glass Selective Tooltips & Click Aqua Ripple */}
      <DesktopCursorEffects />
    </div>
  );
}

/**
 * 중앙 상단 임시 타이틀 컴포넌트
 * 추후 이미지 로고로 교체할 때 이 컴포넌트 내부만 <Image />로 바꾸면 됩니다.
 */
function BrandTitle() {
  return (
    <div className="inline-flex flex-col items-center select-none">
      <h1 className="aero-title-glass text-[34px] leading-none font-normal tracking-[0.09em] sm:text-[42px] lg:text-[42px] lg:tracking-[0.08em] xl:text-[56px] xl:tracking-[0.1em]">
        SUGARFREEHOUSE
      </h1>
    </div>
  );
}
