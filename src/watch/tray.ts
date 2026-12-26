import { CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, PlaneGeometry, RepeatWrapping, Shape, SRGBColorSpace } from 'three';
import { join, roundedRect } from './parts.ts';
import { std } from './metals.ts';
import { solid } from './watch.ts';

export const SLOTS = 6;
const WIDE = 31, TALL = 43, EDGE = 3.2, LABEL = 8;
/** Heights: the floor of the box, and the top of its wooden frame. */
export const FLOOR = -11, FRAME = -4.5;

export interface Grid {
  columns: number;
  rows: number;
  width: number;
  height: number;
  /** Middle of a watch, and the spot under it for its name. */
  slot(i: number): { x: number; y: number; label: number };
}
export function grid(columns: number): Grid {
  const rows = SLOTS / columns;
  return {
    columns,
    rows,
    width: columns * WIDE + EDGE,
    height: rows * TALL + EDGE,
    slot: (i) => {
      const x = ((i % columns) - (columns - 1) / 2) * WIDE, y = ((rows - 1) / 2 - Math.floor(i / columns)) * TALL + LABEL / 2 - 0.4;
      return { x, y, label: y - (TALL - LABEL) / 2 - LABEL / 2 + 0.4 };
    },
  };
}

function noise(size: number, draw: (g: CanvasRenderingContext2D) => void, colour = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  if (colour) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
/** Long uneven grain, dark on brown. */
const walnut = () =>
  noise(1024, (g) => {
    g.fillStyle = '#2c150d';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 900; i++) {
      const y = Math.random() * 1024, dark = Math.random() < 0.6;
      g.strokeStyle = dark ? `rgba(24,9,4,${Math.random() * 0.3})` : `rgba(170,98,62,${Math.random() * 0.16})`;
      g.lineWidth = 0.6 + Math.random() * 3.4;
      g.beginPath();
      g.moveTo(0, y);
      const bend = (Math.random() - 0.5) * 22;
      g.bezierCurveTo(340, y + bend, 680, y - bend, 1024, y);
      g.stroke();
    }
  });
const suede = () =>
  noise(
    256,
    (g) => {
      const p = g.createImageData(256, 256);
      for (let i = 0; i < p.data.length; i += 4) p.data.set([0, 0, 0].fill(120 + Math.random() * 110).concat(255), i);
      g.putImageData(p, 0, 0);
    },
    false,
  );

/** A walnut box with six suede places. It only appears when the camera pulls back. */
export class Tray {
  readonly group = new Group();
  private readonly wood = std({ map: walnut(), roughness: 0.24, envMapIntensity: 0.6, transparent: true });
  private readonly lining: MeshStandardMaterial;
  private readonly pads: MeshStandardMaterial;
  private made: Mesh[] = [];

  constructor() {
    const nap = suede();
    this.wood.map!.repeat.set(0.011, 0.02);
    this.lining = std({ color: '#3a1a16', bumpMap: nap, bumpScale: 1.4, roughness: 1, envMapIntensity: 0.35, transparent: true });
    this.pads = std({ color: '#54281f', bumpMap: nap, bumpScale: 1.4, roughness: 1, envMapIntensity: 0.4, transparent: true });
    nap.repeat.set(0.3, 0.3);
    this.group.visible = false;
  }
  build(g: Grid) {
    this.made.forEach((m) => (m.geometry.dispose(), m.removeFromParent()));
    const w = g.width, h = g.height, holeW = WIDE - EDGE, holeH = TALL - LABEL, frame = roundedRect(new Shape(), -w / 2, -h / 2, w, h, 4.5) as Shape;
    for (let i = 0; i < SLOTS; i++) {
      const { x, y } = g.slot(i);
      frame.holes.push(roundedRect(new Path(), x - holeW / 2, y - holeH / 2, holeW, holeH, 3));
    }
    const depth = FRAME - FLOOR, sides = new ExtrudeGeometry(frame, { depth, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 4, curveSegments: 16 }).translate(0, 0, FLOOR - 0.35);
    // A pillow with round ends for every watch to sit on.
    const side = new Shape(), long = 15.6, high = 7.4, bend = 6.2;
    side.moveTo(-long, 0);
    side.lineTo(long, 0);
    side.lineTo(long, high - bend);
    side.absarc(long - bend, high - bend, bend, 0, Math.PI / 2, false);
    side.absarc(-long + bend, high - bend, bend, Math.PI / 2, Math.PI, false);
    const pillow = new ExtrudeGeometry(side, { depth: 14.6, bevelEnabled: true, bevelSize: 0.9, bevelThickness: 1.5, bevelOffset: -0.9, bevelSegments: 8, curveSegments: 24 }).translate(0, 0, -7.3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    const floor = new Mesh(new PlaneGeometry(w - 1, h - 1), this.lining);
    floor.position.z = FLOOR + 0.05;
    floor.receiveShadow = true;
    const pads = Array.from({ length: SLOTS }, (_, i) => pillow.clone().translate(g.slot(i).x, g.slot(i).y, FLOOR));
    this.made = [solid(sides, this.wood), floor, solid(join(...pads), this.pads)];
    this.group.add(...this.made);
  }
  show(k: number) {
    this.group.visible = k > 0.001;
    for (const m of [this.wood, this.lining, this.pads]) m.opacity = k;
  }
}
