export type RoutineSlot = "am" | "pm" | "daily" | "weekly";

export type RoutineVisibility = "public" | "private";

export type ConditionMood = "glow" | "clear" | "dry" | "tired";

export interface RoutineItem {
  id: string;
  title: string;
  note: string;
  slot: RoutineSlot;
  category: string;
  /** 0 = Sun, 1 = Mon, ..., 6 = Sat. Empty or length 7 means every day. */
  daysOfWeek: number[];
  /** Optional countdown timer duration in minutes */
  timerMinutes: number | null;
  visibility: RoutineVisibility;
  order: number;
  createdAt: number;
}

export interface RoutineCondition {
  mood: ConditionMood | null;
  memo: string;
  visibility: RoutineVisibility;
}

export interface RoutineDayLog {
  completedIds: string[];
  skippedIds: string[];
  condition?: RoutineCondition;
}

export type RoutineLogsMap = Record<string, RoutineDayLog>;

export interface RoutineTodo {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  targetDate: string;
  completed: boolean;
  category: string;
  visibility: RoutineVisibility;
  createdAt: number;
}

export const ROUTINE_SLOTS: RoutineSlot[] = ["am", "pm", "daily", "weekly"];

export const ROUTINE_SLOT_LABELS: Record<RoutineSlot, string> = {
  am: "AM",
  pm: "PM",
  daily: "Daily",
  weekly: "Weekly",
};

export const PRESET_ROUTINE_CATEGORIES = [
  "skincare",
  "body",
  "mind",
  "home",
  "etc",
] as const;

export const ROUTINE_CATEGORY_LABELS: Record<string, string> = {
  skincare: "Skincare",
  body: "Body & Health",
  mind: "Mind & Desk",
  home: "Home",
  etc: "Etc",
};

export const CONDITION_OPTIONS: { value: ConditionMood; label: string; symbol: string }[] = [
  { value: "glow", label: "Glow", symbol: "✦" },
  { value: "clear", label: "Clear", symbol: "◌" },
  { value: "dry", label: "Dry", symbol: "☁" },
  { value: "tired", label: "Tired", symbol: "☽" },
];

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function getRoutineCategoryLabel(cat: string): string {
  return ROUTINE_CATEGORY_LABELS[cat] ?? cat;
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  return formatIsoDate(new Date());
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return getTodayIso();
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return formatIsoDate(dt);
}

export function getWeekdayFromIso(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return new Date().getDay();
  return new Date(y, m - 1, d).getDay();
}

export function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  const wd = WEEKDAY_SHORT[dt.getDay()];
  return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")} (${wd})`;
}

