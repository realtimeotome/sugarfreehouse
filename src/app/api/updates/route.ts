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

const GITHUB_REPO =
  process.env.GITHUB_UPDATES_REPO?.trim() || "realtimeotome/sugarfreehouse";
const GITHUB_COMMITS_URL = `https://api.github.com/repos/${GITHUB_REPO}/commits?per_page=100`;

const GITHUB_CACHE_TTL_MS = 5 * 60_000;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PRIVATE_COMMIT_RE = /\[private\]/i;

const GITHUB_CDN_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};
const LOCAL_NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

interface UpdatesCache {
  headHash: string | null;
  source: "git" | "github";
  updates: UpdateLogItem[];
  fetchedAt: number;
}

let cachedUpdates: UpdatesCache | null = null;
let inflightLocalGit: Promise<UpdateLogItem[] | null> | null = null;
let inflightGitHub: Promise<UpdateLogItem[] | null> | null = null;

function sanitizeSubject(rawSubject: string): string | null {
  const firstLine = rawSubject.split("\n")[0]?.trim() ?? "";
  if (!firstLine || PRIVATE_COMMIT_RE.test(firstLine)) {
    return null;
  }
  const scrubbed = firstLine
    .replace(EMAIL_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return scrubbed || null;
}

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
        "--pretty=format:%H%x1f%h%x1f%ad%x1f%s%x1e",
      ],
      { cwd: process.cwd(), timeout: 15_000, maxBuffer: 2 * 1024 * 1024 },
    );

    const records = stdout
      .split("\x1e")
      .map((r) => r.trim())
      .filter(Boolean);

    if (records.length === 0) return [];

    const items: UpdateLogItem[] = [];
    for (const record of records) {
      const [fullHash = "", shortHash = "", isoDate = "", subject = ""] =
        record.split("\x1f");
      const cleanSubject = sanitizeSubject(subject);
      if (!cleanSubject) continue;

      const { tag, summary } = parseCommitSubject(cleanSubject);
      const { dateTime, shortDateTime } = formatKstDateTime(isoDate);

      items.push({
        id: fullHash || shortHash,
        hash: shortHash,
        dateTime,
        shortDateTime,
        tag,
        summary,
        source: "git",
      });
    }
    return items;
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

async function fetchGitHubUpdates(): Promise<UpdateLogItem[] | null> {
  try {
    const token = process.env.GITHUB_UPDATES_TOKEN?.trim();
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "sugarfreehouse-app",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(GITHUB_COMMITS_URL, {
      cache: "no-store",
      headers,
    });
    if (!res.ok) return null;
    const rawItems = (await res.json()) as GitHubCommitApiItem[];
    if (!Array.isArray(rawItems)) return null;

    const items: UpdateLogItem[] = [];
    for (const item of rawItems) {
      const fullHash = String(item.sha ?? "");
      const shortHash = fullHash.slice(0, 7);
      const cleanSubject = sanitizeSubject(String(item.commit?.message ?? ""));
      if (!cleanSubject) continue;

      const { tag, summary } = parseCommitSubject(cleanSubject);
      const isoDate = item.commit?.author?.date ?? item.commit?.committer?.date ?? "";
      const { dateTime, shortDateTime } = formatKstDateTime(isoDate);

      // Never expose commit body (`detail`) publicly
      items.push({
        id: fullHash || shortHash,
        hash: shortHash,
        dateTime,
        shortDateTime,
        tag,
        summary,
        source: "github",
      });
    }
    return items;
  } catch {
    return null;
  }
}

async function readGitHubUpdates(): Promise<UpdateLogItem[] | null> {
  if (!inflightGitHub) {
    inflightGitHub = fetchGitHubUpdates().finally(() => {
      inflightGitHub = null;
    });
  }
  return inflightGitHub;
}

export async function GET(request: Request) {
  // Reading request.url ensures dynamic evaluation while letting CDN respect Cache-Control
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
      { headers: LOCAL_NO_STORE_HEADERS },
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
        { headers: LOCAL_NO_STORE_HEADERS },
      );
    }
  }

  // Deployed environment without .git (or fallback): use GitHub API with 5-minute TTL + CDN cache
  if (
    cachedUpdates?.source === "github" &&
    Date.now() - cachedUpdates.fetchedAt < GITHUB_CACHE_TTL_MS &&
    cachedUpdates.updates.length > 0
  ) {
    return Response.json(
      { updates: cachedUpdates.updates, source: "github" },
      { headers: GITHUB_CDN_HEADERS },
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
      { headers: GITHUB_CDN_HEADERS },
    );
  }

  // Preserve last known updates on transient errors instead of wiping the UI
  if (cachedUpdates && cachedUpdates.updates.length > 0) {
    return Response.json(
      { updates: cachedUpdates.updates, source: cachedUpdates.source },
      { headers: cachedUpdates.source === "github" ? GITHUB_CDN_HEADERS : LOCAL_NO_STORE_HEADERS },
    );
  }

  return Response.json(
    { updates: [], source: headHash ? "git" : "github" },
    { headers: LOCAL_NO_STORE_HEADERS },
  );
}
