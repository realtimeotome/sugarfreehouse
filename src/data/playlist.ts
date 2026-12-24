export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  /** Public R2 URL (when R2 is configured) or fallback path inside public/audio/ */
  src: string;
  /** Fallback label shown until real MP3 metadata loads */
  durationLabel: string;
}

const R2_PUBLIC_BASE = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");

function audioSrc(filename: string): string {
  if (R2_PUBLIC_BASE) {
    return `${R2_PUBLIC_BASE}/audio/${filename}`;
  }
  return `/audio/${filename}`;
}

/**
 * Both the desktop Music widget, the Music popup modal, and the ZINE iPod player read from here.
 * When NEXT_PUBLIC_R2_PUBLIC_URL is set, tracks stream directly from Cloudflare R2 ($0 egress).
 */
export const PLAYLIST: TrackItem[] = [
  {
    id: "super-shy",
    title: "Super Shy",
    artist: "NewJeans",
    src: audioSrc("super-shy.mp3"),
    durationLabel: "02:35",
  },
  {
    id: "cinderella",
    title: "シンデレラ",
    artist: "相対性理論",
    src: audioSrc("cinderella.mp3"),
    durationLabel: "03:19",
  },
  {
    id: "telepathy",
    title: "テレパしい",
    artist: "あいみょん",
    src: audioSrc("telepathy.mp3"),
    durationLabel: "04:18",
  },
  {
    id: "shoujo-rei",
    title: "少女レイ",
    artist: "みきとP",
    src: audioSrc("shoujo-rei.mp3"),
    durationLabel: "04:51",
  },
  {
    id: "hey-hi",
    title: "Hey Hi",
    artist: "KiiiKiii",
    src: audioSrc("hey-hi.mp3"),
    durationLabel: "02:51",
  },
  {
    id: "watashi-no-koi-wa-hotchkiss",
    title: "わたしの恋はホッチキス",
    artist: "放課後ティータイム",
    src: audioSrc("watashi-no-koi-wa-hotchkiss.mp3"),
    durationLabel: "04:24",
  },
];