export function formatShortMonthDay(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[1]}.${parts[2]}`;
}

export function isRoutineScheduledOnDate(routine: RoutineItem, isoDate: string): boolean {
  if (!routine.daysOfWeek || routine.daysOfWeek.length === 0 || routine.daysOfWeek.length === 7) {
    return true;
  }
  const day = getWeekdayFromIso(isoDate);
  return routine.daysOfWeek.includes(day);
}

export function formatDaysBadge(days: number[]): string {
  if (!days || days.length === 0 || days.length === 7) return "Every day";
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 5 && sorted.every((d, i) => d === i + 1)) return "Weekdays";
  if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) return "Weekends";
  return sorted.map((d) => WEEKDAY_SHORT[d]).join("·");
}

/**
 * Calculates consecutive completed scheduled days ending at `anchorDate` (or yesterday if today isn't completed yet).
 * Skipped days are treated as rest days that preserve the streak without incrementing it.
 */
export function computeRoutineStreak(
  routine: RoutineItem,
  logs: RoutineLogsMap,
  anchorDate: string,
): number {
  let streak = 0;
  let cursor = anchorDate;

  for (let i = 0; i < 180; i++) {
    if (!isRoutineScheduledOnDate(routine, cursor)) {
      cursor = shiftIsoDate(cursor, -1);
      continue;
    }

    const dayLog = logs[cursor];
    const done = dayLog?.completedIds.includes(routine.id) ?? false;
    const skipped = dayLog?.skippedIds.includes(routine.id) ?? false;

    if (done) {
      streak += 1;
    } else if (skipped) {
      // Rest/skipped day preserves streak
    } else if (i === 0) {
      // Allow today to be in-progress without zeroing an active streak from yesterday
    } else {
      break;
    }

    cursor = shiftIsoDate(cursor, -1);
  }

  return streak;
}

/**
 * Overall daily streak across a visible set of routines.
 * A day counts as complete when all non-skipped scheduled routines (at least 1 completed) are done.
 */
export function computeOverallStreak(
  visibleRoutines: RoutineItem[],
  logs: RoutineLogsMap,
  anchorDate: string,
): number {
  if (visibleRoutines.length === 0) return 0;
  let streak = 0;
  let cursor = anchorDate;

  for (let i = 0; i < 180; i++) {
    const scheduled = visibleRoutines.filter((r) => isRoutineScheduledOnDate(r, cursor));
    if (scheduled.length === 0) {
      cursor = shiftIsoDate(cursor, -1);
      continue;
    }

    const dayLog = logs[cursor];
    const completedSet = new Set(dayLog?.completedIds ?? []);
    const skippedSet = new Set(dayLog?.skippedIds ?? []);

    const active = scheduled.filter((r) => !skippedSet.has(r.id));
    const allSkipped = active.length === 0;
    const allDone = active.length > 0 && active.every((r) => completedSet.has(r.id));

    if (allDone) {
      streak += 1;
    } else if (allSkipped) {
      // Full rest day preserves streak
    } else if (i === 0) {
      // Today still in progress
    } else {
      break;
    }

    cursor = shiftIsoDate(cursor, -1);
  }

  return streak;
}

export const INITIAL_ROUTINES: RoutineItem[] = [
  {
    id: "routine-seed-1",
    title: "Cold Water Rinse & Hydrating Toner",
    note: "Pat two light layers while skin is still damp.",
    slot: "am",
    category: "skincare",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    timerMinutes: null,
    visibility: "public",
    order: 0,
    createdAt: 1796500000000,
  },
  {
    id: "routine-seed-2",
    title: "Morning Sparkling Water (500ml)",
    note: "Zero sugar, ice cold before coffee.",
    slot: "am",
    category: "body",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    timerMinutes: null,
    visibility: "public",
    order: 1,
    createdAt: 1796600000000,
  },
  {
    id: "routine-seed-3",
    title: "Sunscreen & Lip Balm",
    note: "Two-finger rule before stepping near the window.",
    slot: "am",
    category: "skincare",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    timerMinutes: null,
    visibility: "public",
    order: 2,
    createdAt: 1796700000000,
  },
  {
    id: "routine-seed-4",
    title: "Neck & Shoulder Decompress Stretch",
    note: "Step away from the laptop and reset posture.",
    slot: "daily",
    category: "body",
    daysOfWeek: [1, 2, 3, 4, 5],
    timerMinutes: 5,
    visibility: "public",
    order: 3,
    createdAt: 1796800000000,
  },
  {
    id: "routine-seed-5",
    title: "Double Cleanse & Cicaplast Night Seal",
    note: "Slow emulsify + pea-sized soothing layer on dry spots.",
    slot: "pm",
    category: "skincare",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    timerMinutes: null,
    visibility: "public",
    order: 4,
    createdAt: 1796900000000,
  },
  {
    id: "routine-seed-6",
    title: "Calming Sheet Mask",
    note: "Keep refrigerated for extra glass-skin coolness.",
    slot: "weekly",
    category: "skincare",
    daysOfWeek: [0, 3],
    timerMinutes: 15,
    visibility: "public",
    order: 5,
    createdAt: 1797000000000,
  },
  {
    id: "routine-seed-7",
    title: "Private Night Supplement & Journal Check",
    note: "Visible only when Owner Mode is unlocked.",
    slot: "pm",
    category: "mind",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    timerMinutes: null,
    visibility: "private",
    order: 6,
    createdAt: 1797100000000,
  },
];

export function buildInitialRoutineLogs(): RoutineLogsMap {
  const today = getTodayIso();
  const y1 = shiftIsoDate(today, -1);
  const y2 = shiftIsoDate(today, -2);
  const y3 = shiftIsoDate(today, -3);

  return {
    [y3]: {
      completedIds: ["routine-seed-1", "routine-seed-2", "routine-seed-3", "routine-seed-5"],
      skippedIds: ["routine-seed-4"],
    },
    [y2]: {
      completedIds: [
        "routine-seed-1",
        "routine-seed-2",
        "routine-seed-3",
        "routine-seed-4",
        "routine-seed-5",
      ],
      skippedIds: [],
    },
    [y1]: {
      completedIds: [
        "routine-seed-1",
        "routine-seed-2",
        "routine-seed-3",
        "routine-seed-4",
        "routine-seed-5",
        "routine-seed-6",
      ],
      skippedIds: [],
      condition: {
        mood: "clear",
        memo: "Slept early, skin felt calm and hydrated.",
        visibility: "public",
      },
    },
    [today]: {
      completedIds: ["routine-seed-1", "routine-seed-2"],
      skippedIds: [],
      condition: {
        mood: "glow",
        memo: "Crisp air, fresh morning reset.",
        visibility: "public",
      },
    },
  };
}

export function buildInitialRoutineTodos(): RoutineTodo[] {
  const today = getTodayIso();
  return [
    {
      id: "todo-seed-1",
      title: "Wash makeup brushes & dry by the window",
      targetDate: today,
      completed: false,
      category: "home",
      visibility: "public",
      createdAt: 1797200000000,
    },
    {
      id: "todo-seed-2",
      title: "Restock cotton pads & toner refill",
      targetDate: today,
      completed: false,
      category: "skincare",
      visibility: "private",
      createdAt: 1797250000000,
    },
  ];
}
