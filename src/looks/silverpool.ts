// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';
import { RETURN_LIGHT } from './spectral-light.js';

// Differentiate the waves in the basin before reflection. Each
// component has its own direction and phase. The higher harmonics
// pull the ridges together as the surface becomes more viscous.
export const SILVERPOOL = FOUNDRY + RETURN_LIGHT + glsl`
  vec2 swell(vec2 p,vec2 frequency,float phase,float steep){
    float a=dot(frequency,p)+phase;
    return frequency*cos(a)*(1.0+steep*sin(a));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.039,1.071);
    vec2 m=lampOrbit(u_seed.x+0.43,t,travel);
    vec2 n=lampOrbit(u_seed.z+0.923,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    vec2 q=turn(u_p.w)*p*u_p.x;
    float curl=u_p.y;
    vec2 at=q+0.529*m+u_seed.xy;
    float steep=0.24+0.33*curl;
    vec2 slope=0.377*swell(at,vec2(0.219,1.29),0.89*n.x,steep);
    slope+=0.157*swell(at,vec2(1.193,-0.627),0.713*m.y,steep);
    slope+=0.109*swell(at,vec2(1.121,1.559),1.17*n.y+u_seed.w,-steep);
    slope+=0.047*swell(at,vec2(0.89,-2.119),0.93*n.x-0.71*m.y,steep);
    slope+=0.028*swell(at,vec2(2.931,1.241),0.713*m.x+u_seed.z,0.569)*u_complexity;
    vec3 normal=normalize(vec3(turn(-u_p.w)*slope*(0.569+0.547*curl),1.0));
    vec3 eye=normalize(vec3(0.103*p.x,0.137*p.y-0.119,-1.0));
    vec3 r=reflect(eye,normal);
    r.xz=turn(0.17*n.y+u_p.w)*r.xz;
    float pixel=opticalPixel();
    float area=max(length(dFdx(r)),length(dFdy(r)));
    float blur=length(vec3(0.021,0.381*u_p.z,area*0.711+0.913*pixel));
    vec3 field=shopWindow(r,blur);
    vec3 soft=shopWindow(r,0.139+blur);
    vec3 indigo=gel(u_pal[1]),amber=gel(u_pal[2]),white=lampColour();
    vec3 blue=dispersed(indigo,-0.684);
    vec3 copper=dispersed(amber,-0.523);
    vec3 shade=mix(indigo,blue,0.5+0.43*r.y);
    vec3 silver=mix(blue,white,0.494);
    vec3 room=workshopDye(field,blue,amber,silver);
    vec2 lamp=turn(0.713*u_p.w+0.171*m.x)*r.xy;
    float line=lamp.y-0.187*lamp.x-0.377;
    float forward=smoothstep(-0.17,0.49,r.z);
    float key=softTrace(line,0.022,blur)*forward;
    float fine=softTrace(line+0.119,0.009,blur)*forward;
    float reflector=softTrace(lamp.y+0.451,0.109,blur);
    float door=bell(2.53*(lamp.x-0.317*n.x));
    float rim=studioBox(r,normalize(vec3(-0.631,0.371+0.13*m.y,0.72)),0.069,blur);
    float facing=clamp(dot(normal,-eye),0.0,1.0);
    float edge=(1.0-facing)*(1.0-facing);
    float arc=dot(r,normalize(vec3(-0.317+0.083*n.x,0.419,0.77)))-0.711;
    float halo=softTrace(arc,0.033,blur);
    float trace=softTrace(arc+0.063,0.0061,blur);
    float curve=0.81*bell((lamp.x+0.49)*1.53);
    vec3 body=shade*(0.029+0.261*edge+0.087*reflector);
    body+=copper*door*softTrace(line-0.053,0.039,blur)*0.173*forward;
    body+=0.531*workshopDye(soft,blue,amber,shade);
    body+=amber*(0.369*key+0.123*reflector*door);
    body+=blue*curve*(0.19*halo+0.149*softTrace(arc-0.051,0.073,blur));
    vec3 light=room*room*1.771+room*0.433;
    light+=mix(amber,white,0.21)*(0.471*key+0.619*fine)*door;
    light+=silver*curve*(0.391*halo+0.861*trace);
    light+=mix(silver,blue,0.471)*0.437*rim;
    light+=white*0.787*door*softTrace(line+0.071,0.0043,blur)*forward;
    light+=blue*curve*0.619*softTrace(arc-0.019,0.012,blur);
    return lanternExposure(body,light,fn,1.147);
  }
`;
