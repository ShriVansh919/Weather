import { wrap } from '../lib/math.ts';

export type Kind = 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

export function kindOf(code: number): Kind {
  if (code <= 1) return 'clear';
  if (code <= 3) return 'cloud';
  if (code <= 48) return 'fog';
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'rain';
}
export const falls = (kind: Kind) => kind === 'rain' || kind === 'snow' || kind === 'storm';

const WORDS: Record<number, string> = {
  0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Freezing fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Light showers', 81: 'Showers',
  82: 'Violent showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm',
  96: 'Storm with hail', 99: 'Storm with hail',
};
export const wordOf = (code: number) => WORDS[code] ?? 'Cloudy';

/** Picks the word for the first limit that `x` stays under. */
const scale = (x: number, steps: [number, string][], last: string) => steps.find(([limit]) => x < limit)?.[1] ?? last;

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compass = (deg: number) => COMPASS[Math.round(wrap(deg, 360) / 45) % 8];
export const airWord = (aqi: number) => scale(aqi, [[51, 'Good'], [101, 'Fair'], [151, 'Poor'], [201, 'Bad'], [301, 'Very bad']], 'Severe');
export const humidWord = (dew: number) => scale(dew, [[5, 'Dry air'], [16, 'Comfortable'], [20, 'Humid'], [24, 'Sticky']], 'Very sticky');

/** 15.25 becomes "3:15 pm". With `short`, a whole hour becomes "3 pm". */
export function clock(h: number, short = false) {
  const m = wrap(Math.round(h * 60), 1440), hh = Math.floor(m / 60), mm = m % 60;
  return `${hh % 12 || 12}${short && !mm ? '' : `:${String(mm).padStart(2, '0')}`} ${hh < 12 ? 'am' : 'pm'}`;
}
