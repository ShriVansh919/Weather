import { beforeAll, describe, expect, it, vi } from 'vitest';
import { advice } from '../src/weather/advice.ts';
import { compare, sameWeek, summarise } from '../src/weather/climate.ts';
import { SERIES, Weather, type City } from '../src/weather/forecast.ts';
import { sample } from '../src/weather/service.ts';
import { moonPhase, moonWord } from '../src/weather/sky.ts';
import { Units, homeSystem } from '../src/weather/units.ts';
import { clock, compass, kindOf } from '../src/weather/words.ts';

const delhi: City = { name: 'New Delhi', lat: 28.61, lon: 77.21 }, tromso: City = { name: 'Tromsø', lat: 69.65, lon: 18.96 };
const metric = new Units(), us = new Units('us');

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-26T06:30Z')); // about noon in Delhi
});

type Change = Partial<Record<keyof typeof SERIES, (h: number) => number>>;
/** A plain dry day, with the given series changed. */
function day(change: Change = {}, city = delhi) {
  const raw = sample(city), all: Change = { code: () => 0, wet: () => 0, pop: () => 0, temp: () => 20, feels: () => 20, uv: () => 2, gust: () => 10, cloud: () => 50, ...change };
  for (const k in all) {
    const f = all[k as keyof typeof SERIES]!, name = SERIES[k as keyof typeof SERIES];
    raw.hourly[name] = raw.hourly.time.map((_, i) => f(i));
    raw.current[name] = f(new Date(`${raw.current.time}Z`).getUTCHours());
  }
  return new Weather(city, raw);
}

describe('sun and moon', () => {
  it('finds sunrise and sunset in Delhi within three minutes', () => {
    const { sun } = new Weather(delhi, { ...sample(delhi), utc_offset_seconds: 19800 }).days[0];
    // Almanac times are 7:12 am and 5:31 pm.
    expect(sun.rise).toBeCloseTo(7.2, 1);
    expect(sun.set).toBeCloseTo(17.52, 1);
  });
  it('knows a day when the sun never rises', () => {
    expect(new Weather(tromso, sample(tromso)).days[0].sun).toEqual({ rise: null, set: null });
  });
  it('names the phases', () => {
    expect(moonWord(moonPhase(Date.parse('2026-12-24T01:28Z')))).toBe('Full moon');
    expect(moonWord(moonPhase(Date.parse('2026-12-09T00:52Z')))).toBe('New moon');
  });
});

describe('forecast', () => {
  it('blends between hours, and wind direction the short way round', () => {
    const w = day({ temp: (h) => h, dir: (h) => (h % 2 ? 10 : 350) });
    expect(w.at(30.5).temp).toBeCloseTo(30.5);
    expect(Math.min(w.at(30.5).dir, 360 - w.at(30.5).dir)).toBeCloseTo(0);
  });
  it('trusts the measured value at the time it was measured', () => {
    const raw = sample(delhi);
    raw.current.temperature_2m = -40;
    const w = new Weather(delhi, raw);
    expect(w.at(w.measured).temp).toBe(-40);
    expect(w.at(w.measured + 1).temp).toBeGreaterThan(0);
  });
  it('fills gaps at the far end', () => {
    const raw = sample(delhi);
    raw.hourly.temperature_2m = raw.hourly.time.map((_, i) => (i < 150 ? 7 : null));
    expect(new Weather(delhi, raw).days[6].hi).toBe(7);
  });
  it('waits for air quality', () => {
    const w = day();
    expect(w.at(3).aqi).toBeNull();
    w.addAir({ hourly: { us_aqi: [100, 100, 100, 100, 200] } });
    expect(w.at(3.5).aqi).toBe(150);
  });
});

