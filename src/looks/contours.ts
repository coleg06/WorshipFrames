// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// A relief seen at a shallow angle. Light catches the upper edge of each
// terrace. Integrate the edge over the pixel footprint at grazing angles.
export const CONTOURS = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta;
    vec2 q=turn(-0.38)*p+0.09*orbit(t+u_seed.z);
    vec2 m=u_p.y*orbit(t+u_seed.y);
    float ripple=brush(q*vec2(1.45,2.66)+u_seed.wx+0.37*m);
    float hills=brush(q*vec2(1.95,1.71)+u_seed.yz+0.53*ripple-0.43*m);
    float bank=0.24*sin(2.39*q.x+t+u_seed.x+0.62*hills);
    float relief=q.y+bank+u_p.y*(0.38*ripple+0.27*hills);
    float h=relief*(0.91+0.73*u_complexity)*u_p.x;
    float z=fract(h);
    float width=fwidth(h);
    float w=0.027+0.38*width;
    float line=bell((z-0.84)/w)*0.027/w;
    float anti=1.0-smoothstep(0.21,0.87,width);
    float bevel=bell((z-0.71)/0.19);
    float profile=0.32+0.5*z+0.12*bevel;
    float side=0.52+0.48*sin(3.4*q.x+2.43*bank+1.36*hills+t);
    float pulse=bell((q.x-0.24*hills-0.41*sin(u_theta*u_osc))*2.63);
    vec3 ink=dye(gel(u_pal[1]),gel(u_pal[2]),0.59+0.52*sin(2.66*relief-1.74*q.x+0.57*m.x));
    vec3 enamel=mix(ink,gel(u_pal[3]),0.16+0.71*pulse);
    vec3 c=ink*u_p.w*(0.021+0.253*mix(0.52,profile,anti)*(0.28+0.72*side));
    c+=enamel*u_p.z*anti*((0.18+0.77*pulse)*line+0.076*bevel);
    c*=exp2(0.83*ripple+0.51*hills);
    c*=diffuseKey(fn);
    return u_pal[0]*0.44+balanceGel(c,ink,fn);
  }
`;
