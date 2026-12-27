// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Cut each triangular mirror around a recessed flat table. The three
// facets see the same lighting rig at different angles. Resolve their
// shared edges in the plane of the mirror before applying the finish.
export const TESSELLATED_PRISM = SPECTRAL_LIGHT + glsl`
  vec3 reflector(vec2 r,vec3 ink,vec3 gelB,vec3 chalk,vec2 fill,float polish){
    float streak=r.x-0.27*r.y-0.459*fill.x;
    float flag=streak+0.077+0.153*r.y;
    float curtain=1.0-0.873*bell(flag/(0.137+polish));
    float shade=0.493+0.419*smoothstep(-0.317,0.231,r.y-0.51*fill.y);
    float key=bell(streak/(0.223+polish));
    float kicker=grazing(0.091-streak,0.017+polish,0.117+polish);
    float side=bell((r.y+0.51*r.x-0.37*fill.y+0.251)/(0.197+polish));
    vec3 wash=ink*(0.073+0.471*key+0.231*side);
    wash+=gelB*(0.029+0.557*bell((streak+0.461)/0.347));
    return wash*curtain*shade+kicker*mix(chalk,ink,0.43)*0.71*shade;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.47,1.117);
    vec2 m=lampOrbit(u_seed.y+2.11,t,travel);
    vec2 n=lampOrbit(u_seed.x+0.379,-t,travel);
    float pixel=opticalPixel();
    float span=u_p.x;
    vec2 v=framePoint(fn);
    vec2 q=turn(0.317+0.043*m.y)*(v+vec2(0.117*m.x,0.073*n.y));
    vec2 grid=vec2(q.x-q.y*0.57735027,q.y*1.15470054)/span+u_seed.xz;
    vec2 b=fract(grid);
    float up=step(1.0,b.x+b.y);
    vec2 seed=hash22(floor(grid)+up*3.719);
    b=mix(b,1.0-b,up);
    vec3 sides=vec3(b,1.0-b.x-b.y)*(0.8660254*span);
    float d=min(sides.x,min(sides.y,sides.z));
    vec3 weights=1.0-smoothstep(vec3(0),vec3(1.73*pixel),sides-d);
    weights/=dot(weights,vec3(1));
    // Keep the black joint independent of the colour in adjacent panes.
    float seat=0.0013+0.471*u_p.y;
    float mask=smoothstep(seat-pixel,seat+pixel,d);
    float cut=1.0-smoothstep(u_p.z-0.097,u_p.z+0.097,seed.x);
    float width=span*(0.029+cut*(0.047+0.091*seed.y));
    float edge=d-width-seat;
    float facet=1.0-smoothstep(-pixel,pixel,edge);
    vec2 local=(1.0-2.0*up)*vec2(b.x+0.5*b.y-0.5,0.8660254*(b.y-0.333333));
    float grain=grainField(q,217.0)+0.37*grainField(q,476.0);
    float tilt=sin(TAU*seed.y+0.819*m.x+0.371*n.y);
    float line=0.23*seed.x+dot(gelPoint(fn),vec2(0.71,-0.37));
    float source=line+0.317*tilt-0.53*m.y;
    vec2 lean=turn(TAU*seed.x+0.17*n.y)*vec2(0.053+0.37*cut,0.0);
    vec2 ray=turn(0.19)*gelPoint(fn)+0.731*local+lean+vec2(-0.371*m.y,0.17*n.x);
    vec3 primary=gel(u_pal[1]),gold=gel(u_pal[2]),light=lampColour();
    vec3 ink=dye(primary,gold,0.037+0.417*seed.y+0.417*smoothstep(-0.317,0.13,source));
    vec3 reflected=dye(gold,dispersed(primary,-0.53),0.171+0.71*seed.x);
    float soft=0.019+0.073*seed.y*(1.0-0.79*u_complexity);
    // The junction of two cuts has no intermediate normal. Blend
    // their reflections, otherwise the seam flashes as the light
    // crosses an angle that belongs to neither of the mirrors.
    vec3 crown=vec3(0);
    float facing=0.0,glare=0.0;
    const vec2 directions[3]=vec2[3](vec2(0.8660254,-0.5),vec2(0,1),vec2(-0.8660254,-0.5));
    for(int j=0;j<3;j++){
      if(weights[j]<=0.0)continue;
      vec2 dir=directions[j]*(1.0-2.0*up);
      float incidence=dot(dir,vec2(0.79,-0.59));
      float angle=0.51+0.489*incidence;
      facing+=weights[j]*angle;
      glare+=weights[j]*bell((incidence-0.913*n.x)/0.23);
      if(facet>0.0){
        vec3 reflection=reflector(ray+0.731*dir,ink,reflected,light,n,0.5*soft);
        crown+=weights[j]*(0.43+0.79*angle)*reflection;
      }
    }
    vec3 table=reflector(ray,ink,reflected,light,n,soft);
    float lift=0.391+0.619*smoothstep(-0.391,0.37,tilt);
    float glow=bell((source+0.117)/0.23);
    float valley=bell((d-seat)/(0.47*width+0.003));
    vec3 surface=mix(table*(1.0-0.239*bell(edge/0.019)),crown,facet);
    surface*=lift*(1.0-0.79*valley)*(1.0+grain*(0.047+0.113*u_complexity));
    surface+=ink*(0.019+0.371*glow*lift)*bell((edge+width*0.39)/(0.37*width));
    float hairline=penumbra(edge,0.17*u_p.y);
    float trim=penumbra(d-seat-0.53*u_p.y,0.391*u_p.y);
    float flare=glare*glow;
    float corner=1.0-max(b.x,max(b.y,1.0-b.x-b.y));
    float spark=bell(corner*13.0)*glow;
    vec3 key=mix(ink,light,0.719)*(trim*0.319+hairline*0.147)*(0.09+facing+flare);
    key+=light*(0.49*flare*trim+0.761*spark)*(0.093+1.317*u_p.w);
    float shade=0.331+0.837*smoothstep(0.13,0.817,length((fn-0.5)*vec2(1.21,1.91)));
    return negativeLight(mix(primary*0.021,surface,mask)*shade,key*mask*shade,fn);
  }
`;
