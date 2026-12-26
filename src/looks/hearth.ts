// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { MOVING_AIR } from './house-lights.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { CINDERS } from './cinders.js';

const FRAME = glsl`
  float span() { return min(941.0,1672.0*u_outputRes.y/u_outputRes.x); }
  vec2 bedAt(vec2 fn) {
    float height=span();
    float width=height*u_outputRes.x/u_outputRes.y;
    float bottom=min(941.0,772.0+0.312*height);
    float right=min(1672.0,1329.0+0.27*width);
    return vec2(right-width*(1.0-fn.x),bottom-height*fn.y);
  }
  vec2 distanceAbove(vec2 p) { return (p-vec2(836,817))*vec2(1,-1)/941.0; }
`;

export const CONVECTION = RADIANCE + MOVING_AIR + FRAME + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=distanceAbove(bedAt(fn));
    vec2 flow=p*vec2(4.17,3.27)+u_seed.yw;
    float rising=carry(flow,vec2(2.11,6.31),0.39);
    float draft=carry(flow*vec2(3.11,1.71)+0.937*rising,vec2(4.13,11.71),0.713);
    vec2 shear=vec2(rising,draft)*1.173;
    float eddy=carry(shear+flow*vec2(6.13,3.93),vec2(6.147,22.31),0.09);
    vec3 air=vec3(rising,draft,eddy)*0.519;
    return 0.5+air*inversesqrt(1.0+4.0*air*air);
  }
`;

export const HEARTH = STILL_LIFE + FRAME + LIGHT_MOTION + CINDERS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=bedAt(fn);
    vec2 q=distanceAbove(p);
    float px=span()*opticalPixel()/941.0;
    vec3 detail=negativeAt(p,span()*filmPixel());
    vec3 small=negativeAt(p,17.0);
    vec3 ground=negativeAt(vec2(p.x,847.0),71.0);
    vec3 air=textureLod(u_lightField,fn,0.0).rgb-0.5;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float h=max(0.0,q.y);
    float cracks=max(0.0,detail.r-detail.g);
    float local=max(0.0,small.r-small.g);
    float oxygen=swingAt(p.x*0.0131+u_seed.w,2.0*t,travel);
    float breath=swingAt(p.x*0.00713,5.0*t,travel);
    float rush=air.x+0.771*air.y+0.451*air.z;
    float temp=exp2(1.173*air.x+1.27*air.y+0.71*air.z+0.571*oxygen+0.273*breath);
    float fuel=(0.219+0.917*u_p.z)*temp;
    vec3 red=mix(vec3(1.0,0.127,0.019),gel(u_pal[2]),0.151);
    vec3 amber=mix(vec3(1.0,0.371,0.071),gel(u_pal[3]),0.113);
    vec3 dim=mix(vec3(0.271,0.233,0.331),gel(u_pal[1]),0.453);
    // Calcined wood is comparatively cold. Cracks expose incandescent
    // carbon. More of its light moves into green as the fuel heats.
    float fire=smoothstep(0.017,0.273,cracks);
    vec3 radiant=detail*fuel*vec3(1.0,0.73+0.27*fuel,0.41+0.59*fuel);
    vec3 soot=detail*(0.49+0.27*sqrt(fuel));
    vec3 c=mix(soot,radiant,fire);
    c+=red*local*(0.103+0.151*cracks)*sqrt(fuel);
    c+=amber*cracks*cracks*0.257*fuel;
    // The backlit cloud is rooted behind the black face of the hearth.
    // A second, shallow veil catches scattered light above the cracks.
    float airLight=u_p.y;
    float opacity=1.0-smoothstep(0.009,0.071,detail.r+detail.g);
    float above=smoothstep(0.009,0.093,q.y);
    float behind=above*mix(opacity,1.0,above);
    float window=exp(-h/(0.619*u_p.x));
    float firebox=0.47+1.19*ground.r;
    float volume=airLight*behind*exp2(2.047*rush);
    float hot=window*firebox*(0.731+0.231*temp);
    float smoke=volume*(0.019+0.159*window);
    float haze=exp2(1.73*air.x+0.81*air.y);
    c+=red*hot*(0.137*behind+0.0173*fire);
    c+=mix(dim,amber,smoothstep(0.0,0.97,hot*1.71))*smoke;
    c+=u_pal[0]*0.191+dim*(0.00413+0.0063*haze*airLight);
    vec3 particles=ash(q,px,0.411*airLight+0.097,0.19,0.971,0.711);
    c+=particles*u_p.z*firebox*(0.19+0.81*behind);
    return c;
  }
`;
