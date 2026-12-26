import { Box } from './box.ts';
import { clamp } from './lib/math.ts';
import { store } from './lib/store.ts';
import { icon, glyph } from './ui/icons.ts';
import { linkTo, readLink, share } from './ui/link.ts';
import { locate, nearby } from './ui/place.ts';
import { mountSearch } from './ui/search.ts';
import { LOOKS, MODELS, type Look } from './watch/looks.ts';
import { Stage } from './watch/scene.ts';
import { SLOTS } from './watch/tray.ts';
import { yearAngle } from './watch/movement.ts';
import { hourAt } from './watch/space.ts';
import { advice } from './weather/advice.ts';
import { compare, usual, type Usual } from './weather/climate.ts';
import type { City, Moment } from './weather/forecast.ts';
import { MEASURES, tell, type MeasureId } from './weather/measures.ts';
import { load } from './weather/service.ts';
import { moonWord } from './weather/sky.ts';
import { restoreUnits, toggleUnits, units } from './weather/units.ts';
import { clock, compass, wordOf } from './weather/words.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const page = $('stage'), root = document.documentElement, narrow = () => matchMedia('(max-width:860px) and (orientation:portrait)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = new Stage($<HTMLCanvasElement>('view'), calm), box = new Box();
stage.units = units;

/** Writes to the page only when something changed. */
const said = new WeakMap<Element, string>();
function put(el: Element, text: string, html = false) {
  if (said.get(el) === text) return;
  said.set(el, text);
  if (html) el.innerHTML = text;
  else el.textContent = text;
}

// ---------- layout ----------
function layout() {
  const w = innerWidth, h = innerHeight;
  if (narrow()) {
    const top = h <= 700 ? 118 : 138, bottom = 210, room = h - top - bottom;
    return stage.resize({ x: w / 2, y: top + room / 2, radius: Math.min(w * 0.55, room * 0.45), room: room / 2 + 8 });
  }
  const place = (id: string) => $(id).getBoundingClientRect(), left = place('read').right, right = place('side').left, room = right - left, large = Math.min(h * 0.44, room * 0.53);
  // Where the list on the right reaches up to the crown, the watch is a little smaller and further left.
  const tight = place('side').top < h / 2 + large * 0.16, radius = tight ? Math.min(large, room * 0.45 + 4) : large;
  stage.resize({ x: left + room / 2 - (tight ? radius * 0.07 : 8), y: h / 2, radius, room: Infinity });
}
let laid = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(laid);
  laid = requestAnimationFrame(() => {
    layout();
    drawDays();
    drawBox();
  });
});

// ---------- days ----------
function drawDays() {
  const w = stage.weather;
  if (!w) return;
  $('days').replaceChildren(
    ...w.days.map((d, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.innerHTML = `${glyph(d.code)}<b>${narrow() ? d.short : d.name}</b><span>${units.temp(d.hi)}</span><span>${units.temp(d.lo)}</span>`;
      b.setAttribute('aria-label', `${d.name}, ${wordOf(d.code)}, high ${units.temp(d.hi)}, low ${units.temp(d.lo)}`);
      b.onclick = () => stage.goDay(i);
      li.append(b);
      return li;
    }),
  );
  shownDay = -1;
}
let shownDay = -1;
function markDay(day: number) {
  if (day === shownDay) return;
  shownDay = day;
  [...$('days').children].forEach((li, i) => {
    const b = li.firstElementChild!;
    if (i !== day) return b.removeAttribute('aria-current');
    b.setAttribute('aria-current', 'date');
  });
  if (stage.flipped) lookBack();
}

// ---------- details on the right ----------
const rows = Object.fromEntries(
  MEASURES.map((id) => {
    const li = document.createElement('li'), b = document.createElement('button'), name = document.createElement('span'), value = document.createElement('b');
    b.setAttribute('aria-pressed', 'false');
    name.textContent = value.textContent = '\u00a0'; // keeps its height until there is weather, so the layout is right from the start
    b.append(name, value);
    b.onclick = () => (stage.opened.id === id ? show('watch') : show('detail', id));
    li.append(b);
    $('list').append(li);
    return [id, { b, name, value }];
  }),
) as Record<MeasureId, { b: HTMLButtonElement; name: HTMLElement; value: HTMLElement }>;

