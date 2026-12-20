export type BookStatus = "finished" | "reading" | "to-read";

export type BookFormat = "paper" | "ebook" | "audio" | "library";

export type BookSortBy = "date-desc" | "date-asc" | "rating-desc" | "rating-asc";

export type SpineTone =
  | "ice"
  | "mint"
  | "aqua"
  | "pearl"
  | "sky"
  | "mist"
  | "dew"
  | "lilac"
  | "blush"
  | "cloud";

export interface BookEntry {
  id: string;
  status: BookStatus;
  title: string;
  author: string;
  publisher: string;
  /** Page count (used to calculate realistic spine width in Shelf mode; optional) */
  pages: number | null;
  format: BookFormat;
  /** Categorization year (finished/started/added year) */
  year: number;
  /** ISO date YYYY-MM-DD */
  date: string;
  /** Rating 0.5 ~ 5.0 in 0.5 steps (optional; null when unrated) */
  rating: number | null;
  /** Optional cover image URL or compressed data URL (object-contain, detail view only) */
  coverUrl?: string;
  /** Highlighted / favorite sentence from the book */
  quote: string;
  /** Long-form reading notes / review */
  review: string;
  /** Genre / mood tags (preset + permanent custom tags) */
  tags: string[];
  /** Number of times read (1 = first read, 2+ = reread badge; 0 for reading/to-read) */
  readCount: number;
  isFavorite: boolean;
  spineTone: SpineTone;
  createdAt: number;
}

export const BOOK_FORMAT_LABELS: Record<BookFormat, string> = {
  paper: "Paper",
  ebook: "e-Book",
  audio: "Audio",
  library: "Library Loan",
};

export const BOOK_FORMAT_SHORT: Record<BookFormat, string> = {
  paper: "Paper",
  ebook: "e-Book",
  audio: "Audio",
  library: "Library",
};

export const PRESET_BOOK_TAGS = [
  "novel",
  "essay",
  "philosophy",
  "poetry",
  "sci-fi",
  "art",
  "classic",
  "quiet",
  "winter",
  "y2k",
] as const;

export const SPINE_TONES: SpineTone[] = [
  "ice",
  "mint",
  "aqua",
  "pearl",
  "sky",
  "mist",
  "dew",
  "lilac",
  "blush",
  "cloud",
];

/**
 * Picks a cohesive Aero glass spine tone automatically, avoiding the most recent 2 books' tones
 * so adjacent spines on the shelf always feel varied and balanced.
 */
