import {
  BackSide, DirectionalLight, DoubleSide, HalfFloatType, HemisphereLight, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PMREMGenerator, Raycaster, Scene, ShadowMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, Color,
} from 'three';
import { hex, mix, ramp, type RGB } from '../lib/colour.ts';
import { Spring, clamp, ease, lerp, smooth } from '../lib/math.ts';
import type { Usual } from '../weather/climate.ts';
import type { City, Moment, Weather } from '../weather/forecast.ts';
import { tell } from '../weather/measures.ts';
import type { Units } from '../weather/units.ts';
import { engravings } from './engraving.ts';
import { Glass } from './glass.ts';
import { LOOKS, MODELS, type Look } from './looks.ts';
import { Movement } from './movement.ts';
import { Opened } from './opened.ts';
import { CASE, MOON, angleOf } from './space.ts';
import { FLOOR, FRAME, SLOTS, Tray, grid, type Grid } from './tray.ts';
import { Watch } from './watch.ts';

export interface Slot {
  city: City;
  look: Look;
  weather: Weather | null;
}
/** Where the page leaves room for the watch: middle and radius of the case in pixels. */
export interface Frame {
  x: number;
  y: number;
  radius: number;
  /** How far the strap may reach above and below the middle. On phones it melts away there, to leave room for words. */
  room: number;
}

/** Colour of the light, by height of the sun. */
const LIGHT: [number, { light: RGB }][] = [[-9, '#ffc48f'], [-2, '#ffab74'], [5, '#ffc08c'], [15, '#ffe6c8'], [32, '#fff6ea']].map(([sun, light]) => [sun as number, { light: hex(light as string) }]);
/** The velvet behind each watch, by day and by night. */
const ROOMS = Object.fromEntries(LOOKS.map((l) => [l, { day: MODELS[l].day.map(hex), night: MODELS[l].night.map(hex) }])) as Record<Look, { day: RGB[]; night: RGB[] }>;
const BOX_ROOM = { inner: hex('#38241b'), outer: hex('#0c0705'), light: hex('#fff0dc') };
const nightOf = (sun: number) => smooth(3, -6, sun);

export class Stage {
  readonly hour = new Spring(0, 80, 1);
  /** Half turns: 0 shows the front, 1 the back, 2 the front again. */
  readonly turn = new Spring(0, 38, 0.8);
  /** 0 is one watch up close, 1 the whole box. */
  readonly box = new Spring(0, 26, 1);
  /** Pulls the camera back a little, to see more of the strap. */
  readonly back = new Spring(1, 60, 1);
  readonly watch;
  readonly movement;
  readonly opened;
  worn = 0;
  units!: Units;
  /** Called after every picture with what is on the dial. */
  onframe: (x: Moment, h: number) => void = () => {};

  private readonly renderer;
  private readonly glass = new Glass();
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(17, 1, 20, 200);
  private readonly key = new DirectionalLight('#fff', 2.2);
  private readonly fill = new HemisphereLight('#fff1e4', '#5a3a2c', 0.5);
  private readonly table = new Mesh(new PlaneGeometry(400, 300), new ShadowMaterial({ color: '#0a0403', opacity: 0.55 }));
  private readonly tray = new Tray();
  private readonly minis: Watch[];
  private slots: Slot[] = [];
  private grid: Grid = grid(3);
  private frame: Frame = { x: 0, y: 0, radius: 1, room: Infinity };
  /** Pixels drawn for each pixel of the page, now and at best. */
  private dpr: number;
  private readonly sharpest: number;
  private quick = 0;
  private regained = 0;
  private near = 80;
  private far = 300;
  private before = 0;
  private slow = 0;
  private time = 0;
  private flash = 0;
  private nextFlash = 2;
  private settled = false;
  private aim = { x: 0, y: 0 };
  private tilt = { x: 0, y: 0 };
  private readonly mood = { sun: 0, wet: 0, frost: 0, fog: 0, dull: 0, side: 0 };
  private readonly velvet: { inner: RGB; outer: RGB } = { inner: [0, 0, 0], outer: [0, 0, 0] };
  /** The new watch appears while the old one is edge-on. */
  private changing = false;
  /** Runs from 0 to 1 once: the light comes up and the watch turns to face you. */
  private readonly reveal = new Spring(0, 5, 1);
  private lastDay = -1;

