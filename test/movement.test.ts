import { expect, it } from 'vitest';
import { wheels } from '../src/watch/movement.ts';

const TEETH = [25, 16, 22, 13, 9], TAU = Math.PI * 2;
/** How far a wheel is into its tooth in a given direction: 0 on a tooth, 0.5 in a gap. */
const phase = (i: number, first: number, toward: number) => ((((toward - wheels[i].turn(first)) * TEETH[i]) / TAU) % 1 + 1) % 1;

it('keeps every tooth in the gap of the next wheel, at any position', () => {
  for (const first of [0, 0.3, 1.7, -4.2])
    for (let i = 1; i < wheels.length; i++) {
      const a = wheels[i - 1], b = wheels[i], toward = Math.atan2(b.y - a.y, b.x - a.x);
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(a.r + b.r);
      // Seen from the other side the direction of turning is mirrored, so both phases add up to half a tooth.
      const sum = phase(i - 1, first, toward) + phase(i, first, toward + Math.PI);
      expect(Math.abs((sum % 1) - 0.5)).toBeLessThan(1e-6);
    }
});
it('leaves room between wheels that do not touch', () => {
  for (let i = 0; i < wheels.length; i++)
    for (let j = i + 2; j < wheels.length; j++) expect(Math.hypot(wheels[i].x - wheels[j].x, wheels[i].y - wheels[j].y)).toBeGreaterThan(wheels[i].r + wheels[j].r);
});
