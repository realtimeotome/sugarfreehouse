export type MemoCategory = "idea" | "list" | "quote" | "link" | "scratch";

export type MemoVisibility = "public" | "private";

export interface MemoNote {
  id: string;
  title: string;
  content: string;
  category: MemoCategory;
  pinned: boolean;
  /** Defaults to "private" so scratchpad thoughts stay owner-only unless intentionally published */
  visibility: MemoVisibility;
  updatedAt: number;
  createdAt: number;
}

export const MEMO_CATEGORIES: MemoCategory[] = ["idea", "list", "quote", "link", "scratch"];

export const MEMO_CATEGORY_LABELS: Record<MemoCategory, string> = {
  idea: "Idea",
  list: "List",
  quote: "Quote",
  link: "Link",
  scratch: "Scratch",
};

export function formatMemoStamp(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return "";
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${m}.${day} ${hh}:${mm}`;
}

export const INITIAL_MEMOS: MemoNote[] = [
  {
    id: "memo-seed-1",
    title: "House Visual Checklist",
    content: "- 16:9 sky/ocean wallpaper\n- Transparent SUGARFREEHOUSE top logo\n- Square About Me avatar\n- Blender 2F glass villa .glb",
    category: "list",
    pinned: true,
    visibility: "public",
    createdAt: 1797600000000,
    updatedAt: 1797600000000,
  },
  {
    id: "memo-seed-2",
    title: "Favorite Phrase",
    content: "Zero sugar, full clarity — stored at room temperature.",
    category: "quote",
    pinned: false,
    visibility: "public",
    createdAt: 1797500000000,
    updatedAt: 1797500000000,
  },
  {
    id: "memo-seed-3",
    title: "Private Scratchpad",
    content: "Quick owner-only memo space. Press Cmd+Enter to pin a thought in one second without opening 2F Bedroom.",
    category: "scratch",
    pinned: true,
    visibility: "private",
    createdAt: 1797700000000,
    updatedAt: 1797700000000,
  },
];
