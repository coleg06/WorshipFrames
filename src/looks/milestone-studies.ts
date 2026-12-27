// SPDX-License-Identifier: Apache-2.0
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { LENS } from './lens.js';
import { glsl } from './shared.js';

export const BEAM_MATRIX = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float haze=billow(p*vec2(3.31,4.46)+u_seed.xy+0.41*orbit(t));
    float beamHeight=p.y+0.346;
    float ripple=brush(p*vec2(18.73,182.76)+u_seed.zy+0.53*orbit(t));
    float floorMask=1.0-smoothstep(-0.007,0.003,beamHeight);
    float y=abs(beamHeight)+floorMask*0.032*ripple;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),core=gel(u_pal[3]);
    vec3 c=a*0.011+b*0.043*bell(y*5.33);
    vec3 emitters=vec3(0);
    for(int i=0;i<12;i++){
      float k=float(i);
      float side=mod(k,2.0)*2.0-1.0;
      float z=floor(k*0.5);
      float axis=u_p.y*sin(t+side*0.53+0.39*z+u_seed.y);
      float x=p.x-side*(0.117+z*u_p.x);
      float angle=side*(0.89-z*0.219)+axis;
      float h=x+angle*y;
      float width=u_p.z+0.054*y;
      float d=h/max(0.003,width);
      float intensity=(0.69+0.29*cos(2.0*t+z*1.13))*smoothstep(z-1.0,z,2.14+2.91*u_complexity);
      float beam=(bell(d)+0.29*bell(0.43*d))*exp(-2.67*y)*intensity;
      float lamp=spot(vec2(x,y)*28.7);
      vec3 tint=mix(a,b,0.51+0.47*sin(t+0.31*z+1.33*side));
      c+=tint*(0.32*beam+0.74*lamp)*exp2((0.44+u_p.w*7.11)*haze);
      emitters+=core*spot(vec2(x,y)/(u_p.z*0.61+opticalPixel()))*intensity;
    }
    c*=1.0-floorMask*(0.63-0.19*ripple);
    c+=stars(p+0.064*orbit(t),21.4,3.9,t,0.41,0.39,core);
    return u_pal[0]+exposeLight(c,fn)+emitters*1.41;
  }
`;

export const LED_RAILS = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float aa=opticalPixel();
    float pitch=(1.71+1.29*u_complexity)*u_p.y;
    float x=p.x*pitch;
    float id=floor(x);
    float u=fract(x)-0.5;
    float led=1.0-smoothstep(0.5-0.5*u_p.w-aa*pitch,0.5-0.5*u_p.w+aa*pitch,abs(u));
    float a=0.37*id+t+u_seed.z;
    float wave=0.58*sin(a)+0.31*cos(1.74*id-2.0*t);
    float r=abs(p.y+u_p.z*wave);
    float span=u_p.x*(0.19+0.24*wave+0.086*cos(0.17*id-t));
    float glow=bell((r-span)*16.7);
    float y=abs(fract(p.y*pitch*3.2)-0.5);
    float segment=1.0-smoothstep(0.31,0.47,y);
    segment=mix(segment,0.76,smoothstep(0.18,0.81,aa*pitch*3.2));
    vec3 ink=gel(u_pal[1]),blue=gel(u_pal[2]),hot=gel(u_pal[3]);
    vec3 tint=mix(ink,blue,0.5+0.48*sin(0.11*id+t));
    float activeLamp=1.0-smoothstep(span-aa,span+aa,r);
    vec3 c=ink*0.013+tint*0.056*glow;
    c+=tint*led*segment*(0.048+0.38*glow)*activeLamp;
    c+=hot*bell((r-span)/(0.00241+aa))*led*0.46;
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const CORNERS = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float field=billow(2.31*p+u_seed.xy+0.52*orbit(t));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 c=mix(a,b,0.51+0.39*field)*(0.011+0.047*u_p.w);
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 center=vec2(mod(k,2.0),floor(k*0.5));
      float angle=1.73*k+u_seed.x+t;
      vec2 q=fn-center+u_p.y*vec2(sin(angle),cos(angle));
      q+=u_p.w*0.146*field;
      vec2 d=turn(0.83+0.46*sin(t+k))*q*vec2(1.0,u_p.z)/u_p.x;
      float spread=spot(d*0.67);
      float lamp=spot(d*vec2(0.94,1.36));
      vec3 tint=mix(a,b,0.5+0.49*cos(1.62*k));
      c+=tint*(0.14*spread+0.38*lamp);
      c+=pearl*spot(d*1.91)*u_p.w*0.71;
    }
    c*=exp2(0.64*field+0.086*grainField(p,322.1));
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const AURORA_BRAID = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 c=velvet(p,fn,1.26,0.61);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),light=gel(u_pal[3]);
    float count=8.0+floor(11.0*u_complexity);
    float aa=opticalPixel();
    for(int i=0;i<19;i++){
      float k=float(i);
      if(k>=count)break;
      float z=k/count;
      float phase=p.x*u_p.y+t+0.73*z+u_seed.z;
      float h=u_p.x*(sin(phase)+0.36*cos(2.83*p.x-t+4.61*z));
      float d=p.y-h+0.17*(z-0.5);
      float key=bell((p.x-0.62*sin(3.4*z-t))*4.21);
      float thread=bell(d/(0.00134+aa))*0.003/(0.003+aa);
      vec3 silk=mix(a,b,z);
      c+=silk*(0.026*bell(d/u_p.z)+thread*0.16);
      c+=light*thread*key*u_p.w*0.27;
    }
    c+=stars(p+0.041*orbit(t),21.41,8.69,t,0.41,0.67,light);
    return exposeLight(c,fn);
  }
`;
