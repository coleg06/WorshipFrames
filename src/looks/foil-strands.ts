// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';

// Twisted strips of lametta. Each half-turn returns the source at a
// different height. The room is lit more softly through the spruce bough.
export const FOIL_STRANDS = SMALL_REFLECTORS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 gate=strands(fn,1189.0,1.103);
    vec2 p=gate.xy;
    float f=max(1.0,gate.z);
    vec3 metal=negativeAt(p,f);
    vec3 ribbon=negativeAt(p,max(5.41,f));
    vec3 haze=negativeAt(p,max(27.33+39.11*u_p.y,f));
    vec2 slope=bevel(p,2.451,f);
    float t=lightPhase(), reach=boundedTravel(2.143,1.067);
    float breath=swingAt(2.71+0.697*u_seed.x,t,reach);
    float returnLight=swingAt(0.31*u_seed.y-0.317,2.0*t,reach);
    float y=p.y/941.0;
    float x=(p.x-1220.0)/941.0;
    float curl=brush(vec2(x*19.1,y*1.87)+u_seed.xy);
    float twist=y*(11.71+6.71*u_p.z)+x*13.47+curl*2.139;
    float roll=dot(slope,vec2(2.67,0.713));
    float phase=twist+roll+0.971*brush(p*0.0319+u_seed.zy);
    float slow=swingAt(phase,t,reach);
    float fast=swingAt(twist+0.713*roll,2.0*t,reach);
    float shine=glintMask(metal,ribbon,u_p.x);
    float silver=smoothstep(0.237,0.591,luma709(metal));
    float metalHue=max(metal.r-metal.b,silver);
    float foil=smoothstep(0.007,0.137,metalHue)*smoothstep(0.019,0.129,luma709(metal));
    float flash=bell((slow+0.21*breath)/(0.091+0.271*u_p.y+0.011*f));
    float image=bell((fast-0.233*returnLight)/0.383);
    float pass=bell((y-0.463-0.473*breath+0.633*x)/0.33);
    float branches=brush(vec2(2.471*x+0.233*returnLight,3.71*y+0.117*breath)+u_seed.zw);
    float lamp=(0.73+0.217*branches)*(0.519+0.571*pass);
    vec3 honey=mix(vec3(1.0,0.553,0.173),gel(u_pal[2]),0.279);
    vec3 pearl=mix(vec3(1.0,0.893,0.711),gel(u_pal[3]),0.221);
    float intensity=0.231+1.831*u_p.w;
    float reveal=0.53+0.47*smoothstep(0.143,0.847,u_p.x+0.173*curl);
    vec3 lit=reflectedLight(metal,pearl,0.681)*shine*flash*foil*intensity;
    vec3 c=roomLight(metal,0.331)*(0.713+lamp+1.613*foil*image*reveal);
    c+=honey*haze.r*(0.163+0.753*pass)*u_p.y*intensity;
    c+=lit*(0.331+1.817*lamp);
    c+=honey*foil*image*lamp*0.137*ribbon.r*intensity;
    if(gate.w>0.0){
      vec3 room=distantRoom(fn,vec2(551.0,539.0),breath);
      c=mix(c,room,gate.w);
    }
    return closeExposure(c,fn,0.993)+0.111*lit*(1.0-gate.w);
  }
`;
