// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Softbox reflections on dyed cloth. The viewing direction is +Z. Treating
// the folds as a height field gives us a continuous normal across each roll.
const CLOTH = RADIANCE + glsl`
  vec3 clothNormal(float h){
    return normalize(vec3(-vec2(dFdx(h),dFdy(h))*u_resolution.y,1.0));
  }
  vec3 fabricPrint(vec3 c,vec2 fn){
    float drop=spot((fn-0.5)*vec2(3.12,4.04));
    vec3 exposed=c*(1.0-0.62*drop);
    float y=luma709(exposed);
    float knee=0.123+0.76*smoothstep(0.215,0.503,abs(fn.y-0.5));
    // Retain the contrast of the nap and micro-reflections above the knee.
    return u_pal[0]*0.38+exposed*(1.0+0.14*y/knee)/sqrt(1.0+y*y/(knee*knee));
  }
`;

export const VELVET = CLOTH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=u_theta,flutter=u_osc*t;
    vec2 p=framePoint(fn),q=turn(-0.52+0.11*sin(u_seed.x))*p;
    vec2 m=orbit(t+u_seed.y);
    q+=0.118*m+0.04*min(u_R,1.4)*orbit(flutter);
    // These two diagonally gathered sets of folds don't have a common
    // pitch. Broad compression pockets fold back into the key light.
    float x=q.x,y=q.y,scale=u_p.y*(0.73+0.54*u_complexity);
    float pinch=sin(1.71*x+2.4*y+t)+0.41*sin(-3.34*x+2.61*y+u_seed.z-t);
    float crease=brush(q*vec2(1.35,2.62)+0.23*m+u_seed.zy);
    float a=(y+0.17*pinch+0.137*crease)*scale*4.3+0.74*sin(2.64*x+t+u_seed.x);
    float b=1.76*a-3.25*x+2.34*crease+sin(t+1.6*x);
    float drape=0.58*sin(a+0.29*sin(b))+0.247*sin(b)+(0.037+0.122*u_complexity)*cos(2.74*a+3.44*x);
    drape+=0.32*crease+0.44*pinch;
    float h=0.22*u_p.x*drape/scale;
    vec3 n=clothNormal(h);
    vec2 axis=turn(u_p.w+0.27*sin(t+u_seed.z))*vec2(0.64,0.77);
    float lean=dot(n.xy,axis);
    float fresnel=pow(max(0.0,1.0-n.z),1.40);
    float edge=smoothstep(-0.68,0.72,x-0.37*y+0.28*pinch+0.21*m.y);
    float key=bell((lean-0.47)*4.4),fill=bell((lean+0.53)*3.05);
    float side=0.22+0.78*smoothstep(-0.9,0.61,drape-0.27*lean);
    float skim=bell((lean-0.29)*14.0)*bell(1.6*(x+0.4*m.x));
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]);
    vec3 c=cool*(0.009+0.079*side+u_p.z*(0.26*fill+0.24*fresnel))*(1.13-edge);
    c+=warm*(0.019+0.17*key+u_p.z*(0.12*fill+0.49*fresnel))*(0.04+edge);
    c+=mix(cool,u_pal[3],0.32+0.63*edge)*u_p.z*(0.33*skim+0.064*key);
    // A nap, stretched along the material, attenuates at preview sizes.
    float pitch=min(345.0,0.38*u_resolution.y);
    float pile=brush((q+vec2(0,h))*vec2(0.36,1.0)*pitch+u_seed.xy);
    return fabricPrint(c*side*exp2(0.24*pile+0.59*drape),fn);
  }
`;
