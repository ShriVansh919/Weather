import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Path, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU } from '../lib/math.ts';
import { EXTENT, MOON, OPEN, angleOf } from './space.ts';

/** Joins shapes that share a material, so they are drawn in one go. */
export function join(...list: BufferGeometry[]) {
  return mergeGeometries(
    list.map((g) => {
      const n = g.index ? g.toNonIndexed() : g.clone();
      for (const name in n.attributes) if (name !== 'position' && name !== 'normal') n.deleteAttribute(name);
      return n;
    }),
  )!;
}
export const disc = (r: number, depth: number, sides = 48) => new CylinderGeometry(r, r, depth, sides).rotateX(Math.PI / 2);
/** Turns an outline of [radius, z] around the middle. */
export const lathe = (points: [number, number][], sides = 160) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)).reverse(), sides).rotateX(Math.PI / 2);
export function roundedRect(s: Shape | Path, x: number, y: number, w: number, h: number, r: number) {
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
/** A pointed hand from y = `from` to `to`, with a ridge down the middle that splits the light. */
export function blade(from: number, to: number, half: number, ridge: number, widest = 0.25) {
  const at = from + (to - from) * widest, T = [0, to, 0], B = [0, from, 0], R = [half, at, 0], L = [-half, at, 0], M = [0, at, ridge];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([T, L, M, T, M, R, B, M, L, B, R, M].flat(), 3));
  g.computeVertexNormals();
  return g;
}

/** A disc whose texture coordinates are watch units, whatever its size. */
function circle(r: number) {
  const g = new CircleGeometry(r, 128), p = g.attributes.position, uv = g.attributes.uv as BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / (EXTENT * 2) + 0.5, p.getY(i) / (EXTENT * 2) + 0.5);
  return g;
}

/** The four horns that hold the strap: one smooth skin, bent down towards the wrist so the light runs along it. */
function lugs() {
  const from = 6.4, to = 14.9, STEPS = 72, CORNER = 8, radius = 0.72, bottom = -2.85, top = -0.62;
  const one = (mx: number, my: number) => {
    const pos: number[] = [], index: number[] = [], around = 4 * (CORNER + 1);
    for (let j = 0; j <= STEPS; j++) {
      // Steps get shorter towards the tip, where it rounds off.
      const y = from + (to - from) * (1 - (1 - j / STEPS) ** 1.6), tip = Math.min(1, (to - y) / 0.75), round = Math.sqrt(Math.max(0, 1 - (1 - tip) ** 2));
      // Low down the inner edge follows the round case, so nothing shows inside the ring at the back.
      const inner = Math.max(6.5, Math.sqrt(Math.max(0, 10.3 ** 2 - y ** 2))), outer = 9.35 - 1.5 * ((y - from) / (to - from)) ** 2, half = ((outer - inner) / 2) * (0.35 + 0.65 * round) * (tip > 0 ? 1 : 0.2);
      const cx = (inner + outer) / 2, bend = 0.045 * Math.max(0, y - 7.5) ** 2, cz = (top + bottom) / 2 - bend, tall = ((top - bottom) / 2) * (0.3 + 0.7 * round), r = Math.min(radius, half * 0.9, tall * 0.9);
      for (let i = 0; i < around; i++) {
        const quarter = Math.floor(i / (CORNER + 1)), a = ((quarter + (i % (CORNER + 1)) / CORNER) * Math.PI) / 2, sx = quarter === 0 || quarter === 3 ? 1 : -1, sz = quarter < 2 ? 1 : -1;
        pos.push((cx + sx * (half - r) + Math.cos(a) * r) * mx, y * my, cz + sz * (tall - r) + Math.sin(a) * r);
        if (j === STEPS) continue;
        const k = j * around + i, n = j * around + ((i + 1) % around), quad = [k, n, k + around, n, n + around, k + around];
        index.push(...(mx * my > 0 ? quad.reverse() : quad));
      }
    }
    // Close the tip.
    const last = STEPS * around;
    for (let i = 1; i < around - 1; i++) index.push(...(mx * my > 0 ? [last, last + i, last + i + 1] : [last, last + i + 1, last + i]));
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  return join(one(1, 1), one(-1, 1), one(1, -1), one(-1, -1));
}

function crown() {
  const s = new Shape();
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240) * TAU, r = 1.28 + 0.1 * Math.max(-0.35, Math.cos(a * 40));
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return join(
    new ExtrudeGeometry(s, { depth: 1.25, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 3 }).rotateY(Math.PI / 2),
    new CylinderGeometry(0.72, 0.72, 1, 40).rotateZ(Math.PI / 2).translate(-0.2, 0, 0),
  );
}

