"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { UpdateLogItem } from "@/data/updates";
import type { AdminSessionController } from "@/hooks/useAdminSession";
import { formatAudioTime, type AudioPlayerController } from "@/hooks/useAudioPlayer";
import type { OwnerPresenceState } from "@/hooks/useOwnerPresence";
import { describeWeatherCode } from "@/hooks/useSeoulWeather";
import {
  createLocalBackupJson,
  generateRecordId,
  recordLastBackupTimestamp,
  restoreLocalBackupJson,
  safeLocalStorageSet,
} from "@/lib/localStorageSafety";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { WeatherData, WidgetId } from "@/types/desktop";
import { EqualizerBars } from "./widgets/MusicWidget";
import { WeatherIcon } from "./widgets/WeatherIcon";

interface GlassModalProps {
  activeWidget: WidgetId | null;
  weather: WeatherData | null;
  weatherLoading: boolean;
  weatherError: string | null;
  updates: UpdateLogItem[];
  updatesLoading: boolean;
  onRefreshUpdates: () => void;
  audioPlayer: AudioPlayerController;
  adminSession: AdminSessionController;
  ownerPresence: OwnerPresenceState;
  onClose: () => void;
}

interface CalendarEventItem {
  id: string;
  title: string;
  time?: string;
  visibility?: "public" | "private";
}

type EventsByDate = Record<string, CalendarEventItem[]>;

interface GuestbookReply {
  id: string;
  author: string;
  message: string;
  date: string;
}

interface GuestbookEntry {
  id: string;
  author: string;
  message: string;
  date: string;
  replies: GuestbookReply[];
}

const STORAGE_KEY = "sugarfreehouse_calendar_events_v1";
const GUESTBOOK_STORAGE_KEY = "sugarfreehouse_guestbook_v1";

const MODAL_TITLES: Record<WidgetId, string> = {
  about: "About me",
  weather: "Calendar · Weather",
  updates: "Updates",
  music: "Music",
  guestbook: "Guestbook",
  admin: "Admin Login",
};

const MODAL_PATH: Record<WidgetId, string> = {
  about: "C:\\SugarFreeHouse\\About.exe",
  weather: "C:\\SugarFreeHouse\\Calendar_Weather.app",
  updates: "C:\\SugarFreeHouse\\Changelog.txt",
  music: "C:\\SugarFreeHouse\\Player.exe",
  guestbook: "C:\\SugarFreeHouse\\Guestbook.txt",
  admin: "C:\\SugarFreeHouse\\Auth.exe",
};

const MONTHS_FULL = [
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
];

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function getTodayDateKey(): string {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatReadableDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return `${MONTHS_SHORT[m - 1]} ${d}, ${y}`;
}

function loadInitialEvents(): EventsByDate {
  const todayKey = getTodayDateKey();
  const fallback: EventsByDate = {
    [todayKey]: [
      {
        id: "seed-1",
        title: "Build SUGARFREEHOUSE",
        time: "14:00",
        visibility: "public",
      },
    ],
  };

  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as EventsByDate;
    if (!parsed || typeof parsed !== "object") return fallback;
    const normalized: EventsByDate = {};
    for (const [dateKey, list] of Object.entries(parsed)) {
      if (!Array.isArray(list)) continue;
      normalized[dateKey] = list.map((item) => ({
        id: String(item.id ?? generateRecordId()),
        title: String(item.title ?? ""),
        time: typeof item.time === "string" && item.time ? item.time : undefined,
        visibility: item.visibility === "public" ? "public" : "private",
      }));
    }
    return normalized;
  } catch {
    return fallback;
  }
}

