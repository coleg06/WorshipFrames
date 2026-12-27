// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';

// Sequins sewn to crimson velvet. A long lamp rises past the folds.
// The light grazes the nap first, then picks out the rims of the paillettes.
export const STITCHED_LIGHT = SMALL_REFLECTORS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 gate=closeUp(fn,vec2(571.0,431.0),1.011+0.053*u_p.x);
    vec2 p=gate.xy;
    float f=max(1.0,gate.z);
    float t=lightPhase(), reach=boundedTravel(1.857,1.059);
    float sweep=swingAt(0.31*u_seed.x,t,reach);
    float turntable=swingAt(0.13*u_seed.w+0.83,2.0*t,reach);
    float lamp=0.357+0.531*u_p.z;
    vec3 cloth=negativeAt(p,f);
    vec3 velvet=negativeAt(p,max(15.73,f));
    vec3 fill=negativeAt(p,max(44.3,f));
    vec2 facet=bevel(p,5.3,f);
    // The left folds run obliquely. Vary the light response along them,
    // so neighbouring rows do not turn on and off at the same instant.
    float seam=(p.x+0.417*p.y-492.0)/941.0;
    float along=(p.y-0.331*p.x-291.0)/941.0;
    float arc=along+0.217*brush(vec2(5.21*seam,2.71*along)+u_seed.zw);
    float ribbon=bell((arc-0.611*sweep)/(0.173+0.256*u_p.y));
    float key=bell((seam-0.36*turntable)/lamp);
    float relief=dot(facet,vec2(1.23,-0.59));
    float motes=brush(p*0.039+u_seed.wy);
    float angle=3.59*relief+1.19*motes+arc;
    float facing=swingAt(angle,2.0*t,reach)+0.53*arc-0.37*sweep;
    float glints=glintMask(cloth,velvet,u_p.x);
    float sharp=bell(facing/(0.101+0.19*u_p.y+0.02*f));
    float discs=glints*(0.101+1.191*sharp)*(0.163+0.793*ribbon);
    vec3 ruby=mix(vec3(1.0,0.137,0.098),gel(u_pal[1]),0.423);
    vec3 gold=mix(vec3(1.0,0.671,0.319),gel(u_pal[3]),0.31);
    float gloss=0.171+(0.133+0.371*u_p.z)*key+(0.113+0.341*u_p.z)*ribbon;
    vec3 c=roomLight(cloth,0.371)*(0.681+gloss);
    c+=ruby*fill.r*(0.161+0.463*gloss);
    c+=reflectedLight(cloth,gold,0.713)*discs*(0.193+1.533*u_p.x);
    c+=gold*velvet.g*(0.211+1.309*ribbon)*u_p.y;
    return closeExposure(c*(0.217+1.731*u_p.w),fn,0.941);
  }
`;
