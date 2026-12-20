export type MovieListType = "watched" | "watchlist";

export type MovieSortBy = "date-desc" | "date-asc" | "rating-desc" | "rating-asc";

export interface MovieEntry {
  id: string;
  list: MovieListType;
  title: string;
  director: string;
  /** Categorization year (watched year for Watched, or release/target year for Watchlist) */
  year: number;
  /** ISO date string YYYY-MM-DD (watched date or added date) */
  date: string;
  /** Rating 0.5 ~ 5.0 in 0.5 steps (null when unrated / watchlist) */
  rating: number | null;
  /** Optional poster image URL or compressed data URL */
  posterUrl?: string;
  /** Long-form review or watchlist note (supports multi-paragraph text) */
  review: string;
  /** Mood / atmosphere tags (preset or custom) */
  tags: string[];
  /** Number of times watched (1 = first watch, 2+ = rewatch badge; 0 for watchlist) */
  watchCount: number;
  /** Favorite / starred pick */
  isFavorite: boolean;
  /** Display order timestamp for tie-breaking */
  createdAt: number;
}

export const PRESET_MOOD_TAGS = [
  "dreamy",
  "melancholy",
  "y2k",
  "winter",
  "summer",
  "late night",
  "nostalgic",
  "quiet",
  "sci-fi",
  "comfort",
] as const;

export const INITIAL_MOVIES: MovieEntry[] = [
  {
    id: "movie-seed-1",
    list: "watched",
    title: "All About Lily Chou-Chou",
    director: "Shunji Iwai",
    year: 2026,
    date: "2026-12-14",
    rating: 5.0,
    tags: ["y2k", "melancholy", "summer"],
    watchCount: 3,
    review:
      "Green rice fields trembling under an overcast sky, Debussy drifting through a battered portable CD player, and the fragile quiet of an early-2000s BBS forum.\n\nEvery frame feels like a memory trapped inside clear glass — luminous on the surface, aching underneath. Still the clearest blueprint for Y2K melancholy I have ever seen.",
    isFavorite: true,
    createdAt: 1797200000000,
  },
  {
    id: "movie-seed-2",
    list: "watched",
    title: "Millennium Actress",
    director: "Satoshi Kon",
    year: 2026,
    date: "2026-11-02",
    rating: 4.5,
    tags: ["dreamy", "nostalgic"],
    watchCount: 1,
    review:
      "Transitions that fold decades into a single running step. Watching Chiyoko chase an unnamed silhouette across eras made me realize how much of longing is really about the motion of chasing itself.\n\nThe final line lingers long after the credits fade.",
    isFavorite: true,
    createdAt: 1793500000000,
  },
  {
    id: "movie-seed-3",
    list: "watched",
    title: "Perfect Days",
    director: "Wim Wenders",
    year: 2025,
    date: "2025-09-18",
    rating: 4.5,
    tags: ["quiet", "comfort"],
    watchCount: 1,
    review:
      "Cassettes on the dashboard, sunlight filtering through maple leaves (komorebi), a pocket paperback before sleep.\n\nA gentle reminder that repeating small rituals with care can turn ordinary days into something crystalline.",
    isFavorite: false,
    createdAt: 1758150000000,
  },
  {
    id: "movie-seed-4",
    list: "watched",
    title: "Fallen Angels",
    director: "Wong Kar-wai",
    year: 2025,
    date: "2025-04-09",
    rating: 4.0,
    tags: ["late night", "melancholy"],
    watchCount: 1,
    review:
      "Wide-angle neon streaks, late-night jukeboxes, and the strange comfort of two people orbiting the same rainy city without ever quite colliding.",
    isFavorite: false,
    createdAt: 1744150000000,
  },
  {
    id: "movie-seed-5",
    list: "watched",
    title: "Love Letter",
    director: "Shunji Iwai",
    year: 2024,
    date: "2024-12-23",
    rating: 5.0,
    tags: ["winter", "nostalgic"],
    watchCount: 2,
    review:
      "Snowlight in Otaru, library borrow cards tucked behind curtains, and a quiet winter conversation carried across time.\n\nAlways feels right to revisit in December.",
    isFavorite: true,
    createdAt: 1734912000000,
  },
  {
    id: "movie-seed-6",
    list: "watchlist",
    title: "After Yang",
    director: "Kogonada",
    year: 2026,
    date: "2026-12-10",
    rating: null,
    tags: ["sci-fi", "quiet"],
    watchCount: 0,
    review:
      "Saved for a quiet late night — soft near-future sci-fi about memory fragments and tea.",
    isFavorite: true,
    createdAt: 1796800000000,
  },
  {
    id: "movie-seed-7",
    list: "watchlist",
    title: "Chungking Express",
    director: "Wong Kar-wai",
    year: 2026,
    date: "2026-11-28",
    rating: null,
    tags: ["late night", "dreamy"],
    watchCount: 0,
    review: "Rewatch queue — pineapple cans, California Dreamin', and midnight snack counters.",
    isFavorite: false,
    createdAt: 1795800000000,
  },
  {
    id: "movie-seed-8",
    list: "watchlist",
    title: "Paprika",
    director: "Satoshi Kon",
    year: 2025,
    date: "2025-10-12",
    rating: null,
    tags: ["dreamy", "sci-fi"],
    watchCount: 0,
    review: "Want to watch right after Millennium Actress for the dream-machine aesthetic.",
    isFavorite: false,
    createdAt: 1760227200000,
  },
];

export function formatMovieDate(isoDate: string): string {
  if (!isoDate) return "----.--.--";
  return isoDate.replaceAll("-", ".");
}

export function formatRatingScore(rating: number | null): string {
  if (rating === null || !Number.isFinite(rating)) return "—";
  return rating.toFixed(1);
}
