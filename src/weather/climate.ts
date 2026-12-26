import { getJSON, store } from '../lib/store.ts';
import type { City } from './forecast.ts';

export interface Year {
  year: number;
  hi: number;
  lo: number;
  wet: number;
}
export interface Usual {
  years: Year[];
  /** Means over the whole week around the date, so one odd day does not decide what is usual. */
  hi: number;
  lo: number;
  warmest: Year;
  coldest: Year;
}
interface RawPast {
  daily: { time: string[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; precipitation_sum: (number | null)[] };
}

const YEARS = 20, REACH = 3, DAY = 864e5;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/** The same week in each of the last 20 years. 29 February borrows the 28th in other years. */
export function sameWeek(date: Date) {
  const month = date.getUTCMonth(), day = month === 1 ? Math.min(28, date.getUTCDate()) : date.getUTCDate();
  return Array.from({ length: YEARS }, (_, i) => {
    const year = date.getUTCFullYear() - YEARS + i, mid = Date.UTC(year, month, day);
    return { year, from: iso(mid - REACH * DAY), to: iso(mid + REACH * DAY) };
  });
}

export function summarise(date: Date, raw: RawPast[]): Usual {
  const highs: number[] = [], lows: number[] = [], years: Year[] = [];
  sameWeek(date).forEach(({ year }, i) => {
    const d = raw[i]?.daily;
    if (!d) return;
    highs.push(...d.temperature_2m_max.filter((v) => v != null));
    lows.push(...d.temperature_2m_min.filter((v) => v != null));
    const hi = d.temperature_2m_max[REACH], lo = d.temperature_2m_min[REACH];
    if (hi != null && lo != null) years.push({ year, hi, lo, wet: d.precipitation_sum[REACH] ?? 0 });
  });
  if (years.length < 10) throw new Error('Too few past years');
  const by = (pick: (a: Year, b: Year) => boolean) => years.reduce((a, b) => (pick(b, a) ? b : a));
  return {
    years,
    hi: mean(highs),
    lo: mean(lows),
    warmest: by((a, b) => a.hi > b.hi),
    coldest: by((a, b) => a.hi < b.hi),
  };
}

/** What this date is usually like here. One request: the same place 20 times, each with its own week. */
export async function usual(city: City, date: Date): Promise<Usual> {
  const lat = city.lat.toFixed(2), lon = city.lon.toFixed(2), key = `past:${lat},${lon}:${iso(date.getTime()).slice(0, 10)}`;
  const kept = store.get<Usual>(key);
  if (kept) return kept;
  const weeks = sameWeek(date), all = (v: string) => weeks.map(() => v).join();
  const raw = await getJSON<RawPast[]>(
    `https://archive-api.open-meteo.com/v1/archive?latitude=${all(lat)}&longitude=${all(lon)}&start_date=${weeks.map((w) => w.from)}&end_date=${weeks.map((w) => w.to)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`,
    20000,
  );
  const found = summarise(date, raw);
  store.set(key, found);
  return found;
}

/** "4° warmer than usual", or the best that can be said when it is close. */
export function compare(hi: number, u: Usual, gap: (c: number) => string) {
  // The forecast and the records come from different models, so a record needs a clear lead.
  if (u.years.every((y) => hi > y.hi + 0.5)) return `Warmest for this date in ${u.years.length} years`;
  if (u.years.every((y) => hi < y.hi - 0.5)) return `Coldest for this date in ${u.years.length} years`;
  const d = hi - u.hi;
  return Math.abs(d) < 1 ? 'About what is usual' : `${gap(d)} ${d > 0 ? 'warmer' : 'cooler'} than usual`;
}
