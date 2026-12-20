export type FoodStatus = "visited" | "want";

export type FoodCategory = "cafe" | "meal" | "dessert" | "drink" | "snack";

export type FoodSortBy = "date-desc" | "date-asc" | "rating-desc" | "rating-asc";

export interface FoodEntry {
  id: string;
  status: FoodStatus;
  /** Menu item or spot title (only required field) */
  title: string;
  /** Restaurant, cafe name, or "Home" */
  place: string;
  /** Neighborhood / city (e.g. "Seongsu, Seoul", "Shibuya, Tokyo") */
  location: string;
  category: FoodCategory;
  /** Categorization year */
  year: number;
  /** ISO date YYYY-MM-DD */
  date: string;
  /** Optional rating 0.5 ~ 5.0 in 0.5 steps */
  rating: number | null;
  /** Optional map link (Naver Map / Google Maps / KakaoMap) */
  mapUrl?: string;
  /** Optional photo URL or compressed data URL (object-contain) */
  photoUrl?: string;
  /** Tasting notes / short or long-form memo */
  note: string;
  /** Mood / flavor tags (preset + permanent custom tags) */
  tags: string[];
  /** Number of visits (1 = first visit, 2+ = revisit badge; 0 for want-to-try) */
  visitCount: number;
  isFavorite: boolean;
  createdAt: number;
}

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  cafe: "Cafe",
  meal: "Meal",
  dessert: "Dessert",
  drink: "Drink",
  snack: "Snack",
};

export const FOOD_CATEGORIES: FoodCategory[] = ["cafe", "meal", "dessert", "drink", "snack"];

export const PRESET_FOOD_TAGS = [
  "coffee",
  "matcha",
  "bakery",
  "pasta",
  "brunch",
  "sweet",
  "spicy",
  "late night",
  "solo",
  "seasonal",
] as const;

export const INITIAL_FOODS: FoodEntry[] = [
  {
    id: "food-seed-1",
    status: "visited",
    title: "Iced Matcha Cream Latte & Salt Bread",
    place: "Glasshouse Roasters",
    location: "Seongsu, Seoul",
    category: "cafe",
    year: 2026,
    date: "2026-12-15",
    rating: 5.0,
    mapUrl: "https://map.naver.com/",
    note: "Crisp butter crust on the salt bread while still warm, paired with unsweetened ceremonial matcha foam. Sunlight through the tall glass corner window made the whole afternoon feel weightless.",
    tags: ["matcha", "bakery", "solo"],
    visitCount: 3,
    isFavorite: true,
    createdAt: 1797300000000,
  },
  {
    id: "food-seed-2",
    status: "visited",
    title: "Lemon Butter Vongole Pasta",
    place: "Atelier Pasta Bar",
    location: "Hannam, Seoul",
    category: "meal",
    year: 2026,
    date: "2026-11-24",
    rating: 4.5,
    mapUrl: "https://maps.google.com/",
    note: "Bright lemon zest over al dente linguine with plenty of garlic oil and fresh clams. Clean finish without feeling heavy.",
    tags: ["pasta", "brunch"],
    visitCount: 2,
    isFavorite: true,
    createdAt: 1795400000000,
  },
  {
    id: "food-seed-3",
    status: "visited",
    title: "Melon Soda Float",
    place: "Kissaten Midori",
    location: "Shimokitazawa, Tokyo",
    category: "drink",
    year: 2026,
    date: "2026-08-19",
    rating: 4.5,
    note: "Emerald green soda glowing under retro glass lamps with a scoop of vanilla bean ice cream and a maraschino cherry on top. Peak Y2K summer nostalgia.",
    tags: ["sweet", "seasonal", "solo"],
    visitCount: 1,
    isFavorite: true,
    createdAt: 1787100000000,
  },
  {
    id: "food-seed-4",
    status: "visited",
    title: "Earl Grey Basque Cheesecake",
    place: "Mint Room Bakehouse",
    location: "Yeonnam, Seoul",
    category: "dessert",
    year: 2025,
    date: "2025-11-08",
    rating: 4.0,
    note: "Soft custard center with delicate bergamot aroma. Best eaten cold with a clean iced americano.",
    tags: ["coffee", "sweet", "bakery"],
    visitCount: 1,
    isFavorite: false,
    createdAt: 1762560000000,
  },
  {
    id: "food-seed-5",
    status: "visited",
    title: "Midnight Yuzu Shio Ramen",
    place: "Noodle Counter 02",
    location: "Euljiro, Seoul",
    category: "meal",
    year: 2025,
    date: "2025-02-14",
    rating: 4.5,
    note: "Clear golden broth with sharp yuzu peel aroma after a freezing night walk.",
    tags: ["late night", "solo"],
    visitCount: 2,
    isFavorite: false,
    createdAt: 1739491200000,
  },
  {
    id: "food-seed-6",
    status: "want",
    title: "Pistachio Gelato & Brioche",
    place: "Gelateria Azzurro",
    location: "Seochon, Seoul",
    category: "dessert",
    year: 2026,
    date: "2026-12-12",
    rating: null,
    mapUrl: "https://map.naver.com/",
    note: "Saved for a sunny weekend walk — supposed to have roasted Sicilian pistachio and sea-salt milk flavors.",
    tags: ["sweet", "seasonal"],
    visitCount: 0,
    isFavorite: true,
    createdAt: 1797000000000,
  },
  {
    id: "food-seed-7",
    status: "want",
    title: "Hand-drip Geisha Coffee",
    place: "Kissa Glass",
    location: "Nakameguro, Tokyo",
    category: "cafe",
    year: 2026,
    date: "2026-11-03",
    rating: null,
    mapUrl: "https://maps.google.com/",
    note: "Quiet canal-side counter cafe on the next Tokyo trip list.",
    tags: ["coffee", "solo"],
    visitCount: 0,
    isFavorite: false,
    createdAt: 1793600000000,
  },
];

export function formatFoodDate(isoDate: string): string {
  if (!isoDate) return "----.--.--";
  return isoDate.replaceAll("-", ".");
}

export function formatFoodRating(rating: number | null): string {
  if (rating === null || !Number.isFinite(rating)) return "—";
  return rating.toFixed(1);
}

/**
 * Validates that a map URL uses http:// or https:// before rendering an external link.
 */
export function getSafeMapHref(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
