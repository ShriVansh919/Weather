import {
  CanvasTexture, Color, CustomBlending, Group, Mesh, OneFactor, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Vector2, ZeroFactor, type BufferGeometry, type Material, type Texture,
} from 'three';
import { Spring, lerp, smooth } from '../lib/math.ts';
import type { Moment, Weather } from '../weather/forecast.ts';
import type { Units } from '../weather/units.ts';
import type { Engravings } from './engraving.ts';
import { MODELS, type Look, type Model } from './looks.ts';
import { metal, std, strapMaterial } from './metals.ts';
import { WINDOW, parts } from './parts.ts';
import { DISPLAY, Pen } from './pen.ts';
import { printDial } from './print.ts';
import { EXTENT, MOON, angleOf } from './space.ts';
import { WIPE, WIPE_VERTEX, Wipe, pair, paintWith } from './wipe.ts';

/** After dark the numbers give off a warm light, like a candle behind them. */
export const LUME = '#ffd591';
/** The moon fills most of its small dial. */
export const MOON_SIZE = 1.25;

export function solid(g: BufferGeometry, m: Material, receives = true) {
  const mesh = new Mesh(g, m);
  mesh.castShadow = true;
  mesh.receiveShadow = receives;
  return mesh;
}

// ---------- the rolling digits, drawn once for each pair of colours ----------
const CELLS = 20, CELL = 192;
const strips = new Map<string, [CanvasTexture, CanvasTexture]>();
/** Tens run 0 to 19: below ten the leading zero is left out, from a hundred on it is needed. */
function digits([paper, ink]: Model['drum']) {
  const known = strips.get(paper);
  if (known) return known;
  const made = [true, false].map((tens) => {
    const c = document.createElement('canvas');
    c.width = 144;
    c.height = CELL * CELLS;
    const g = c.getContext('2d')!;
    g.fillStyle = paper;
    g.fillRect(0, 0, c.width, c.height);
    // Each number sits on a drum: darker where it rolls away, above and below.
    for (let i = 0; i < CELLS; i++) {
      const roll = g.createLinearGradient(0, i * CELL, 0, (i + 1) * CELL);
      for (const [at, dark] of [[0, 0.5], [0.22, 0.06], [0.5, 0], [0.78, 0.06], [1, 0.5]]) roll.addColorStop(at, `rgba(0,0,0,${dark})`);
      g.fillStyle = roll;
      g.fillRect(0, i * CELL, c.width, CELL);
    }
    g.fillStyle = ink;
    g.font = `400 ${CELL * 0.92}px "${DISPLAY}"`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeStyle = ink;
    g.lineWidth = 5;
    for (let i = 0; i < CELLS; i++) {
      if (tens && !i) continue;
      g.fillText(`${i % 10}`, c.width / 2, (i + 0.54) * CELL);
      g.strokeText(`${i % 10}`, c.width / 2, (i + 0.54) * CELL);
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    t.repeat.set(1, 1 / CELLS);
    return t;
  }) as [CanvasTexture, CanvasTexture];
  strips.set(paper, made);
  return made;
}

export function moonMaterial() {
  return new ShaderMaterial({
    uniforms: { phase: { value: 0 }, light: { value: 1 } },
    transparent: true,
    vertexShader: 'varying vec2 q; void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */ `
      varying vec2 q; uniform float phase,light;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.15+n(p*9.)*.1;}
      void main(){
        float r=length(q),a=phase*6.28318,e=.05,b=fb(q*2.6+3.);
        vec3 N=vec3(q,sqrt(max(0.,1.-r*r)));
        vec2 g=vec2(fb(q*2.6+3.+vec2(e,0.))-b,fb(q*2.6+3.+vec2(0.,e))-b)/e;
        N=normalize(N-vec3(g*.35,0.));
        float lit=smoothstep(-.04,.35,dot(N,vec3(sin(a),.12,-cos(a)))),sea=mix(.62,1.05,smoothstep(.3,.62,b));
        gl_FragColor=vec4(mix(vec3(.05,.022,.02),vec3(1.,.74,.46)*sea,lit)*light,1.-smoothstep(.985,1.,r));
      }`,
  });
}

/** What a watch shows at one instant. */
export interface Reading {
  w: Weather;
  h: number;
  x: Moment;
  /** 0 by day, 1 in full night. */
  night: number;
  units: Units;
  /** No motion: jump straight to the result. */
  still: boolean;
}

export class Watch {
  readonly group = new Group();
  /** Everything fixed to the front, hidden while only the back can be seen. */
  readonly front = new Group();
  readonly wipe = new Wipe();
  readonly moon = new Mesh(parts().moon, moonMaterial());
  look: Look = 'emerald';
  /** The day printed on the dial. */
  day = -1;

  /** Darkens the dial of a watch that lies in a lit box while it is night in its city. */
  readonly dim = { value: 1 };
  private readonly pens: [Pen, Pen];
  private readonly glows: [Pen, Pen];
  private readonly face = { face: pair(new Color(), new Color()), rim: pair(new Color(), new Color()), sub: pair(new Color(), new Color()) };
  private readonly surface = { was: { value: new Vector2() }, is: { value: new Vector2() } };
  private readonly ink;
  private readonly lume;
  private readonly glowColour = { value: new Color() };
  private readonly tip = std({ color: '#f4ead2', roughness: 0.6, emissive: LUME, emissiveIntensity: 0 });
  private readonly sign = std({ color: '#33211d', roughness: 0.4, emissive: LUME, emissiveIntensity: 0 });
  private readonly drums;
  private readonly minus = solid(parts().minus, this.sign);
  private readonly hundred = solid(parts().hundred, this.sign);
  private readonly hourHand = new Group();
  private readonly hourMetal = solid(parts().hour, metal.gold, false);
  private readonly markers = solid(parts().markers, metal.gold);
  private readonly rings = solid(parts().rings, metal.gold);
  private readonly flange = solid(parts().flange, metal.goldSatin);
  private readonly bezel = solid(parts().bezels.fluted, metal.gold);
  private readonly stones = solid(parts().stones, metal.stone);
  private readonly band = solid(parts().band, metal.gold);
  private readonly lugs = solid(parts().lugs, metal.gold);
  private readonly slopes: { was: { value: Texture }; is: { value: Texture } };
  private readonly crown = solid(parts().crown, metal.gold);
  private readonly straps: [Mesh, Mesh];
  private withHand = false;
  private settled = false;

  constructor(private readonly engraved: Engravings, size: number) {
    const p = parts(), { group, front } = this;
    this.pens = [new Pen(size, EXTENT, true), new Pen(size, EXTENT, true)];
    this.glows = [new Pen(size / 2, EXTENT, true), new Pen(size / 2, EXTENT, true)];
    this.ink = pair(this.pens[0].texture, this.pens[1].texture);
    this.lume = pair(this.glows[0].texture, this.glows[1].texture);
    const { face, rim, sub } = this.face, wipe = this.wipe.state;

    const cut = engraved.dial('rays');
    this.slopes = pair(cut, cut);
    const plate = paintWith(
      std({ normalMap: cut, metalness: 0.86, roughness: 0.36 }),
      { wipe, dim: this.dim, f0: face.was, f1: face.is, r0: rim.was, r1: rim.is, s0: sub.was, s1: sub.is, m0: this.surface.was, m1: this.surface.is, n0: this.slopes.was, n1: this.slopes.is },
      `uniform vec3 f0,f1,r0,r1,s0,s1; uniform vec2 m0,m1; uniform float dim; uniform sampler2D n0,n1;
       vec3 plateColour(vec3 f,vec3 r,vec3 s){ vec3 c=mix(f,r,smoothstep(1.5,9.6,length(vP)))*(1.-.6*smoothstep(9.5,10.25,length(vP))); return mix(s,c,smoothstep(-.02,.02,length(vP-vec2(${MOON.x.toFixed(2)},${MOON.y.toFixed(2)}))-${MOON.r.toFixed(2)})); }`,
      'float now=fresh(); diffuseColor.rgb=mix(plateColour(f0,r0,s0),plateColour(f1,r1,s1),now)*dim;',
      'metalnessFactor=mix(m0.x,m1.x,now); roughnessFactor=mix(m0.y,m1.y,now);',
      'mix(texture2D(n0,vNormalMapUv),texture2D(n1,vNormalMapUv),fresh())',
    );
    const print = paintWith(
      std({ transparent: true, roughness: 1, envMapIntensity: 0.12, polygonOffset: true, polygonOffsetFactor: -2 }),
      { wipe, dim: this.dim, was: this.ink.was, is: this.ink.is },
      'uniform sampler2D was,is; uniform float dim;',
      'vec2 at=vP/20.8+.5; diffuseColor=printed(mix(texture2D(was,at),texture2D(is,at),fresh())); diffuseColor.rgb*=dim;',
    );
    const shine = new ShaderMaterial({
      uniforms: { wipe, was: this.lume.was, is: this.lume.is, colour: this.glowColour },
      transparent: true,
      depthWrite: false,
      // Adds light but leaves the alpha of the picture alone.
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
      vertexShader: `${WIPE_VERTEX} void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `${WIPE} uniform sampler2D was,is; uniform vec3 colour; void main(){vec2 at=vP/20.8+.5; gl_FragColor=vec4(mix(texture2D(was,at),texture2D(is,at),fresh()).rgb*colour,1.);}`,
    });
    const put = (g: BufferGeometry, m: Material, z: number) => {
      const mesh = new Mesh(g, m);
      mesh.position.z = z;
      mesh.receiveShadow = true;
      front.add(mesh);
      return mesh;
    };
    put(p.circle, plate, 0);
    put(p.circle, print, 0.012);
    this.shine = put(p.circle, shine, 0.02);
    front.add(this.markers, this.rings, this.flange);

    this.drums = digits(MODELS.emerald.drum).map((source, i) => {
      const map = source.clone(), m = std({ map, emissiveMap: map, roughness: 0.75, envMapIntensity: 0.6, emissive: LUME, emissiveIntensity: 0 }), mesh = put(p.drum, m, 0.015);
      mesh.position.set(i ? WINDOW.x : -WINDOW.x, WINDOW.y, 0.015);
      return { map, m, cells: i ? 10 : CELLS, roll: new Spring(0, 130, 0.72) };
    });
    this.minus.position.set(-2.32, WINDOW.y, 0.06);
    this.hundred.position.set(-2.12, WINDOW.y, 0.06);
    this.moon.position.set(MOON.x, MOON.y, 0.05);
    this.moon.scale.setScalar(MOON_SIZE);
    this.hourHand.add(this.hourMetal, new Mesh(p.hourGlow, this.tip));
    this.hourHand.position.z = 0.5;
    front.add(this.minus, this.hundred, this.moon, this.hourHand);

    this.straps = [solid(p.strap, strapMaterial('emerald')), solid(p.strap, strapMaterial('emerald'))];
    this.straps[1].rotation.z = Math.PI;
    this.crown.position.set(12.1, 0, -1.3);
    this.crown.scale.set(0.95, 0.82, 0.82);
    group.add(front, this.bezel, this.stones, this.band, this.lugs, this.crown, ...this.straps);
  }
  private readonly shine: Mesh;

  /**
   * Prints a day of a city in the given look. With `sweep`, the new print is uncovered by a line going round,
   * carried by the hour hand when `hand` is set.
   */
  print(w: Weather, day: number, look: Look, units: Units, sweep: { dir: 1 | -1; hand: boolean; from: number } | null) {
    this.wipe.finish();
    const swap = <T>(o: { was: { value: T }; is: { value: T } }) => ([o.was.value, o.is.value] = [o.is.value, o.was.value]);
    swap(this.ink);
    swap(this.lume);
    const model: Model = MODELS[look], pen = this.pens.find((p) => p.texture === this.ink.is.value)!, glow = this.glows.find((p) => p.texture === this.lume.is.value)!;
    printDial(pen, glow, w, day, model, units);
    swap(this.slopes);
    this.slopes.is.value = this.engraved.dial(model.pattern);
    if (this.day < 0) this.slopes.was.value = this.slopes.is.value;
    for (const k of ['face', 'rim', 'sub'] as const) {
      this.face[k].was.value.copy(this.face[k].is.value);
      this.face[k].is.value.set(model[k]);
      // The very first print is wiped in over a blank dial of the same colour.
      if (this.day < 0) this.face[k].was.value.set(model[k]);
    }
    this.surface.was.value.copy(this.surface.is.value);
    this.surface.is.value.set(model.metalness, model.roughness);
    if (this.day < 0) this.surface.was.value.copy(this.surface.is.value);
    if (look !== this.look || this.day < 0) this.dress(look);
    this.look = look;
    this.day = day;
    this.withHand = !!sweep?.hand;
    if (sweep) this.wipe.start(sweep.from, sweep.dir, sweep.hand ? 1.15 : 0.7);
  }
  /** Puts on everything around the dial: gold, bezel, stones, digits and strap. */
  private dress(look: Look) {
    const { metal: kind, bezel, drum, hands } = MODELS[look] as Model, polished = metal[kind];
    this.hourMetal.material = this.markers.material = hands === 'dark' ? metal.dark : polished;
    for (const m of [this.rings, this.bezel, this.band, this.lugs, this.crown]) m.material = polished;
    this.flange.material = metal[`${kind}Satin`];
    this.bezel.geometry = parts().bezels[bezel];
    this.stones.visible = bezel === 'jewelled';
    digits(drum).forEach((source, i) => {
      const { map } = this.drums[i];
      map.source = source.source;
      map.needsUpdate = true;
    });
    for (const s of this.straps) s.material = strapMaterial(look);
  }
  /** 0 lies flat, 1 curls over a cushion. */
  curl(k: number) {
    for (const s of this.straps) s.morphTargetInfluences![0] = k;
  }
  /** Forget the last reading, so the next one is shown at once instead of being travelled to. */
  reset() {
    this.settled = false;
  }

  update(dt: number, { w, h, x, night, units, still }: Reading) {
    const now = this.settled && !still, spin = this.wipe.step(still ? 9 : dt);
    this.settled = true;

    this.hourHand.rotation.z = -angleOf(h % 24) - (this.withHand ? spin : 0);
    this.crown.rotation.x = h * 1.1 + spin * 2;

    const t = units.degrees(x.temp), abs = Math.abs(t);
    this.drums.forEach(({ map, m, cells, roll }, i) => {
      const goal = i ? abs % 10 : Math.floor(abs / 10);
      let by = goal - (((roll.goal % cells) + cells) % cells);
      if (by > cells / 2) by -= cells;
      if (by < -cells / 2) by += cells;
      roll.goal += by;
      now ? roll.step(dt) : roll.jump(roll.goal);
      map.offset.y = 1 - (roll.x + 1) / CELLS;
      m.emissiveIntensity = night * 0.42;
    });
    this.minus.visible = t < 0;
    this.hundred.visible = abs >= 100;
    // Dark ink on a pale dial needs no help at night; light behind it would only wash it out.
    const { hands, ink } = MODELS[this.look], glow = hands === 'dark' ? 0 : smooth(0.35, 1, night);
    this.sign.emissiveIntensity = glow * 1.2;
    this.sign.color.set(ink);
    this.tip.emissiveIntensity = glow * 1.9;
    this.glowColour.value.set(LUME).multiplyScalar(glow * 1.5);
    this.shine.visible = glow > 0.01;
    const { uniforms } = this.moon.material;
    uniforms.phase.value = w.moon(h);
    uniforms.light.value = lerp(0.95, 1.25, night);
  }
}
