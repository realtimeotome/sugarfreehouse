"use client";

import { useCallback, useEffect, useState } from "react";
import {
  buildInitialRoutineLogs,
  buildInitialRoutineTodos,
  INITIAL_ROUTINES,
  PRESET_ROUTINE_CATEGORIES,
  ROUTINE_SLOTS,
  type ConditionMood,
  type RoutineItem,
  type RoutineLogsMap,
  type RoutineSlot,
  type RoutineTodo,
  type RoutineVisibility,
} from "@/data/routines";
import {
  generateRecordId,
  reportStorageWarning,
  safeLocalStorageSet,
} from "@/lib/localStorageSafety";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const ROUTINES_KEY = "sugarfreehouse_routines_v1";
const ROUTINE_LOGS_KEY = "sugarfreehouse_routine_logs_v1";
const ROUTINE_TODOS_KEY = "sugarfreehouse_routine_todos_v1";
const ROUTINE_CUSTOM_CATS_KEY = "sugarfreehouse_routine_custom_categories_v1";

const VALID_SLOTS = new Set<RoutineSlot>(ROUTINE_SLOTS);
const PRESET_CAT_SET = new Set<string>(PRESET_ROUTINE_CATEGORIES);
const VALID_MOODS = new Set<ConditionMood>(["glow", "clear", "dry", "tired"]);

function loadInitialRoutines(): RoutineItem[] {
  if (typeof window === "undefined") return INITIAL_ROUTINES;
  try {
    const raw = window.localStorage.getItem(ROUTINES_KEY);
    if (!raw) return INITIAL_ROUTINES;
    const parsed = JSON.parse(raw) as Partial<RoutineItem>[];
    if (!Array.isArray(parsed)) return INITIAL_ROUTINES;

    return parsed
      .map((item, idx) => ({
        id: String(item.id ?? `routine-${idx}-${Date.now()}`),
        title: String(item.title ?? "Untitled Routine"),
        note: String(item.note ?? ""),
        slot: VALID_SLOTS.has(item.slot as RoutineSlot) ? (item.slot as RoutineSlot) : "daily",
        category: String(item.category ?? "etc").trim().toLowerCase() || "etc",
        daysOfWeek: Array.isArray(item.daysOfWeek)
          ? Array.from(
              new Set(
                item.daysOfWeek
                  .map((d) => Number(d))
                  .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
              ),
            )
          : [0, 1, 2, 3, 4, 5, 6],
        timerMinutes:
          typeof item.timerMinutes === "number" &&
          Number.isFinite(item.timerMinutes) &&
          item.timerMinutes > 0
            ? Math.min(180, Math.round(item.timerMinutes))
            : null,
        visibility: (item.visibility === "public" ? "public" : "private") as RoutineVisibility,
        order: typeof item.order === "number" && Number.isFinite(item.order) ? item.order : idx,
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now() - idx * 1000,
      }))
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  } catch {
    return INITIAL_ROUTINES;
  }
}

function loadInitialLogs(): RoutineLogsMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ROUTINE_LOGS_KEY);
    if (!raw) return buildInitialRoutineLogs();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return buildInitialRoutineLogs();
    }

    const clean: RoutineLogsMap = {};
    for (const [dateKey, val] of Object.entries(parsed)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !val || typeof val !== "object") continue;
      const obj = val as Record<string, unknown>;
      const completedIds = Array.isArray(obj.completedIds)
        ? obj.completedIds.map(String).filter(Boolean)
        : [];
      const skippedIds = Array.isArray(obj.skippedIds)
        ? obj.skippedIds.map(String).filter(Boolean)
        : [];
      let condition: RoutineLogsMap[string]["condition"];
      if (obj.condition && typeof obj.condition === "object") {
        const c = obj.condition as Record<string, unknown>;
        const mood = VALID_MOODS.has(c.mood as ConditionMood)
          ? (c.mood as ConditionMood)
          : null;
        condition = {
          mood,
          memo: String(c.memo ?? ""),
          visibility: c.visibility === "public" ? "public" : "private",
        };
      }
      clean[dateKey] = { completedIds, skippedIds, condition };
    }
    return clean;
  } catch {
    return buildInitialRoutineLogs();
  }
}

function loadInitialTodos(): RoutineTodo[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ROUTINE_TODOS_KEY);
    if (!raw) return buildInitialRoutineTodos();
    const parsed = JSON.parse(raw) as Partial<RoutineTodo>[];
    if (!Array.isArray(parsed)) return buildInitialRoutineTodos();

    return parsed.map((t, idx) => ({
      id: String(t.id ?? `todo-${idx}-${Date.now()}`),
      title: String(t.title ?? "Untitled Task"),
      targetDate:
        typeof t.targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.targetDate)
          ? t.targetDate
          : buildInitialRoutineTodos()[0].targetDate,
      completed: Boolean(t.completed),
      category: String(t.category ?? "etc").trim().toLowerCase() || "etc",
      visibility: (t.visibility === "public" ? "public" : "private") as RoutineVisibility,
      createdAt:
        typeof t.createdAt === "number" && Number.isFinite(t.createdAt)
          ? t.createdAt
          : Date.now() - idx * 1000,
    }));
  } catch {
    return buildInitialRoutineTodos();
  }
}

