import { getJSON, store } from '../lib/store.ts';
import { CURRENT, DAYS, SERIES, Weather, type City, type RawAir, type RawForecast } from './forecast.ts';

const HOUR = 3600e3, FRESH = 10 * 60e3, KEEP = 24 * HOUR;
interface Kept {
  at: number;
  raw: RawForecast;
  air: RawAir | null;
}
export interface Glance {
  temp: number;
  code: number;
  day: boolean;
}

/** Loads a city. Air quality comes from a slower service and joins when it arrives, so it never holds up the page. */
export async function load(city: City): Promise<Weather> {
  const place = `latitude=${city.lat}&longitude=${city.lon}&timezone=auto`, key = `w:${city.lat.toFixed(2)},${city.lon.toFixed(2)}`;
  const kept = store.get<Kept>(key), age = kept ? Date.now() - kept.at : Infinity;
  const open = (k: Kept) => {
    const w = new Weather(city, k.raw);
    w.addAir(k.air);
    return w;
  };
  if (kept && age < FRESH) return open(kept);
  try {
    const air = getJSON<RawAir>(`https://air-quality-api.open-meteo.com/v1/air-quality?${place}&hourly=us_aqi&forecast_days=5`).catch(() => null);
    const raw = await getJSON<RawForecast>(
      `https://api.open-meteo.com/v1/forecast?${place}&current=${CURRENT.map((k) => SERIES[k])}&hourly=${Object.values(SERIES)}&daily=weather_code&forecast_days=${DAYS + 1}`,
    );
    const w = new Weather(city, raw);
    store.set(key, { at: Date.now(), raw, air: null } satisfies Kept);
    void air.then((a) => {
      w.addAir(a);
      store.set(key, { at: Date.now(), raw, air: a } satisfies Kept);
    });
    return w;
  } catch (e) {
    if (kept && age < KEEP) return open(kept);
    console.warn('Weather service not reachable, showing sample data', e);
    return new Weather(city, sample(city), true);
  }
}

export async function findCities(q: string): Promise<City[]> {
  type Found = { name: string; admin1?: string; country?: string; latitude: number; longitude: number };
  const r = await getJSON<{ results?: Found[] }>(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=7&language=en&format=json`);
  return (r.results ?? []).map((c) => ({ name: c.name, region: c.admin1, country: c.country, lat: c.latitude, lon: c.longitude }));
}

/** The weather right now in several cities at once. */
export async function glance(cities: City[]): Promise<Glance[]> {
  type Now = { current: { temperature_2m: number; weather_code: number; is_day: number } };
  const r = await getJSON<Now | Now[]>(
    `https://api.open-meteo.com/v1/forecast?latitude=${cities.map((c) => c.lat)}&longitude=${cities.map((c) => c.lon)}&current=temperature_2m,weather_code,is_day&timezone=auto`,
  );
  return [r].flat().map(({ current: c }) => ({ temp: c.temperature_2m, code: c.weather_code, day: !!c.is_day }));
}

/** Made-up but plausible numbers, shown with a label, only when there is no connection and nothing kept. */
export function sample(city: City): RawForecast {
  const offset = Math.round(city.lon / 15) * 3600, local = Date.now() + offset * 1000, midnight = Math.floor(local / 864e5) * 864e5;
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16), wave = (h: number, by: number) => Math.sin(((h - by) / 24) * 2 * Math.PI);
  const time = Array.from({ length: (DAYS + 1) * 24 }, (_, i) => iso(midnight + i * HOUR));
  const rainy = (d: number) => [2, 5, 9].includes(d);
  const column = (f: (h: number, d: number, wet: boolean) => number) => time.map((_, i) => f(i % 24, Math.floor(i / 24), rainy(Math.floor(i / 24)) && i % 24 > 12 && i % 24 < 20));
  const temp = column((h, d, wet) => 19 + 7 * wave(h, 9) + 3 * Math.sin(d * 1.3) - (wet ? 3 : 0));
  const wind = column((h, d) => 9 + 5 * Math.sin(h / 4 + d));
  const columns: Record<keyof typeof SERIES, number[]> = {
    temp,
    feels: temp.map((t) => t + 1),
    hum: column((h, _, wet) => 60 - 20 * wave(h, 9) + (wet ? 18 : 0)),
    dew: temp.map((t) => t - 8),
    pop: column((_h, _d, wet) => (wet ? 70 : 5)),
    wet: column((_h, _d, wet) => (wet ? 2.4 : 0)),
    cloud: column((h, d, wet) => (wet ? 95 : 30 + 25 * Math.sin(d * 2 + h / 5))),
    wind,
    gust: wind.map((v) => v * 1.7),
    uv: column((h) => Math.max(0, 6 * wave(h, 6))),
    dir: column((h, d) => 220 + 60 * Math.sin(h / 9 + d)),
    code: column((h, d, wet) => (wet ? 63 : Math.sin(d * 2 + h / 5) > 0.6 ? 2 : 0)),
  };
  const hourly = { time, ...Object.fromEntries(Object.entries(columns).map(([k, v]) => [SERIES[k as keyof typeof SERIES], v])) } as RawForecast['hourly'];
  const i = Math.floor((local - midnight) / HOUR);
  const current = { time: iso(local), ...Object.fromEntries(CURRENT.map((k) => [SERIES[k], columns[k][i]])) };
  const daily = { time: Array.from({ length: DAYS + 1 }, (_, d) => iso(midnight + d * 864e5).slice(0, 10)), weather_code: Array.from({ length: DAYS + 1 }, (_, d) => (rainy(d) ? 63 : 1)) };
  return { utc_offset_seconds: offset, hourly, current, daily };
}
