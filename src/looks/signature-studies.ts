// SPDX-License-Identifier: Apache-2.0
import { TRACERY } from './tracery.js';
import { LIGHT_RESPONSE, RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

export const VELVET_AURORA = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 v=turn(-0.316+0.063*cos(t+u_seed.y))*p;
    float mist=billow(v*vec2(2.39,6.41)+u_seed.xw+0.41*orbit(t));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=a*(0.021+0.053*exp2(1.81*mist));
    for(int i=0;i<6;i++){
      float k=float(i);
      float phi=v.x*3.41+0.63*k+t+u_seed.z;
      float y=v.y+0.391-0.147*k+1.91*u_p.x*sin(phi);
      y+=u_p.z*(sin(2.8*v.x-2.0*t+0.71*k)+mist);
      float d=y/(0.061+1.94*u_p.y);
      float key=0.37+0.53*bell((v.x+0.51*cos(t+2.61*k))*2.61);
      float sheen=bell((d-0.26)*5.21);
      vec3 tint=mix(a,b,k*0.2);
      c=mix(c,tint*(0.041+0.26*key)*exp2(0.71*mist),bell(d)*0.78);
      c+=lamp*sheen*key*0.114*u_p.w;
    }
    return u_pal[0]+exposeLight(c*(0.61+0.61*u_p.w),fn);
  }
`;

export const SATIN = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(-u_p.x)*(p+0.041*orbit(t));
    float back=billow(q*vec2(2.71,4.31)+u_seed.zy+0.36*orbit(t));
    float sweep=0.81*sin(2.63*q.x+t+u_seed.y)+0.36*cos(4.19*q.x-t+3.1*q.y);
    float rise=q.y+u_p.y*(sweep+0.49*back);
    float z=rise/u_p.w;
    float v=0.5+0.5*cos(TAU*z);
    float key=bell((q.x+0.44*cos(t+2.41*q.y))*2.71);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 tint=dye(a,b,0.5+0.44*sin(3.71*rise+u_seed.w+0.51*sin(t)));
    float width=u_p.z/u_p.w;
    float fold=bell(sin(PI*(z-0.42))/(PI*width));
    float crest=bell(sin(PI*(z-0.59))/(0.53*PI*width));
    vec3 c=tint*(0.026+0.103*v+0.19*fold)*(0.63+0.61*key);
    c+=light*crest*(0.029+0.17*key)*exp2(0.79*back);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const CHEVRON_GLASS = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.176+0.051*sin(sgTime()))*p;
    q+=0.057*orbit(sgTime()+u_seed.y);
    float pitch=u_p.x*(1.21-0.49*u_complexity);
    float col=floor(q.x/pitch+0.5);
    float x=q.x-col*pitch;
    float z=(q.y+abs(x)*u_p.y)/pitch;
    float d=(0.5-abs(fract(z)-0.5))*pitch/sqrt(1.0+u_p.y*u_p.y);
    float edge=min(d,0.5*pitch-abs(x));
    float bead=length(vec2(x,(fract(z)-0.5)*pitch))-0.074*pitch;
    float tile=hash12(vec2(col,floor(z))+u_seed.wx)*12.71;
    float width=pitch*0.28*u_p.z;
    vec3 glass=sgGlass(q,min(edge,abs(bead)),width,tile+step(bead,0.0),0.67);
    float wash=bell((p.x-0.51*p.y+0.47*sin(sgTime()+u_seed.w))*2.87);
    vec3 c=sgAir(p)+(0.23+wash*u_p.w)*glass;
    return exposeLight(c,fn);
  }
`;
