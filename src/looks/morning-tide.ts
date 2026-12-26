// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { SHALLOWS } from './shallows.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

// Choose a crop at the requested horizon and keep the low sun in
// view in portrait. Both passes use the same unrounded output aspect.
const CAMERA = LOCATION + glsl`
  const float bank=643.0/941.0;
  const vec2 dawn=vec2(0.143,0.631);
  vec4 lakeView() {
    float aspect=u_outputRes.x/u_outputRes.y;
    float level=0.5+u_p.x;
    float aperture=max(coverage(aspect),max((1.0-level)/bank,level/(1.0-bank)));
    float width=aspect/(gate*aperture);
    float x=clamp(dawn.x-0.157*width,0.0,max(0.0,1.0-width));
    return vec4(x,bank+level/aperture,width,1.0/aperture);
  }
  // Include the sky seen in the ripples on either side of the frame.
  vec4 skyRect(vec4 view) {
    float upper=min(view.y-view.w,2.0*bank-view.y-0.157);
    return vec4(view.x-0.043,upper,view.z+0.086,bank-upper+0.0037);
  }
`;

// Cache cirrus and low lake fog at landscape coordinates. A reflection
// samples the same cloud at the same instant as a ray above the water.
export const MORNING_AIR = CAMERA + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 rect=skyRect(lakeView());
    vec2 p=metres(rect.xy+fn*rect.zw);
    float front=carry(p*vec2(2.71,5.81)+u_seed.xy,vec2(1.143,0.219),0.317);
    float drift=carry(p*vec2(4.97,16.21)+u_seed.zw+0.63*front,vec2(2.219,0.271),0.791);
    float vapour=carry(p*vec2(5.31,27.17)+u_seed.xw+0.47*drift,vec2(-2.17,-0.317),0.115);
    float lace=carry(p*vec2(11.93,58.17)+0.39*drift+u_seed.yz,vec2(4.37,0.391),0.667);
    vec3 v=vec3(front+0.61*drift,drift+0.61*lace,vapour)*0.451;
    return 0.5+v*inversesqrt(1.0+4.0*v*v);
  }
`;

export const DAYBREAK_WATER = CAMERA + LIGHT_MOTION + SHALLOWS + glsl`
  vec3 morning(vec2 q,float size,float glow,vec3 indigo,vec3 peach,vec3 sun,float reflection) {
    vec3 c=landscapeAt(q,size);
    vec2 p=metres(q-dawn);
    vec4 rect=skyRect(lakeView());
    vec3 air=texture(u_lightField,(q-rect.xy)/rect.zw).rgb-0.5;
    float cloud=clamp(0.371+1.619*air.r+0.573*air.g,0.0,1.0);
    float direct=exp(-0.731*cloud);
    float fog=exp2(4.67*air.b);
    float haze=u_p.z;
    float shore=bell((q.y-bank+0.014)/0.057);
    float warmth=smoothstep(0.0,0.391,c.r-c.b);
    vec3 tint=mix(indigo,peach,warmth);
    vec3 base=mix(c,tint*luma709(c)*1.371,0.397);
    base*=0.229+0.271*warmth;
    float distanceSun=length(p);
    float edge=exp(-4.39*distanceSun);
    float sky=1.0-smoothstep(0.631,0.661,q.y);
    float ridge=smoothstep(0.583,0.661,q.y)*(1.0-smoothstep(0.061,0.171,luma709(c)));
    float light=glow*(1.0-0.873*ridge);
    base+=indigo*sky*(0.0011+0.057*cloud*cloud);
    base+=peach*haze*(0.0073+0.051*edge)*cloud*sky;
    base*=0.691+0.373*direct;
    base+=peach*light*edge*(0.053+0.201*edge)*direct;
    base+=sun*light*edge*edge*edge*(0.213+0.191*air.g);
    float blur=0.0073+0.0173*reflection;
    base+=sun*glow*sky*(1.0-ridge)*bell(distanceSun/blur)*1.619;
    base+=mix(peach,indigo,0.491)*haze*shore*(0.0091+0.027*fog);
    return base;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 view=lakeView();
    vec2 q=view.xy+vec2(fn.x,-fn.y)*view.zw;
    float pixel=filmPixel()*view.w;
    vec3 blue=gel(u_pal[1]),rose=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 indigo=mix(vec3(0.317,0.477,1.0),blue,0.529);
    vec3 peach=mix(vec3(1.0,0.377,0.113),rose,0.459);
    vec3 sun=mix(vec3(1.0,0.831,0.489),key,0.413);
    float breath=swingAt(0.17,lightPhase(),min(1.0,lightTravel(1.0)));
    float glow=u_p.y*exp2(6.73*u_p.w*breath);
    vec3 c;
    if(q.y<bank) {
      c=morning(q,pixel*941.0,glow,indigo,peach,sun,0.0);
    } else {
      MirrorRay ray=poolRay(q,bank,0.087,10.73,1.037,0.937,0.917,1.139,true);
      vec2 hit=vec2(ray.hit.x,min(ray.hit.y,bank-0.0017));
      float size=941.0*pixel+1.37+ray.rough*(1.719+abs(ray.foam)*1.617);
      vec3 sky=morning(hit,size,glow,indigo,peach,sun,1.0);
      float along=bell((hit.x-dawn.x)/0.079);
      float water=exp2(ray.foam*0.71);
      float reflected=0.207+0.577*ray.fresnel;
      c=sky*reflected*water+indigo*(0.0131+0.0073*water);
      c+=peach*glow*along*0.0271*water;
      // Dark near rocks and reeds interrupt the reflection, which
      // continues independently through the gaps in the grasses.
      vec3 still=landscapeAt(q,941.0*pixel);
      float near=smoothstep(0.689,0.82,q.y);
      float reeds=smoothstep(0.547,0.817,q.x)*near;
      float shore=max(reeds,smoothstep(0.969,1.0,q.y));
      float mask=1.0-smoothstep(0.0087,0.0513,luma709(still));
      c=mix(c,still*0.473,mask*shore);
    }
    c+=u_pal[0]*0.37+vec3(0.0013,0.0017,0.0021);
    // A single exposure curve across the entire negative keeps the
    // corona concentric even when the sun is beside the lyrics.
    float y=luma709(c);
    float knee=0.157+0.371*smoothstep(0.251,1.331,y);
    return c*inversesqrt(1.0+pow(y/knee,2.0));
  }
`;
