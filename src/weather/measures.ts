import type { Moment, Weather } from './forecast.ts';
import { moonWord } from './sky.ts';
import type { Units } from './units.ts';
import { airWord, clock, compass, humidWord } from './words.ts';

export const MEASURES = ['rain', 'wind', 'hum', 'air', 'sky'] as const;
export type MeasureId = (typeof MEASURES)[number];

export interface Told {
  name: string;
  /** Short, for the list. */
  value: string;
  /** For the middle of an opened dial: a big figure and a line under it. */
  figure: string;
  line: string;
}

/** The next time the sun crosses the horizon, as a name and an hour. */
export function nextSun(w: Weather, h: number): [string, number] | null {
  const day = Math.min(Math.floor(h / 24), w.days.length - 1), next = [day, day + 1].flatMap((d) => {
    const s = w.days[d]?.sun;
    return s ? [['Sunrise', s.rise], ['Sunset', s.set]].flatMap(([name, at]) => (at == null ? [] : [[name, d * 24 + (at as number)] as [string, number]])) : [];
  });
  return next.filter(([, at]) => at > h).sort((a, b) => a[1] - b[1])[0] ?? null;
}

export function tell(id: MeasureId, w: Weather, h: number, x: Moment, u: Units): Told {
  switch (id) {
    case 'rain': {
      const value = `${Math.round(x.pop)}%`;
      return { name: x.temp <= 0.5 ? 'Snow' : 'Rain', value, figure: value, line: 'chance' };
    }
    case 'wind':
      return { name: 'Wind', value: u.wind(x.wind), figure: `${Math.round(u.speed(x.wind))}`, line: `${u.windUnit} from ${compass(x.dir)}` };
    case 'hum': {
      const value = `${Math.round(x.hum)}%`;
      return { name: 'Humidity', value, figure: value, line: humidWord(x.dew) };
    }
    case 'air':
      return x.aqi == null ? { name: 'Air', value: 'No data', figure: '?', line: 'No data for this day' } : { name: 'Air', value: airWord(x.aqi), figure: `${Math.round(x.aqi)}`, line: airWord(x.aqi) };
    case 'sky': {
      const next = nextSun(w, h), up = w.sun(h) > -0.83;
      return { name: next?.[0] ?? 'Sun', value: next ? clock(next[1]) : up ? 'Up all day' : 'Down all day', figure: '', line: moonWord(w.moon(h)) };
    }
  }
}
