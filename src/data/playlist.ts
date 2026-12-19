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
    id: "track-01",
    title: "Aqua Breeze",
    artist: "SugarFree Radio",
    src: "/audio/track-01.mp3",
    durationLabel: "02:48",
  },
  {
    id: "track-02",
    title: "Glass Morning 2006",
    artist: "SugarFree Radio",
    src: "/audio/track-02.mp3",
    durationLabel: "03:15",
  },
  {
    id: "track-03",
    title: "Mint Villa Sunset",
    artist: "SugarFree Radio",
    src: "/audio/track-03.mp3",
    durationLabel: "04:02",
  },
];
