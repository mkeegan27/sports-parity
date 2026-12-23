/**
 * Convert a wall-clock date and time in an IANA time zone to an ISO 8601 string with the
 * correct UTC offset for that date (e.g. "2026-11-16T20:15:00-05:00").
 */
export function zonedToIso(date: string, time: string, timeZone: string): string {
  const [hh = '00', mm = '00'] = time.split(':');
  const asUtc = Date.parse(`${date}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00Z`);
  if (Number.isNaN(asUtc)) throw new Error(`bad date/time: ${date} ${time}`);
  // Offset of the zone at (approximately) that instant, in minutes.
  const offsetAt = (ms: number) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(new Date(ms));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    return Math.round((wall - ms) / 60000);
  };
  const offset = offsetAt(asUtc - offsetAt(asUtc) * 60000);
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  const off = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  return `${date}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00${off}`;
}

const EASTERN = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
/** The US Eastern calendar day as a UTC-midnight Date, for day arithmetic and labels. */
export function easternDay(iso: string): Date {
  const parts = Object.fromEntries(
    EASTERN.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
}

const DAY_MS = 86_400_000;

/** The Monday (as UTC midnight) of the US Eastern week a game is in. */
function monday(iso: string): number {
  const day = easternDay(iso);
  return day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY_MS;
}

/**
 * Timeline periods for leagues that play almost daily: Monday-to-Sunday weeks, numbered through
 * the season. Weeks off don't count. Takes every game's time and returns the period of any one.
 */
export function weekPeriods(times: readonly string[]) {
  const weeks = [...new Set(times.map(monday))].sort((a, b) => a - b);
  return (iso: string) => {
    const index = weeks.indexOf(monday(iso)) + 1;
    return { index, label: `Week ${index}` };
  };
}
