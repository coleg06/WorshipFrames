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

// A shower of gold in front of a darker velvet drop. Each cascade wraps
// outside the visible height. The long, out-of-focus sparks are closest.
export const FESTIVAL = FESTIVE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec3 rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    float haze=stream(p*vec2(3.47,1.42)+u_seed.zw,vec2(0.34,-2.86),drift());
    vec3 c=velvet(p,fn,0.74,0.66)+rose*0.047*u_p.z*exp2(2.75*haze);
    c+=bulbs(p,fn,1.32,u_p.y,0.19,0.16,0.51,true)*0.36;
    for(int i=0;i<6;i++){
      float k=float(i),z=0.2*k;
      float pitch=35.0*exp(-2.08*z)*(0.6+0.84*u_complexity);
      vec2 q=p*pitch+u_seed.xz+k*5.83;
      float x=p.x+0.079*sin(t+1.23*k)+0.038*sin(p.y*4.32-2.51*k+t);
      q.x+=(x-p.x)*pitch;
      float rows=ceil(pitch)+3.0;
      q.y+=drift()*rows+hash12(vec2(floor(q.x),k+u_seed.y));
      vec2 id=vec2(floor(q.x),mod(floor(q.y),rows));
      vec2 h=hash22(id+3.85*k);
      vec2 v=fract(q)-0.5-(hash22(id.yx+u_seed.yz)-0.5)*vec2(0.62,0.24);
      float filaments=bell(4.1*(fract(3.13*x+0.165*k)-0.5));
      float hot=smoothstep(0.88,0.98,h.x+0.53*u_p.x*filaments);
      float width=0.015+0.046*z*z*u_p.y;
      float aa=0.53*pitch/u_resolution.y;
      float w=sqrt(width*width+aa*aa);
      float streak=spot(v/vec2(w,w+0.081*h.y))*width/w;
      float plume=spot(v/(0.079+w))*0.14;
      float f=1.0-smoothstep(0.15,0.19,abs(v.x));
      f*=1.0-smoothstep(0.29,0.377,abs(v.y));
      float shine=0.55+0.45*sin(2.0*t+9.23*h.y);
      vec3 light=mix(rose,gold,0.44+0.52*h.y);
      c+=light*(1.4*streak+plume)*hot*shine*f*u_p.w;
    }
    c+=stars(p+0.043*orbit(t),11.3,2.4,t,0.36,0.73,gold);
    return celebrate(c,fn);
  }
`;

// Firework trails use polar coordinates about a moving ballistic centre.
// Birth and extinction are feathered. The launch radius, speed and spark
// length differ per spoke while the ordering stays stable through a loop.
export const JUBILEE = FESTIVE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    float aa=0.65/u_resolution.y;
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]),gold=gel(u_pal[3]);
    float smoke=stream(p*vec2(2.74,3.37)+u_seed.xy,vec2(1.53,0.68),drift()+0.19);
    vec3 c=u_pal[0]+mix(blue,pink,fn.x)*(0.033+0.11*fn.y*fn.y)*exp2(2.56*smoke)*u_p.z;
    c+=stars(p+0.023*orbit(t),17.2,4.6,t,0.38,0.66,gold);
    c+=bulbs(p,fn,0.81,0.75,0.17,0.21,0.42,false)*0.47;
    for(int i=0;i<7;i++){
      float k=float(i);
      vec2 seed=hash22(vec2(u_seed.x,k+1.58));
      float age=fract(drift()+k/7.0+0.183);
      float show=smoothstep(0.01,0.146,age)*(1.0-smoothstep(0.42,0.96,age));
      float side=i%2==0?1.0:-1.0;
      float size=0.15+0.21*seed.y;
      vec2 center=vec2(side*(0.259+0.19*seed.x)*aspect,0.135+0.28*seed.y);
      center.y-=0.51*age*age;
      vec2 q=p-center;
      float radius=size*(1.0-exp(-3.17*age))*u_p.x;
      // Inner points of the trail were emitted earlier and have fallen
      // less. This curls the older sparks as the shell opens.
      float frac=min(1.0,length(q)/max(0.021,radius*1.22));
      q.y-=0.53*radius*age*(1.0-frac*frac);
      float r=length(q);
      vec3 tint=mix(i%3==0?blue:pink,gold,seed.x);
      c+=tint*show*0.084*spot(q/(radius+0.067))*exp2(1.63*smoke);
      float count=23.0+floor(48.0*u_complexity+17.0*seed.y);
      float a=(atan(q.y,q.x+0.00001)/TAU+0.5)*count+seed.y;
      float spoke=mod(floor(a),count);
      vec2 h=hash22(vec2(spoke,3.17*k+u_seed.z));
      float across=(fract(a)-0.5+0.56*(h.x-0.5))*r*TAU/count;
      float end=radius*(0.26+0.96*h.y);
      float lengthwise=r-end;
      float w=0.0012+0.0026*h.x*u_p.y;
      float width=sqrt(w*w+aa*aa);
      float core=bell(across/width)*w/width;
      float flare=bell(across/(width+0.008))*0.15;
      float trail=bell(min(lengthwise,0.0)/(0.007+0.058*age*u_p.y))*bell(max(0.0,lengthwise)/width);
      float spark=bell(lengthwise/(width*1.47));
      float alive=show*(1.0-smoothstep(0.158,0.22,abs(fract(a)-0.5+0.56*(h.x-0.5))));
      float fragments=0.57+0.43*brush(vec2(lengthwise*284.0,spoke+u_seed.x));
      float trailLight=trail*mix(0.76,fragments,smoothstep(0.08,0.38,age));
      c+=tint*(core+flare)*alive*trailLight*1.42*u_p.w;
      c+=gold*(core+flare)*alive*spark*(1.61+2.73*h.y)*u_p.w;
      c+=tint*0.19*show*bell((r-radius*0.78)/(0.13+0.14*radius))*bell(4.37*age);
      c+=gold*0.76*show*spot(q*14.1)*bell(7.46*age)*u_p.w;
    }
    return celebrate(c,fn);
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
