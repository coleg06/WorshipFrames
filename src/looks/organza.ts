// SPDX-License-Identifier: Apache-2.0
import { LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';
import { TEXTILE } from './textile.js';

// Backlit veils of fine organza. One breeze pulls at a group of loose
// hems. A fold scatters most when it turns edge-on. The rest passes
// the light from the thinner fabric behind it.
export const ORGANZA = TEXTILE + LIGHT_THROW + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=(fn-0.5)*gateSpan();
    if(u_p.z>0.5) p.y=-p.y;
    float span=clothScale();
    float px=filmPixel();
    float t=lightPhase();
    float travel=lightThrow(1.17,1.49);
    float slide=breath(1.173,t,travel);
    float arc=breath(3.273,t,travel);
    float x=p.x/span;
    float pin=0.139+0.397*slide+0.119*sin(u_seed.y);
    float fan=2.19+1.17*u_complexity;
    float height=p.y+0.264;
    vec3 ink=gel(u_pal[1]),body=gel(u_pal[2]),silver=gel(u_pal[3]);
    float pool=spot(vec2(1.39*(x+0.59*arc),2.91*height));
    float mist=bell(3.73*(height-0.17*sin(2.31*x+0.73*arc)));
    float grain=brush(vec2(2.17*x,3.13*height)+u_seed.xw+0.173*vec2(slide,arc));
    float spine=0.141*sin(2.17*x+0.67*slide)+0.093*cos(2.79*x-0.53*arc);
    float ambient=0.019+0.047*mist+0.191*pool*(0.861+0.491*grain);
    vec3 c=mix(ink*ink,body,0.179+0.257*mist)*ambient;
    // The same backlight that outlines the gauze illuminates
    // a few long shafts in the soft air above the hem.
    float source=0.51*arc+0.123*slide;
    float shaft=x-source-0.673*height;
    float fanOut=0.447+0.419*smoothstep(-0.317,0.79,height);
    float streamers=billow(vec2(3.21*shaft/fanOut,1.49*height)+u_seed.zw+0.13*slide);
    float shafts=bell(shaft/fanOut)*exp2(1.317*streamers+0.719*grain);
    float screenLight=0.043*bell(height*4.717)+0.014*smoothstep(-0.09,0.219,height);
    c+=mix(body,silver,0.213)*shafts*screenLight;
    c+=body*0.027*bell(6.319*(height-spine));
    float sum=0.0;
    for(int i=0;i<7;i++){
      float k=float(i);
      float r=k-3.0;
      float lag=0.419*r;
      float lift=breath(2.71*x+lag+0.293*u_seed.x,t,travel);
      float bow=breath(4.917*x-0.49*r+0.17*u_seed.w,t*2.0,0.57*travel);
      float ripple=0.053*cos(5.71*x+0.177*r+0.479*bow);
      float fold=sin(fan*(x-pin)+0.391*lag+0.581*lift);
      float y=0.113*lift+ripple+0.039*bow;
      float ease=0.059+0.311*(1.0-fold);
      float width=u_p.x*(2.117+0.837*bow);
      float gap=0.089*r*(ease+0.131);
      float crease=height-y-gap;
      float angle=1.593*fold+0.239*r+0.171*bow;
      float face=cos(angle);
      float projected=width*length(vec2(face,0.183));
      float aa=max(0.871*px,0.817*fwidth(crease));
      float thread=0.00119+0.00111*abs(face)+0.00037*cos(lag*3.17);
      float focus=0.000479*(r-0.77)*(r-0.77);
      float edge=length(vec3(aa,thread,focus));
      float rim=bell(crease/edge)*thread/edge;
      float a=crease/max(projected,aa);
      float density=bell((a+0.353)*0.891);
      float coverage=smoothstep(-0.009-aa,aa,-crease);
      float transmission=0.137+0.441*abs(face);
      float flash=bell(4.19*(x+0.53*slide+0.071*r));
      float glint=bell(2.73*(face+0.173*arc));
      float light=0.269+1.17*flash+0.719*glint;
      vec2 st=vec2(0.0417*a+0.349*k,x+0.079*lift);
      float fp=max(length(dFdx(st)),length(dFdy(st)));
      if(abs(crease)>4.31*projected+4.0*aa) continue;
      float fibre=threadDetail(st*1.319,max(fp,px)*1.719,vec3(0,1,0),0.143);
      float silk=exp2(fibre*0.97);
      // The dense edge scatters light along the fibre. Resolve a
      // subtle weave in focus, and merge it into the veil beyond it.
      float detail=1.0-smoothstep(0.129,0.717,117.0*edge);
      vec2 threadPos=vec2(st.y*52.0+u_seed.x,crease*77.0+u_seed.y+4.73*k);
      float granular=exp2(brush(threadPos)*0.587*detail);
      float border=bell((crease+0.173*projected)/length(vec2(0.0097,aa)));
      float highlight=bell(2.731*(x+0.491*slide+0.217*r-0.479*fold));
      float scatter=density*coverage*transmission;
      float innerFold=density*bell((a+1.193)*3.179);
      float curve=bell((a+0.71-0.31*bow)*2.917);
      float facing=bell((face+0.591-0.27*slide)*3.737);
      float shine=1.027*rim*granular+0.491*innerFold+0.123*density;
      shine+=0.391*curve*(0.117+0.883*facing);
      float hue=0.073+0.857*(0.5+0.5*cos(1.17*r+2.133*fold));
      vec3 dyeColor=mix(ink*ink,body,hue);
      vec3 edgeColor=mix(body,silver,0.241+0.551*flash);
      c*=1.0-min(0.743,scatter*1.171+0.19*density*coverage);
      c+=dyeColor*scatter*light*silk*(0.179+0.793*u_p.y);
      c+=edgeColor*shine*light*silk*u_p.y*(0.417+0.197*hue);
      float hem=border*(0.009+0.071*highlight)*u_p.y;
      c+=edgeColor*hem*silk;
      sum+=light*(0.317*shine+0.537*rim)+hem;
    }
    return exposure(c,min(1.0,sum),fn);
  }
`;
