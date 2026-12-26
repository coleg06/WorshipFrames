// SPDX-License-Identifier: Apache-2.0
import { STILL_LIFE } from './still-life.js';
import { RADIANCE } from './radiance.js';
import { LENS } from './lens.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { glsl } from './shared.js';

const SACRED = LENS + glsl`
  vec3 sanctuaryPrint(vec3 c,vec2 fn){
    // Let the sun, metal edges and candle flames keep a small core above
    // diffuse white while broad banks of colour roll off gradually.
    float falloff=diffuseKey(fn);
    float margin=smoothstep(0.23,0.46,abs(fn.y-0.5));
    float knee=0.107+0.33*margin;
    float y=luma709(c)*falloff/knee;
    return falloff*c*(1.0+0.143*y)/sqrt(1.0+y*y);
  }
`;

// Keep fine wood texture and the hill silhouettes at the output resolution.
// Only the slow, broad sky density is sampled at half resolution.
const CROSS_CAMERA = glsl`
  float crossScale() { return 1.02+0.228*(u_p.x-0.15); }
  vec2 crossPoint(vec2 fn) {
    float scale=crossScale();
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(0.68,1.67,aspect);
    float cx=max(0.5+wide*0.257,1.0-0.416*scale/aspect);
    return vec2(1275,456)+(fn-vec2(cx,0.511))*vec2(aspect,-1.0)*(941.0/scale);
  }
`;
export const STORM_LIGHT = RADIANCE + MOVING_AIR + CROSS_CAMERA + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 pos=crossPoint(fn);
    vec2 p=(pos-vec2(836,470))*vec2(1.0,-1.0)/941.0;
    // Separate stratus decks travel at different speeds. The projected
    // spacing gets tighter toward the horizon. Advect both broad weather
    // and its fine structure, leaving no fixed distortion over the sky.
    float altitude=max(0.39,p.y*0.84+1.03);
    vec2 v=p*vec2(2.21,6.79)/altitude+u_seed.xy;
    vec2 flow=vec2(1.90,0.119)*(0.26+0.87*u_p.y);
    float storm=carry(v,flow,0.0);
    float veil=carry(v*vec2(3.17,2.29)+0.16*storm,flow*2.84,0.23);
    float rift=carry(v*vec2(1.51,1.84)+vec2(0.0,0.35*veil),flow*0.92,0.51);
    return clamp(vec3(0.5+0.25*storm,0.5+0.25*veil,0.5+0.25*rift),0.0,1.0);
  }
`;

export const GOOD_FRIDAY = STILL_LIFE + LIGHT_MOTION + CROSS_CAMERA + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(0.68,1.67,aspect);
    vec2 p=crossPoint(fn);
    vec2 pos=p/vec2(textureSize(u_material,0));
    float aa=plateFootprint(crossScale());
    vec3 weather=texture(u_lightField,fn).rgb-0.5;
    float density=weather.x+0.51*weather.y+0.23*weather.z;
    vec3 dusk=negativeAt(p,aa);
    vec3 night=mix(vec3(0.23,0.38,0.64),gel(u_pal[1]),0.28);
    vec3 apricot=mix(vec3(1.0,0.428,0.122),gel(u_pal[3]),0.39);
    float glow=bell((pos.y+0.26*pos.x-0.819)*17.4);
    float weatherEdge=1.0-smoothstep(0.62,0.736,pos.y);
    // Project the far left foothills through the rain. Preserve the
    // photographed outcrops, heather and ridgelines all the way across
    // the wall, without bringing the timber or opening in the sky back.
    if(pos.x<0.0) {
      float run=-pos.x;
      float near=0.078*run/(0.089+run);
      vec2 edge=vec2(near,pos.y);
      float x=0.423-abs(0.423-mod(0.161+0.68*run,0.846));
      float y=0.711+(pos.y-0.711)*(1.0+0.16*run)-0.022*sin(2.16*run);
      float sharp=log2(max(aa,1.0+1.59*run));
      vec3 foothills=textureLod(u_material,vec2(x,y),sharp).rgb;
      vec3 transition=textureLod(u_material,edge,sharp).rgb;
      float rain=0.018+0.014*weather.y+0.012*density;
      vec3 distant=foothills*(0.74+0.27*weather.z)+night*rain;
      dusk=mix(transition,distant,smoothstep(0.0,0.187,run));
    }
    float relief=smoothstep(0.006,0.032,dusk.b);
    float sky=weatherEdge*relief;
    float time=lightPhase();
    float span=lightTravel(1.0);
    float sun=0.79+0.23*swingAt(u_seed.z*0.147+0.5*PI,time,span)
                  +0.117*swingAt(u_seed.w*0.24,2.0*time,span);
    float cloud=exp2(-density*(1.73+2.26*u_p.z));
    float opening=smoothstep(-0.107,0.34,0.073-density);
    float illumination=sun*u_p.w*(0.35+0.93*opening);
    vec3 c=roomLight(dusk,0.27);
    // A moving, optically thick lower bank interrupts the high overcast.
    // Its edge catches sunset while the underside stays cool in shadow.
    // The timber and foreground keep their own fixed silhouettes.
    float baseSide=smoothstep(0.24,0.81,pos.x);
    float gap=pos.y+0.163*pos.x-0.742+0.059*weather.z;
    float slit=bell(gap*19.2)*baseSide;
    float lower=smoothstep(-0.098,0.142,density-0.03*pos.x+0.17*weather.z);
    float lining=bell(7.0*(density+0.16*weather.z-0.026));
    vec3 lowSky=night*(0.043+0.053*cloud+0.082*slit);
    c=mix(c*0.74,mix(c*cloud,lowSky,0.17+0.61*lower),sky);
    c+=night*sky*(0.008+0.015*u_p.z)*smoothstep(-0.29,0.28,weather.y-density);
    c+=apricot*sky*slit*(0.088+0.47*lining+0.29*opening)*illumination;
    // Only sky or reflected warm light can carry the last streak of sun.
    // Preserve the silhouetted beams and the broken grass at the horizon.
    float afterglow=smoothstep(0.19,0.971,pos.x)*glow;
    float warm=smoothstep(0.017,0.33,dusk.r-dusk.b);
    c+=dusk*apricot*illumination*(1.63*warm+0.84*afterglow)*(1.0-0.86*lower*sky);
    c+=apricot*illumination*afterglow*0.136*sky;
    float margin=smoothstep(0.065,0.24,abs(pos.x-0.76));
    // Hold the exposed edges of the opening below the text, even when
    // the brighter second bank and a break in the storm align.
    c*=(0.864+0.136*wide)/(1.0+(3.88-0.47*wide)*luma709(c));
    c+=apricot*warm*illumination*(0.051+margin*0.021);
    return c;
  }
`;

