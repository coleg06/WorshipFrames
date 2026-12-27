// SPDX-License-Identifier: Apache-2.0
import { LIGHT_RESPONSE, RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

export const VELVET_AURORA = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 v=turn(-0.316+0.063*cos(t+u_seed.y))*p;
    float mist=billow(v*vec2(2.39,6.41)+u_seed.xw+0.41*orbit(t));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=a*(0.021+0.053*exp2(1.81*mist));
    for(int i=0;i<6;i++){
      float k=float(i);
      float phi=v.x*3.41+0.63*k+t+u_seed.z;
      float y=v.y+0.391-0.147*k+1.91*u_p.x*sin(phi);
      y+=u_p.z*(sin(2.8*v.x-2.0*t+0.71*k)+mist);
      float d=y/(0.061+1.94*u_p.y);
      float key=0.37+0.53*bell((v.x+0.51*cos(t+2.61*k))*2.61);
      float sheen=bell((d-0.26)*5.21);
      vec3 tint=mix(a,b,k*0.2);
      c=mix(c,tint*(0.041+0.26*key)*exp2(0.71*mist),bell(d)*0.78);
      c+=lamp*sheen*key*0.114*u_p.w;
    }
    return u_pal[0]+exposeLight(c*(0.61+0.61*u_p.w),fn);
  }
`;
