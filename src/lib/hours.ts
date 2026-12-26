import { PLAY_AND_WIN_TIMEZONE } from "./constants";

export interface ClosingInfo {
  isOpenNow: boolean;
  label: string;
  shortLabel: string;
  minutesRemaining: number | null;
  closesAtLabel: string | null;
  opensAtLabel: string | null;
}

interface Session {
  startMin: number;
  endMin: number; // May be > 1440 for overnight sessions like 18:00-02:00
}

function parseTimeToMinutes(hhmm: string): number | null {
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 24 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function formatMinutesLabel(totalMin: number): string {
  const normalized = ((totalMin % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function parseSessions(openHours: string): Session[] {
  if (!openHours) return [];
  const sessions: Session[] = [];
  for (const rawPart of openHours.split(/[,;/]+/)) {
    const part = rawPart.trim();
    const match = part.match(/^(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})$/);
    if (!match) continue;
    const start = parseTimeToMinutes(match[1]);
    let end = parseTimeToMinutes(match[2]);
    if (start === null || end === null) continue;
    if (end <= start) end += 1440; // Overnight session e.g. 18:00-02:00
    sessions.push({ startMin: start, endMin: end });
  }
  return sessions.sort((a, b) => a.startMin - b.startMin);
}

export function getCurrentMinutesInIst(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PLAY_AND_WIN_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

/**
 * Formats remaining time following exact UX rules:
 * - >= 60 minutes: show hours without unnecessary decimals ("Closes in 2 hours", "Closes in 1 hour")
 * - < 60 minutes: show minutes ("Closes in 45 minutes", "Closes in 15 minutes")
 */
export function formatClosingCountdown(minutesRemaining: number): string {
  const mins = Math.max(0, Math.round(minutesRemaining));
  if (mins >= 60) {
    const hrs = Math.round(mins / 60);
    return `Closes in ${hrs} hour${hrs === 1 ? "" : "s"}`;
  }
  if (mins <= 1) {
    return "Closes in 1 minute";
  }
  return `Closes in ${mins} minutes`;
}

/**
 * Computes restaurant open/closing state using real opening_hours and Asia/Kolkata timezone.
 * Handles multiple daily sessions and midnight-crossing schedules (e.g. 18:00-02:00).
 * Always respects explicit dataset `is_open: false` override.
 */
export function getRestaurantClosingInfo(
  openHours: string,
  isOpenFlag: boolean,
  now = new Date()
): ClosingInfo {
  if (!isOpenFlag) {
    const sessions = parseSessions(openHours);
    return {
      isOpenNow: false,
      label: "Closed",
      shortLabel: "Closed",
      minutesRemaining: null,
      closesAtLabel: null,
      opensAtLabel: sessions[0] ? formatMinutesLabel(sessions[0].startMin) : null,
    };
  }

  const sessions = parseSessions(openHours);
  if (sessions.length === 0) {
    return {
      isOpenNow: true,
      label: "Open now",
      shortLabel: "Open",
      minutesRemaining: null,
      closesAtLabel: null,
      opensAtLabel: null,
    };
  }

  const nowMin = getCurrentMinutesInIst(now);
  // Check both current day and previous day (+1440) to catch overnight sessions like 18:00-02:00 at 00:45 IST
  for (const offset of [0, 1440]) {
    const checkMin = nowMin + offset;
    for (const s of sessions) {
      if (checkMin >= s.startMin && checkMin < s.endMin) {
        const remaining = s.endMin - checkMin;
        const label = formatClosingCountdown(remaining);
        return {
          isOpenNow: true,
          label,
          shortLabel: label,
          minutesRemaining: remaining,
          closesAtLabel: formatMinutesLabel(s.endMin),
          opensAtLabel: null,
        };
      }
    }
  }

  // Not currently inside an active session — find next opening session
  let bestWait = Infinity;
  let nextOpenMin = sessions[0].startMin;
  for (const s of sessions) {
    const wait = s.startMin > nowMin ? s.startMin - nowMin : s.startMin + 1440 - nowMin;
    if (wait < bestWait) {
      bestWait = wait;
      nextOpenMin = s.startMin;
    }
  }
  const opensAt = formatMinutesLabel(nextOpenMin);
  return {
    isOpenNow: false,
    label: `Closed • Opens ${opensAt}`,
    shortLabel: "Closed",
    minutesRemaining: null,
    closesAtLabel: null,
    opensAtLabel: opensAt,
  };
}
