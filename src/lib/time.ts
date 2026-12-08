/** Today's date as "YYYY-MM-DD" in the clinic's own time zone (not the server's, which on Vercel is UTC). */
export function todayIso(now: Date = new Date(), timeZone: string = process.env.CLINIC_TIMEZONE || 'Africa/Lagos'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