// ---------- one thing at a time ----------
type View = 'watch' | 'detail' | 'past' | 'looks' | 'box';
let view: View = 'watch', cameFrom: HTMLElement | null = null, readyTimer = 0;
/** The only way anything opens or closes. Whatever is open, Done goes back to the watch. */
function show(next: View, id: MeasureId | null = null) {
  const was = view, plain = next === 'watch', boxed = next === 'box';
  if (was === 'watch' && !plain) cameFrom = document.activeElement as HTMLElement;
  view = next;
  if (!plain) $('toast').classList.remove('on');
  root.dataset.view = next;

  stage.opened.show(id);
  for (const k of MEASURES) rows[k].b.setAttribute('aria-pressed', `${k === id}`);
  stage.turn.goal = next === 'past' ? 1 : 0;
  stage.back.goal = next === 'looks' && !narrow() ? 1.2 : 1;
  stage.box.goal = boxed ? 1 : 0;

  $('list').hidden = next === 'past' || next === 'looks';
  $('past').hidden = next !== 'past';
  $('looks').hidden = next !== 'looks';
  $('tools').hidden = !plain;
  $('done').hidden = plain;
  $('find').hidden = $('box').hidden = !boxed;
  root.classList.toggle('boxed', boxed);
  root.classList.remove('ready');
  clearTimeout(readyTimer);

  if (next === 'looks') drawLooks();
  if (next === 'past') void lookBack();
  else asked++;
  if (boxed) {
    void fillBox();
    drawBox();
    readyTimer = window.setTimeout(() => root.classList.add('ready'), calm ? 0 : 620);
  }
  if (plain) {
    if (was !== 'watch') cameFrom?.focus({ preventScroll: true });
  } else if (next !== 'detail') $('done').focus({ preventScroll: true });
}

// ---------- the back: today against the past ----------
let past: { usual: Usual; day: number } | null = null, asked = 0, pastState: 'asking' | 'ready' | 'failed' = 'asking';
async function lookBack() {
  const w = stage.weather!, day = stage.watch.day, mine = ++asked;
  stage.movement.picked = -1;
  if (past?.day === day && pastState === 'ready') return stage.setUsual(past.usual, day);
  pastState = 'asking';
  past = null;
  stage.setUsual(null, day);
  $('past').replaceChildren();
  // Someone running through the days should not send a request for each of them.
  await new Promise((r) => setTimeout(r, 250));
  if (mine !== asked) return;
  try {
    const u = await usual(w.city, w.days[day].date);
    if (mine !== asked) return;
    past = { usual: u, day };
    pastState = 'ready';
    stage.setUsual(u, day);
    drawPast(u);
  } catch {
    if (mine === asked) pastState = 'failed';
  }
}
function drawPast(u: Usual) {
  const row = (name: string, value: string) => {
    const div = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = name;
    dd.textContent = value;
    div.append(dt, dd);
    return div;
  };
  $('past').replaceChildren(
    row('Usual high', units.temp(u.hi)),
    row('Usual low', units.temp(u.lo)),
    row('Warmest', `${units.temp(u.warmest.hi)} in ${u.warmest.year}`),
    row('Coldest', `${units.temp(u.coldest.hi)} in ${u.coldest.year}`),
  );
}

// ---------- the three watches ----------
function drawLooks() {
  $('looks').replaceChildren(
    ...LOOKS.map((id) => {
      const { name, made, face, rim, metal } = MODELS[id], label = document.createElement('label');
      label.innerHTML = `<input type="radio" name="look" value="${id}"><i class="${metal}" style="--face:${face};--rim:${rim}"></i><span><b>${name}</b><small>${made}</small></span>`;
      const input = label.firstElementChild as HTMLInputElement;
      input.checked = box.slots[box.worn].look === id;
      input.onchange = () => dress(id);
      return label;
    }),
  );
}
function dress(look: Look) {
  box.dress(look);
  root.dataset.look = look;
  stage.change(box.slots);
}

