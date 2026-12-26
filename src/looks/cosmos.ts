// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Diffraction-limited points with coloured halos. The footprint expands
// with the pixel but projected light stays finite on video walls.
export const STAR_LAYER = glsl`
  vec3 stars(vec2 p, float pitch, float seed, float t, float density, float flux, vec3 tint) {
    vec2 grid=p*pitch+u_seed.zy+seed;
    vec2 cell=floor(grid);
    vec2 h=hash22(cell+u_seed.wz);
    vec2 d=(fract(grid)-0.5-0.74*(hash22(cell.yx+seed)-0.5))/pitch;
    float f=pow(h.y,6.0);
    float eta=0.00054+f*0.00144;
    float px=0.68/u_resolution.y;
    float size=sqrt(eta*eta+px*px);
    float point=spot(d/size)*eta/size;
    float halo=spot(d/(0.0035+0.0045*f))*0.108;
    float peak=0.8+0.2*sin(t+h.y*TAU);
    float alive=smoothstep(0.965,1.025,h.x+density);
    return tint*flux*(point*2.4+halo)*(0.11+1.84*f)*alive*peak
           *(1.0-smoothstep(0.095,0.13,length(d)*pitch));
  }
  float starburst(vec2 p, float radius,float angle){
    vec2 q=turn(angle)*p/radius;
    float aa=0.58/(u_resolution.y*radius);
    float w=0.005+aa;
    float r=length(q);
    float rays=bell(q.x/w)*exp(-abs(q.y)*4.0)+bell(q.y/w)*exp(-abs(q.x)*6.0);
    vec2 s=turn(PI*0.25)*q;
    rays+=0.42*(bell(s.x/w)+bell(s.y/w))*exp(-r*9.0);
    return 3.2*bell(r/(0.023+aa))+0.34*exp(-r*9.0)+0.05*exp(-r*2.2)
           +rays*1.35*0.009/(w+0.002);
  }
`;

export const STARS = RADIANCE + STAR_LAYER;
