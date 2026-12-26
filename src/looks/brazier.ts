// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { STILL_LIFE } from './still-life.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';
import { CINDERS } from './cinders.js';

const BOWL = LIGHT_MOTION + glsl`
  // Keep the cast lip and its coal bed on the same plane as the jets.
  const vec2 fireOrigin=vec2(1276.0,685.5);
  vec2 frameSize() {
    float a=u_outputRes.x/u_outputRes.y;
    float height=1159.0-373.0*smoothstep(1.77,4.17,a);
    height+=323.0*(1.0-smoothstep(0.573,1.601,a));
    return vec2(a,1.0)*max(height,713.0/max(0.4,a));
  }
  vec2 corner(vec2 size) {
    return vec2(min(1672.0,1276.0+0.5*size.x),min(941.0,685.5+max(207.0,0.151*size.y)));
  }
  vec2 frameAt(vec2 fn) {
    vec2 size=frameSize();
    return corner(size)+size*vec2(fn.x-1.0,-fn.y);
  }
  vec2 hearthPoint(vec2 pixel) {
    return (pixel-fireOrigin)*vec2(1.0,-1.0)/941.0;
  }
  float airSpeed(float t,float travel) {
    float gust=0.137*swingAt(4.13,3.0*t,travel)+0.103*swingAt(0.771,5.0*t,travel);
    return (0.261+gust)*(0.173+0.91*u_p.y);
  }
`;

// Trace rays across the bowl. Thin, hot sheets surround a darker fuel
// supply. A wind aloft pulls the plume over after it clears the rim.
export const COMBUSTION = RADIANCE + BOWL + MOVING_AIR + glsl`
  // Fine rolling motion is sampled in the light buffer. Integrate
  // only those scales that fit its footprint. Keep the macro plume
  // independent of preview resolution.
  float eddies(vec2 p,float foot) {
    float f=brush(p);
    vec2 a=turn(0.663)*p*2.07+vec2(9.1,5.7);
    float b=(0.47+0.13*u_complexity);
    f+=b*brush(a)*(1.0-smoothstep(0.41,1.19,foot*2.07));
    vec2 c=turn(0.663)*a*2.07+vec2(9.1,5.7);
    f+=b*b*brush(c)*(1.0-smoothstep(0.31,1.017,foot*4.28));
    return 0.62*f*(1.0-smoothstep(0.39,1.47,foot));
  }
  float updraft(vec2 p,vec2 velocity,float lead,float rate) {
    float turns=max(1.0,max(u_osc,u_wind));
    float phase=turns*u_phase;
    vec2 start=fract(vec2(lead,lead+0.5));
    vec2 age=fract(start+phase)-start;
    vec2 pass=mod(floor(start+phase),turns);
    vec2 move=velocity*u_loopSec*u_speed/(20.0*turns);
    float w=0.5-0.5*cos(TAU*(phase+lead));
    vec2 a=p-age.x*move+vec2(31,47)*pass.x;
    vec2 b=p-age.y*move+vec2(17,41)*pass.y+vec2(47,19);
    float px=opticalPixel()*frameSize().y*rate/941.0;
    return dot(normalize(vec2(w,1.0-w)),vec2(eddies(a,px),eddies(b,px)));
  }
  float jet(vec2 p,vec2 axis,vec2 radius) {
    return length((p-axis)/radius);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 pixel=frameAt(fn);
    vec2 p=hearthPoint(pixel);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float wind=airSpeed(t,travel);
    float y=max(0.0,p.y);
    vec2 flow=p+vec2(y*wind,0.0);
    float ambient=carry(flow*vec2(3.481,5.719)+u_seed.xw,vec2(-1.371,0.13),0.479);
    float air=0.5+0.513*ambient*inversesqrt(1.0+1.1*ambient*ambient);
    if(p.y< -0.031 || p.y>0.731 || abs(flow.x)>0.511) return vec3(0.0,0.0,air);
    float narrow=1.0-smoothstep(0.561,1.71,u_outputRes.x/u_outputRes.y);
    float height=(0.253+0.113*u_p.x)*(1.0-0.167*narrow);
    float lift=1.0+0.087*swingAt(2.73,7.0*t,travel)+0.137*swingAt(0.973,4.0*t,travel);
    float age=y/(height*lift);
    float shear=0.473+0.597*u_p.y;
    float plume=carry(flow*vec2(7.671,4.13)+u_seed.zy,vec2(0.391,19.17),0.37);
    vec2 rolling=vec2(flow.x+0.041*plume,y+0.053*plume)*vec2(12.41,7.73)+u_seed.wx;
    float curl=updraft(rolling,vec2(-0.171,35.13),0.831,12.41);
    float fine=updraft(rolling*2.13+curl*0.871,vec2(0.27,87.17),0.147,26.43);
    float eddy=(0.081*plume+0.043*curl+0.011*fine)*shear;
    float local=0.217+smoothstep(0.0,0.19,y);
    float bend=swingAt(0.731,9.0*t,travel);
    float x=flow.x+local*eddy+0.0517*age*bend;
    float width=0.019+0.0631*u_p.z;
    float rad=0.0;
    float hot=0.0;
    float transmit=1.0;
    // The camera sees the front of the fuel first. Accumulate through
    // seven depths, including the optically thin gaps between flames.
    for(int i=0;i<7;i++) {
      float z=(float(i)-3.0)*0.0317;
      float up=p.y-0.039*z;
      vec2 flow3=rolling+vec2(z*4.19,2.13*z)+u_seed.yz;
      float braid=updraft(flow3,vec2(0.317,41.17),0.527,12.41);
      vec2 q=vec2(x+0.029*local*braid,z+0.0471*curl-0.033*braid);
      float center=jet(q,vec2(-0.029,-0.027),vec2(0.069,0.052));
      float lhs=jet(q,vec2(-0.147,0.013),vec2(0.053,0.03));
      float rhs=jet(q,vec2(0.117,0.017),vec2(0.069,0.045));
      float feed=min(center,min(lhs+0.641*age,rhs+0.391*age));
      float mixing=0.349*plume+0.193*curl+0.117*fine+0.247*braid;
      float shell=feed-0.913+age*0.937+shear*mixing;
      float edge=bell(shell/(width+0.0793));
      float density=1.0-smoothstep(-width,0.077+width,shell);
      float knee=1.0-smoothstep(0.691,1.391,age+0.13*mixing);
      float ignition=smoothstep(-0.003,0.013,up+0.005*braid);
      float fire=transmit*ignition*knee*(0.673*edge+0.141*density);
      float heat=exp2(0.719*braid+0.373*curl-0.717*age);
      rad+=fire*heat;
      hot+=fire*heat*heat*(0.197+0.577*edge);
      transmit*=1.0-0.081*density*ignition;
    }
    float burn=1.0-smoothstep(0.319,0.49,abs(flow.x));
    rad*=burn;
    hot*=burn;
    return vec3(rad/(rad+0.37),hot/(hot+0.31),air);
  }
`;