// ---------- tools ----------
const TOOLS = {
  past: ['Past years', () => show('past')],
  look: ['Change watch', () => show('looks')],
  share: ['Share', () => void send()],
  unit: ['', () => {
    toggleUnits();
    unitName();
    drawDays();
    stage.refresh(box.slots);
  }],
} satisfies Record<string, [string, () => void]>;
const tools = Object.fromEntries(
  Object.entries(TOOLS).map(([id, [name, act]]) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.className = `to-${id}`;
    b.onclick = act;
    $('tools').append(b);
    return [id, b];
  }),
) as Record<keyof typeof TOOLS, HTMLButtonElement>;
$('done').onclick = () => show('watch');
function unitName() {
  put(tools.unit, units.system === 'us' ? '°F' : '°C');
  tools.unit.setAttribute('aria-label', `Units: ${units.system === 'us' ? 'Fahrenheit' : 'Celsius'}`);
}
tools.past.addEventListener('pointerenter', () => {
  const w = stage.weather;
  if (w && !w.sample) void usual(w.city, w.days[stage.watch.day].date).catch(() => {});
}, { once: true });

let toastTimer = 0;
function toast(text: string, ms = 2200) {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('on'), ms);
}
async function send() {
  const w = stage.weather!, here = box.slots[box.worn], away = Math.abs(stage.hour.goal - w.now) > 0.3;
  const url = linkTo(location.origin, { city: here.city, look: here.look, hour: away ? stage.hour.goal : null }), done = await share(url, `${here.city.name} on SkyCast`);
  if (done === 'copied') toast('Link copied');
  if (done === 'failed') toast('Could not copy the link');
}

// ---------- the box ----------
/** Loads the cities that have no weather yet, so their watches can run. */
async function fillBox() {
  await Promise.all(
    box.slots.map(async (s) => {
      if (s.weather) return;
      s.weather = await load(s.city);
      stage.fillBox(box.slots);
      drawBox();
    }),
  );
}
function drawBox() {
  if ($('box').hidden) return;
  const spots = stage.spots();
  $('box').querySelectorAll('.place').forEach((p) => p.remove());
  for (let i = 0; i < SLOTS; i++) {
    const s = box.slots[i], at = spots[i], place = document.createElement('div');
    if (!s && i > box.slots.length) continue;
    place.className = s ? 'place' : 'place empty';
    place.dataset.slot = `${i}`;
    place.style.cssText = `left:${at.x}px;top:${at.y}px;--d:${at.r * 2}px;--l:${at.label - at.y}px;--w:${at.width}px`;
    const pick = document.createElement('button');
    pick.className = 'pick';
    place.append(pick);
    if (s) {
      const w = s.weather, x = w?.at(w.now), text = w && x ? `${clock(w.now)}, ${units.temp(x.temp)}` : '', p = document.createElement('p'), name = document.createElement('b'), line = document.createElement('span');
      pick.setAttribute('aria-label', `${s.city.name}, ${text}${x ? `, ${wordOf(x.code)}` : ''}`);
      pick.onclick = () => void wear(i);
      name.textContent = s.city.name;
      line.textContent = text;
      p.append(name, line);
      place.append(p);
      if (i !== box.worn && box.slots.length > 1) {
        const out = document.createElement('button');
        out.className = 'out';
        out.innerHTML = icon.close;
        out.setAttribute('aria-label', `Take ${s.city.name} out of the box`);
        out.onclick = () => {
          box.remove(i);
          stage.moveTo(box.slots, box.worn);
          drawBox();
        };
        place.append(out);
      }
    } else {
      pick.innerHTML = icon.plus;
      pick.setAttribute('aria-label', 'Add a city');
      pick.onclick = () => search.open();
    }
    $('box').append(place);
  }
}
setInterval(() => root.classList.contains('ready') && drawBox(), 20e3);

// ---------- putting on a watch ----------
let wearing = 0;
async function wear(i: number, hour?: number) {
  const mine = ++wearing, s = box.slots[i];
  s.weather ??= await load(s.city);
  if (mine !== wearing) return;
  box.wear(i);
  past = null;
  stage.wear(box.slots, i, hour);
  root.dataset.look = s.look;
  put($('name'), s.city.name);
  document.title = `${s.city.name} on SkyCast`;
  drawDays();
  if (view !== 'watch') show('watch');
  page.classList.add('on');
}
const search = mountSearch((city: City) => void wear(box.add(city)), locate);
$('city').onclick = () => show('box');
$('find').onclick = search.open;

