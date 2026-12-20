"use client";

import type { UpdateLogItem } from "@/data/updates";

interface UpdatesWidgetProps {
  updates: UpdateLogItem[];
  loading: boolean;
  onClick: () => void;
}

export function UpdatesWidget({ updates, loading, onClick }: UpdatesWidgetProps) {
  const latestItems = updates.slice(0, 3);

  return (
    <button
      type="button"
      onClick={onClick}
      className="aero-glass aero-glass-interactive group w-full cursor-pointer rounded-[14px] p-4 text-left"
    >
      {/* Widget Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-gradient-to-b from-lime-300 to-emerald-500 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
          <span className="text-xs font-medium tracking-wide text-sky-950/85">Updates</span>
        </div>
        <span className="rounded-md border border-white/65 bg-white/25 px-2 py-0.5 font-mono text-[10px] font-light text-sky-900/75 transition-colors group-hover:bg-white/55">
          {loading ? "..." : updates.length}
        </span>
      </div>

      {/* Latest 3 Real Updates with Date + Time */}
      {loading ? (
        <div className="space-y-2">
          <div className="h-7 w-full animate-pulse rounded-lg bg-white/35" />
          <div className="h-7 w-full animate-pulse rounded-lg bg-white/30" />
        </div>
      ) : latestItems.length === 0 ? (
        <p className="rounded-lg border border-dashed border-white/60 bg-white/15 px-2.5 py-2.5 text-center text-[11px] text-sky-900/60">
          No updates logged yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {latestItems.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-2 rounded-lg border border-white/55 bg-white/20 px-2.5 py-1.5 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.68)]"
            >
              <span className="mt-0.5 shrink-0 font-mono text-[10px] font-light text-sky-700/85">
                {item.shortDateTime}
              </span>
              <span className="line-clamp-1 font-light text-sky-950/85">{item.summary}</span>
            </li>
          ))}
        </ul>
      )}
    </button>
  );
}