  constructor(
    canvas: HTMLCanvasElement,
    readonly calm: boolean,
  ) {
    const renderer = (this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    this.dpr = this.sharpest = Math.min(devicePixelRatio, innerWidth < 861 ? 2 : 1.5);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.setClearColor('#000', 0);
    const { key, scene, table } = this;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 4;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    scene.environment = this.studio();
    const engraved = engravings(renderer);
    this.watch = new Watch(engraved, 2048);
    this.movement = new Movement(engraved);
    this.opened = new Opened(engraved);
    this.watch.front.add(this.opened.group);
    this.watch.group.add(this.movement.group);
    this.minis = Array.from({ length: SLOTS }, () => new Watch(engraved, 768));
    for (const m of this.minis) {
      m.group.visible = false;
      m.curl(1);
      scene.add(m.group);
    }
    table.receiveShadow = true;
    scene.add(this.watch.group, key, key.target, this.fill, table, this.tray.group);
  }

  /** A dark studio with a few soft lamps. This is all the metal ever mirrors. */
  private studio() {
    const s = new Scene(), lamp = (x: number, y: number, z: number, w: number, h: number, power: number, colour = '#fffaf4') => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(power), side: DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    s.add(new Mesh(new SphereGeometry(30, 32, 16), new MeshBasicMaterial({ color: '#5a4e42', side: BackSide })));
    lamp(-9, 10, 9, 9, 13, 9);
    lamp(13, 5, 8, 3, 16, 8);
    lamp(2, -13, 7, 14, 3, 3.6, '#ffe0c8');
    lamp(-3, 2, 18, 4, 4, 1.8);
    lamp(9, -8, 10, 2, 7, 6);
    lamp(-14, -4, 5, 2, 13, 6, '#fff0e2');
    lamp(4, 14, 4, 12, 1.5, 7);
    return new PMREMGenerator(this.renderer).fromScene(s, 0.012).texture;
  }

  resize(frame: Frame) {
    const w = innerWidth, h = innerHeight, { renderer, camera, dpr } = this;
    this.frame = frame;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    this.glass.target.setSize(Math.round(w * dpr), Math.round(h * dpr));
    this.glass.u.size.value.set(w * dpr, h * dpr);
    camera.aspect = w / h;
    const columns = w < h ? 2 : 3;
    if (columns !== this.grid.columns || !this.tray.group.children.length) this.tray.build((this.grid = grid(columns)));
    const perPixel = Math.max((this.grid.width + 3) / w, (this.grid.height + 3) / (h - 104)), half = Math.tan((camera.fov * Math.PI) / 360);
    this.near = ((CASE / frame.radius) * h) / 2 / half;
    this.far = (perPixel * h) / 2 / half - FRAME;
    this.place();
  }
  private place() {
    const { x, y } = this.grid.slot(this.worn);
    this.watch.group.position.set(x, y, 0);
    this.minis.forEach((m, i) => m.group.position.set(this.grid.slot(i).x, this.grid.slot(i).y, 0));
  }

  // ---------- what is shown ----------
  get weather() {
    return this.slots[this.worn]?.weather ?? null;
  }
  get top() {
    return this.weather?.end ?? 0;
  }
  get flipped() {
    return Math.round(this.turn.goal) % 2 !== 0;
  }
  setHour(h: number) {
    this.hour.goal = clamp(h, 0, this.top);
  }
  /** Puts on the watch in slot `i`. From the box this swaps the detailed watch into its place. */
  wear(slots: Slot[], i: number, hour?: number) {
    const w = slots[i].weather!, first = !this.settled, moved = i !== this.worn;
    this.slots = slots;
    this.worn = i;
    this.place();
    this.hour.jump(clamp(hour ?? w.now, 0, w.end));
    const day = w.at(this.hour.x).day, boxed = this.box.x > 0.05;
    this.watch.print(w, day, slots[i].look, this.units, boxed ? null : { dir: 1, hand: true, from: angleOf(this.hour.x % 24) });
    this.lastDay = day;
    if (first || boxed || moved) this.watch.reset();
    if (boxed || first) this.settled = false;
    this.movement.dress(MODELS[slots[i].look].metal);
    this.movement.engrave(`${w.city.name}  ${coordinates(w.city)}`);
    this.fillBox(slots);
  }
  /** The box changed around the worn watch: only its place moves. */
  moveTo(slots: Slot[], i: number) {
    this.worn = i;
    this.place();
    this.fillBox(slots);
  }
  /** Middle and radius of the watch on the screen. */
  get middle() {
    return { x: this.frame.x, y: this.frame.y };
  }
  get radius() {
    return this.frame.radius;
  }
  /** Prints the small watches again when their city, look or units changed. */
  fillBox(slots: Slot[]) {
    this.slots = slots;
    this.minis.forEach((m, i) => {
      const s = slots[i], key = s?.weather ? [s.city.lat, s.city.lon, s.look, this.units.system, s.weather.at(s.weather.now).day, s.weather.measured].join() : '';
      if (key && key !== this.keys[i]) m.print(s.weather!, s.weather!.at(s.weather!.now).day, s.look, this.units, null);
      this.keys[i] = key;
    });
  }
  private readonly keys: string[] = Array(SLOTS).fill('');
  /** Changes colours, units or data without changing the hour. */
  refresh(slots: Slot[], sweep = true) {
    this.slots = slots;
    const w = this.weather!;
    this.lastDay = w.at(this.hour.x).day;
    this.movement.dress(MODELS[slots[this.worn].look].metal);
    this.watch.print(w, this.lastDay, slots[this.worn].look, this.units, sweep ? { dir: 1, hand: true, from: angleOf(this.hour.x % 24) } : null);
    this.fillBox(slots);
  }
  /** The worn watch spins once around and comes back as the one now chosen. */
  change(slots: Slot[]) {
    this.slots = slots;
    if (this.calm) return this.refresh(slots, false);
    if (this.turn.x > -0.4) this.turn.x -= 2;
    this.changing = true;
  }
  /** Goes to the same hour on another day; the hand runs once around and wipes the new day in. */
  goDay(day: number) {
    const w = this.weather!, by = clamp(day, 0, w.days.length - 1) - Math.floor(this.hour.goal / 24);
    if (!by) return;
    this.hour.x += by * 24;
    this.hour.goal += by * 24;
    this.sweep(clamp(Math.floor(this.hour.x / 24), 0, w.days.length - 1), by > 0 ? 1 : -1, true);
  }
  private sweep(day: number, dir: 1 | -1, hand: boolean) {
    this.lastDay = day;
    this.watch.print(this.weather!, day, this.watch.look, this.units, { dir, hand, from: hand ? angleOf(this.hour.x % 24) : Math.PI });
  }
  setUsual(u: Usual | null, day: number) {
    const d = this.weather!.days[day];
    this.movement.setYears(u, d.hi, d.short);
  }

  // ---------- pointing ----------
  point(x: number, y: number) {
    this.aim = { x: (x / innerWidth - 0.5) * 2, y: (y / innerHeight - 0.5) * 2 };
  }
  /** What of the worn watch is at this spot on the screen. */
  hit(x: number, y: number): 'moon' | 'middle' | 'face' | null {
    const ray = new Raycaster(), group = this.watch.group;
    ray.setFromCamera(new Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera);
    group.updateMatrixWorld();
    const p = ray.ray.applyMatrix4(group.matrixWorld.clone().invert()).intersectPlane(new Plane(new Vector3(0, 0, 1), 0), new Vector3());
    if (!p) return null;
    const r = Math.hypot(p.x, p.y);
    if (!this.flipped && !this.opened.id && Math.hypot(p.x - MOON.x, p.y - MOON.y) < MOON.r + 0.2) return 'moon';
    return r < 4.6 ? 'middle' : r < 12.6 ? 'face' : null;
  }
  /** Where the watch in a slot and its label are on the screen, once the box is open. */
  spots() {
    const half = Math.tan((this.camera.fov * Math.PI) / 360), scale = innerHeight / 2 / half, middle = this.boxMiddle;
    const at = (x: number, y: number, z: number) => ({ x: innerWidth / 2 + (x * scale) / (this.far - z), y: middle - (y * scale) / (this.far - z), k: scale / (this.far - z) });
    return Array.from({ length: SLOTS }, (_, i) => {
      const { x, y, label } = this.grid.slot(i), c = at(x, y, 0), l = at(x, label, FRAME);
      return { x: c.x, y: c.y, r: CASE * c.k, label: l.y, width: 29 * l.k };
    });
  }
  private get boxMiddle() {
    return innerHeight / 2 + 26;
  }

  /**
   * Draws what is still hidden once, tiny and one piece at a time, so its first real appearance is smooth.
   * It steps aside while anything is moving.
   */
  async warm(what: 'worn' | 'box') {
    const target = new WebGLRenderTarget(32, 32, { type: HalfFloatType }), camera = new PerspectiveCamera(17, 1, 20, this.far * 2), pause = async () => {
      do await new Promise((r) => setTimeout(r, 90));
      while (![this.turn, this.box, this.opened.size].every((s) => s.still) || this.watch.wipe.busy);
    };
    camera.position.z = this.far * 1.4;
    await this.renderer.compileAsync(this.scene, camera);
    for (const { group } of what === 'worn' ? [this.movement, this.opened] : [this.tray, ...this.minis]) {
      await pause();
      const was = group.visible;
      group.visible = true;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene, camera);
      this.renderer.setRenderTarget(null);
      group.visible = was;
    }
    target.dispose();
  }

