"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  computeOverallStreak,
  computeRoutineStreak,
  CONDITION_OPTIONS,
  formatDaysBadge,
  formatDisplayDate,
  formatIsoDate,
  formatShortMonthDay,
  getRoutineCategoryLabel,
  getTodayIso,
  isRoutineScheduledOnDate,
  PRESET_ROUTINE_CATEGORIES,
  ROUTINE_SLOT_LABELS,
  ROUTINE_SLOTS,
  shiftIsoDate,
  WEEKDAY_SHORT,
  type ConditionMood,
  type RoutineItem,
  type RoutineSlot,
  type RoutineVisibility,
} from "@/data/routines";
import type { RoutineArchiveController, RoutineDraftInput } from "@/hooks/useRoutineArchive";

interface RoutineArchiveModalProps {
  archive: RoutineArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

interface RoutineFormDraft {
  title: string;
  note: string;
  slot: RoutineSlot;
  category: string;
  daysOfWeek: number[];
  timerMinutes: string;
  visibility: RoutineVisibility;
}

interface ActiveTimerState {
  routineId: string;
  remainingSec: number;
  running: boolean;
  finished: boolean;
}

const SLOT_ACCENT: Record<RoutineSlot, string> = {
  am: "from-sky-300/90 to-cyan-300/80",
  pm: "from-indigo-300/85 to-sky-300/80",
  daily: "from-emerald-300/90 to-teal-300/80",
  weekly: "from-cyan-300/85 to-lime-300/80",
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function createEmptyRoutineDraft(defaultSlot: RoutineSlot = "am"): RoutineFormDraft {
  return {
    title: "",
    note: "",
    slot: defaultSlot,
    category: "skincare",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    timerMinutes: "",
    visibility: "private",
  };
}

function createDraftFromRoutine(item: RoutineItem): RoutineFormDraft {
  return {
    title: item.title,
    note: item.note,
    slot: item.slot,
    category: item.category,
    daysOfWeek:
      item.daysOfWeek.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : [...item.daysOfWeek],
    timerMinutes: item.timerMinutes !== null ? String(item.timerMinutes) : "",
    visibility: item.visibility,
  };
}

function formatTimerClock(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function RoutineArchiveModal({
  archive,
  isAdmin,
  onClose,
}: RoutineArchiveModalProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return { year: y, month: m - 1 };
  });

  // Filters
  const [slotFilter, setSlotFilter] = useState<RoutineSlot | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string | "all">("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | RoutineVisibility>("all");
  const [showUnscheduled, setShowUnscheduled] = useState(false);

  // Add / Edit routine drawer
  const [formOpen, setFormOpen] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RoutineFormDraft>(() => createEmptyRoutineDraft());
  const [customCatInput, setCustomCatInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteRoutineId, setConfirmDeleteRoutineId] = useState<string | null>(null);

  // Quick One-off To-Do composer
  const [todoInput, setTodoInput] = useState("");
  const [todoCategory, setTodoCategory] = useState("etc");
  const [todoCatMenuOpen, setTodoCatMenuOpen] = useState(false);
  const [todoVisibility, setTodoVisibility] = useState<RoutineVisibility>("private");
  const [reschedulingTodoId, setReschedulingTodoId] = useState<string | null>(null);
  const todoCatMenuRef = useRef<HTMLDivElement | null>(null);

  // Inline countdown timer (Option 7)
  const [timer, setTimer] = useState<ActiveTimerState | null>(null);

  // Condition memo draft for selected date (Option 4)
  const currentDayLog = archive.logs[selectedDate];
  const [condMemoDraft, setCondMemoDraft] = useState<string>(
    () => currentDayLog?.condition?.memo ?? "",
  );
  const [condDateSynced, setCondDateSynced] = useState<string>(selectedDate);

  // Sync memo draft cleanly when selectedDate changes (without useEffect setState cascades)
  if (condDateSynced !== selectedDate) {
    setCondDateSynced(selectedDate);
    setCondMemoDraft(archive.logs[selectedDate]?.condition?.memo ?? "");
  }

  // Modal close animation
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
        if (formOpen) {
          setFormOpen(false);
          setEditingRoutineId(null);
          return;
        }
        if (reschedulingTodoId) {
          setReschedulingTodoId(null);
          return;
        }
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, reschedulingTodoId, handleClose]);

