import {
  BoxGeometry, BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Path, Quaternion, RingGeometry, Shape, SphereGeometry, TorusGeometry, Vector3, type Material, type Texture,
} from 'three';
import { Spring, TAU, clamp, ease, lerp, smooth } from '../lib/math.ts';
import type { Usual } from '../weather/climate.ts';
import type { Engravings } from './engraving.ts';
import { metal, std } from './metals.ts';
import { disc, join, lathe, parts } from './parts.ts';
import type { Model } from './looks.ts';
import { DISPLAY, Pen } from './pen.ts';
import { polar } from './space.ts';
import { solid } from './watch.ts';

/** Size of a tooth: the radius of a wheel is its number of teeth times this, halved. */
const TOOTH = 0.2;
interface Wheel {
  teeth: number;
  /** Which wheel drives it, and in which direction from that wheel it sits (radians, counter-clockwise from right). */
  driver?: number;
  toward?: number;
  at?: [number, number];
  z: number;
  spokes: number;
  metal: Material;
}
const TRAIN: Wheel[] = [
  { teeth: 25, at: [-2.45, 2.3], z: -1.05, spokes: 0, metal: metal.copper },
  { teeth: 16, driver: 0, toward: 0.08, z: -1.0, spokes: 4, metal: metal.gold },
  { teeth: 22, driver: 1, toward: -1.12, z: -0.95, spokes: 5, metal: metal.copper },
  { teeth: 13, driver: 2, toward: -2.42, z: -0.9, spokes: 4, metal: metal.gold },
  { teeth: 9, driver: 3, toward: 3.18, z: -0.85, spokes: 3, metal: metal.steel },
];
/** Where each wheel sits, how large it is, and how it turns with the first one so that the teeth always meet. */
export const wheels = (() => {
  const out: { x: number; y: number; r: number; turn: (first: number) => number }[] = [];
  for (const w of TRAIN) {
    const r = (w.teeth * TOOTH) / 2;
    if (w.driver == null) {
      out.push({ x: w.at![0], y: w.at![1], r, turn: (first) => first });
      continue;
    }
    const d = out[w.driver], n = TRAIN[w.driver].teeth, a = w.toward!;
    out.push({
      x: d.x + Math.cos(a) * (d.r + r),
      y: d.y + Math.sin(a) * (d.r + r),
      r,
      turn: (first) => a + Math.PI - Math.PI / w.teeth + ((a - d.turn(first)) * n) / w.teeth,
    });
  }
  return out;
})();
const BALANCE = { x: -3.35, y: -1.95, r: 1.95 };

function gear(teeth: number, spokes: number) {
  const r = (teeth * TOOTH) / 2, tall = TOOTH * 0.52, s = new Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, at = (da: number, q: number): [number, number] => [Math.cos(a + (da * TAU) / teeth) * q, Math.sin(a + (da * TAU) / teeth) * q];
    s[i ? 'lineTo' : 'moveTo'](...at(-0.29, r - tall));
    s.lineTo(...at(-0.17, r));
    s.lineTo(...at(-0.07, r + tall * 0.9));
    s.lineTo(...at(0.07, r + tall * 0.9));
    s.lineTo(...at(0.17, r));
    s.lineTo(...at(0.29, r - tall));
  }
  s.closePath();
  const rim = r - tall - 0.2, hub = Math.max(0.24, r * 0.2);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU, b = a + TAU / spokes, hole = new Path(), outer = 0.085 / rim, inner = 0.085 / hub;
    hole.absarc(0, 0, rim, a + outer, b - outer, false);
    hole.absarc(0, 0, hub, b - Math.min(inner, 0.4), a + Math.min(inner, 0.4), true);
    hole.closePath();
    s.holes.push(hole);
  }
  return new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 });
}

