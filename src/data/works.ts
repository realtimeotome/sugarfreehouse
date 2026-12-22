export type WorkCategory =
  | "illustration"
  | "graphic"
  | "3d"
  | "motion"
  | "photo"
  | "wip"
  | "etc";

export type WorkVisibility = "public" | "private";

export type WorkSortBy = "date-desc" | "date-asc" | "title-asc";

export interface WorkEntry {
  id: string;
  title: string;
  category: WorkCategory;
  mediaUrl: string;
  isAnimated: boolean;
  /** Optional width/height ratio recorded at upload for smoother cards */
  aspectRatio?: number;
  /** Tool or medium used (e.g. Procreate, Blender, Photoshop, Aseprite) */
  tool: string;
  note: string;
  sourceUrl?: string;
  /** Channels / series / mood tags (Are.na style collections) */
  tags: string[];
  visibility: WorkVisibility;
  /** YYYY-MM-DD */
  date: string;
  isFavorite: boolean;
  createdAt: number;
}

export const WORK_CATEGORIES: WorkCategory[] = [
  "illustration",
  "graphic",
  "3d",
  "motion",
  "photo",
  "wip",
  "etc",
];

export const WORK_CATEGORY_LABELS: Record<WorkCategory, string> = {
  illustration: "Illustration",
  graphic: "Graphic",
  "3d": "3D",
  motion: "Motion / GIF",
  photo: "Photo",
  wip: "WIP",
  etc: "Etc",
};

export const PRESET_WORK_TAGS = [
  "original",
  "sketch",
  "gif",
  "glass",
  "y2k",
  "poster",
  "character",
  "villa",
  "study",
] as const;

export function formatWorkDate(rawDate: string): string {
  if (!rawDate) return "";
  return rawDate.replace(/-/g, ".");
}

export function getSafeWorkLink(raw?: string): string | null {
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

export const INITIAL_WORKS: WorkEntry[] = [
  {
    id: "work-seed-1",
    title: "Glass Pear Study · 001",
    category: "3d",
    mediaUrl: "/images/cutouts/glass-pear-green.webp",
    isAnimated: false,
    aspectRatio: 0.72,
    tool: "Blender",
    note: "Testing translucent green glass refraction with soft morning highlights for the SugarFree visual identity.",
    tags: ["glass", "original", "villa"],
    visibility: "public",
    date: "2026-12-20",
    isFavorite: true,
    createdAt: 1797600000000,
  },
  {
    id: "work-seed-2",
    title: "Summer Cloud Skybox Frame",
    category: "photo",
    mediaUrl: "/images/manual/sky-clouds.webp",
    isAnimated: false,
    aspectRatio: 1.5,
    tool: "Digital Camera",
    note: "Color palette reference for the 3D Beach Villa horizon skybox — high clarity cyan with zero haze.",
    tags: ["villa", "study"],
    visibility: "public",
    date: "2026-12-18",
    isFavorite: true,
    createdAt: 1797450000000,
  },
  {
    id: "work-seed-3",
    title: "Zero-Gravity Drift Cutout",
    category: "graphic",
    mediaUrl: "/images/cutouts/astronaut-float.webp",
    isAnimated: false,
    aspectRatio: 1.0,
    tool: "Photoshop",
    note: "Floating space object experiment for editorial collage spreads and late-night daydream posters.",
    tags: ["y2k", "poster"],
    visibility: "public",
    date: "2026-12-14",
    isFavorite: false,
    createdAt: 1797100000000,
  },
  {
    id: "work-seed-4",
    title: "3rd-Gen Pocket Audio Prop",
    category: "graphic",
    mediaUrl: "/images/manual/ipod-classic.webp",
    isAnimated: false,
    aspectRatio: 0.68,
    tool: "Photoshop",
    note: "Clean object specimen scan used in the SUGARFREE ZINE P.06 interactive soundtrack spread.",
    tags: ["y2k", "original"],
    visibility: "public",
    date: "2026-12-10",
    isFavorite: false,
    createdAt: 1796800000000,
  },
  {
    id: "work-seed-5",
    title: "Coastal White Scooter Front",
    category: "photo",
    mediaUrl: "/images/cutouts/scooter-white.webp",
    isAnimated: false,
    aspectRatio: 0.96,
    tool: "Lightroom",
    note: "Crisp white mechanical form study — fits the poolside boardwalk moodboard.",
    tags: ["study", "villa"],
    visibility: "public",
    date: "2026-12-06",
    isFavorite: false,
    createdAt: 1796400000000,
  },
  {
    id: "work-seed-6",
    title: "Private Rough Draft · Parfait",
    category: "wip",
    mediaUrl: "/images/cutouts/parfait-strawberry-glass.webp",
    isAnimated: false,
    aspectRatio: 0.78,
    tool: "Procreate",
    note: "Work-in-progress color pass — kept private until shading is finished.",
    tags: ["sketch", "study"],
    visibility: "private",
    date: "2026-12-21",
    isFavorite: false,
    createdAt: 1797700000000,
  },
];
