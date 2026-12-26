// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { FILM_PIXEL } from './film-gate.js';
import { LIGHT_MOTION } from './light-motion.js';
import { WINDOW_DYES } from './window-dyes.js';

// Two mirrors set a sixteenth of a turn apart. The camera looks
// down their common edge into a slowly turning tray of broken
// antique glass. The centre ray and both reflection planes are
// shared, so adjacent facets always meet along the same image.
export const CATHEDRAL_KALEIDOSCOPE = RADIANCE + FILM_PIXEL + LIGHT_MOTION + WINDOW_DYES + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=lightPhase();
    float span=lightTravel(1.0);
    float pitch=u_p.y*(1.037-0.297*u_complexity);
    float r=length(p);
    float lengthScale=1.0/sqrt(pitch*pitch+1.017*r*r);
    float unit=TAU/8.0;
    float turntable=0.043*swingAt(0.33,t,span)+0.017*sin(u_theta)*span;
    turntable+=0.17*(fract(u_seed.z)-0.5);
    float angle=r>0.00001 ? atan(p.y,p.x) : 0.0;
    float phi=abs(mod(angle+turntable,unit)-0.5*unit);
    vec2 ray=r*vec2(cos(phi),sin(phi));
    // Turn the tray about the gilt leaf. Its two ends can move
    // through the mirrors without carrying the cut edge of the
    // neighboring shard through the middle of the ornament.
    float reach=min(1.0,span);
    float tray=0.071*swingAt(0.173*fract(u_seed.x),t,reach)-0.017*reach*sin(u_theta);
    vec2 shift=vec2(0.019*swingAt(1.19,t,reach),0.007*swingAt(0.17,2.0*t,reach));
    vec2 base=vec2(0.161,0.493)+shift+vec2(0.039,0.013)*(fract(u_seed.yw)-0.5);
    vec2 hinge=vec2(0.437,-0.039);
    vec2 q=hinge+turn(tray)*(turn(-0.25*unit)*ray*lengthScale-hinge);
    vec2 st=base+q*vec2(0.689,-1.224);
    // Integrate the lens footprint analytically. The mirror join
    // would cancel a finite difference across a perfectly flat fold.
    float pixel=1152.0*lengthScale*filmPixel();
    float lod=log2(max(1.0,pixel+0.67*smoothstep(0.517,1.47,r)));
    vec3 glass=textureLod(u_material,st,lod).rgb;
    vec3 low=textureLod(u_material,st,max(4.73,lod)).rgb;
    vec3 dyed=stainedGlass(glass);
    float clear=min(glass.r,min(glass.g,glass.b));
    // Trace the enamel color across the folded image. The same
    // piece of glass must keep its hue as it passes behind a mirror.
    float amber=(glass.g-clear)/max(0.011,peak3(glass)-clear);
    float density=smoothstep(0.061,0.39,peak3(glass)-clear);
    float honey=smoothstep(0.051,0.239,amber+0.093*clear);
    float color=mix(0.151+0.69*smoothstep(0.051,0.493,clear),honey,density);
    vec3 primary=gel(u_pal[1]),accent=gel(u_pal[2]);
    float gold=smoothstep(0.07,0.391,glass.r-0.61*glass.b);
    vec3 pigment=mix(primary,accent,min(1.0,color+0.113*gold));
    vec3 tile=mix(glass,dyed,0.93);
    float clearLight=smoothstep(0.039,0.417,clear);
    float gain=luma709(tile)/max(0.117,luma709(pigment));
    tile=mix(tile,pigment*gain,0.83-0.234*clearLight);
    float cut=luma709(glass)-luma709(low);
    float sweep=0.517+0.239*swingAt(1.361,t,span);
    float key=bell((q.x-sweep-0.49*q.y)/0.223);
    float arc=bell((r-0.451*pitch+0.081*span*(1.0-cos(t)))/0.117);
    float halo=spot((p-vec2(0.37*span*sin(t),0.43*swingAt(1.5708,t,span)))*vec2(1.69,2.37));
    vec3 pearl=mix(vec3(1.0,0.901,0.801),gel(u_pal[3]),0.713);
    float glint=bell((q.x-0.431*q.y-sweep+0.391*cut)*9.13);
    float light=0.113+0.381*key+0.149*arc+0.21*halo;
    float ring=smoothstep(0.337,0.66,r/pitch);
    vec3 c=tile*light;
    c+=pearl*u_p.z*max(0.0,cut)*(0.23+1.371*glint)*(0.39+0.61*ring);
    c+=low*0.013*(0.63+halo);
    c*=0.103+1.013*smoothstep(0.093,0.636,r/pitch);
    c*=u_p.x*(1.0-0.93*u_p.w*smoothstep(0.37,0.977,length((fn-0.5)*vec2(1.777,1.0))));
    c+=u_pal[0]*0.419;
    float shoulder=smoothstep(0.181,0.483,abs(fn.x-0.5));
    float knee=0.087+0.221*shoulder+0.281*smoothstep(0.717,0.967,fn.y);
    float y=luma709(c)/knee;
    vec3 glow=c/mix(1.0+y,sqrt(1.0+y*y),0.477);
    float sparkle=glint*clear*smoothstep(0.167,0.571,cut);
    return glow+pearl*u_p.z*sparkle*0.273*ring;
  }
`;
