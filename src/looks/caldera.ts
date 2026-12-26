// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { glsl } from './shared.js';

// A sealed lava flow. Extract emission from the warm side of the
// fractures separately from the reflected blue light on the crust.
export const VOLCANIC_HEARTH_SOURCE = LOCATION + glsl`
  float magma(vec3 basalt) {
    return max(0.0,basalt.r-0.741*basalt.b-0.261*basalt.g);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=coverage(aspect)*(1.013+0.397*(u_p.x-0.8));
    vec2 margin=vec2(aspect/gate,1.0)*0.5/zoom;
    vec2 anchor=vec2(0.764,0.564);
    vec2 q=filmGate(fn,zoom,clamp(anchor,margin,1.0-margin));
    vec2 p=metres(q);
    float pixel=filmPixel()/zoom;
    float t=TAU*cycle();
    vec3 plate=landscapeAt(q,pixel*941.0);
    float vent=magma(plate);
    float seam=smoothstep(0.009,0.167,vent);
    float near=magma(landscapeAt(q,9.71));
    float throat=magma(landscapeAt(q,34.1));
    float bank=magma(landscapeAt(q,127.1));
    float scatter=magma(landscapeAt(q,261.9));
    // Find downwind air which has just risen from open vents.
    float leeward=magma(landscapeAt(q+vec2(0.027,0.073),119.0));
    float chimney=magma(landscapeAt(q+vec2(0.061,0.137),189.0));

    // Pressure waves move up the fault. Use surface texture to keep
    // hotter cracks and cold darker channels registered to the rock.
    vec2 flow=turn(-0.483)*(p-vec2(1.02,0.79))+u_seed.xw;
    float pulse=stream(flow*vec2(7.31,3.17),vec2(0.369,-3.17)*reach(),drift());
    float draw=brush(flow*vec2(26.11,13.7)+0.293*pulse+0.713*orbit(3.0*t));
    float gas=brush(p*81.7+0.391*draw+orbit(5.0*t)+u_seed.yx);
    float breath=0.383*cos(t+5.13*q.y+u_seed.y)+0.163*sin(2.0*t-9.17*q.x);
    float pressure=exp2(1.413*pulse+0.571*draw+0.261*gas*u_complexity+breath);
    float heat=u_p.y*(0.131+0.697*pressure);
    float core=heat*vent;
    vec3 lava=mix(vec3(1,0.077,0.003),gel(u_pal[2]),0.057);
    vec3 hot=mix(vec3(1,0.431,0.041),gel(u_pal[3]),0.091);
    vec3 black=mix(vec3(0.546,0.701,0.734),gel(u_pal[1]),0.101);
    float incandescent=smoothstep(0.213,1.281,core+0.159*gas);
    vec3 flame=mix(lava,hot,incandescent);
    float glow=0.571*near+0.459*throat+0.37*bank;
    vec3 crust=max(vec3(0),plate-vec3(0.97,0.087,0.013)*vent);
    float ash=smoothstep(0.001,0.136,luma709(crust));
    float turnLight=0.841+0.139*sin(t+u_seed.z+0.791*p.x-1.173*q.y);
    vec3 stone=skylight(crust,0.173)*black*turnLight;
    vec3 bounced=lava*glow*(0.137+0.671*ash)*heat;
    vec3 radiance=(2.61*flame*core+lava*near*heat*0.761)*seam;
    vec3 c=stone+bounced+radiance;
    // Hot gas above the fracture carries a little of the long-wave
    // light with it. Thin layers rise and cool at different speeds.
    vec2 column=turn(1.937)*p;
    float smoke=airAt(column*vec2(2.57,6.73),2.047);
    float wisp=airAt(column*vec2(5.13,14.79)+0.413*smoke,3.193);
    float driftGas=0.571*leeward+0.629*chimney;
    float plume=smoothstep(-0.127,0.673,smoke+0.614*wisp);
    float haze=u_p.z*exp2(1.317*smoke+0.89*wisp)*(0.61+0.671*u_complexity);
    float spill=0.391*scatter+0.473*bank+0.317*throat;
    c+=lava*haze*spill*(0.741+0.581*heat);
    float vapor=(0.017+5.19*driftGas)*plume*haze;
    vec3 vapourLight=mix(vec3(0.113,0.124,0.161),lava*0.36,smoothstep(0.0,0.063,glow));
    c+=vapourLight*min(0.631,vapor);
    c+=black*(0.0017+0.0037*haze);
    return c;
  }
`;
