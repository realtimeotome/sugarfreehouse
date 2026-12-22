export type LookbookSeason = "spring" | "summer" | "fall" | "winter";

export type LookbookVisibility = "public" | "private";

export type LookbookSortBy = "date-desc" | "date-asc";

export interface LookbookEntry {
  id: string;
  title: string;
  season: LookbookSeason;
  photoUrl: string;
  /** Line-by-line outfit breakdown (e.g. "Outer: White Nylon Jacket", "Shoes: Silver Flats") */
  wearing: string[];
  note: string;
  tags: string[];
  /** Defaults to "private" for mirror-selfie / full-body safety; toggleable to "public" anytime */
  visibility: LookbookVisibility;
  /** YYYY-MM-DD */
  date: string;
  isFavorite: boolean;
  createdAt: number;
}

export const LOOKBOOK_SEASONS: LookbookSeason[] = ["spring", "summer", "fall", "winter"];

export const LOOKBOOK_SEASON_LABELS: Record<LookbookSeason, string> = {
  spring: "Spring",
  summer: "Summer",
  fall: "Fall",
  winter: "Winter",
};

export const PRESET_LOOKBOOK_TAGS = [
  "ootd",
  "minimal",
  "y2k",
  "all-white",
  "denim",
  "cozy",
  "cafe",
  "travel",
] as const;

export function formatLookbookDate(rawDate: string): string {
  if (!rawDate) return "";
  return rawDate.replace(/-/g, ".");
}

export const INITIAL_LOOKBOOK_ENTRIES: LookbookEntry[] = [
  {
    id: "look-seed-1",
    title: "Crisp Denim & Silver Accent",
    season: "spring",
    photoUrl: "/images/cutouts/denim-jeans.webp",
    wearing: [
      "Top: Fitted White Cotton Rib Tee",
      "Bottom: Washed Sky Straight Denim",
      "Acc: Silver Heart Key Pendant",
      "Shoes: Metallic Silver Mesh Flats",
    ],
    note: "Clean blue-and-white uniform for sunny afternoon walks. Kept jewelry cool-toned silver to match the sky.",
    tags: ["ootd", "denim", "minimal"],
    visibility: "public",
    date: "2026-12-19",
    isFavorite: true,
    createdAt: 1797550000000,
  },
  {
    id: "look-seed-2",
    title: "Coastal Scooter Weekend Mood",
    season: "summer",
    photoUrl: "/images/cutouts/scooter-white.webp",
    wearing: [
      "Outer: Sheer Ice-White Windbreaker",
      "Bag: Clear Frost Mini Tote",
      "Scent: Byredo Blanche EDP",
    ],
    note: "Airy breezy layers inspired by white coastal architecture and sparkling water.",
    tags: ["all-white", "travel", "y2k"],
    visibility: "public",
    date: "2026-12-10",
    isFavorite: false,
    createdAt: 1796850000000,
  },
  {
    id: "look-seed-3",
    title: "Private Mirror Fitting Check",
    season: "winter",
    photoUrl: "/images/cutouts/vanity-mirror-classic.webp",
    wearing: [
      "Outer: Chalk Wool Coat",
      "Top: Soft Grey Cashmere Knit",
      "Bottom: Straight Blue Denim",
    ],
    note: "Sample private outfit check — new Lookbook posts default to Private and can be switched to Public with one click.",
    tags: ["ootd", "cozy"],
    visibility: "private",
    date: "2026-12-22",
    isFavorite: false,
    createdAt: 1797830000000,
  },
];
