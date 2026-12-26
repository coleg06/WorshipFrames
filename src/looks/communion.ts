// SPDX-License-Identifier: Apache-2.0
import { STILL_LIFE, FINE_DUST } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { glsl } from './shared.js';

const BRASS = STILL_LIFE + LIGHT_MOTION + FINE_DUST + glsl`
  // Light admitted by a high side window. Integrate the transmittance
  // along bundles of rays. A moving occluder casts broad penumbrae and
  // narrow ones, with greater diffusion further into the room.
  float transom(vec2 p,float t,float driftWidth) {
    float distance=max(0.0,0.72*p.x+0.69*p.y);
    float x=(p.x-0.85*p.y)/(1.0+0.44*distance);
    float span=lightTravel(1.0);
    float shadow=swingAt(u_seed.x*0.149,t,span)+0.33*swingAt(u_seed.z*0.43,2.0*t,span);
    x+=driftWidth*0.072*shadow;
    float width=0.057+0.045*distance;
    float key=0.64*bell((x-0.13)/(1.58*width))+0.31*bell((x+0.104)/width);
    key+=0.14*bell((x-0.285)/(0.38*width));
    float cloud=brush(vec2(x*12.3,distance*0.8)+u_seed.xy+0.32*span*orbit(t));
    float fleck=brush(vec2(x*39.2,0.08*distance)+u_seed.yw+0.13*span*orbit(2.0*t));
    return max(0.0,key*(1.0+0.32*cloud+0.17*fleck))*exp(-0.97*distance);
  }
  vec3 tableLight(vec2 fn, bool turned) {
    float aspect=u_resolution.x/u_resolution.y;
    float t=lightPhase();
    float span=lightTravel(1.0);
    float wide=smoothstep(0.65,1.62,aspect);
    float scale=turned ? 0.695+0.419*u_p.x : 0.852+0.197*u_p.x;
    scale+=0.14*smoothstep(1.92,4.7,aspect);
    scale=min(scale,aspect*1.55);
    vec2 anchor=turned ? vec2(455,465) : vec2(1156,474);
    // On a wide wall the side window remains just at the edge of
    // frame. Extend only the quiet end of the table in the other aisle.
    float inset=(turned?0.479:0.544)*scale/aspect;
    float offset=turned?-max(0.225,0.5-inset):max(0.191,0.5-inset);
    vec2 p=camera(fn,vec2(0.5+wide*offset,0.50),anchor,scale);
    float aa=detailFootprint(scale);
    vec3 plate=roomAt(p,plateFootprint(scale),turned?vec3(0.174,0.42,0.62):vec3(0.69,0.36,0.18),turned?WALL_RIGHT:WALL_LEFT);
    vec2 q=(p-anchor)/941.0;
    // The two vessels face opposite windows.
    vec2 rays=p/941.0;
    if (!turned) rays.x=1.777-rays.x;
    float spread=turned ? 3.81*u_p.z : 0.63*u_p.y;
    float intensity=turned ? 3.0*u_p.y : u_p.z;
    float haze=transom(rays,t,0.71+0.87*spread);
    // Different parts of an off-axis reflection see different portions
    // of the opening. Drive the key and bounce in quadrature so the
    // highlights do not all stop at the same point of the loop.
    float phase=u_seed.w*0.21;
    float wind=swingAt(phase,t,span)+0.15*swingAt(2.0*phase+u_seed.z,2.0*t,span);
    float swing=swingAt(phase+2.84*q.y+0.5*PI,t,span)
               +0.13*swingAt(3.0*phase+u_seed.x+0.5*PI,3.0*t,span);
    float sun=0.83+0.113*swing+0.079*swingAt(u_seed.x*0.19+0.5*PI,2.0*t,span);
    vec3 warm=mix(vec3(1.0,0.626,0.307),gel(u_pal[3]),0.29);
    vec3 cool=mix(vec3(0.24,0.49,0.72),gel(u_pal[1]),0.42);
    vec3 c=roomLight(plate,0.32)*(0.51+0.24*sun);
    float peak=peak3(plate);
    // Separate reflected light from the diffuse cloth. Bright, ridged
    // metal retains its own texture as the reflected window moves past it.
    float bowl=1.0-smoothstep(0.189,0.285,abs(q.x));
    float local=bowl*(1.0-smoothstep(0.28,0.42,abs(q.y)));
    float gold=smoothstep(0.036,0.22,plate.r-plate.b*0.78)
              *smoothstep(0.006,0.061,plate.g-plate.b*0.66);
    float stem=smoothstep(0.074,0.13,abs(q.x))*bell((q.y-0.137)*8.0);
    float brass=local*gold*(1.0-stem);
    float facing=turned ? -q.x : q.x;
    float curve=0.067*bell((q.y+0.197)*6.38);
    float trace=facing-curve-0.046-swing*(0.026+0.062*spread);
    float bar=bell(trace*19.4)+0.59*bell((trace+0.095)*63.2);
    float groove=bell((trace-0.021)*94.0);
    float rim=bell((p.y-(turned?119.0:194.0)+398.0*q.x*q.x)*0.049);
    float band=0.32+0.68*swingAt(11.1*q.y+u_seed.y,2.0*t,span);
    float sheen=bar*(0.76+0.64*sun)+groove*(0.51+0.41*band);
    float glint=brass*(0.14+1.49*sheen+rim*(0.11+1.47*intensity))*u_p.w;
    float linen=smoothstep(0.08,0.25,q.y);
    float breakLight=bell((q.x*0.63+q.y-0.24+(0.11+0.18*spread)*wind)*6.7);
    c+=plate*warm*((0.71+0.58*intensity)*haze
        +linen*breakLight*spread*1.37+glint);
    c+=cool*plate.b*local*0.54*(0.7+0.48*wind);
    float matte=1.0-smoothstep(0.067,0.21,peak);
    float volume=(1.0-0.74*local)*(1.0-0.81*linen);
    c+=warm*haze*intensity*(0.071+0.091*u_complexity)*matte*volume;
    float dust=fineDust(q,t,aa/941.0);
    c+=warm*dust*(0.0037+0.92*haze)*intensity*(1.0-0.79*local);
    float knee=0.254+0.037*wide+0.168*smoothstep(0.24,0.50,abs(fn.y-0.5));
    c*=(0.90+0.10*wide)/(1.0+luma709(c)/knee);
    // Let individual speculars reach white without flattening all of
    // the gold into a single yellow shape.
    float bright=smoothstep(0.64,0.99,peak);
    c+=mix(warm,vec3(1),0.48)*bright*(0.15+brass*(0.29+0.74*glint))*sun;
    return c;
  }
`;

export const CHALICE = BRASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){ return tableLight(fn,false); }
`;
export const COMMUNION_RINGS = BRASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){ return tableLight(fn,true); }
`;
