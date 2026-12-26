// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Backtrace rising particles through a crosswind. The vertical coordinate
// measures flight time, so the particles slow as they leave the hot plume.
// Each depth has its own drag and focus. Replace a cloud of particles
// only at zero opacity and zero slope, including across the loop seam.
export const CINDERS = glsl`
  vec3 ash(vec2 p,float px,float density,float wind,float size,float tail) {
    if(p.y<=0.0) return vec3(0);
    float h=p.y;
    float turns=max(1.0,u_wind);
    float span=u_speed*u_loopSec/(20.0*turns);
    float phase=u_phase*turns;
    vec3 heat=vec3(0);
    float time=lightPhase();
    float amplitude=min(1.0,span);
    float gust=swingAt(u_seed.z*0.071,time,amplitude);
    for(int i=0;i<3;i++) {
      float k=float(i);
      vec2 pitch=vec2(7.11+4.379*k,3.67+1.189*k);
      float swing=7.33*h+3.47*k;
      float delta=wind*h*(0.911+0.313*gust-0.309*k);
      delta+=(0.011+0.09*wind)*sin(swing+0.533*gust);
      vec2 pos=vec2(p.x-delta,h+0.681*h*h)*pitch;
      float flight=(7.89-1.19*k)*span*pitch.y;
      vec2 lead=fract(vec2(0.179,0.679)+0.259*k);
      vec2 age=fract(lead+phase)-lead;
      vec2 batch=mod(floor(lead+phase),turns);
      float blend=0.5-0.5*cos(TAU*(phase+lead.x));
      for(int j=0;j<2;j++) {
        vec2 grid=pos-vec2(0.0,flight*age[j])+u_seed.xy
                 +vec2(31.73*k+float(j)*14.73,79.111*batch[j]);
        vec2 tile=floor(grid);
        vec2 rng=hash22(tile.yx+u_seed.wy);
        vec2 rand=hash22(tile+u_seed.xz);
        vec2 uv=fract(grid)-0.5;
        // Reserve room in the cell for the longest glowing tails.
        float extent=smoothstep(1.13,2.47,size*tail);
        vec2 jitter=mix(vec2(0.637),vec2(0.533,0.381),extent);
        vec2 v=(uv-jitter*(rand-0.5))/pitch;
        float tumble=0.519*sin(rng.y*17.3+tile.y+1.137*gust+21.7*h);
        float drift=rand.x+0.671*gust;
        v.x-=(0.081+0.213*k)*sin(drift+h*13.13+tile.y)/pitch.x*0.143;
        v=turn(0.47*tumble+0.437*(rand.x-0.5)*extent)*v;
        // A glowing sliver tumbles. Convolve it with the shutter and
        // pixel footprint without changing its energy in the distance.
        float rad=size*(0.00139+0.00117*rng.y)*(1.0-0.247*k);
        // The head is compact. Its cooling trail follows the
        // upward flight from below, with a different drag per shard.
        float drag=0.611+0.719*rng.x;
        float stretch=tail*drag*(1.73+2.17*abs(tumble));
        float vertical=rad*(1.37+stretch*inversesqrt(max(1.0,size)));
        float leading=smoothstep(-rad,1.29*rad,v.y);
        vertical*=1.0-0.417*leading*tail;
        float defocus=(1.23-k)*0.00351*(0.437+rand.y);
        vec2 widths=vec2(rad,vertical);
        vec2 blur=sqrt(widths*widths+defocus*defocus+0.393*px*px);
        float point=spot(v/blur)*rad*vertical/(blur.x*blur.y);
        float skirt=spot(v/(blur*2.37))*rad*vertical/(blur.x*blur.y);
        float mask=1.0-smoothstep(0.413,0.499,max(abs(uv.x),abs(uv.y)));
        float count=density*(0.619+0.791*u_complexity);
        float birth=smoothstep(0.0,0.139,count-rng.x);
        float fuel=exp(-h*(2.37+3.71*rand.y));
        float glow=birth*fuel*mask*(0.139+3.51*rng.y*rng.y);
        float flicker=0.71+0.551*tumble;
        float weight=j==0?blend:1.0-blend;
        vec3 tint=mix(vec3(1.0,0.061,0.003),vec3(1.0,0.529,0.109),fuel);
        heat+=tint*(point+0.123*skirt)*weight*glow*flicker;
      }
    }
    return heat*smoothstep(0.0,0.047,p.y);
  }
`;
