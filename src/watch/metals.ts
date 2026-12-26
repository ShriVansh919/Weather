import { CanvasTexture, DoubleSide, MeshStandardMaterial, SRGBColorSpace, Vector2, type MeshStandardMaterialParameters } from 'three';
import { clamp, lerp, smooth } from '../lib/math.ts';
import { MODELS, type Look } from './looks.ts';

export const std = (o: MeshStandardMaterialParameters) => new MeshStandardMaterial(o);

/** Metals shared by every watch and by the movement. */
export const metal = {
  steel: std({ color: '#ebe9e6', metalness: 1, roughness: 0.15 }),
  brushed: std({ color: '#dedbd7', metalness: 1, roughness: 0.27 }),
  dark: std({ color: '#4a1f18', metalness: 1, roughness: 0.2 }),
  gold: std({ color: '#ffd28a', metalness: 1, roughness: 0.13 }),
  rose: std({ color: '#f6b08e', metalness: 1, roughness: 0.13 }),
  goldSatin: std({ color: '#f3c27c', metalness: 1, roughness: 0.3 }),
  roseSatin: std({ color: '#eaa583', metalness: 1, roughness: 0.3 }),
  copper: std({ color: '#f0906a', metalness: 1, roughness: 0.24 }),
  red: std({ color: '#d9432a', roughness: 0.32, metalness: 0.2 }),
  /** Cut stones: every facet mirrors something else. */
  stone: std({ color: '#fffdf8', metalness: 0.92, roughness: 0.03, envMapIntensity: 1.7, flatShading: true, emissive: '#fff4e4', emissiveIntensity: 0.22 }),
};

const W = 512, H = 1024;
let hide: { shade: HTMLCanvasElement; slopes: CanvasTexture } | null = null;
/** Alligator: large square scales down the middle, smaller round ones at the sides. */
function alligator() {
  if (hide) return hide;
  const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), fx = smooth(0, 1, x - i), fy = smooth(0, 1, y - j);
    return lerp(lerp(hash(i, j), hash(i + 1, j), fx), lerp(hash(i, j + 1), hash(i + 1, j + 1), fx), fy) - 0.5;
  };
  // Columns across the strap, and how tall a scale is in each, all in texture pixels.
  const edges = [-20, 48, 108, 176, 336, 404, 464, 532], tall = [34, 40, 50, 84, 50, 40, 34];
  const field = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const wx = x + noise(x / 60, y / 46) * 26 + noise(x / 17, y / 17) * 5, wy = y + noise(x / 70 + 9, y / 60) * 24 + noise(x / 15 + 5, y / 15) * 5;
      let c = 0;
      while (c < tall.length - 1 && wx > edges[c + 1]) c++;
      const row = wy / tall[c] + hash(c, 3), k = Math.floor(row), split = c === 3 && hash(k, 8) > 0.45 ? 256 + (hash(k, 5) - 0.5) * 50 : 0;
      const left = split && wx > split ? split : edges[c], right = split && wx <= split ? split : edges[c + 1];
      const dx = Math.min(wx - left, right - wx), dy = Math.min(row - k, 1 - row + k) * tall[c];
      // Round the corners by adding up both distances like a soft minimum.
      const d = Math.max(0, -Math.log(Math.exp(-dx / 5) + Math.exp(-dy / 5)) * 5);
      field[y * W + x] = 1 - Math.exp(-d / 5.5) + d * 0.006 + noise(x / 3, y / 5) * 0.03;
    }
  const make = () => Object.assign(document.createElement('canvas'), { width: W, height: H }), shade = make(), bumps = make();
  const g = shade.getContext('2d')!, b = bumps.getContext('2d')!, light = g.createImageData(W, H), slope = b.createImageData(W, H);
  const at = (x: number, y: number) => field[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, sx = (at(x - 1, y) - at(x + 1, y)) * 3.2, sy = (at(x, y + 1) - at(x, y - 1)) * 3.2, n = Math.hypot(sx, sy, 1), v = 255 * lerp(0.34, 1, clamp(at(x, y)));
      light.data.set([v, v, v, 255], i);
      slope.data.set([(sx / n) * 127 + 128, (sy / n) * 127 + 128, (1 / n) * 127 + 128, 255], i);
    }
  g.putImageData(light, 0, 0);
  b.putImageData(slope, 0, 0);
  const slopes = new CanvasTexture(bumps);
  slopes.anisotropy = 8;
  return (hide = { shade, slopes });
}
function leather(colour: string, thread: string) {
  const { shade, slopes } = alligator(), c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = W;
  c.height = H;
  g.fillStyle = colour;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(shade, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.lineCap = 'round';
  g.setLineDash([13, 11]);
  for (const x of [27, W - 27])
    for (const [colour, width, dx] of [['#0008', 9, 1.5], [thread, 5, 0]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x + dx, 0);
      g.lineTo(x + dx, H);
      g.stroke();
    }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return std({ map, normalMap: slopes, normalScale: new Vector2(0.62, 0.62), roughness: 0.34, envMapIntensity: 0.8, side: DoubleSide });
}

const made = new Map<Look, MeshStandardMaterial>();
export function strapMaterial(id: Look) {
  if (!made.has(id)) made.set(id, leather(MODELS[id].strap, MODELS[id].thread));
  return made.get(id)!;
}
