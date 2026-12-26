import type { City } from '../weather/forecast.ts';
import { findCities, glance, type Glance } from '../weather/service.ts';
import { units } from '../weather/units.ts';
import { glyph, icon } from './icons.ts';

export const SUGGESTED: City[] = [
  { name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.209 },
  { name: 'Mumbai', country: 'India', lat: 19.076, lon: 72.8777 },
  { name: 'Leh', country: 'India', lat: 34.1526, lon: 77.5771 },
  { name: 'London', country: 'United Kingdom', lat: 51.5085, lon: -0.1257 },
  { name: 'Paris', country: 'France', lat: 48.8534, lon: 2.3488 },
  { name: 'Reykjavik', country: 'Iceland', lat: 64.1355, lon: -21.8954 },
  { name: 'Tokyo', country: 'Japan', lat: 35.6895, lon: 139.6917 },
  { name: 'New York', country: 'United States', lat: 40.7143, lon: -74.006 },
  { name: 'Sydney', country: 'Australia', lat: -33.8679, lon: 151.2073 },
];

type Shown = City & { now?: Glance };

/** The dialog for choosing a city. `locate` finds where the reader is, or throws with a reason to show. */
export function mountSearch(onPick: (c: City) => void, locate: () => Promise<City>) {
  const box = document.createElement('dialog');
  box.className = 'find';
  box.setAttribute('aria-label', 'Choose a city');
  box.innerHTML = `<input type="text" placeholder="City" aria-label="City" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="find-list" aria-autocomplete="list"><ul id="find-list" role="listbox" aria-label="Cities"></ul><p role="status"></p><button type="button" class="here">${icon.here}My location</button>`;
  document.body.append(box);
  const input = box.querySelector('input')!, list = box.querySelector('ul')!, note = box.querySelector('p')!, here = box.querySelector('button')!;
  let shown: Shown[] = [], active = 0, turn = 0, quick: Shown[] | null = null, timer = 0;

  const mark = (i: number) => {
    active = i;
    [...list.children].forEach((li, n) => li.setAttribute('aria-selected', `${n === i}`));
    if (shown.length) input.setAttribute('aria-activedescendant', `find-${i}`);
    else input.removeAttribute('aria-activedescendant');
    list.children[i]?.scrollIntoView({ block: 'nearest' });
  };
  const draw = (cities: Shown[]) => {
    shown = cities;
    list.replaceChildren(
      ...cities.map((c, i) => {
        const li = document.createElement('li'), name = document.createElement('b'), where = document.createElement('span'), now = document.createElement('i');
        li.id = `find-${i}`;
        li.setAttribute('role', 'option');
        name.textContent = c.name;
        where.textContent = [c.region, c.country].filter((x) => x && x !== c.name).join(', ');
        if (c.now) now.innerHTML = `${glyph(c.now.code, c.now.day)}${units.temp(c.now.temp)}`;
        li.append(name, where, now);
        li.onpointermove = () => active !== i && mark(i);
        li.onclick = () => pick(i);
        return li;
      }),
    );
    mark(0);
  };
  const fill = async (cities: City[]) => {
    const mine = ++turn;
    draw(cities);
    try {
      const now = await glance(cities);
      if (mine !== turn) return;
      const keep = active;
      draw(cities.map((c, i) => ({ ...c, now: now[i] })));
      mark(keep);
      if (cities === SUGGESTED) quick = shown;
    } catch {
      /* names alone still work */
    }
  };
  const suggest = () => {
    if (!quick) return void fill(SUGGESTED);
    turn++;
    draw(quick);
  };
  const pick = (i: number) => {
    const c = shown[i];
    if (!c) return;
    const { now: _, ...city } = c;
    box.close();
    onPick(city);
  };
  const open = () => {
    input.value = '';
    note.textContent = '';
    box.showModal();
    suggest();
  };

  input.oninput = () => {
    clearTimeout(timer);
    const q = input.value.trim();
    note.textContent = '';
    if (q.length < 2) return suggest();
    timer = window.setTimeout(async () => {
      const mine = ++turn;
      const say = (s: string) => {
        if (mine !== turn) return;
        draw([]);
        note.textContent = s;
      };
      try {
        const found = await findCities(q);
        if (mine !== turn) return;
        if (found.length) void fill(found);
        else say('No city with that name');
      } catch {
        say('Search needs a connection');
      }
    }, 180);
  };
  here.onclick = async () => {
    note.textContent = 'Finding you…';
    try {
      const city = await locate();
      if (!box.open) return;
      box.close();
      onPick(city);
    } catch (e) {
      note.textContent = e instanceof Error ? e.message : 'Could not find you';
    }
  };
  box.onkeydown = (e) => {
    e.stopPropagation();
    if (e.target !== input) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (shown.length) mark((active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(active);
    }
  };
  box.onclick = (e) => {
    if (e.target === box) box.close();
  };
  return { open, box };
}
