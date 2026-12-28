// SPDX-License-Identifier: Apache-2.0
import { LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';
import { ORBITAL_LENS } from './orbital-optics.js';

export const GRAZING_LIGHT = ORBITAL_LENS + LIGHT_THROW + glsl`
  // Orthographic disk sample on the visible hemisphere. The moving
  // terminator comes from the light direction and the surface normal.
  vec3 basalt(vec2 xy,float pixel) {
    return negativeAt(vec2(625.9,627.1)+xy*vec2(596.1,-596.1),pixel);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    float wide=smoothstep(0.59,1.67,aspect);
    float panorama=smoothstep(1.917,5.331,aspect);
    float radius=u_p.x*mix(0.663,0.917,wide)*(1.0+0.873*panorama);
    float width=u_p.y;
    vec2 center=vec2(0.5+mix(0.613,0.911,wide)*u_p.z,0.697+0.343*(u_p.x-0.42)+0.057*(1.0-wide)-radius);
    vec2 q=(fn-center)*vec2(aspect,1.0);
    float aa=opticalPixel();
    float t=lightPhase();
    float span=lightThrow(1.0,1.087);
    float drift=swingAt(0.47,t,span);
    float tilt=swingAt(0.11,t+0.613*(1.0-cos(t)),span);
    float angle=0.061*tilt+0.173;
    vec2 direction=vec2(-sin(angle),cos(angle));
    float r=length(q);
    float d=r-radius;
    vec2 normal=q/max(0.0001,r);
    float facing=max(0.0,dot(normal,direction));
    float high=pow(facing,11.0);
    vec3 ink=gel(u_pal[1]),copper=gel(u_pal[2]),sun=gel(u_pal[3]);
    vec3 cobalt=mix(vec3(0.113,0.317,1.0),ink,0.417);
    // The cool earthshine is distinct from the direct amber sun.
    // Let the second swatch colour both the mare and the raking fill.
    vec3 earth=mix(vec3(0.283,0.457,1.0),ink,0.341);
    vec3 bronze=mix(vec3(1.0,0.417,0.127),copper,0.439);
    vec3 pearl=mix(vec3(1.0,0.937,0.843),sun,0.431);
    vec2 pin=skyPosition(fn);
    vec3 deep=deepField(pin,cobalt,copper);
    vec3 stars=vacuumStars(pin,21.31,21.73,0.27+0.417*u_complexity,pearl);
    stars+=0.61*vacuumStars(pin,51.13,9.13,0.267+0.531*u_complexity,earth);
    deep+=stars*smoothstep(0.0,max(aa,0.0037),d)*0.619;
    // Estimate local relief around the terminator with a directional
    // difference. A low sun catches ridges before it fills a crater.
    vec2 st=q/radius;
    float footprint=596.1*filmPixel()/radius;
    float albedo=luma709(basalt(st,footprint));
    vec2 stepSun=direction*(1.71+footprint*0.41)/596.1;
    float rise=luma709(basalt(st-stepSun,footprint))-luma709(basalt(st+stepSun,footprint));
    float grazing=0.259+0.047*drift;
    vec3 source=normalize(vec3(direction*grazing,-1.0));
    float z=sqrt(max(0.0,1.0-dot(st,st)));
    float rough=0.47*rise/(0.371+albedo);
    float exposure=dot(vec3(st,z),source)+rough;
    float crescent=clamp(exposure*4.11,0.0,1.0);
    float indirect=0.0287+0.149*pow(facing,2.7)*exp(-abs(d)/0.253);
    vec3 rock=albedo*(earth*indirect+mix(bronze,pearl,crescent)*crescent*1.97);
    float edge=smoothstep(-0.79*aa,0.79*aa,d);
    vec3 c=mix(rock,deep,edge);
    // Unresolved fine structure scatters in the optics. Keep this
    // tightly coupled to the peaks illuminated along the lunar limb.
    float limb=bell(d/(0.0023+aa));
    float k=abs(d)/(width+aa);
    float outer=exp(-k*(4.719+3.41*edge));
    float rim=smoothstep(0.0013,0.21,luma709(rock));
    float glint=pow(facing,23.0);
    c+=bronze*outer*(0.107*high*rim+0.073*glint);
    c+=pearl*limb*rim*high*0.00217/(aa+0.0023);
    vec2 ray=q-direction*radius;
    float strength=0.119+0.827*smoothstep(-0.213,0.843,drift);
    c+=pearl*strength*spot(ray*vec2(9.67,11.17))*0.117;
    c+=strength*glintAt(ray,0.0037,pearl);
    c+=0.0033*cobalt+0.537*u_pal[0];
    float knee=0.791+0.691*spot(ray*22.37);
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
