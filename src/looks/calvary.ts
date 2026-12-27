// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Both passes use the same lens. A scale adjustment keeps the cloud
// shadow, the valley mist and the solid ridges in registration.
const RIDGE_CAMERA = LOCATION + glsl`
  float ridgeScale(float aspect) {
    float portrait=1.0-smoothstep(0.591,1.681,aspect);
    float wide=max(0.0,aspect/4.237-1.0);
    return 1.008+(0.136-0.091*portrait)*u_p.x+wide;
  }
  vec2 ridgePoint(vec2 fn,float aspect,float scale) {
    float portrait=1.0-smoothstep(0.591,1.681,aspect);
    float screen=min(0.353*scale/aspect,mix(0.213,0.493,portrait));
    return vec2(337.0,471.0)+(fn-vec2(screen,0.5))*vec2(aspect,-1.0)*941.0/scale;
  }
`;

// A moving, layered sky and cooler mist lying between successive
// ridges. Advection is continuous to the right across the loop seam.
export const PASSING_STORM = RIDGE_CAMERA + BOUNDED_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float amplitude=boundedTravel(1.969,1.329);
    vec2 p=(ridgePoint(fn,aspect,ridgeScale(aspect))-vec2(836,471))/941.0;
    float high=airAt(p*vec2(2.16,4.81)+u_seed.zy,0.984*amplitude);
    float rain=airAt(p*vec2(3.71,11.93)+high*vec2(0.4,0.71),1.391*amplitude);
    float low=airAt(p*vec2(6.11,25.19)+vec2(0.0,0.71*rain),2.91*amplitude);
    return clamp(vec3(0.5)+vec3(high,rain,low)*0.277,0.0,1.0);
  }
`;

export const THREE_CROSSES = RIDGE_CAMERA + glsl`
  // The first exposure covers a 16:9 frame. The second covers the
  // empty eastern hills beyond it. Sample both in the same angular
  // units and overlap them in the rain, never on the near rocks.
  vec3 hillside(vec2 p,float aspect,float footprint) {
    vec2 size=vec2(textureSize(u_material,0));
    footprint=min(32.0,footprint);
    float edge=1.1*exp2(ceil(log2(max(1.0,footprint))));
    vec2 q=min(p,vec2(1672.0,941.0)-edge);
    vec3 nearView=landscapeAt(q/size,footprint);
    if(aspect<=1.778||p.x<1372.0)return nearView;
    float overlap=smoothstep(1.778,2.143,aspect);
    float first=mix(1665.0,1372.0,overlap);
    // Keep the long dissolve in the rain. Hand over the nearest
    // ridge behind the nearer crest, before the two slopes separate.
    float crest=smoothstep(718.0,807.0,p.y)*overlap;
    first=mix(first,1469.0,crest);
    float part=smoothstep(first,1671.0-128.0*crest,p.x);
    float zoom=724.0/941.0;
    vec2 hill=(p-vec2(1372.0,0.0))*zoom;
    // The layers converge at slightly different heights in the
    // second view. Align the skyline and the ridge in front of it.
    float valley=smoothstep(611.0,734.0,p.y);
    float peak=mix(-8.0,18.0,valley)*(1.0-smoothstep(731.0,893.0,p.y));
    hill.y+=peak*(1.0-smoothstep(1651.0,2431.0,p.x));
    hill.y=clamp(hill.y,edge,724.0-edge);
    vec3 farView=landscapeAt((vec2(0,960)+hill)/size,footprint*zoom);
    return mix(nearView,farView,part);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=ridgeScale(aspect);
    vec2 p=ridgePoint(fn,aspect,scale);
    vec3 plate=hillside(p,aspect,941.0*filmPixel()/scale);
    vec3 air=(texture(u_lightField,fn).rgb-0.5)/0.277;
    float l=luma709(plate);
    // Dusk and the dark rain bank move together, including the
    // orange sky visible through the timbers. Hold back the wood.
    float clear=smoothstep(0.017,0.071,l);
    float sky=clear*(1.0-smoothstep(573.0,669.0,p.y));
    float blue=smoothstep(-0.003,0.041,plate.b-plate.r);
    float hills=blue*smoothstep(0.009,0.047,l)*smoothstep(587.0,667.0,p.y);
    float eve=bell((p.y-571.0-0.039*p.x)/97.0)*bell((p.x-198.0)/871.0);
    float parting=smoothstep(-0.503,0.613,air.x+0.49*air.y);
    float weather=u_p.y*(0.523+0.972*parting);
    float gleam=eve*(0.14+1.49*u_p.w)*(0.53+0.69*parting);
    vec3 key=mix(vec3(1.0,0.427,0.149),gel(u_pal[2]),0.37);
    vec3 reflection=mix(vec3(0.37,0.594,1.0),gel(u_pal[1]),0.43);
    vec3 colour=skylight(plate,0.31)*(0.589+0.213*sky);
    colour*=1.0+sky*0.741*(weather-0.47);
    colour+=key*gleam*(0.61*plate+0.133*sky);
    // The mist gathers in gullies. Its shape moves much faster than
    // the far bank of cloud but the nearer dark crest stays in relief.
    float fog=0.417*air.y+0.731*air.z;
    float line=(p.y-701.0)/941.0;
    float valley=bell((line+0.019*air.x+0.028*air.y)/0.062);
    float lower=bell((line-0.161-0.041*air.x)/0.071);
    float strength=u_p.z*smoothstep(-0.391,0.483,fog)*hills;
    float veil=min(1.0,(0.071+0.671*valley+0.387*lower)*strength);
    colour=mix(colour,reflection*(0.079+0.173*parting),veil);
    colour+=reflection*sky*(0.009+0.079*weather)*parting*smoothstep(0.0,0.751,air.y);
    float limit=0.168+0.173*smoothstep(0.41,0.563,length(fn-0.5));
    float y=luma709(colour)/limit;
    return colour*inversesqrt(1.0+y*y);
  }
`;
