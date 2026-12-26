import { Color, ShaderChunk, Vector4, type IUniform, type MeshStandardMaterial, type Texture } from 'three';
import { TAU } from '../lib/math.ts';

/**
 * Two versions of a dial, and a line that sweeps around like a hand, uncovering the new one.
 * Used for a new day, a new city, new colours and for switching between opened dials.
 */
export class Wipe {
  /** How far round, 0 to 1. */
  private t = 1;
  private seconds = 1;
  private dir = 1;
  /** x: share uncovered. y: direction. z: angle where the sweep starts. */
  readonly state: IUniform<Vector4> = { value: new Vector4(1.01, 1, 0, 0) };

  start(from: number, dir: 1 | -1, seconds: number) {
    this.t = 0;
    this.dir = dir;
    this.seconds = seconds;
    this.state.value.set(0, dir, from / TAU, 0);
  }
  finish() {
    this.t = 1;
    this.state.value.x = 1.01;
  }
  /** Moves on and returns how far a hand travelling with the line still has to go, in radians. */
  step(dt: number) {
    if (this.t >= 1) return 0;
    this.t = Math.min(1, this.t + dt / this.seconds);
    const s = this.t, eased = s < 0.5 ? 4 * s ** 3 : 1 - (2 - 2 * s) ** 3 / 2;
    this.state.value.x = eased * 1.01;
    return (eased - 1) * TAU * this.dir;
  }
  get busy() {
    return this.t < 1;
  }
}

export const WIPE_VERTEX = 'varying vec2 vP;';
export const WIPE = /* glsl */ `
  uniform vec4 wipe; varying vec2 vP;
  float fresh(){ float t=fract((atan(vP.x,vP.y)/6.2831853-wipe.z)*wipe.y+2.); return 1.-smoothstep(wipe.x-.002,wipe.x+.002,t); }
  // Prints arrive raw: colour already multiplied by alpha, and in screen values.
  vec4 printed(vec4 c){ vec3 s=c.rgb/max(c.a,.001); return vec4(mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s)),c.a); }`;

/** Gives a standard material our own colour (and optionally metalness, roughness and slopes) code. */
export function paintWith(m: MeshStandardMaterial, uniforms: Record<string, IUniform>, head: string, colour: string, surface = '', slopes = '') {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${WIPE_VERTEX}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${WIPE}\n${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${colour}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${surface}`)
      .replace('#include <normal_fragment_maps>', slopes ? ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', slopes) : '#include <normal_fragment_maps>');
  };
  m.customProgramCacheKey = () => head + colour + surface + slopes;
  return m;
}

/** An old and a new value of something the wipe uncovers. */
export const pair = <T extends Texture | Color>(a: T, b: T) => ({ was: { value: a } as IUniform<T>, is: { value: b } as IUniform<T> });
