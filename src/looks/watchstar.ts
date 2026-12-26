// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { STILL_LIFE } from './still-life.js';

// Keep both render passes on the same camera aperture. The intermediate
// light buffer may have odd dimensions rounded down at half resolution.
export const NIGHT_GATE = glsl`
  vec2 fieldSize() {
    float aspect=u_outputRes.x/u_outputRes.y;
    return vec2(aspect,1.0)*min(941.0,1672.0/aspect);
  }
  vec2 nightPoint(vec2 fn) {
    vec2 size=fieldSize();
    vec2 center=clamp(viewCenter(size),0.5*size,vec2(1672,941)-0.5*size);
    return center+(fn-0.5)*size*vec2(1.0,-1.0);
  }
  vec2 skyPosition(vec2 fn) {
    return (nightPoint(fn)-vec2(836.0,470.5))*vec2(1.0,-1.0)/941.0;
  }
`;

// Cirrus travels farther in front of the camera than the haze on the
// horizon. A sunken wind shear advects the two ends of a filament at
// slightly different speeds. The sky field needs no plate or atlas.
export const nightAir = (framing: string) => RADIANCE + MOVING_AIR + framing + NIGHT_GATE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=skyPosition(fn);
    vec2 h=turn(0.146)*p;
    vec2 wind=vec2(-1.713,0.37);
    vec2 v=h*vec2(2.7,7.91)+u_seed.xy;
    float front=carry(v,wind,0.17);
    float swirl=carry(v*1.87+front*0.719,1.79*wind,0.481);
    vec2 fine=h*vec2(12.73,61.1)+u_seed.wz+1.23*swirl;
    float streak=carry(fine,vec2(-8.72,0.413),0.73);
    float sheet=front+0.633*swirl+0.231*streak;
    float low=carry(p*vec2(3.17,13.71)+u_seed.zx,vec2(2.091,0.113),0.509);
    vec3 value=vec3(sheet*0.391,low*0.519,swirl*0.397);
    return 0.5+value*inversesqrt(1.0+4.0*value*value);
  }
`;

export const DIFFRACTION = glsl`
  // Narrow diffraction spikes around a saturated point source.
  // Integrate across the spike, preserving energy in preview and
  // on small screens. Slight dispersion at the ends of each pair.
  vec3 spike(vec2 q,float extent,float width,float pixel) {
    float z=abs(q.x)/extent;
    float sigma=width*(1.0+2.47*z);
    float aa=sqrt(sigma*sigma+0.423*pixel*pixel);
    float falloff=exp(-z*3.91)*sigma/aa;
    vec3 across=(q.y+vec3(-0.00058,0.0,0.00071)*z)/aa;
    vec3 core=exp(-across*across);
    // A narrow line and a much wider scatter lobe. The diffraction
    // orders are not coincident for red and blue light.
    vec3 order=sin(z*vec3(11.9,14.3,17.7)+0.41);
    return (core*(0.79+0.21*order*order)+0.051*exp(-0.059*across*across))*falloff;
  }
  vec3 guidingStar(vec2 d,float gain,float seeing,float detail,float softness,vec3 hue,float frame) {
    vec2 q=d/frame;
    float r=length(q);
    float aa=opticalPixel()/frame;
    float area=0.00000591;
    float disc=area+0.43*aa*aa;
    float core=5.19*exp(-r*r/disc)*area/disc;
    float flare=0.617*bell(r/(0.009+0.012*softness));
    float spill=0.267*exp(-r/(0.019+0.047*softness));
    vec2 k=turn(0.019)*q;
    vec3 cut=spike(k,0.119,0.00087,aa)*1.517+spike(k.yx,0.147,0.00093,aa)*1.571;
    vec2 pair=turn(0.787)*k;
    cut+=0.69*detail*(spike(pair,0.117,0.000763,aa)+spike(pair.yx,0.111,0.000763,aa));
    vec3 hot=mix(hue,vec3(1.0),0.553);
    // Scattered light persists after the diffracted image fades.
    vec3 glow=mix(hue,hot,0.557)*(spill+flare)*sqrt(seeing);
    return gain*(glow+hot*(core+cut*(0.39+0.731*detail))*seeing);
  }
`;

export const NIGHT_LENS = STILL_LIFE + LIGHT_MOTION + glsl`
  // Atmospheric scintillation is strongest near the horizon. The
  // pinpoints keep their bearings. An unresolved point spreads its
  // energy over the pixel footprint instead of blinking in and out.
  vec3 pointStars(vec2 p,float cells,float salt,float density,float t,vec3 tint,float air) {
    vec2 g=p*cells+u_seed.zw+salt;
    vec2 id=floor(g);
    vec2 u=fract(g)-0.5;
    vec2 rn=hash22(id+u_seed.yw);
    vec2 m=hash22(id.yx+vec2(salt,29.17));
    u-=0.673*(rn-0.5);
    float appear=smoothstep(0.0,0.09,density-m.x);
    float area=pow(0.00046+0.00073*m.y*m.y,2.0);
    float scenePixel=opticalPixel()*fieldSize().y/941.0;
    float footprint=area+0.391*scenePixel*scenePixel;
    float span=min(1.0,lightTravel(1.0));
    float phase=TAU*rn.y;
    float low=swingAt(phase,2.0*t,span);
    float high=swingAt(TAU*rn.x,5.0*t+0.483*sin(u_theta),span);
    float pulse=exp2(air*(0.575*low+0.31*high));
    float size=area/footprint;
    float strength=0.083+0.373*pow(m.y,6.0);
    float r=dot(u,u)/(cells*cells*footprint);
    float core=exp(-r)+0.017*exp(-0.077*r);
    vec3 temp=mix(vec3(0.761,0.87,1.0),tint,rn.y);
    vec2 edge=abs(fract(g)-0.5);
    float feather=1.0-smoothstep(0.41,0.5,max(edge.x,edge.y));
    return temp*strength*appear*core*size*pulse*feather;
  }
  vec3 nightStars(vec2 p,float cells,float salt,float density,float t,vec3 tint) {
    return pointStars(p,cells,salt,density,t,tint,1.0);
  }
  vec3 vacuumStars(vec2 p,float cells,float salt,float density,vec3 tint) {
    return pointStars(p,cells,salt,density,0.0,tint,0.0);
  }
` + DIFFRACTION;
