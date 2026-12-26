import { store } from '../lib/store.ts';

export type System = 'metric' | 'us';

/** Everything is kept in metric and turned into the reader's units only when shown. */
export class Units {
  constructor(public system: System = 'metric') {}
  /** Whole degrees, never "−0". */
  degrees(c: number) {
    return Math.round(this.system === 'us' ? c * 1.8 + 32 : c) + 0;
  }
  temp(c: number) {
    return `${this.degrees(c)}°`.replace('-', '−');
  }
  /** A difference between two temperatures. */
  gap(c: number) {
    return `${Math.round(Math.abs(this.system === 'us' ? c * 1.8 : c))}°`;
  }
  speed(kmh: number) {
    return this.system === 'us' ? kmh / 1.609344 : kmh;
  }
  wind(kmh: number) {
    return `${Math.round(this.speed(kmh))} ${this.windUnit}`;
  }
  get windUnit() {
    return this.system === 'us' ? 'mph' : 'km/h';
  }
  depth(mm: number) {
    return this.system === 'us' ? mm / 25.4 : mm;
  }
  get depthUnit() {
    return this.system === 'us' ? 'in' : 'mm';
  }
}

/**
 * Fahrenheit is only right for people in the United States. The language alone does not tell: browsers everywhere are set
 * to American English, so the clock has to be on American time as well.
 */
export function homeSystem(language: string, timeZone: string): System {
  return new Intl.Locale(language).region === 'US' && /^(America\/|Pacific\/Honolulu|US\/)/.test(timeZone) ? 'us' : 'metric';
}

export const units = new Units();
export function restoreUnits() {
  units.system = store.get<System>('units') ?? homeSystem(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone);
}
export function toggleUnits() {
  units.system = units.system === 'us' ? 'metric' : 'us';
  store.set('units', units.system);
}