  useEffect(() => {
    if (!todoCatMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (todoCatMenuRef.current && !todoCatMenuRef.current.contains(e.target as Node)) {
        setTodoCatMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [todoCatMenuOpen]);

  // Live countdown interval when timer is running
  useEffect(() => {
    if (!timer || !timer.running) return;
    const id = window.setInterval(() => {
      setTimer((prev) => {
        if (!prev || !prev.running) return prev;
        if (prev.remainingSec <= 1) {
          return { ...prev, remainingSec: 0, running: false, finished: true };
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer]);

  // Privacy-filtered base routines & todos
  const visibleRoutines = useMemo(
    () => (isAdmin ? archive.routines : archive.routines.filter((r) => r.visibility === "public")),
    [archive.routines, isAdmin],
  );

  const visibleTodos = useMemo(
    () => (isAdmin ? archive.todos : archive.todos.filter((t) => t.visibility === "public")),
    [archive.todos, isAdmin],
  );

  // All available categories (preset + custom + used)
  const allCategories = useMemo(() => {
    const set = new Set<string>(PRESET_ROUTINE_CATEGORIES);
    for (const c of archive.customCategories) set.add(c);
    for (const r of visibleRoutines) if (r.category) set.add(r.category);
    for (const t of visibleTodos) if (t.category) set.add(t.category);
    return Array.from(set);
  }, [archive.customCategories, visibleRoutines, visibleTodos]);

  const scheduledForDate = useMemo(
    () => visibleRoutines.filter((r) => isRoutineScheduledOnDate(r, selectedDate)),
    [visibleRoutines, selectedDate],
  );

  const completedSet = useMemo(
    () => new Set(currentDayLog?.completedIds ?? []),
    [currentDayLog],
  );
  const skippedSet = useMemo(() => new Set(currentDayLog?.skippedIds ?? []), [currentDayLog]);

  // Progress calculation for selected date (excludes skipped items from active denominator)
  const progressStats = useMemo(() => {
    const scheduled = scheduledForDate;
    const skippedCount = scheduled.filter((r) => skippedSet.has(r.id)).length;
    const active = scheduled.filter((r) => !skippedSet.has(r.id));
    const completedCount = active.filter((r) => completedSet.has(r.id)).length;
    const pct =
      active.length === 0
        ? scheduled.length > 0 && skippedCount === scheduled.length
          ? 100
          : 0
        : Math.round((completedCount / active.length) * 100);
    return {
      totalScheduled: scheduled.length,
      activeCount: active.length,
      completedCount,
      skippedCount,
      pct,
    };
  }, [scheduledForDate, completedSet, skippedSet]);

  const overallStreak = useMemo(
    () => computeOverallStreak(visibleRoutines, archive.logs, todayIso),
    [visibleRoutines, archive.logs, todayIso],
  );

  // Filtered routines shown on the left board
  const displayedRoutines = useMemo(() => {
    const base = showUnscheduled && isAdmin ? visibleRoutines : scheduledForDate;
    return base.filter((r) => {
      if (slotFilter !== "all" && r.slot !== slotFilter) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (isAdmin && visibilityFilter !== "all" && r.visibility !== visibilityFilter) return false;
      return true;
    });
  }, [
    showUnscheduled,
    isAdmin,
    visibleRoutines,
    scheduledForDate,
    slotFilter,
    categoryFilter,
    visibilityFilter,
  ]);

  // Grouped routines by slot when viewing "All" slots
  const groupedRoutines = useMemo(() => {
    if (slotFilter !== "all") {
      return [{ slot: slotFilter, items: displayedRoutines }];
    }
    return ROUTINE_SLOTS.map((slot) => ({
      slot,
      items: displayedRoutines.filter((r) => r.slot === slot),
    })).filter((g) => g.items.length > 0);
  }, [displayedRoutines, slotFilter]);

  // Todos for selected date (plus unfinished overdue carryover when viewing Today)
  const displayedTodos = useMemo(() => {
    return visibleTodos
      .filter((t) => {
        if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
        if (isAdmin && visibilityFilter !== "all" && t.visibility !== visibilityFilter) return false;
        if (t.targetDate === selectedDate) return true;
        // Auto-carryover uncompleted past todos onto Today
        if (selectedDate === todayIso && !t.completed && t.targetDate < todayIso) return true;
        return false;
      })
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.targetDate.localeCompare(b.targetDate));
  }, [visibleTodos, categoryFilter, isAdmin, visibilityFilter, selectedDate, todayIso]);

  // Calendar grid cells for current calendarMonth (Option 3)
  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (null | {
      iso: string;
      day: number;
      pct: number;
      allSkipped: boolean;
      hasScheduled: boolean;
    })[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = formatIsoDate(new Date(year, month, day));
      const sched = visibleRoutines.filter((r) => isRoutineScheduledOnDate(r, iso));
      const log = archive.logs[iso];
      const doneSet = new Set(log?.completedIds ?? []);
      const skipSet = new Set(log?.skippedIds ?? []);
      const active = sched.filter((r) => !skipSet.has(r.id));
      const allSkipped = sched.length > 0 && active.length === 0;
      const doneCount = active.filter((r) => doneSet.has(r.id)).length;
      const pct = active.length > 0 ? Math.round((doneCount / active.length) * 100) : 0;
      cells.push({
        iso,
        day,
        pct,
        allSkipped,
        hasScheduled: sched.length > 0,
      });
    }
    return cells;
  }, [calendarMonth, visibleRoutines, archive.logs]);

  const selectDateAndSyncMonth = (nextIso: string) => {
    setSelectedDate(nextIso);
    const [y, m] = nextIso.split("-").map(Number);
    if (y && m) setCalendarMonth({ year: y, month: m - 1 });
  };

  // Routine form handlers
  const openNewRoutineForm = () => {
    if (!isAdmin) return;
    setEditingRoutineId(null);
    setDraft(createEmptyRoutineDraft(slotFilter === "all" ? "am" : slotFilter));
    setFormError(null);
    setCustomCatInput("");
    setFormOpen(true);
  };

  const openEditRoutineForm = (item: RoutineItem) => {
    if (!isAdmin) return;
    setEditingRoutineId(item.id);
    setDraft(createDraftFromRoutine(item));
    setFormError(null);
    setCustomCatInput("");
    setFormOpen(true);
  };

  const handleSaveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      setFormError("Please enter a routine title.");
      return;
    }

    const parsedTimer = draft.timerMinutes.trim() ? Number(draft.timerMinutes) : null;
    if (parsedTimer !== null && (!Number.isFinite(parsedTimer) || parsedTimer <= 0 || parsedTimer > 180)) {
      setFormError("Timer must be between 1 and 180 minutes.");
      return;
    }

    const payload: RoutineDraftInput = {
      title: cleanTitle,
      note: draft.note.trim(),
      slot: draft.slot,
      category: draft.category || "etc",
      daysOfWeek: draft.daysOfWeek.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : [...draft.daysOfWeek].sort(),
      timerMinutes: parsedTimer !== null ? Math.round(parsedTimer) : null,
      visibility: draft.visibility,
    };

    if (editingRoutineId) {
      archive.updateRoutine(editingRoutineId, payload);
    } else {
      archive.addRoutine(payload);
    }
    setFormOpen(false);
    setEditingRoutineId(null);
  };

  const handleAddCustomCategory = () => {
    const added = archive.addCustomCategory(customCatInput);
    if (!added) return;
    setDraft((p) => ({ ...p, category: added }));
    setCustomCatInput("");
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const clean = todoInput.trim();
    if (!clean) return;
    archive.addTodo({
      title: clean,
      targetDate: selectedDate,
      category: todoCategory,
      visibility: todoVisibility,
    });
    setTodoInput("");
  };

  // Timer actions
  const startOrToggleTimer = (item: RoutineItem) => {
    if (!item.timerMinutes) return;
    setTimer((prev) => {
      if (prev && prev.routineId === item.id) {
        if (prev.finished) {
          return {
            routineId: item.id,
            remainingSec: item.timerMinutes! * 60,
            running: true,
            finished: false,
          };
        }
        return { ...prev, running: !prev.running };
      }
      return {
        routineId: item.id,
        remainingSec: item.timerMinutes! * 60,
        running: true,
        finished: false,
      };
    });
  };

  // Condition visibility check for guest
  const visibleCondition = useMemo(() => {
    const c = currentDayLog?.condition;
    if (!c) return null;
    if (!isAdmin && c.visibility === "private") return null;
    return c;
  }, [currentDayLog, isAdmin]);

  const currentCondMood: ConditionMood | null = currentDayLog?.condition?.mood ?? null;
  const currentCondVis: RoutineVisibility = currentDayLog?.condition?.visibility ?? "private";

  const isViewingToday = selectedDate === todayIso;

  // SVG progress ring geometry
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressStats.pct / 100);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Daily Routine Mirror"
    >
      {/* Unified Aero Glass VanityMirror Window */}
      <div
        className={`aero-window relative flex h-[90dvh] max-h-[840px] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Diagonal Mirror Specular Sheen (1F Vanity Mirror Mood) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute -top-24 -left-24 h-[150%] w-64 rotate-[26deg] bg-gradient-to-r from-transparent via-white/24 to-transparent blur-md" />
          <div className="absolute -top-24 left-[36%] h-[150%] w-24 rotate-[26deg] bg-gradient-to-r from-transparent via-white/14 to-transparent blur-sm" />
        </div>

        {/* === 1. UNIFIED WINDOW TITLE BAR === */}
        <header className="aero-window-header relative z-10 flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Frosted Oval Mirror Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/90 via-sky-100/70 to-cyan-100/80 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-sky-900/80"
                aria-hidden="true"
              >
                <rect
                  x="4.2"
                  y="2.4"
                  width="9.6"
                  height="13.2"
                  rx="4.8"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M7 6.2L9.2 4.6M7.2 8.8L10.8 6.2"
                  stroke="currentColor"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Daily Routine
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(visibleRoutines.length).padStart(2, "0")} ROUTINES
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\VanityMirror.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={openNewRoutineForm}
                className="aero-aqua-btn flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium tracking-wide text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  className="relative z-10 h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path
                    d="M8 3.2V12.8M3.2 8H12.8"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="relative z-10">New Routine</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Daily Routine Mirror"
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
          </div>
        </header>

        {/* === 2. MAIN MIRROR SPLIT CANVAS (Layout A — stacks cleanly with zero overlap below lg) === */}
        <div className="aero-scroll relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:grid lg:grid-cols-12 lg:overflow-hidden">
          {/* LEFT BOARD (7 cols): Date Nav, Filters, Routines Checklist, One-Off To-Dos */}
          <div className="aero-scroll flex shrink-0 flex-col border-b border-white/55 lg:col-span-7 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:border-r lg:border-b-0">
            {/* Sticky Date + Filter Ribbon */}
            <div className="shrink-0 space-y-2 border-b border-white/55 bg-white/18 px-4 py-2.5 sm:px-5">
              {/* Row 1: Date Switcher + Admin Visibility/Unscheduled Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectDateAndSyncMonth(shiftIsoDate(selectedDate, -1))}
                    aria-label="Previous day"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/40 font-mono text-xs text-sky-950 hover:bg-white/75"
                  >
                    ‹
                  </button>
                  <div className="flex items-center gap-1.5 rounded-lg border border-white/80 bg-white/55 px-2.5 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                    <span className="font-mono text-[11px] font-medium text-sky-950">
                      {formatDisplayDate(selectedDate)}
                    </span>
                    {isViewingToday && (
                      <span className="rounded-sm bg-sky-100 px-1.5 py-0.2 font-mono text-[9px] text-sky-800">
                        TODAY
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => selectDateAndSyncMonth(shiftIsoDate(selectedDate, 1))}
                    aria-label="Next day"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/40 font-mono text-xs text-sky-950 hover:bg-white/75"
                  >
                    ›
                  </button>
                  {!isViewingToday && (
                    <button
                      type="button"
                      onClick={() => selectDateAndSyncMonth(todayIso)}
                      className="cursor-pointer rounded-lg border border-sky-300/80 bg-sky-50/80 px-2 py-1 font-mono text-[10px] text-sky-800 hover:bg-sky-100"
                    >
                      Today
                    </button>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-white/75 bg-white/35 p-0.5 font-mono text-[9.5px]">
                      {(["all", "public", "private"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVisibilityFilter(v)}
                          className={`cursor-pointer rounded-[5px] px-2 py-0.5 capitalize transition-all ${
                            visibilityFilter === v
                              ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                              : "font-light text-sky-900/60 hover:text-sky-950"
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowUnscheduled((p) => !p)}
                      className={`cursor-pointer rounded-lg border px-2 py-1 font-mono text-[9.5px] transition-all ${
                        showUnscheduled
                          ? "border-sky-300/90 bg-sky-100/80 text-sky-950"
                          : "border-white/70 bg-white/32 font-light text-sky-900/65 hover:bg-white/60"
                      }`}
                    >
                      {showUnscheduled ? "All Days" : "Scheduled"}
                    </button>
                  </div>
                )}
              </div>

              {/* Row 2: Slot Tabs + Category Filter */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center rounded-lg border border-white/80 bg-white/36 p-0.5">
                  <button
                    type="button"
                    onClick={() => setSlotFilter("all")}
                    className={`cursor-pointer rounded-[6px] px-2 py-0.5 font-mono text-[10px] transition-all ${
                      slotFilter === "all"
                        ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                        : "font-light text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    All
                  </button>
                  {ROUTINE_SLOTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSlotFilter(s)}
                      className={`cursor-pointer rounded-[6px] px-2 py-0.5 font-mono text-[10px] transition-all ${
                        slotFilter === s
                          ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                          : "font-light text-sky-900/65 hover:text-sky-950"
                      }`}
                    >
                      {ROUTINE_SLOT_LABELS[s]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-0.5 font-mono text-[9px] font-light tracking-wider text-sky-900/50 uppercase">
                    CAT
                  </span>
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("all")}
                    className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[9.5px] transition-all ${
                      categoryFilter === "all"
                        ? "border-sky-300/90 bg-white/88 font-normal text-sky-950"
                        : "border-white/60 bg-white/25 font-light text-sky-900/65 hover:bg-white/55"
                    }`}
                  >
                    All
                  </button>
                  {allCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[9.5px] transition-all ${
                        categoryFilter === cat
                          ? "border-sky-300/90 bg-white/88 font-normal text-sky-950"
                          : "border-white/60 bg-white/25 font-light text-sky-900/65 hover:bg-white/55"
                      }`}
                    >
                      {getRoutineCategoryLabel(cat)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Routine List + One-off To-Do Content */}
            <div className="space-y-5 p-4 sm:p-5">
              {/* Inline Admin Add/Edit Form Drawer */}
              {formOpen && isAdmin && (
                <form
                  onSubmit={handleSaveRoutine}
                  className="space-y-3 rounded-[14px] border border-sky-300/80 bg-white/75 p-4 shadow-[0_12px_28px_-14px_rgba(14,116,144,0.3)] backdrop-blur-md"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10.5px] font-medium tracking-wider text-sky-900 uppercase">
                      {editingRoutineId ? "Edit Routine" : "Add New Routine"}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFormOpen(false);
                        setEditingRoutineId(null);
                      }}
                      className="cursor-pointer font-mono text-[10px] text-sky-900/65 hover:text-sky-950"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={draft.title}
                        onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                        placeholder="Routine title (e.g. Hydrating Toner, 15m Sheet Mask)"
                        className="h-9 w-full rounded-lg border border-white/90 bg-white/80 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-400"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={draft.note}
                        onChange={(e) => setDraft((p) => ({ ...p, note: e.target.value }))}
                        placeholder="Short tip or product memo (optional)"
                        className="h-8 w-full rounded-lg border border-white/85 bg-white/70 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-400"
                      />
                    </div>

                    {/* Slot + Visibility */}
                    <div>
                      <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                        Time Slot
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {ROUTINE_SLOTS.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, slot: s }))}
                            className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-[10px] ${
                              draft.slot === s
                                ? "border-sky-300 bg-sky-100/85 font-normal text-sky-950"
                                : "border-white/75 bg-white/50 font-light text-sky-900/65"
                            }`}
                          >
                            {ROUTINE_SLOT_LABELS[s]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                        Visibility
                      </span>
                      <div className="inline-flex rounded-lg border border-white/85 bg-white/55 p-0.5 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, visibility: "private" }))}
                          className={`cursor-pointer rounded-[6px] px-2.5 py-1 ${
                            draft.visibility === "private"
                              ? "bg-sky-900/90 text-white"
                              : "text-sky-900/65"
                          }`}
                        >
                          🔒 Private
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, visibility: "public" }))}
                          className={`cursor-pointer rounded-[6px] px-2.5 py-1 ${
                            draft.visibility === "public"
                              ? "bg-emerald-500/85 text-white"
                              : "text-sky-900/65"
                          }`}
                        >
                          🌐 Public
                        </button>
                      </div>
                    </div>

                    {/* Repeat Days of Week (Option 2) */}
                    <div className="sm:col-span-2">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-mono text-[9.5px] text-sky-900/60 uppercase">
                          Repeat Days
                        </span>
                        <div className="flex gap-1.5 font-mono text-[9px] text-sky-800/75">
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({ ...p, daysOfWeek: [0, 1, 2, 3, 4, 5, 6] }))
                            }
                            className="cursor-pointer underline"
                          >
                            Every day
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({ ...p, daysOfWeek: [1, 2, 3, 4, 5] }))
                            }
                            className="cursor-pointer underline"
                          >
                            Weekdays
                          </button>
                          <button
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, daysOfWeek: [0, 6] }))}
                            className="cursor-pointer underline"
                          >
                            Weekends
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {WEEKDAY_SHORT.map((label, dayIdx) => {
                          const active = draft.daysOfWeek.includes(dayIdx);
                          return (
                            <button
                              key={label}
                              type="button"
                              onClick={() =>
                                setDraft((p) => {
                                  const next = active
                                    ? p.daysOfWeek.filter((d) => d !== dayIdx)
                                    : [...p.daysOfWeek, dayIdx];
                                  return { ...p, daysOfWeek: next };
                                })
                              }
                              className={`h-7 w-10 cursor-pointer rounded-md border font-mono text-[10px] transition-all ${
                                active
                                  ? "border-sky-300 bg-sky-100/90 font-medium text-sky-950"
                                  : "border-white/75 bg-white/45 font-light text-sky-900/55"
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Category + Optional Timer (Option 7) */}
                    <div>
                      <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                        Category
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {allCategories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, category: cat }))}
                            className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[9.5px] ${
                              draft.category === cat
                                ? "border-sky-300 bg-sky-100/85 text-sky-950"
                                : "border-white/75 bg-white/50 font-light text-sky-900/65"
                            }`}
                          >
                            {getRoutineCategoryLabel(cat)}
                          </button>
                        ))}
                      </div>
                      <div className="mt-1.5 flex gap-1">
                        <input
                          type="text"
                          value={customCatInput}
                          onChange={(e) => setCustomCatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCustomCategory();
                            }
                          }}
                          placeholder="Custom category..."
                          className="h-7 min-w-0 flex-1 rounded-md border border-white/80 bg-white/65 px-2 text-[11px] font-light text-sky-950 outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomCategory}
                          className="h-7 cursor-pointer rounded-md border border-white/80 bg-white/75 px-2 font-mono text-[9.5px] text-sky-900"
                        >
                          + Add
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="routine-timer-min"
                        className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase"
                      >
                        Countdown Timer (Min, Optional)
                      </label>
                      <input
                        id="routine-timer-min"
                        type="number"
                        min={1}
                        max={180}
                        value={draft.timerMinutes}
                        onChange={(e) => setDraft((p) => ({ ...p, timerMinutes: e.target.value }))}
                        placeholder="e.g. 5 or 15"
                        className="h-8 w-full rounded-lg border border-white/85 bg-white/70 px-2.5 font-mono text-xs text-sky-950 outline-none"
                      />
                    </div>
                  </div>

                  {formError && (
                    <p className="rounded-md border border-rose-200 bg-rose-50/80 px-2.5 py-1 text-[11px] text-rose-700">
                      {formError}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="aero-aqua-btn h-8 cursor-pointer rounded-lg px-4 text-xs font-medium text-white"
                    >
                      <span className="relative z-10">
                        {editingRoutineId ? "Save Changes" : "Save Routine"}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* === ROUTINES LIST === */}
              <section className="space-y-3">
                {groupedRoutines.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/75 bg-white/22 px-5 py-8 text-center">
                    <p className="font-display text-lg text-sky-950">No routines scheduled here</p>
                    <p className="mt-1 text-xs font-light text-sky-900/60">
                      Switch filters or pick another day on the mirror calendar.
                    </p>
                  </div>
                ) : (
                  groupedRoutines.map(({ slot, items }) => (
                    <div key={slot} className="space-y-1.5">
                      <div className="flex items-center gap-2 px-0.5">
                        <span
                          className={`h-2 w-2 rounded-full bg-gradient-to-b ${SLOT_ACCENT[slot]}`}
                        />
                        <h3 className="font-mono text-[10px] font-medium tracking-widest text-sky-900/75 uppercase">
                          {ROUTINE_SLOT_LABELS[slot]} Routine
                        </h3>
                        <span className="font-mono text-[9.5px] font-light text-sky-900/45">
                          {items.length}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {items.map((item) => {
                          const isScheduled = isRoutineScheduledOnDate(item, selectedDate);
                          const isDone = completedSet.has(item.id);
                          const isSkipped = skippedSet.has(item.id);
                          const streak = computeRoutineStreak(item, archive.logs, todayIso);
                          const isThisTimer = timer?.routineId === item.id;
                          const globalIdx = archive.routines.findIndex((r) => r.id === item.id);

                          return (
                            <div
                              key={item.id}
                              className={`group rounded-[12px] border px-3 py-2.5 transition-all ${
                                isDone
                                  ? "border-sky-300/75 bg-sky-50/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
                                  : isSkipped
                                    ? "border-white/65 bg-white/22 opacity-75"
                                    : "border-white/80 bg-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] hover:bg-white/60"
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                {/* Tactile Aqua Glass Checkbox */}
                                <button
                                  type="button"
                                  disabled={!isAdmin || !isScheduled}
                                  onClick={() => archive.toggleRoutineComplete(selectedDate, item.id)}
                                  aria-label={`Mark ${item.title} as ${isDone ? "incomplete" : "complete"}`}
                                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
                                    isDone
                                      ? "border-sky-400 bg-gradient-to-b from-sky-300 to-cyan-500 text-white shadow-[0_2px_8px_rgba(14,165,233,0.35)]"
                                      : isSkipped
                                        ? "border-slate-300/80 bg-white/50 text-slate-400"
                                        : "border-sky-900/25 bg-white/75 text-transparent hover:border-sky-400"
                                  } ${isAdmin && isScheduled ? "cursor-pointer" : "cursor-default"}`}
                                >
                                  {isDone ? (
                                    <svg viewBox="0 0 12 12" fill="none" className="h-3 w-3">
                                      <path
                                        d="M2.5 6.2L5 8.6L9.6 3.5"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
                                  ) : isSkipped ? (
                                    <span className="font-mono text-[10px]">–</span>
                                  ) : null}
                                </button>

                                {/* Content */}
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`text-[13px] leading-snug ${
                                        isDone
                                          ? "font-light text-sky-900/55 line-through"
                                          : isSkipped
                                            ? "font-light text-sky-900/55 italic"
                                            : "font-medium text-sky-950"
                                      }`}
                                    >
                                      {item.title}
                                    </span>

                                    <span className="rounded-sm border border-white/80 bg-white/60 px-1.5 py-0.2 font-mono text-[9px] text-sky-900/65">
                                      {getRoutineCategoryLabel(item.category)}
                                    </span>

                                    {isAdmin && item.visibility === "private" && (
                                      <span className="rounded-sm border border-sky-900/15 bg-sky-950/8 px-1.5 py-0.2 font-mono text-[9px] text-sky-900/75">
                                        🔒 Private
                                      </span>
                                    )}

                                    {!isScheduled && (
                                      <span className="rounded-sm border border-amber-300/70 bg-amber-50/70 px-1.5 py-0.2 font-mono text-[9px] text-amber-800">
                                        Off today
                                      </span>
                                    )}

                                    {isSkipped && (
                                      <span className="rounded-sm border border-emerald-200/80 bg-emerald-50/75 px-1.5 py-0.2 font-mono text-[9px] text-emerald-800">
                                        Rest · Skipped
                                      </span>
                                    )}

                                    {streak > 0 && (
                                      <span className="font-mono text-[9.5px] font-medium text-sky-700">
                                        🔥 {streak}d
                                      </span>
                                    )}
                                  </div>

                                  {item.note && (
                                    <p className="mt-0.5 text-[11px] font-light text-sky-900/65">
                                      {item.note}
                                    </p>
                                  )}

                                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[9.5px] font-light text-sky-900/55">
                                    <span>{formatDaysBadge(item.daysOfWeek)}</span>

                                    {/* Inline Countdown Timer Pill (Option 7) */}
                                    {item.timerMinutes !== null && (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => startOrToggleTimer(item)}
                                          className={`cursor-pointer rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] transition-colors ${
                                            isThisTimer && timer.finished
                                              ? "border-emerald-400 bg-emerald-100/90 font-medium text-emerald-900"
                                              : isThisTimer && timer.running
                                                ? "border-sky-400 bg-sky-100/90 font-medium text-sky-950"
                                                : "border-white/80 bg-white/60 text-sky-900 hover:bg-white"
                                          }`}
                                        >
                                          {isThisTimer
                                            ? timer.finished
                                              ? "✓ Done! Restart"
                                              : `${timer.running ? "⏸" : "▶"} ${formatTimerClock(timer.remainingSec)}`
                                            : `▶ ${item.timerMinutes}m`}
                                        </button>
                                        {isThisTimer && !timer.finished && (
                                          <button
                                            type="button"
                                            onClick={() => setTimer(null)}
                                            className="cursor-pointer text-[9px] text-sky-900/50 hover:text-sky-950"
                                          >
                                            Reset
                                          </button>
                                        )}
                                        {isThisTimer && timer.finished && isAdmin && !isDone && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              archive.toggleRoutineComplete(selectedDate, item.id);
                                              setTimer(null);
                                            }}
                                            className="cursor-pointer rounded-md bg-emerald-500/85 px-1.5 py-0.5 text-[9.5px] text-white"
                                          >
                                            Check ✓
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Admin Inline Actions: Skip, Reorder ↑↓, Edit, Delete */}
                                {isAdmin && (
                                  <div className="flex shrink-0 items-center gap-1">
                                    {isScheduled && (
                                      <button
                                        type="button"
                                        onClick={() => archive.toggleRoutineSkip(selectedDate, item.id)}
                                        title="Skip today without breaking streak"
                                        className={`cursor-pointer rounded-md border px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                                          isSkipped
                                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                            : "border-white/75 bg-white/45 text-sky-900/65 hover:bg-white"
                                        }`}
                                      >
                                        {isSkipped ? "Unskip" : "Skip"}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={globalIdx <= 0}
                                      onClick={() => archive.moveRoutineOrder(item.id, "up")}
                                      aria-label="Move up"
                                      className="h-5 w-5 cursor-pointer rounded border border-white/70 bg-white/40 font-mono text-[9px] text-sky-900/70 hover:bg-white disabled:cursor-default disabled:opacity-30"
                                    >
                                      ↑
                                    </button>
                                    <button
                                      type="button"
                                      disabled={globalIdx >= archive.routines.length - 1}
                                      onClick={() => archive.moveRoutineOrder(item.id, "down")}
                                      aria-label="Move down"
                                      className="h-5 w-5 cursor-pointer rounded border border-white/70 bg-white/40 font-mono text-[9px] text-sky-900/70 hover:bg-white disabled:cursor-default disabled:opacity-30"
                                    >
                                      ↓
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditRoutineForm(item)}
                                      className="cursor-pointer rounded border border-white/70 bg-white/40 px-1.5 py-0.5 font-mono text-[9px] text-sky-900/70 hover:bg-white"
                                    >
                                      Edit
                                    </button>
                                    {confirmDeleteRoutineId === item.id ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          archive.deleteRoutine(item.id);
                                          setConfirmDeleteRoutineId(null);
                                        }}
                                        className="cursor-pointer rounded bg-rose-500 px-1.5 py-0.5 font-mono text-[9px] text-white"
                                      >
                                        Del?
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteRoutineId(item.id)}
                                        aria-label="Delete routine"
                                        className="cursor-pointer rounded border border-white/70 bg-white/40 px-1.5 py-0.5 font-mono text-[9px] text-rose-700/80 hover:bg-rose-50"
                                      >
                                        ×
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </section>

              {/* === ONE-OFF TODAY'S TO-DO SECTION (Required #3 + Option 8 Direct Date Move) === */}
              <section className="space-y-2.5 border-t border-white/60 pt-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-gradient-to-b from-sky-300 to-indigo-400" />
                    <h3 className="font-mono text-[10px] font-medium tracking-widest text-sky-900/75 uppercase">
                      {isViewingToday ? "Today's To-Do" : `To-Do · ${formatShortMonthDay(selectedDate)}`}
                    </h3>
                    <span className="font-mono text-[9.5px] font-light text-sky-900/45">
                      {displayedTodos.length}
                    </span>
                  </div>
                  {isViewingToday && (
                    <span className="font-mono text-[9px] font-light text-sky-900/50">
                      Unfinished past tasks auto-carry over
                    </span>
                  )}
                </div>

                {/* Admin Quick-Add One-Off To-Do Bar */}
                {isAdmin && (
                  <form
                    onSubmit={handleAddTodo}
                    className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-white/80 bg-white/45 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
                  >
                    <input
                      type="text"
                      value={todoInput}
                      onChange={(e) => setTodoInput(e.target.value)}
                      placeholder="Add one-off to-do..."
                      className="h-7 min-w-[150px] flex-1 bg-transparent px-1.5 text-xs font-light text-sky-950 placeholder:text-sky-900/45 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setTodoVisibility((v) => (v === "private" ? "public" : "private"))
                      }
                      title="Toggle Private / Public"
                      className={`h-7 cursor-pointer rounded-md border px-2 font-mono text-[9.5px] ${
                        todoVisibility === "private"
                          ? "border-sky-900/20 bg-sky-950/10 text-sky-950"
                          : "border-emerald-300/80 bg-emerald-50/85 text-emerald-900"
                      }`}
                    >
                      {todoVisibility === "private" ? "🔒 Private" : "🌐 Public"}
                    </button>
                    <div ref={todoCatMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setTodoCatMenuOpen((p) => !p)}
                        className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-white/80 bg-white/75 px-2 font-mono text-[9.5px] text-sky-900 hover:bg-white"
                      >
                        <span>{getRoutineCategoryLabel(todoCategory)}</span>
                        <span className="text-[8.5px] opacity-60">▾</span>
                      </button>
                      {todoCatMenuOpen && (
                        <div className="aero-scroll absolute right-0 bottom-full z-30 mb-1 max-h-40 w-32 overflow-y-auto rounded-lg border border-white/85 bg-white/95 p-1 shadow-lg backdrop-blur-md">
                          {allCategories.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                setTodoCategory(c);
                                setTodoCatMenuOpen(false);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1 text-left font-mono text-[10px] ${
                                todoCategory === c
                                  ? "bg-sky-100/85 font-medium text-sky-950"
                                  : "font-light text-sky-900 hover:bg-sky-50"
                              }`}
                            >
                              <span className="truncate">{getRoutineCategoryLabel(c)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="aero-aqua-btn h-7 cursor-pointer rounded-md px-2.5 font-mono text-[10px] font-medium text-white"
                    >
                      <span className="relative z-10">+ Add</span>
                    </button>
                  </form>
                )}

                {displayedTodos.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/70 bg-white/18 px-3 py-4 text-center font-mono text-[10.5px] font-light text-sky-900/55">
                    No one-off tasks for this date.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {displayedTodos.map((todo) => {
                      const isCarryover = todo.targetDate < selectedDate && !todo.completed;
                      const isPickingDate = reschedulingTodoId === todo.id;

                      return (
                        <div
                          key={todo.id}
                          className={`rounded-[11px] border px-3 py-2 transition-all ${
                            todo.completed
                              ? "border-sky-200/70 bg-sky-50/45"
                              : "border-white/75 bg-white/38 hover:bg-white/58"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              disabled={!isAdmin}
                              onClick={() => archive.toggleTodoComplete(todo.id)}
                              aria-label={`Toggle ${todo.title}`}
                              className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-all ${
                                todo.completed
                                  ? "border-sky-400 bg-sky-400 text-white"
                                  : "border-sky-900/25 bg-white/75 text-transparent hover:border-sky-400"
                              } ${isAdmin ? "cursor-pointer" : "cursor-default"}`}
                            >
                              {todo.completed && (
                                <svg viewBox="0 0 12 12" fill="none" className="h-2.5 w-2.5">
                                  <path
                                    d="M2.5 6.2L5 8.6L9.6 3.5"
                                    stroke="currentColor"
                                    strokeWidth="1.9"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-xs ${
                                    todo.completed
                                      ? "font-light text-sky-900/50 line-through"
                                      : "font-normal text-sky-950"
                                  }`}
                                >
                                  {todo.title}
                                </span>
                                <span className="rounded-sm border border-white/75 bg-white/55 px-1.5 py-0.2 font-mono text-[8.5px] text-sky-900/60">
                                  {getRoutineCategoryLabel(todo.category)}
                                </span>
                                {isCarryover && (
                                  <span className="rounded-sm border border-amber-300/75 bg-amber-50/85 px-1.5 py-0.2 font-mono text-[8.5px] text-amber-800">
                                    From {formatShortMonthDay(todo.targetDate)}
                                  </span>
                                )}
                                {isAdmin && todo.visibility === "private" && (
                                  <span className="font-mono text-[9px] text-sky-900/65">🔒</span>
                                )}
                              </div>
                            </div>

                            {/* Admin Quick Reschedule (Tomorrow + Direct Specific Date!) */}
                            {isAdmin && (
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => archive.toggleTodoVisibility(todo.id)}
                                  title="Toggle Public/Private"
                                  className="cursor-pointer rounded border border-white/70 bg-white/45 px-1.5 py-0.5 font-mono text-[9px] text-sky-900/70 hover:bg-white"
                                >
                                  {todo.visibility === "private" ? "🔒" : "🌐"}
                                </button>
                                {!todo.completed && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        archive.rescheduleTodo(todo.id, shiftIsoDate(selectedDate, 1))
                                      }
                                      title="Move to tomorrow"
                                      className="cursor-pointer rounded border border-white/70 bg-white/45 px-1.5 py-0.5 font-mono text-[9px] text-sky-800 hover:bg-sky-50"
                                    >
                                      +1d
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReschedulingTodoId(isPickingDate ? null : todo.id)
                                      }
                                      title="Move directly to specific date"
                                      className={`cursor-pointer rounded border px-1.5 py-0.5 font-mono text-[9px] ${
                                        isPickingDate
                                          ? "border-sky-400 bg-sky-100 text-sky-950"
                                          : "border-white/70 bg-white/45 text-sky-800 hover:bg-sky-50"
                                      }`}
                                    >
                                      Move →
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => archive.deleteTodo(todo.id)}
                                  aria-label="Delete to-do"
                                  className="cursor-pointer rounded border border-white/70 bg-white/45 px-1.5 py-0.5 font-mono text-[9px] text-rose-700 hover:bg-rose-50"
                                >
                                  ×
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Direct Specific-Date Picker Bar (Option 8) */}
                          {isAdmin && isPickingDate && (
                            <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5 border-t border-white/60 pt-2">
                              <span className="font-mono text-[9.5px] text-sky-900/70">
                                Move to date:
                              </span>
                              <input
                                type="date"
                                defaultValue={shiftIsoDate(selectedDate, 1)}
                                onChange={(e) => {
                                  if (e.target.value) {
                                    archive.rescheduleTodo(todo.id, e.target.value);
                                    setReschedulingTodoId(null);
                                  }
                                }}
                                className="h-7 cursor-pointer rounded-md border border-sky-300/80 bg-white/85 px-2 font-mono text-[10px] text-sky-950 outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setReschedulingTodoId(null)}
                                className="cursor-pointer font-mono text-[9.5px] text-sky-900/60 hover:text-sky-950"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* === RIGHT MIRROR DASHBOARD PANEL (5 cols) === */}
          <aside className="aero-scroll flex shrink-0 flex-col gap-3.5 bg-white/14 p-4 sm:p-5 lg:col-span-5 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
            {/* 1. Progress Ring & Streak Glass Card */}
            <div className="rounded-[16px] border border-white/85 bg-white/42 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] font-medium tracking-widest text-sky-900/65 uppercase">
                  {isViewingToday ? "Today's Mirror" : formatShortMonthDay(selectedDate)}
                </span>
                <span className="rounded-full border border-sky-200/85 bg-sky-50/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-sky-900">
                  🔥 {overallStreak} {overallStreak === 1 ? "day" : "days"} streak
                </span>
              </div>

              <div className="mt-3 flex items-center gap-4">
                {/* Translucent Aqua Progress Ring */}
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
                    <circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(14, 116, 144, 0.12)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke="url(#mirrorRingGrad)"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500 ease-out"
                    />
                    <defs>
                      <linearGradient id="mirrorRingGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="100%" stopColor="#34d399" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="absolute font-display text-xl text-sky-950">
                    {progressStats.pct}%
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-medium text-sky-950">
                    {progressStats.completedCount} / {progressStats.activeCount} completed
                  </p>
                  <p className="font-mono text-[10px] font-light text-sky-900/62">
                    {progressStats.skippedCount > 0
                      ? `${progressStats.skippedCount} rested · streak safe`
                      : progressStats.pct === 100 && progressStats.activeCount > 0
                        ? "All scheduled routines cleared ✦"
                        : "Check off items as you go"}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Today's Condition / Mirror Check Card (Option 4) */}
            <div className="rounded-[16px] border border-white/85 bg-white/40 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] font-medium tracking-widest text-sky-900/65 uppercase">
                  Mirror Condition
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      archive.saveDayCondition(
                        selectedDate,
                        currentCondMood,
                        condMemoDraft,
                        currentCondVis === "private" ? "public" : "private",
                      )
                    }
                    className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[9px] ${
                      currentCondVis === "public"
                        ? "border-emerald-300/80 bg-emerald-50/85 text-emerald-900"
                        : "border-sky-900/15 bg-sky-950/8 text-sky-900/80"
                    }`}
                  >
                    {currentCondVis === "public" ? "🌐 Public" : "🔒 Private"}
                  </button>
                )}
              </div>

              {isAdmin ? (
                <div className="mt-2.5 space-y-2.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {CONDITION_OPTIONS.map((opt) => {
                      const active = currentCondMood === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            archive.saveDayCondition(
                              selectedDate,
                              active ? null : opt.value,
                              condMemoDraft,
                              currentCondVis,
                            )
                          }
                          className={`flex cursor-pointer flex-col items-center rounded-xl border py-2 text-center transition-all ${
                            active
                              ? "border-sky-400/90 bg-sky-100/80 text-sky-950 shadow-xs"
                              : "border-white/75 bg-white/45 text-sky-900/70 hover:bg-white/75"
                          }`}
                        >
                          <span className="text-sm">{opt.symbol}</span>
                          <span className="mt-0.5 font-mono text-[9.5px]">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={condMemoDraft}
                      onChange={(e) => setCondMemoDraft(e.target.value)}
                      onBlur={() =>
                        archive.saveDayCondition(
                          selectedDate,
                          currentCondMood,
                          condMemoDraft,
                          currentCondVis,
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          archive.saveDayCondition(
                            selectedDate,
                            currentCondMood,
                            condMemoDraft,
                            currentCondVis,
                          );
                        }
                      }}
                      placeholder="1-line skin or mood note..."
                      className="h-8 min-w-0 flex-1 rounded-lg border border-white/80 bg-white/60 px-2.5 text-xs font-light text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-300"
                    />
                  </div>
                </div>
              ) : visibleCondition ? (
                <div className="mt-2.5 space-y-1.5">
                  {visibleCondition.mood && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-300/75 bg-sky-50/80 px-2.5 py-0.5 font-mono text-[10px] text-sky-900">
                      {CONDITION_OPTIONS.find((o) => o.value === visibleCondition.mood)?.symbol}{" "}
                      {CONDITION_OPTIONS.find((o) => o.value === visibleCondition.mood)?.label}
                    </span>
                  )}
                  {visibleCondition.memo && (
                    <p className="text-xs leading-relaxed font-light text-sky-950/90">
                      “{visibleCondition.memo}”
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 font-mono text-[10.5px] font-light text-sky-900/50">
                  No public condition note for this day.
                </p>
              )}
            </div>

            {/* 3. Monthly Aqua Droplet Heatmap Calendar (Option 3) */}
            <div className="rounded-[16px] border border-white/85 bg-white/40 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth((prev) =>
                      prev.month === 0
                        ? { year: prev.year - 1, month: 11 }
                        : { year: prev.year, month: prev.month - 1 },
                    )
                  }
                  aria-label="Previous month"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/75 bg-white/50 font-mono text-xs text-sky-900 hover:bg-white"
                >
                  ‹
                </button>
                <span className="font-mono text-[11px] font-medium tracking-wide text-sky-950">
                  {MONTH_NAMES[calendarMonth.month]} {calendarMonth.year}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth((prev) =>
                      prev.month === 11
                        ? { year: prev.year + 1, month: 0 }
                        : { year: prev.year, month: prev.month + 1 },
                    )
                  }
                  aria-label="Next month"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/75 bg-white/50 font-mono text-xs text-sky-900 hover:bg-white"
                >
                  ›
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-7 gap-1 text-center font-mono text-[9px] text-sky-900/50">
                {WEEKDAY_SHORT.map((d) => (
                  <span key={d}>{d[0]}</span>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <span key={`empty-${idx}`} className="h-7" />;
                  }
                  const isSelected = cell.iso === selectedDate;
                  const isToday = cell.iso === todayIso;
                  let dropletTone = "border-white/65 bg-white/32 text-sky-900/65";
                  if (cell.allSkipped) {
                    dropletTone = "border-emerald-300/80 bg-emerald-50/75 text-emerald-900";
                  } else if (cell.pct === 100 && cell.hasScheduled) {
                    dropletTone =
                      "border-sky-400/90 bg-gradient-to-b from-sky-300/90 to-cyan-400/85 font-medium text-white shadow-[0_2px_6px_rgba(14,165,233,0.3)]";
                  } else if (cell.pct >= 50) {
                    dropletTone = "border-sky-300/80 bg-sky-200/75 text-sky-950";
                  } else if (cell.pct > 0) {
                    dropletTone = "border-sky-200/80 bg-sky-100/70 text-sky-900";
                  }

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setSelectedDate(cell.iso)}
                      title={`${cell.iso}: ${cell.allSkipped ? "Rest day" : `${cell.pct}%`}`}
                      className={`relative flex h-7 cursor-pointer items-center justify-center rounded-lg border font-mono text-[10px] transition-all hover:scale-105 ${dropletTone} ${
                        isSelected ? "ring-2 ring-sky-600/75 ring-offset-1 ring-offset-white/60" : ""
                      }`}
                    >
                      <span>{cell.day}</span>
                      {isToday && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0.5 h-1 w-1 rounded-full bg-current opacity-85"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Droplet Legend */}
              <div className="mt-2.5 flex items-center justify-between font-mono text-[8.5px] text-sky-900/55">
                <span>Tap any date to inspect</span>
                <div className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm border border-white/80 bg-white/40" />
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-100" />
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-200" />
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
                  <span className="ml-0.5">100%</span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* === 3. UNIFIED BOTTOM OS STATUS BAR === */}
        <footer className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-t border-white/55 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
          <span>
            Mirror Board · {formatDisplayDate(selectedDate)} · {progressStats.pct}%
          </span>
          <span>{isAdmin ? "OWNER MODE · 1F VANITY MIRROR" : "READ-ONLY MIRROR"}</span>
        </footer>
      </div>
    </div>
  );
}