export const BRAZIER = STILL_LIFE + BOWL + CINDERS + glsl`
  // The stone ledge ends on the left. Beyond it, extend the view
  // with independent cloud, sky and three ridge profiles. Sky colours
  // follow the local gradient, not the jagged mountain silhouette.
  vec3 distantHills(vec2 p,float px) {
    float x=p.x;
    float mist=bell((p.y-659.0)/147.0);
    float gold=bell((p.y-661.0)/37.1);
    float sunset=bell((x+39.0)/641.0);
    float shade=billow(p/vec2(411.0,73.0)+vec2(14.139,7.91));
    float cloud=billow(p/vec2(641.0,171.0)+0.79*shade);
    float scatter=exp2(0.761*shade+1.13*cloud);
    float warmth=0.093+0.907*sunset;
    vec3 sky=vec3(0.0031,0.011,0.041)+scatter*vec3(0.0061,0.0091,0.017);
    sky+=vec3(0.079,0.043,0.053)*(mist*scatter*warmth);
    sky+=vec3(0.119,0.037,0.017)*(gold*sunset*scatter);
    float reach=smoothstep(0.0,433.0,-x);
    for(int i=0;i<3;i++) {
      float k=float(i);
      float bank=8.91*k+7.319;
      float fold=billow(vec2(x/(419.0+79.0*k),bank));
      float tooth=brush(vec2(x/97.1,bank+13.0));
      float level=706.0+49.0*k+(51.0*fold+5.3*tooth-11.0)*reach;
      float soft=8.7+3.71*k+0.39*px;
      float rock=smoothstep(level-soft,level+soft,p.y);
      vec3 blue=vec3(0.007,0.012,0.031)*exp(-0.757*k);
      sky=mix(sky,blue*(0.71+0.369*scatter),rock);
    }
    return sky;
  }
  vec3 landscape(vec2 p,float px) {
    float elevation=max(0.0,-p.y);
    float reach=max(0.0,-p.x);
    vec2 q=max(p,vec2(0.0));
    float fade=min(83.0,elevation*0.29+reach*0.071);
    vec3 sky=negativeAt(q,px+fade);
    if(p.x<47.0) {
      float distance=smoothstep(-47.0,171.0,-p.x);
      sky=mix(sky,distantHills(p,px),distance);
    }
    return sky*exp(-0.00211*elevation);
  }
  float sampleFire(vec2 uv) {
    vec2 weight=textureLod(u_lightField,clamp(uv,0.0,1.0),0.0).rg;
    return weight.x+0.39*weight.y;
  }
  float scatterRing(vec2 fn,vec2 stepSize) {
    float light=0.0;
    vec2 ray=vec2(1,0);
    for(int i=0;i<8;i++) {
      ray=turn(2.39996)*ray;
      light+=sampleFire(fn+ray*stepSize*sqrt((float(i)+1.0)*0.125));
    }
    return light*0.125;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=frameSize();
    vec2 pixel=frameAt(fn);
    vec2 p=hearthPoint(pixel);
    float px=size.y*opticalPixel();
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float wind=airSpeed(t,travel);
    vec3 field=textureLod(u_lightField,fn,0.0).rgb;
    float haze=exp2((field.b-0.5)*2.39);
    vec3 film=landscape(pixel,filmPixel()*size.y);
    vec3 navy=mix(vec3(0.143,0.293,0.873),gel(u_pal[1]),0.417);
    vec3 blush=mix(vec3(0.679,0.131,0.133),gel(u_pal[2]),0.417);
    vec3 flame=mix(vec3(1,0.329,0.029),gel(u_pal[3]),0.143);
    vec3 orange=mix(vec3(0.971,0.161,0.019),blush,0.173);
    // Probe the changing firelight just above the coals. The metal,
    // stone, and sky respond to one and the same exposure.
    vec2 probe=vec2(1,0)+(fireOrigin-corner(size))*vec2(1,-1)/size;
    probe.y+=27.0/size.y;
    float feedback=0.0;
    for(int i=0;i<7;i++) {
      float shift=float(i)-3.0;
      feedback+=sampleFire(probe+vec2(39.0*shift,11.0*cos(shift*3.0))/size);
    }
    feedback*=3.0/7.0;
    float response=(0.559+0.487*feedback)*(0.601+0.539*u_p.w);
    float sky=1.0-smoothstep(641.0,695.0,pixel.y);
    vec3 clouds=film*mix(vec3(0.77),navy*1.17,0.37)*(0.551+0.439*haze);
    float western=smoothstep(-1761.0,241.0,pixel.x);
    clouds+=blush*0.017*bell((p.y-0.04)*9.17)*haze*western;
    float metal=smoothstep(0.0,0.057,film.r-film.b);
    vec3 iron=film*mix(vec3(0.67),vec3(1,0.87,0.71)*response,metal);
    iron+=flame*(0.021+0.231*metal)*response*pow(max(0.0,film.r),0.731);
    float bowl=smoothstep(987.0,1011.0,pixel.x)*(1.0-smoothstep(1541.0,1563.0,pixel.x));
    float ledge=smoothstep(779.0,869.0,pixel.y)*smoothstep(291.0,941.0,pixel.x);
    float reach=max(bowl,ledge)*(1.0-sky);
    vec3 c=mix(mix(film*0.67,clouds,sky),iron,reach)+navy*0.00313+u_pal[0]*0.119;
    float mouth=1.0-smoothstep(0.214,0.271,abs(p.x));
    float rim=685.5+5.91*sqrt(max(0.0,1.0-pow(abs(p.x)*3.7,2.0)));
    float above=1.0-smoothstep(rim-px,rim+px,pixel.y);
    float shield=above*mix(mouth,1.0,smoothstep(0.0,0.059,p.y));
    float rad=0.37*field.r/max(0.03,1.0-field.r);
    float hot=0.31*field.g/max(0.03,1.0-field.g);
    vec2 q=p+vec2(max(p.y,0.0)*wind,0.0);
    float glow=0.0;
    if(abs(q.x)<0.583 && p.y> -0.131) {
      glow=0.159*scatterRing(fn,16.71/size)+0.083*scatterRing(fn,42.3/size);
    }
    float cloud=spot((q-vec2(0,0.103))/vec2(0.247,0.191));
    vec3 bloom=flame*glow+orange*0.111*cloud*response*haze;
    c+=bloom*u_p.w*(0.179+0.821*shield);
    vec3 fire=mix(vec3(1.0,0.129,0.011),flame,smoothstep(0.13,0.957,rad));
    vec3 core=vec3(1.0,0.803,0.317)*hot*(0.611+0.639*rad);
    c+=shield*(fire*rad*1.21+core);
    if(abs(q.x)<0.569 && q.y>0.0) {
      float plume=bell(q.x*6.27)*(1.0-smoothstep(0.49,0.569,abs(q.x)));
      c+=ash(q,px/941.0,0.371,0.013,1.17,0.913)*plume;
    }
    return c;
  }
`;
