// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';

const FINIAL = LIGHT_MOTION + glsl`
  // The lower lip of the curved band is 400 px below the top of
  // the glass at centre and 652 px at either end of the frame.
  vec2 bandSize() {
    float a=u_outputRes.x/u_outputRes.y;
    float field=min(941.0,1672.0/a);
    float camber=(u_p.z-0.23)/0.55;
    float height=mix(min(301.0,0.957*field),field,camber);
    return vec2(a,1)*mix(field*(0.629+0.411*u_p.z),height,smoothstep(3.83,5.21,a));
  }
  vec2 bandPoint(vec2 fn,vec2 size) {
    // Reserve the whole tip of the ruby on a panoramic display.
    float shift=(u_p.y-0.055)/0.185;
    float bottom=1.0-smoothstep(297.0,371.0,size.y);
    float top=mix(0.893-0.809*shift,0.99-0.307*shift,bottom)*min(66.0,941.0-size.y);
    return vec2(836,top)+size*vec2(fn.x-0.5,1.0-fn.y);
  }
  float vault(float x) {
    float dx=x-837.0;
    return 399.0+0.000361*dx*dx;
  }
`;

// Transmitted colours follow the changing light outside. The narrow
// highlights are reflected by the polished cames on the inside face.
export const SOLDER_SKY = FINIAL + RADIANCE + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=bandPoint(fn,bandSize());
    vec2 q=(p-vec2(836,223))/941.0;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float side=swingAt(1.79+u_seed.x*0.13,t,travel);
    float high=swingAt(0.61,t,travel);
    float cloud=carry(q*vec2(2.17,3.29)+u_seed.wx,vec2(2.91,0.91),0.37);
    float wisp=carry(q*vec2(4.21,6.13)+u_seed.xy,vec2(5.31,1.73),0.181);
    float through=0.173+0.73*smoothstep(-0.51,0.639,cloud+0.361*wisp);
    float height=(p.y-vault(p.x))/941.0;
    float top=spot(vec2((q.x+0.593*side)*2.473,(height+u_p.y+0.091*high)*4.71));
    float wash=bell((q.x+0.31*q.y-0.381*high)*4.13);
    return vec3(through,top,wash);
  }
`;

export const MOSAIC_DIADEM = STILL_LIFE + WINDOW_DYES + FINIAL + glsl`
  // Resolve the face of each oval cabochon as an ellipsoidal cap
  // with a ring of small cuts. The sky changes within the existing
  // window reflection, masked by the highlights in the cut glass.
  float cabochon(vec2 q,vec2 light,float px) {
    float r=length(q);
    float cut=1.0-smoothstep(0.887,0.971,r);
    float a=atan(q.y,q.x+0.0001);
    float count=floor(u_p.x);
    float face=mix(sin(a*count),sin(a*(count+1.0)),fract(u_p.x))*exp(-0.137*px*count);
    float lip=0.047*face*smoothstep(0.31,0.817,r);
    vec2 mirror=q-light+vec2(-q.y,q.x)*lip;
    float blur=sqrt(0.0371+px*px);
    float catchLight=spot(vec2(mirror.x-mirror.y,mirror.x+mirror.y)*vec2(0.91,0.37)/blur);
    return cut*catchLight*0.619;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=bandSize();
    vec2 p=bandPoint(fn,size);
    vec2 q=(p-vec2(836,223))/941.0;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    vec2 motion=vec2(swingAt(1.71,t,travel),swingAt(0.39,t,travel));
    vec2 light=vec2(0.463,-0.589)+motion*vec2(0.081,0.069);
    float pixel=size.y*filmPixel();
    vec3 film=negativeAt(p,pixel);
    vec3 glow=negativeAt(p,max(pixel,27.0));
    // Fine ripples in the glass perturb the reflection. Its highlight
    // is concentrated in the polished part of the existing facet.
    float clarity=min(film.g,film.b);
    vec3 nearby=negativeAt(p,max(pixel,4.73));
    light+=0.249*(film.rg-nearby.rg);
    vec3 field=textureLod(u_lightField,fn,0.0).rgb;
    float cap=0.0;
    if(p.y<496.0) {
      cap=cabochon((p-vec2(839,208))/vec2(89,126),light,pixel/89.0);
      cap+=cabochon((p-vec2(346,241))/vec2(59,77),light*vec2(0.613,0.713),pixel/59.0);
      cap+=cabochon((p-vec2(1323,242))/vec2(61,78),light*vec2(0.711,0.793),pixel/61.0);
      cap+=cabochon((p-vec2(89,371))/vec2(38,52),light,pixel/39.0);
      cap+=cabochon((p-vec2(1591,371))/vec2(38,52),light,pixel/39.0);
    }
    float white=min(film.r,clarity);
    float silver=smoothstep(0.0073,0.117,white)*smoothstep(0.13,0.69,white/(0.013+peak3(film)));
    float rim=(vault(p.x)-p.y)/941.0;
    float a=atan(q.x,1.487-q.y);
    // Each facet has its own orientation and angular response.
    // Only the lighting moves across the leadwork.
    float grain=brush(vec2(a*u_p.x*1.873,rim*7.13)+u_seed.xy);
    float facet=bell(3.73*(grain+0.331*motion.x+0.211*motion.y));
    float sheen=bell((rim-0.16-u_p.y*motion.y+0.137*(u_p.z-0.5))*11.3);
    float sun=field.r*(0.251+0.891*field.g+0.371*field.b);
    vec3 cool=mix(vec3(0.019,0.127,0.771),gel(u_pal[1]),0.279);
    vec3 warm=mix(vec3(1,0.81,0.61),gel(u_pal[3]),0.217);
    vec3 dye=mix(film,stainedGlass(film),0.473);
    float cut=0.929+0.337*sheen*facet;
    vec3 c=dye*(0.137+0.769*sun*cut);
    c+=cool*(0.0031+0.0197*glow.b)+glow*(0.033+0.073*sun);
    float bevel=silver*(0.31+0.643*field.b+0.619*field.g);
    float polish=1.431*smoothstep(0.013,0.219,white);
    c+=warm*u_p.w*(bevel*(0.027+0.691*white)*(cut+0.73*facet)+polish*cap);
    return c/(1.0+2.731*luma709(c));
  }
`;
