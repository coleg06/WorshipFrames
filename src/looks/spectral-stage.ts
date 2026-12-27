// SPDX-License-Identifier: Apache-2.0
import { GLASS } from './glass.js';
import { LENS } from './lens.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

const STRAND = LENS + LIGHT_RESPONSE + glsl`
  float traceWire(float d,float w){
    float aa=0.67*opticalPixel();
    return (1.0-smoothstep(w-aa,w+aa,abs(d)))*min(1.0,1.61*w/aa);
  }
  vec3 fibre(vec3 tint,float distanceToEdge,float width,float key){
    float edge=traceWire(distanceToEdge,width);
    float halo=exp(-abs(distanceToEdge)/(0.014+width));
    float core=traceWire(distanceToEdge+0.28*width,0.24*width);
    return tint*(0.16*halo+0.53*edge)*(0.24+0.76*key)+gel(u_pal[3])*key*core*0.71;
  }
`;

export const SONIC_RIBBON = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 c=velvet(p,fn,0.76,0.63);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    float count=7.0+floor(u_complexity*13.0);
    for(int i=0;i<20;i++){
      float k=float(i);
      if(k>=count)break;
      float z=k/(count-1.0);
      float phase=u_p.y*p.x+t+0.91*z+u_seed.z;
      float swell=0.26+0.74*bell((p.x+0.42*cos(t+u_seed.w))*2.23);
      float y=u_p.x*(sin(phase)+0.31*sin(1.91*u_p.y*p.x+2.0*t+1.39*z+u_seed.y))*swell;
      float thickness=u_p.z*(0.32+0.84*cos(1.73*p.x-t+u_seed.x));
      float d=p.y-y-thickness*(z-0.5)*3.24;
      float shine=bell((p.x-0.44*sin(t+z))*3.64);
      vec3 tint=mix(a,b,z);
      float thread=traceWire(d,0.00168*u_p.w);
      c+=tint*(0.019*bell(d*38.42)+0.31*thread);
      c+=gel(u_pal[3])*shine*thread*(0.043+0.09*z);
    }
    return exposeLight(c,fn);
  }
`;

export const PRISM_CURTAIN = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float x=p.x+u_p.z*p.y+u_p.y*sin(t+3.91*p.y+2.46*p.x+u_seed.w);
    float grid=x/u_p.x;
    float k=floor(grid);
    float u=fract(grid)-0.5;
    float tilt=0.37*sin(t+0.62*k+u_seed.x);
    float edge=abs(u)-0.429;
    float arc=sin(u*2.46+tilt);
    vec2 ray=p+vec2(0.24*arc,0.14*cos(2.61*u)+tilt*0.56);
    vec3 glass=splitRay(ray,0.041*vec2(arc,-0.17));
    float lampLight=bell((p.y+0.39*cos(t+0.21*k))*3.61);
    vec3 c=glass*(0.56+0.42*lampLight);
    c+=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.44*arc)*(0.041+0.067*lampLight);
    float strand=bell(edge*u_p.x/u_p.w);
    c+=gel(u_pal[3])*strand*(0.014+0.27*lampLight);
    c*=1.0+u_complexity*0.131*brush(vec2(x*173.0,p.y*9.3)+u_seed.zx);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

export const DUAL_HORIZON = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 c=velvet(p,fn,1.37,0.82);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    for(int i=0;i<10;i++){
      float k=float(i);
      float side=mod(k,2.0)*2.0-1.0;
      float z=floor(k*0.5);
      float wave=cos(t+3.41*p.x+u_seed.z+z*0.21*side);
      float h=side*p.y-u_p.x-z*u_p.w-u_p.y*wave;
      float width=u_p.z*(1.21+0.42*sin(t+2.31*p.x+k));
      float light=bell((p.x+side*0.67*cos(t+0.51*z))*3.11);
      float layer=smoothstep(z-1.0,z,0.91+3.12*u_complexity);
      vec3 tint=mix(a,b,0.5+side*(0.44-0.181*z));
      c+=fibre(tint,h,width,light)*layer*0.53;
      c+=tint*bell((h-0.061)*16.1)*layer*0.057;
    }
    return exposeLight(c,fn);
  }
`;

export const SILK_HALO = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(0.39+0.123*sin(t+u_seed.x))*(p-vec2(u_p.w,0.049));
    vec3 c=velvet(p,fn,0.89,0.76);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),gold=gel(u_pal[3]);
    for(int i=0;i<8;i++){
      float k=float(i),z=k/7.0;
      vec2 v=turn(0.47*z)*q*vec2(1.0,u_p.y);
      float angle=atan(v.y,v.x+0.00001);
      float pulse=sin(2.0*angle+t+1.16*k+u_seed.y);
      float radius=u_p.x*(0.61+0.31*k+0.096*pulse);
      float d=length(v)-radius;
      float w=u_p.z*(0.47+0.31*pulse);
      float silk=bell(d/w);
      float rim=traceWire(d-0.46*w,0.00168);
      float gloss=0.47+0.46*cos(angle+t-0.69*k);
      float gain=smoothstep(k-1.0,k,2.03+5.01*u_complexity);
      c+=gain*(mix(a,b,z)*silk*(0.11+0.21*gloss)+gold*rim*gloss*0.24);
    }
    return exposeLight(c,fn);
  }
`;

export const PRISM_DAWN = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float aa=opticalPixel();
    float y=p.y-u_p.y;
    float ripple=brush(p*vec2(13.2,137.1)+u_seed.zw+0.74*orbit(t));
    float water=1.0-smoothstep(-aa,aa,y);
    vec2 q=vec2(p.x-0.067*cos(t+u_seed.z),abs(y));
    q+=water*vec2(0.049,0.027)*ripple;
    float r=length(q);
    float arc=r-u_p.x-0.034*sin(t+u_seed.w);
    float angle=atan(q.y,q.x+0.0001);
    float sky=0.43+0.47*billow(p*vec2(2.4,5.73)+u_seed.yw+0.38*orbit(t));
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),day=gel(u_pal[3]);
    vec3 tint=mix(left,right,0.49+0.47*cos(angle*2.0+t));
    float shaft=bell(sin(angle*(14.0+floor(u_complexity*13.0))+t)*2.4);
    vec3 c=tint*(0.038+0.17*exp(-r*3.74))*(0.54+0.84*sky);
    c+=tint*shaft*0.13*exp(-abs(arc)*6.17);
    c+=fibre(left,arc+u_p.z,0.0087,0.67);
    c+=fibre(right,arc-u_p.z,0.0074,0.64);
    c+=day*0.49*bell(arc*64.7);
    c*=mix(1.0,u_p.w*(0.64+0.27*ripple),water);
    c+=day*0.24*bell(y*81.41)*bell(q.x*2.83);
    return u_pal[0]+exposeLight(c,fn);
  }
`;
