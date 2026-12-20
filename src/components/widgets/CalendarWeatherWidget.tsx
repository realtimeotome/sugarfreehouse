"use client";

import { useSyncExternalStore } from "react";
import { describeWeatherCode } from "@/hooks/useSeoulWeather";
import type { WeatherData } from "@/types/desktop";
import { WeatherIcon } from "./WeatherIcon";

interface CalendarWeatherWidgetProps {
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  onClick: () => void;
}

const MONTHS_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function subscribeDate(callback: () => void) {
  const timer = setInterval(callback, 60_000);
  return () => clearInterval(timer);
}

function getDateKey(): string {
  const now = new Date();
  return `${MONTHS_SHORT[now.getMonth()]}-${now.getDate()}-${WEEKDAYS_SHORT[now.getDay()]}`;
}

function getServerDateKey(): string | null {
  return null;
}

export function CalendarWeatherWidget({
  weather,
  loading,
  error,
  onClick,
}: CalendarWeatherWidgetProps) {
  const dateKey = useSyncExternalStore(subscribeDate, getDateKey, getServerDateKey);
  const [month, day, weekday] = dateKey ? dateKey.split("-") : [null, null, null];

  const weatherMeta = weather ? describeWeatherCode(weather.weatherCode) : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="aero-glass aero-glass-interactive group w-full cursor-pointer rounded-[14px] p-4 text-left"
    >
      {/* Widget Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-gradient-to-b from-sky-300 to-cyan-500 shadow-[0_0_8px_rgba(14,165,233,0.6)]" />
          <span className="text-xs font-medium tracking-wide text-sky-950/85">
            Calendar · Weather
          </span>
        </div>
        <span className="rounded-md border border-white/70 bg-white/30 px-2 py-0.5 text-[10px] font-medium text-sky-900/75">
          Seoul
        </span>
      </div>

      {/* Left Mini Calendar + Right Live Seoul Weather */}
      <div className="flex items-center justify-between gap-3">
        {/* Mini Date Badge */}
        <div className="flex h-[68px] w-[68px] shrink-0 flex-col items-center justify-center rounded-[10px] border border-white/75 bg-white/32 shadow-[inset_0_1px_1px_rgba(255,255,255,0.88)]">
          <span className="font-mono text-[10px] font-light tracking-wider text-sky-700">
            {month ?? "---"}
          </span>
          <span className="font-display text-[30px] leading-none font-normal text-sky-950">
            {day ?? "--"}
          </span>
          <span className="mt-0.5 text-[10px] font-normal text-emerald-700/90">
            {weekday ?? "---"}
          </span>
        </div>

        {/* Live Seoul Weather (Open-Meteo) */}
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[10px] border border-white/65 bg-white/24 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
          {loading ? (
            <div className="w-full space-y-1.5">
              <div className="h-4 w-16 animate-pulse rounded-full bg-sky-200/70" />
              <div className="h-3 w-20 animate-pulse rounded-full bg-white/80" />
            </div>
          ) : error || !weather || !weatherMeta ? (
            <div className="text-xs text-sky-900/75">
              <p className="font-semibold">Seoul Weather</p>
              <p className="text-[11px] text-sky-800/65">{error ?? "Connecting..."}</p>
            </div>
          ) : (
            <>
              <div className="min-w-0">
                <p className="font-display text-[30px] leading-none font-normal tracking-tight text-sky-950">
                  {weather.temperature}°
                </p>
                <p className="mt-1 truncate text-xs font-light text-sky-900/80">
                  Seoul · {weatherMeta.label}
                </p>
              </div>
              <WeatherIcon kind={weatherMeta.kind} className="h-10 w-10 shrink-0" />
            </>
          )}
        </div>
      </div>
    </button>
  );
}
