import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import {
  formatKstDateTime,
  parseCommitSubject,
  type UpdateLogItem,
} from "@/data/updates";

const execFileAsync = promisify(execFile);

const GITHUB_COMMITS_URL =
  "https://api.github.com/repos/realtimeotome/sugarfreehouse/commits?per_page=100";

const GITHUB_CACHE_TTL_MS = 60_000;

interface UpdatesCache {
  headHash: string | null;
  source: "git" | "github";
  updates: UpdateLogItem[];
  fetchedAt: number;
}

let cachedUpdates: UpdatesCache | null = null;
let inflightLocalGit: Promise<UpdateLogItem[] | null> | null = null;

async function readLocalGitHead(): Promise<string | null> {
  const gitDir = path.join(process.cwd(), ".git");
  try {
    const headRaw = (await readFile(path.join(gitDir, "HEAD"), "utf8")).trim();
    if (!headRaw) return null;

    if (!headRaw.startsWith("ref:")) {
      return headRaw;
    }

    const refPath = headRaw.replace(/^ref:\s*/, "").trim();
    try {
      const refHash = (await readFile(path.join(gitDir, refPath), "utf8")).trim();
      if (refHash) return refHash;
    } catch {
      // Fall through to packed-refs lookup
    }

    try {
      const packed = await readFile(path.join(gitDir, "packed-refs"), "utf8");
      for (const line of packed.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("^")) continue;
        const [hash, name] = trimmed.split(/\s+/);
        if (name === refPath && hash) return hash;
      }
    } catch {
      // No packed-refs file
    }

    return null;
  } catch {
    return null;
  }
}

async function runLocalGitLog(): Promise<UpdateLogItem[] | null> {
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
      { cwd: process.cwd(), timeout: 15_000, maxBuffer: 4 * 1024 * 1024 },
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

async function readLocalGitUpdates(): Promise<UpdateLogItem[] | null> {
  if (!inflightLocalGit) {
    inflightLocalGit = runLocalGitLog().finally(() => {
      inflightLocalGit = null;
    });
  }
  return inflightLocalGit;
}

interface GitHubCommitApiItem {
  sha?: string;
  commit?: {
    message?: string;
    author?: { date?: string };
    committer?: { date?: string };
  };
}

async function readGitHubUpdates(): Promise<UpdateLogItem[] | null> {
  try {
    const res = await fetch(GITHUB_COMMITS_URL, {
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "sugarfreehouse-app",
      },
    });
    if (!res.ok) return null;
    const items = (await res.json()) as GitHubCommitApiItem[];
    if (!Array.isArray(items)) return null;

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
    return null;
  }
}

export async function GET(request: Request) {
  // Reading request.url ensures fresh dynamic evaluation on every request
  void request.url;

  const headHash = await readLocalGitHead();

  // Fast path: local git HEAD hasn't changed since our last read (<1ms, no subprocess)
  if (
    headHash &&
    cachedUpdates?.source === "git" &&
    cachedUpdates.headHash === headHash &&
    cachedUpdates.updates.length > 0
  ) {
    return Response.json(
      { updates: cachedUpdates.updates, source: "git" },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  // Local repo present: read git log (deduplicated, generous 15s timeout)
  if (headHash) {
    const localUpdates = await readLocalGitUpdates();
    if (localUpdates && localUpdates.length > 0) {
      cachedUpdates = {
        headHash,
        source: "git",
        updates: localUpdates,
        fetchedAt: Date.now(),
      };
      return Response.json(
        { updates: localUpdates, source: "git" },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }
  }

  // Deployed environment without .git (or fallback): use GitHub API with short TTL cache
  if (
    cachedUpdates?.source === "github" &&
    Date.now() - cachedUpdates.fetchedAt < GITHUB_CACHE_TTL_MS &&
    cachedUpdates.updates.length > 0
  ) {
    return Response.json(
      { updates: cachedUpdates.updates, source: "github" },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const githubUpdates = await readGitHubUpdates();
  if (githubUpdates && githubUpdates.length > 0) {
    cachedUpdates = {
      headHash: null,
      source: "github",
      updates: githubUpdates,
      fetchedAt: Date.now(),
    };
    return Response.json(
      { updates: githubUpdates, source: "github" },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  // Preserve last known updates on transient errors instead of wiping the UI
  if (cachedUpdates && cachedUpdates.updates.length > 0) {
    return Response.json(
      { updates: cachedUpdates.updates, source: cachedUpdates.source },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  return Response.json(
    { updates: [], source: headHash ? "git" : "github" },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