export function pickSmartSpineTone(existingBooks: BookEntry[]): SpineTone {
  const recentTones = new Set(existingBooks.slice(0, 2).map((b) => b.spineTone));
  const pool = SPINE_TONES.filter((t) => !recentTones.has(t));
  const candidates = pool.length > 0 ? pool : SPINE_TONES;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export const INITIAL_BOOKS: BookEntry[] = [
  {
    id: "book-seed-1",
    status: "reading",
    title: "The Memory Police",
    author: "Yoko Ogawa",
    publisher: "Pantheon Books",
    pages: 288,
    format: "paper",
    year: 2026,
    date: "2026-12-16",
    rating: null,
    quote:
      "Even when things vanish from the island, the quiet outline they leave behind still lingers in the air.",
    review:
      "Reading a chapter each night before sleep. The way snow settles over the island feels uncannily calm — eerie and comforting at the same time.",
    tags: ["novel", "quiet", "winter"],
    readCount: 0,
    isFavorite: true,
    spineTone: "ice",
    createdAt: 1797400000000,
  },
  {
    id: "book-seed-2",
    status: "finished",
    title: "Kitchen",
    author: "Banana Yoshimoto",
    publisher: "Grove Press",
    pages: 160,
    format: "paper",
    year: 2026,
    date: "2026-11-19",
    rating: 5.0,
    quote: "The place I like best in this world is the kitchen.",
    review:
      "Slim enough to finish in a single rainy afternoon, yet it feels like a warm refrigerator hum at 2 a.m. Grief, katsudon delivered across town, and the strange relief of sleeping on a sofa near clean dishes.\n\nA book that always resets my breathing whenever life feels too loud.",
    tags: ["novel", "quiet", "y2k"],
    readCount: 2,
    isFavorite: true,
    spineTone: "mint",
    createdAt: 1795000000000,
  },
  {
    id: "book-seed-3",
    status: "finished",
    title: "Invisible Cities",
    author: "Italo Calvino",
    publisher: "Harcourt",
    pages: 176,
    format: "library",
    year: 2026,
    date: "2026-08-04",
    rating: 4.5,
    quote:
      "Cities, like dreams, are made of desires and fears, even if the thread of their discourse is secret.",
    review:
      "Borrowed from the neighborhood library and ended up copying half the chapters into my notebook. Each imaginary city reads like an architectural daydream — glass domes, thin bridges, reflections on still water.",
    tags: ["classic", "art", "philosophy"],
    readCount: 1,
    isFavorite: true,
    spineTone: "aqua",
    createdAt: 1785800000000,
  },
  {
    id: "book-seed-4",
    status: "finished",
    title: "Norwegian Wood",
    author: "Haruki Murakami",
    publisher: "Vintage International",
    pages: 386,
    format: "ebook",
    year: 2025,
    date: "2025-10-22",
    rating: 4.0,
    quote: "Don't feel sorry for yourself. Only assholes do that.",
    review:
      "Autumn walks, record stores, and long handwritten letters from a mountain sanatorium. Some passages feel dated now, yet the atmosphere of late-60s Tokyo rain stays vivid.",
    tags: ["novel", "classic"],
    readCount: 1,
    isFavorite: false,
    spineTone: "sky",
    createdAt: 1761091200000,
  },
  {
    id: "book-seed-5",
    status: "finished",
    title: "The Poetics of Space",
    author: "Gaston Bachelard",
    publisher: "Beacon Press",
    pages: 296,
    format: "paper",
    year: 2025,
    date: "2025-05-11",
    rating: 4.5,
    quote: "The house shelters daydreaming, the house protects the dreamer.",
    review:
      "Read slowly while sketching ideas for SUGARFREEHOUSE. Turning corners, staircases, drawers, and sunlit windows into emotional metaphors gave me so many ideas for our 3D beach villa.",
    tags: ["philosophy", "art", "essay"],
    readCount: 2,
    isFavorite: true,
    spineTone: "pearl",
    createdAt: 1746921600000,
  },
  {
    id: "book-seed-6",
    status: "finished",
    title: "The Left Hand of Darkness",
    author: "Ursula K. Le Guin",
    publisher: "Ace Books",
    pages: 336,
    format: "audio",
    year: 2024,
    date: "2024-12-08",
    rating: 5.0,
    quote: "Light is the left hand of darkness and darkness the right hand of light.",
    review:
      "Listened on winter evening walks. Crossing the Gobrin Ice felt impossibly vast and serene.",
    tags: ["sci-fi", "winter", "classic"],
    readCount: 1,
    isFavorite: false,
    spineTone: "lilac",
    createdAt: 1733616000000,
  },
  {
    id: "book-seed-7",
    status: "to-read",
    title: "Convenience Store Woman",
    author: "Sayaka Murata",
    publisher: "Grove Press",
    pages: 176,
    format: "library",
    year: 2026,
    date: "2026-12-05",
    rating: null,
    quote: "",
    review: "On hold at the local library — curious about its crisp, fluorescent-lit tone.",
    tags: ["novel", "quiet"],
    readCount: 0,
    isFavorite: false,
    spineTone: "dew",
    createdAt: 1796400000000,
  },
  {
    id: "book-seed-8",
    status: "to-read",
    title: "In Praise of Shadows",
    author: "Junichiro Tanizaki",
    publisher: "Leete's Island Books",
    pages: 64,
    format: "paper",
    year: 2026,
    date: "2026-11-12",
    rating: null,
    quote: "",
    review: "Tiny pocket essay on lacquer, paper screens, and soft reflected light.",
    tags: ["essay", "art"],
    readCount: 0,
    isFavorite: true,
    spineTone: "blush",
    createdAt: 1794500000000,
  },
];

export function formatBookDate(isoDate: string): string {
  if (!isoDate) return "----.--.--";
  return isoDate.replaceAll("-", ".");
}

export function formatBookRating(rating: number | null): string {
  if (rating === null || !Number.isFinite(rating)) return "—";
  return rating.toFixed(1);
}

/**
 * Computes book spine width (px) proportionally from page count so thin poetry/essays
 * look slender (~32px) and thick novels (~500p+) feel substantial (~68px) on the glass shelf.
 */
export function getSpineWidthPx(pages: number | null): number {
  if (!pages || !Number.isFinite(pages) || pages <= 0) return 44;
  const clamped = Math.min(720, Math.max(60, pages));
  // Maps 60p -> 32px, 300p -> 48px, 720p -> 72px
  return Math.round(30 + ((clamped - 60) / 660) * 42);
}

/**
 * Computes subtle book spine height (px) for natural shelf silhouette variation.
 */
export function getSpineHeightPx(book: BookEntry): number {
  let hash = 0;
  for (let i = 0; i < book.id.length; i += 1) {
    hash = (hash * 31 + book.id.charCodeAt(i)) % 1000;
  }
  const base = book.pages && book.pages < 130 ? 176 : book.pages && book.pages > 350 ? 206 : 190;
  const variance = (hash % 18) - 8;
  return base + variance;
}
