import { HalfFloatType, Vector2, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { paint, screen } from './engraving.ts';

/** The last step of every picture: the table behind, rain, frost and fog on the crystal, and the tones. */
export class Glass {
  readonly target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
  readonly u = {
    picture: { value: this.target.texture },
    /** Size of the picture, middle of the watch and radius of its glass, all in pixels. */
    size: { value: new Vector2() },
    mid: { value: new Vector2() },
    rad: { value: 1 },
    time: { value: 0 },
    /** How much of the front glass faces us. */
    front: { value: 1 },
    wet: { value: 0 },
    frost: { value: 0 },
    fog: { value: 0 },
    night: { value: 0 },
    flash: { value: 0 },
    inner: { value: new Vector3() },
    outer: { value: new Vector3() },
    glare: { value: new Vector2() },
    /** On phones the strap melts into the table: where it starts to, and where it is gone, above and below. */
    melt: { value: new Vector2(1e6, 1e6) },
  };
  private readonly material = screen(
    /* glsl */ `
    uniform sampler2D picture; uniform vec2 size,mid,glare,melt; uniform float rad,time,front,wet,frost,fog,night,flash; uniform vec3 inner,outer;
    float h1(float n){return fract(sin(n*127.1)*43758.5453);}
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    vec2 h2(vec2 p){float n=h(p);return vec2(n,h(p+n+7.3));}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float s=0.,k=.5;for(int i=0;i<5;i++){s+=k*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;k*=.5;}return s;}
    vec3 tone(vec3 x){x*=1.02;float p=max(x.r,max(x.g,x.b));if(p>.7){float n=.7+.3*(1.-exp(-(p-.7)/.3));x*=n/p;x=mix(x,vec3(n),.35*smoothstep(1.,5.,p));}return x;}
    vec3 screenTone(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}

    // Drops shrink over the window and the eight hours with their temperatures, so they can always be read.
    float room(vec2 c){
      vec2 q=abs(c-vec2(0.,.354))-vec2(.17,.11);
      float a=floor(atan(c.x,c.y)/.785398+.5)*.785398; vec2 to=vec2(sin(a),cos(a)),t=abs(c-.714*to)-vec2(.09,.06),n=abs(c-.944*to)-vec2(.08,.06);
      return smoothstep(.0,.13,length(max(q,0.)))*smoothstep(.0,.07,length(max(t,0.)))*smoothstep(.0,.05,length(max(n,0.)));
    }
    // Both return the direction of the lens in xy, how much it covers in z, and its size in w.
    vec4 beads(vec2 p,vec2 shift,float cell,float amount,float t){
      p+=shift;
      vec2 id=floor(p/cell),f=fract(p/cell)-.5,r=h2(id+cell*91.);
      if(r.x>amount) return vec4(0.);
      vec2 o=(h2(id+3.7)-.5)*.5; float life=fract(t*.05*(1.+r.y)+r.y*9.);
      float s=(.1+.2*r.y)*smoothstep(0.,.12,life)*(1.-smoothstep(.86,1.,life))*room((id+.5+o)*cell-shift);
      if(s*cell<.004) return vec4(0.);
      vec2 q=f-o; q.y*=.92; float d=length(q);
      return vec4(vec3(q/s,1.)*(1.-smoothstep(s*.8,s,d)),s*cell);
    }
    vec4 runs(vec2 p,vec2 shift,float w,float amount,float t){
      p+=shift;
      float col=floor(p.x/w),r=h1(col*3.1+w*17.);
      if(r>amount) return vec4(0.);
      float c=t*(.16+.2*h1(col+9.))+r*13.,turn=floor(c),k=fract(c);
      k=k*.55+.45*smoothstep(.2,.9,k+.08*sin(k*22.));
      float y=1.25-2.6*k,cx=(col+.5+(h1(col+turn*5.)-.5)*.4+.12*sin(p.y*7.+col))*w,s=max(.0001,w*.27*room(vec2(cx,y)-shift));
      vec2 q=vec2(p.x-cx,p.y-y); q.y*=q.y>0.?.62:1.;
      vec4 o=vec4(vec3(q/s,1.)*(s<.004?0.:1.-smoothstep(s*.84,s,length(q))),s);
      float above=p.y-y;
      if(above>s*.8){ // the trail it leaves
        float cy=.052,n=floor(p.y/cy); vec2 z=vec2(p.x-cx-(h1(n+col)-.5)*w*.12,(fract(p.y/cy)-.5)*cy);
        float ts=w*.14*h1(n*1.7+col*3.)*(1.-smoothstep(.05,.95,above))*room(p-shift);
        if(ts>.004&&o.z<.01) o=vec4(vec3(z/ts,1.)*(1.-smoothstep(ts*.75,ts,length(z))),ts);
      }
      return o;
    }
    void main(){
      vec2 px=u*size,p=(px-mid)/rad; float r=length(p),glass=(1.-smoothstep(.985,1.,r))*front;
      vec4 d=vec4(0.);
      if(wet*glass>.01){
        d=beads(p,vec2(0.),.13,wet*.45,time); vec4 e=beads(p,vec2(4.3),.07,wet*.28,time*.8); if(d.z<.02) d=e;
        vec4 f=runs(p,vec2(0.),.15,wet*.45,time); if(f.z>.02) d=f;
        f=runs(p,vec2(.37,0.),.085,wet*.2,time*.8); if(f.z>.02) d=f;
        d.z*=glass;
      }
      vec4 s=texture2D(picture,u-d.xy*length(d.xy)*d.z*d.w*1.7*rad/size);
      float up=px.y-mid.y; s*=1.-smoothstep(melt.x,melt.y,abs(up));

      // The table
      vec3 c=mix(inner,outer,smoothstep(.08,.98,length((u-mid/size)*vec2(size.x/size.y,1.))));
      c=c*(1.-min(s.a,1.))+(s.a>.001?tone(s.rgb/s.a)*s.a:vec3(0.));

      if(d.z>.01){
        float l=length(d.xy);
        // Dark towards the lamp, bright on the far side, with one small highlight: that is what makes it look round.
        c*=1.+d.z*(.3*dot(d.xy,vec2(.45,-.65))*l-.2*smoothstep(.7,1.,l));
        c+=(.55*(1.-smoothstep(.1,.3,length(d.xy-vec2(-.4,.44))))+.1*smoothstep(.45,.95,dot(d.xy,vec2(.6,-.7))))*d.z*mix(1.,.3,night);
      }
      if(frost*glass>.01&&r>.55){ // grows in from the rim
        float a=atan(p.x,p.y),fern=abs(fb(vec2(a*9.,r*7.)+fb(p*9.)*1.6)-.5)*2.,reach=1.-frost*.27;
        float f=smoothstep(reach-.05,1.04,r+(1.-fern)*.15-.06)*(.4+.6*(1.-smoothstep(.06,.55,fern)));
        c=mix(c,mix(vec3(.97,.94,.92),vec3(.5,.42,.35),night)*(.94+.1*h(floor(px/2.))),f*.5*glass);
      }
      if(fog>.01) c=mix(c,mix(vec3(.72,.6,.54),vec3(.2,.13,.12),night),fog*glass*(.14+.36*smoothstep(.1,1.,r))*(.6+.6*fb(p*2.+time*.03)));
      // One long window mirrored in the crystal.
      vec2 g=p-glare; float ga=g.x*.82+g.y*.57;
      float band=smoothstep(-.16,-.12,ga)*(1.-smoothstep(.09,.13,ga))+.5*smoothstep(.17,.19,ga)*(1.-smoothstep(.23,.25,ga));
      c+=band*glass*(1.-smoothstep(.1,1.05,length(p-vec2(-.35,.45))))*mix(.05,.014,night);
      c=screenTone(c+flash*.18);
      gl_FragColor=vec4(c+(h(px+fract(time)*31.)-.5)*.02,1.);
    }`,
    this.u,
  );
  draw(renderer: WebGLRenderer) {
    paint(renderer, this.material);
  }
}
