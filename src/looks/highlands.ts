// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Heights and projected silhouettes in units of frame height. Each octave
// changes both the slope and the shape of the skyline. The camera travels
// farther against nearby ridges than against distant summits.
export const TERRAIN = RADIANCE + glsl`
  float ridge(float x, float layer) {
    vec2 q=vec2(x,layer*6.31)+u_seed.zy;
    float f=0.0, a=0.60;
    for(int k=0;k<7;k++){
      f+=a*(0.27-abs(brush(q)));
      a*=0.49+u_complexity*0.09;
      q=mat2(1.92,0.84,-0.84,1.92)*q+vec2(10.2,0.6);
    }
    return f;
  }

  // Fine boughs, irregular crowns and negative space between tree tops.
  float forest(vec2 p, float pitch, float seed, float aa) {
    vec2 q=p*pitch;
    float cell=floor(q.x);
    vec2 h=hash22(vec2(cell,seed)+u_seed.xy);
    float x=fract(q.x)-0.5+0.21*(h.x-0.5);
    float y=q.y/(1.15+2.62*h.y);
    float branch=0.5+0.5*sin((64.0+23.0*h.y)*y+seed+8.0*h.x-8.0*abs(x));
    float width=(0.23+0.245*branch)*(1.0-y)+0.061*brush(q*vec2(17.0,9.0))*smoothstep(0.0,0.29,1.0-y);
    float b=max(0.014,aa*pitch*0.56);
    return (1.0-smoothstep(width-b,width+b,abs(x)))*(1.0-smoothstep(0.92,1.0,y));
  }

  vec3 sunGlow(vec2 ray,vec3 light,float radius) {
    float d=length(ray);
    float w=0.0012+0.7/u_resolution.y;
    float disk=1.0-smoothstep(radius-w,radius+w,d);
    vec3 core=mix(light,vec3(peak3(light)),0.66);
    return 2.1*core*disk+light*(0.80*exp(-35.0*d)+0.032*bell(d*5.6));
  }
`;
