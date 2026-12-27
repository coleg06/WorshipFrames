// SPDX-License-Identifier: Apache-2.0
import { LENS } from './lens.js';
import { glsl } from './shared.js';

const FESTIVE = LENS + glsl`
  vec3 celebrate(vec3 color,vec2 fn){
    vec3 c=color*diffuseKey(fn);
    float knee=0.139;
    float y=luma709(c)/knee;
    return c*(1.0+0.097*y)/sqrt(1.0+y*y);
  }
`;

// A gilded, folded fan. The pleated face and embossed ridge on each
// blade share the same projected width as the fan slowly opens.
export const CROWN = FESTIVE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=p-vec2(0.091*sin(t+u_seed.x),-0.77);
    float a=atan(q.x,q.y),r=length(q);
    vec3 aColor=gel(u_pal[1]),bColor=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=velvet(p,fn,u_p.x,0.86);
    c+=gold*0.046*bell((r-0.41)*3.6);
    for(int i=0;i<4;i++){
      float k=3.0-float(i);
      float phase=1.417*k+t;
      float open=0.09*sin(phase+u_seed.z);
      float twist=a+open+0.22*sin(2.1*r+phase)*u_p.z;
      float count=(12.0+8.0*k)*(0.68+0.6*u_complexity);
      float f=twist*count;
      float z=fract(f);
      float pleat=0.39+0.56*z;
      float crest=0.313+0.153*k+0.31*abs(a)+u_p.x*0.134*cos(3.81*a+phase);
      float y=r-crest-0.096*cos(6.27*twist+1.63*k);
      float aa=0.87/u_resolution.y;
      float w=0.007+0.013*k*u_p.y;
      float cover=1.0-smoothstep(-w,aa,y);
      float fold=exp(-abs(y)*6.71);
      float trim=bell(y/(aa+0.0037*u_p.y));
      float key=bell((twist-0.68*sin(phase))*4.12);
      float band=bell((z-0.83)/(0.028+0.31*fwidth(f)));
      float focus=1.0-smoothstep(0.22,0.84,fwidth(f));
      vec3 silk=dye(aColor,bColor,0.49+0.52*cos(4.46*twist-2.74*k));
      vec3 layer=silk*(0.054+0.33*fold+0.21*key)*mix(0.64,pleat,focus);
      layer+=gold*key*fold*band*focus*0.29*u_p.w;
      layer+=silk*band*focus*0.086;
      c=mix(c,layer+0.12*c,cover);
      c+=gold*trim*(0.23+1.03*key)*u_p.w;
      c+=gold*0.057*fold*key;
    }
    c+=stars(p+0.041*orbit(t),15.2,4.1,t,0.43,0.81,gold);
    return celebrate(c,fn);
  }
`;
