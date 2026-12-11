/** Today's date as "YYYY-MM-DD" in the clinic's own time zone (not the server's, which on Vercel is UTC). */
export function todayIso(now: Date = new Date(), timeZone: string = process.env.CLINIC_TIMEZONE || 'Africa/Lagos'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Reads a timestamp the way the database driver returns it ("2026-03-01 10:00:00+00") as a Date. */
export function parseTimestamp(value: string): Date {
  const iso = value.includes('T') ? value : value.replace(' ', 'T');
  // "+00" must be "+00:00" for every JavaScript engine
  return new Date(/[+-]\d{2}$/.test(iso) ? `${iso}:00` : iso);
}

/** "14:05" in the clinic's time zone. */
export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
}

/** "02 Mar 2026, 14:05" in the clinic's time zone. */
export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
}

/** "02 Mar 2026" from a plain calendar date ("2026-03-02"); the date has no time zone, so none is applied. */
export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

/** The offset of a time zone from UTC at a given moment, in milliseconds. */
function zoneOffsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(at);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/**
 * Turns what a person typed in a date-and-time box ("2026-03-02T09:30", no zone) into the real moment,
 * reading it as clinic time. Returns null when it is not a valid date and time.
 */
export function clinicLocalToDate(local: string, timeZone: string = process.env.CLINIC_TIMEZONE || 'Africa/Lagos'): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const naive = Date.parse(`${local}:00Z`);
  if (Number.isNaN(naive)) return null;
  return new Date(naive - zoneOffsetMs(new Date(naive), timeZone));
}

/** The moment in the clinic's time as a date-and-time box expects it: "2026-03-02T14:05". */
export function clinicNowLocal(now: Date = new Date(), timeZone: string = process.env.CLINIC_TIMEZONE || 'Africa/Lagos'): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${String(Number(p.hour) % 24).padStart(2, '0')}:${p.minute}`;
}
