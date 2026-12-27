// SPDX-License-Identifier: Apache-2.0
import { GLASS } from './glass.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

export const GLASS_FINS = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 q=turn(-u_p.y)*p;
    vec2 normal=vec2(cos(u_p.y),sin(u_p.y));
    float plane=q.x/u_p.x+0.23*sin(t+u_seed.x);
    float id=floor(plane);
    float dx=fract(plane)-0.5;
    float tilt=t+id*0.52+u_seed.y;
    float yaw=0.31*cos(tilt);
    float center=0.056*sin(tilt);
    float halfSpan=0.089+sqrt(0.00031+yaw*yaw)+0.14*u_p.z;
    float side=dx-center;
    float front=abs(side)-halfSpan;
    float aa=0.78/(u_p.x*u_resolution.y);
    vec2 bend=normal*(0.51*side+0.73*yaw)*u_p.w;
    vec2 ray=p+0.094*orbit(tilt)*u_p.w;
    vec3 base=0.63*lamp(ray);
    vec3 color=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.47*cos(tilt+q.y*3.2));
    vec3 film=splitRay(ray+bend,normal*u_p.z*0.56);
    float polish=0.34+0.31*sin(2.36*q.y+tilt);
    film*=mix(vec3(1.0),color,0.32+0.13*u_complexity);
    film+=color*(0.032+polish*exp(-11.0*abs(front)));
    vec3 c=mix(base,film,1.0-smoothstep(-aa,aa,front));
    c+=u_pal[0]+gel(u_pal[3])*(0.061+polish)*bell(front/(0.008+aa));
    c+=color*0.36*bell((front+u_p.z)/(0.017+aa));
    c*=diffuseKey(fn);
    return exposeLight(c,fn);
  }
`;

export const CUT_CRYSTAL = GLASS + LIGHT_RESPONSE + glsl`
  // Unfold a lozenge into a table and four pavilion facets. Reflecting the
  // lamp field about the closest face makes adjacent pieces move in parallax.
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    float turnBy=u_p.z+0.063*sin(t+u_seed.w);
    vec2 q=turn(turnBy)*p;
    q+=0.062*orbit(t+u_seed.x);
    vec2 grid=vec2(q.x+q.y*0.59,q.y*1.21-q.x*0.62)/u_p.x;
    vec2 cell=floor(grid);
    vec2 f=fract(grid)-0.5;
    vec2 rand=hash22(cell+u_seed.yx);
    float name=rand.x*TAU+t;
    vec2 top=0.23*(rand-0.5)+0.037*vec2(sin(name),cos(name));
    vec2 s=(f-top)/(vec2(0.5)-sign(f-top)*top);
    float cut=0.08+0.91*u_p.y;
    float distance=max(abs(s.x),abs(s.y));
    float ridge=abs(abs(s.x)-abs(s.y));
    vec2 axis=abs(s.x)<abs(s.y)?vec2(0,sign(s.y)):vec2(sign(s.x),0);
    float aa=1.28/(u_p.x*u_resolution.y);
    float rough=u_p.w;
    float bevel=smoothstep(cut-aa,cut+aa,distance);
    vec2 ray=p+(rand-0.5)*0.38+0.09*orbit(name);
    vec2 slope=turn(-turnBy-0.47)*axis;
    float walk=(0.072+0.42*rand.y+0.077*sin(name));
    vec2 offset=slope*walk;
    vec3 outer=splitRay(ray+offset,(0.5+u_complexity)*slope*rough);
    vec3 c=mix(lamp(ray),outer,bevel);
    vec3 hue=dye(gel(u_pal[1]),gel(u_pal[2]),0.49+0.49*sin(rand.y*4.5+1.2*bevel*axis.x));
    float face=0.48+0.44*cos(dot(axis,vec2(1.57,3.14))+name);
    float line=min(abs(distance-cut),abs(1.0-distance));
    float rim=bell(line/(aa+rough*0.5))+0.75*bevel*bell(ridge/(aa+rough));
    c+=u_pal[0]+hue*(0.029+0.17*face*bevel)+gel(u_pal[3])*rim*(0.044+0.37*face);
    c*=diffuseKey(fn);
    return exposeLight(c,fn);
  }
`;

export const AURORA_PRISM = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 q=turn(0.34)*p;
    vec3 blue=gel(u_pal[1]),violet=gel(u_pal[2]),ice=gel(u_pal[3]);
    vec3 c=u_pal[0]+blue*0.02+0.081*lamp(p+0.49*orbit(t));
    for(int i=0;i<3;i++){
      float k=float(i);
      float x=q.x+0.24*k;
      float phase=t+1.86*k+u_seed.w;
      float wind=brush(vec2(3.6*x+0.34*sin(phase),3.72*k)+u_seed.xy);
      float bend=x+0.14*u_p.z*sin(3.7*q.y+phase)+0.073*wind;
      float axis=sin(u_p.x*bend+0.83*sin(phase));
      float y=q.y-0.21*axis+0.19*k-0.28+0.023*wind;
      float r=brush(vec2(37.32*bend,3.54*k+0.41*cos(phase)));
      float rays=max(0.05,0.62+0.39*r+0.27*u_complexity*brush(vec2(bend*96.0,2.31*k)));
      float skirt=exp(-abs(y)/u_p.y);
      float wave=smoothstep(-0.044,0.11,y);
      float thread=bell((y-0.019)*36.5)+0.56*bell((y+0.003)*210.7);
      float bright=0.53+0.38*sin(7.15*bend+phase)+0.08*r;
      vec3 tint=mix(blue,violet,0.5+0.46*cos(4.73*bend+phase));
      vec3 refraction=splitRay(vec2(bend,q.y-0.11*axis),vec2(0.031,0.091));
      c+=(tint*0.28+refraction*0.63)*rays*skirt*(0.06+1.64*wave*bright);
      c+=mix(tint,ice,0.48)*thread*rays*0.51*u_p.w*bright;
    }
    c*=diffuseKey(fn);
    return exposeLight(c,fn);
  }
`;
