// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';

// Light grazing two ridges of fine gold flakes. The broad lamp, individual
// specular points and circles out of focus all occupy the same surface.
export const CHRISTMAS_GOLD = SMALL_REFLECTORS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float density=u_p.x, softness=u_p.y;
    float lens=(u_p.z-0.19)/0.38;
    vec3 gate=closeUp(fn,vec2(959.0,519.0),1.013+0.089*lens);
    vec2 p=gate.xy;
    vec2 world=p/941.0;
    float t=lightPhase(), reach=boundedTravel(1.032,1.121);
    float pan=swingAt(0.239*u_seed.z,t,reach);
    float lift=swingAt(0.871*u_seed.y,2.0*t,reach);
    float falloff=0.69+0.17*lift+0.23*lens;
    float line=world.x-0.94+0.71*(world.y-0.655);
    float key=bell((line-0.693*pan)/falloff);
    float secondary=bell((line+0.439*lift+0.451)/0.287);
    float level=0.273+0.536*key+0.321*secondary;
    float f=max(1.0,gate.z);
    vec3 ore=negativeAt(p,f);
    vec3 ground=negativeAt(p,max(f,7.117));
    vec3 flare=negativeAt(p,max(f,16.73+53.77*lens));
    // A grain flashes at the angle predicted by its own micro-relief.
    // Defocused grains and unresolved highlights receive a wider source.
    vec2 facet=bevel(p,1.943,f);
    float tilt=dot(facet,vec2(1.321,-0.719));
    float micro=brush(0.164*p+u_seed.yw);
    float phase=2.416*micro+1.28*line+8.1*tilt;
    float arc=swingAt(phase,3.0*t,reach);
    float focus=glintMask(ore,ground,density);
    float haze=smoothstep(1.49,7.07,f);
    float mirror=bell((arc-0.43*pan+0.33*tilt)/(0.201+0.297*softness+0.27*haze+0.049*u_cameraSafe));
    float sparks=focus*(0.213+1.033*density)*(0.171+0.893*level)*mirror;
    vec3 gold=mix(vec3(1.0,0.591,0.213),gel(u_pal[2]),0.239);
    vec3 lamp=mix(vec3(1.0,0.837,0.493),gel(u_pal[3]),0.197);
    vec3 c=roomLight(ore,0.351)*(0.349+0.883*level)*(0.443+0.693*density);
    c+=fireLight()*key*luma709(ground)*(0.043+0.297*softness);
    c+=reflectedLight(ore,lamp,0.773)*sparks*(0.419+1.173*luma709(ore));
    // Broad circles at the bottom are already beyond the focus plane.
    // Disperse their energy over a wider pupil as its diameter increases.
    float blur=smoothstep(0.748,0.971,world.y);
    c=mix(c,roomLight(ground,0.331)*(0.541+0.731*level),blur*lens*0.619);
    c+=gold*luma709(flare)*(0.131+0.353*level)*(0.217+0.933*lens);
    return closeExposure(c*(0.369+0.971*u_p.w),fn,1.0);
  }
`;