  // ---------- every frame ----------
  start() {
    this.before = performance.now();
    this.reveal.goal = 1;
    const loop = (ms: number) => {
      requestAnimationFrame(loop);
      const dt = Math.min((ms - this.before) / 1000, 0.1);
      this.before = ms;
      if (this.weather) this.draw(dt);
    };
    requestAnimationFrame(loop);
  }

  /** Gives up some sharpness when the machine really can not keep up, and takes it back once it can. */
  private pace(dt: number) {
    this.slow = dt > 0.055 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    this.quick = dt < 0.022 ? this.quick + 1 : 0;
    let to = this.dpr;
    if (this.slow > 24) to = Math.max(0.64, this.dpr * 0.8);
    // A few times only: a machine that keeps falling behind should stay where it is comfortable.
    else if (this.quick > 300 && this.dpr < this.sharpest && this.regained < 3) {
      to = Math.min(this.sharpest, this.dpr / 0.8);
      this.regained++;
    } else return;
    this.slow = this.quick = 0;
    if (to === this.dpr) return;
    this.dpr = to;
    this.resize(this.frame);
  }

  private draw(dt: number) {
    const { hour, turn, box, back, calm, mood, watch } = this, w = this.weather!;
    this.pace(dt);
    for (const s of [hour, turn, box, back, this.reveal]) calm ? s.jump(s.goal) : s.step(dt);
    if (!calm) this.time += dt;

    const h = clamp(hour.x, 0, w.end), x = w.at(h), sun = w.sun(h), b = clamp(box.x);
    if (x.day !== this.lastDay) this.sweep(x.day, x.day > this.lastDay ? 1 : -1, false);
    const goal: typeof mood = {
      sun,
      wet: x.kind === 'rain' || x.kind === 'storm' ? x.fall : 0,
      frost: smooth(1, -9, x.temp) * 0.85 + (x.kind === 'snow' ? 0.15 : 0),
      fog: x.kind === 'fog' ? 1 : 0,
      dull: x.cloud / 100,
      side: Math.sin(angleOf(h % 24)),
    };
    // The light is eased on its own, so spinning through days never flickers.
    for (const k in mood) mood[k as keyof typeof mood] = this.settled && !calm ? ease(mood[k as keyof typeof mood], goal[k as keyof typeof mood], 4, dt) : goal[k as keyof typeof mood];
    this.settled = true;
    const night = nightOf(mood.sun), dull = 1 - 0.3 * mood.dull * (1 - night), light = ramp(LIGHT, mood.sun).light, shown0 = clamp(this.reveal.x);
    if (this.changing && turn.x > -1.5) {
      this.changing = false;
      this.refresh(this.slots, false);
    }

    // The worn watch
    const angle = (turn.x - (1 - shown0) * 0.3) * Math.PI, facing = Math.cos(angle), lift = Math.abs(Math.sin(angle)), { tilt, aim } = this, lean = 1 - b * 0.75;
    tilt.x = ease(tilt.x, calm ? 0 : (aim.y * 0.085 + Math.sin(this.time * 0.5) * 0.012) * lean, 4, dt);
    tilt.y = ease(tilt.y, calm ? 0 : (aim.x * 0.12 + Math.cos(this.time * 0.37) * 0.016) * lean, 4, dt);
    // It turns around the middle of the case, not around the dial.
    watch.group.rotation.set(tilt.x, angle + tilt.y, 0, 'XYZ');
    const { x: sx, y: sy } = this.grid.slot(this.worn), pivot = -1;
    watch.group.position.set(sx - Math.sin(angle) * pivot, sy, pivot - facing * pivot + lift * 13);
    watch.front.visible = facing > -0.05;
    this.movement.group.visible = facing < 0.05;
    watch.update(dt, { w, h, x, night, units: this.units, still: calm });
    watch.dim.value = lerp(1, lerp(1, 0.4, night), b);
    watch.curl(smooth(0, 0.8, b));
    if (facing < 0.05) this.movement.update(dt, h, calm);
    this.opened.print(w, x.day, MODELS[watch.look], this.units, h);
    this.opened.update(dt, h, this.opened.id && tell(this.opened.id, w, h, x, this.units), watch.moon, calm);

    // The box
    const shown = smooth(0.03, 0.4, b);
    this.tray.show(shown);
    this.minis.forEach((m, i) => {
      const s = this.slots[i], own = s?.weather;
      m.group.visible = b > 0.01 && i !== this.worn && !!own;
      if (!m.group.visible) return;
      const at = this.grid.slot(i), away = 1 + (1 - smooth(0, 1, b)) * 0.7;
      m.group.position.set(sx + (at.x - sx) * away, sy + (at.y - sy) * away, 0);
      m.group.rotation.set(tilt.x, tilt.y, 0);
      const time = own!.now, dark = nightOf(own!.sun(time));
      m.dim.value = lerp(1, 0.4, dark);
      m.update(dt, { w: own!, h: time, x: own!.at(time), night: dark, units: this.units, still: calm });
    });

    // Light follows the sun around the dial; after dark the lume takes over.
    const lit = lerp(0.56, 1, 1 - night) * dull, day = shown0 * lerp(Math.max(lit, facing < 0 ? 0.72 * Math.min(1, -facing * 2) : 0), 1, b), { key, fill } = this;
    const from = { x: lerp(mood.side * 17 + 3, -26, b), y: lerp(15, 34, b), z: lerp(24, 52, b) }, middle = { x: lerp(sx, 0, b), y: lerp(sy, 0, b) };
    key.position.set(middle.x + from.x, middle.y + from.y, from.z);
    key.target.position.set(middle.x, middle.y, 0);
    key.intensity = 2.5 * day;
    key.color.setRGB(...mix(light, BOX_ROOM.light, b));
    fill.intensity = 0.55 * day;
    this.scene.environmentIntensity = 0.98 * lerp(day, 0.92, b);
    this.scene.environmentRotation.set(0, 0, mood.side * 0.6 * (1 - b) + tilt.y * 2.4);
    const reach = lerp(15 + lift * 8, Math.max(this.grid.width, this.grid.height) * 0.62, smooth(0, 0.6, b)), eye = key.shadow.camera;
    if (Math.abs(eye.right - reach) > 0.01) {
      Object.assign(eye, { left: -reach, right: reach, top: reach, bottom: -reach, near: 2, far: 140 });
      eye.updateProjectionMatrix();
    }
    this.table.position.z = lerp(-3, FLOOR - 0.6, smooth(0, 0.3, b));

    // The camera flies along a straight line from the one watch to above the box.
    const near = this.near * back.x * (1 + (1 - shown0) * 0.16), dist = Math.exp(lerp(Math.log(near), Math.log(this.far), b)), along = this.far === near ? b : clamp((dist - near) / (this.far - near), 0, 1), { camera, frame, dpr } = this;
    const width = innerWidth, height = innerHeight, cx = lerp(frame.x, width / 2, along), cy = lerp(frame.y, this.boxMiddle, along);
    camera.position.set(lerp(sx, 0, along), lerp(sy, 0, along), dist);
    camera.near = Math.max(1, dist - 45);
    camera.far = dist + 40;
    camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height);

