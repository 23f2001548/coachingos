const IST_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Today's date in India as `YYYY-MM-DD` (institutes run on Asia/Kolkata). */
export function todayInIndia(now: Date = new Date()): string {
  return IST_DAY.format(now);
}
