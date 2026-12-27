// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARS } from './cosmos.js';

export const FILIGREE = STARS + glsl`
  float fitWidth(){return mix(0.59,1.0,smoothstep(0.54,1.42,u_resolution.x/u_resolution.y));}
  vec3 litSilk(vec2 p,float strength){
    float t=TAU*drift();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    vec2 q=turn(-0.46)*p;
    float back=stream(q*vec2(1.8,3.54)+u_seed.xy,vec2(1.52,0.41),drift()+0.13);
    float wave=q.x+0.11*back+0.15*sin(3.27*q.y+t);
    float light=bell((wave+0.48)*4.16)+0.57*bell((wave-0.61)*6.51);
    vec3 c=u_pal[0]+a*(0.018+0.107*light)*strength;
    c+=b*0.137*spot((q-vec2(0.56,0.21))*vec2(1.74,3.98));
    c*=exp2(2.19*back);
    c+=stars(p+0.051*orbit(t),18.6,2.53,t,0.17+0.44*u_complexity,0.56,u_pal[3]);
    return c;
  }
  float wire(float d,float w,float aa){
    return (1.0-smoothstep(w-aa,w+aa,abs(d)))*min(1.0,w/aa);
  }
  vec3 burnish(vec3 c,vec2 fn){
    c*=diffuseKey(fn);
    float y=luma709(c);
    float knee=0.144;
    return c*(1.0+0.085*y/knee)/sqrt(1.0+(y*y)/(knee*knee));
  }
`;
