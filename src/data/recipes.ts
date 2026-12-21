export type RecipeStatus = "cooked" | "want";

export type RecipeCategory = "meal" | "drink" | "dessert" | "quick" | "light";

export type RecipeSortBy = "date-desc" | "date-asc" | "cooked-desc" | "time-asc";

export interface RecipeEntry {
  id: string;
  status: RecipeStatus;
  /** Dish or drink title (only required field) */
  title: string;
  category: RecipeCategory;
  /** Optional preparation/cooking time in minutes */
  prepMinutes: number | null;
  /** Optional yield / portion text (e.g. "1 serving", "2 cups") */
  servings: string;
  /** Line-by-line ingredient checklist */
  ingredients: string[];
  /** Numbered step-by-step instructions */
  steps: string[];
  /** Owner's personal tweak / sugar-free note */
  twist: string;
  /** Optional external reference link (YouTube, blog, etc.) */
  sourceUrl?: string;
  /** Optional finished dish photo (object-contain) */
  photoUrl?: string;
  /** Preset + permanent custom tags */
  tags: string[];
  /** Number of times cooked (0 for want-to-cook, 1+ for cooked) */
  cookedCount: number;
  /** ISO date YYYY-MM-DD */
  date: string;
  isFavorite: boolean;
  createdAt: number;
}

export const RECIPE_CATEGORY_LABELS: Record<RecipeCategory, string> = {
  meal: "Meal",
  drink: "Drink",
  dessert: "Dessert",
  quick: "Quick",
  light: "Light",
};

export const RECIPE_CATEGORIES: RecipeCategory[] = ["meal", "drink", "dessert", "quick", "light"];

export const PRESET_RECIPE_TAGS = [
  "sugarfree",
  "10-min",
  "air fryer",
  "home cafe",
  "late night",
  "solo",
  "one pan",
  "no bake",
] as const;

