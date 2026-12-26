// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';

// Frontal view of a cut-glass boss. The colour comes from the glass;
// its cut faces selectively reflect two strips of moving white light.
export const FACETED = STILL_LIFE + WINDOW_DYES + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    bool portrait=u_resolution.y>u_resolution.x;
    vec2 frame=(fn-0.5)*u_resolution*vec2(1,-1);
    if(portrait)frame=vec2(-frame.y,frame.x);
    float fit=max(max(u_resolution.x,u_resolution.y)/1672.0,
                  min(u_resolution.x,u_resolution.y)/941.0);
    float scale=fit*(1.0+0.361*pow(max(0.0,(u_p.y-0.75)/0.55),2.0));
    vec2 p=vec2(836,470.5)+frame/scale;
    float pixel=u_resolution.y*filmPixel()/scale;
    vec2 q=(p-vec2(827,461))/385.0;
    float radius=length(q);
    vec2 direction=q/max(0.001,radius);
    vec2 tangent=vec2(-direction.y,direction.x);
    float t=max(1.0,u_wind)*u_theta;
    float path=t+0.173*sin(u_theta-0.97)+u_seed.y;
    vec2 sun=vec2(cos(path),sin(path));
    vec2 rim=vec2(cos(2.49-path),sin(2.49-path));
    vec3 plate=negativeAt(p,pixel);
    vec3 broad=negativeAt(p,pixel+13.73);
    vec3 scatter=negativeAt(p,pixel+51.3);
    vec3 body=stainedGlass(plate);
    float clear=smoothstep(0.031,0.449,min(plate.r,min(plate.g,plate.b)));
    float band=bell((radius-1.0)/0.061);
    float cut=smoothstep(0.913,1.057,radius);
    float width=0.89+8.31*u_p.z;
    float footprint=pixel+width*0.37;
    float polish=luma709(broad);
    // Neighbouring exposures along and across a facet estimate its
    // slant. A wider bevel catches a larger apparent angle of the lamp.
    vec3 a=negativeAt(p+direction*width,footprint);
    vec3 b=negativeAt(p-direction*width,footprint);
    vec3 c=negativeAt(p+tangent*width,footprint);
    vec3 d=negativeAt(p-tangent*width,footprint);
    float radial=luma709(a-b);
    float transverse=luma709(c-d);
    vec2 slope=(direction*radial+tangent*transverse)/(0.071+polish);
    vec3 normal=normalize(vec3(slope*0.53+direction*0.219,1));
    vec3 mirror=reflect(vec3(0,0,-1),normal);
    // The centre has a flat face. Keep the directional sweep on
    // the sloping shoulders so no angular seam converges inside it.
    float shoulder=smoothstep(0.637,0.977,radius);
    float beam=shoulder*bell((dot(tangent,sun)+0.113)/0.391)*(0.71+0.27*dot(direction,sun));
    float gleam=shoulder*bell((dot(tangent,rim)-0.373)/0.137);
    float returnAngle=dot(mirror,normalize(vec3(sun,1.37)));
    float facet=pow(max(0.0,returnAngle),31.0-13.73*u_p.z);
    float glint=length(vec2(radial,transverse));
    float flux=carry(q*0.91+u_seed.zw,vec2(1.41,0.671),0.313);
    float light=(0.491+1.19*beam+0.873*gleam)*exp2(0.773*flux)*u_p.x;
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),opal=gel(u_pal[3]);
    float glass=smoothstep(0.001,0.11,peak3(plate));
    float turnLight=smoothstep(-0.31,0.97,dot(sun,direction)+0.637*flux);
    vec3 foil=mix(cool,warm,turnLight);
    vec3 color=mix(body,plate,clamp(0.917*clear+0.79*band,0.0,1.0));
    vec3 crystal=mix(color,foil*luma709(plate)*2.31,0.483*glass*cut);
    vec3 outColor=crystal*light*(1.337-0.337*shoulder);
    outColor+=opal*glint*(0.087+1.537*facet+0.191*gleam)*light*cut;
    // Use light from the physical cut work in the internal reflection
    // and the scattering halo. The uncut centre remains in shadow.
    vec3 spill=stainedGlass(scatter);
    // A polished shoulder carries the reflection around the edge.
    // Project along its tangent so that the clear field never
    // receives a displaced copy of the teeth outside the bezel.
    vec2 delta=tangent*dot(sun,tangent)*(23.7+19.71*u_p.z);
    vec3 reflected=0.61*negativeAt(p+delta,17.91+pixel);
    reflected+=0.39*negativeAt(p+1.71*delta,31.37+pixel);
    float raised=smoothstep(0.971,1.041,radius);
    float wash=raised*(1.0-smoothstep(1.047,1.181,radius));
    vec3 source=stainedGlass(reflected);
    outColor+=(spill*raised*0.173+source*wash*(0.391+1.97*beam))*u_p.w*light;
    outColor+=cool*max(0.0017,0.0049+0.0081*wash+0.0073*flux)+u_pal[0]*0.171;
    float side=smoothstep(0.141,0.45,abs(fn.x-0.5));
    float top=smoothstep(0.21,0.47,abs(fn.y-0.5));
    float knee=0.131+0.37*side+0.331*top;
    vec3 result=outColor/(1.0+luma709(outColor)/knee);
    return result+mix(opal,vec3(1),0.61)*cut*facet*light*clear*(0.04+0.19*u_p.z);
  }
`;
