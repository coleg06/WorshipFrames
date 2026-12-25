// SPDX-License-Identifier: Apache-2.0
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

// Off-frame light is projected through the curved edge of a lens. Spectral
// images move together but their focus and magnification differ slightly.
export const LIGHT_LEAK = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=(fn-0.5)*vec2(1.64,1.0);
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 r=turn(u_p.x)*p+0.076*m;
    vec3 blue=gel(u_pal[1]),red=gel(u_pal[2]),yellow=gel(u_pal[3]);
    float air=brush(p*1.8+u_seed.xy+0.26*m);
    vec3 c=u_pal[0]+blue*0.016*exp2(2.56*air);
    for(int i=0;i<2;i++){
      float side=i==0?1.0:-1.0;
      float a=t+2.38*float(i)+u_seed.z;
      float swing=sin(a);
      float sweep=0.55+0.45*cos(a);
      vec2 image=vec2(0.59+0.098*swing,0.17+0.117*cos(a+1.12));
      vec2 q=turn(0.59*swing-0.37)*(r*side-image);
      float bend=0.71*q.y*q.y+0.041*air+0.048*brush(q*4.61+u_seed.xz+0.47*m);
      q.x+=bend;
      float z=u_p.y*(0.81+0.33*cos(a-1.17));
      float split=u_p.z*(0.67+0.66*u_complexity);
      float nearImage=spot(vec2((q.x-0.091*split)/(0.163*z),q.y*2.98));
      float farImage=spot(vec2((q.x+0.162*split)/(0.091*z),(q.y+0.063)*3.26));
      float core=spot(vec2((q.x+0.025*split)/(0.099*z),(q.y-0.012)*5.64));
      float tail=spot(vec2((q.x-0.039)/(0.47*z),q.y*1.73));
      float streak=bell((q.x+0.126*split)/(0.019*z))*bell((q.y+0.19)*6.1);
      float rim=bell((length((q-vec2(-0.24,0.04))*vec2(1.0,0.56))-0.43)/(0.053*z));
      vec3 warm=i==0?red:blue;
      vec3 cold=i==0?blue:red;
      vec3 tint=mix(warm,cold,0.13+0.09*air);
      vec3 layer=warm*(0.87*nearImage+0.027*rim*tail)+cold*(0.43*farImage+0.15*streak);
      layer+=yellow*(1.1*core+0.011*nearImage)+tint*0.063*tail;
      layer+=cold*0.076*spot((q+vec2(0.21*split,0.34))*vec2(3.12,4.93));
      c+=layer*(0.46+0.71*sweep)*u_p.w;
    }
    // Flare from the opposite emulsion edge crosses the image at an angle.
    float veil=bell((r.y+0.43*r.x-0.053*air+0.084*sin(t))*3.92);
    c+=(blue*0.46+red*0.54)*0.053*veil;
    float noise=grainField(p,818.0);
    c*=1.0+0.138*u_complexity*noise;
    return exposeLight(balanceGel(c,mix(red,blue,0.5),fn),fn);
  }
`;
