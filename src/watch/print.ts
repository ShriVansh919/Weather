import { TAU, clamp, lerp } from '../lib/math.ts';
import type { Weather } from '../weather/forecast.ts';
import type { Units } from '../weather/units.ts';
import type { Model } from './looks.ts';
import { DISPLAY, type Pen } from './pen.ts';
import { MOON, angleOf, polar } from './space.ts';

export const CREAM = '#ffeeda';
/** Every third hour gets its name and its temperature. */
const STEP = 3;
const hourName = (h: number) => (h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'am' : 'pm'}`);

/** Prints one day of one city on the dial. `glow` gets only what shines after dark. */
export function printDial(p: Pen, glow: Pen, w: Weather, day: number, model: Model, units: Units) {
  const { rise, set } = w.days[day].sun, noon = w.sun(day * 24 + 12) > 0, { ink, gilt } = model, shadow = model.metalness > 0.4 ? '#0007' : '#7a4a3026';
  p.clear();
  glow.clear('#000');

  // A band of gold for the hours of daylight, from the real sunrise to the real sunset, on a hairline for the night.
  p.arc(9.86, 0.03, gilt);
  if (rise == null || set == null) noon && p.arc(9.86, 0.2, gilt);
  else {
    const from = angleOf(rise), to = angleOf(set) + (set < rise ? TAU : 0);
    p.arc(9.86, 0.2, gilt, from, to);
    for (const a of [from, to]) p.dot(...polar(a, 9.86), 0.19, gilt);
  }

  for (let h = 0; h < 24; h += STEP) {
    const a = angleOf(h), low = Math.cos(a) < -0.1, [nx, ny] = polar(a, 9.36);
    p.text(hourName(h), nx, ny, 0.54, { weight: 500, colour: gilt, turn: low ? a + Math.PI : a, gap: 0.02 });
    const t = `${units.degrees(w.hours[day * 24 + h].temp)}`.replace('-', '−'), size = t.length > 2 ? 1.25 : 1.55, wide = p.width(t, size, 400, DISPLAY) / 2;
    // Long numbers at the sides move in a little, away from the markers.
    const [x, y] = polar(a, 7.4 - Math.max(0, wide - 0.72) * Math.abs(Math.sin(a)));
    p.text(t, x, y, size, { font: DISPLAY, weight: 400, colour: ink, shadow, heavy: 0.045 });
    glow.text(t, x, y, size, { font: DISPLAY, weight: 400, colour: '#fff' });
    p.arc(0.12, 0.05, ink, 0, TAU, x + wide + 0.17, y + size * 0.3);
    // Between two temperatures, a drop when rain is likely: the likelier, the bigger.
    const chance = Math.max(...Array.from({ length: STEP + 1 }, (_, i) => w.hours[day * 24 + h + i].pop)) / 100;
    if (chance >= 0.4) drop(p, ...polar(angleOf(h + STEP / 2), 7.45), lerp(0.18, 0.32, clamp((chance - 0.4) / 0.6)), model.drop);
  }
  stars(p, MOON.x, MOON.y, MOON.r - 0.18, 60);
  p.text('SkyCast', 0, 1.52, 0.62, { font: DISPLAY, weight: 400, colour: gilt, gap: 0.03 });
  p.done();
  glow.done();
}

export function drop(p: Pen, x: number, y: number, r: number, colour: string) {
  const { g, k } = p, s = r * k;
  g.save();
  g.translate(p.x(x), p.y(y));
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(0, -s * 1.75);
  g.bezierCurveTo(s * 0.5, -s * 0.8, s, -s * 0.35, s, s * 0.25);
  g.arc(0, s * 0.25, s, 0, Math.PI);
  g.bezierCurveTo(-s, -s * 0.35, -s * 0.5, -s * 0.8, 0, -s * 1.75);
  g.fill();
  g.restore();
}

/** The same scatter of stars every time. */
export function stars(p: Pen, x: number, y: number, radius: number, count: number, inner = 0) {
  let q = 7;
  const random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const [dx, dy] = polar(random() * TAU, lerp(inner, radius, Math.sqrt(random())));
    p.dot(x + dx, y + dy, 0.014 + random() ** 3 * 0.05, '#ffd9a8');
  }
}