/** Applied hour markers: long cut batons, a pair at noon, and a small round one at every hour between. */
function markers() {
  const baton = (length: number, x = 0) => {
    const g = new CylinderGeometry(0.4, 0.72, 1, 4, 1).toNonIndexed().rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(0.2, length, 0.17);
    g.computeVertexNormals();
    return g.translate(x, 8.66, 0.085);
  };
  const stud = new SphereGeometry(0.11, 14, 8).scale(1, 1, 0.8);
  return join(
    ...Array.from({ length: 24 }, (_, h) => (h === 12 ? join(baton(0.62, -0.19), baton(0.62, 0.19)) : h % 3 ? stud.clone().translate(0, 8.66, 0.03) : baton(0.62)).rotateZ(-angleOf(h))),
  );
}

/** Sharp facets instead of smooth skin. */
function faceted(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  n.computeVertexNormals();
  return n;
}
/** The three bezels. All share the lip around the crystal and the outer edge, and differ in between. */
const LIP: [number, number][] = [[10.28, 0], [10.29, 0.7], [10.36, 0.92], [10.5, 1.0], [10.62, 0.92]];
/** Cut all around into narrow gold prisms. */
function fluted() {
  const N = 132, pos: number[] = [];
  const at = (i: number, r: number, z: number) => { const a = (i / (N * 2)) * TAU, up = i % 2 ? 0.13 : -0.05; return [Math.sin(a) * (r + up * 0.5), Math.cos(a) * (r + up * 0.5), z + up]; };
  const rows: [number, number][] = [[10.62, 0.9], [11.12, 0.72], [11.62, 0.22]];
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < N * 2; i++) {
      const [a, b, c, d] = [at(i, ...rows[j]), at(i + 1, ...rows[j]), at(i, ...rows[j + 1]), at(i + 1, ...rows[j + 1])];
      pos.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return join(lathe(LIP, 240), g, lathe([[11.58, -0.02], [11.74, 0.1], [11.84, 0], [11.86, -0.2]], 240));
}
/** Two polished steps, with a channel between them for the stones. */
const jewelled = () => join(
  lathe(LIP, 240), lathe([[10.6, 0.93], [10.66, 0.6]], 240), lathe([[10.64, 0.6], [11.12, 0.52]], 240), lathe([[11.1, 0.5], [11.14, 0.74], [11.24, 0.82], [11.42, 0.72], [11.66, 0.42], [11.82, 0.08], [11.86, -0.2]], 240),
);
function stones() {
  const N = 150, r = 10.88, one = faceted(join(new CylinderGeometry(0.1, 0.2, 0.12, 8, 1), new CylinderGeometry(0.2, 0.17, 0.08, 8, 1).translate(0, -0.1, 0)).rotateX(Math.PI / 2));
  return join(...Array.from({ length: N }, (_, i) => one.clone().rotateZ(i * 0.7).rotateX(Math.sin(i * 12.9) * 0.22).rotateY(Math.sin(i * 7.7) * 0.22).translate(0, r, 0.72).rotateZ((i / N) * TAU)));
}
/** A rounded ring with a row of fine beads on each side. */
function beaded() {
  const row = (r: number, z: number, size: number, n: number) => {
    const bead = new SphereGeometry(size, 9, 6);
    return Array.from({ length: n }, (_, i) => bead.clone().translate(0, r, z).rotateZ((i / n) * TAU));
  };
  return join(lathe([[10.28, 0], [10.29, 0.62], [10.36, 0.74], [10.6, 0.7]], 240), ...row(10.52, 0.76, 0.125, 260), lathe([[10.62, 0.6], [10.72, 0.8], [10.98, 0.92], [11.26, 0.78], [11.48, 0.42]], 240), ...row(11.58, 0.3, 0.135, 264), lathe([[11.5, 0.3], [11.76, 0.12], [11.86, -0.2]], 240));
}

