// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';

// Sunlight turning through a fractured wedge of blue ice. Different
// colours reach the camera at slightly different angles. The dispersion
// stays inside the actual glancing faces and the lines of trapped air.
export const ICE_WEDGE = SMALL_REFLECTORS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 gate=closeUp(fn,vec2(504.0,523.0),1.017+0.119*u_p.x);
    vec2 p=gate.xy;
    float f=max(1.0,gate.z);
    float t=lightPhase(), reach=boundedTravel(1.829,1.067);
    float yaw=swingAt(0.379*u_seed.x,t,reach);
    float sun=swingAt(1.23+0.733*u_seed.y,2.0*t,reach);
    vec3 ice=negativeAt(p,f);
    vec3 crystal=negativeAt(p,max(9.11,f));
    vec3 veil=negativeAt(p,max(16.3+43.3*u_p.y,f));
    vec2 normal=bevel(p,4.93,f);
    float shine=glintMask(ice,crystal,u_p.x);
    float body=smoothstep(0.021,0.197,ice.b);
    float bridge=smoothstep(0.027,0.25,veil.b);
    vec2 mm=p/941.0;
    float ridge=mm.y-0.891*mm.x;
    float strata=mm.y+0.611*mm.x;
    float ray=bell((ridge-0.213-0.291*yaw)/0.149);
    float light=bell((strata-0.719-0.477*sun)/(0.187+0.171*u_p.y));
    float flank=dot(normal,vec2(1.831,-1.127));
    float deflection=flank+0.517*ridge-0.169-0.279*sun-0.231*yaw;
    float width=0.061+0.117*u_p.y+0.011*f;
    float interval=0.219*u_p.z;
    vec3 angles=vec3(deflection)+vec3(-interval,0.0,interval);
    vec3 caustic=exp(-angles*angles/(width*width));
    // Separate a tiny intense lobe on the inclusions from the
    // wide coloured image cast through the sheet onto the next face.
    float roughness=0.19+0.231*brush(p*0.039+u_seed.xy);
    float arc=swingAt(roughness+3.16*flank+1.3*strata,3.0*t,reach);
    float flash=bell((arc-0.361*yaw)/(0.17+0.217*u_p.y+0.021*f))*shine;
    vec3 aqua=mix(vec3(0.181,0.663,1.0),gel(u_pal[2]),0.381);
    vec3 pale=mix(vec3(0.971,0.991,1.0),gel(u_pal[3]),0.357);
    vec3 c=roomLight(ice,0.213)*(0.437+0.317*ray+0.433*light);
    float energy=0.17+1.183*u_p.w;
    c+=aqua*bridge*veil.b*energy*(0.031+0.37*light)*u_p.y;
    c+=pale*energy*flash*(0.243+1.031*ray);
    c+=caustic*body*energy*(0.119*abs(flank)*crystal.b+0.115*shine+0.271*flash);
    return closeExposure(c,fn,0.941);
  }
`;