function loadInitialCustomCategories(routines: RoutineItem[], todos: RoutineTodo[]): string[] {
  const set = new Set<string>();
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(ROUTINE_CUSTOM_CATS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const clean = String(item).trim().toLowerCase();
            if (clean && !PRESET_CAT_SET.has(clean)) set.add(clean);
          }
        }
      }
    } catch {
      // Ignore read errors
    }
  }
  for (const r of routines) {
    if (r.category && !PRESET_CAT_SET.has(r.category)) set.add(r.category);
  }
  for (const t of todos) {
    if (t.category && !PRESET_CAT_SET.has(t.category)) set.add(t.category);
  }
  return Array.from(set);
}

export type RoutineDraftInput = Omit<RoutineItem, "id" | "order" | "createdAt">;

export interface RoutineArchiveController {
  routines: RoutineItem[];
  logs: RoutineLogsMap;
  todos: RoutineTodo[];
  customCategories: string[];
  addCustomCategory: (raw: string) => string | null;
  addRoutine: (draft: RoutineDraftInput) => RoutineItem;
  updateRoutine: (id: string, patch: Partial<RoutineDraftInput>) => void;
  deleteRoutine: (id: string) => void;
  moveRoutineOrder: (id: string, direction: "up" | "down") => void;
  toggleRoutineComplete: (dateIso: string, routineId: string) => void;
  toggleRoutineSkip: (dateIso: string, routineId: string) => void;
  saveDayCondition: (
    dateIso: string,
    mood: ConditionMood | null,
    memo: string,
    visibility: RoutineVisibility,
  ) => void;
  addTodo: (input: {
    title: string;
    targetDate: string;
    category: string;
    visibility: RoutineVisibility;
  }) => RoutineTodo;
  toggleTodoComplete: (todoId: string) => void;
  rescheduleTodo: (todoId: string, nextDateIso: string) => void;
  toggleTodoVisibility: (todoId: string) => void;
  deleteTodo: (todoId: string) => void;
}

/**
 * Local Daily Routine & To-Do Archive persisted to localStorage with rollback-on-quota safety.
 * Ready to migrate to Supabase `routines`, `routine_logs`, and `routine_todos` tables in Stage 4a.
 */
