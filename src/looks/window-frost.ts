// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';
import { FALLING_SNOW } from './snow-layer.js';

// Window frost stays in the plane of focus. The falling crystals are on
// the other side of the pane. The fern-like ice hides and scatters them.
export const WINDOW_FROST = SMALL_REFLECTORS + FALLING_SNOW + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 gate=closeUp(fn,vec2(1101.0,396.0),1.014+0.083*u_p.x);
    vec2 p=gate.xy;
    vec2 world=p/941.0;
    float f=max(1.0,gate.z);
    vec3 pane=negativeAt(p,f);
    vec3 soft=negativeAt(p,max(12.73+u_p.y*23.1,f));
    vec3 light=negativeAt(p,max(57.39,f));
    vec2 facet=bevel(p,2.53,f);
    float warm=smoothstep(0.013,0.11,pane.r-pane.b);
    float ice=smoothstep(0.013,0.117,pane.r)*(1.0-warm);
    float moisture=max(ice,0.71*smoothstep(0.016,0.19,soft.r)*(1.0-warm));
    float t=lightPhase(), reach=boundedTravel(2.073,1.113);
    float pass=swingAt(u_seed.x,t,reach);
    float lift=swingAt(1.71+0.593*u_seed.y,2.0*t,reach);
    float ray=world.x-0.371*world.y-1.13;
    float front=bell((ray-0.59*pass)/(0.163+0.281*u_p.y));
    float back=bell((world.y+0.133*world.x-0.73+0.373*lift)/0.341);
    float key=0.381+0.497*front+0.17*back;
    float micro=glintMask(pane,soft,u_p.x)*ice;
    float slope=dot(facet,vec2(-1.07,-1.61));
    float phase=3.041*slope+1.97*brush(p*0.071+u_seed.zy)+1.591*ray;
    float angle=swingAt(phase,2.0*t,reach)+slope-u_p.z*0.51*pass;
    float sparkle=micro*bell(angle/(0.137+0.319*u_p.y+0.021*f));
    // Six depths beyond the focal plane, progressively less diffuse.
    float fall=0.0;
    vec2 screen=snowGate(fn);
    vec2 optics=vec2(2.61-1.041*u_p.x,0.863+0.337*u_p.x);
    for(int i=0;i<6;i++){
      float k=float(i);
      float depth=0.471+0.0941*k;
      fall+=flake(screen,k,depth,0.217+0.689*u_p.z,1.917+1.511*u_p.y,filmPixel(),drift(),optics);
    }
    vec3 blue=mix(vec3(0.411,0.779,1.0),gel(u_pal[2]),0.391);
    vec3 silver=mix(vec3(0.911,0.957,1.0),gel(u_pal[3]),0.213);
    float shine=0.313+1.307*u_p.w;
    vec3 c=roomLight(pane,0.427)*(0.443+key*(0.239+0.571*ice));
    c+=blue*(0.023+0.059*back)*light.b*(1.0-warm);
    c+=silver*shine*(0.173+0.977*key)*sparkle;
    c+=blue*soft.b*shine*u_p.y*0.19*key;
    c+=pane*warm*(0.491+0.117*lift);
    c+=silver*fall*(1.0-0.981*moisture)*(0.081+0.226*back);
    return closeExposure(c*(0.731+0.37*u_p.w),fn,0.957);
  }
`;
