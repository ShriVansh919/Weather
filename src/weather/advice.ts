import type { Moment, Weather } from './forecast.ts';
import type { Units } from './units.ts';
import { clock, falls } from './words.ts';

const AHEAD = 14;
const hour = (h: number) => clock(Math.round(h), true);

/** The one thing worth knowing from hour `h` on, in a few plain words. */
export function advice(w: Weather, h: number, units: Units): string {
  const now = w.at(h), first = Math.floor(h) + 1, last = Math.min(first + AHEAD, w.hours.length - 1);
  const next = Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => ({ h: first + i, x: w.at(first + i) }));
  const find = (test: (x: Moment) => boolean) => next.find(({ x }) => test(x));
  const peak = (key: 'feels' | 'uv' | 'gust') => next.reduce((a, b) => (b.x[key] > a.x[key] ? b : a), next[0] ?? { h, x: now });
  const until = (test: (x: Moment) => boolean) => next.find(({ x }, i) => !test(x) && !(next[i + 1] && test(next[i + 1].x)))?.h;
  const wet = (x: Moment) => falls(x.kind) && (x.pop >= 40 || x.wet >= 0.3);

  if (falls(now.kind)) {
    const stop = until((x) => falls(x.kind));
    if (now.kind === 'storm') return stop ? `Storm until about ${hour(stop)}, stay in` : 'Stormy for hours, stay in';
    if (now.kind === 'snow') return stop ? `Snow stops around ${hour(stop)}` : 'Snow for hours, wrap up';
    return stop ? `Rain stops around ${hour(stop)}` : 'Rain for hours, take an umbrella';
  }
  const storm = find((x) => x.kind === 'storm'), rain = find(wet);
  if (storm) return `Storm from ${hour(storm.h)}, be home by then`;
  if (rain) return rain.x.kind === 'snow' ? `Snow from ${hour(rain.h)}, wrap up` : `Rain from ${hour(rain.h)}, take an umbrella`;

  const hot = peak('feels');
  if (hot.x.feels >= 40) return `Feels like ${units.temp(hot.x.feels)} at ${hour(hot.h)}, keep to the shade`;
  if (now.feels <= -10) return `Feels like ${units.temp(now.feels)}, cover up well`;
  if (now.kind === 'fog') {
    const lift = until((x) => x.kind === 'fog');
    return lift ? `Fog until about ${hour(lift)}, go slow` : 'Fog for hours, go slow';
  }
  const blow = peak('gust');
  if (blow.x.gust >= 60) return `Gusts of ${units.wind(blow.x.gust)} at ${hour(blow.h)}, hold on to your hat`;
  if ((now.aqi ?? 0) > 200) return 'Very bad air, wear a mask outside';
  if (now.uv >= 7) {
    const safe = until((x) => x.uv >= 5);
    return safe ? `Strong sun until ${hour(safe)}, wear sunscreen` : 'Strong sun, wear sunscreen';
  }
  if ((now.aqi ?? 0) > 150) return 'Bad air, skip the run';
  const chill = find((x) => now.temp - x.temp >= 7 && x.temp < 17);
  if (chill) return `Down to ${units.temp(chill.x.temp)} by ${hour(chill.h)}, take a jacket`;
  if (now.feels <= 3) return 'Cold out, wear a proper coat';
  const dark = w.sun(h) < -4;
  if (dark && now.cloud < 35) return Math.abs(w.moon(h) - 0.5) < 0.04 ? 'Clear sky and a full moon tonight' : 'Clear sky, look up';
  if (dark) return 'Dry until morning';
  return now.feels >= 15 && now.feels <= 29 ? 'Dry and mild, go outside' : 'Dry for the rest of the day';
}
