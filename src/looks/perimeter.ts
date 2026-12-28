// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// A thick panel of edge-lit optical glass. Work in units of the
// shorter edge, so the ground bevel has the same width through the
// bends and down the long sides of a wall.
export const PERIMETER = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.091,1.079);
    vec2 a=lampOrbit(0.513+u_seed.w,t,travel);
    vec2 b=lampOrbit(1.419+u_seed.y,returnPhase(t),travel);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 size=vec2(aspect,1.0)/min(1.0,aspect);
    vec2 p=(fn-0.5)*size;
    vec2 n=2.0*fn-1.0;
    float edge=0.019+0.857*u_p.x;
    float split=n.x+u_p.y*n.y+0.237*a.x;
    float glint=0.247+0.671*u_p.z;
    // At this magnification the lamp is just outside the gate.
    // Measure distance to the long and short edges independently,
    // then blend them into one sweep through a softly ground corner.
    float rake=1.0/max(1.0,0.571*max(aspect,1.0/aspect));
    float yaw=(0.083+0.029*sin(u_seed.y))*rake*rake;
    vec2 r=p+yaw*n.yx;
    // Round each supporting distance before the soft minimum. Both
    // the surface and its normal stay continuous across the midlines.
    vec2 scale=sqrt(r*r+0.0397);
    vec2 inward=sqrt(0.25*size*size+0.0397)-scale+0.039;
    float cut=0.107+0.791*edge;
    vec2 weights=exp(-inward/cut);
    float sum=weights.x+weights.y;
    float blend=weights.y/sum;
    float d=-cut*log(sum);
    float bend=4.0*blend*(1.0-blend);
    vec2 normal=vec2(1.0-blend,blend)*r/scale;
    vec2 direction=normal*inversesqrt(0.171+dot(normal,normal));
    float roll=dot(direction,a);
    float turnOfGlass=dot(direction,b);
    float tilt=dot(n,vec2(-0.43*rake,0.37));
    float h=d/edge+0.481*tilt;
    float left=spot((n-vec2(-0.921,0.93*a.y))*vec2(1.57,1.73));
    float right=spot((n-vec2(0.819*b.x,0.971))*vec2(1.97,1.47));
    float bounce=spot((n-vec2(0.93,-0.817*b.y))*vec2(1.71,2.177));
    float lower=spot((n-vec2(-0.713*a.x,-1.071))*vec2(1.91,1.97));
    // Add the edge returns gradually as the rig grows.
    float sweep=left+right+(0.419+1.071*u_complexity)*(bounce+lower);
    float hot=glint*(0.113+0.387*bend+0.739*sweep);
    vec3 blue=gel(u_pal[1]),gold=gel(u_pal[2]);
    vec3 cold=dispersed(blue,-0.671),warm=dispersed(gold,-0.613);
    float dyeSide=smoothstep(-0.73,0.619,split);
    vec3 dyeLight=mix(blue,gold,dyeSide);
    vec3 inside=mix(cold,warm,dyeSide);
    vec3 white=lampColour();
    float frost=grainField(p,221.1)+0.69*grainField(p,73.7);
    float haze=1.0+0.139*brush(p*4.11+0.39*a+u_seed.yz);
    float spill=bell((h-0.391)*0.479)*haze;
    vec3 c=dyeLight*(0.017+spill*(0.091+0.069*sweep));
    c+=inside*haze*(0.0097+0.033*bell(h*0.391));
    float emery=1.0+frost*(0.173+0.157*u_complexity);
    float px=edge*min(aspect,1.0);
    float facing=bell((roll+0.317*tilt)*2.917);
    float flare=bell((turnOfGlass-tilt)*2.317);
    float wide=bell((h-0.377+0.493*turnOfGlass)*1.347);
    float returnGlint=bell((h-0.781+0.297*roll)*1.619);
    c+=dyeLight*emery*wide*(0.067+0.519*facing)*hot;
    c+=inside*returnGlint*(0.037+0.337*flare)*hot;
    float lip=grazing((0.493-h)*px,0.037*px,0.491*px);
    // Keep a finite thickness between the two glass surfaces
    // even at the most oblique part of the polished bend.
    float front=h+0.239+0.479*tilt;
    float lip2=grazing(front*px,0.047*px,0.531*px);
    float sharp=penumbra((h-0.493)*px,0.031*px);
    float gleam=penumbra(front*px,0.023*px);
    vec3 key=mix(dyeLight,inside,0.61)*hot*(0.119*lip2+0.069*lip);
    key+=mix(inside,white,0.139)*hot*emery*lip*facing*1.317;
    key+=mix(dyeLight,white,0.469)*hot*sharp*facing*facing*1.371;
    key+=mix(inside,white,0.073)*hot*lip2*flare;
    key+=mix(dyeLight,white,0.719)*hot*gleam*flare;
    key+=inside*spill*0.113*hot*hot;
    float sideLight=0.31+0.79*smoothstep(0.173,0.47,abs(fn.y-0.5));
    float exposure=0.211+0.711*u_p.w+0.153*bell((u_p.w-0.38)*5.39);
    return negativeLight(c*exposure*0.841,key*exposure*sideLight,fn);
  }
`;
