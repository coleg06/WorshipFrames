// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { TERRAIN } from './highlands.js';

// Sample thin emitting sheets at staggered distances. Separate the altitude
// of the green lower edge from the diffuse glow carried up each ray.
export const AURORA = TERRAIN + glsl`
  vec3 curtains(vec2 p,float folds,float height,float curl,float brightness,float t){
    vec2 wind=orbit(t)*reach();
    vec3 foot=gel(u_pal[1]),crown=gel(u_pal[2]);
    vec3 result=vec3(0);
    for(int layer=0;layer<3;layer++){
      float k=float(layer);
      float x=p.x*(1.0-0.24*p.y)+0.08*(k-1.0)*p.y;
      float u=x*folds*(0.33+0.14*u_complexity);
      vec2 q=vec2(u+0.12*wind.x,u_seed.x+4.624*k)+u_seed.yz;
      float bend=brush(q*0.57+0.21*wind);
      float wave=sin(3.61*x+1.72*k+0.42*sin(t)+0.16*u_seed.y);
      float base=-0.115+0.084*k+0.114*wave+curl*0.37*bend;
      base+=0.072*x*(k-1.0);
      float y=(p.y-base)/height;
      float broad=brush(q*1.53-0.35*wind);
      float thread=q.x+0.13*bend+0.11*broad;
      float fibres=brush(vec2(23.7*thread,5.0*k)+wind)+0.66*brush(vec2(51.7*thread,u_seed.y)-wind);
      float phase=sin(8.4*x+0.38*wave-k*3.72+t);
      float light=exp2(1.69*broad+0.57*fibres+0.72*phase);
      float rim=bell((y-0.012)/(0.061+0.039*k));
      float column=smoothstep(-0.089,0.12,y)*exp(-2.8*max(0.0,y));
      float scatter=bell((y+0.02)*2.56);
      vec3 air=mix(foot,crown,smoothstep(0.0,0.77,y));
      result+=air*(0.014*scatter+0.115*light*column);
      result+=mix(foot,u_pal[3],0.22)*(0.054*rim*light);
    }
    return result*brightness;
  }

`;

export const BOREAL_VEIL = AURORA + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=turn(-0.29)*framePoint(fn);
    p.y-=0.087;
    vec3 sky=curtains(p,10.0,u_p.x,u_p.y*1.9,u_p.z,TAU*drift());
    vec3 c=gel(u_pal[2])*(0.016+0.030*bell((p.y+0.23)*4.2))+u_pal[0];
    return balanceGel(c+sky*0.89,gel(u_pal[1]),fn)*u_p.w;
  }
`;
