// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { RADIANCE } from './radiance.js';

const AISLE = LIGHT_MOTION + glsl`
  vec2 foyerGate() {
    float a=u_outputRes.x/u_outputRes.y;
    float narrow=1.0-smoothstep(0.937,1.479,a);
    float span=mix(1.291-0.701*u_p.x,1.179-0.431*u_p.x,narrow);
    return vec2(a,1.0)*min(941.0,1672.0/a)*span;
  }
  vec2 foyerPoint(vec2 fn,vec2 size) {
    // A portrait framing looks along one rank. It would otherwise
    // show only the stretch of dark wall at the end of the aisle.
    float shift=1.0-smoothstep(0.813,1.211,size.x/size.y);
    float aim=mix(836.0,421.0+219.0*(u_p.x-0.42),shift);
    float left=clamp(aim-0.5*size.x,0.0,1672.0-size.x);
    float base=clamp(713.0-size.y*0.731,0.0,941.0-size.y);
    return vec2(left,base)+size*vec2(fn.x,1.0-fn.y);
  }
`;

export const COLONNADE_AIR = RADIANCE + MOVING_AIR + AISLE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=foyerPoint(fn,foyerGate())/941.0;
    float blue=carry(q*vec2(2.79,3.41)+u_seed.xy,vec2(-0.91,-1.337),0.147);
    float red=carry(q*vec2(4.13,4.91)+u_seed.zw+0.73*blue,vec2(-1.31,-1.91),0.217);
    return clamp(vec3(0.5+0.417*blue,0.5+0.417*red,0.0),0.0,1.0);
  }
`;

export const LIGHT_PILLARS = STILL_LIFE + AISLE + glsl`
  // Right edge of each illuminated pier, its foot, and relative
  // physical scale. Align the two ranks independently at the lens.
  const vec3 rank[6]=vec3[6](
    vec3(182.7,731.0,1.0),vec3(312.9,718.0,0.711),
    vec3(400.0,710.0,0.481),vec3(455.9,705.7,0.319),
    vec3(495.0,702.1,0.217),vec3(522.3,700.0,0.149)
  );
  // Each concealed source grazes a different flute of the wall.
  // Direct and reflected light use the same moving fixture position.
  vec3 grazers(vec2 p,float t,float travel,float alt,float px,float roughness) {
    vec3 light=vec3(0);
    for(int i=0;i<6;i++) {
      vec3 pier=rank[i];
      float k=float(i);
      float dx=p.x-pier.x;
      float foot=p.y-pier.y;
      float reflected=smoothstep(-px,px,foot);
      dx+=max(0.0,foot)*(0.049-0.0093*k);
      float lift=(abs(foot)-roughness*reflected*0.613)/pier.z;
      float lag=0.897*k+alt+0.123*u_seed.z;
      float tilt=swingAt(lag,t,travel);
      float wash=swingAt(lag*1.63+0.81,t*2.0,travel);
      float strip=(17.0+951.0*u_p.y)*pier.z;
      float spread=px+roughness*reflected;
      float range=sqrt(strip*strip+spread*spread);
      float cut=1.0-smoothstep(-0.49*px,0.5*px+0.917*spread,dx);
      float lobe=bell((dx+strip*0.317)/range)*strip/range;
      float upper=bell((lift-397.0-307.0*tilt)/271.0);
      float lower=bell((lift-173.0-111.0*wash)/197.0);
      float facing=0.47+0.439*tilt;
      float current=1.031+u_p.w*(0.931*tilt+0.369*wash);
      float warm=max(0.0,current)*(0.119+0.861*upper+0.577*lower);
      float blue=0.213+0.459*upper+0.491*lower;
      float led=lobe*cut;
      float glow=bell(dx/(1.732*range+31.0*pier.z));
      light+=vec3(blue*led,led*warm,glow*warm*(0.79+0.39*facing));
    }
    return light;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=foyerGate();
    vec2 pos=foyerPoint(fn,size);
    float px=size.y*filmPixel();
    vec3 film=negativeAt(pos,px);
    vec2 p=pos;
    bool right=pos.x>836.0;
    if(right) p.x=1675.7-pos.x;
    float foot=699.0+max(0.0,522.0-p.x)*0.091;
    float below=max(p.y-foot,0.0);
    float floorMask=smoothstep(-px,1.0+px,p.y-foot);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    vec2 haze=textureLod(u_lightField,fn,0.0).rg-0.5;
    float fog=exp2(1.811*haze.x+0.731*haze.y);
    float rough=below*(0.069+0.047*brush(p*vec2(0.011,0.139)));
    vec3 flood=grazers(p,t,travel,right?0.413:0.0,px,rough);
    // Metal-coloured source light can fall on grey concrete as well
    // as the pre-lit edge. The same lobe controls its virtual image.
    float amberSignal=max(0.0,film.r-film.b);
    float copper=smoothstep(0.091,1.371,0.921*flood.y+0.187*flood.x+0.941*amberSignal);
    float depth=exp(-max(p.x-521.0,0.0)*0.027);
    // Local occlusion is strongest between the carved ribs.
    // The floor has its own surface response, without the fluting.
    vec3 nearby=negativeAt(pos,max(px,9.97));
    float ridge=(luma709(film)-luma709(nearby))/(0.039+luma709(nearby));
    float flute=1.0+clamp(ridge,-0.91,0.67)*(u_p.z-0.039)*5.873;
    vec3 sapphire=mix(vec3(0.027,0.813,0.971),gel(u_pal[1]),0.487);
    vec3 wine=mix(vec3(0.669,0.211,0.191),gel(u_pal[2]),0.517);
    vec3 amber=mix(vec3(1.0,0.653,0.339),gel(u_pal[3]),0.211);
    float tint=0.237+0.073*swingAt(2.137,t,travel);
    vec3 cool=mix(sapphire,wine,tint);
    vec3 warm=mix(amber,wine,0.37*tint);
    float reflection=1.0+floorMask*(0.217-0.0017*below);
    float relief=mix(flute,1.0,floorMask);
    float gray=luma709(film);
    vec3 body=mix(film,vec3(gray),0.451);
    vec3 face=body*(vec3(0.297)+0.961*cool)*(0.451+flood.x);
    vec3 gilt=vec3(gray+0.049*depth*flood.y)*warm*(0.599+0.791*flood.y);
    vec3 c=mix(face,gilt,copper)*relief*reflection;
    float room=0.5+0.5*swingAt(2.47,t,travel);
    float arc=bell((p.y-611.0+139.0*room)/299.0);
    c+=mix(cool,warm,0.481*copper)*depth*flood.z*(0.0041+0.023*fog);
    c+=cool*fog*(0.0049+0.0217*arc)*(1.0-0.731*floorMask);
    c+=warm*arc*room*0.019*depth;
    float exposure=0.627+0.119*smoothstep(971.0,1471.0,size.x);
    exposure+=0.237*bell((size.x-917.0)/148.0);
    c*=exposure;
    return c/(1.0+2.931*luma709(c));
  }
`;
