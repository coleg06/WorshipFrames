// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LOOM_PROFILE, TEXTILE } from './textile.js';

// A single length of silk gathered in long, uneven horizontal rolls.
// Evaluate the weft at film resolution in the second pass. Its
// tangent must stay smooth even on 8-bit render targets.
const BANDS = glsl`
  mat2 rollAxis() { return turn(-u_p.x); }
  float satinGain() { return lightTravel(0.941); }
  struct Roll { float shift; float bend; float loose; float pull; float pinch; float spread; };
  Roll gatherAt(vec2 p,float t,float travel,float glide,float lift){
    float pitch=u_p.w,swell=u_p.y;
    float chord=breath(2.19*p.x+u_seed.w,t,travel);
    float lazy=breath(1.719-3.11*p.x,-t,travel);
    float bend=sin(p.x*3.39+u_seed.x+0.713*glide);
    float pull=sin(6.73*p.x-1.37*p.y+u_seed.y-0.721*lift);
    float bias=0.61*bend+0.23*pull+0.37*chord+0.211*lazy;
    float pinch=sin(7.31*p.y+0.81*chord+0.57*bend);
    float sheave=sin(5.719*p.y+2.17*p.x+0.79*lazy+0.461*lift);
    float biasShift=sin(11.73*p.y-2.1*p.x+0.99*lift);
    float path=0.117*pinch+0.169*sheave+0.069*biasShift;
    float gather=swell*bias+min(pitch,0.259)*path;
    gather+=0.019*u_complexity*sin(6.77*p.x+3.37*p.y+1.091*chord);
    return Roll(gather,bend,lazy,pull,pinch,sheave);
  }
`;
export const SATIN_RELIEF = LOOM_PROFILE + BANDS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=satinGain();
    float scale=clothScale();
    vec2 p=rollAxis()*((fn-0.5)*warpSpan(scale))/scale;
    float pitch=u_p.w;
    float spread=u_p.z;
    float swell=u_p.y;
    float glide=breath(1.037+0.087*u_seed.y,t,travel);
    float lift=breath(0.793-0.391*u_seed.x,-t,travel);
    Roll cloth=gatherAt(p,t,travel,glide,lift);
    float gather=cloth.shift,bend=cloth.bend,lazy=cloth.loose,pull=cloth.pull;
    float pinch=cloth.pinch,sheave=cloth.spread;
    float v=p.y+gather;
    float angle=TAU*v/pitch;
    float w=spread/(0.139*pitch+spread);
    float crest=angle+(0.113+0.437*w)*sin(angle+0.873*bend-0.713*lazy);
    float loose=0.53+0.471*sheave;
    float echo=0.149*loose*cos(2.0*angle+0.57*bend+0.79*lift);
    float fluting=0.031*u_complexity*sin(4.0*angle+1.71*lazy-3.71*p.x);
    float height=cos(crest)+echo+fluting;
    float amplitude=(0.169+0.071*w)*(0.97+0.169*pull+0.191*pinch);
    float z=0.5+pitch*amplitude*height+0.167*swell*(glide+bend);
    return survey(z,0.0);
  }
