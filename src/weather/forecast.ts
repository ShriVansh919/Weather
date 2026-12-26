import { clamp, lerp, wrap } from '../lib/math.ts';
import { moonHeight, moonPhase, riseSet, sunHeight, type RiseSet } from './sky.ts';
import { falls, kindOf, type Kind } from './words.ts';

export const DAYS = 7;
const HOUR = 3600e3, RAD = Math.PI / 180;

export interface City {
  name: string;
  region?: string;
  country?: string;
  lat: number;
  lon: number;
}

/** Our short names for the hourly series, and what Open-Meteo calls them. */
export const SERIES = {
  temp: 'temperature_2m',
  feels: 'apparent_temperature',
  hum: 'relative_humidity_2m',
  dew: 'dew_point_2m',
  pop: 'precipitation_probability',
  wet: 'precipitation',
  cloud: 'cloud_cover',
  wind: 'wind_speed_10m',
  gust: 'wind_gusts_10m',
  uv: 'uv_index',
  dir: 'wind_direction_10m',
  code: 'weather_code',
} as const;
type Name = keyof typeof SERIES;
export const CURRENT = ['temp', 'feels', 'hum', 'wind', 'gust', 'cloud', 'dir', 'code'] as const satisfies readonly Name[];
/** Series that can be blended between two hours. Direction and weather code can not. */
const BLEND = ['temp', 'feels', 'hum', 'dew', 'pop', 'wet', 'cloud', 'wind', 'gust', 'uv'] as const satisfies readonly Name[];

type Numbers = (number | null)[];
export interface RawForecast {
  utc_offset_seconds: number;
  current: { time: string } & Record<string, number | string>;
  hourly: { time: string[] } & Record<string, Numbers | string[]>;
  daily: { time: string[]; weather_code: Numbers };
}
export interface RawAir {
  hourly?: { us_aqi?: Numbers };
}

export type Hour = Record<Name, number> & { aqi: number | null };
export interface Moment extends Hour {
  kind: Kind;
  /** How hard rain or snow falls, 0 to 1, for drawing. */
  fall: number;
  /** Index into `days`. */
  day: number;
}
export interface Day {
  /** Midnight UTC on that calendar date, so it formats the same everywhere. */
  date: Date;
  name: string;
  short: string;
  hi: number;
  lo: number;
  wet: number;
  code: number;
  sun: RiseSet;
  moon: RiseSet;
}

const naming = (date: Date, style: 'long' | 'short') => date.toLocaleDateString('en', { weekday: style, timeZone: 'UTC' });

export class Weather {
  readonly hours: Hour[];
  readonly days: Day[];
  /** Hours from the first local midnight to when this was measured. */
  readonly measured: number;
  private readonly start: number;
  private readonly current: Partial<Record<Name, number>>;

  constructor(
    readonly city: City,
    raw: RawForecast,
    /** True when there was no connection and the numbers are made up. */
    readonly sample = false,
  ) {
    const offset = raw.utc_offset_seconds * 1000, count = raw.hourly.time.length;
    this.start = Date.parse(`${raw.hourly.time[0]}Z`) - offset;
    this.hours = Array.from({ length: count }, () => ({ aqi: null }) as Hour);
    for (const key in SERIES) {
      const name = key as Name, list = raw.hourly[SERIES[name]] as Numbers | undefined;
      // The far end of a long forecast can have gaps: carry the last value on.
      let last = list?.find((v) => v != null) ?? 0;
      this.hours.forEach((h, i) => (h[name] = last = list?.[i] ?? last));
    }
    this.measured = (Date.parse(`${raw.current.time}Z`) - offset - this.start) / HOUR;
    this.current = Object.fromEntries(CURRENT.map((k) => [k, raw.current[SERIES[k]]]));
    this.days = Array.from({ length: Math.min(DAYS, Math.floor(count / 24)) }, (_, d) => {
      const own = this.hours.slice(d * 24, d * 24 + 24), date = new Date(`${raw.daily.time[d]}T00:00Z`), { lat, lon } = city;
      const ms = (h: number) => this.start + (d * 24 + h) * HOUR;
      return {
        date,
        name: d ? naming(date, 'long') : 'Today',
        short: d ? naming(date, 'short') : 'Today',
        hi: Math.max(...own.map((h) => h.temp)),
        lo: Math.min(...own.map((h) => h.temp)),
        wet: own.reduce((sum, h) => sum + h.wet, 0),
        code: raw.daily.weather_code[d] ?? 3,
        sun: riseSet((h) => sunHeight(lat, lon, ms(h)), -0.83),
        moon: riseSet((h) => moonHeight(lat, lon, ms(h)), -0.3),
      };
    });
  }

  /** Air quality comes from another service and joins when it arrives. */
  addAir(air: RawAir | null) {
    air?.hourly?.us_aqi?.forEach((v, i) => this.hours[i] && (this.hours[i].aqi = v));
  }

  /** The city's own time, in hours after its first midnight. */
  get now() {
    return this.sample ? this.measured : clamp((Date.now() - this.start) / HOUR, 0, this.end);
  }
  get end() {
    return this.days.length * 24 - 0.01;
  }
  private time(h: number) {
    return this.start + h * HOUR;
  }
  sun(h: number) {
    return sunHeight(this.city.lat, this.city.lon, this.time(h));
  }
  moonHeight(h: number) {
    return moonHeight(this.city.lat, this.city.lon, this.time(h));
  }
  moon(h: number) {
    return moonPhase(this.time(h));
  }

  /** The weather at any moment, blended between the hours. */
  at(h: number): Moment {
    const last = this.hours.length - 1, x = clamp(h, 0, last), i = Math.min(Math.floor(x), last - 1), t = x - i;
    const a = this.hours[i], b = this.hours[i + 1], o = {} as Moment;
    for (const k of BLEND) o[k] = lerp(a[k], b[k], t);
    o.aqi = a.aqi == null || b.aqi == null ? (a.aqi ?? b.aqi) : lerp(a.aqi, b.aqi, t);
    const s = lerp(Math.sin(a.dir * RAD), Math.sin(b.dir * RAD), t), c = lerp(Math.cos(a.dir * RAD), Math.cos(b.dir * RAD), t);
    o.dir = wrap(Math.atan2(s, c) / RAD, 360);
    o.code = (t < 0.5 ? a : b).code;
    // Close to when it was measured, trust the measurement over the forecast.
    const near = 1 - clamp(Math.abs(h - this.measured) / 0.75);
    if (near > 0) for (const k of BLEND) o[k] = lerp(o[k], this.current[k] ?? o[k], near);
    if (near > 0.5) o.code = this.current.code ?? o.code;
    o.kind = kindOf(o.code);
    const wetness = (code: number) => (falls(kindOf(code)) ? 1 : 0);
    const share = near > 0.5 ? wetness(o.code) : lerp(wetness(a.code), wetness(b.code), t);
    o.fall = share * clamp(0.35 + Math.sqrt(o.wet) * 0.32);
    o.day = clamp(Math.floor(x / 24), 0, this.days.length - 1);
    return o;
  }
}
