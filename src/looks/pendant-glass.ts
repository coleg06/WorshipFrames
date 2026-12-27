// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';

// A chandelier lit by a turning warm light and a much cooler window.
// A narrow reflection is split by the bevel, while a defocused strand
// records only the change in intensity of the distant lamps.
export const PENDANT_GLASS = SMALL_REFLECTORS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 gate=strands(fn,397.0,1.019);
    vec2 p=gate.xy;
    float f=max(1.0,gate.z);
    vec3 glass=negativeAt(p,f);
    vec3 facet=negativeAt(p,max(13.91,f));
    vec3 airy=negativeAt(p,max(16.7+43.3*u_p.y,f));
    vec2 slope=bevel(p,5.69,f);
    float t=lightPhase(), reach=boundedTravel(2.193,1.061);
    float turnLight=swingAt(0.117*u_seed.x+0.91,t,reach);
    float side=swingAt(0.73*u_seed.y+1.473,2.0*t,reach);
    float y=p.y/941.0;
    float x=(p.x-293.0)/941.0;
    float soft=smoothstep(416.0,507.0,p.x);
    float border=glintMask(glass,facet,u_p.x);
    float metal=smoothstep(0.039,0.231,glass.r-1.91*glass.b);
    float body=smoothstep(0.006,0.039,luma709(glass));
    // Preserve the jewel colours inside the glass. Refract a second
    // oblique source, split into three rays, along the prism edges.
    float skew=dot(slope,vec2(1.731,-1.917));
    float inclination=skew+0.691*x+0.41*brush(p*0.021+u_seed.xz);
    float incidence=inclination+0.219*side+0.691*turnLight;
    float spread=0.109+0.207*u_p.y+0.019*f;
    vec3 beams=incidence+vec3(0.157,0.0,-0.157)*(1.0-0.817*metal);
    vec3 prism=exp(-beams*beams/(spread*spread));
    float falloff=bell((y-0.417+0.317*x-0.517*turnLight)/(0.14+0.43*u_p.z));
    float strip=bell((y+0.191*x-0.631+0.33*side)/0.219);
    float rim=bell((incidence-0.117*side)/(0.071+0.11*u_p.y+0.01*f));
    float source=0.157+0.973*falloff+0.551*strip;
    float focus=1.0-0.971*soft;
    vec3 honey=mix(vec3(1.0,0.647,0.311),gel(u_pal[2]),0.291);
    vec3 white=mix(vec3(1.0,0.923,0.753),gel(u_pal[3]),0.179);
    vec3 blue=mix(vec3(0.423,0.673,1.0),gel(u_pal[1]),0.19);
    float energy=0.319+1.373*u_p.w;
    vec3 rimLight=white*border*source*rim*focus*(0.817+0.937*u_p.x);
    vec3 split=prism*focus*source*(0.213*border+0.471*facet.b*body);
    vec3 c=roomLight(glass,0.39)*(0.537+0.647*source+0.237*soft*falloff);
    c+=body*blue*strip*0.037*(1.0-metal);
    c+=honey*airy.r*(0.061+0.157*source)*u_p.y*energy;
    c+=energy*(rimLight+split);
    c+=blue*0.00171*falloff;
    if(gate.w>0.0){
      vec3 room=distantRoom(fn,vec2(1003.0,467.0),turnLight);
      c=mix(c,room,gate.w);
    }
    return closeExposure(c,fn,0.939)+energy*(0.079*rimLight+0.117*split)*(1.0-gate.w);
  }
`;
