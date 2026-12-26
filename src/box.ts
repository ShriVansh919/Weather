import { store } from './lib/store.ts';
import { LOOKS, keepLook, lookOf, placeId, type Look } from './watch/looks.ts';
import type { Slot } from './watch/scene.ts';
import { SLOTS } from './watch/tray.ts';
import type { City } from './weather/forecast.ts';

const START: City[] = [
  { name: 'Tokyo', country: 'Japan', lat: 35.6895, lon: 139.6917 },
  { name: 'London', country: 'United Kingdom', lat: 51.5085, lon: -0.1257 },
  { name: 'New York', country: 'United States', lat: 40.7143, lon: -74.006 },
  { name: 'Reykjavik', country: 'Iceland', lat: 64.1355, lon: -21.8954 },
];
const HOME: City = { name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.209 };
interface Kept {
  cities: City[];
  worn: number;
  guest: string | null;
}
const near = (a: City, b: City) => Math.hypot(a.lat - b.lat, a.lon - b.lon) < 0.25;

/** The reader's cities, each with its own watch. Up to six. */
export class Box {
  slots: Slot[] = [];
  worn = 0;
  /** The city that was looked up last. When the box is full, the next search takes its place. */
  private guest: string | null = null;

  /** True when there is nothing kept from an earlier visit. */
  restore() {
    const kept = store.get<Kept>('box');
    if (!kept?.cities?.length) return false;
    this.slots = kept.cities.slice(0, SLOTS).map((city, i) => ({ city, look: lookOf(city, i), weather: null }));
    this.worn = Math.min(kept.worn, this.slots.length - 1);
    this.guest = kept.guest;
    return true;
  }
  begin(home: City | null) {
    const first = home ?? HOME;
    this.slots = [first, ...START.filter((c) => !near(c, first))].map((city, i) => ({ city, look: lookOf(city, i), weather: null }));
    this.keep();
  }
  /** Finds the city's place in the box, or makes one. Returns the slot. */
  add(city: City) {
    const known = this.slots.findIndex((s) => near(s.city, city) && s.city.name === city.name);
    if (known >= 0) return known;
    let i = this.slots.length;
    if (i >= SLOTS) {
      i = this.slots.findIndex((s) => placeId(s.city) === this.guest);
      if (i < 0) i = this.worn;
    }
    this.slots[i] = { city, look: lookOf(city, this.freeLook()), weather: null };
    this.guest = placeId(city);
    this.keep();
    return i;
  }
  /** The watch that is in the box least often. */
  private freeLook() {
    const worn = LOOKS.map((l) => this.slots.filter((s) => s.look === l).length);
    return worn.indexOf(Math.min(...worn));
  }
  remove(i: number) {
    if (this.slots.length < 2 || i === this.worn) return;
    this.slots.splice(i, 1);
    if (i < this.worn) this.worn--;
    this.keep();
  }
  wear(i: number) {
    this.worn = i;
    this.keep();
  }
  dress(look: Look) {
    const s = this.slots[this.worn];
    s.look = look;
    keepLook(s.city, look);
  }
  keep() {
    store.set('box', { cities: this.slots.map((s) => s.city), worn: this.worn, guest: this.guest } satisfies Kept);
  }
}
