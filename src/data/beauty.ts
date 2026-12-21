export type BeautyStatus = "shelf" | "empties" | "wishlist";

export type BeautyCategory = "perfume" | "skincare" | "makeup" | "body-hair" | "etc";

export type RepurchaseVerdict = "yes" | "maybe" | "no";

export type BeautySortBy = "date-desc" | "date-asc" | "rating-desc" | "brand-asc";

export interface BeautyEntry {
  id: string;
  status: BeautyStatus;
  name: string;
  brand: string;
  category: BeautyCategory;
  /** Simple free-text scent description (optional, great for perfume / body care) */
  scent: string;
  repurchase: RepurchaseVerdict | null;
  rating: number | null;
  note: string;
  sourceUrl?: string;
  photoUrl?: string;
  tags: string[];
  /** Bottles / tubes finished or repurchased */
  bottlesCount: number;
  /** YYYY-MM-DD (logged or emptied date) */
  date: string;
  isFavorite: boolean;
  createdAt: number;
}

export const BEAUTY_CATEGORIES: BeautyCategory[] = [
  "perfume",
  "skincare",
  "makeup",
  "body-hair",
  "etc",
];

export const BEAUTY_CATEGORY_LABELS: Record<BeautyCategory, string> = {
  perfume: "Perfume",
  skincare: "Skincare",
  makeup: "Makeup",
  "body-hair": "Body & Hair",
  etc: "Etc",
};

export const REPURCHASE_LABELS: Record<RepurchaseVerdict, string> = {
  yes: "Repurchase",
  maybe: "Maybe",
  no: "Pass",
};

export const PRESET_BEAUTY_TAGS = [
  "clean",
  "soap",
  "musk",
  "fresh",
  "floral",
  "woody",
  "daily",
  "summer",
  "winter",
  "holy-grail",
] as const;

export function formatBeautyDate(rawDate: string): string {
  if (!rawDate) return "";
  return rawDate.replace(/-/g, ".");
}

export function getSafeProductHref(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const INITIAL_BEAUTY_ITEMS: BeautyEntry[] = [
  {
    id: "beauty-seed-1",
    status: "shelf",
    name: "Blanche Eau de Parfum",
    brand: "Byredo",
    category: "perfume",
    scent: "Freshly laundered white linen, crisp aldehyde, sheer rose and clean skin musk",
    repurchase: "yes",
    rating: 5,
    note: "Zero sweetness, pure crisp soap air. My default scent whenever I want to feel like clear cold water in the morning.",
    tags: ["clean", "soap", "daily", "holy-grail"],
    bottlesCount: 2,
    date: "2026-12-10",
    isFavorite: true,
    createdAt: 1796800000000,
  },
  {
    id: "beauty-seed-2",
    status: "shelf",
    name: "L'Eau Papier Eau de Toilette",
    brand: "Diptyque",
    category: "perfume",
    scent: "Steamed white rice, soft mimosa, gentle blond woods and quiet musk",
    repurchase: "yes",
    rating: 4.5,
    note: "Wears close to the skin like warm paper right out of a printer. Calm, weightless, and never overpowering indoors.",
    tags: ["musk", "daily", "winter"],
    bottlesCount: 1,
    date: "2026-11-28",
    isFavorite: true,
    createdAt: 1795800000000,
  },
  {
    id: "beauty-seed-3",
    status: "shelf",
    name: "Cicaplast Baume B5+",
    brand: "La Roche-Posay",
    category: "skincare",
    scent: "Unscented, light mineral balm",
    repurchase: "yes",
    rating: 4.5,
    note: "Press a thin pea-sized layer over dry patches at night. Calms wind-chapped cheeks overnight without feeling greasy.",
    tags: ["daily", "winter", "holy-grail"],
    bottlesCount: 4,
    date: "2026-11-12",
    isFavorite: false,
    createdAt: 1794400000000,
  },
  {
    id: "beauty-seed-4",
    status: "shelf",
    name: "Glossier Balm Dotcom (Mint)",
    brand: "Glossier",
    category: "makeup",
    scent: "Cool peppermint breeze, lightly crisp",
    repurchase: "maybe",
    rating: 4,
    note: "Leaves a clear glassy sheen without sticky weight. Great desk-side tube when air conditioning dries out lips.",
    tags: ["fresh", "daily", "summer"],
    bottlesCount: 2,
    date: "2026-10-20",
    isFavorite: false,
    createdAt: 1792400000000,
  },
  {
    id: "beauty-seed-5",
    status: "empties",
    name: "Hinoki Body Wash",
    brand: "Le Labo",
    category: "body-hair",
    scent: "Rain-soaked Japanese cypress wood, subtle temple incense, clean green mist",
    repurchase: "yes",
    rating: 5,
    note: "Finished the whole bottle down to the last drop. Turns an ordinary late-night shower into a quiet wooden onsen.",
    tags: ["woody", "clean", "holy-grail"],
    bottlesCount: 2,
    date: "2026-12-01",
    isFavorite: true,
    createdAt: 1796100000000,
  },
  {
    id: "beauty-seed-6",
    status: "wishlist",
    name: "Philosykos Eau de Parfum",
    brand: "Diptyque",
    category: "perfume",
    scent: "Snapped green fig leaf, milky sap, sun-warmed fig bark",
    repurchase: null,
    rating: null,
    note: "Test on skin again next spring — loved the crisp green opening at the counter, want to check dry-down longevity.",
    tags: ["fresh", "summer", "woody"],
    bottlesCount: 0,
    date: "2026-12-16",
    isFavorite: true,
    createdAt: 1797300000000,
  },
  {
    id: "beauty-seed-7",
    status: "wishlist",
    name: "Transparent Glass Comb",
    brand: "ReFa",
    category: "etc",
    scent: "",
    repurchase: null,
    rating: null,
    note: "Clear acrylic-like travel comb that fits the vanity shelf aesthetic and reduces static.",
    tags: ["daily", "clean"],
    bottlesCount: 0,
    date: "2026-12-18",
    isFavorite: false,
    createdAt: 1797500000000,
  },
];