export const WINDOW = { y: 3.65, x: 0.84 };
function rings() {
  const o = roundedRect(new Shape(), -1.78, 3.16, 3.56, 2.38, 0.24) as Shape;
  for (const x of [-1.56, 0.12]) o.holes.push(roundedRect(new Path(), x, 3.38, 1.44, 1.94, 0.1));
  return join(
    new ExtrudeGeometry(o, { depth: 0.1, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.06, bevelSegments: 3 }).translate(0, WINDOW.y - 4.35, 0.03),
    lathe([[MOON.r - 0.02, 0.01], [MOON.r + 0.02, 0.12], [MOON.r + 0.1, 0.16], [MOON.r + 0.2, 0.1], [MOON.r + 0.24, 0.01]], 120).translate(MOON.x, MOON.y, 0),
    // Thin gold wires around the engraved middle and inside the ring of hours.
    new TorusGeometry(6.06, 0.035, 8, 200),
  );
}

/** One half of the strap. It lies flat, and has a second shape that curls over a cushion. */
export const STRAP = { from: 10.4, length: 22, bend: 6.4 };
function strap() {
  const { from, length, bend } = STRAP, g = new PlaneGeometry(12.4, length, 24, 48), p = g.attributes.position as BufferAttribute, curl = p.clone();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), s = p.getY(i) + length / 2, thick = 1.0 * Math.sqrt(Math.max(0, 1 - (x / 6.24) ** 6));
    const t = Math.min(s / bend, Math.PI / 2), rest = Math.max(0, s - (bend * Math.PI) / 2);
    p.setXYZ(i, x, from + s, thick - 2.1);
    curl.setXYZ(i, x, from + (bend + thick) * Math.sin(t), -2.1 - bend + (bend + thick) * Math.cos(t) - rest);
  }
  g.computeVertexNormals();
  const other = g.clone();
  other.setAttribute('position', curl);
  other.computeVertexNormals();
  g.morphAttributes = { position: [curl], normal: [other.attributes.normal as BufferAttribute] };
  return g;
}

function build() {
  return {
    circle: circle(EXTENT - 0.05),
    opened: circle(OPEN),
    bezels: { fluted: fluted(), jewelled: jewelled(), beaded: beaded() },
    stones: stones(),
    /** The sloping ring between the crystal and the dial. */
    flange: lathe([[10.02, 0.02], [10.1, 0.12], [10.3, 0.5]], 240),
    band: lathe([[11.8, -0.2], [11.98, -0.3], [12.06, -0.5], [12.08, -2.3], [11.98, -2.6], [11.6, -2.9]], 240),
    lugs: lugs(),
    crown: crown(),
    markers: markers(),
    rings: rings(),
    strap: strap(),
    drum: new PlaneGeometry(1.5, 2),
    minus: new BoxGeometry(0.62, 0.17, 0.1),
    hundred: new BoxGeometry(0.19, 1.36, 0.1),
    // The hour hand is slim over the temperature window, then a leaf that stops just short of the number it points at.
    hour: join(blade(0.2, 5.6, 0.13, 0.09, 0.75), blade(4.55, 6.6, 0.44, 0.22, 0.32), lathe([[0, 0.3], [0.2, 0.28], [0.42, 0.16], [0.5, 0.02]], 48)),
    hourGlow: blade(4.95, 6.2, 0.19, 0.03, 0.33).translate(0, 0, 0.165),
    pin: new SphereGeometry(0.17, 24, 12),
    moon: new CircleGeometry(1.32, 80),
  };
}
let made: ReturnType<typeof build> | null = null;
/** Every shape of the watch, built once and shared by all watches. */
export const parts = () => (made ??= build());
