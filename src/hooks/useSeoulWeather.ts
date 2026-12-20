"use client";

import { useEffect, useState } from "react";
import type { WeatherData } from "@/types/desktop";

const SEOUL_OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FSeoul";

export type WeatherKind = "clear" | "partly-cloudy" | "cloudy" | "fog" | "rain" | "snow" | "storm";

export function describeWeatherCode(code: number): { label: string; kind: WeatherKind } {
  if (code === 0) return { label: "Clear", kind: "clear" };
  if (code === 1 || code === 2) return { label: "Partly Cloudy", kind: "partly-cloudy" };
  if (code === 3) return { label: "Overcast", kind: "cloudy" };
  if (code === 45 || code === 48) return { label: "Foggy", kind: "fog" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: code >= 80 ? "Showers" : "Rain", kind: "rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: "Snow", kind: "snow" };
  }
  if (code >= 95) return { label: "Thunderstorm", kind: "storm" };
  return { label: "Clear", kind: "clear" };
}

export function useSeoulWeather() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchWeather(isInitial: boolean) {
      try {
        if (isInitial) {
          setLoading(true);
        }
        const res = await fetch(SEOUL_OPEN_METEO_URL, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const json = await res.json();
        const current = json?.current;

        if (!current || typeof current.temperature_2m !== "number") {
          throw new Error("Invalid weather payload");
        }

        setError(null);
        setWeather({
          temperature: Math.round(current.temperature_2m * 10) / 10,
          weatherCode: Number(current.weather_code ?? 0),
          humidity: Number(current.relative_humidity_2m ?? 0),
          windSpeed: Number(current.wind_speed_10m ?? 0),
          updatedAt: String(current.time ?? ""),
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError" && isInitial) {
          setError("Unable to load weather");
        }
      } finally {
        if (!controller.signal.aborted && isInitial) {
          setLoading(false);
        }
      }
    }

    void fetchWeather(true);

    // Refresh silently every 15 minutes without flashing the loading skeleton
    const timer = setInterval(() => {
      void fetchWeather(false);
    }, 15 * 60 * 1000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);

  return { weather, loading, error };
}
