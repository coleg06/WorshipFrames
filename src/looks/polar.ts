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

const POLAR = AURORA + glsl`
  vec3 polarNight(vec2 fn,bool pines){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=0.85/u_resolution.y;
    vec2 wind=reach()*orbit(t);
    vec3 low=gel(u_pal[1]), high=gel(u_pal[2]),ice=gel(u_pal[3]);
    vec3 c=u_pal[0]*0.69+high*0.008+low*(0.014+0.038*bell((p.y+0.18)*5.6));
    float dust=0.0;
    for(int i=0;i<3;i++){
      float k=float(i);
      float pitch=12.0+13.0*k;
      vec2 q=(p+0.009*wind)*pitch+u_seed.xy;
      vec2 h=hash22(floor(q)+k);
      float r=0.00068+0.54*aa;
      vec2 d=(fract(q)-0.16-h*0.68)/pitch;
      dust+=(spot(d/r)+0.073*spot(d/(4.1*r)))*pow(hash12(floor(q)+k+17.13),14.0)*0.00094/r;
    }
    float starLight=pines?0.61:u_p.w;
    vec2 sky=turn(pines?0.16:-0.21)*p;
    vec3 aurora=curtains(sky,pines?u_p.z:8.0,u_p.x,pines?0.59:0.41,pines?u_p.w:u_p.z,t);
    c+=balanceGel(aurora,low,fn);
    c+=ice*(1.6*dust*starLight);
    for(int i=0;i<4;i++){
      float k=float(i);
      float x=p.x+0.009*k*wind.x;
      float terrain=ridge((pines?2.6:u_p.y)*x,11.4+k);
      float y=-0.22-0.069*k;
      if(pines)y+=u_p.y-0.26+0.08*terrain+0.31*smoothstep(0.13,0.64,abs(fn.x-0.5));
      else y+=0.39*terrain+0.11*abs(sin(3.0*x+2.3*k));
      float d=p.y-y;
      float shape=1.0-smoothstep(-aa,aa,d);
      vec3 face=low*0.013+high*0.009;
      if(pines){
        float pitch=74.0-20.6*k;
        float fir=forest(vec2(x,d),pitch,11.5+k,aa);
        float pine=forest(vec2(x,d),pitch*1.76,4.3+k,aa);
        shape=max(shape,max(fir,pine));
        face+=ice*(0.014+0.02*brush(vec2(x*61.0,k+7.5)));
      }else{
        vec2 crag=vec2(x-0.46*d+0.006*brush(p*93.0),p.y);
        float rock=billow(crag*vec2(28.4,7.4)+u_seed.zw+k);
        float snow=smoothstep(-0.095,0.04,d+terrain*0.068+0.11*rock);
        face+=mix(low,ice,0.7)*snow*max(0.0,0.051+0.124*rock);
      }
      c=mix(c,max(vec3(0),face)*exp(-1.1*k)+u_pal[0]*0.18,shape);
    }
    return c;
  }
`;
export const AURORA_OVER_PEAKS = POLAR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return polarNight(fn,false);}
`;
export const NORTHERN_PINES_AURORA = POLAR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return polarNight(fn,true);}
`;
export const BOREAL_VEIL = POLAR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=turn(-0.29)*framePoint(fn);
    p.y-=0.087;
    vec3 sky=curtains(p,10.0,u_p.x,u_p.y*1.9,u_p.z,TAU*drift());
    vec3 c=gel(u_pal[2])*(0.016+0.030*bell((p.y+0.23)*4.2))+u_pal[0];
    return balanceGel(c+sky*0.89,gel(u_pal[1]),fn)*u_p.w;
  }
`;
