// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';

const LOFT = LIGHT_MOTION + glsl`
  float parallax(float aspect) {
    // A short camera move across the loft reveals the distant
    // window beside the nearer pipes, even in a portrait framing.
    return 0.583*(1.0-smoothstep(0.593,1.779,aspect));
  }
  vec2 loftPoint(vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    float height=min(940.0,1671.0/aspect);
    float room=0.5*(1671.0-height*aspect);
    float x=836.0-room+min(room,137.0*parallax(aspect));
    vec2 gate=height*vec2(aspect,-1.0);
    return (vec2(x,472.0-height*0.002)+gate*(fn-0.5))/940.0;
  }
`;

// Wind enters through the high light. A gust moves down the hanging
// silk, with very little travel at its fixing and a loose lower edge.
export const SHEER_LIGHT = LOFT + RADIANCE + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=loftPoint(fn);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float veil=carry(p*vec2(3.17,3.93)+u_seed.yz,vec2(3.719,1.17),0.223);
    float swell=carry(p*vec2(1.91,1.67)+u_seed.wx,vec2(2.93,0.81),0.151);
    float cloud=smoothstep(-0.731,0.714,swell+0.381*veil);
    float key=0.513+0.277*swingAt(1.479,t,travel)+0.137*swingAt(3.783,3.0*t,travel);
    float draft=carry(p*vec2(14.7,21.37)+u_seed.xz+0.351*veil,vec2(4.1,1.73),0.339);
    return vec3(cloud,key,0.5+0.327*veil+0.213*draft);
  }
