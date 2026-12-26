// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { MOVING_AIR } from './house-lights.js';
import { LOCATION } from './location.js';

// Separate the fast-moving shadows of the high cloud from the cool
// pockets of air that flow slowly along the back of each escarpment.
export const BADLANDS_AIR = LOCATION + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(fn);
    vec2 wind=turn(-0.263)*p;
    vec2 sky=turn(0.351)*p;
    float broad=carry(sky*vec2(2.471,5.39)+u_seed.xy,vec2(1.871,0.917),0.713);
    float scud=carry(sky*vec2(6.137,9.331)+0.97*broad+u_seed.zw,vec2(3.741,1.979),0.257);
    float cool=carry(wind*vec2(3.713,31.973)+u_seed.xz,vec2(-1.579,0.371),0.193);
    float wisps=carry(wind*vec2(7.783,73.137)+0.617*cool+u_seed.wy,vec2(-3.71,0.571),0.653);
    vec3 m=0.539*vec3(broad+(0.21+0.637*u_complexity)*scud,cool+0.583*wisps,scud);
    return 0.5+m*inversesqrt(1.0+4.0*m*m);
  }
`;

export const BADLANDS = LOCATION + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    // Ridge span changes the lens, retaining the proportions of the
    // rock. Favour the copper edge on the left through a narrow crop.
    float zoom=(u_p.x-1.2)/2.4;
    float aperture=coverage(aspect)*(1.0+0.619*zoom*zoom);
    vec2 halfGate=vec2(aspect/gate,1.0)*0.5/aperture;
    vec2 aim=clamp(vec2(0.361,0.397),halfGate,1.0-halfGate);
    vec2 q=filmGate(fn,aperture,aim);
    float size=941.0*filmPixel()/aperture;
    vec3 plate=landscapeAt(q,size);
    vec3 rock=landscapeAt(q,size+11.713);
    float y=luma709(plate);
    float broad=luma709(rock);
    // Red light survives only along sharp ridges and above the skyline.
    float sky=1.0-smoothstep(0.113,0.173,q.y);
    float horizon=sky*(1.0-smoothstep(-0.053,0.059,plate.b-plate.r));
    float amber=smoothstep(0.019,0.197,plate.r-plate.b);
    float highlight=max(0.0,plate.r-rock.r);
    float lip=amber*(0.337+0.619*highlight);
    // Cool bright slopes advance through progressively thicker air.
    // Sun-facing ridges hold their contrast in front of the low haze.
    float skyline=1.0-smoothstep(0.137,0.419,q.y);
    float valley=smoothstep(0.031,0.173,broad);
    float depth=clamp(0.139+0.719*valley+0.193*skyline-0.273*amber,0.0,1.0);
    vec2 shaft=vec2(q.x+0.391*q.y,q.y*0.59);
    vec3 cloud=texture(u_lightField,mix(q,shaft,0.41*(1.0-depth))).rgb-0.5;
    float pockets=texture(u_lightField,q).g-0.5;
    float light=smoothstep(-0.371,0.317,cloud.r);
    float key=u_p.y*(0.131+0.941*light);
    vec3 slate=gel(u_pal[1]),violet=gel(u_pal[2]),fire=gel(u_pal[3]);
    vec3 shade=mix(vec3(0.197,0.339,0.579),slate,0.579);
    vec3 dust=mix(vec3(0.619,0.589,0.831),violet,0.417);
    vec3 copper=mix(vec3(1.0,0.279,0.103),fire,0.359);
    vec3 tone=mix(shade,dust,depth);
    vec3 stone=mix(plate,tone*y*1.371,0.31);
    vec3 c=stone*(0.307+0.401*key);
    c+=max(vec3(-0.011),plate-rock)*0.237;
    c=max(vec3(0.0),c);
    c+=shade*0.014*depth*(0.519+light);
    c+=copper*key*(lip*1.539+0.021*depth*light);
    float veil=clamp(0.391+1.471*pockets,0.0,1.0);
    float slope=clamp((broad+0.0031)/(y+0.0137),0.0,1.0);
    float fog=veil*u_p.z*slope*depth*(1.0-0.851*amber)*smoothstep(0.117,0.331,q.y);
    c+=mix(dust,copper,0.261*key)*fog*(0.077+0.061*light);
    vec3 glow=mix(dust,copper,smoothstep(0.119,0.397,plate.r-plate.b));
    vec3 high=plate*(0.197+0.557*key)+glow*(0.094+0.097*cloud.b);
    c=mix(c,high,horizon);
    c+=0.337*u_pal[0]+vec3(0.0017,0.0019,0.0027);
    float edge=length((fn-0.5)*vec2(0.917,1.061));
    float knee=0.111+0.591*smoothstep(0.257,0.481,edge);
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
