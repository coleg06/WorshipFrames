// SPDX-License-Identifier: Apache-2.0
import { MOVING_AIR } from './house-lights.js';
import { MINERAL } from './mineral-light.js';
import { glsl } from './shared.js';

// Long, broken shadows on a bowl of worn stone. The vertical faces
// and joints get sky light even when the sun reaches the seats.
export const ODEON = MINERAL + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float bowl=u_p.x,light=u_p.y;
    vec2 rnd=hash22(u_seed.xy)-0.5;
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.87,3.13,aspect);
    float reach=mix(0.619,0.973,bowl);
    vec2 target=vec2(0.5+0.149*rnd.x,0.347+0.141*rnd.y);
    Stone stone=stoneAt(fn,vec2(0.5,0.329-0.017*wide),target,reach);
    float value=strata(stone.st,stone.lod);
    float soft=strata(stone.st,max(3.29,stone.lod));
    float surrounding=strata(stone.st,max(5.71,stone.lod));
    float detail=value-soft;
    float block=soft-surrounding;
    float tread=smoothstep(-1.291,0.537,block+0.073*detail);
    float court=1.0-smoothstep(0.141,0.229,stone.st.y+0.69*stone.p.x*stone.p.x);
    float seat=mix(tread,0.811,court);
    float coarse=strata(stone.st,stone.lod+0.891);
    detail=mix(coarse-soft,detail,0.139+0.861*seat);
    vec2 slope=cleavage(stone,1.73,0.317);
    float density=sqrt(wfDensity());
    vec3 normal=normalize(vec3(-0.093*density*slope.x,mix(-0.71,0.491,seat)-0.097*slope.y,0.617));
    float phase=lightPhase(),travel=boundedTravel(1.117,1.031);
    vec2 day=lampOrbit(2.171+u_seed.x,phase,travel);
    vec2 branches=lampOrbit(0.19*u_seed.y,returnPhase(phase),travel);
    vec3 sun=normalize(vec3(-0.811+0.317*day.x,0.493+0.171*day.y,0.53));
    float facing=max(0.0,dot(sun,normal));
    // The rows become shorter further away. Project the light into
    // the court and move the clouds across it.
    float depth=1.0/(0.347+stone.st.y);
    vec2 floorPoint=vec2(0.913*stone.p.x*depth,0.577*depth);
    floorPoint+=sun.xy*(0.061*seat+0.017*block)*depth;
    vec2 r=turn(0.417)*floorPoint;
    float bank=carry(r*1.173+u_seed.wz,vec2(2.317,-0.419),0.173);
    float veil=carry(r*3.31+0.47*bank+u_seed.xy,vec2(4.71,-0.871),0.53);
    vec2 leaves=r+0.119*branches;
    float branch=brush(leaves*vec2(3.717,7.31)+u_seed.zw);
    float olive=brush(leaves*vec2(8.17,17.49)+0.713*branch+u_seed.xy);
    float canopy=0.57+0.431*smoothstep(-0.39,0.31,branch+0.67*olive);
    float openSky=smoothstep(-0.317,0.417,bank+0.331*veil);
    float line=0.691*r.x+0.457*r.y;
    float lane=bell((line-0.317-0.601*day.x)*4.17);
    float dapple=canopy*(0.039+0.573*openSky+1.37*lane);
    float limestone=exp2(0.437*(surrounding+2.539)+0.453*block+0.511*detail);
    float power=0.171+1.31*light;
    vec3 earth=gel(u_pal[2]);
    vec3 sky=dispersed(u_pal[1],-2.817);
    vec3 sunlit=mix(dispersed(u_pal[1],0.417),gel(u_pal[3]),0.09+0.301*lane);
    vec3 shade=mix(earth,sky,0.671+0.231*(1.0-seat));
    vec3 c=shade*(0.073+0.011*seat+0.021*veil);
    c+=sunlit*power*facing*dapple*(0.103+0.017*seat);
    vec2 lip=cleavage(stone,2.39,stone.lod+0.91);
    float rim=max(0.0,-lip.y)*smoothstep(-0.31,0.391,strata(stone.st,stone.lod+0.791)-soft);
    rim*=0.137+0.863*seat;
    vec3 grazing=sunlit*rim*power*dapple*(0.051+0.029*lane);
    grazing+=lampColour()*lane*rim*0.127*power;
    return lanternExposure(c*limestone,glintExposure(grazing,fn),fn,1.237);
  }
`;