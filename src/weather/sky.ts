import { wrap } from '../lib/math.ts';

const RAD = Math.PI / 180, DAY = 864e5;

/** Days since noon on 1 January 2000, the usual zero point in astronomy. */
const since2000 = (ms: number) => ms / DAY - 10957.5;
const siderealHours = (d: number) => wrap(18.697374558 + 24.06570982441908 * d, 24);

function altitude(lat: number, lon: number, d: number, ra: number, dec: number) {
  const turn = (siderealHours(d) * 15 + lon) * RAD - ra, p = lat * RAD;
  return Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(turn)) / RAD;
}

/** Height of the sun above the horizon, in degrees. */
export function sunHeight(lat: number, lon: number, ms: number) {
  const d = since2000(ms);
  const g = (357.529 + 0.98560028 * d) * RAD;
  const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  return altitude(lat, lon, d, Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), Math.asin(Math.sin(e) * Math.sin(L)));
}

/** Height of the moon, in degrees. Good to about a third of a degree, a few minutes on moonrise. */
export function moonHeight(lat: number, lon: number, ms: number) {
  const d = since2000(ms), e = 23.439 * RAD;
  const M = (134.963 + 13.064993 * d) * RAD;
  const l = (218.316 + 13.176396 * d) * RAD + 6.289 * RAD * Math.sin(M);
  const b = 5.128 * RAD * Math.sin((93.272 + 13.22935 * d) * RAD);
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  return altitude(lat, lon, d, ra, dec);
}

/** 0 is a new moon, 0.5 a full moon, 1 new again. */
export const moonPhase = (ms: number) => wrap((ms - Date.UTC(2000, 0, 6, 18, 14)) / DAY / 29.530588853, 1);

const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
export const moonWord = (phase: number) => PHASES[Math.round(phase * 8) % 8];

export interface RiseSet {
  /** Hours after midnight, or null when it does not happen that day. */
  rise: number | null;
  set: number | null;
}

/** Finds when a height, sampled over one day, crosses the given horizon. */
export function riseSet(height: (hour: number) => number, horizon: number): RiseSet {
  const out: RiseSet = { rise: null, set: null };
  let a = height(0);
  for (let q = 1; q <= 288; q++) {
    const b = height(q / 12);
    const at = (q - 1 + (horizon - a) / (b - a)) / 12;
    if (a < horizon && b >= horizon) out.rise = at;
    if (a >= horizon && b < horizon) out.set = at;
    a = b;
  }
  return out;
}
