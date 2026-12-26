import { store } from '../lib/store.ts';
import type { City } from '../weather/forecast.ts';

/** A complete watch. Every part is chosen to go with the others, so nothing can be mixed badly. */
export interface Model {
  name: string;
  /** What it is made of, in a few words. */
  made: string;
  metal: 'gold' | 'rose';
  /** On a pale dial the hand and markers are dark, so they can be read at a glance. */
  hands: 'bright' | 'dark';
  bezel: 'fluted' | 'jewelled' | 'beaded';
  /** The pattern cut into the middle of the dial. */
  pattern: 'rays' | 'hobnail' | 'waves';
  /** Colour in the middle, and at the rim: fine dials darken outwards. */
  face: string;
  rim: string;
  /** The night sky behind the moon, and the opened dials. */
  sub: string;
  ink: string;
  /** Printed gold, for the hours and the band of daylight. */
  gilt: string;
  drop: string;
  metalness: number;
  roughness: number;
  /** The rolling digits: paper and ink. */
  drum: [string, string];
  strap: string;
  thread: string;
  /** The velvet behind the watch by day and by night: middle and edge. */
  day: [string, string];
  night: [string, string];
}
export const MODELS = {
  emerald: {
    name: 'Emerald', made: 'Yellow gold', metal: 'gold', hands: 'bright', bezel: 'fluted', pattern: 'rays',
    face: '#1f7a55', rim: '#05251a', sub: '#04120d', ink: '#fbeed2', gilt: '#e9c883', drop: '#f3d9a0', metalness: 0.78, roughness: 0.32, drum: ['#f8edd8', '#0c2c20'],
    strap: '#12382a', thread: '#3f6a55', day: ['#1d4b39', '#04110c'], night: ['#0f2b20', '#020806'],
  },
  onyx: {
    name: 'Onyx', made: 'Yellow gold and stones', metal: 'gold', hands: 'bright', bezel: 'jewelled', pattern: 'hobnail',
    face: '#2b2624', rim: '#070505', sub: '#050403', ink: '#fbeed8', gilt: '#e9c883', drop: '#f3d9a0', metalness: 0.7, roughness: 0.28, drum: ['#120e0c', '#f1d49a'],
    strap: '#17120f', thread: '#4c3f34', day: ['#3d3027', '#090605'], night: ['#231a15', '#040302'],
  },
  ivory: {
    name: 'Ivory', made: 'Rose gold', metal: 'rose', hands: 'dark', bezel: 'beaded', pattern: 'waves',
    face: '#f8efe0', rim: '#e4d2b8', sub: '#24080b', ink: '#2a0c08', gilt: '#6d2a1a', drop: '#9c2430', metalness: 0.05, roughness: 0.3, drum: ['#4a0f17', '#fbe9d6'],
    strap: '#561019', thread: '#96434a', day: ['#6a1a24', '#170407'], night: ['#3c0e15', '#0b0203'],
  },
} satisfies Record<string, Model>;
export type Look = keyof typeof MODELS;
export const LOOKS = Object.keys(MODELS) as Look[];

export const placeId = (c: City) => `${c.lat.toFixed(2)},${c.lon.toFixed(2)}`;
export const parseLook = (s: string | null): Look | null => (LOOKS as string[]).includes(s ?? '') ? (s as Look) : null;
/** The watch chosen for a city, or the one its place in the box comes with. */
export function lookOf(c: City, place = 0): Look {
  return parseLook((store.get<Record<string, string>>('looks') ?? {})[placeId(c)] ?? null) ?? LOOKS[place % LOOKS.length];
}
export function keepLook(c: City, l: Look) {
  store.set('looks', { ...store.get<Record<string, string>>('looks'), [placeId(c)]: l });
}
