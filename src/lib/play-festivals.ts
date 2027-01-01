/** Civil dates: use UTC for calendar arithmetic, never browser-local midnight. */
export function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"))
    && new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;
}

function plusDays(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Earliest real occurrence on/after today, without requesting a birth year. */
export function nextOccurrence(month: number, day: number, today: string): string | null {
  if (!validDate(today) || !Number.isInteger(month) || month < 1 || month > 12
    || !Number.isInteger(day) || day < 1 || day > 31) return null;
  const year = Number(today.slice(0, 4));
  for (let y = year; y <= year + 8; y++) {
    const value = [String(y), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
    if (value >= today && validDate(value)) return value;
  }
  return null;
}

/** On Saturday/Sunday, show the current weekend; never recommend yesterday. */
export function upcomingWeekend(today: string): { from: string; to: string } | null {
  if (!validDate(today)) return null;
  const day = new Date(today + "T00:00:00Z").getUTCDay();
  if (day === 0) return { from: today, to: today };
  const saturday = plusDays(today, 6 - day);
  return { from: saturday, to: plusDays(saturday, 1) };
}

export function overlapsDates(from: string, to: string, start: string, end: string | null, discrete?: readonly string[] | null): boolean {
  if (!validDate(from) || !validDate(to) || !validDate(start) || (end !== null && !validDate(end))
    || from > to || start > (end ?? start)) return false;
  if (discrete?.length) return discrete.some(d => validDate(d) && d >= from && d <= to);
  return start <= to && (end ?? start) >= from;
}

export function safeEventLink(value: string | null): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

export function pickIndex(length: number, random: () => number = Math.random): number | null {
  if (!Number.isSafeInteger(length) || length <= 0) return null;
  const n = random();
  return Number.isFinite(n) && n >= 0 && n < 1 ? Math.floor(n * length) : null;
}
