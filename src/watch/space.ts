import { TAU } from '../lib/math.ts';

/** Sizes of the watch, in its own units. The case is 12 from middle to edge. */
export const CASE = 12;
/** Half the width of the printed dial texture. */
export const EXTENT = 10.4;
/** The moon in its own small dial: x, y and radius. */
export const MOON = { x: 0, y: -3.45, r: 2.45 };
/** How large an opened small dial gets: up to the ring of hours, which stays readable around it. */
export const OPEN = 8.8;

/** Where an hour sits on the 24-hour dial: noon at the top, midnight at the bottom. */
export const angleOf = (h: number) => ((h - 12) / 24) * TAU;
export const polar = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];

/** The whole hour that stands at this angle. */
export const hourAt = (a: number) => (((Math.round((a / TAU) * 24) + 12) % 24) + 24) % 24;
