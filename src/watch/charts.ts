import { TAU, clamp, lerp } from '../lib/math.ts';
import type { MeasureId } from '../weather/measures.ts';
import type { Weather } from '../weather/forecast.ts';
import type { Units } from '../weather/units.ts';
import { clock } from '../weather/words.ts';
import type { Model } from './looks.ts';
import type { Pen } from './pen.ts';
import { CREAM, stars } from './print.ts';
import { angleOf, polar } from './space.ts';

const COPPER = '#e9b872', RED = '#ff7a5c', GOLD = '#ffdca0', FAINT = 'rgba(255,220,196,.12)';
const INNER = 5, OUTER = 8.5;

/** One measure over one day: a bar for every hour, standing at that hour. */
export function printChart(p: Pen, id: MeasureId, w: Weather, day: number, dial: Model, u: Units) {
  p.clear(dial.sub);
  if (id === 'sky') return sky(p, w, day);
  const own = w.hours.slice(day * 24, day * 24 + 24);
  const series: Record<Exclude<MeasureId, 'sky'>, { values: (number | null)[]; full: number; colour: (v: number) => string }> = {
    rain: { values: own.map((h) => h.pop), full: 100, colour: (v) => (v >= 40 ? COPPER : CREAM) },
    wind: { values: own.map((h) => u.speed(h.wind)), full: u.speed(Math.max(30, ...own.map((h) => h.wind))), colour: () => CREAM },
    hum: { values: own.map((h) => h.hum), full: 100, colour: () => CREAM },
    air: { values: own.map((h) => h.aqi), full: Math.max(200, ...own.map((h) => h.aqi ?? 0)), colour: (v) => (v > 200 ? RED : v > 150 ? COPPER : v > 100 ? GOLD : CREAM) },
  };
  const { values, full, colour } = series[id];
  p.g.lineCap = 'round';
  values.forEach((v, h) => {
    const a = angleOf(h);
    p.tick(a, INNER + 0.25, OUTER, 0.5, FAINT);
    if (v != null) p.tick(a, INNER + 0.25, lerp(INNER + 0.26, OUTER, clamp(v / full)), 0.5, colour(v));
  });
  p.g.lineCap = 'butt';
}

/** The path of the sun: outside the thin ring it is up, inside it is down. */
function sky(p: Pen, w: Weather, day: number) {
  const horizon = 6.35, N = 288, up = 2.15, down = 1.35, d = w.days[day];
  const r = (height: number) => horizon + Math.sin((height * Math.PI) / 180) * (height > 0 ? up : down);
  const path = (f: (h: number) => number) => Array.from({ length: N + 1 }, (_, i): [number, number] => [(i / N) * TAU - Math.PI, r(f(day * 24 + (i / N) * 24))]);
  stars(p, 0, 0, OUTER, 110, 3.6);
  const sun = path((h) => w.sun(h)), { g } = p;

  p.path([...sun.map(([a, v]): [number, number] => [a, Math.max(v, horizon)]), ...sun.map(([a]): [number, number] => [a, horizon]).reverse()], true);
  const glow = g.createRadialGradient(p.size / 2, p.size / 2, horizon * p.k, p.size / 2, p.size / 2, (horizon + up) * p.k);
  glow.addColorStop(0, 'rgba(255,150,90,.5)');
  glow.addColorStop(1, 'rgba(255,214,140,.85)');
  g.fillStyle = glow;
  g.fill();
  p.arc(horizon, 0.035, 'rgba(255,220,196,.55)');
  p.path(sun);
  g.strokeStyle = GOLD;
  g.lineWidth = 0.11 * p.k;
  g.stroke();
  const mark = (h: number | null) => {
    if (h == null) return;
    const a = angleOf(h), [x, y] = polar(a, horizon), [tx, ty] = polar(a, 5);
    p.dot(x, y, 0.2, GOLD);
    p.text(clock(h).replace(/ .m/, ''), tx, ty, 0.62, { weight: 600, colour: GOLD, halo: '#160d0b' });
  };
  mark(d.sun.rise);
  mark(d.sun.set);
}