export function useRoutineArchive(): RoutineArchiveController {
  const [routines, setRoutines] = useState<RoutineItem[]>(() => loadInitialRoutines());
  const [logs, setLogs] = useState<RoutineLogsMap>(() => loadInitialLogs());
  const [todos, setTodos] = useState<RoutineTodo[]>(() => loadInitialTodos());
  const [customCategories, setCustomCategories] = useState<string[]>(() =>
    loadInitialCustomCategories(routines, todos),
  );

  const cloudEnabled = isSupabaseConfigured();

  const persistCustomCats = useCallback((next: string[]): boolean => {
    return safeLocalStorageSet(ROUTINE_CUSTOM_CATS_KEY, JSON.stringify(next));
  }, []);

  const syncRoutineEntity = useCallback(
    async (entity: "routine" | "todo" | "log", data: unknown) => {
      if (!cloudEnabled) return;
      try {
        const res = await fetch("/api/archives/routines", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entity, data }),
        });
        if (!res.ok) {
          reportStorageWarning(`Could not save routine ${entity} to Supabase. Check your Owner login.`);
        }
      } catch {
        reportStorageWarning(`Network error saving routine ${entity} to Supabase.`);
      }
    },
    [cloudEnabled],
  );

  const deleteRoutineEntity = useCallback(
    async (entity: "routine" | "todo", id: string) => {
      if (!cloudEnabled) return;
      try {
        const res = await fetch("/api/archives/routines", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entity, id }),
        });
        if (!res.ok) {
          reportStorageWarning(`Could not delete routine ${entity} from Supabase.`);
        }
      } catch {
        reportStorageWarning(`Network error deleting routine ${entity} from Supabase.`);
      }
    },
    [cloudEnabled],
  );

  // Hydrate Routines, Todos, and Daily Logs from Supabase on mount & auth change
  useEffect(() => {
    if (!cloudEnabled) return;
    let active = true;

    const load = async () => {
      try {
        const res = await fetch("/api/archives/routines", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          configured?: boolean;
          routines?: RoutineItem[];
          todos?: RoutineTodo[];
          logs?: RoutineLogsMap;
        };
        if (!active || !json.configured) return;
        if (Array.isArray(json.routines)) setRoutines(json.routines);
        if (Array.isArray(json.todos)) setTodos(json.todos);
        if (json.logs && typeof json.logs === "object") setLogs(json.logs);
      } catch {
        // Keep current state on network error
      }
    };

    const initialTimer = window.setTimeout(() => {
      void load();
    }, 0);
    const onAuthChanged = () => {
      void load();
    };
    window.addEventListener("sfh-auth-changed", onAuthChanged);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.removeEventListener("sfh-auth-changed", onAuthChanged);
    };
  }, [cloudEnabled]);

  const addCustomCategory = useCallback(
    (raw: string): string | null => {
      const clean = raw.trim().toLowerCase().slice(0, 24);
      if (!clean) return null;
      if (!PRESET_CAT_SET.has(clean)) {
        setCustomCategories((prev) => {
          if (prev.includes(clean)) return prev;
          const next = [...prev, clean];
          return persistCustomCats(next) ? next : prev;
        });
      }
      return clean;
    },
    [persistCustomCats],
  );

  const addRoutine = useCallback(
    (draft: RoutineDraftInput): RoutineItem => {
      const cleanCat = draft.category.trim().toLowerCase() || "etc";
      if (!PRESET_CAT_SET.has(cleanCat)) {
        setCustomCategories((prev) => {
          if (prev.includes(cleanCat)) return prev;
          const next = [...prev, cleanCat];
          return persistCustomCats(next) ? next : prev;
        });
      }

      const entry: RoutineItem = {
        ...draft,
        category: cleanCat,
        id: generateRecordId(),
        order: Date.now(),
        createdAt: Date.now(),
      };
      setRoutines((prev) => {
        const next = [...prev, { ...entry, order: prev.length }];
        return cloudEnabled || safeLocalStorageSet(ROUTINES_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncRoutineEntity("routine", entry);
      return entry;
    },
    [cloudEnabled, persistCustomCats, syncRoutineEntity],
  );

  const updateRoutine = useCallback(
    (id: string, patch: Partial<RoutineDraftInput>) => {
      if (patch.category) {
        const cleanCat = patch.category.trim().toLowerCase();
        if (cleanCat && !PRESET_CAT_SET.has(cleanCat)) {
          setCustomCategories((prev) => {
            if (prev.includes(cleanCat)) return prev;
            const next = [...prev, cleanCat];
            return persistCustomCats(next) ? next : prev;
          });
        }
      }
      setRoutines((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, ...patch } : r));
        const updated = next.find((r) => r.id === id);
        if (updated) void syncRoutineEntity("routine", updated);
        return cloudEnabled || safeLocalStorageSet(ROUTINES_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomCats, syncRoutineEntity],
  );

  const deleteRoutine = useCallback(
    (id: string) => {
      setRoutines((prev) => {
        const next = prev
          .filter((r) => r.id !== id)
          .map((r, idx) => ({ ...r, order: idx }));
        return cloudEnabled || safeLocalStorageSet(ROUTINES_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void deleteRoutineEntity("routine", id);
    },
    [cloudEnabled, deleteRoutineEntity],
  );

  const moveRoutineOrder = useCallback((id: string, direction: "up" | "down") => {
    setRoutines((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      const reindexed = copy.map((r, i) => ({ ...r, order: i }));
      return safeLocalStorageSet(ROUTINES_KEY, JSON.stringify(reindexed)) ? reindexed : prev;
    });
  }, []);

  const toggleRoutineComplete = useCallback(
    (dateIso: string, routineId: string) => {
      setLogs((prev) => {
        const current = prev[dateIso] ?? { completedIds: [], skippedIds: [] };
        const isDone = current.completedIds.includes(routineId);
        const nextCompleted = isDone
          ? current.completedIds.filter((x) => x !== routineId)
          : [...current.completedIds, routineId];
        const nextSkipped = isDone
          ? current.skippedIds
          : current.skippedIds.filter((x) => x !== routineId);

        const nextLog = {
          ...current,
          completedIds: nextCompleted,
          skippedIds: nextSkipped,
        };
        void syncRoutineEntity("log", { dateKey: dateIso, ...nextLog });
        const next: RoutineLogsMap = { ...prev, [dateIso]: nextLog };
        return cloudEnabled || safeLocalStorageSet(ROUTINE_LOGS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncRoutineEntity],
  );

  const toggleRoutineSkip = useCallback(
    (dateIso: string, routineId: string) => {
      setLogs((prev) => {
        const current = prev[dateIso] ?? { completedIds: [], skippedIds: [] };
        const isSkipped = current.skippedIds.includes(routineId);
        const nextSkipped = isSkipped
          ? current.skippedIds.filter((x) => x !== routineId)
          : [...current.skippedIds, routineId];
        const nextCompleted = isSkipped
          ? current.completedIds
          : current.completedIds.filter((x) => x !== routineId);

        const nextLog = {
          ...current,
          completedIds: nextCompleted,
          skippedIds: nextSkipped,
        };
        void syncRoutineEntity("log", { dateKey: dateIso, ...nextLog });
        const next: RoutineLogsMap = { ...prev, [dateIso]: nextLog };
        return cloudEnabled || safeLocalStorageSet(ROUTINE_LOGS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncRoutineEntity],
  );

  const saveDayCondition = useCallback(
    (
      dateIso: string,
      mood: ConditionMood | null,
      memo: string,
      visibility: RoutineVisibility,
    ) => {
      setLogs((prev) => {
        const current = prev[dateIso] ?? { completedIds: [], skippedIds: [] };
        const cleanMemo = memo.trim();
        const nextLog = {
          ...current,
          condition:
            mood === null && !cleanMemo
              ? undefined
              : { mood, memo: cleanMemo, visibility },
        };
        void syncRoutineEntity("log", { dateKey: dateIso, ...nextLog });
        const next: RoutineLogsMap = { ...prev, [dateIso]: nextLog };
        return cloudEnabled || safeLocalStorageSet(ROUTINE_LOGS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncRoutineEntity],
  );

  const addTodo = useCallback(
    (input: {
      title: string;
      targetDate: string;
      category: string;
      visibility: RoutineVisibility;
    }): RoutineTodo => {
      const cleanCat = input.category.trim().toLowerCase() || "etc";
      if (!PRESET_CAT_SET.has(cleanCat)) {
        setCustomCategories((prev) => {
          if (prev.includes(cleanCat)) return prev;
          const next = [...prev, cleanCat];
          return persistCustomCats(next) ? next : prev;
        });
      }

      const todo: RoutineTodo = {
        id: generateRecordId(),
        title: input.title.trim(),
        targetDate: input.targetDate,
        completed: false,
        category: cleanCat,
        visibility: input.visibility,
        createdAt: Date.now(),
      };
      setTodos((prev) => {
        const next = [todo, ...prev];
        return cloudEnabled || safeLocalStorageSet(ROUTINE_TODOS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncRoutineEntity("todo", todo);
      return todo;
    },
    [cloudEnabled, persistCustomCats, syncRoutineEntity],
  );

  const toggleTodoComplete = useCallback(
    (todoId: string) => {
      setTodos((prev) => {
        const next = prev.map((t) => (t.id === todoId ? { ...t, completed: !t.completed } : t));
        const updated = next.find((t) => t.id === todoId);
        if (updated) void syncRoutineEntity("todo", updated);
        return cloudEnabled || safeLocalStorageSet(ROUTINE_TODOS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncRoutineEntity],
  );

  const rescheduleTodo = useCallback(
    (todoId: string, nextDateIso: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDateIso)) return;
      setTodos((prev) => {
        const next = prev.map((t) =>
          t.id === todoId ? { ...t, targetDate: nextDateIso, completed: false } : t,
        );
        const updated = next.find((t) => t.id === todoId);
        if (updated) void syncRoutineEntity("todo", updated);
        return cloudEnabled || safeLocalStorageSet(ROUTINE_TODOS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncRoutineEntity],
  );

  const toggleTodoVisibility = useCallback(
    (todoId: string) => {
      setTodos((prev) => {
        const next = prev.map((t) =>
          t.id === todoId
            ? {
                ...t,
                visibility: (t.visibility === "public" ? "private" : "public") as RoutineVisibility,
              }
            : t,
        );
        const updated = next.find((t) => t.id === todoId);
        if (updated) void syncRoutineEntity("todo", updated);
        return cloudEnabled || safeLocalStorageSet(ROUTINE_TODOS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncRoutineEntity],
  );

  const deleteTodo = useCallback(
    (todoId: string) => {
      setTodos((prev) => {
        const next = prev.filter((t) => t.id !== todoId);
        return cloudEnabled || safeLocalStorageSet(ROUTINE_TODOS_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void deleteRoutineEntity("todo", todoId);
    },
    [cloudEnabled, deleteRoutineEntity],
  );

  return {
    routines,
    logs,
    todos,
    customCategories,
    addCustomCategory,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    moveRoutineOrder,
    toggleRoutineComplete,
    toggleRoutineSkip,
    saveDayCondition,
    addTodo,
    toggleTodoComplete,
    rescheduleTodo,
    toggleTodoVisibility,
    deleteTodo,
  };
}
