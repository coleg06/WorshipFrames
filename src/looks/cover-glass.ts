// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// A ribbed cover glass in front of a leaded window. Each flute has
// a circular section. Trace its transmitted ray to the coloured pane
// behind it and its reflected ray to a moving strip of daylight.
export const REEDED = STILL_LIFE + BOUNDED_LIGHT + glsl`
  vec3 throughWindow(vec2 p,float footprint){
    // Open the unlit mullion near source x=601 for panoramic screens.
    // The derivative reaches one before either window comes into view.
    float ar=u_resolution.x/u_resolution.y;
    float reach=0.5*max(0.0,ar-1.79);
    float u=p.x+0.273;
    float d=abs(u)-reach;
    float a=clamp(reach,0.0001,0.157);
    float shoulder=clamp(d+a,0.0,2.0*a);
    float run=max(d-a,0.0)+0.25*shoulder*shoulder/a;
    float x=sign(u)*run-0.273;
    float middle=smoothstep(0.0,0.217,reach)*(1.0-smoothstep(-a,a,d));
    float portrait=1.0-smoothstep(0.57,1.79,ar);
    vec2 at=vec2(829.0+157.0*portrait,463.0)+vec2(x,-p.y)*833.0;
    float blur=footprint+47.0*middle+1.731*portrait;
    return negativeAt(at,blur);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.683,1.039);
    vec2 m=vec2(swingAt(u_seed.z,t,travel),swingAt(u_seed.z+1.571,t,travel));
    vec2 n=vec2(swingAt(u_seed.x+1.23,-t,travel),swingAt(u_seed.x-0.341,-t,travel));
    float ar=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    float gate=1.0+0.671*max(0.0,ar-1.79);
    vec2 v=p/vec2(gate,1.0);
    float frost=u_p.z;
    float pitch=ar/max(1.0,u_p.x);
    float shortSide=min(1.0,ar);
    vec2 axis=normalize(vec2(1.0,0.123));
    float grain=grainField(p,321.0);
    // A lateral camera move under a stationary light. Parallax is
    // stronger at the cover than at the leadwork behind it.
    float across=0.247*m.x-0.197*n.y;
    vec2 cover=p+axis*across*min(pitch,0.137);
    p+=axis*across*0.057*shortSide;
    float relief=brush(p*27.3+u_seed.wx)+0.347*brush(p*57.3+u_seed.xz);
    float coordinate=dot(cover,axis)/pitch+fract(u_seed.x)+0.009*relief;
    float section=fract(coordinate)-0.5;
    // The small curved return between flutes brings the normal back
    // through vertical. No discontinuous ray step at the valley.
    float cusp=smoothstep(0.391,0.5,abs(section));
    float s=1.913*section*(1.0-cusp);
    float angle=sqrt(1.0-s*s);
    vec3 normal=vec3(axis*s,angle);
    vec3 eye=vec3(0,0,-1);
    vec3 ray=refract(eye,normal,1.0/1.518);
    vec3 reflected=reflect(eye,normal);
    float scatter=0.673+0.327*abs(relief);
    float haze=frost*frost*scatter;
    float gap=min(0.117,pitch)*u_p.y*(0.419+0.117*u_complexity);
    vec2 path=ray.xy/(-ray.z)*gap;
    float edge=abs(s);
    float footprint=max(1.0,833.0*filmPixel());
    float blur=footprint+(0.271+13.31*haze)*(1.0+0.371*edge)+9.73*cusp;
    vec3 pane=throughWindow(p+path,blur);
    vec3 glow=throughWindow(p+0.39*path,blur+41.0);
    vec3 ruby=gel(u_pal[1]),green=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 ivory=mix(amber,vec3(1.0),0.631);
    float angleLight=v.x+0.577*v.y-0.217+0.647*m.x+0.211*n.y;
    float shaft=bell(angleLight/0.239);
    float soft=bell((angleLight-0.497)/0.117);
    float sill=bell((v.y-0.391*v.x+0.319*n.x)/0.293);
    float flicker=0.391+0.231*m.y+0.139*n.y;
    float key=0.237+1.239*shaft+0.371*sill+0.917*soft;
    vec3 colour=mix(pane,glow,0.067+0.391*haze);
    vec3 tint=mix(green,ruby,smoothstep(-0.147,0.179,pane.r-pane.g));
    vec3 c=mix(colour,tint*peak3(colour),0.157)*key;
    float fresnel=0.041+0.959*pow(1.0-angle,5.0);
    c*=1.0-fresnel;
    c+=glow*(0.071+0.117*sill)*flicker;
    float beam=-0.771+0.467*n.y+0.53*v.x-0.231*v.y;
    vec3 lamp=vec3(sin(beam)*axis,cos(beam));
    float separation=length(reflected-lamp);
    float width=0.109+0.181*frost;
    // Reflection turns through twice the surface angle. Integrate
    // that excursion over a pixel, especially on narrow portrait
    // flutes where one highlight can be smaller than a pixel.
    float arc=2.0*1.913/max(angle,0.35);
    float aa=arc*opticalPixel()/pitch;
    float area=width*width+aa*aa;
    // The steep return reflects a much wider range of directions
    // than a face pixel. Resolve it as a dimmer groove.
    float roll=1.0-smoothstep(0.339,0.429,abs(section));
    float spec=0.813*roll*width*inversesqrt(area)*exp(-separation*separation/area);
    float reverse=bell((s-0.671-0.117*m.x)/0.171);
    float exposed=smoothstep(0.013,0.351,peak3(pane)+0.153*peak3(glow));
    float intensity=exposed*(0.067+0.431*shaft+0.513*soft)+0.271*peak3(pane);
    vec3 lampFace=mix(ivory,tint,0.291+0.417*frost);
    c+=lampFace*u_p.w*spec*intensity*(0.293+0.791*sill);
    c*=1.0-0.137*cusp;
    c+=tint*reverse*roll*intensity*(0.013+0.239*u_complexity);
    float air=bell((v.x+0.437*v.y+0.731*n.x)/0.291);
    c+=0.0031*(green+ruby*shaft)+u_pal[0]*0.317;
    c+=mix(green,ivory,0.413)*air*(0.007+0.013*shaft+0.021*glow);
    c*=1.0+grain*frost*0.217+relief*0.071*u_complexity;
    float limit=0.113+0.029*shortSide+0.277*smoothstep(0.237,0.673,abs(fn.y-0.5)+0.327*abs(fn.x-0.5));
    // Let a handful of the bubbles within a pane keep their point
    // highlights. Meter the broad swath of transmitted daylight first.
    float bubble=smoothstep(0.39,1.0,luma709(pane));
    limit+=0.109*bubble*shortSide;
    float y=luma709(c)/limit;
    return c*inversesqrt(1.0+y*y);
  }
`;
