export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  /** Path inside public/ (e.g. "/audio/track-01.mp3") */
  src: string;
  /** Fallback label shown until real MP3 metadata loads */
  durationLabel: string;
}

/**
 * Drop your .mp3 files into `public/audio/` and list them below.
 * Both the desktop Music widget and the Music popup modal read directly from this array.
 */
export const PLAYLIST: TrackItem[] = [
  {
    id: "super-shy",
    title: "Super Shy",
    artist: "NewJeans",
    src: "/audio/super-shy.mp3",
    durationLabel: "02:35",
  },
  {
    id: "cinderella",
    title: "シンデレラ",
    artist: "相対性理論",
    src: "/audio/cinderella.mp3",
    durationLabel: "03:19",
  },
  {
    id: "telepathy",
    title: "テレパしい",
    artist: "あいみょん",
    src: "/audio/telepathy.mp3",
    durationLabel: "04:18",
  },
  {
    id: "shoujo-rei",
    title: "少女レイ",
    artist: "みきとP",
    src: "/audio/shoujo-rei.mp3",
    durationLabel: "04:51",
  },
  {
    id: "hey-hi",
    title: "Hey Hi",
    artist: "KiiiKiii",
    src: "/audio/hey-hi.mp3",
    durationLabel: "02:51",
  },
  {
    id: "watashi-no-koi-wa-hotchkiss",
    title: "わたしの恋はホッチキス",
    artist: "放課後ティータイム",
    src: "/audio/watashi-no-koi-wa-hotchkiss.mp3",
    durationLabel: "04:24",
  },
];
