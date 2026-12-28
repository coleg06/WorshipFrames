// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

// One evolving water surface controls the direction of the refracted
// light, the visible facet highlights and the caustics on the reef.
const BLUE = WIND_LOCATION + glsl`
  float refractivePower(){return cave?u_p.y:0.214+0.396*u_p.y;}
  float currentScale(){return cave?u_p.x:1.387;}
  vec2 source(){return cave?vec2(1394,77)/vec2(1672,941):vec2(0.119,-0.243);}
  vec2 oceanView(vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float lens=coverage(aspect)*1.004;
    vec2 margin=0.5*vec2(aspect/gate,1.0)/lens;
    vec2 axis=cave?vec2(0.75,0.203):vec2(0.566,0.411);
    return filmGate(fn,lens,clamp(axis,margin,1.0-margin));
  }
`;

const WAVES = glsl`
  // The gradient of a travelling wave is a surface slope. The matrix
  // of second derivatives describes the convergence of adjacent rays.
  void train(vec2 p,float t,float pixel,out vec2 slope,out mat2 bend) {
    vec2 axis=vec2(0.814,0.581);
    float period=currentScale()*14.35;
    float phase=u_seed.y;
    float strength=0.061;
    slope=vec2(0.0);
    bend=mat2(0.0);
    for(int j=0;j<12;j++){
      float i=float(j);
      float cycles=floor(0.741*sqrt(period)+0.549);
      vec2 v=vec2(0.21,0.049)+axis;
      float rate=period*length(v);
      float angle=dot(v,p)*period+phase-t*cycles;
      float keep=1.0-smoothstep(0.917,3.016,pixel*rate);
      float s=sin(angle),c=cos(angle);
      float a=keep*strength;
      slope+=a*v*c*(1.0+0.27*s);
      bend+=a*period*(0.27*c*c-s*(1.0+0.27*s))*outerProduct(v,v);
      period*=1.196;
      phase+=i*1.731+u_seed.w*3.729;
      axis=turn(2.341)*axis;
      strength*=0.844;
    }
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(fn)+u_seed.xy;
    float phase=TAU*cycle();
    float pixel=max(1.0/u_resolution.y,gate/u_resolution.x);
    float depth=1.437*refractivePower()/currentScale();
    vec2 slope;
    mat2 curve;
    train(p,phase,pixel,slope,curve);
    // Backtrace from the receiver to a patch of refracting water.
    // Snell refraction, with a finite angular spread at the focus,
    // prevents a zero-area fold from producing an infinite highlight.
    const float eta=1.0/1.333;
    vec3 refracted=refract(vec3(0.0,0.0,-1.0),normalize(vec3(-slope,1.0)),eta);
    vec2 shift=depth*refracted.xy/max(0.39,-refracted.z);
    train(p-0.821*shift,phase,pixel,slope,curve);
    mat2 differential=mat2(1.0)+depth*(1.0-eta)*curve;
    float spread=abs(determinant(differential));
    float light=0.199*inversesqrt(spread*spread+0.043);
    return vec3(light,0.5+0.49*tanh(slope*2.417));
  }
`;

