import { CanvasTexture, NoColorSpace, SRGBColorSpace } from 'three';
import { TAU } from '../lib/math.ts';
import { EXTENT, polar } from './space.ts';

/** Numbers and names are set in the display face, small words in the plain one. */
export const DISPLAY = 'Gilda Display';
/** Draws on a square texture in watch units, with y pointing up. */
export class Pen {
  readonly g: CanvasRenderingContext2D;
  readonly texture: CanvasTexture;
  /** Pixels per watch unit. */
  readonly k: number;
  constructor(
    readonly size: number,
    extent = EXTENT,
    /** Sent to the graphics card as it is, without converting colours, which is far quicker. The shader converts instead. */
    raw = false,
  ) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    this.g = c.getContext('2d')!;
    this.k = size / (extent * 2);
    this.texture = new CanvasTexture(c);
    this.texture.colorSpace = raw ? NoColorSpace : SRGBColorSpace;
    this.texture.premultiplyAlpha = raw;
    this.texture.anisotropy = 8;
  }
  x(x: number) {
    return this.size / 2 + x * this.k;
  }
  y(y: number) {
    return this.size / 2 - y * this.k;
  }
  clear(colour?: string) {
    this.g.clearRect(0, 0, this.size, this.size);
    if (!colour) return;
    this.g.fillStyle = colour;
    this.g.fillRect(0, 0, this.size, this.size);
  }
  line(x: number, y: number, x2: number, y2: number, width: number, colour: string) {
    const { g } = this;
    g.strokeStyle = colour;
    g.lineWidth = width * this.k;
    g.beginPath();
    g.moveTo(this.x(x), this.y(y));
    g.lineTo(this.x(x2), this.y(y2));
    g.stroke();
  }
  /** A short line pointing away from (cx, cy). */
  tick(a: number, r: number, r2: number, width: number, colour: string, cx = 0, cy = 0) {
    const [x, y] = polar(a, r), [x2, y2] = polar(a, r2);
    this.line(cx + x, cy + y, cx + x2, cy + y2, width, colour);
  }
  /** Part of a ring, clockwise from angle a to b, where 0 is the top. */
  arc(r: number, width: number, colour: string, a = 0, b = TAU, cx = 0, cy = 0) {
    const { g } = this;
    g.strokeStyle = colour;
    g.lineWidth = width * this.k;
    g.beginPath();
    g.arc(this.x(cx), this.y(cy), r * this.k, a - TAU / 4, b - TAU / 4);
    g.stroke();
  }
  dot(x: number, y: number, r: number, colour: string) {
    const { g } = this;
    g.fillStyle = colour;
    g.beginPath();
    g.arc(this.x(x), this.y(y), r * this.k, 0, TAU);
    g.fill();
  }
  /** A closed or open path through points given as [angle, radius]. */
  path(points: [number, number][], closed = false) {
    const { g } = this;
    g.beginPath();
    for (const [a, r] of points) {
      const [x, y] = polar(a, r);
      g.lineTo(this.x(x), this.y(y));
    }
    if (closed) g.closePath();
  }
  width(s: string, size: number, weight = 500, font = 'Jost') {
    this.g.font = `${weight} ${size * this.k}px "${font}"`;
    this.g.letterSpacing = '0px';
    return this.g.measureText(s).width / this.k;
  }
  text(s: string, x: number, y: number, size: number, o: { weight?: number; colour?: string; turn?: number; align?: CanvasTextAlign; gap?: number; halo?: string; font?: string; shadow?: string; heavy?: number } = {}) {
    const { g, k } = this, { font = 'Jost', shadow, heavy = 0, weight = 500, colour = '#000', turn = 0, align = 'center', gap = 0, halo } = o;
    g.save();
    g.translate(this.x(x), this.y(y));
    g.rotate(turn);
    g.font = `${weight} ${size * k}px "${font}"`;
    g.letterSpacing = `${gap * k}px`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    if (halo) {
      g.strokeStyle = halo;
      g.lineJoin = 'round';
      g.lineWidth = size * k * 0.45;
      g.strokeText(s, 0, size * k * 0.06);
    }
    if (shadow) {
      g.fillStyle = shadow;
      g.fillText(s, (gap * k) / 2 + 0.035 * k, size * k * 0.06 + 0.05 * k);
    }
    g.fillStyle = colour;
    g.fillText(s, (gap * k) / 2, size * k * 0.06);
    if (heavy) {
      // A fine typeface needs a little more ink to be read from afar.
      g.strokeStyle = colour;
      g.lineWidth = heavy * k;
      g.strokeText(s, (gap * k) / 2, size * k * 0.06);
    }
    g.restore();
  }
  /** Text bent along a ring around angle `at`. With `foot` the letters stand on the rim, for the lower half. */
  ringText(s: string, r: number, at: number, size: number, { gap = 0, foot = false, ...o }: { weight?: number; colour?: string; gap?: number; foot?: boolean; font?: string } = {}) {
    const widths = [...s].map((ch) => this.width(ch, size, o.weight, o.font) + gap), way = foot ? -1 : 1;
    let a = at - (way * widths.reduce((sum, w) => sum + w, 0)) / 2 / r;
    [...s].forEach((ch, i) => {
      const mid = a + (way * widths[i]) / 2 / r, [x, y] = polar(mid, r);
      this.text(ch, x, y, size, { ...o, turn: foot ? mid + Math.PI : mid });
      a += (way * widths[i]) / r;
    });
  }
  done() {
    this.texture.needsUpdate = true;
  }
}