    this.nextFlash -= dt;
    if (x.kind === 'storm' && this.nextFlash < 0 && !calm && b < 0.1) {
      this.flash = 1;
      this.nextFlash = 3 + Math.random() * 6;
    }
    this.flash = ease(this.flash, 0, 7, dt);

    const { renderer, glass } = this, u = glass.u, radius = (this.near / dist) * frame.radius * dpr;
    renderer.setRenderTarget(glass.target);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(null);
    u.mid.value.set(frame.x * dpr, (height - frame.y) * dpr);
    u.rad.value = (radius * 10.32) / CASE;
    u.time.value = this.time;
    u.front.value = smooth(0.8, 0.99, facing) * (1 - smooth(0, 0.12, b));
    u.wet.value = mood.wet;
    u.frost.value = mood.frost;
    u.fog.value = mood.fog;
    u.night.value = lerp(night, 0, b);
    u.flash.value = this.flash;
    const velvet = ROOMS[watch.look], { inner, outer } = this.velvet, dusk = smooth(-6, 14, mood.sun) * dull;
    // The velvet changes slowly, so a new watch seems to bring its own light.
    [inner, outer].forEach((c, k) => mix(velvet.night[k], velvet.day[k], dusk).forEach((v, i) => (c[i] = ease(c[i], v * shown0, calm ? 99 : 5, dt))));
    u.inner.value.set(...mix(inner, BOX_ROOM.inner, b));
    u.outer.value.set(...mix(outer, BOX_ROOM.outer, b));
    u.glare.value.set(-0.25 + tilt.y * 3.2, 0.2 - tilt.x * 3);
    if (Number.isFinite(frame.room)) {
      const end = Math.min(frame.radius * 1.34, frame.room), start = Math.min(frame.radius * 1.08, end - frame.radius * 0.1);
      u.melt.value.set(start, end).multiplyScalar(dpr * (1 + b * 9));
    } else u.melt.value.set(1e6, 1e6 + 1);
    glass.draw(renderer);

    this.onframe(x, h);
  }
}

function coordinates({ lat, lon }: City) {
  const one = (v: number, plus: string, minus: string) => `${Math.abs(v).toFixed(2)}° ${v < 0 ? minus : plus}`;
  return `${one(lat, 'N', 'S')}  ${one(lon, 'E', 'W')}`;
}