`;
export const GLISSANDO = TEXTILE + BANDS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=satinGain();
    float scale=clothScale();
    vec2 p=(fn-0.5)*gateSpan()/scale;
    vec2 q=rollAxis()*p;
    vec2 at=toLoom(fn,scale);
    float z=altitude(at);
    float px=filmPixel()/scale;
    vec2 slope=clothSlope(at,max(1.13*filmPixel(),0.00159*scale),scale);
    float lift=breath(0.793-0.391*u_seed.x,-t,travel);
    float glide=breath(1.037+0.087*u_seed.y,t,travel);
    float gather=gatherAt(q,t,travel,glide,lift).shift;
    vec2 st=vec2(q.x-0.139*gather,q.y+gather);
    float footprint=max(px,max(length(dFdx(st)),length(dFdy(st))));
    float fibre=threadDetail(1.191*st,1.191*footprint,vec3(0,1,0),0.069);
    // Read the direction of the drawn thread in the image. Follow
    // that tangent around each roll, including the diagonal gathers.
    vec2 along=vec2(dFdy(st.y),-dFdx(st.y));
    vec2 axis=normalize(along+px*vec2(0.017,0.0));
    vec2 across=vec2(-axis.y,axis.x);
    vec2 key=turn(0.371*glide-0.109)*across;
    float high=0.489+0.197*lift;
    vec3 lamp=normalize(vec3(key,high));
    vec3 eye=normalize(vec3(-0.211*p,1.0));
    TangentFrame warp=atThread(slope,axis);
    vec3 n=warp.n;
    float clear=occlusion(at,z,scale,key,high);
    float facing=0.63+0.37*max(0.0,dot(n,lamp));
    float gauge=0.21+0.79*smoothstep(0.451,0.559,z);
    float field=bell(2.59*(st.x+0.437*lift+0.531*st.y));
    vec3 halfRay=normalize(eye+lamp);
    float sheen=shineAt(warp,halfRay,vec2(0.371,0.59));
    float silk=shineAt(warp,halfRay,vec2(0.19,0.091+u_p.z*3.173));
    vec3 returnLamp=normalize(vec3(-across+0.211*axis,0.391-0.159*glide));
    float bounce=shineAt(warp,normalize(eye+returnLamp),vec2(0.143,0.431));
    vec3 ray=reflect(-eye,n);
    float line=dot(ray.xy,across)-0.39-0.137*lift;
    float band=length(vec2(0.113,0.831*fwidth(line)));
    float filament=0.113*bell(line/band)/band;
    filament*=smoothstep(-0.21,0.497,ray.z)*bell(1.71*dot(ray.xy,axis));
    vec3 jade=gel(u_pal[1]),rose=gel(u_pal[2]),honey=gel(u_pal[3]);
    float tone=0.5+0.497*sin(5.23*st.y+0.217*st.x+0.71*u_seed.z);
    tone=smoothstep(0.079,0.93,tone);
    vec3 fabric=dye(jade,rose,tone);
    vec3 edge=dye(rose,honey,0.33+0.61*field);
    vec3 tint=mix(fabric,edge,0.257+0.49*gauge);
    vec3 white=mix(honey,vec3(1.0),0.789);
    float lustre=(0.173*sheen+0.547*silk)*(0.29+0.71*field);
    float light=(0.071+0.929*clear)*lustre;
    vec3 body=fabric*(0.005+gauge*(0.017+0.073*clear*facing));
    float hem=dot(ray.xy,across)+0.391+0.317*glide;
    float width=length(vec2(0.179,0.93*fwidth(hem)));
    float strip=0.179*bell(hem/width)/width;
    strip*=bell((q.x-0.27*glide+0.53*q.y)*3.731)*smoothstep(0.13,0.73,ray.z);
    vec3 highlight=tint*light+mix(jade,fabric,0.51)*(0.009+0.179*bounce)*gauge;
    highlight+=mix(fabric,white,0.319)*strip*gauge*0.171;
    highlight+=mix(fabric,white,0.49)*filament*(0.117+0.291*field)*gauge;
    // An elongated softbox leaves a warm, narrow image along
    // the high shoulder of each roll, fading towards the wings.
    float gloss=dot(ray.xy,axis)-0.111*glide+0.271*line;
    float footprintAlong=length(vec2(0.179,0.91*fwidth(gloss)));
    float arc=0.179/footprintAlong*bell(gloss/footprintAlong);
    float spill=bell(4.19*(st.x+0.327*lift-0.219*q.y-0.079*glide));
    float window=smoothstep(0.03,0.619,ray.z)*arc*spill;
    highlight+=mix(fabric,edge,0.671)*window*(0.051+0.397*clear)*gauge;
    vec3 result=body*exp2(0.91*fibre)+highlight*exp2(1.23*fibre);
    return exposure(result,clamp(1.49*light+window*0.531,0.0,1.0),fn);
  }
`;
