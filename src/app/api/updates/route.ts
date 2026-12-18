import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  formatKstDateTime,
  parseCommitSubject,
  type UpdateLogItem,
} from "@/data/updates";

const execFileAsync = promisify(execFile);

const GITHUB_COMMITS_URL =
  "https://api.github.com/repos/realtimeotome/sugarfreehouse/commits?per_page=100";

async function readLocalGitUpdates(): Promise<UpdateLogItem[] | null> {
  try {
    const { stdout } = await execFileAsync(
      "git",
      [
        "log",
        "-n",
        "100",
        "--date=iso-strict",
        "--pretty=format:%H%x1f%h%x1f%ad%x1f%s%x1f%b%x1e",
      ],
      { cwd: process.cwd(), timeout: 3000 },
    );

    const records = stdout
      .split("\x1e")
      .map((r) => r.trim())
      .filter(Boolean);

    if (records.length === 0) return [];

    return records.map((record) => {
      const [fullHash = "", shortHash = "", isoDate = "", subject = "", body = ""] =
        record.split("\x1f");
      const { tag, summary } = parseCommitSubject(subject);
      const { dateTime, shortDateTime } = formatKstDateTime(isoDate);
      const cleanDetail = body.trim() || undefined;

      return {
        id: fullHash || shortHash,
        hash: shortHash,
        dateTime,
        shortDateTime,
        tag,
        summary,
        detail: cleanDetail,
        source: "git",
      };
    });
  } catch {
    return null;
  }
}

interface GitHubCommitApiItem {
  sha?: string;
  commit?: {
    message?: string;
    author?: { date?: string };
    committer?: { date?: string };
  };
}

async function readGitHubUpdates(): Promise<UpdateLogItem[]> {
  try {
    const res = await fetch(GITHUB_COMMITS_URL, {
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "sugarfreehouse-app",
      },
    });
    if (!res.ok) return [];
    const items = (await res.json()) as GitHubCommitApiItem[];
    if (!Array.isArray(items)) return [];

    return items.map((item) => {
      const fullHash = String(item.sha ?? "");
      const shortHash = fullHash.slice(0, 7);
      const fullMessage = String(item.commit?.message ?? "");
      const [firstLine = "", ...restLines] = fullMessage.split("\n");
      const { tag, summary } = parseCommitSubject(firstLine);
      const isoDate = item.commit?.author?.date ?? item.commit?.committer?.date ?? "";
      const { dateTime, shortDateTime } = formatKstDateTime(isoDate);
      const cleanDetail = restLines.join("\n").trim() || undefined;

      return {
        id: fullHash || shortHash,
        hash: shortHash,
        dateTime,
        shortDateTime,
        tag,
        summary,
        detail: cleanDetail,
        source: "github",
      };
    });
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  // Reading request.url ensures fresh dynamic evaluation on every request
  void request.url;

  const localUpdates = await readLocalGitUpdates();
  const updates = localUpdates ?? (await readGitHubUpdates());

  return Response.json(
    {
      updates,
      source: localUpdates !== null ? "git" : "github",
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