// ---------- hands on the watch ----------
/** The first time somebody turns the hand, the hint has done its work. */
let knows = false;
function learned() {
  if (knows) return;
  knows = true;
  store.set('turned', true);
  $('toast').classList.remove('on');
}
const rest = () => {
  const now = stage.weather!.now;
  stage.setHour(Math.abs(stage.hour.goal - now) < 0.5 ? now : Math.round(stage.hour.goal * 4) / 4);
};
interface Grab {
  id: number;
  x: number;
  y: number;
  angle: number;
  hour: number;
  what: NonNullable<ReturnType<Stage['hit']>>;
  moved: boolean;
}
let grab: Grab | null = null, middle = { x: 0, y: 0 };
const angleAt = (e: PointerEvent) => Math.atan2(e.clientX - middle.x, middle.y - e.clientY);
const pickYear = (a: number) => {
  if (!past) return;
  const n = past.usual.years.length;
  let best = 0;
  for (let i = 0; i < n; i++) if (Math.abs(yearAngle(i, n) - a) < Math.abs(yearAngle(best, n) - a)) best = i;
  stage.movement.picked = best;
};
page.addEventListener('pointerdown', (e) => {
  if (e.button || !stage.weather || view === 'box' || (e.target as Element).closest('button,a,input,label,.days,.list,.past,.when')) return;
  middle = stage.middle;
  const what = stage.hit(e.clientX, e.clientY);
  if (!what) return;
  grab = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: angleAt(e), hour: stage.hour.x, what, moved: false };
  page.classList.add('held');
});
addEventListener('pointermove', (e) => {
  stage.point(e.clientX, e.clientY);
  if (!grab) {
    if (e.pointerType === 'mouse' && e.target === $('view') && view !== 'box') {
      const what = stage.hit(e.clientX, e.clientY);
      page.classList.toggle('tap', what === 'moon');
      page.classList.toggle('hold', !!what && what !== 'moon');
    }
    return;
  }
  if (e.pointerId !== grab.id) return;
  if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return;
  if (!grab.moved) {
    grab.moved = true;
    grab.angle = angleAt(e);
  }
  const a = angleAt(e);
  if (stage.flipped) return pickYear(a);
  let by = a - grab.angle;
  by -= Math.round(by / (Math.PI * 2)) * Math.PI * 2;
  grab.angle = a;
  grab.hour = clamp(grab.hour + (by / (Math.PI * 2)) * 24, 0, stage.top);
  stage.setHour(grab.hour);
  learned();
});
const letGo = (e: PointerEvent) => {
  if (!grab || e.pointerId !== grab.id) return;
  const g = grab;
  grab = null;
  page.classList.remove('held');
  if (g.moved) {
    if (view !== 'past') rest();
  } else if (e.type === 'pointerup') {
    if (view === 'past') pickYear(g.angle);
    else if (g.what === 'moon') show('detail', 'sky');
    else if (g.what === 'face') {
      stage.setHour(Math.floor(stage.hour.goal / 24) * 24 + hourAt(g.angle));
      learned();
    }
  }
};
addEventListener('pointerup', letGo);
addEventListener('pointercancel', letGo);

let settle = 0;
addEventListener('wheel', (e) => {
  if (!stage.weather || view === 'box' || view === 'past' || (e.target as Element).closest?.('dialog')) return;
  const by = ((e.deltaMode ? 30 : 1) * (e.deltaY || e.deltaX)) / 110;
  stage.setHour(stage.hour.goal + by);
  clearTimeout(settle);
  settle = window.setTimeout(rest, 200);
}, { passive: true });
function stepYear(by: number) {
  if (!past) return;
  const m = stage.movement, n = past.usual.years.length;
  m.picked = m.picked < 0 ? (by > 0 ? 0 : n - 1) : clamp(m.picked + by, 0, n - 1);
}

addEventListener('keydown', (e) => {
  if (!stage.weather || search.box.open || e.ctrlKey || e.metaKey || e.altKey) return;
  const typing = (e.target as Element).matches('input');
  if (e.key === '/') {
    e.preventDefault();
    return search.open();
  }
  if (e.key === 'Escape') return show('watch');
  if (view === 'box' || typing) return;
  const { goal } = stage.hour, day = Math.floor(goal / 24), years = view === 'past';
  const act = {
    ArrowLeft: () => (years ? stepYear(-1) : stage.setHour(Math.ceil(goal - 0.01) - 1)),
    ArrowRight: () => (years ? stepYear(1) : stage.setHour(Math.floor(goal + 0.01) + 1)),
    ArrowUp: () => stage.goDay(day - 1),
    ArrowDown: () => stage.goDay(day + 1),
  }[e.key];
  if (!act) return;
  e.preventDefault();
  act();
});
$('now').onclick = () => {
  const w = stage.weather!;
  stage.goDay(0);
  stage.setHour(w.now);
};

