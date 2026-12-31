export interface CityOption {
  id: string;
  label: string;
  region: string;
  timeZone: string;
  note: string;
}

export const WORLD_CITIES: CityOption[] = [
  {
    id: "local",
    label: "Local Time",
    region: "Your Location",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    note: "Detected automatically",
  },
  {
    id: "sydney",
    label: "Sydney",
    region: "Australia",
    timeZone: "Australia/Sydney",
    note: "Harbour Bridge",
  },
  {
    id: "tokyo",
    label: "Tokyo",
    region: "Japan",
    timeZone: "Asia/Tokyo",
    note: "Shibuya & Zojo-ji",
  },
  {
    id: "singapore",
    label: "Singapore",
    region: "Singapore",
    timeZone: "Asia/Singapore",
    note: "Marina Bay",
  },
  {
    id: "dubai",
    label: "Dubai",
    region: "UAE",
    timeZone: "Asia/Dubai",
    note: "Downtown Skyline",
  },
  {
    id: "paris",
    label: "Paris",
    region: "France",
    timeZone: "Europe/Paris",
    note: "Champs-Élysées",
  },
  {
    id: "london",
    label: "London",
    region: "United Kingdom",
    timeZone: "Europe/London",
    note: "Thames Embankment",
  },
  {
    id: "newyork",
    label: "New York",
    region: "United States",
    timeZone: "America/New_York",
    note: "Times Square",
  },
  {
    id: "losangeles",
    label: "Los Angeles",
    region: "United States",
    timeZone: "America/Los_Angeles",
    note: "Pacific Coast",
  },
  {
    id: "honolulu",
    label: "Honolulu",
    region: "United States",
    timeZone: "Pacific/Honolulu",
    note: "Waikiki Beach",
  },
];

export interface CountdownSnapshot {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isArrived: boolean;
  localClock: string;
  offsetLabel: string;
}

/**
 * Returns the UTC epoch ms corresponding to 2027-01-01 00:00:00 in the given IANA timezone.
 */
function getMidnightUtcMs(year: number, timeZone: string): number {
  const approxUtc = Date.UTC(year, 0, 1, 0, 0, 0);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date(approxUtc));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const localAsUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    hour,
    map.minute,
    map.second
  );
  const offsetMs = localAsUtc - approxUtc;
  return approxUtc - offsetMs;
}

function getOffsetLabel(timeZone: string, date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === "timeZoneName");
    return tzPart ? tzPart.value.replace("GMT", "UTC") : "UTC";
  } catch {
    return "UTC";
  }
}

export function computeCityCountdown(
  timeZone: string,
  nowMs: number,
  targetYear = 2027
): CountdownSnapshot {
  const nowDate = new Date(nowMs);
  const targetMs = getMidnightUtcMs(targetYear, timeZone);
  const diff = targetMs - nowMs;

  const localClock = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(nowDate);

  const offsetLabel = getOffsetLabel(timeZone, nowDate);

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isArrived: true,
      localClock,
      offsetLabel,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    isArrived: false,
    localClock,
    offsetLabel,
  };
}
