import { clamp, lerp, smooth } from './math.ts';

/** Linear red, green, blue from 0 to 1. */
export type RGB = [number, number, number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toScreen = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055);

export const hex = (s: string): RGB => [1, 3, 5].map((i) => toLinear(parseInt(s.slice(i, i + 2), 16) / 255)) as RGB;
export const css = (c: RGB) => `rgb(${c.map((v) => Math.round(clamp(toScreen(v)) * 255)).join(' ')})`;
export const brightness = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const toLab = ([r, g, b]: RGB): RGB => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const fromLab = ([L, a, b]: RGB): RGB => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.max(0, v)) as RGB;
};

/** Mixes two colours the way the eye does (OKLab), so the middle never turns grey. */
export function mix(a: RGB, b: RGB, t: number): RGB {
  const A = toLab(a), B = toLab(b);
  return fromLab([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]);
}

/** Reads a set of named colours at `x` from stops sorted by x. */
export function ramp<K extends string>(stops: [number, Record<K, RGB>][], x: number): Record<K, RGB> {
  let i = 0;
  while (i < stops.length - 2 && x > stops[i + 1][0]) i++;
  const [x0, a] = stops[i], [x1, b] = stops[i + 1];
  const t = smooth(x0, x1, x), out = {} as Record<K, RGB>;
  for (const k in a) out[k] = mix(a[k], b[k], t);
  return out;
}