export const INITIAL_RECIPES: RecipeEntry[] = [
  {
    id: "recipe-seed-1",
    status: "cooked",
    title: "Iced Sparkling Matcha Tonic",
    category: "drink",
    prepMinutes: 5,
    servings: "1 tall glass",
    ingredients: [
      "Ceremonial matcha powder 2g",
      "Warm water (75°C) 30ml",
      "Zero-sugar tonic water or sparkling water 160ml",
      "Clear ice cubes, plenty",
      "Fresh yuzu or lemon peel (optional)",
    ],
    steps: [
      "Sift the matcha powder into a small bowl and whisk briskly with 30ml warm water until smooth and frothy.",
      "Fill a tall clear glass to the rim with ice cubes and gently pour in chilled sparkling water.",
      "Slowly float the whisked matcha over the top so clean emerald layers form.",
      "Finish with a quick twist of lemon or yuzu peel over the glass before serving.",
    ],
    twist: "Zero syrup needed — using extra-cold sparkling water keeps the bitterness crisp and refreshing.",
    sourceUrl: "https://www.youtube.com/",
    tags: ["sugarfree", "home cafe", "10-min", "solo"],
    cookedCount: 6,
    date: "2026-12-18",
    isFavorite: true,
    createdAt: 1797550000000,
  },
  {
    id: "recipe-seed-2",
    status: "cooked",
    title: "Soft-Boiled Egg & Lemon Ricotta Toast",
    category: "light",
    prepMinutes: 12,
    servings: "1 plate",
    ingredients: [
      "Sourdough or salt bread, 1 thick slice",
      "Cold eggs 2",
      "Ricotta or plain Greek yogurt 2 tbsp",
      "Olive oil 1 tsp",
      "Flaky sea salt & cracked black pepper",
      "Pinch of lemon zest",
    ],
    steps: [
      "Bring a small pot of water to a gentle boil, lower the eggs in carefully, and cook for exactly 6 minutes 30 seconds.",
      "Transfer eggs straight into an ice water bath for 2 minutes so they peel cleanly with a jammy yolk.",
      "Toast the bread until crisp on the edges and spread a generous layer of ricotta across the warm surface.",
      "Halve the soft-boiled eggs on top, drizzle olive oil, and finish with sea salt, black pepper, and lemon zest.",
    ],
    twist: "6m 30s straight from the fridge gives the exact custard-like yolk texture every time.",
    tags: ["solo", "10-min"],
    cookedCount: 4,
    date: "2026-12-10",
    isFavorite: true,
    createdAt: 1796860000000,
  },
  {
    id: "recipe-seed-3",
    status: "cooked",
    title: "10-Min Garlic Butter Shio Pasta",
    category: "quick",
    prepMinutes: 10,
    servings: "1 serving",
    ingredients: [
      "Spaghettini or capellini 90g",
      "Unsalted butter 15g",
      "Garlic 3 cloves, thinly sliced",
      "Olive oil 1 tbsp",
      "Pinch of sea salt & white pepper",
      "Pasta cooking water 4 tbsp",
    ],
    steps: [
      "Boil pasta in lightly salted water 1 minute shy of package instructions.",
      "Warm olive oil over low heat and slowly fry sliced garlic until pale golden and fragrant.",
      "Turn heat to low, add butter and 4 tbsp pasta water, swirling until a glossy emulsion forms.",
      "Toss in the drained pasta vigorously for 40 seconds until coated, then season with sea salt and white pepper.",
    ],
    twist: "Add half a teaspoon of yuzu kosho or lemon juice right off the heat for a cleaner finish.",
    tags: ["10-min", "one pan", "late night", "solo"],
    cookedCount: 5,
    date: "2026-11-28",
    isFavorite: true,
    createdAt: 1795820000000,
  },
  {
    id: "recipe-seed-4",
    status: "cooked",
    title: "Cold-Brew Earl Grey Milk Tea",
    category: "drink",
    prepMinutes: 5,
    servings: "2 cups",
    ingredients: [
      "Earl Grey loose leaf or 2 tea bags",
      "Cold milk 350ml",
      "Allulose liquid 1 tbsp (optional)",
      "Ice cubes",
    ],
    steps: [
      "Place Earl Grey tea bags into a clean glass bottle and pour in cold milk.",
      "Seal and steep overnight in the refrigerator (8–12 hours) without squeezing the bags.",
      "Strain over ice and stir in a touch of allulose only if you want light sweetness.",
    ],
    twist: "Cold-steeping directly in milk keeps the bergamot perfume bright with zero astringency.",
    tags: ["sugarfree", "home cafe", "no bake"],
    cookedCount: 3,
    date: "2026-11-15",
    isFavorite: false,
    createdAt: 1794700000000,
  },
  {
    id: "recipe-seed-5",
    status: "want",
    title: "Kissaten Firm Custard Pudding (Purin)",
    category: "dessert",
    prepMinutes: 35,
    servings: "3 ramekins",
    ingredients: [
      "Whole eggs 2 + 1 egg yolk",
      "Milk 250ml",
      "Allulose or sugar 40g",
      "Vanilla bean paste 1/2 tsp",
      "Caramel: sugar 30g + water 1 tbsp + hot water 1 tbsp",
    ],
    steps: [
      "Simmer caramel sugar and water until deep amber, add hot water carefully, and pour into ramekins.",
      "Warm milk with vanilla (do not boil), then whisk gently into eggs and sweetener without creating bubbles.",
      "Strain twice through a fine sieve into ramekins and steam over very low heat for 18–20 minutes.",
      "Chill thoroughly for at least 4 hours before unmolding onto a cold plate.",
    ],
    twist: "Try making the custard base with allulose first, keeping real sugar only for the dark caramel top.",
    sourceUrl: "https://www.youtube.com/",
    tags: ["no bake"],
    cookedCount: 0,
    date: "2026-12-20",
    isFavorite: true,
    createdAt: 1797720000000,
  },
  {
    id: "recipe-seed-6",
    status: "want",
    title: "Air-Fryer Crispy Tofu & Sesame Bowl",
    category: "meal",
    prepMinutes: 20,
    servings: "1 bowl",
    ingredients: [
      "Firm tofu 200g, pressed & cubed",
      "Cornstarch 1 tbsp",
      "Olive oil spray",
      "Soy sauce 1 tbsp + rice vinegar 1 tsp + sesame oil 1 tsp",
      "Warm rice & sliced cucumber",
    ],
    steps: [
      "Pat tofu dry, toss gently with cornstarch and a light mist of olive oil.",
      "Air-fry at 190°C for 14 minutes, shaking halfway until golden and crisp.",
      "Serve over warm rice with cucumber and drizzle the sesame-soy dressing right before eating.",
    ],
    twist: "Save for busy weeknights — zero oil splatter on the stove.",
    tags: ["air fryer", "solo"],
    cookedCount: 0,
    date: "2026-12-14",
    isFavorite: false,
    createdAt: 1797200000000,
  },
];

export function formatRecipeDate(isoDate: string): string {
  if (!isoDate) return "----.--.--";
  return isoDate.replaceAll("-", ".");
}

export function formatPrepMinutes(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) return "—";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Validates that an external recipe source URL uses http:// or https://.
 */
export function getSafeSourceHref(rawUrl?: string): string | null {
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