describe('the useful line', () => {
  const wet = (from: number, to: number, code = 63): Change => ({ code: (h) => (h >= from && h < to ? code : 0), wet: (h) => (h >= from && h < to ? 2 : 0), pop: (h) => (h >= from && h < to ? 80 : 0) });
  it.each<[string, Change, number, string]>([
    ['rain later', wet(39, 42), 34, 'Rain from 3 pm, take an umbrella'],
    ['rain now', wet(33, 41), 34, 'Rain stops around 5 pm'],
    ['a short break is still rain', { ...wet(33, 45), code: (h) => (h >= 33 && h < 45 && h !== 38 ? 63 : 0) }, 34, 'Rain stops around 9 pm'],
    ['rain that does not stop', wet(33, 80), 34, 'Rain for hours, take an umbrella'],
    ['storm beats rain', { code: (h) => (h === 38 ? 61 : h === 40 ? 95 : 0), wet: () => 1, pop: () => 90 }, 34, 'Storm from 4 pm, be home by then'],
    ['snow later', wet(39, 42, 73), 34, 'Snow from 3 pm, wrap up'],
    ['great heat', { feels: (h) => (h === 38 ? 44 : 30) }, 34, 'Feels like 44° at 2 pm, keep to the shade'],
    ['deep cold', { feels: () => -14 }, 34, 'Feels like −14°, cover up well'],
    ['fog', { code: (h) => (h < 34 ? 45 : 0) }, 31, 'Fog until about 10 am, go slow'],
    ['wind', { gust: (h) => (h === 40 ? 72 : 20) }, 34, 'Gusts of 72 km/h at 4 pm, hold on to your hat'],
    ['strong sun', { uv: (h) => (h % 24 > 9 && h % 24 < 16 ? 9 : 1) }, 36, 'Strong sun until 4 pm, wear sunscreen'],
    ['a cold evening', { temp: (h) => (h >= 44 ? 11 : 21) }, 38, 'Down to 11° by 8 pm, take a jacket'],
    ['nothing special', {}, 36, 'Dry and mild, go outside'],
  ])('%s', (_, change, h, line) => expect(advice(day(change), h, metric)).toBe(line));
  it('has something to say at every hour, to the very end', () => {
    const w = new Weather(delhi, sample(delhi));
    for (let h = 0; h < w.end; h += 0.5) expect(advice(w, h, us)).toMatch(/^[A-Z].{8,60}$/);
  });
});

describe('against the usual', () => {
  const date = new Date('2026-12-26T00:00Z');
  const raw = sameWeek(date).map(({ from }, i) => ({ daily: { time: [from], temperature_2m_max: [20, 20, 20, 15 + i * 0.5, 20, 20, 20], temperature_2m_min: Array(7).fill(8), precipitation_sum: [0, 0, 0, i < 4 ? 5 : 0, 0, 0, 0] } }));
  it('asks for the same week in each of 20 years', () => {
    const weeks = sameWeek(date);
    expect(weeks).toHaveLength(20);
    expect(weeks[19]).toEqual({ year: 2025, from: '2025-12-23', to: '2025-12-29' });
    expect(sameWeek(new Date('2028-02-29T00:00Z'))[19]).toMatchObject({ from: '2027-02-25', to: '2027-03-03' });
  });
  it('sums them up', () => {
    const u = summarise(date, raw);
    expect(u).toMatchObject({ lo: 8, warmest: { year: 2025 }, coldest: { year: 2006 } });
    expect(compare(24.6, { ...u, hi: 20.6, warmest: u.warmest, years: [...u.years, { year: 1, hi: 30, lo: 0, wet: 0 }] }, (c) => metric.gap(c))).toBe('4° warmer than usual');
    expect(compare(40, u, (c) => metric.gap(c))).toBe('Warmest for this date in 20 years');
    expect(compare(u.warmest.hi + 0.2, u, (c) => metric.gap(c))).toBe('5° warmer than usual');
    expect(compare(u.hi + 0.4, u, (c) => metric.gap(c))).toBe('About what is usual');
  });
});

describe('words and units', () => {
  it('tells the time', () => {
    expect([clock(0), clock(12.5), clock(23.999), clock(15, true), clock(15.25, true)]).toEqual(['12:00 am', '12:30 pm', '12:00 am', '3 pm', '3:15 pm']);
  });
  it('reads codes and directions', () => {
    expect([0, 3, 45, 61, 75, 85, 95].map(kindOf)).toEqual(['clear', 'cloud', 'fog', 'rain', 'snow', 'snow', 'storm']);
    expect([350, 45, 181, -90].map(compass)).toEqual(['N', 'NE', 'S', 'W']);
  });
  it('uses Fahrenheit only for people in the United States', () => {
    expect([homeSystem('en-US', 'America/Chicago'), homeSystem('en-US', 'Asia/Kolkata'), homeSystem('en-IN', 'Asia/Kolkata'), homeSystem('pt-BR', 'America/Sao_Paulo')]).toEqual(['us', 'metric', 'metric', 'metric']);
  });
  it('converts, and never says minus zero', () => {
    expect([us.temp(0), us.temp(-40), metric.temp(-0.3), us.wind(100), us.gap(-5)]).toEqual(['32°', '−40°', '0°', '62 mph', '9°']);
  });
});
