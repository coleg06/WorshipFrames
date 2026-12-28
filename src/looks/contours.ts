// SPDX-License-Identifier: Apache-2.0
import { BROAD_SWEEP } from './sway.js';
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// A relief seen at a shallow angle. Light catches the upper edge of each
// terrace. Integrate the edge over the pixel footprint at grazing angles.
export const CONTOURS = RADIANCE + BROAD_SWEEP + glsl`
  // Integral of a repeating ramp. Integrating either side of an
  // isoline avoids a one-pixel stair where a terrace wraps to zero.
  float terraceSum(float v) {
    float r=fract(v);
    return 0.5*(floor(v)+r*r);
  }
  vec4 terrain(vec2 q,vec2 m,float t,float motion){
    float ripple=brush(q*vec2(1.45,2.66)+u_seed.wx+0.37*m);
    float hills=brush(q*vec2(1.95,1.71)+u_seed.yz+0.53*ripple-0.43*m);
    float bank=0.24*sin(2.39*q.x+t+u_seed.x+0.62*hills);
    bank=windBend(bank,0.24*sin(2.39*q.x+u_seed.x+0.62*hills),motion);
    float relief=q.y+bank+u_p.y*(0.38*ripple+0.27*hills);
    return vec4(relief,bank,ripple,hills);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float turns=broadTurns(),motion=flexChange(turns);
    float t=u_theta*turns;
    vec2 q=turn(-0.38)*p+0.09*windBend(orbit(t+u_seed.z),orbit(u_seed.z),motion);
    vec2 m=u_p.y*windBend(orbit(t+u_seed.y),orbit(u_seed.y),motion);
    vec4 field=terrain(q,m,t,motion);
    float relief=field.x,bank=field.y,ripple=field.z,hills=field.w;
    float count=(0.91+0.73*u_complexity)*u_p.x;
    float h=relief*count;
    // A round footprint keeps the line thickness constant as the
    // contours turn. Use a centred gradient at the actual pixel.
    float px=(1.0+0.91*u_cameraSafe)/min(u_resolution.y,u_outputRes.y);
    vec2 stepQ=vec2(max(0.00071,0.57*px),0.0);
    vec2 rise=vec2(
      terrain(q+stepQ,m,t,motion).x-terrain(q-stepQ,m,t,motion).x,
      terrain(q+stepQ.yx,m,t,motion).x-terrain(q-stepQ.yx,m,t,motion).x
    );
    float width=max(0.00071,length(rise)*count*px/(2.0*stepQ.x));
    float span=0.54*width+0.0043;
    float z=(terraceSum(h+span)-terraceSum(h-span))/(2.0*span);
    // A narrow moving glint still covers a full display pixel in
    // the compressed part of a terrace, including small previews.
    float w=sqrt(0.018*0.018+0.48*width*width);
    float d=fract(h-0.34)-0.5;
    float line=bell(d/w)*0.018/w;
    float anti=1.0-smoothstep(0.19,0.81,width);
    float slope=fract(h-0.21)-0.5;
    float breadth=sqrt(0.181*0.181+0.18*width*width);
    float bevel=bell(slope/breadth)*0.181/breadth;
    float profile=0.29+0.56*z+0.12*bevel;
    float wall=3.4*q.x+2.43*bank+1.36*hills;
    float side=0.52+0.48*windBend(sin(wall+t),sin(wall),min(0.0,motion));
    // The slit crosses the relief four times per 20 s take. Only
    // shorten its reach if the loop cannot fit those full sweeps.
    float reach=u_loopSec*u_speed/(5.0*max(1.0,u_osc));
    float trace=sin(u_theta*u_osc)*min(reach,1.0);
    float pulse=bell((q.x-0.24*hills-0.41*trace)*2.63);
    vec3 ink=dye(gel(u_pal[1]),gel(u_pal[2]),0.59+0.52*sin(2.66*relief-1.74*q.x+0.57*m.x));
    vec3 enamel=mix(ink,gel(u_pal[3]),0.16+0.71*pulse);
    vec3 c=ink*u_p.w*(0.021+0.253*mix(0.52,profile,anti)*(0.28+0.72*side));
    // Raised lacquer catches the slit source on one side and
    // casts a soft contact shadow on the lower terrace.
    float shadow=bell((fract(h-0.391)-0.5)/(0.063+0.39*width));
    float reflection=bell((fract(h-0.289)-0.5)/(0.049+0.31*width));
    float finish=grainField(vec2(q.x+0.37*ripple,relief),197.0);
    c*=1.0-0.43*shadow*anti;
    vec3 lustre=mix(enamel,vec3(1),0.21*pulse*side);
    c+=lustre*u_p.z*anti*((0.19+0.96*pulse)*line+0.051*bevel+0.079*reflection*side);
    c*=exp2(0.133*finish);
    c*=exp2(0.83*ripple+0.51*hills);
    c*=diffuseKey(fn);
    return u_pal[0]*0.44+balanceGel(c,ink,fn);
  }
`;
