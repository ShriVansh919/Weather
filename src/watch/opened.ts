import { CanvasTexture, Color, Group, Mesh, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { Spring, clamp, lerp, smooth } from '../lib/math.ts';
import type { MeasureId, Told } from '../weather/measures.ts';
import type { Weather } from '../weather/forecast.ts';
import type { Units } from '../weather/units.ts';
import { printChart } from './charts.ts';
import type { Engravings } from './engraving.ts';
import type { Model } from './looks.ts';
import { metal, std } from './metals.ts';
import { blade, disc, join, parts } from './parts.ts';
import { DISPLAY, Pen } from './pen.ts';
import { CREAM } from './print.ts';
import { EXTENT, MOON, OPEN, angleOf } from './space.ts';
import { MOON_SIZE, solid } from './watch.ts';
import { Wipe, pair, paintWith } from './wipe.ts';

/** A small dial that has grown to fill the watch and shows one measure over the whole day. */
export class Opened {
  readonly group = new Group();
  id: MeasureId | null = null;
  readonly size = new Spring(0, 110, 0.86);
  private sky = 0;
  private from: readonly [number, number, number] = [0, 0, 0.01];
  private readonly pens = [new Pen(1536, EXTENT, true), new Pen(1536, EXTENT, true)];
  private readonly prints = pair(this.pens[0].texture, this.pens[1].texture);
  private readonly wipe = new Wipe();
  private readonly pointer = new Group();
  private readonly c = document.createElement('canvas');
  private readonly words = new CanvasTexture(this.c);
  private readonly rim;
  private readonly text;
  private said = '';
  private key = '';

  constructor(engraved: Engravings) {
    const plate = paintWith(
      std({ normalMap: engraved.rings, metalness: 0.1, roughness: 0.6, envMapIntensity: 0.4, emissive: new Color(CREAM), emissiveIntensity: 1 }),
      { wipe: this.wipe.state, was: this.prints.was, is: this.prints.is },
      'uniform sampler2D was,is;',
      'vec2 at=vP/20.8+.5; diffuseColor.rgb=printed(mix(texture2D(was,at),texture2D(is,at),fresh())).rgb;',
      // The print gives off a little light of its own, so the chart also reads at night.
      'totalEmissiveRadiance=diffuseColor.rgb*.34;',
    );
    const face = new Mesh(parts().opened, plate);
    face.receiveShadow = true;
    this.rim = solid(new TorusGeometry(OPEN, 0.1, 14, 160), metal.gold);
    this.c.width = 1024;
    this.c.height = 640;
    this.words.colorSpace = SRGBColorSpace;
    this.words.anisotropy = 8;
    this.text = new Mesh(new PlaneGeometry(8.6, 5.375), std({ map: this.words, transparent: true, roughness: 0.8, emissive: '#fff', emissiveMap: this.words, emissiveIntensity: 0.4 }));
    this.text.position.z = 0.03;
    this.pointer.add(solid(join(blade(4.45, 8.65, 0.17, 0.1, 0.18), disc(0.2, 0.1).translate(0, 4.7, 0.03)), metal.red, false));
    this.pointer.position.z = 0.12;
    this.group.add(face, this.rim, this.text, this.pointer);
    this.group.visible = false;
  }

  /** Opens a measure, swaps to it if another one is open, or closes with null. */
  show(id: MeasureId | null) {
    if (id && !this.id) this.from = id === 'sky' ? [MOON.x, MOON.y, MOON.r] : [0, 0, 0.01];
    if (id && this.size.x < 0.02) this.key = '';
    this.id = id;
    this.size.goal = id ? 1 : 0;
  }
  /** Prints the chart when the day, city, measure, look or units changed. */
  print(w: Weather, day: number, look: Model, units: Units, h: number) {
    if (!this.id) return;
    const key = [this.id, w.city.lat, w.city.lon, w.hours[day * 24].aqi, day, look.name, units.system].join();
    if (key === this.key) return;
    const fresh = !this.key;
    this.key = key;
    this.wipe.finish();
    [this.prints.was.value, this.prints.is.value] = [this.prints.is.value, this.prints.was.value];
    const pen = this.pens.find((p) => p.texture === this.prints.is.value)!;
    printChart(pen, this.id, w, day, look, units);
    pen.done();
    this.rim.material = metal[look.metal];
    if (!fresh) this.wipe.start(angleOf(h % 24), 1, 0.8);
  }
  private write({ name, figure, line }: Told) {
    const said = [name, figure, line].join('|');
    if (said === this.said) return;
    this.said = said;
    const g = this.c.getContext('2d')!, x = 512;
    g.clearRect(0, 0, 1024, 640);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#e9c883';
    g.font = '500 72px Jost';
    if (figure) g.fillText(name, x, 120);
    g.fillStyle = CREAM;
    g.font = `400 ${figure.length > 3 ? 260 : 310}px "${DISPLAY}"`;
    g.letterSpacing = '-4px';
    g.fillText(figure, x - 2, 420);
    g.letterSpacing = '0px';
    g.font = '500 68px Jost';
    g.fillText(line, x, figure ? 540 : 606, 1000);
    this.words.needsUpdate = true;
  }

  /** `moon` travels from its small window to the middle when the sky is open. */
  update(dt: number, h: number, told: Told | null, moon: Mesh, still: boolean) {
    if (still) this.size.jump(this.size.goal);
    else this.size.step(dt);
    this.wipe.step(still ? 9 : dt);
    const k = clamp(this.size.x, 0, 1.2), [x, y, r] = this.from, open = k > 0.004;
    this.group.visible = open;
    this.sky = still ? (this.id === 'sky' ? 1 : 0) : lerp(this.sky, this.id === 'sky' ? 1 : 0, 1 - Math.exp(-9 * dt));
    const m = open ? this.sky * clamp(k, 0, 1) : 0;
    moon.position.set(lerp(MOON.x, 0, m), lerp(MOON.y, 0.85, m), m > 0.01 ? lerp(0.05, 1.12, smooth(0, 0.2, m)) : 0.05);
    moon.scale.setScalar(lerp(MOON_SIZE, 1.75, m));
    if (!open) return;
    this.group.position.set(lerp(x, 0, k), lerp(y, 0, k), lerp(0.03, 0.96, smooth(0, 0.35, k)));
    this.group.scale.setScalar(lerp(r / OPEN, 1, k));
    if (told) this.write(told);
    this.text.visible = !!told;
    this.pointer.rotation.z = -angleOf(h % 24);
    this.pointer.visible = k > 0.4;
  }
}
