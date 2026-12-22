import { SPINE_TONES } from "@/data/books";

export type ArchiveSlug =
  | "movies"
  | "books"
  | "foods"
  | "recipes"
  | "beauty"
  | "works"
  | "diary"
  | "closet"
  | "lookbook"
  | "memos"
  | "routines";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toMs(iso: unknown): number {
  if (typeof iso === "number" && Number.isFinite(iso)) return iso;
  if (typeof iso === "string") {
    const t = Date.parse(iso);
    if (!Number.isNaN(t)) return t;
  }
  return Date.now();
}

export function toIsoOrNow(ms: unknown): string {
  if (typeof ms === "number" && Number.isFinite(ms)) {
    return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

export function asStringArray(val: unknown): string[] {
  return Array.isArray(val) ? val.map((x) => String(x)).filter(Boolean) : [];
}

// Bijective value mappers matching 001_initial_schema.sql CHECK constraints losslessly
const DIARY_MOOD_TO_DB: Record<string, string> = {
  calm: "calm",
  hazy: "hazy",
  lucid: "lucid",
  cozy: "dreamy",
  blue: "restless",
};
const DIARY_MOOD_FROM_DB: Record<string, string> = {
  calm: "calm",
  hazy: "hazy",
  lucid: "lucid",
  dreamy: "cozy",
  restless: "blue",
};

const MEMO_CAT_TO_DB: Record<string, string> = {
  scratch: "note",
  idea: "idea",
  link: "link",
  todo: "list",
  quote: "etc",
};
const MEMO_CAT_FROM_DB: Record<string, string> = {
  note: "scratch",
  idea: "idea",
  link: "link",
  list: "todo",
  etc: "quote",
};

export function mapRowFromDb(slug: ArchiveSlug, row: Record<string, unknown>, isOwner: boolean) {
  switch (slug) {
    case "movies": {
      const dateStr = String(row.watched_date ?? "");
      const year =
        typeof row.year === "number"
          ? row.year
          : Number.parseInt(dateStr.slice(0, 4), 10) || 2026;
      return {
        id: String(row.id),
        list: row.status === "watchlist" ? "watchlist" : "watched",
        title: String(row.title ?? ""),
        director: String(row.director ?? ""),
        year,
        date: dateStr,
        rating:
          typeof row.rating === "number" ? row.rating : row.rating ? Number(row.rating) : null,
        review: String(row.review ?? ""),
        posterUrl: typeof row.poster_url === "string" ? row.poster_url : undefined,
        tags: asStringArray(row.tags),
        watchCount: typeof row.watch_count === "number" ? row.watch_count : 0,
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    }
    case "books": {
      const id = String(row.id);
      const dateStr = String(row.finished_date ?? "");
      const year = Number.parseInt(dateStr.slice(0, 4), 10) || 2026;
      const hash = id.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      return {
        id,
        status: row.status === "reading" || row.status === "to-read" ? row.status : "finished",
        title: String(row.title ?? ""),
        author: String(row.author ?? ""),
        publisher: String(row.publisher ?? ""),
        pages: typeof row.pages === "number" ? row.pages : null,
        format:
          row.format === "ebook" || row.format === "audio" || row.format === "library"
            ? row.format
            : "paper",
        year,
        date: dateStr,
        rating:
          typeof row.rating === "number" ? row.rating : row.rating ? Number(row.rating) : null,
        quote: String(row.quote ?? ""),
        review: String(row.review ?? ""),
        coverUrl: typeof row.cover_url === "string" ? row.cover_url : undefined,
        tags: asStringArray(row.tags),
        readCount: typeof row.read_count === "number" ? row.read_count : 0,
        isFavorite: Boolean(row.is_favorite),
        spineTone: SPINE_TONES[hash % SPINE_TONES.length],
        createdAt: toMs(row.created_at),
      };
    }
    case "foods": {
      const hideArea = Boolean(row.hide_area_public) && !isOwner;
      const rawDate = String(row.visited_date ?? "");
      const visibleDate =
        row.date_precision === "month" && !isOwner && rawDate.length >= 7
          ? rawDate.slice(0, 7)
          : rawDate;
      const year = Number.parseInt(rawDate.slice(0, 4), 10) || 2026;
      return {
        id: String(row.id),
        status: row.status === "want-to-try" ? "want" : "visited",
        title: String(row.name ?? ""),
        place: String(row.place ?? ""),
        location: hideArea ? "" : String(row.area ?? ""),
        category: String(row.category ?? "cafe"),
        year,
        date: visibleDate,
        mapUrl: hideArea
          ? undefined
          : typeof row.map_url === "string"
            ? row.map_url
            : undefined,
        rating:
          typeof row.rating === "number" ? row.rating : row.rating ? Number(row.rating) : null,
        note: String(row.note ?? ""),
        photoUrl: typeof row.photo_url === "string" ? row.photo_url : undefined,
        tags: asStringArray(row.tags),
        visitCount: typeof row.visit_count === "number" ? row.visit_count : 0,
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    }
    case "recipes": {
      const parsedPrep = Number.parseInt(String(row.cook_time ?? ""), 10);
      return {
        id: String(row.id),
        status: row.status === "want-to-cook" ? "want" : "cooked",
        title: String(row.title ?? ""),
        category: String(row.category ?? "meal"),
        prepMinutes: Number.isFinite(parsedPrep) && parsedPrep > 0 ? parsedPrep : null,
        servings: String(row.servings ?? ""),
        ingredients: asStringArray(row.ingredients),
        steps: asStringArray(row.steps),
        twist: String(row.twist ?? ""),
        sourceUrl: typeof row.source_url === "string" ? row.source_url : undefined,
        photoUrl: typeof row.photo_url === "string" ? row.photo_url : undefined,
        tags: asStringArray(row.tags),
        cookedCount: typeof row.cooked_count === "number" ? row.cooked_count : 0,
        date: String(row.date ?? ""),
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    }
    case "beauty":
      return {
        id: String(row.id),
        status:
          row.status === "empties" || row.status === "wishlist" ? row.status : "shelf",
        name: String(row.name ?? ""),
        brand: String(row.brand ?? ""),
        category: String(row.category ?? "perfume"),
        scent: String(row.scent ?? ""),
        repurchase:
          row.repurchase === "yes" || row.repurchase === "maybe" || row.repurchase === "no"
            ? row.repurchase
            : null,
        rating:
          typeof row.rating === "number" ? row.rating : row.rating ? Number(row.rating) : null,
        note: String(row.note ?? ""),
        sourceUrl: typeof row.source_url === "string" ? row.source_url : undefined,
        photoUrl: typeof row.photo_url === "string" ? row.photo_url : undefined,
        tags: asStringArray(row.tags),
        bottlesCount: typeof row.bottles_count === "number" ? row.bottles_count : 0,
        date: String(row.date ?? ""),
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    case "works":
      return {
        id: String(row.id),
        title: String(row.title ?? ""),
        category: String(row.category ?? "illustration"),
        mediaUrl: String(row.media_url ?? ""),
        isAnimated: Boolean(row.is_animated),
        aspectRatio:
          typeof row.aspect_ratio === "number"
            ? row.aspect_ratio
            : row.aspect_ratio
              ? Number(row.aspect_ratio)
              : undefined,
        tool: String(row.tool ?? ""),
        note: String(row.note ?? ""),
        sourceUrl: typeof row.source_url === "string" ? row.source_url : undefined,
        tags: asStringArray(row.tags),
        visibility: row.visibility === "private" ? "private" : "public",
        date: String(row.date ?? ""),
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    case "diary":
      return {
        id: String(row.id),
        kind: row.kind === "dream" || row.kind === "thought" ? row.kind : "diary",
        title: String(row.title ?? ""),
        body: String(row.content ?? ""),
        mood: DIARY_MOOD_FROM_DB[String(row.mood ?? "")] ?? null,
        photoUrl: typeof row.photo_url === "string" ? row.photo_url : undefined,
        tags: asStringArray(row.tags),
        visibility: row.visibility === "public" ? "public" : "private",
        date: String(row.date ?? ""),
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    case "closet":
      return {
        id: String(row.id),
        status: row.status === "wishlist" ? "wishlist" : "owned",
        name: String(row.name ?? ""),
        brand: String(row.brand ?? ""),
        category: String(row.category ?? "top"),
        price: String(row.price ?? ""),
        spec: String(row.spec ?? ""),
        note: String(row.note ?? ""),
        sourceUrl: typeof row.source_url === "string" ? row.source_url : undefined,
        photoUrl: typeof row.photo_url === "string" ? row.photo_url : undefined,
        tags: asStringArray(row.tags),
        visibility: row.visibility === "private" ? "private" : "public",
        date: String(row.date ?? ""),
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    case "lookbook":
      return {
        id: String(row.id),
        title: String(row.title ?? ""),
        season: String(row.season ?? "spring"),
        photoUrl: String(row.photo_url ?? ""),
        wearing: asStringArray(row.wearing),
        note: String(row.note ?? ""),
        tags: asStringArray(row.tags),
        visibility: row.visibility === "public" ? "public" : "private",
        date: String(row.date ?? ""),
        isFavorite: Boolean(row.is_favorite),
        createdAt: toMs(row.created_at),
      };
    case "memos":
      return {
        id: String(row.id),
        title: String(row.title ?? ""),
        content: String(row.content ?? ""),
        category: MEMO_CAT_FROM_DB[String(row.category ?? "")] ?? "scratch",
        pinned: Boolean(row.pinned),
        visibility: row.visibility === "public" ? "public" : "private",
        createdAt: toMs(row.created_at),
        updatedAt: toMs(row.updated_at),
      };
    default:
      return row;
  }
}

export function mapItemToDb(
  slug: ArchiveSlug,
  item: Record<string, unknown>,
): Record<string, unknown> {
  const withOptionalUuid = (base: Record<string, unknown>) => {
    if (typeof item.id === "string" && UUID_RE.test(item.id)) {
      base.id = item.id;
    }
    return base;
  };

  switch (slug) {
    case "movies":
      return withOptionalUuid({
        status: item.list === "watchlist" || item.status === "watchlist" ? "watchlist" : "watched",
        title: String(item.title ?? ""),
        director: String(item.director ?? ""),
        year: typeof item.year === "number" ? item.year : null,
        rating: typeof item.rating === "number" ? item.rating : null,
        review: String(item.review ?? ""),
        poster_url: item.posterUrl ? String(item.posterUrl) : null,
        tags: asStringArray(item.tags),
        watch_count: typeof item.watchCount === "number" ? item.watchCount : 0,
        watched_date: String(item.date ?? item.watchedDate ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    case "books":
      return withOptionalUuid({
        status: item.status === "reading" || item.status === "to-read" ? item.status : "finished",
        title: String(item.title ?? ""),
        author: String(item.author ?? ""),
        publisher: String(item.publisher ?? ""),
        pages: typeof item.pages === "number" ? item.pages : null,
        format: String(item.format ?? "paper"),
        rating: typeof item.rating === "number" ? item.rating : null,
        quote: String(item.quote ?? ""),
        review: String(item.review ?? ""),
        cover_url: item.coverUrl ? String(item.coverUrl) : null,
        tags: asStringArray(item.tags),
        read_count: typeof item.readCount === "number" ? item.readCount : 0,
        finished_date: String(item.date ?? item.finishedDate ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    case "foods":
      return withOptionalUuid({
        status:
          item.status === "want" || item.status === "want-to-try" ? "want-to-try" : "visited",
        name: String(item.title ?? item.name ?? ""),
        place: String(item.place ?? ""),
        area: String(item.location ?? item.area ?? ""),
        category: String(item.category ?? "cafe"),
        map_url: item.mapUrl ? String(item.mapUrl) : null,
        rating: typeof item.rating === "number" ? item.rating : null,
        note: String(item.note ?? ""),
        photo_url: item.photoUrl ? String(item.photoUrl) : null,
        tags: asStringArray(item.tags),
        visit_count: typeof item.visitCount === "number" ? item.visitCount : 0,
        visited_date: String(item.date ?? item.visitedDate ?? ""),
        is_favorite: Boolean(item.isFavorite),
        hide_area_public: Boolean(item.hideAreaPublic),
        date_precision: item.datePrecision === "month" ? "month" : "day",
        created_at: toIsoOrNow(item.createdAt),
      });
    case "recipes": {
      const catRaw = String(item.category ?? "meal");
      const dbCat =
        catRaw === "drink"
          ? "cafe-drink"
          : ["meal", "cafe-drink", "dessert", "snack", "sauce"].includes(catRaw)
            ? catRaw
            : "meal";
      return withOptionalUuid({
        status:
          item.status === "want" || item.status === "want-to-cook" ? "want-to-cook" : "kitchen",
        title: String(item.title ?? ""),
        category: dbCat,
        servings: String(item.servings ?? ""),
        cook_time:
          typeof item.prepMinutes === "number" && item.prepMinutes > 0
            ? String(item.prepMinutes)
            : String(item.cookTime ?? ""),
        difficulty: "easy",
        ingredients: asStringArray(item.ingredients),
        steps: asStringArray(item.steps),
        twist: String(item.twist ?? ""),
        source_url: item.sourceUrl ? String(item.sourceUrl) : null,
        photo_url: item.photoUrl ? String(item.photoUrl) : null,
        tags: asStringArray(item.tags),
        cooked_count: typeof item.cookedCount === "number" ? item.cookedCount : 0,
        date: String(item.date ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    }
    case "beauty":
      return withOptionalUuid({
        status: item.status === "empties" || item.status === "wishlist" ? item.status : "shelf",
        name: String(item.name ?? ""),
        brand: String(item.brand ?? ""),
        category: String(item.category ?? "perfume"),
        scent: String(item.scent ?? ""),
        repurchase:
          item.repurchase === "yes" || item.repurchase === "maybe" || item.repurchase === "no"
            ? item.repurchase
            : null,
        rating: typeof item.rating === "number" ? item.rating : null,
        note: String(item.note ?? ""),
        source_url: item.sourceUrl ? String(item.sourceUrl) : null,
        photo_url: item.photoUrl ? String(item.photoUrl) : null,
        tags: asStringArray(item.tags),
        bottles_count: typeof item.bottlesCount === "number" ? item.bottlesCount : 0,
        date: String(item.date ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    case "works":
      return withOptionalUuid({
        title: String(item.title ?? ""),
        category: String(item.category ?? "illustration"),
        media_url: String(item.mediaUrl ?? ""),
        is_animated: Boolean(item.isAnimated),
        aspect_ratio: typeof item.aspectRatio === "number" ? item.aspectRatio : null,
        tool: String(item.tool ?? ""),
        note: String(item.note ?? ""),
        source_url: item.sourceUrl ? String(item.sourceUrl) : null,
        tags: asStringArray(item.tags),
        visibility: item.visibility === "private" ? "private" : "public",
        date: String(item.date ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    case "diary":
      return withOptionalUuid({
        kind: item.kind === "dream" || item.kind === "thought" ? item.kind : "diary",
        title: String(item.title ?? ""),
        content: String(item.body ?? item.content ?? ""),
        mood: DIARY_MOOD_TO_DB[String(item.mood ?? "")] ?? "calm",
        photo_url: item.photoUrl ? String(item.photoUrl) : null,
        tags: asStringArray(item.tags),
        visibility: item.visibility === "public" ? "public" : "private",
        date: String(item.date ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    case "closet":
      return withOptionalUuid({
        status: item.status === "wishlist" ? "wishlist" : "owned",
        name: String(item.name ?? ""),
        brand: String(item.brand ?? ""),
        category: String(item.category ?? "top"),
        price: String(item.price ?? ""),
        spec: String(item.spec ?? ""),
        note: String(item.note ?? ""),
        source_url: item.sourceUrl ? String(item.sourceUrl) : null,
        photo_url: item.photoUrl ? String(item.photoUrl) : null,
        tags: asStringArray(item.tags),
        visibility: item.visibility === "private" ? "private" : "public",
        date: String(item.date ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    case "lookbook":
      return withOptionalUuid({
        title: String(item.title ?? ""),
        season: String(item.season ?? "spring"),
        photo_url: String(item.photoUrl ?? ""),
        wearing: asStringArray(item.wearing),
        note: String(item.note ?? ""),
        tags: asStringArray(item.tags),
        visibility: item.visibility === "public" ? "public" : "private",
        date: String(item.date ?? ""),
        is_favorite: Boolean(item.isFavorite),
        created_at: toIsoOrNow(item.createdAt),
      });
    case "memos":
      return withOptionalUuid({
        title: String(item.title ?? ""),
        content: String(item.content ?? ""),
        category: MEMO_CAT_TO_DB[String(item.category ?? "")] ?? "note",
        pinned: Boolean(item.pinned),
        visibility: item.visibility === "public" ? "public" : "private",
        created_at: toIsoOrNow(item.createdAt),
        updated_at: toIsoOrNow(item.updatedAt ?? Date.now()),
      });
    default:
      return item;
  }
}