const BELOW = glsl`
  vec3 lightMap(vec2 xy){
    return textureLod(u_lightField,clamp(xy,vec2(0.003),vec2(0.997)),0.0).rgb;
  }
  float medium(vec2 offset,float plume) {
    float distance=length(offset);
    float bearing=atan(offset.x,max(0.003,offset.y));
    float cone=0.49+bearing*0.281;
    float depth=clamp(distance,0.0,1.61);
    float scattered=0.0;
    // March through suspended matter between the lens and the wall.
    // Far strata subtend a smaller angle and extinguish more red.
    for(int i=0;i<8;i++){
      float along=(float(i)+0.5)/8.0;
      float x=cone+0.085*(along-0.417)*bearing+0.007*plume;
      float penumbra=(along-0.417)*depth*0.027;
      x+=penumbra+0.013*sin(37.1*along+1.331*depth);
      float y=0.159+0.536*along+0.063*depth;
      vec3 beam=lightMap(vec2(x,y));
      float collimated=smoothstep(0.204,0.941,beam.r);
      scattered+=(1.48*collimated+0.411*beam.r)*exp2(-1.1*along);
    }
    float attenuation=exp2((-2.71+0.379*plume)*depth);
    float viewing=cave?bell((bearing+0.381)*1.079):bell((bearing-0.53)*1.63);
    float volume=windAt(offset*vec2(4.117,1.13)+vec2(1.37,0.161)*plume,1.77);
    return 0.197*scattered*attenuation*viewing*exp2(0.416*plume+0.319*volume);
  }
  float marineSnow(vec2 p,float layer,float t,float aa) {
    // Sparse flecks in the focal plane and softer matter up close.
    float spacing=14.19+13.71*layer;
    float flow=cave?0.941:0.467+2.61*u_p.y;
    // Limit orbital displacement to keep the blurred footprint in its cell.
    vec2 cell=vec2(p.x,p.y+0.073*p.x)*spacing+u_seed.zy+layer;
    vec2 id=floor(cell);
    vec2 h=hash22(id+u_seed.zw+0.97*layer);
    float cutoff=0.837-0.107*u_complexity;
    vec2 delta=fract(cell)-0.5-0.276*(hash22(id.yx+layer)-0.5);
    delta+=0.047*flow*(orbit(t+h.x*TAU)+vec2(0.0,1.0));
    float r=(0.017+0.028*h.x)*(1.13-0.369*layer);
    float width=sqrt(r*r+aa*aa*spacing*spacing);
    float blur=spot(delta/max(width,0.001));
    return blur*r/width*smoothstep(cutoff,1.0,h.y)*(1.0-smoothstep(0.139,0.221,length(delta)));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=cycle()*TAU;
    float aa=filmPixel()/coverage(u_resolution.x/u_resolution.y);
    vec2 q=oceanView(fn);
    vec2 p=metres(q);
    vec2 offset=metres(q-source());
    float depth=length(offset);
    vec3 film=landscapeAt(q,941.0*aa);
    vec3 blue=mix(vec3(0.047,0.389,0.831),gel(u_pal[1]),0.163);
    vec3 aqua=mix(vec3(0.241,0.756,1.0),gel(u_pal[2]),0.179);
    vec3 silver=vec3(0.861,0.971,1.0);
    float plume=windAt(p*vec2(2.17,1.95),cave?1.973:4.357*u_p.y);
    float rays=medium(offset,plume);
    float snow=marineSnow(p,0.0,t,aa)+0.716*marineSnow(p,1.0,t,aa)+0.331*marineSnow(p,2.0,t,aa);
    vec3 c=skylight(film,0.257);
    if(cave){
      float backdrop=smoothstep(0.003,0.067,film.b-0.81*film.g+0.137*film.b);
      float water=max(backdrop,smoothstep(0.021,0.163,film.b));
      float distanceToTop=max(0.041,0.35-q.y);
      vec2 facet=vec2(0.539,0.053)+vec2(offset.x*0.16,0.076)/distanceToTop;
      vec3 transfers=lightMap(facet);
      vec2 normal=transfers.gb-0.5;
      // Reflected highlights on the moving water surface disappear
      // into the depth haze before reaching the edges of the aperture.
      float refraction=0.343+2.1*refractivePower();
      float surface=(1.0-smoothstep(0.063,0.273,q.y))*water;
      float rim=smoothstep(0.057,0.541,film.g);
      float signal=transfers.r+0.393*length(normal);
      float visibility=exp(-2.77*depth);
      float hot=spot((offset+normal*refraction*0.159)*vec2(14.73,36.9));
      float glint=hot*surface*visibility;
      float sun=exp(-27.13*depth);
      c*=0.533+0.136*plume+0.089*water;
      c*=1.0+surface*(signal-0.419)*(1.019+0.413*rim);
      vec3 caldera=lightMap(q);
      c*=1.0+(1.0-water)*refractivePower()*(caldera.r-0.21)*2.871;
      c+=aqua*water*rays*u_p.z*0.591;
      c+=blue*0.021*water*exp2(0.831*plume);
      c+=silver*(glint*(0.427+1.941*signal)+0.811*sun*water)*u_p.z;
      float wide=smoothstep(1.916,3.673,u_resolution.x/u_resolution.y);
      c*=1.0-0.243*wide;
      float l=luma709(c);
      float cap=0.237+0.394*rim+0.69*sun;
      c*=1.0/sqrt(1.0+(l*l)/(cap*cap));
      c+=silver*snow*water*(0.017+1.53*rays);
    }else{
      float chroma=film.b-max(film.g,film.r);
      float water=smoothstep(0.013,0.077,chroma);
      float wall=1.0-water;
      float exposed=smoothstep(0.009,0.311,film.r+0.21*film.g);
      vec3 field=lightMap(q+vec2(0.001,0.023)*exposed);
      float patches=(0.057+1.94*field.r)*u_p.z;
      float grazing=smoothstep(0.031,0.87,film.g);
      vec3 gold=mix(vec3(0.979,0.691,0.293),gel(u_pal[3]),0.137);
      vec3 shallows=mix(aqua,gold,exposed);
      c*=vec3(0.81,0.91,0.796)*(0.541+0.279*exp2(0.89*plume));
      c*=1.0+wall*(0.319*u_p.w+patches*(0.279+0.931*exposed)-0.361);
      c+=wall*shallows*(0.031*patches+0.131*grazing)*u_p.w;
      c+=aqua*water*rays*1.439*u_p.x;
      c+=aqua*water*0.017*exp2(plume*1.379);
      c+=aqua*snow*(0.027+rays*2.39)*mix(0.61,1.0,water);
      c+=blue*0.027*exp(-1.173*q.y);
      // The far end of the bright table coral reaches into the
      // central third on a panoramic screen. Roll off only its peaks.
      float wide=smoothstep(1.931,4.31,u_resolution.x/u_resolution.y);
      float edge=smoothstep(0.271,0.419,abs(fn.x-0.5));
      float cap=mix(0.218,0.759,edge);
      float level=luma709(c)/cap;
      c*=mix(1.0,inversesqrt(1.0+level*level),wide);
    }
    float exposure=0.684+0.179*smoothstep(0.27,0.493,length(fn-0.5));
    return c*exposure;
  }
`;
const deep = 'const bool cave=true;\n' + BLUE;
const shelf = 'const bool cave=false;\n' + BLUE;

export const CAVE_WAVES = deep + WAVES;
export const DEEP_WATER_SOURCE = deep + BELOW;
export const REEF_WAVES = shelf + WAVES;
export const REEF = shelf + BELOW;
