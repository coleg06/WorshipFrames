// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { glsl } from './shared.js';

// Light from two curved apertures behind a bank of cast flutes.
// Integrating a gaussian slit over the blur ellipse lets the frost
// control spread the image of the lamp without boosting its power.
export const GLASS_SLATS = RADIANCE + BOUNDED_LIGHT + glsl`
  float slit(float d,float width,float spread) {
    float sigma=length(vec2(width,spread));
    return width/sigma*bell(d/sigma);
  }
  vec3 arcLamp(vec2 p,float radius,float blur,vec3 gelColor,vec3 hot) {
    float r=length(p);
    float d=r-radius;
    float flag=0.071+0.929*smoothstep(-0.117,0.271,dot(p,vec2(0.69,0.471)));
    float glint=0.471+0.529*bell((p.x+0.711*p.y)*3.791);
    vec3 c=gelColor*(0.051*bell(r*1.913)+0.231*slit(d,0.097,blur));
    c+=hot*glint*(0.719*slit(d-0.021,0.013,blur)+0.571*slit(d+0.031,0.0047,blur));
    c+=gelColor*0.291*slit(d-0.053,0.009,blur);
    return c*flag;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=boundedTravel(1.057,1.219);
    float sweep=swingAt(0.179+u_seed.y,phase,travel);
    float lift=swingAt(1.317+u_seed.y,phase,travel);
    float wash=swingAt(0.321+u_seed.w,-phase,travel);
    vec2 p=framePoint(fn);
    float angle=0.829*(u_p.z-0.5)-0.217;
    vec2 q=turn(angle)*p;
    float width=(0.046+0.123*u_p.x)*(1.137-0.437*u_complexity);
    float px=opticalPixel()/width;
    float cell=q.x/width+0.131;
    float id=floor(cell);
    float x=fract(cell);
    vec2 seed=hash22(vec2(id,37)+u_seed.zx);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    float fog=u_p.w;
    float arc=2.0*x-1.0;
    float slope=arc*(0.819+0.173*arc*arc);
    float f=0.181+u_p.y;
    float bias=0.093*(seed.y-0.5)+0.073*sin(id*0.931);
    float bend=asin(0.851*slope)-asin(0.571*slope);
    float meniscus=1.0-smoothstep(0.0,0.091,min(x,1.0-x));
    vec2 ray=q;
    ray.x+=f*(bias+0.819*bend+0.123*meniscus*arc);
    ray.y+=0.087*arc*(seed.x-0.5);
    float spread=0.0017+0.051*fog*fog*(0.531+0.671*seed.y)+0.013*arc*arc;
    float blur=length(vec2(spread,opticalPixel()*(1.0+0.637*f/width*(0.271+arc*arc))));
    // Move the stands apart in screen space on a wider stage. The
    // arcs themselves and the radius of each slat keep their scale.
    float extra=max(0.0,u_resolution.x/u_resolution.y-1.79);
    vec2 lateral=turn(angle)*vec2(extra*0.317,0.0);
    vec2 first=vec2(-0.411+0.361*sweep,0.143+0.201*lift)-lateral;
    vec2 second=vec2(0.431+0.371*wash,-0.247-0.171*lift)+lateral;
    vec3 c=arcLamp(ray-first,0.421,blur,a,mix(key,a,0.231));
    c+=arcLamp(second-ray,0.313,blur*0.731,b,mix(key,b,0.291));
    float band=q.y+0.247*ray.x-0.39*wash;
    float sky=bell(band*3.971)+0.391*bell((band+0.581)*9.73);
    float beam=bell(((q.x-0.341*q.y)/(1.0+0.47*extra)+0.719*sweep)*2.71);
    float diffusion=0.313+0.671*fog;
    vec3 tint=dye(a,b,0.511+0.349*sin(id*0.913+u_seed.z));
    float flecks=grainField(q,313.1)*(0.031+0.279*fog);
    float shadow=0.231+0.769*smoothstep(0.01,0.43,x);
    c+=tint*(0.009+0.037*sky+0.079*beam)*(0.69+0.49*x)*diffusion;
    c+=mix(b,key,0.37)*(0.029+0.079*sky)*slit(x-0.79+0.117*lift,0.081,0.141*fog);
    c*=shadow*exp2(flecks);
    // Measure both glints relative to the same edge. When a seam
    // falls between pixels its light reaches *both* samples.
    float join=fract(cell+0.5)-0.5;
    float lip=slit(join-0.037,0.013,0.951*px);
    float vein=slit(join+0.083,0.006,0.951*px);
    float skylight=q.y+0.247*q.x-0.39*wash;
    float sheen=(0.111+0.693*bell(skylight*3.971))*(0.61+0.79*beam);
    float glint=(lip+0.713*vein)*sheen;
    float shade=smoothstep(0.0,min(0.41,0.021+1.19*px),abs(join));
    vec3 edge=mix(a,b,0.5+0.41*sin(q.x*7.11+u_seed.x));
    c+=tint*meniscus*(0.013+0.061*sky+0.073*beam);
    c=mix(edge*(0.0093+0.031*beam),c,shade);
    c+=mix(edge,key,0.79)*glint;
    float y=max(luma709(c),0.17*peak3(c));
    float rim=smoothstep(0.291,0.471,length((fn-0.5)*vec2(0.853,1.231)));
    float cap=0.133+0.187*rim+0.483*smoothstep(0.149,0.713,glint);
    return c*inversesqrt(1.0+(y/cap)*(y/cap))+u_pal[0]*0.413;
  }
`;
