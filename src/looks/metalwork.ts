// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARS } from './cosmos.js';

export const FILIGREE = STARS + glsl`
  float fitWidth(){return mix(0.59,1.0,smoothstep(0.54,1.42,u_resolution.x/u_resolution.y));}
  vec3 litSilk(vec2 p,float strength){
    float t=TAU*drift();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    vec2 q=turn(-0.46)*p;
    float back=stream(q*vec2(1.8,3.54)+u_seed.xy,vec2(1.52,0.41),drift()+0.13);
    float wave=q.x+0.11*back+0.15*sin(3.27*q.y+t);
    float light=bell((wave+0.48)*4.16)+0.57*bell((wave-0.61)*6.51);
    vec3 c=u_pal[0]+a*(0.018+0.107*light)*strength;
    c+=b*0.137*spot((q-vec2(0.56,0.21))*vec2(1.74,3.98));
    c*=exp2(2.19*back);
    c+=stars(p+0.051*orbit(t),18.6,2.53,t,0.17+0.44*u_complexity,0.56,u_pal[3]);
    return c;
  }
  float wire(float d,float w,float aa){
    return (1.0-smoothstep(w-aa,w+aa,abs(d)))*min(1.0,w/aa);
  }
  vec3 burnish(vec3 c,vec2 fn){
    c*=diffuseKey(fn);
    float y=luma709(c);
    float knee=0.144;
    return c*(1.0+0.085*y/knee)/sqrt(1.0+(y*y)/(knee*knee));
  }
`;

export const TRINITY = FILIGREE + glsl`
  // Three semicircles, each joining two different points of an equilateral
  // triangle. First draw the lower branches, then weave the upper ones.
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float radius=(0.139+0.16*u_p.x)*fitWidth();
    float aa=0.72/(u_resolution.y*radius);
    vec2 shift=vec2(u_resolution.x/u_resolution.y*0.243,0.011);
    vec2 q=(p-shift)/radius-0.071*orbit(t+u_seed.y);
    q=turn(0.094*sin(t+u_seed.x))*q;
    float w=0.031+0.037*u_p.y;
    vec3 gold=gel(u_pal[3]),enamel=gel(u_pal[1]);
    vec3 c=litSilk(p,u_p.z);
    float d=length(q);
    c+=enamel*0.18*spot(q*0.82);
    c+=gold*u_p.w*(0.17*wire(d-1.19,0.006,aa)+0.028*bell((d-1.13)*3.2));
    float angle=atan(q.y,q.x+0.00001);
    c+=gold*0.28*wire(d-1.242,0.012,aa)*smoothstep(0.46,0.88,cos(54.0*angle));
    for(int j=0;j<2;j++){
      for(int i=0;i<3;i++){
        float k=float(i);
        vec2 v=turn(k*TAU/3.0)*q+vec2(0,0.50);
        float r=length(v);
        float dist=r-0.8660254;
        float edge=length(vec2(dist,min(v.y,0.0)));
        float cover=1.0-smoothstep(w-aa,w+aa,edge);
        float elevation=smoothstep(-0.06,0.06,v.x);
        float over=j==1 ? elevation : 1.0-elevation;
        float reflection=0.5+0.5*sin(5.62*v.x+4.53*v.y+t+2.17*k);
        float chamfer=bell((edge-0.83*w)/(0.18*w+aa));
        float face=0.54+0.39*sin(dist/w*2.46);
        float gloss=bell((v.x-0.79*sin(t+1.62*k))*7.46);
        vec3 leaf=mix(gel(u_pal[2]),gold,0.54+0.41*reflection);
        vec3 metal=leaf*(0.087+0.23*reflection+0.13*gloss)*face*u_p.z;
        metal+=gold*(0.21+0.45*reflection+0.61*gloss)*chamfer*u_p.w;
        metal+=gold*0.31*gloss*u_p.w;
        float shadow=bell((dist-0.62*w)/(1.6*w))*smoothstep(-0.02,0.14,v.y);
        c*=1.0-0.74*over*shadow;
        c=mix(c,metal,cover*over);
      }
    }
    c+=gold*starburst(q-vec2(0.86,-0.49),0.74,0.23)*u_p.w*(0.39+0.28*cos(t));
    return burnish(c,fn);
  }
`;

// A star loom wound from fine wires, with a second construction rotated
// behind the first. Pinheads and the intersections catch the travelling key.
export const LOOM = FILIGREE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec3 c=litSilk(p,0.84);
    vec3 gold=gel(u_pal[3]);
    for(int side=0;side<2;side++){
      float dir=side==0?-1.0:1.0;
      float radius=0.37*fitWidth()*(0.71+0.45*u_p.y);
      float aa=0.84/(radius*u_resolution.y);
      vec2 center=vec2(dir*0.442*u_resolution.x/u_resolution.y,dir*0.256);
      vec2 q=(p-center)/radius-0.079*orbit(t+1.6*dir)*u_p.x;
      q=turn(0.21*sin(t+dir)*u_p.x+dir*0.51)*q;
      float r=length(q);
      vec3 blue=gel(side==0?u_pal[1]:u_pal[2]);
      float radial=bell((r-0.69)*1.93);
      c+=blue*0.046*radial*u_p.z;
      c+=gold*0.29*wire(r-1.07,0.0042,aa);
      c+=gold*0.36*wire(r-0.497,0.0029,aa);
      for(int i=0;i<6;i++){
        float k=float(i);
        vec2 v=turn(k*TAU/6.0)*q;
        float distance=length(v-vec2(0,0.578));
        float ring=wire(distance-0.499,0.0038,aa);
        float inner=wire(v.y-0.477,0.0052,aa)*(1.0-smoothstep(0.81,0.84,abs(v.x)));
        float primary=wire(v.y-0.756,0.0038,aa)*(1.0-smoothstep(0.42,0.46,abs(v.x)));
        float shine=bell((v.x-0.68*cos(t+2.7*k))*4.23);
        vec3 thread=mix(blue,gold,0.41+0.59*shine);
        c+=thread*(0.32*ring+0.44*inner+0.37*primary)*(0.31+1.46*shine)*u_p.w;
        vec2 pin=v-vec2(0,0.955);
        c+=gold*starburst(pin,0.64,0.32)*u_p.w*(0.34+0.39*shine);
        float cell=1.0-smoothstep(0.36,0.491,distance);
        c+=blue*cell*(0.012+0.026*shine)*u_p.z;
      }
    }
    return burnish(c,fn);
  }
`;
