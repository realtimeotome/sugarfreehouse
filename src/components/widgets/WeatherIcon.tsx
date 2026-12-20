"use client";

import { useId } from "react";
import type { WeatherKind } from "@/hooks/useSeoulWeather";

interface WeatherIconProps {
  kind: WeatherKind;
  className?: string;
}

export function WeatherIcon({ kind, className = "h-10 w-10" }: WeatherIconProps) {
  const uid = useId();
  const sunCoreId = `${uid}-sunCore`;
  const pcSunId = `${uid}-pcSun`;
  const pcCloudId = `${uid}-pcCloud`;
  const rainCloudId = `${uid}-rainCloud`;
  const snowCloudId = `${uid}-snowCloud`;
  const stormCloudId = `${uid}-stormCloud`;
  const cloudGradId = `${uid}-cloudGrad`;

  switch (kind) {
    case "clear":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="9.5" fill={`url(#${sunCoreId})`} />
          <circle cx="17.5" cy="17" r="4" fill="white" fillOpacity="0.55" />
          <g stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.75">
            <path d="M20 4.5V7.5" />
            <path d="M20 32.5V35.5" />
            <path d="M4.5 20H7.5" />
            <path d="M32.5 20H35.5" />
            <path d="M9.05 9.05L11.2 11.2" />
            <path d="M28.8 28.8L30.95 30.95" />
            <path d="M30.95 9.05L28.8 11.2" />
            <path d="M11.2 28.8L9.05 30.95" />
          </g>
          <defs>
            <radialGradient
              id={sunCoreId}
              cx="0"
              cy="0"
              r="1"
              gradientUnits="userSpaceOnUse"
              gradientTransform="translate(17 16) rotate(50) scale(14)"
            >
              <stop stopColor="#fef08a" />
              <stop offset="0.55" stopColor="#fde047" />
              <stop offset="1" stopColor="#38bdf8" />
            </radialGradient>
          </defs>
        </svg>
      );
    case "partly-cloudy":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="15" cy="15" r="7" fill={`url(#${pcSunId})`} />
          <path
            d="M14.5 29.5H27.8C31.2 29.5 34 26.8 34 23.5C34 20.4 31.6 17.9 28.6 17.6C27.5 14.3 24.4 12 20.8 12C16.3 12 12.6 15.6 12.6 20.1C10.1 20.6 8.2 22.8 8.2 25.4C8.2 27.7 11 29.5 14.5 29.5Z"
            fill={`url(#${pcCloudId})`}
            stroke="white"
            strokeWidth="1.2"
          />
          <defs>
            <radialGradient
              id={pcSunId}
              cx="0"
              cy="0"
              r="1"
              gradientUnits="userSpaceOnUse"
              gradientTransform="translate(13 13) rotate(45) scale(11)"
            >
              <stop stopColor="#fef9c3" />
              <stop offset="1" stopColor="#84cc16" />
            </radialGradient>
            <linearGradient
              id={pcCloudId}
              x1="20"
              y1="12"
              x2="20"
              y2="30"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#ffffff" />
              <stop offset="1" stopColor="#bae6fd" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "rain":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path
            d="M13 24.5H27.5C30.8 24.5 33.5 22 33.5 18.8C33.5 15.9 31.2 13.5 28.3 13.2C27.2 10 24.1 7.8 20.5 7.8C16 7.8 12.3 11.4 12.3 15.8C9.8 16.3 8 18.4 8 20.9C8 23.1 10.2 24.5 13 24.5Z"
            fill={`url(#${rainCloudId})`}
            stroke="white"
            strokeWidth="1.2"
          />
          <g stroke="#0ea5e9" strokeWidth="2.2" strokeLinecap="round">
            <path d="M14.5 28.5L13 33" />
            <path d="M21 28.5L19.5 34" />
            <path d="M27.5 28.5L26 33" />
          </g>
          <defs>
            <linearGradient
              id={rainCloudId}
              x1="20"
              y1="8"
              x2="20"
              y2="25"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#ffffff" />
              <stop offset="1" stopColor="#93c5fd" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "snow":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path
            d="M13 24H27.5C30.8 24 33.5 21.5 33.5 18.3C33.5 15.4 31.2 13 28.3 12.7C27.2 9.5 24.1 7.3 20.5 7.3C16 7.3 12.3 10.9 12.3 15.3C9.8 15.8 8 17.9 8 20.4C8 22.6 10.2 24 13 24Z"
            fill={`url(#${snowCloudId})`}
            stroke="white"
            strokeWidth="1.2"
          />
          <circle cx="14.5" cy="29.5" r="2" fill="#38bdf8" />
          <circle cx="21" cy="32" r="2" fill="#7dd3fc" />
          <circle cx="27" cy="29.5" r="2" fill="#38bdf8" />
          <defs>
            <linearGradient
              id={snowCloudId}
              x1="20"
              y1="8"
              x2="20"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#ffffff" />
              <stop offset="1" stopColor="#cffafe" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "storm":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path
            d="M13 24H27.5C30.8 24 33.5 21.5 33.5 18.3C33.5 15.4 31.2 13 28.3 12.7C27.2 9.5 24.1 7.3 20.5 7.3C16 7.3 12.3 10.9 12.3 15.3C9.8 15.8 8 17.9 8 20.4C8 22.6 10.2 24 13 24Z"
            fill={`url(#${stormCloudId})`}
            stroke="white"
            strokeWidth="1.2"
          />
          <path d="M21 24.5L17.5 30H21.2L19 35.5L25 28.5H21.2L23.2 24.5H21Z" fill="#84cc16" />
          <defs>
            <linearGradient
              id={stormCloudId}
              x1="20"
              y1="8"
              x2="20"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#e0f2fe" />
              <stop offset="1" stopColor="#7dd3fc" />
            </linearGradient>
          </defs>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path
            d="M12.5 27H28C31.3 27 34 24.4 34 21.2C34 18.2 31.7 15.8 28.7 15.5C27.6 12.3 24.5 10 20.8 10C16.3 10 12.6 13.6 12.6 18.1C10 18.6 8 20.7 8 23.2C8 25.4 10 27 12.5 27Z"
            fill={`url(#${cloudGradId})`}
            stroke="white"
            strokeWidth="1.3"
          />
          <defs>
            <linearGradient
              id={cloudGradId}
              x1="20"
              y1="10"
              x2="20"
              y2="27"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#ffffff" />
              <stop offset="1" stopColor="#bae6fd" />
            </linearGradient>
          </defs>
        </svg>
      );
  }
}
