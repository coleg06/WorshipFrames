// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { houseAir, STAGE_OPTICS } from './house-lights.js';
import { FALLING_SNOW } from './snow-layer.js';

const CLEARING = glsl`
  vec3 snowCamera(vec2 fn) {
    float a=u_outputRes.x/u_outputRes.y;
    float h=min(941.0,1672.0/a);
    float portrait=1.0-smoothstep(0.691,1.51,a);
    vec2 center=vec2(836.0-393.0*portrait,470.5+0.343*(941.0-h));
    return vec3(center+h*vec2(a,-1.0)*(fn-0.5),h);
  }
`;
export const WINTER_AIR = houseAir(CLEARING, '(snowCamera(fn).xy-vec2(836,470.5))*vec2(1,-1)/941.0');

export const FOLLOWSPOT_SNOW = STILL_LIFE + LIGHT_MOTION + STAGE_OPTICS + CLEARING + FALLING_SNOW + glsl`
  // A single lantern offstage right follows a mark across a snowy
  // clearing. Throw the same cone through eleven layers of air and
  // onto the snow underfoot. Flakes cannot fall below the ground.
  vec3 renderLook(vec2 uv,vec2 fn) {
    float a=u_outputRes.x/u_outputRes.y;
    float portrait=1.0-smoothstep(0.691,1.51,a);
    vec3 frame=snowCamera(fn);
    vec2 p=frame.xy;
    float px=frame.z*filmPixel();
    vec3 base=negativeAt(p,px);
    vec3 air=textureLod(u_lightField,fn,0.0).rgb-0.5;
    vec3 glow=negativeAt(p,max(px,19.3));
    vec3 night=mix(vec3(0.039,0.241,0.693),gel(u_pal[1]),0.137);
    vec3 gold=mix(vec3(1,0.417,0.109),gel(u_pal[2]),0.193);
    vec3 moon=mix(vec3(0.337,0.573,1.0),gel(u_pal[3]),0.169);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.13));
    float swing=swingAt(1.17+0.371*u_seed.z,t,travel);
    float drift=swingAt(1.91,2.0*t,travel);
    float height=swingAt(0.341,t,travel);
    float pan=0.47*swing+0.091*drift;
    float mist=exp2(1.71*air.x+1.113*air.y+0.473*air.z);
    float key=0.881+0.231*height+0.109*drift;
    float forest=1.0-smoothstep(179.0,429.0,p.x);
    float snow=smoothstep(571.0,719.0,p.y);
    float light=smoothstep(0.031,0.147,base.r-base.b);
    float tree=bell((p.x-117.0)/217.0);
    float warmth=0.669+0.273*drift+0.201*height;
    vec3 fir=roomLight(base,0.313)*(0.693+0.191*air.r+0.431*light*warmth);
    fir+=gold*(0.337*tree+0.091)*warmth*max(0.0,glow.r-glow.b);
    fir+=night*(0.0039+0.0131*mist)*(1.0-0.73*forest);
    vec2 gate=vec2(836,511);
    const float lens=1231.0;
    const float ground=263.0;
    vec3 eye=normalize(vec3(p-gate,lens));
    vec3 source=vec3(781.0-839.0*portrait,-1017,1591);
    vec3 mark=vec3(71.0+mix(347.0,131.0,portrait)*pan-403.0*portrait,ground,1186.0+63.0*height);
    vec3 axis=normalize(mark-source);
    float stop=min(2781.0/eye.z,ground/max(0.0001,eye.y));
    float slope=0.119-0.023*portrait;
    Shaft beam=section(eye,source,axis,slope,stop);
    float pool=litFloor(eye*stop-source,axis,slope)*snow;
    float shine=key*beam.path*beam.attenuation;
    // The shallow depressions between drifts stay blue. Resolve
    // the hard glints of snow grains against the surrounding powder.
    vec3 iceCap=negativeAt(p,max(px,5.8));
    float powder=clamp((base.b-iceCap.b)/(0.021+iceCap.b),-0.61,0.991);
    float sparkle=smoothstep(0.213,0.731,powder);
    float relief=(0.029+1.291*base.b)*(0.751+0.691*powder);
    vec3 keyLight=mix(moon,vec3(1,0.943,0.789),0.481);
    vec3 c=fir+keyLight*key*pool*(relief+0.39*sparkle);
    float plume=0.871+0.39*air.z+0.41*air.x;
    c+=moon*shine*(0.071+0.129*mist)*plume;
    c+=moon*(0.033+0.47*base.b)*pool*key*powder*powder;
    vec2 field=snowGate(fn);
    float clock=u_phase*max(1.0,u_osc);
    vec2 optics=vec2(0.197+0.279*u_p.x,0.133+6.41*u_p.y);
    float brightness=0.0;
    float scatter=0.0;
    for(int i=0;i<11;i++){
      float k=float(i);
      float z=(k+0.449)/10.91;
      float depth=2411.0/(1.0+4.71*z*z);
      vec3 position=eye*(depth/eye.z);
      float proximity=1.0-smoothstep(239.0,ground,position.y);
      float clear=1.0-forest*smoothstep(831.0,1271.0,depth);
      float flux=flake(field,k,z,1.671*u_p.z,0.13+8.71*u_p.w,filmPixel(),clock,optics);
      float ice=flux*(0.319+0.731*z)*proximity*clear;
      vec3 fromLamp=position-source;
      float along=dot(axis,fromLamp);
      float radius=12.37+along*slope;
      float distance=length(fromLamp-along*axis)/radius;
      float lit=1.0-smoothstep(0.479,1.071,distance);
      brightness+=ice;
      scatter+=ice*(lit*key+0.131*shine);
    }
    c+=keyLight*1.421*scatter+moon*0.173*brightness;
    c+=gold*brightness*tree*0.371*warmth;
    float y=luma709(c);
    float knee=0.259+0.421*pool+0.497*light+0.163*tree;
    knee+=0.317*scatter/(0.531+scatter);
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
