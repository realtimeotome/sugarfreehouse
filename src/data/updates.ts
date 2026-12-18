export interface UpdateLogItem {
  id: string;
  hash: string;
  dateTime: string; // e.g. "2026.12.19 05:32"
  shortDateTime: string; // e.g. "12.19 05:32"
  tag: string;
  summary: string;
  detail?: string;
  source: "git" | "github";
}

const COMMIT_PREFIX_RE =
  /^(feat|fix|style|refactor|perf|docs|chore|ui|design|update)(?:\([^)]+\))?:\s*/i;

export function parseCommitSubject(subject: string): { tag: string; summary: string } {
  const trimmed = subject.trim();
  const match = trimmed.match(COMMIT_PREFIX_RE);
  if (match) {
    const tag = match[1].toUpperCase();
    const rest = trimmed.slice(match[0].length).trim();
    const capitalized = rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : trimmed;
    return { tag, summary: capitalized };
  }
  return { tag: "UPDATE", summary: trimmed };
}

export function formatKstDateTime(isoString: string): {
  dateTime: string;
  shortDateTime: string;
} {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { dateTime: isoString, shortDateTime: isoString };
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour") === "24" ? "00" : get("hour");
  const minute = get("minute");

  return {
    dateTime: `${year}.${month}.${day} ${hour}:${minute}`,
    shortDateTime: `${month}.${day} ${hour}:${minute}`,
  };
}