/** A flat bar with round ends, from one point to another: the bridges that hold the wheels. */
function arm(x: number, y: number, x2: number, y2: number, r: number, r2: number, depth: number) {
  const s = new Shape(), a = Math.atan2(y2 - y, x2 - x);
  s.absarc(x, y, r, a + Math.PI / 2, a + Math.PI * 1.5, false);
  s.absarc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2, false);
  s.closePath();
  return withUV(new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 24 }));
}
/** Lets a flat pattern run on from one part to the next. */
function withUV(g: BufferGeometry) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / 20.8 + 0.5, p.getY(i) / 20.8 + 0.5], i * 2);
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/** A flat ribbon wound around the middle: the hairspring, and the mainspring in its barrel. */
function spiral(from: number, to: number, turns: number, half: number) {
  const N = turns * 70, pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = t * TAU * turns, r = lerp(from, to, t);
    for (const [dr, z] of [[-half, 0.05], [half, 0.05]]) pos.push(Math.cos(a) * (r + dr), Math.sin(a) * (r + dr), z);
    if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Room for 20 years and today. */
const BARS = 21, GAP = 0.5;
/** Where a year's bar stands. The ring leaves a gap at the bottom between the first and the last year. */
export const yearAngle = (i: number, count = BARS) => lerp(-Math.PI + GAP / 2, Math.PI - GAP / 2, (i + 0.5) / count);
const LOW = 7.25, HIGH = 9.4;

/** The see-through back: a running movement, and around it the same date in each of the last 20 years, with today beside them. */
export class Movement {
  readonly group = new Group();
  readonly grow = new Spring(0, 60, 0.9);
  picked = -1;
  private readonly gears: Mesh[] = [];
  private readonly balance = new Group();
  private readonly spring;
  private readonly ring = solid(lathe([[9.62, -1.5], [9.66, 0.02], [9.8, 0.14], [11.5, 0.14], [11.72, 0]]), metal.goldSatin);
  private readonly bars;
  private readonly ringPen = new Pen(2048, 12);
  private readonly scalePen = new Pen(1536);
  private wound = 0;
  private clock = 0;
  private data: { highs: number[]; low: number; high: number } | null = null;
  private lift: number[] = Array(BARS).fill(0);

  constructor(engraved: Engravings) {
    const { group } = this, striped = (map: Texture, o = {}) => std({ color: '#d9d5d0', metalness: 1, roughness: 0.3, normalMap: map, ...o });
    const plate = new Mesh(parts().circle, striped(engraved.pearls, { color: '#8d8680', roughness: 0.45 }));
    plate.position.z = -1.45;
    plate.receiveShadow = true;
    // A dark track for the years, so their bars stand out.
    const track = new Mesh(new RingGeometry(6.42, 9.75, 160), std({ color: '#2a1d19', metalness: 0.5, roughness: 0.55, envMapIntensity: 0.7 }));
    track.position.z = -1.36;
    track.receiveShadow = true;
    group.add(track, solid(new TorusGeometry(6.42, 0.07, 10, 160).translate(0, 0, -1.3), metal.copper));
    const bridge = striped(engraved.stripes);
    group.add(plate, this.ring);

    TRAIN.forEach((w, i) => {
      const { x, y } = wheels[i], m = solid(gear(w.teeth, w.spokes), w.metal);
      m.position.set(x, y, w.z);
      this.gears.push(m);
      group.add(m);
    });
    this.gears[0].add(solid(spiral(0.5, 1.9, 9, 0.045).translate(0, 0, 0.12), metal.steel, false), solid(new TorusGeometry(1.92, 0.05, 8, 80).translate(0, 0, 0.16), metal.gold));
    // One large bridge with a polished window over every wheel, and a slim finger in each window to hold it.
    const cover = new Shape(), [barrel, second, third, fourth, escape] = wheels;
    cover.absarc(0, 0, 6.3, 0, TAU, false);
    const windows: [number, number, number, number][] = [[barrel.x, barrel.y, 1.98, 2.3], [second.x, second.y, 1.22, 1.15], [third.x, third.y, 1.92, -0.35], [fourth.x, fourth.y, 1.06, -1.2], [BALANCE.x, BALANCE.y, 2.22, 0]];
    for (const [x, y, r] of windows) cover.holes.push(new Path().absarc(x, y, r, 0, TAU, true) as Path);
    const bevel = { bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.1, bevelOffset: -0.05, bevelSegments: 2, curveSegments: 44 };
    const top = solid(withUV(new ExtrudeGeometry(cover, { depth: 0.16, ...bevel })), bridge);
    top.position.z = -0.72;
    const fingers = windows.slice(0, 4).map(([x, y, r, a]) => arm(x, y, x + Math.cos(a) * (r + 0.25), y + Math.sin(a) * (r + 0.25), 0.4, 0.3, 0.1));
    const hold = solid(join(...fingers, arm(escape.x, escape.y, escape.x + 0.35, escape.y - 1.35, 0.36, 0.3, 0.1)), metal.brushed);
    hold.position.z = -0.7;
    const cock = solid(withUV(arm(BALANCE.x, BALANCE.y, -4.75, 0.35, 0.5, 0.62, 0.16).translate(0, 0, 0.5)), bridge);
    group.add(top, hold, cock);

    const ruby = std({ color: '#c4163a', roughness: 0.12, metalness: 0.1, emissive: '#7a0a20', emissiveIntensity: 0.5 }), cup = metal.gold;
    const pivots: [number, number, number][] = [...wheels.map(({ x, y }): [number, number, number] => [x, y, -0.5]), [BALANCE.x, BALANCE.y, 0.76]];
    group.add(
      new Mesh(join(...pivots.map(([x, y, z]) => new SphereGeometry(0.2, 24, 12).scale(1, 1, 0.45).translate(x, y, z))), ruby),
      solid(join(...pivots.map(([x, y, z]) => new TorusGeometry(0.26, 0.05, 10, 32).translate(x, y, z))), cup),
    );
    const screws: [number, number, number, number][] = [[-5.35, 2.95, -0.44, 0.5], [0.35, 4.9, -0.44, 1.2], [4.75, 2.6, -0.44, 2.4], [4.1, -3.7, -0.44, 0.1], [-1.35, -5.5, -0.44, 1.9], [0.2, -0.35, -0.44, 2.2], [-4.75, 0.35, 0.74, 0.8]];
    group.add(solid(join(...screws.map(([x, y, z]) => disc(0.3, 0.12, 36).translate(x, y, z))), metal.steel));
    group.add(new Mesh(join(...screws.map(([x, y, z, a]) => new BoxGeometry(0.54, 0.08, 0.02).rotateZ(a).translate(x, y, z + 0.06))), metal.dark));

    // Balance: the part that swings and keeps the time.
    const spokes = new BoxGeometry(BALANCE.r * 2 - 0.1, 0.16, 0.1), weights = Array.from({ length: 12 }, (_, i) => disc(0.1, 0.2, 16).translate(...(polar((i / 12) * TAU, BALANCE.r + 0.1) as [number, number]), 0));
    this.balance.add(solid(join(new TorusGeometry(BALANCE.r, 0.11, 12, 96), spokes, spokes.clone().rotateZ(Math.PI / 2), ...weights), metal.gold));
    this.balance.position.set(BALANCE.x, BALANCE.y, 0.2);
    this.spring = new Mesh(spiral(0.22, 1.12, 6, 0.012), metal.steel);
    this.spring.position.set(BALANCE.x, BALANCE.y, 0.34);
    group.add(this.balance, this.spring);

    this.bars = new InstancedMesh(new BoxGeometry(0.42, 1, 0.2).translate(0, 0.5, 0), new MeshStandardMaterial({ metalness: 0.55, roughness: 0.32 }), BARS);
    this.bars.castShadow = true;
    this.bars.frustumCulled = false;
    group.add(this.bars);

    const flat = (pen: Pen, extent: number, z: number) => {
      const m = new Mesh(parts().circle, std({ map: pen.texture, transparent: true, roughness: 0.7, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -2, emissive: '#fff', emissiveMap: pen.texture, emissiveIntensity: 0.12 }));
      m.scale.setScalar(extent / 10.4);
      m.position.z = z;
      group.add(m);
    };
    flat(this.ringPen, 12, 0.225);
    flat(this.scalePen, 10.4, -1.3);
    this.group.position.z = -2.9;
    this.group.rotation.y = Math.PI;
    this.engrave('');
  }

  /** Gives the back the same gold as the front. */
  dress(m: Model['metal']) {
    this.ring.material = metal[`${m}Satin`];
  }
  /** Writes around the gold ring. */
  engrave(place: string) {
    const p = this.ringPen;
    p.clear();
    p.ringText('SkyCast', 10.42, 0, 0.78, { font: DISPLAY, weight: 400, colour: '#3a1f10', gap: 0.08 });
    if (place) p.ringText(place, 10.42, Math.PI, 0.52, { weight: 500, colour: '#3a1f10', gap: 0.07, foot: true });
    p.done();
  }

  /** Stands up a bar for every year, and a red one for the day itself. */
  setYears(usual: Usual | null, hi: number, name: string) {
    const p = this.scalePen;
    p.clear();
    this.data = null;
    if (usual) {
      const highs = [...usual.years.map((y) => y.hi), hi], n = highs.length;
      this.data = { highs, low: Math.min(...highs) - 4, high: Math.max(...highs) + 0.5 };
      highs.forEach((_, i) => {
        const last = i === n - 1, year = usual.years[i]?.year;
        this.bars.setColorAt(i, new Color(last ? '#ff5a38' : '#f3dcae'));
        if (!last && i % 5) return;
        const a = yearAngle(i, n), [x, y] = polar(a, 6.78), down = Math.cos(a) < 0;
        p.text(last ? name : `${year}`, x, y, 0.46, { weight: 600, colour: last ? '#ff8a6c' : '#fff1e2', turn: down ? a + Math.PI : a });
      });
      if (this.bars.instanceColor) this.bars.instanceColor.needsUpdate = true;
    }
    p.done();
    this.grow.jump(0);
    this.grow.goal = 1;
  }
  private reach(t: number) {
    const { low, high } = this.data!;
    return lerp(LOW, HIGH, clamp((t - low) / (high - low)));
  }

  /** `h` is the hour, which winds the wheels. */
  update(dt: number, h: number, still: boolean) {
    if (!still) this.clock += dt;
    // Five beats a second, like a real movement: the escape wheel lets one tooth by at each beat.
    const beat = this.clock * 5, part = smooth(0.55, 1, beat % 1);
    this.wound = -(Math.floor(beat) + part) * 0.0045 - h * 0.35;
    wheels.forEach((w, i) => (this.gears[i].rotation.z = w.turn(this.wound)));
    const swing = Math.sin(beat * Math.PI) * 2.2;
    this.balance.rotation.z = still ? 0 : swing;
    this.spring.scale.setScalar(still ? 1 : 1 + swing * 0.05);
    this.spring.rotation.z = still ? 0 : swing * 0.35;

    if (!this.data) {
      this.bars.count = 0;
      return;
    }
    still ? this.grow.jump(1) : this.grow.step(dt);
    const { highs } = this.data, at = new Vector3(), q = new Quaternion(), size = new Vector3(), m = new Matrix4(), axis = new Vector3(0, 0, 1);
    this.bars.count = highs.length;
    highs.forEach((hi, i) => {
      const a = yearAngle(i, highs.length), up = clamp(this.grow.x * 1.9 - (i / highs.length) * 0.9, 0, 1.1), [x, r] = polar(a, LOW);
      this.lift[i] = ease(this.lift[i], i === this.picked ? 1 : 0, 14, dt);
      const wide = 1 + this.lift[i] * 0.9;
      m.compose(at.set(x, r, lerp(-0.9, -0.55, up) + this.lift[i] * 0.4), q.setFromAxisAngle(axis, -a), size.set(wide, Math.max(0.01, (this.reach(hi) - LOW) * up), wide));
      this.bars.setMatrixAt(i, m);
    });
    this.bars.instanceMatrix.needsUpdate = true;
  }
}
