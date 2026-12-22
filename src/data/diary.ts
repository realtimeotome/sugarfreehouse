export type DiaryKind = "diary" | "dream" | "thought";

export type DiaryMood = "calm" | "lucid" | "hazy" | "cozy" | "blue";

export type DiaryVisibility = "public" | "private";

export interface DiaryEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  kind: DiaryKind;
  mood: DiaryMood | null;
  body: string;
  photoUrl?: string;
  tags: string[];
  /** Always defaults to "private" for privacy safety */
  visibility: DiaryVisibility;
  isFavorite: boolean;
  createdAt: number;
}

export const DIARY_KINDS: DiaryKind[] = ["diary", "dream", "thought"];

export const DIARY_KIND_LABELS: Record<DiaryKind, string> = {
  diary: "Diary",
  dream: "Dream",
  thought: "Thought",
};

export const DIARY_MOODS: { value: DiaryMood; label: string; symbol: string }[] = [
  { value: "calm", label: "Calm", symbol: "◌" },
  { value: "lucid", label: "Lucid", symbol: "✦" },
  { value: "hazy", label: "Hazy", symbol: "☁" },
  { value: "cozy", label: "Cozy", symbol: "☾" },
  { value: "blue", label: "Blue", symbol: "💧" },
];

export const PRESET_DIARY_TAGS = [
  "midnight",
  "dream-log",
  "rain",
  "quiet",
  "seoul",
  "winter",
  "music",
  "reset",
] as const;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function formatDiaryDate(rawDate: string): string {
  if (!rawDate) return "";
  const [y, m, d] = rawDate.split("-").map(Number);
  if (!y || !m || !d) return rawDate.replace(/-/g, ".");
  const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()];
  return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")} (${wd})`;
}

export function getDiaryMonthKey(rawDate: string): string {
  if (!rawDate || rawDate.length < 7) return "Undated";
  return rawDate.slice(0, 7).replace("-", ".");
}

export const INITIAL_DIARY_ENTRIES: DiaryEntry[] = [
  {
    id: "diary-seed-1",
    date: "2026-12-21",
    title: "Glasshouse at 01:40 AM",
    kind: "diary",
    mood: "calm",
    body: "Kept the desk lamp low and listened to track 02 while tidying digital folders. Funny how organizing small corners of a browser feels almost identical to wiping down a real kitchen counter at midnight.\n\nEverything is quieter after one o'clock — no notifications, just cool blue monitor light and cold sparkling water.",
    tags: ["midnight", "quiet", "reset"],
    visibility: "public",
    isFavorite: true,
    createdAt: 1797750000000,
  },
  {
    id: "diary-seed-2",
    date: "2026-12-17",
    title: "Elevator Above an Indoor Pool",
    kind: "dream",
    mood: "lucid",
    body: "Dreamed of a curved glass elevator rising directly out of an indoor aquamarine swimming pool. Every floor button was a clear ice cube, and the 2nd floor opened onto a silent library where rain fell upward outside the skylight.",
    tags: ["dream-log", "midnight"],
    visibility: "public",
    isFavorite: true,
    createdAt: 1797400000000,
  },
  {
    id: "diary-seed-3",
    date: "2026-12-11",
    title: "Notes on Keeping Things Small",
    kind: "thought",
    mood: "cozy",
    body: "The internet feels loudest when everything is built for an algorithm. A small room with no search indexing and only a few bookmarks feels like breathing cold air after stepping out of a crowded subway.",
    tags: ["quiet", "winter"],
    visibility: "public",
    isFavorite: false,
    createdAt: 1796900000000,
  },
  {
    id: "diary-seed-4",
    date: "2026-12-22",
    title: "Private Midnight Check-in",
    kind: "diary",
    mood: "hazy",
    body: "This is a sample private entry — only visible when Owner Mode is unlocked. New Night Notes default to Private automatically so personal thoughts never slip out by accident.",
    tags: ["midnight", "reset"],
    visibility: "private",
    isFavorite: false,
    createdAt: 1797820000000,
  },
];
