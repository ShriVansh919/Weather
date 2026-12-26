import { kindOf } from '../weather/words.ts';

const path = (d: string) => `<path d="${d}"/>`;
const svg = (inner: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;

const LOW = path('M7.2 18.5h9.6a4 4 0 0 0 .6-7.95 5.6 5.6 0 0 0-10.7-1.2A4.6 4.6 0 0 0 7.2 18.5Z');
const HIGH = path('M7.2 14.5h9.6a3.6 3.6 0 0 0 .5-7.15 5.3 5.3 0 0 0-10.1-1.1A4.15 4.15 0 0 0 7.2 14.5Z');
const SKY = {
  sun: `<circle cx="12" cy="12" r="4.2"/>${path('M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4')}`,
  moon: path('M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z'),
  cloud: LOW,
  fog: path('M4 8.5h16M6.5 12.5h13M4 16.5h11'),
  rain: HIGH + path('M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3'),
  snow: HIGH + path('M8.3 18.4v.01M12 20.4v.01M15.7 18.4v.01'),
  storm: HIGH + path('M12.8 12l-2.6 4h3.6l-2.4 4.4'),
};
export function glyph(code: number, day = true) {
  const kind = kindOf(code);
  return svg(SKY[kind === 'clear' ? (day ? 'sun' : 'moon') : kind]);
}

export const icon = {
  close: svg(path('M6 6l12 12M18 6 6 18')),
  plus: svg(path('M12 5v14M5 12h14')),
  here: svg('<circle cx="12" cy="12" r="6.4"/><circle cx="12" cy="12" r="1.6"/>' + path('M12 2.6v3M12 18.4v3M2.6 12h3M18.4 12h3')),
};