// ---------- words, on every frame ----------
stage.onframe = (x: Moment, h: number) => {
  const w = stage.weather!, d = w.days[x.day], live = Math.abs(stage.hour.goal - w.now) < 0.05;
  if (live) stage.setHour(w.now); // the hand keeps time by itself
  const small = narrow(); // there the row of days right below already says which day it is
  const date = d.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  let temp = x.temp, word = `${wordOf(x.code)}${w.sample ? ' (sample data, offline)' : ''}`, line = advice(w, live ? w.now : Math.round(h * 4) / 4, units), when = `${x.day && !small ? `${d.short}, ` : ''}${clock(h)}`;
  if (stage.flipped) {
    const year = past?.usual.years[stage.movement.picked];
    temp = year?.hi ?? d.hi;
    word = year ? `${date} ${year.year}` : pastState === 'ready' && past ? compare(d.hi, past.usual, (c) => units.gap(c)) : pastState === 'failed' ? 'Past weather needs a connection' : 'Looking back 20 years';
    line = year ? `High that day, down to ${units.temp(year.lo)}${year.wet >= 1 ? ', with rain' : ''}` : x.day ? `High on ${date}` : `Today's high, ${date}`;
    when = x.day && !small ? `${d.short}, ${date}` : date;
  }
  put($('temp'), `${units.temp(temp).slice(0, -1)}<i>°</i>`, true);
  put($('word'), word);
  put($('line'), line.replace(/(\d) (am|pm)/g, '$1\u00a0$2')); // a time never breaks across two lines
  put($('time'), when);
  $('now').hidden = live || stage.flipped;
  if (!stage.flipped)
    for (const id of MEASURES) {
      const t = tell(id, w, h, x, units);
      put(rows[id].name, t.name);
      put(rows[id].value, t.value);
    }
  const s = $('slider');
  s.setAttribute('aria-valuenow', h.toFixed(1));
  s.setAttribute('aria-valuetext', `${d.name} ${clock(h)}, ${units.temp(x.temp)}, ${wordOf(x.code)}, wind ${units.wind(x.wind)} from ${compass(x.dir)}, ${moonWord(w.moon(h))}`);
  markDay(x.day);
};

// ---------- start ----------
async function begin() {
  restoreUnits();
  unitName();
  show('watch');
  const link = readLink(location.href), known = box.restore();
  if (!known) box.begin(link ? null : await nearby());
  let first = box.worn;
  if (link) {
    first = box.add(link.city);
    if (link.look) box.slots[first].look = link.look;
    history.replaceState(null, '', '/');
  }
  await Promise.all([document.fonts.load('500 40px Jost'), document.fonts.load('600 40px Jost'), document.fonts.load('400 40px Jost'), document.fonts.load('400 40px "Gilda Display"')]);
  layout();
  await wear(first, link?.hour ?? undefined);
  stage.start();
  if (!store.get('turned')) toast('Turn the hand to see what is coming', 6000);
  // The back and the other watches are made ready while nothing else is going on.
  await stage.warm('worn');
  await fillBox();
  await stage.warm('box');
}
/** After about half an hour the forecast is fetched again. The watch stays at the moment it showed. */
async function freshen() {
  const s = box.slots[box.worn];
  if (document.hidden || !s?.weather || (!s.weather.sample && s.weather.now - s.weather.measured < 0.6)) return;
  const old = s.weather, live = Math.abs(stage.hour.goal - old.now) < 0.05, fresh = await load(s.city);
  if (s !== box.slots[box.worn] || fresh.sample) return;
  for (const other of box.slots) other.weather = other === s ? fresh : null;
  if (live) stage.hour.jump(fresh.now);
  stage.refresh(box.slots, false);
  drawDays();
  void fillBox();
}
document.addEventListener('visibilitychange', () => void freshen());
setInterval(() => void freshen(), 5 * 60e3);
void begin();

if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => void navigator.serviceWorker.register('/sw.js'));
if (import.meta.env.DEV) Object.assign(window, { sky: { stage, box, units, show, wear, search } });