function loadInitialGuestbook(): GuestbookEntry[] {
  const fallback: GuestbookEntry[] = [
    {
      id: "gb-seed-1",
      author: "SUGARFREE",
      message: "Welcome to SUGARFREEHOUSE! Feel free to leave a short note.",
      date: "Dec 19, 2026",
      replies: [],
    },
    {
      id: "gb-seed-2",
      author: "Guest",
      message: "Love the clear glass apple and Frutiger Aero vibe here.",
      date: "Dec 19, 2026",
      replies: [
        {
          id: "gbr-seed-1",
          author: "SUGARFREE",
          message: "Thank you for visiting!",
          date: "Dec 19, 2026",
        },
      ],
    },
  ];

  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(GUESTBOOK_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GuestbookEntry>[];
    if (!Array.isArray(parsed)) return fallback;
    let migrated = false;
    const normalized = parsed.map((item) => {
      const id = String(item.id ?? `gb-${Math.random()}`);
      let message = String(item.message ?? "");
      if (id === "gb-seed-2" && message.includes("clear glass pear")) {
        message = message.replace("clear glass pear", "clear glass apple");
        migrated = true;
      }
      return {
        id,
        author: String(item.author ?? "Anonymous"),
        message,
        date: String(item.date ?? ""),
        replies: Array.isArray(item.replies) ? item.replies : [],
      };
    });
    if (migrated) {
      safeLocalStorageSet(GUESTBOOK_STORAGE_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return fallback;
  }
}

function format24hDraft(raw: string): string {
  const cleaned = raw.replace(/[^0-9:]/g, "");
  if (cleaned.includes(":")) {
    const [h = "", m = ""] = cleaned.split(":");
    return `${h.slice(0, 2)}:${m.slice(0, 2)}`;
  }
  if (cleaned.length <= 2) return cleaned;
  return `${cleaned.slice(0, 2)}:${cleaned.slice(2, 4)}`;
}

function normalize24hTime(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const parts = trimmed.split(":");
  const hourNum = Number.parseInt(parts[0] ?? "", 10);
  if (Number.isNaN(hourNum)) return undefined;

  const clampedHour = Math.min(24, Math.max(0, hourNum));
  const rawMin = parts.length > 1 ? Number.parseInt(parts[1] || "0", 10) : 0;
  const clampedMin =
    clampedHour === 24 ? 0 : Math.min(59, Math.max(0, Number.isNaN(rawMin) ? 0 : rawMin));

  return `${String(clampedHour).padStart(2, "0")}:${String(clampedMin).padStart(2, "0")}`;
}

export function GlassModal({
  activeWidget,
  weather,
  weatherLoading,
  weatherError,
  updates,
  updatesLoading,
  onRefreshUpdates,
  audioPlayer,
  adminSession,
  ownerPresence,
  onClose,
}: GlassModalProps) {
  // Calendar / Weather internal modal view ("calendar" <-> "weather")
  const [cwTab, setCwTab] = useState<"calendar" | "weather">("calendar");

  // Calendar month navigation & selected date
  const [calMonthOffset, setCalMonthOffset] = useState(0);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getTodayDateKey());
  const [eventsByDate, setEventsByDate] = useState<EventsByDate>(() => loadInitialEvents());
  const [eventInput, setEventInput] = useState("");
  const [eventTimeInput, setEventTimeInput] = useState("");
  const [eventVisibility, setEventVisibility] = useState<"public" | "private">("private");

  // Updates pagination: show 5 initially, +5 on each "Load more"
  const [visibleUpdatesCount, setVisibleUpdatesCount] = useState(5);
  const [lastBatchStartIndex, setLastBatchStartIndex] = useState(0);

  // Modal exit transition state (smooth fade + subtle scale-out on close)
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  // Smooth transition refs for Calendar <-> Weather height/slide & Updates list scroll
  const cwViewportRef = useRef<HTMLDivElement | null>(null);
  const calendarPanelRef = useRef<HTMLDivElement | null>(null);
  const weatherPanelRef = useRef<HTMLDivElement | null>(null);
  const cwInitializedRef = useRef(false);
  const updatesListRef = useRef<HTMLDivElement | null>(null);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setVisibleUpdatesCount(5);
      setLastBatchStartIndex(0);
      setCalMonthOffset(0);
      setCwTab("calendar");
      setEventInput("");
      setEventTimeInput("");
      setIsClosing(false);
      onClose();
    }, 190);
  }, [isClosing, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Guestbook local entries & reply state (ready to connect to a DB later)
  const [guestbookEntries, setGuestbookEntries] = useState<GuestbookEntry[]>(() =>
    loadInitialGuestbook(),
  );
  const [guestAuthorInput, setGuestAuthorInput] = useState("");
  const [guestMessageInput, setGuestMessageInput] = useState("");
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyAuthorInput, setReplyAuthorInput] = useState("");
  const [replyMessageInput, setReplyMessageInput] = useState("");

  // Admin login form & local backup/restore state (skeleton ready for Supabase Auth)
  const [loginIdInput, setLoginIdInput] = useState("");
  const [loginPasswordInput, setLoginPasswordInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null,
  );
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const cloudEnabled = isSupabaseConfigured();

  // Hydrate Calendar & Guestbook from Supabase Cloud when configured
  useEffect(() => {
    if (!cloudEnabled) return;
    let active = true;

    if (activeWidget === "weather") {
      (async () => {
        try {
          const res = await fetch("/api/calendar", { cache: "no-store" });
          const json = (await res.json()) as {
            configured?: boolean;
            eventsByDate?: EventsByDate;
          };
          if (active && json.configured && json.eventsByDate) {
            setEventsByDate(json.eventsByDate);
          }
        } catch {
          // Keep current state on error
        }
      })();
    }

    if (activeWidget === "guestbook") {
      (async () => {
        try {
          const res = await fetch("/api/guestbook", { cache: "no-store" });
          const json = (await res.json()) as {
            configured?: boolean;
            entries?: GuestbookEntry[];
          };
          if (active && json.configured && Array.isArray(json.entries)) {
            setGuestbookEntries(json.entries);
          }
        } catch {
          // Keep current state on error
        }
      })();
    }

    return () => {
      active = false;
    };
  }, [cloudEnabled, activeWidget, adminSession.isAdmin]);

  useEffect(() => {
    if (!activeWidget) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeWidget, handleClose]);

  // Smoothly animate Calendar <-> Weather viewport height without vertical snapping
  useEffect(() => {
    if (activeWidget !== "weather") {
      cwInitializedRef.current = false;
      return;
    }

    const viewport = cwViewportRef.current;
    const targetPanel = cwTab === "calendar" ? calendarPanelRef.current : weatherPanelRef.current;
    if (!viewport || !targetPanel) return;

    const syncHeight = () => {
      const nextHeight = targetPanel.offsetHeight;
      if (nextHeight <= 0) return;

      if (!cwInitializedRef.current) {
        viewport.style.transition = "none";
        viewport.style.height = `${nextHeight}px`;
        void viewport.offsetHeight;
        viewport.style.transition = "";
        cwInitializedRef.current = true;
      } else {
        viewport.style.height = `${nextHeight}px`;
      }
    };

    syncHeight();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncHeight);
    observer.observe(targetPanel);
    return () => observer.disconnect();
  }, [activeWidget, cwTab]);

  const persistEvents = (next: EventsByDate): boolean => {
    if (!safeLocalStorageSet(STORAGE_KEY, JSON.stringify(next))) return false;
    setEventsByDate(next);
    return true;
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminSession.isAdmin) return;
    const trimmed = eventInput.trim();
    if (!trimmed) return;

    const normalizedTime = normalize24hTime(eventTimeInput);
    const currentList = eventsByDate[selectedDateKey] ?? [];

    if (cloudEnabled) {
      try {
        const res = await fetch("/api/calendar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dateKey: selectedDateKey,
            title: trimmed,
            time: normalizedTime,
            visibility: eventVisibility,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; event?: CalendarEventItem };
        if (res.ok && json.ok && json.event) {
          setEventsByDate((prev) => ({
            ...prev,
            [selectedDateKey]: [...(prev[selectedDateKey] ?? []), json.event!],
          }));
          setEventInput("");
          setEventTimeInput("");
        }
      } catch {
        // Ignore transient network errors
      }
      return;
    }

    const newItem: CalendarEventItem = {
      id: generateRecordId(),
      title: trimmed,
      time: normalizedTime,
      visibility: eventVisibility,
    };

    persistEvents({
      ...eventsByDate,
      [selectedDateKey]: [...currentList, newItem],
    });
    setEventInput("");
    setEventTimeInput("");
  };

  const handleDeleteEvent = async (dateKey: string, eventId: string) => {
    if (!adminSession.isAdmin) return;

    if (cloudEnabled) {
      try {
        const res = await fetch("/api/calendar", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: eventId }),
        });
        if (res.ok) {
          setEventsByDate((prev) => {
            const filtered = (prev[dateKey] ?? []).filter((item) => item.id !== eventId);
            const next = { ...prev };
            if (filtered.length === 0) delete next[dateKey];
            else next[dateKey] = filtered;
            return next;
          });
        }
      } catch {
        // Ignore transient network errors
      }
      return;
    }

    const currentList = eventsByDate[dateKey] ?? [];
    const filtered = currentList.filter((item) => item.id !== eventId);
    const next = { ...eventsByDate };
    if (filtered.length === 0) {
      delete next[dateKey];
    } else {
      next[dateKey] = filtered;
    }
    persistEvents(next);
  };

  const persistGuestbook = (next: GuestbookEntry[]): boolean => {
    if (!safeLocalStorageSet(GUESTBOOK_STORAGE_KEY, JSON.stringify(next))) return false;
    setGuestbookEntries(next);
    return true;
  };

  const handleAddGuestbookEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMessage = guestMessageInput.trim();
    if (!trimmedMessage) return;

    if (cloudEnabled) {
      try {
        const res = await fetch("/api/guestbook", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "entry",
            author: guestAuthorInput.trim() || "Anonymous",
            message: trimmedMessage,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; entry?: GuestbookEntry };
        if (res.ok && json.ok && json.entry) {
          setGuestbookEntries((prev) => [json.entry!, ...prev]);
          setGuestMessageInput("");
        }
      } catch {
        // Ignore transient network error
      }
      return;
    }

    const now = new Date();
    const formattedDate = `${MONTHS_SHORT[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
    const newEntry: GuestbookEntry = {
      id: generateRecordId(),
      author: guestAuthorInput.trim() || "Anonymous",
      message: trimmedMessage,
      date: formattedDate,
      replies: [],
    };

    persistGuestbook([newEntry, ...guestbookEntries]);
    setGuestMessageInput("");
  };

  const handleDeleteGuestbookEntry = async (entryId: string) => {
    if (!adminSession.isAdmin) return;

    if (cloudEnabled) {
      try {
        const res = await fetch("/api/guestbook", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "entry", id: entryId }),
        });
        if (res.ok) {
          setGuestbookEntries((prev) => prev.filter((entry) => entry.id !== entryId));
          if (replyingToId === entryId) {
            setReplyingToId(null);
            setReplyMessageInput("");
          }
        }
      } catch {
        // Ignore transient network error
      }
      return;
    }

    persistGuestbook(guestbookEntries.filter((entry) => entry.id !== entryId));
    if (replyingToId === entryId) {
      setReplyingToId(null);
      setReplyMessageInput("");
    }
  };

  const handleAddGuestbookReply = async (e: React.FormEvent, entryId: string) => {
    e.preventDefault();
    const trimmedMessage = replyMessageInput.trim();
    if (!trimmedMessage) return;

    if (cloudEnabled) {
      try {
        const res = await fetch("/api/guestbook", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "reply",
            entryId,
            author: replyAuthorInput.trim() || "Anonymous",
            message: trimmedMessage,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; reply?: GuestbookReply };
        if (res.ok && json.ok && json.reply) {
          setGuestbookEntries((prev) =>
            prev.map((entry) =>
              entry.id === entryId
                ? { ...entry, replies: [...entry.replies, json.reply!] }
                : entry,
            ),
          );
          setReplyMessageInput("");
          setReplyingToId(null);
        }
      } catch {
        // Ignore transient network error
      }
      return;
    }

    const now = new Date();
    const formattedDate = `${MONTHS_SHORT[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
    const newReply: GuestbookReply = {
      id: generateRecordId(),
      author: replyAuthorInput.trim() || "Anonymous",
      message: trimmedMessage,
      date: formattedDate,
    };

    persistGuestbook(
      guestbookEntries.map((entry) =>
        entry.id === entryId
          ? { ...entry, replies: [...entry.replies, newReply] }
          : entry,
      ),
    );
    setReplyMessageInput("");
    setReplyingToId(null);
  };

  const handleDeleteGuestbookReply = async (entryId: string, replyId: string) => {
    if (!adminSession.isAdmin) return;

    if (cloudEnabled) {
      try {
        const res = await fetch("/api/guestbook", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "reply", id: replyId }),
        });
        if (res.ok) {
          setGuestbookEntries((prev) =>
            prev.map((entry) =>
              entry.id === entryId
                ? { ...entry, replies: entry.replies.filter((r) => r.id !== replyId) }
                : entry,
            ),
          );
        }
      } catch {
        // Ignore transient network error
      }
      return;
    }

    persistGuestbook(
      guestbookEntries.map((entry) =>
        entry.id === entryId
          ? { ...entry, replies: entry.replies.filter((r) => r.id !== replyId) }
          : entry,
      ),
    );
  };

  const handleExportBackup = async () => {
    if (!adminSession.isAdmin) return;
    setBackupNotice(null);
    try {
      let json: string;
      let label = "Backup JSON downloaded.";

      if (cloudEnabled) {
        const res = await fetch("/api/backup/export", { cache: "no-store" });
        if (!res.ok) {
          setBackupNotice({
            kind: "error",
            text: "Could not export cloud backup. Please verify your Owner login.",
          });
          return;
        }
        const payload = (await res.json()) as {
          app?: string;
          totalRecords?: number;
          data?: Record<string, unknown>;
        };
        if (payload.app !== "SUGARFREEHOUSE" || !payload.data) {
          setBackupNotice({ kind: "error", text: "Cloud backup response was invalid." });
          return;
        }
        json = JSON.stringify(payload, null, 2);
        label = `Cloud backup downloaded (${payload.totalRecords ?? 0} records).`;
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
      recordLastBackupTimestamp();
      setBackupNotice({ kind: "ok", text: label });
    } catch {
      setBackupNotice({ kind: "error", text: "Could not export backup." });
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!adminSession.isAdmin) return;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBackupNotice(null);
    try {
      const text = await file.text();
      if (cloudEnabled) {
        let parsed: { app?: string; data?: Record<string, unknown> };
        try {
          parsed = JSON.parse(text) as { app?: string; data?: Record<string, unknown> };
        } catch {
          setBackupNotice({ kind: "error", text: "Invalid JSON file." });
          return;
        }
        if (parsed.app !== "SUGARFREEHOUSE" || !parsed.data || typeof parsed.data !== "object") {
          setBackupNotice({ kind: "error", text: "This file is not a valid SUGARFREEHOUSE backup." });
          return;
        }
        const res = await fetch("/api/migrate-local", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: parsed.data }),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          migratedCount?: number;
          error?: string;
        };
        if (!res.ok || !result.ok) {
          setBackupNotice({ kind: "error", text: result.error ?? "Cloud merge import failed." });
          return;
        }
        setBackupNotice({
          kind: "ok",
          text: `Safely merged ${result.migratedCount ?? 0} records into Supabase (existing kept). Reloading...`,
        });
        window.setTimeout(() => window.location.reload(), 700);
        return;
      }

      const result = restoreLocalBackupJson(text, "merge");
      if (!result.ok) {
        setBackupNotice({ kind: "error", text: result.error ?? "Import failed." });
        return;
      }
      setBackupNotice({
        kind: "ok",
        text: `Safely merged ${result.restoredCount} datasets. Reloading...`,
      });
      window.setTimeout(() => window.location.reload(), 650);
    } catch {
      setBackupNotice({ kind: "error", text: "Could not read backup file." });
    }
  };

  const handleSyncLocalToCloud = async () => {
    if (!adminSession.isAdmin || !cloudEnabled || cloudSyncBusy) return;
    setCloudSyncBusy(true);
    setBackupNotice(null);
    try {
      const jsonStr = createLocalBackupJson();
      const parsed = JSON.parse(jsonStr) as { data?: Record<string, unknown> };
      const res = await fetch("/api/migrate-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: parsed.data ?? {} }),
      });
      const result = (await res.json()) as {
        ok?: boolean;
        migratedCount?: number;
        error?: string;
      };
      if (!res.ok || !result.ok) {
        setBackupNotice({ kind: "error", text: result.error ?? "Cloud sync failed." });
        return;
      }
      setBackupNotice({
        kind: "ok",
        text: `Synced ${result.migratedCount ?? 0} local records to Supabase! Reloading...`,
      });
      window.setTimeout(() => window.location.reload(), 750);
    } catch {
      setBackupNotice({ kind: "error", text: "Network error during cloud sync." });
    } finally {
      setCloudSyncBusy(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginBusy) return;
    setLoginBusy(true);
    setLoginError(null);
    try {
      const result = await adminSession.signIn(loginIdInput, loginPasswordInput);
      if (!result.ok) {
        setLoginError(result.error ?? "Sign in failed.");
        return;
      }
      setLoginPasswordInput("");
    } finally {
      setLoginBusy(false);
    }
  };

  if (!activeWidget) return null;

  const weatherMeta = weather ? describeWeatherCode(weather.weatherCode) : null;
  const today = new Date();
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());
  const displayDate = new Date(today.getFullYear(), today.getMonth() + calMonthOffset, 1);
  const displayYear = displayDate.getFullYear();
  const displayMonth = displayDate.getMonth();
  const firstDayOfWeek = new Date(displayYear, displayMonth, 1).getDay();
  const daysInMonth = new Date(displayYear, displayMonth + 1, 0).getDate();

  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const getVisibleEventsForDate = (dateKey: string) => {
    const rawList = eventsByDate[dateKey] ?? [];
    return adminSession.isAdmin
      ? rawList
      : rawList.filter((item) => item.visibility !== "private");
  };

  const selectedDayEvents = getVisibleEventsForDate(selectedDateKey);
  const todayFullLabel = `${MONTHS_SHORT[today.getMonth()]} ${today.getDate()}, ${today.getFullYear()}`;

  const visibleUpdates = updates.slice(0, visibleUpdatesCount);
  const remainingUpdates = Math.max(0, updates.length - visibleUpdatesCount);
  const nextLoadBatch = Math.min(5, remainingUpdates);

  const handleLoadMoreUpdates = () => {
    const listEl = updatesListRef.current;
    const prevScrollTop = listEl?.scrollTop ?? 0;
    const prevCount = visibleUpdatesCount;
    setLastBatchStartIndex(prevCount);
    setVisibleUpdatesCount((prev) => prev + 5);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = updatesListRef.current;
        if (!el) return;
        el.scrollTo({
          top: Math.min(el.scrollHeight, prevScrollTop + 200),
          behavior: "smooth",
        });
      });
    });
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/6 p-3 backdrop-blur-[3px] sm:p-4 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={MODAL_TITLES[activeWidget]}
    >
      {/* 2000s Crystal Glass Popup Window */}
      <div
        className={`aero-window flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <div className="aero-window-header flex shrink-0 items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="h-3 w-3 shrink-0 rounded-full bg-gradient-to-br from-lime-300 via-emerald-400 to-sky-400 ring-2 ring-white/80" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-medium text-sky-950">
                {activeWidget === "weather"
                  ? cwTab === "calendar"
                    ? "Calendar"
                    : "Weather (Seoul)"
                  : activeWidget === "admin" && adminSession.isAdmin
                    ? "Admin Mode"
                    : MODAL_TITLES[activeWidget]}
              </h2>
              <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                {MODAL_PATH[activeWidget]}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Animated Equalizer Bars in Music Modal Header */}
            {activeWidget === "music" && <EqualizerBars isPlaying={audioPlayer.isPlaying} />}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close window"
              className="flex h-7 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/30 text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/85 hover:text-white active:scale-95"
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

        {/* Scrollable Modal Body */}
        <div className="aero-scroll overflow-y-auto p-5 text-sm font-light text-sky-950">
          {/* === ABOUT ME === */}
          {activeWidget === "about" && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[10px] border border-white/75 bg-gradient-to-br from-white/55 via-sky-50/45 to-emerald-50/40 shadow-sm">
                  <svg viewBox="0 0 40 40" fill="none" className="h-10 w-10 text-sky-600/70">
                    <circle
                      cx="20"
                      cy="15"
                      r="6.5"
                      fill="currentColor"
                      fillOpacity="0.22"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M9.5 32C11.2 26.8 15.1 24 20 24C24.9 24 28.8 26.8 30.5 32"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="space-y-1">
                  <p className="text-base font-bold text-sky-950">SUGARFREEHOUSE</p>
                  <p className="text-xs text-sky-900/75">off-grid archive</p>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${
                      ownerPresence.online
                        ? "border-emerald-200/80 bg-emerald-50/60 text-emerald-700"
                        : "border-slate-200/80 bg-white/50 text-slate-500"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        ownerPresence.online ? "bg-emerald-500" : "bg-slate-400"
                      }`}
                    />
                    {ownerPresence.online
                      ? `Online · ${ownerPresence.country ?? "Kr"}`
                      : "Offline"}
                  </span>
                </div>
              </div>
              <div className="rounded-[10px] border border-white/65 bg-white/28 p-3.5 text-xs leading-relaxed text-sky-950/85">
                <p>Welcome to SUGARFREEHOUSE — sweet on the surface, crisp in the source code.</p>
                <p className="mt-1.5">
                  Archived dreams, half-baked thoughts, and shiny things. Zero sugar, 100% whimsy.
                </p>
              </div>
            </div>
          )}

          {/* === CALENDAR · WEATHER (Arrow Switcher Inside Modal) === */}
          {activeWidget === "weather" && (
            <div className="space-y-3.5">
              {/* Top Arrow Switcher Header — only show the opposite view's button */}
              <div className="grid grid-cols-3 items-center rounded-[10px] border border-white/65 bg-white/25 px-2.5 py-2">
                <div className="flex justify-start">
                  {cwTab === "weather" && (
                    <button
                      type="button"
                      onClick={() => setCwTab("calendar")}
                      aria-label="View Calendar"
                      className="animate-fade-soft flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/40 px-2.5 text-xs font-semibold text-sky-950 transition-all hover:bg-white/70 active:scale-95"
                    >
                      <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                        <path
                          d="M10 3.5L5.5 8L10 12.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>Calendar</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-center gap-2">
                  <span className="whitespace-nowrap text-xs font-bold text-sky-950">
                    {cwTab === "calendar" ? "Calendar" : "Live Weather"}
                  </span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span
                      className={`h-1.5 rounded-full transition-all duration-[520ms] ${
                        cwTab === "calendar" ? "w-4 bg-emerald-500" : "w-1.5 bg-sky-900/25"
                      }`}
                    />
                    <span
                      className={`h-1.5 rounded-full transition-all duration-[520ms] ${
                        cwTab === "weather" ? "w-4 bg-sky-500" : "w-1.5 bg-sky-900/25"
                      }`}
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  {cwTab === "calendar" && (
                    <button
                      type="button"
                      onClick={() => setCwTab("weather")}
                      aria-label="View Weather"
                      className="animate-fade-soft flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/40 px-2.5 text-xs font-semibold text-sky-950 transition-all hover:bg-white/70 active:scale-95"
                    >
                      <span>Weather</span>
                      <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                        <path
                          d="M6 3.5L10.5 8L6 12.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              {/* Smooth Sliding + Height-Interpolated Calendar <-> Weather Viewport */}
              <div
                ref={cwViewportRef}
                className="overflow-hidden transition-[height] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <div
                  className={`flex w-[200%] items-start transition-transform duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    cwTab === "calendar" ? "translate-x-0" : "-translate-x-1/2"
                  }`}
                >
                  {/* 1) Calendar + Per-Date Event Scheduler */}
                  <div
                    ref={calendarPanelRef}
                    aria-hidden={cwTab !== "calendar"}
                    inert={cwTab !== "calendar"}
                    className={`w-1/2 shrink-0 space-y-3 transition-opacity duration-[380ms] ${
                      cwTab === "calendar" ? "opacity-100" : "pointer-events-none opacity-0"
                    }`}
                  >
                  {/* Monthly Grid */}
                  <div className="rounded-[10px] border border-white/65 bg-white/28 p-3.5">
                    <div className="mb-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setCalMonthOffset((m) => m - 1)}
                        aria-label="Previous month"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/65 bg-white/30 text-sky-950 hover:bg-white/60"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCalMonthOffset(0);
                          setSelectedDateKey(todayKey);
                        }}
                        title="Jump to today"
                        className="cursor-pointer font-display text-lg font-normal tracking-wide text-sky-950 hover:text-sky-700"
                      >
                        {MONTHS_FULL[displayMonth]} {displayYear}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalMonthOffset((m) => m + 1)}
                        aria-label="Next month"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/65 bg-white/30 text-sky-950 hover:bg-white/60"
                      >
                        ›
                      </button>
                    </div>

                    {/* Weekday Headers */}
                    <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold">
                      {WEEKDAY_HEADERS.map((wd, idx) => (
                        <span
                          key={wd}
                          className={
                            idx === 0
                              ? "text-rose-500/80"
                              : idx === 6
                                ? "text-sky-600/85"
                                : "text-sky-900/60"
                          }
                        >
                          {wd}
                        </span>
                      ))}
                    </div>

                    {/* Clickable Day Cells */}
                    <div className="grid grid-cols-7 gap-1 text-center text-xs">
                      {calendarCells.map((dayNum, idx) => {
                        if (dayNum === null) {
                          return <div key={`empty-${idx}`} className="h-9" />;
                        }

                        const cellKey = toDateKey(displayYear, displayMonth, dayNum);
                        const isTodayCell = cellKey === todayKey;
                        const isSelectedCell = cellKey === selectedDateKey;
                        const hasEvents = getVisibleEventsForDate(cellKey).length > 0;
                        const dayOfWeek = idx % 7;

                        return (
                          <button
                            key={cellKey}
                            type="button"
                            onClick={() => setSelectedDateKey(cellKey)}
                            aria-label={`Select ${formatReadableDateKey(cellKey)}`}
                            aria-pressed={isSelectedCell}
                            className={`relative flex h-9 cursor-pointer flex-col items-center justify-center rounded-lg font-mono text-xs transition-all ${
                              isSelectedCell
                                ? "border border-white/95 bg-white/65 font-bold text-sky-950 shadow-[0_2px_10px_rgba(14,165,233,0.16)] ring-1 ring-sky-400/70"
                                : isTodayCell
                                  ? "border border-white/80 bg-gradient-to-b from-lime-200/85 to-emerald-300/75 font-bold text-emerald-950"
                                  : dayOfWeek === 0
                                    ? "text-rose-600/85 hover:bg-white/40"
                                    : dayOfWeek === 6
                                      ? "text-sky-700/85 hover:bg-white/40"
                                      : "text-sky-950/85 hover:bg-white/40"
                            }`}
                          >
                            <span className="leading-none">{dayNum}</span>
                            {/* Tiny luminous dot when events exist on this date */}
                            <span
                              className={`mt-1 h-1 w-1 rounded-full transition-opacity ${
                                hasEvents
                                  ? isTodayCell
                                    ? "bg-emerald-700 opacity-100"
                                    : "bg-sky-500 opacity-100"
                                  : "opacity-0"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Per-Date Schedule Panel */}
                  <div className="rounded-[10px] border border-white/65 bg-white/28 p-3.5">
                    <div className="mb-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-gradient-to-b from-lime-300 to-emerald-500" />
                        <span className="text-xs font-bold text-sky-950">
                          {formatReadableDateKey(selectedDateKey)}
                        </span>
                      </div>
                      <span className="rounded-md border border-white/65 bg-white/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-900/75">
                        {selectedDayEvents.length}{" "}
                        {selectedDayEvents.length === 1 ? "event" : "events"}
                      </span>
                    </div>

                    {/* Event List */}
                    {selectedDayEvents.length === 0 ? (
                      <p className="mb-3 rounded-lg border border-dashed border-white/65 bg-white/15 px-3 py-2.5 text-center text-[11px] text-sky-900/60">
                        {adminSession.isAdmin
                          ? "No schedule yet. Add a public or private event below."
                          : "No public schedule for this date."}
                      </p>
                    ) : (
                      <ul className="aero-scroll mb-3 max-h-[116px] space-y-1.5 overflow-y-auto pr-0.5">
                        {selectedDayEvents.map((evt) => {
                          const isPrivate = evt.visibility === "private";
                          return (
                            <li
                              key={evt.id}
                              className="group flex items-center justify-between gap-2 rounded-lg border border-white/65 bg-white/32 px-2.5 py-1.5 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    isPrivate ? "bg-amber-400" : "bg-sky-500"
                                  }`}
                                />
                                {evt.time && (
                                  <span className="shrink-0 font-mono text-[10px] font-semibold text-sky-800/80">
                                    {evt.time}
                                  </span>
                                )}
                                <span className="truncate font-medium text-sky-950">
                                  {evt.title}
                                </span>
                                {isPrivate && (
                                  <span className="shrink-0 rounded border border-amber-200/90 bg-amber-50/75 px-1.5 py-0.2 font-mono text-[9px] font-normal text-amber-800">
                                    Private
                                  </span>
                                )}
                              </div>
                              {adminSession.isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvent(selectedDateKey, evt.id)}
                                  aria-label={`Delete ${evt.title}`}
                                  className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-sky-900/45 transition-colors hover:bg-rose-400/80 hover:text-white"
                                >
                                  ×
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {/* Owner-Only Add Event Form (Public / Private split + 24h time input) */}
                    {adminSession.isAdmin ? (
                      <form onSubmit={handleAddEvent} className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-light text-sky-900/60">
                            Visibility
                          </span>
                          <div
                            role="group"
                            aria-label="Event visibility"
                            className="inline-flex rounded-lg border border-white/75 bg-white/30 p-0.5"
                          >
                            <button
                              type="button"
                              onClick={() => setEventVisibility("public")}
                              aria-pressed={eventVisibility === "public"}
                              className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10px] transition-all ${
                                eventVisibility === "public"
                                  ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                                  : "font-light text-sky-900/60 hover:text-sky-950"
                              }`}
                            >
                              Public
                            </button>
                            <button
                              type="button"
                              onClick={() => setEventVisibility("private")}
                              aria-pressed={eventVisibility === "private"}
                              className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10px] transition-all ${
                                eventVisibility === "private"
                                  ? "bg-amber-100/90 font-normal text-amber-950 shadow-xs"
                                  : "font-light text-sky-900/60 hover:text-sky-950"
                              }`}
                            >
                              Private
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={5}
                            value={eventTimeInput}
                            onChange={(e) => setEventTimeInput(format24hDraft(e.target.value))}
                            placeholder="14:00"
                            aria-label="Event time (01:00 to 24:00)"
                            className="h-9 w-[66px] shrink-0 rounded-lg border border-white/70 bg-white/35 px-2 text-center font-mono text-[15px] text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/60 sm:h-8 sm:text-xs"
                          />
                          <input
                            type="text"
                            maxLength={80}
                            value={eventInput}
                            onChange={(e) => setEventInput(e.target.value)}
                            placeholder={
                              eventVisibility === "private"
                                ? "Add a private event..."
                                : "Add a public event..."
                            }
                            aria-label="Event title"
                            className="h-9 min-w-0 flex-1 rounded-lg border border-white/70 bg-white/35 px-2.5 text-[15px] text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white/60 sm:h-8 sm:text-xs"
                          />
                          <button
                            type="submit"
                            className="aero-aqua-btn flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg px-3 text-xs font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.97] sm:h-8"
                          >
                            <span className="relative z-10">Add</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <p className="text-center font-mono text-[10px] font-light text-sky-900/50">
                        Public schedule · Owner sign-in required to add or view private events
                      </p>
                    )}
                  </div>
                  </div>

                  {/* 2) Live Seoul Weather Panel */}
                  <div
                    ref={weatherPanelRef}
                    aria-hidden={cwTab !== "weather"}
                    inert={cwTab !== "weather"}
                    className={`w-1/2 shrink-0 space-y-3 transition-opacity duration-[380ms] ${
                      cwTab === "weather" ? "opacity-100" : "pointer-events-none opacity-0"
                    }`}
                  >
                    <div className="flex items-center justify-between rounded-[10px] border border-white/70 bg-white/30 p-4">
                      <div>
                        <p className="text-xs font-semibold text-sky-800/80">{todayFullLabel}</p>
                        <p className="mt-1 font-display text-4xl font-normal text-sky-950">
                          {weatherLoading
                            ? "Loading..."
                            : weather
                              ? `${weather.temperature}°C`
                              : "--°C"}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-sky-900/75">
                          Seoul Live · {weatherMeta ? weatherMeta.label : weatherError ?? "Waiting"}
                        </p>
                      </div>
                      {weatherMeta && <WeatherIcon kind={weatherMeta.kind} className="h-14 w-14" />}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-[10px] border border-white/65 bg-white/25 p-3">
                        <p className="text-sky-900/65">Humidity</p>
                        <p className="mt-1 font-mono text-sm font-bold text-sky-950">
                          {weather ? `${weather.humidity}%` : "--%"}
                        </p>
                      </div>
                      <div className="rounded-[10px] border border-white/65 bg-white/25 p-3">
                        <p className="text-sky-900/65">Wind</p>
                        <p className="mt-1 font-mono text-sm font-bold text-sky-950">
                          {weather ? `${weather.windSpeed} km/h` : "-- km/h"}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-sky-900/60">
                      * Live Seoul temperature and conditions powered by Open-Meteo.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* === UPDATES (Live Git / GitHub Commit Log: 5 initially + 5 per Load More) === */}
          {activeWidget === "updates" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] text-sky-900/70">
                <span>
                  Showing <strong className="font-mono text-sky-950">{visibleUpdates.length}</strong>{" "}
                  of <strong className="font-mono text-sky-950">{updates.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={onRefreshUpdates}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/65 bg-white/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-900/80 transition-colors hover:bg-white/55"
                >
                  <span>Refresh</span>
                </button>
              </div>

              {updatesLoading ? (
                <div className="space-y-2">
                  <div className="h-16 w-full animate-pulse rounded-[10px] bg-white/35" />
                  <div className="h-16 w-full animate-pulse rounded-[10px] bg-white/30" />
                </div>
              ) : visibleUpdates.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-white/65 bg-white/15 px-3 py-5 text-center text-xs text-sky-900/60">
                  No real updates found yet.
                </p>
              ) : (
                <div
                  ref={updatesListRef}
                  className={`aero-scroll space-y-2 overflow-y-auto pr-1 transition-[max-height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    visibleUpdatesCount > 5 ? "max-h-[420px]" : "max-h-[340px]"
                  }`}
                >
                  {visibleUpdates.map((entry, idx) => {
                    const isNewlyLoaded = lastBatchStartIndex > 0 && idx >= lastBatchStartIndex;
                    return (
                      <div
                        key={entry.id}
                        style={
                          isNewlyLoaded
                            ? { animationDelay: `${Math.min(idx - lastBatchStartIndex, 8) * 35}ms` }
                            : undefined
                        }
                        className={`rounded-[10px] border border-white/65 bg-white/26 p-3 text-xs ${
                          isNewlyLoaded ? "animate-update-in" : ""
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-light text-sky-800">
                              {entry.dateTime}
                            </span>
                            <span className="font-mono text-[10px] font-light text-sky-900/45">
                              #{entry.hash}
                            </span>
                          </div>
                          <span className="rounded-md border border-emerald-200/70 bg-emerald-50/70 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            {entry.tag}
                          </span>
                        </div>
                        <p className="font-semibold text-sky-950">{entry.summary}</p>
                        {entry.detail && (
                          <p className="mt-0.5 whitespace-pre-line leading-relaxed text-sky-900/75">
                            {entry.detail}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {updates.length > 5 && (
                <div className="h-10">
                  {remainingUpdates > 0 ? (
                    <button
                      type="button"
                      onClick={handleLoadMoreUpdates}
                      className="flex h-full w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-white/75 bg-white/32 text-xs font-bold text-sky-950 transition-all hover:bg-white/55 active:scale-[0.99]"
                    >
                      <span>Load more (+{nextLoadBatch})</span>
                      <span className="font-mono text-[11px] font-medium text-sky-800/70">
                        · {remainingUpdates} left
                      </span>
                    </button>
                  ) : (
                    <div className="animate-fade-soft flex h-full w-full items-center justify-center rounded-[10px] border border-white/55 bg-white/18 font-mono text-[11px] font-light text-sky-900/60">
                      All {updates.length} updates shown
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* === GUESTBOOK === */}
          {activeWidget === "guestbook" && (
            <div className="space-y-3.5">
              {/* Mini Apple Header */}
              <div className="flex items-center justify-between gap-3 rounded-[10px] border border-white/65 bg-white/26 px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Image
                    src="/images/guestbook-apple-blue.png"
                    alt="Blue Glass Apple"
                    width={36}
                    height={48}
                    className="h-10 w-auto shrink-0 object-contain drop-shadow-sm"
                  />
                  <div>
                    <p className="text-xs font-bold text-sky-950">Leave a note</p>
                    <p className="text-[11px] text-sky-900/70">
                      Say hello to SUGARFREEHOUSE
                    </p>
                  </div>
                </div>
                <span className="rounded-md border border-white/65 bg-white/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-900/75">
                  {guestbookEntries.length}{" "}
                  {guestbookEntries.length === 1 ? "note" : "notes"}
                </span>
              </div>

              {/* Compose Form */}
              <form
                onSubmit={handleAddGuestbookEntry}
                className="space-y-2 rounded-[10px] border border-white/65 bg-white/25 p-3"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={24}
                    value={guestAuthorInput}
                    onChange={(e) => setGuestAuthorInput(e.target.value)}
                    placeholder="Name"
                    aria-label="Your name"
                    className="h-9 w-[108px] shrink-0 rounded-lg border border-white/70 bg-white/35 px-2.5 text-[15px] text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white/60 sm:h-8 sm:text-xs"
                  />
                  <input
                    type="text"
                    maxLength={160}
                    value={guestMessageInput}
                    onChange={(e) => setGuestMessageInput(e.target.value)}
                    placeholder="Write a message..."
                    aria-label="Guestbook message"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-white/70 bg-white/35 px-2.5 text-[15px] text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white/60 sm:h-8 sm:text-xs"
                  />
                  <button
                    type="submit"
                    className="aero-aqua-btn flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg px-3 text-xs font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.97] sm:h-8"
                  >
                    <span className="relative z-10">Post</span>
                  </button>
                </div>
              </form>

              {/* Notes List with Replies */}
              {guestbookEntries.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-white/65 bg-white/15 px-3 py-5 text-center text-xs text-sky-900/60">
                  No notes yet. Be the first to say hello!
                </p>
              ) : (
                <div className="aero-scroll max-h-[265px] space-y-2.5 overflow-y-auto pr-1">
                  {guestbookEntries.map((entry) => {
                    const isReplying = replyingToId === entry.id;
                    return (
                      <div
                        key={entry.id}
                        className="rounded-[10px] border border-white/65 bg-white/26 p-3 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            <span className="font-bold text-sky-950">{entry.author}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-sky-900/60">
                              {entry.date}
                            </span>
                            {adminSession.isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteGuestbookEntry(entry.id)}
                                aria-label={`Delete note by ${entry.author}`}
                                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-sky-900/40 transition-colors hover:bg-rose-400/80 hover:text-white"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="leading-relaxed text-sky-950/85">{entry.message}</p>

                        {/* Reply Action Bar */}
                        <div className="mt-2 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingToId(isReplying ? null : entry.id);
                              setReplyMessageInput("");
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/60 bg-white/28 px-2 py-0.5 text-[10px] font-semibold text-sky-900/80 transition-colors hover:bg-white/55 hover:text-sky-950"
                          >
                            <span>{isReplying ? "Cancel" : "Reply"}</span>
                            {entry.replies.length > 0 && !isReplying && (
                              <span className="font-mono text-sky-700">
                                ({entry.replies.length})
                              </span>
                            )}
                          </button>
                        </div>

                        {/* Nested Replies */}
                        {entry.replies.length > 0 && (
                          <div className="mt-2.5 space-y-1.5 border-l-2 border-white/70 pl-2.5">
                            {entry.replies.map((reply) => (
                              <div
                                key={reply.id}
                                className="rounded-lg border border-white/55 bg-white/24 px-2.5 py-2"
                              >
                                <div className="mb-0.5 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono text-[10px] text-sky-700/75">↳</span>
                                    <span className="text-[11px] font-bold text-sky-950">
                                      {reply.author}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span className="font-mono text-[9px] text-sky-900/55">
                                      {reply.date}
                                    </span>
                                    {adminSession.isAdmin && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteGuestbookReply(entry.id, reply.id)
                                        }
                                        aria-label={`Delete reply by ${reply.author}`}
                                        className="flex h-4 w-4 cursor-pointer items-center justify-center rounded text-sky-900/40 transition-colors hover:bg-rose-400/80 hover:text-white"
                                      >
                                        ×
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <p className="text-[11px] leading-relaxed text-sky-950/85">
                                  {reply.message}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Inline Reply Form */}
                        {isReplying && (
                          <form
                            onSubmit={(e) => handleAddGuestbookReply(e, entry.id)}
                            className="mt-2.5 flex items-center gap-1.5 border-l-2 border-sky-300/80 pl-2.5"
                          >
                            <input
                              type="text"
                              maxLength={24}
                              value={replyAuthorInput}
                              onChange={(e) => setReplyAuthorInput(e.target.value)}
                              placeholder="Name"
                              aria-label="Reply author name"
                              className="h-8 w-[84px] shrink-0 rounded-lg border border-white/70 bg-white/40 px-2 text-[14px] text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white/65 sm:h-7 sm:text-[11px]"
                            />
                            <input
                              type="text"
                              maxLength={140}
                              value={replyMessageInput}
                              onChange={(e) => setReplyMessageInput(e.target.value)}
                              placeholder="Write a reply..."
                              aria-label="Reply message"
                              className="h-8 min-w-0 flex-1 rounded-lg border border-white/70 bg-white/40 px-2 text-[14px] text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-400 focus:bg-white/65 sm:h-7 sm:text-[11px]"
                            />
                            <button
                              type="submit"
                              className="aero-aqua-btn flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg px-2.5 text-[11px] font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.97] sm:h-7"
                            >
                              <span className="relative z-10">Send</span>
                            </button>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* === ADMIN LOGIN SKELETON (Ready for Supabase Auth) === */}
          {activeWidget === "admin" && (
            <div className="space-y-4">
              {adminSession.isAdmin ? (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3 rounded-[10px] border border-emerald-200/80 bg-emerald-50/45 px-4 py-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <p className="text-xs font-medium text-emerald-900">Owner Mode Active</p>
                      </div>
                      <p className="mt-1 truncate font-mono text-xs font-light text-sky-950/85">
                        {adminSession.adminId}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-white/75 bg-white/45 px-2 py-0.5 font-mono text-[10px] font-light text-emerald-800">
                      UNLOCKED
                    </span>
                  </div>

                  <div className="space-y-1.5 rounded-[10px] border border-white/65 bg-white/25 p-3.5 text-xs">
                    <p className="font-medium text-sky-950/85">Owner Permissions</p>
                    <ul className="space-y-1 font-light text-sky-900/75">
                      <li>· Add &amp; edit archives (Cinema, Reading, Dining)</li>
                      <li>· Manage public/private calendar schedules &amp; guestbook moderation</li>
                      <li>· Public visitors remain read-only + guestbook comments</li>
                    </ul>
                  </div>

                  {/* Local Data Backup / Restore (JSON) — prevents localStorage loss before DB migration */}
                  <div className="space-y-2 rounded-[10px] border border-white/65 bg-white/25 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-sky-950/85">Local Data Backup</p>
                      <span className="font-mono text-[9px] font-light text-sky-900/55">
                        JSON · v1
                      </span>
                    </div>
                    <p className="text-[11px] font-light text-sky-900/68">
                      Export or safely merge archive logs, tags, calendar &amp; guestbook JSON
                      without overwriting existing items.
                    </p>
                    <input
                      ref={backupFileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportBackup}
                      className="hidden"
                    />
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={handleExportBackup}
                        className="flex h-8 cursor-pointer items-center justify-center rounded-lg border border-white/80 bg-white/48 font-mono text-[11px] font-normal text-sky-950 transition-all hover:bg-white/75 active:scale-[0.99]"
                      >
                        Export JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => backupFileInputRef.current?.click()}
                        className="flex h-8 cursor-pointer items-center justify-center rounded-lg border border-white/70 bg-white/28 font-mono text-[11px] font-light text-sky-950 transition-all hover:bg-white/58 active:scale-[0.99]"
                      >
                        Import JSON
                      </button>
                    </div>
                    {cloudEnabled && (
                      <button
                        type="button"
                        disabled={cloudSyncBusy}
                        onClick={() => void handleSyncLocalToCloud()}
                        className="mt-1 flex h-8 w-full cursor-pointer items-center justify-center rounded-lg border border-sky-300/80 bg-sky-50/70 font-mono text-[11px] font-normal text-sky-950 transition-all hover:bg-white/90 disabled:opacity-60"
                      >
                        {cloudSyncBusy ? "Syncing to Supabase..." : "↑ Upload Local Records to Supabase"}
                      </button>
                    )}
                    {backupNotice && (
                      <p
                        className={`rounded-md border px-2.5 py-1 font-mono text-[10px] ${
                          backupNotice.kind === "ok"
                            ? "border-emerald-200/80 bg-emerald-50/70 text-emerald-800"
                            : "border-rose-200/80 bg-rose-50/70 text-rose-700"
                        }`}
                      >
                        {backupNotice.text}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      void adminSession.signOut();
                      setLoginIdInput("");
                      setLoginPasswordInput("");
                    }}
                    className="flex w-full cursor-pointer items-center justify-center rounded-[10px] border border-white/75 bg-white/35 py-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-rose-400/80 hover:text-white active:scale-[0.99]"
                  >
                    Sign out &amp; Lock
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAdminSubmit} className="space-y-3.5">
                  <div className="flex items-center gap-3 rounded-[10px] border border-white/65 bg-white/26 px-3.5 py-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-white/75 bg-white/40 text-sky-700">
                      <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
                        <rect
                          x="4"
                          y="9"
                          width="12"
                          height="8"
                          rx="2"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M6.8 9V6.6C6.8 4.8 8.2 3.4 10 3.4C11.8 3.4 13.2 4.8 13.2 6.6V9"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                        <circle cx="10" cy="13" r="1.2" fill="currentColor" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-sky-950">Owner Access</p>
                      <p className="text-[11px] font-light text-sky-900/70">
                        Sign in to add or edit archive content.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor="admin-id-input"
                        className="block font-mono text-[10px] font-light tracking-wider text-sky-900/70 uppercase"
                      >
                        ID / Email
                      </label>
                      <input
                        id="admin-id-input"
                        type="text"
                        autoComplete="username"
                        value={loginIdInput}
                        onChange={(e) => {
                          setLoginIdInput(e.target.value);
                          setLoginError(null);
                        }}
                        placeholder="sugarfree"
                        className="h-9 w-full rounded-lg border border-white/70 bg-white/35 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/60 sm:h-9 sm:text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="admin-password-input"
                        className="block font-mono text-[10px] font-light tracking-wider text-sky-900/70 uppercase"
                      >
                        Password
                      </label>
                      <input
                        id="admin-password-input"
                        type="password"
                        autoComplete="current-password"
                        value={loginPasswordInput}
                        onChange={(e) => {
                          setLoginPasswordInput(e.target.value);
                          setLoginError(null);
                        }}
                        placeholder="••••••••"
                        className="h-9 w-full rounded-lg border border-white/70 bg-white/35 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/60 sm:h-9 sm:text-xs"
                      />
                    </div>
                  </div>

                  {loginError && (
                    <p className="rounded-lg border border-rose-200/80 bg-rose-50/60 px-2.5 py-1.5 text-[11px] text-rose-700">
                      {loginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="aero-aqua-btn flex h-9 w-full cursor-pointer items-center justify-center rounded-[10px] text-xs font-medium tracking-wide text-white transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
                  >
                    <span className="relative z-10">{loginBusy ? "Signing in..." : "Sign in"}</span>
                  </button>

                  <p className="text-center font-mono text-[10px] font-light text-sky-900/55">
                    {adminSession.isCloudAuth
                      ? "Supabase Auth · RLS Protected"
                      : "Local Preview Mode · Configure .env.local for Supabase"}
                  </p>
                </form>
              )}
            </div>
          )}

          {/* === MUSIC (Real MP3 Player Skeleton: public/audio/*.mp3) === */}
          {activeWidget === "music" && (
            <div className="space-y-4">
              {/* Now Playing Deck */}
              <div className="space-y-3 rounded-[10px] border border-white/70 bg-white/28 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-sky-950">
                      {audioPlayer.currentTrack.title}
                    </p>
                    <p className="truncate text-xs text-sky-900/70">
                      {audioPlayer.currentTrack.artist} · Track{" "}
                      {String(audioPlayer.currentIndex + 1).padStart(2, "0")}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-white/65 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                    {audioPlayer.isPlaying ? "PLAYING" : "PAUSED"}
                  </span>
                </div>

                {/* Seekable Progress Bar */}
                <div className="space-y-1">
                  <input
                    type="range"
                    min={0}
                    max={audioPlayer.duration > 0 ? audioPlayer.duration : 100}
                    step={0.1}
                    value={audioPlayer.duration > 0 ? audioPlayer.currentTime : 0}
                    disabled={audioPlayer.duration <= 0}
                    onChange={(e) => audioPlayer.seek(Number(e.target.value))}
                    aria-label="Seek track position"
                    className="h-1.5 w-full cursor-pointer accent-sky-500 disabled:cursor-default disabled:opacity-50"
                  />
                  <div className="flex items-center justify-between font-mono text-[10px] text-sky-900/65">
                    <span>{formatAudioTime(audioPlayer.currentTime)}</span>
                    <span>
                      {audioPlayer.duration > 0
                        ? formatAudioTime(audioPlayer.duration)
                        : audioPlayer.currentTrack.durationLabel}
                    </span>
                  </div>
                </div>

                {/* Transport Controls + Volume */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={audioPlayer.prevTrack}
                      aria-label="Previous track"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/70 bg-white/35 text-sky-950 transition-all hover:bg-white/65 active:scale-95"
                    >
                      <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                        <rect x="4" y="4.5" width="2.2" height="11" rx="0.8" />
                        <path d="M15.4 5.3C15.4 4.7 14.75 4.35 14.25 4.68L7.6 9.18C7.16 9.48 7.16 10.12 7.6 10.42L14.25 14.92C14.75 15.25 15.4 14.9 15.4 14.3V5.3Z" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={audioPlayer.togglePlay}
                      className="aero-aqua-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] text-white transition-transform hover:scale-105 active:scale-95"
                      aria-label={audioPlayer.isPlaying ? "Pause" : "Play"}
                    >
                      {audioPlayer.isPlaying ? (
                        <svg viewBox="0 0 20 20" fill="currentColor" className="relative z-10 h-5 w-5">
                          <rect x="5.5" y="4.5" width="3.2" height="11" rx="1.2" />
                          <rect x="11.3" y="4.5" width="3.2" height="11" rx="1.2" />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="relative z-10 ml-0.5 h-5 w-5"
                        >
                          <path d="M6.2 4.8C6.2 4.1 6.95 3.68 7.55 4.04L15.4 8.74C15.98 9.09 15.98 9.91 15.4 10.26L7.55 14.96C6.95 15.32 6.2 14.9 6.2 14.2V4.8Z" />
                        </svg>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={audioPlayer.nextTrack}
                      aria-label="Next track"
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/70 bg-white/35 text-sky-950 transition-all hover:bg-white/65 active:scale-95"
                    >
                      <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                        <rect x="13.8" y="4.5" width="2.2" height="11" rx="0.8" />
                        <path d="M4.6 5.3C4.6 4.7 5.25 4.35 5.75 4.68L12.4 9.18C12.84 9.48 12.84 10.12 12.4 10.42L5.75 14.92C5.25 15.25 4.6 14.9 4.6 14.3V5.3Z" />
                      </svg>
                    </button>
                  </div>

                  {/* Volume Control */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={audioPlayer.toggleMute}
                      aria-label={audioPlayer.isMuted ? "Unmute" : "Mute"}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/65 bg-white/30 text-sky-950/80 hover:bg-white/60"
                    >
                      {audioPlayer.isMuted || audioPlayer.volume === 0 ? (
                        <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5">
                          <path
                            d="M4 8H7L11 4.5V15.5L7 12H4V8Z"
                            fill="currentColor"
                          />
                          <path
                            d="M14 8L17.5 11.5M17.5 8L14 11.5"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                          />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5">
                          <path
                            d="M4 8H7L11 4.5V15.5L7 12H4V8Z"
                            fill="currentColor"
                          />
                          <path
                            d="M13.5 7.2C14.7 8.4 14.7 11.6 13.5 12.8"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                          />
                        </svg>
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={audioPlayer.isMuted ? 0 : audioPlayer.volume}
                      onChange={(e) => audioPlayer.setVolume(Number(e.target.value))}
                      aria-label="Volume"
                      className="h-1.5 w-20 cursor-pointer accent-emerald-500"
                    />
                  </div>
                </div>

                {/* Friendly Missing-MP3 Hint */}
                {audioPlayer.audioNotice && (
                  <p className="rounded-lg border border-sky-200/80 bg-white/45 px-2.5 py-1.5 font-mono text-[10px] text-sky-900/80">
                    {audioPlayer.audioNotice}
                  </p>
                )}
              </div>

              {/* Clickable MP3 Tracklist */}
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-sky-900/70">Playlist (MP3)</p>
                  <span className="font-mono text-[10px] text-sky-900/55">public/audio/</span>
                </div>
                {audioPlayer.tracks.map((track, idx) => {
                  const isActive = idx === audioPlayer.currentIndex;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => audioPlayer.selectTrack(idx, true)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                        isActive
                          ? "border-white/85 bg-white/50 font-semibold text-sky-950"
                          : "border-white/55 bg-white/20 text-sky-900/80 hover:bg-white/38"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            isActive
                              ? audioPlayer.isPlaying
                                ? "bg-emerald-500"
                                : "bg-sky-500"
                              : "bg-sky-900/20"
                          }`}
                        />
                        <span className="truncate">
                          {String(idx + 1).padStart(2, "0")}. {track.title}
                        </span>
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] text-sky-800/70">
                        {track.durationLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