`;

export const SHEERS = STILL_LIFE + LOFT + FINE_DUST + glsl`
  // An inclined sheet changes thickness along the camera ray.
  // The window shows through the sheer centre of each pleat.
  vec4 silk(vec2 p,float t,float travel,float pixel,float layer) {
    float g=1.371*layer+0.013*u_seed.x;
    float y=p.y;
    float weight=y*(1.737-0.391*y);
    float run=swingAt(g-2.13*y,t,travel);
    float curl=swingAt(g-3.77*y+1.391,2.0*t,travel);
    float billow=u_p.x*weight*(run+0.34*curl+0.153*swingAt(3.1+g-4.9*y,3.0*t,travel));
    float drop=0.0491*sin(3.91*y+g+0.71*y*curl)+0.0133*sin(9.7*y+g+0.51*y*run);
    float rod=0.373+0.197*layer-u_p.z*0.439;
    float edge=rod+u_p.z*1.07*y+billow+drop;
    float x=p.x-edge;
    float width=u_p.y*(2.39+1.29*layer)*(1.0+0.191*y);
    // Pins share the rod but a gust reaches each hanging strip
    // at a different time. The inner folds trail the selvage.
    float lag=swingAt(g-1.789*y-1.073,t,travel);
    float drift=edge-rod-0.507*u_p.z*y-weight*u_p.x*lag-0.239*drop;
    // Integrate the stretch inwards from the edge. The derivative
    // never falls below 0.31 even with the rod at its tightest.
    float reach=0.239+0.117*layer+0.273*abs(drift);
    float drag=0.69*reach*tanh(drift/(0.69*reach));
    float phi=(x-drag*tanh(x/reach))/width;
    float wrinkled=brush(vec2(0.97*phi,1.91*y)+u_seed.xy+layer+0.17*lag*y);
    phi+=0.051*wrinkled+0.093*sin(4.23*y+phi+0.417*y*curl);
    float w=TAU*(phi+0.229*sin(phi*1.79+1.169*layer+0.297*run*y)+0.057*sin(3.7*phi+g));
    float depth=sin(w)+0.31*sin(1.97*w-1.39+0.47*y*run)+0.143*cos(w*0.531+0.17*y*curl);
    float slope=1.113*cos(w)+0.671*cos(1.97*w-1.39+0.47*y*run)-0.077*sin(w*0.531+0.17*y*curl);
    float stretch=sqrt(1.0+3.7*slope*slope);
    float focus=0.00191+0.00157*layer+pixel*0.717;
    float fabric=1.0-smoothstep(-focus,focus,x);
    float fold=1.0-smoothstep(-0.0131-focus,-0.0131+focus,x);
    float seam=bell(0.63*(x+0.0057)/focus);
    float facing=clamp((0.63-1.77*slope)/stretch,0.0,1.0);
    float key=(0.459+0.621*facing+0.203*depth+0.117*seam)*(0.94+0.113*wrinkled);
    float density=0.077*stretch+0.079*(fabric-fold)+0.041*seam;
    return vec4(density*fabric,key,stretch,phi*width);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=loftPoint(fn);
    float aspect=u_outputRes.x/u_outputRes.y;
    float narrow=1.0-smoothstep(0.63,1.733,aspect);
    float pixel=min(1.0,1.778/aspect)*filmPixel();
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.17));
    vec3 sky=textureLod(u_lightField,fn,0.0).rgb;
    vec3 glass=mix(vec3(0.513,0.773,1),gel(u_pal[1]),0.329);
    vec3 brass=mix(vec3(1,0.679,0.337),gel(u_pal[2]),0.251);
    vec3 cream=mix(vec3(0.837,0.911,1.0),gel(u_pal[3]),0.163);
    // The two depth planes meet in the unlit space behind the
    // vertical reveal. Neither the window nor the silver is stretched.
    vec2 pipes=p+vec2(parallax(aspect),0);
    vec3 plate=negativeAt(p*940.0,pixel*940.0);
    vec3 rank=negativeAt(pipes*940.0,pixel*940.0);
    plate=mix(plate,rank,smoothstep(0.331,0.369,p.x));
    float window=1.0-smoothstep(0.209,0.327,p.x);
    float metal=smoothstep(0.973,1.123,pipes.x);
    float flicker=0.517+0.481*sky.x+0.477*sky.y;
    float silver=0.329+0.513*sky.x+0.397*sky.y;
    float pane=0.277+0.289*sky.x+0.197*sky.y;
    float inAir=bell(3.1*(p.y-0.181-0.411*p.x));
    float air=(0.179+0.983*sky.b)*inAir;
    vec3 c=roomLight(plate,0.389)*mix(flicker,pane,window);
    c=mix(c,plate*(brass*0.583+0.552*glass)*silver,metal);
    c+=glass*(0.0023+air*0.0231)*flicker;
    c+=cream*fineDust(p,t,pixel*2.97)*air*0.171*sky.g;
    // Two lengths of organza mounted in the reveal. The organ case
    // stands between the curtain and the camera.
    // Follow the carved scroll, projecting cap and stepped plinth.
    float carving=1.067-0.037*(1.0-smoothstep(0.02,0.17,p.y));
    carving-=0.078*smoothstep(0.615,0.747,p.y);
    carving+=0.016*smoothstep(0.763,0.807,p.y);
    carving-=0.027*smoothstep(0.811,0.832,p.y);
    carving+=0.048*smoothstep(0.839,0.871,p.y);
    float border=0.0031+1.47*pixel;
    float reveal=1.0-smoothstep(carving-border,carving+border,pipes.x);
    for(int i=0;i<2;i++){
      float k=float(i);
      vec2 q=p;
      vec4 v=silk(q,t,travel,pixel,k);
      float openness=exp(-v.x*(0.823+0.231*k));
      float grazing=bell(1.671*(q.x-0.137-0.131*q.y));
      float incidence=0.21+0.983*grazing+0.207*air;
      vec3 color=mix(glass,cream,0.337+0.391*sky.y);
      vec3 gauze=color*(0.139+0.431*u_p.w)*incidence*v.y*(0.197+0.651*sky.x+0.373*sky.y);
      float yarn=grainField(vec2(v.w+0.011*p.y,p.y*0.043),209.0);
      float weft=grainField(vec2(v.w*0.337,p.y+0.007*cos(v.w*13.13)),237.0);
      gauze*=1.0+0.159*yarn+0.111*weft;
      c=mix(c,gauze,(1.0-openness)*reveal);
    }
    c*=1.0-0.347*narrow;
    return c/(1.0+1.931*luma709(c));
  }
`;
