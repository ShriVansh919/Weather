import { parseLook, type Look } from '../watch/looks.ts';
import { DAYS, type City } from '../weather/forecast.ts';

export interface Shared {
  city: City;
  look: Look | null;
  /** Hours after the city's midnight today, or null for now. */
  hour: number | null;
}

/** A link that opens the same city, on the same watch, at the same hour. */
export function linkTo(base: string, { city, look, hour }: Shared) {
  const u = new URL('/', base);
  u.searchParams.set('city', city.name);
  u.searchParams.set('at', `${city.lat.toFixed(2)},${city.lon.toFixed(2)}`);
  if (look) u.searchParams.set('look', look);
  if (hour != null) u.searchParams.set('hour', `${+hour.toFixed(2)}`);
  return u.href;
}
export function readLink(url: string): Shared | null {
  const q = new URL(url).searchParams, name = q.get('city')?.trim().slice(0, 60), at = q.get('at')?.split(',').map(Number) ?? [];
  if (!name || at.length !== 2 || !(Math.abs(at[0]) <= 90) || !(Math.abs(at[1]) <= 180)) return null;
  const hour = Number(q.get('hour') ?? NaN);
  return { city: { name, lat: at[0], lon: at[1] }, look: parseLook(q.get('look')), hour: hour >= 0 && hour < DAYS * 24 ? hour : null };
}
export async function share(url: string, title: string): Promise<'shared' | 'copied' | 'failed' | 'stopped'> {
  if (navigator.share && matchMedia('(pointer:coarse)').matches)
    try {
      await navigator.share({ url, title });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'stopped';
    }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
