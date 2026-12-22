export type ClosetStatus = "wishlist" | "owned";

export type ClosetCategory =
  | "outer"
  | "top"
  | "bottom"
  | "dress"
  | "shoes"
  | "bag"
  | "acc"
  | "etc";

export type ClosetVisibility = "public" | "private";

export type ClosetSortBy = "date-desc" | "date-asc" | "brand-asc";

export interface ClosetItem {
  id: string;
  status: ClosetStatus;
  name: string;
  brand: string;
  category: ClosetCategory;
  /** Flexible price text (e.g. "₩128,000", "¥14,800", "$95") */
  price: string;
  /** Optional color or size memo (e.g. "Ivory · S") */
  spec: string;
  note: string;
  sourceUrl?: string;
  photoUrl?: string;
  tags: string[];
  visibility: ClosetVisibility;
  /** YYYY-MM-DD */
  date: string;
  isFavorite: boolean;
  createdAt: number;
}

export const CLOSET_CATEGORIES: ClosetCategory[] = [
  "outer",
  "top",
  "bottom",
  "dress",
  "shoes",
  "bag",
  "acc",
  "etc",
];

export const CLOSET_CATEGORY_LABELS: Record<ClosetCategory, string> = {
  outer: "Outer",
  top: "Top",
  bottom: "Bottom",
  dress: "Dress",
  shoes: "Shoes",
  bag: "Bag",
  acc: "Acc",
  etc: "Etc",
};

export const PRESET_CLOSET_TAGS = [
  "minimal",
  "y2k",
  "denim",
  "silver",
  "white",
  "aqua",
  "spring",
  "summer",
  "winter",
  "daily",
] as const;

export function formatClosetDate(rawDate: string): string {
  if (!rawDate) return "";
  return rawDate.replace(/-/g, ".");
}

export function getSafeClosetLink(raw?: string): string | null {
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

export const INITIAL_CLOSET_ITEMS: ClosetItem[] = [
  {
    id: "closet-seed-1",
    status: "wishlist",
    name: "Sheer Nylon Windbreaker",
    brand: "Cecilie Bahnsen",
    category: "outer",
    price: "₩340,000",
    spec: "Ice White · S",
    note: "Translucent crisp silhouette that catches light like frosted glass. Great over simple denim on breezy spring evenings.",
    tags: ["white", "minimal", "spring"],
    visibility: "public",
    date: "2026-12-20",
    isFavorite: true,
    createdAt: 1797650000000,
  },
  {
    id: "closet-seed-2",
    status: "wishlist",
    name: "Metallic Silver Mesh Flats",
    brand: "Sandy Liang",
    category: "shoes",
    price: "₩285,000",
    spec: "Silver · 235",
    note: "Soft ballet profile with cool 2000s chrome sheen — pairs effortlessly with pale washed jeans.",
    tags: ["silver", "y2k", "daily"],
    visibility: "public",
    date: "2026-12-16",
    isFavorite: true,
    createdAt: 1797350000000,
  },
  {
    id: "closet-seed-3",
    status: "wishlist",
    name: "Mini Acrylic Clear Tote",
    brand: "Pleats Please",
    category: "bag",
    price: "¥24,200",
    spec: "Clear Frost",
    note: "Summer beach-villa bag candidate. Lightweight and structured enough to hold an iPad Air.",
    tags: ["aqua", "summer", "minimal"],
    visibility: "public",
    date: "2026-12-12",
    isFavorite: false,
    createdAt: 1797050000000,
  },
  {
    id: "closet-seed-4",
    status: "owned",
    name: "Washed Sky Straight Denim",
    brand: "Our Legacy",
    category: "bottom",
    price: "₩260,000",
    spec: "Light Blue · 26",
    note: "Soft faded wash that matches almost every white knit and silver accessory in the closet.",
    photoUrl: "/images/cutouts/denim-jeans.webp",
    tags: ["denim", "daily", "minimal"],
    visibility: "public",
    date: "2026-11-22",
    isFavorite: true,
    createdAt: 1795400000000,
  },
  {
    id: "closet-seed-5",
    status: "owned",
    name: "Silver Heart Key Pendant",
    brand: "Vintage",
    category: "acc",
    price: "¥6,800",
    spec: "925 Silver",
    note: "Picked up at a tiny Shimokitazawa vintage shop. Tiny chrome shine against plain tees.",
    tags: ["silver", "y2k", "daily"],
    visibility: "public",
    date: "2026-10-30",
    isFavorite: false,
    createdAt: 1793600000000,
  },
  {
    id: "closet-seed-6",
    status: "wishlist",
    name: "Private Winter Coat Candidate",
    brand: "Lemaire",
    category: "outer",
    price: "₩980,000",
    spec: "Chalk · XS",
    note: "Owner-only private wishlist check before deciding during winter sale.",
    tags: ["winter", "minimal"],
    visibility: "private",
    date: "2026-12-22",
    isFavorite: false,
    createdAt: 1797810000000,
  },
];