export const PENTECOST = SACRED + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 red=gel(u_pal[2]),amber=gel(u_pal[3]),night=gel(u_pal[1]);
    vec2 q=p*(0.83+0.61*u_p.x);
    vec2 v=q*vec2(3.78,2.27)+u_seed.xy;
    float wind=stream(v,vec2(1.67,3.61),drift()+0.36);
    float heat=stream(1.86*v+0.93*wind*u_p.y,vec2(0.96,4.7),drift());
    float shimmer=stream(4.13*v+heat+wind,vec2(1.16,4.8),drift()+0.17);
    float braid=wind+0.53*heat+0.23*shimmer;
    float fuel=0.43*smoothstep(0.04,0.49,abs(fn.x-0.5))+0.28*wind-0.085;
    float y=fn.y-fuel-0.096*heat;
    float w=0.051+0.123*u_p.z;
    float line=bell(y/w),light=exp(-max(0.0,y)*3.91);
    float hot=smoothstep(0.09,0.61,-y+0.087*shimmer);
    vec3 c=u_pal[0]+night*(0.022+0.049*bell((y-0.19)/0.23))*exp2(1.45*heat);
    c+=red*0.22*light*exp2(1.89*braid);
    c+=amber*(0.094*line+0.48*hot+0.044*light)*u_p.w*exp2(2.18*heat);
    c+=red*0.22*bell((y+0.13)/w)*exp2(1.62*wind);
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 grid=p*(12.0+8.1*k)+k*18.27+u_seed.yz;
      grid.x+=0.31*sin(6.7*p.y+2.65*k+t)+0.18*wind;
      grid.y-=(16.0+k*10.0)*drift();
      vec2 id=vec2(floor(grid.x),mod(floor(grid.y),16.0+k*10.0));
      vec2 h=hash22(id);
      vec2 pos=fract(grid)-0.5-0.53*(hash22(id+0.371)-0.5);
      float spark=spot(pos*vec2(24.6,9.32));
      float flare=spot(pos*vec2(8.3,5.63));
      float gate=smoothstep(0.982,1.012,h.y+0.067*u_complexity);
      float fade=(1.0-smoothstep(0.141,0.228,length(pos)))*bell((y-0.17)*3.18);
      c+=amber*gate*fade*(spark*1.23+0.13*flare)*u_p.w;
    }
    float narrow=1.0-smoothstep(0.56,1.71,u_resolution.x/u_resolution.y);
    c*=1.0-0.32*narrow*bell(2.67*p.y);
    return sanctuaryPrint(c,fn);
  }
`;
