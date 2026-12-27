// SPDX-License-Identifier: Apache-2.0
import { LENS } from './lens.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

export const CINEMATIC_HALOS = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift()+u_seed.z;
    vec2 center=vec2(0.48*sin(t),0.213+0.093*cos(t));
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=velvet(p,fn,1.16,1.31);
    vec2 source=p-center;
    float aa=opticalPixel();
    c+=warm*0.46*exp(-length(source)*11.47);
    c+=cool*0.118*bell(source.y*37.3)*bell(source.x*1.31);
    for(int i=0;i<8;i++){
      float k=float(i);
      float h=hash12(vec2(k,u_seed.w));
      vec2 q=p-center*(0.93-(1.3+1.41*u_p.y)*k/7.0);
      q.y*=0.67+0.36*h;
      float r=(0.053+0.34*h*h)*(0.73+0.71*u_p.x);
      float d=length(q)-r;
      float w=0.00136+0.052*u_p.w*h+aa;
      float split=0.017*u_p.z;
      float arc=0.28+0.48*bell((q.y+0.66*h*r)/max(0.01,r*0.47));
      vec3 ring=cool*bell((d+split)/w)+warm*bell((d-split)/w);
      float gate=0.34+0.61*bell((k-4.2)*0.72);
      c+=ring*0.152*arc*gate;
      c+=mix(cool,warm,h)*0.042*pupil(q/r,fn-0.5,0.16+u_p.w*0.34)*gate;
    }
    c+=bulbs(p,fn,0.68+0.56*u_p.x,0.41,0.39,0.27,0.61,false)*0.36;
    c+=stars(p+0.043*orbit(t),19.41,7.52,t,0.17+0.48*u_complexity,0.48,lamp);
    return u_pal[0]+exposeLight(c,fn)+lamp*starburst(source,0.142,0.0)*0.61;
  }
`;

export const FLARE_HORIZON = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    // Keep the lamp in shot on tall screens. Its halo covers a
    // larger share of the picture as the horizontal field narrows.
    float aspect=u_resolution.x/u_resolution.y;
    float span=min(0.59,0.37*aspect);
    float aperture=mix(0.85,1.0,smoothstep(0.59,1.56,aspect));
    vec2 q=p-vec2(span*sin(t+u_seed.w),0.43*u_p.x-0.309);
    vec3 warm=gel(u_pal[1]),ember=gel(u_pal[2]),core=gel(u_pal[3]);
    float clouds=stream(p*vec2(2.81,7.41)+u_seed.xy,vec2(1.22,0.34),drift()+0.16);
    float fog=exp2(1.74*clouds);
    float blade=bell(q.y/(0.00129+opticalPixel()));
    float lengthX=bell(q.x/(0.19+1.27*u_p.y));
    float source=exp(-length(q)*10.26);
    float after=exp(-abs(q.y)*(14.43-8.11*u_p.w));
    vec3 c=warm*(0.026+0.19*after)*fog;
    c+=ember*(0.71*source+0.16*lengthX*bell(q.y*47.46));
    c+=core*(0.41*blade*lengthX+0.35*source);
    c+=bulbs(p,fn,0.83,0.36,0.42,0.14,0.83,true)*0.61*after;
    c+=stars(p+vec2(0.041*sin(t),0.193*cos(t)*u_p.z),19.1,2.4,t,0.31+0.56*u_complexity,0.91,core);
    return u_pal[0]+aperture*exposeLight(c,fn)+core*starburst(q,0.23,0.0)*0.71;
  }
`;
