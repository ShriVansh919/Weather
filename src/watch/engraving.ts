import { LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, ShaderMaterial, WebGLRenderTarget, type IUniform, type Texture, type WebGLRenderer } from 'three';
import type { Model } from './looks.ts';
import { EXTENT, MOON } from './space.ts';

const quad = new Mesh(new PlaneGeometry(2, 2));
quad.frustumCulled = false;
const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** A shader that fills the whole picture. */
export const screen = (fragmentShader: string, uniforms: Record<string, IUniform> = {}) =>
  new ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u; ${fragmentShader}`,
  });
export function paint(renderer: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null = null) {
  quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(quad, flat);
  renderer.setRenderTarget(null);
}

/** Cuts a pattern on the graphics card once. `cut` returns a height, `extra` may add to the slope `g`. */
function engrave(renderer: WebGLRenderer, size: number, cut: string, extra = ''): Texture {
  const target = new WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: false });
  const material = screen(/* glsl */ `
    #define TAU 6.2831853
    float hs(float n){return fract(sin(n*91.7)*43758.5);}
    float n1(float x){float i=floor(x),f=fract(x);return mix(hs(i),hs(i+1.),f*f*(3.-2.*f));}
    float ring(float r,float at,float w){return smoothstep(w,0.,abs(r-at));}
    float cut(vec2 p){float r=length(p),a=atan(p.x,p.y),h=0.;${cut} return h;}
    void main(){
      vec2 p=(u-.5)*2.*${EXTENT.toFixed(1)}; float e=.007;
      vec2 g=vec2(cut(p+vec2(e,0.))-cut(p-vec2(e,0.)),cut(p+vec2(0.,e))-cut(p-vec2(0.,e)))/(2.*e);
      float r=length(p),a=atan(p.x,p.y); vec2 along=vec2(p.y,-p.x)/max(r,.001);
      ${extra}
      gl_FragColor=vec4(normalize(vec3(-g*.95,1.))*.5+.5,1.);
    }`);
  paint(renderer, material, target);
  material.dispose();
  return target.texture;
}

/** What is cut into the middle of the dial. `m` is 1 inside the engraved part. */
const PATTERNS: Record<Model['pattern'], string> = {
  // Rays that swing from side to side on their way out.
  rays: 'h+=m*.02*smoothstep(.6,2.4,r)*sin(a*84.+2.4*sin(r*2.6));',
  // Rows of tiny pyramids.
  hobnail: 'vec2 q=vec2(p.x+p.y,p.x-p.y)*1.72,f=abs(fract(q)-.5); h+=m*.13*(.5-max(f.x,f.y));',
  // Rings that ripple like water.
  waves: 'h+=m*.011*sin(r*17.+1.5*sin(a*36.));',
};
const at = `vec2(${MOON.x.toFixed(2)},${MOON.y.toFixed(2)})`;
const dials = new Map<string, Texture>();
/** The dial of one model: its pattern in the middle, a smooth plaque for the name, and brushed rays outside. */
function dialSlopes(renderer: WebGLRenderer, pattern: Model['pattern']) {
  if (!dials.has(pattern))
    dials.set(pattern, engrave(
      renderer,
      2048,
      `float plaque=length(max(abs(p-vec2(0.,1.52))-vec2(1.45,.12),0.)); float m=(1.-smoothstep(5.9,6.,r))*smoothstep(.36,.42,plaque)*smoothstep(0.,.05,length(p-${at})-${(MOON.r + 0.2).toFixed(2)});
       ${PATTERNS[pattern]} h+=.05*smoothstep(.06,.0,abs(plaque-.42))+.05*ring(r,9.12,.05);`,
      `float brush=(n1(a*260.)-.5)*.45+(n1(a*760.)-.5)*.6; g+=along*brush*${pattern === 'waves' ? '.0' : '.1'}*smoothstep(5.98,6.1,r)*smoothstep(0.,.02,length(p-${at})-${MOON.r.toFixed(2)});`,
    ));
  return dials.get(pattern)!;
}

export function engravings(renderer: WebGLRenderer) {
  return {
    dial: (pattern: Model['pattern']) => dialSlopes(renderer, pattern),
    /** An opened small dial: fine rings all the way. */
    rings: engrave(renderer, 1024, 'h=.0032*sin(r*31.)*smoothstep(4.3,4.6,r)+.05*ring(r,4.4,.06);'),
    /** Broad polished waves across the bridges of the movement. */
    stripes: engrave(renderer, 1024, 'float s=fract((p.x*.8+p.y*.6)*.92)-.5; h=.16*sqrt(max(0.,.25-s*s));', 'g+=vec2(.6,-.8)*(n1((p.x*.8+p.y*.6)*90.)-.5)*.1;'),
    /** Overlapping polished circles on the plate underneath. */
    pearls: engrave(
      renderer,
      1024,
      'vec2 q=p*1.7; q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; h=.012*(1.-smoothstep(0.,.62,length(f)))+.0012*sin(length(f)*40.);',
    ),
  };
}
export type Engravings = ReturnType<typeof engravings>;
