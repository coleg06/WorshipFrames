// SPDX-License-Identifier: Apache-2.0
import { GLASS } from './glass.js';
import { LENS } from './lens.js';
import { TRACERY } from './tracery.js';
import { TERRAIN } from './highlands.js';
import { STAR_LAYER } from './cosmos.js';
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

export const PRISM_BLOOM = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc+0.91;
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),hot=gel(u_pal[3]);
    vec3 c=mix(left,right,fn.x)*(0.021+0.026*fn.y);
    float grain=billow(2.43*p+u_seed.yz+0.31*orbit(t));
    for(int i=0;i<2;i++){
      float k=float(i);
      vec2 q=mix(fn,1.0-fn,k);
      float angle=u_p.y+u_p.w*0.76*sin(t+2.73*k+u_seed.x);
      q=turn(angle)*vec2(q.x,1.0-q.y);
      float d=q.y-0.26*u_p.x-0.73*u_p.w*cos(t+3.49*k);
      float radius=0.047+0.066*u_p.x;
      float strip=bell(d/radius);
      vec2 ray=vec2(q.x*0.79,d*1.36)+0.137*orbit(t);
      vec3 light=splitRay(ray,vec2(0.0,u_p.z));
      vec3 rim=mix(left,right,k);
      c+=rim*(0.27*strip+0.083*bell((d+u_p.z)*4.96));
      c+=mix(right,left,k)*0.23*bell((d-u_p.z)*12.64);
      c+=light*(0.082+0.47*strip);
      c+=hot*bell((d+0.43*u_p.z)*31.47)*bell(q.x*2.86)*0.31;
    }
    c*=exp2(0.94*grain);
    return u_pal[0]+exposeLight(c,fn);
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

export const HALO_MESH = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(u_p.w)*(p-0.83*u_p.z*orbit(t));
    vec2 st=q*vec2(2.21,2.91)+u_seed.zy;
    float fold=brush(st+0.57*orbit(t+u_seed.y));
    float r=length(q)+0.076*fold+0.046*sin(3.11*q.x+t);
    float d=r-u_p.x;
    float halo=bell(d*6.31);
    float pitch=(21.61+41.91*u_complexity)*u_p.y;
    vec2 v=q+vec2(0.041,-0.057)*fold+vec2(0.01,0.091)*sin(6.71*r-t);
    vec2 f=fract(v*pitch)-0.5;
    float aa=opticalPixel()*pitch;
    float size=0.093+0.103*halo;
    float mesh=spot(f/(size+0.43*aa))*size/(size+0.43*aa);
    mesh=mix(mesh,PI*size*size,smoothstep(0.36,0.87,aa));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 tint=mix(a,b,smoothstep(-0.41,0.53,q.x+0.31*cos(t)));
    vec3 c=tint*(0.024+0.103*halo)*exp2(1.41*fold);
    c+=tint*mesh*(0.116+0.63*halo);
    c+=key*mesh*0.27*bell((d+0.081)*17.76);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

const INSTRUMENT = LENS + LIGHT_RESPONSE + glsl`
  float hairline(float d,float width){
    float aa=0.61*opticalPixel();
    return (1.0-smoothstep(width-aa,width+aa,abs(d)))*width/(width+0.29*aa);
  }
`;

export const CLOCKWORK = INSTRUMENT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=p-vec2(0.231*u_resolution.x/u_resolution.y,-0.141)+0.019*orbit(t);
    float r=length(q);
    float angle=atan(q.y,q.x+0.000001);
    vec3 c=velvet(p,fn,0.73,0.89);
    vec3 brass=gel(u_pal[1]),gold=gel(u_pal[2]),edge=gel(u_pal[3]);
    float count=floor(u_p.z+0.5);
    for(int i=0;i<5;i++){
      float k=float(i),z=k*0.25;
      float axis=angle+u_seed.y+0.39*k+0.31*cos(t+2.31*k);
      float radius=u_p.x*(0.31+0.22*k);
      float d=r-radius;
      float cut=0.17+0.63*smoothstep(-0.47,0.35,sin(axis*3.0+0.33*k));
      float visible=smoothstep(k-1.0,k,1.61+2.47*u_complexity);
      float arc=hairline(d,u_p.y*(0.37+0.33*z))*cut;
      float n=count*(1.0+mod(k,2.0));
      float notch=abs(sin(0.5*axis*n))*2.0*r/n;
      float ticks=hairline(notch,0.0016)*hairline(d+0.021,0.011);
      float key=bell((sin(angle+t+1.32*k)-0.76)*3.81);
      float pin=spot((q-radius*vec2(cos(t+2.31*k),sin(t+2.31*k)))/max(0.004,0.016*u_p.w));
      c+=visible*mix(brass,gold,z)*(0.31*arc+0.11*bell(d*54.13)*cut+0.26*ticks);
      c+=visible*edge*(0.57*arc*key+0.43*pin);
    }
    c+=edge*starburst(q,0.18,0.283)*0.56;
    return exposeLight(c,fn);
  }
`;

export const TRI_WAVE = INSTRUMENT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=velvet(p,fn,0.61,0.72);
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 q=turn(u_p.w+1.047198*k)*p;
      float wave=sin(3.41*q.x+t+2.22*k+u_seed.w);
      float z=q.y+u_p.y*wave+0.23*u_p.y*sin(8.39*q.x-t);
      float pitch=u_p.x*(1.21-0.47*u_complexity);
      float d=(fract(z/pitch+0.17*k+u_seed.z)-0.5)*pitch;
      float width=u_p.z*0.63;
      float stripe=hairline(d,width);
      float key=bell((q.x+0.51*cos(t+0.89*k))*2.7);
      float bevel=hairline(d+width*0.77,0.00156);
      vec3 ink=mix(a,b,k*0.5);
      c*=1.0-0.49*bell((d-0.017)*26.1);
      c=mix(c,ink*(0.041+0.27*key),stripe);
      c+=ink*bell(d*23.3)*0.064+lamp*bevel*(0.081+0.39*key);
    }
    return exposeLight(c,fn);
  }
`;

export const PRISM_SPOKES = INSTRUMENT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=p-vec2(-0.174*u_resolution.x/u_resolution.y,0.037)+0.041*orbit(t);
    float r=length(q);
    float angle=atan(q.y,q.x+0.0001)+u_p.w*r*r+t+u_seed.z;
    float n=floor(u_p.x+0.5);
    float sector=TAU/n;
    float index=floor(angle/sector+0.5);
    float local=angle-index*sector;
    float x=r*local;
    float outer=u_p.y*(0.87+0.18*sin(3.0*index*sector+t));
    float end=outer-r;
    float visible=smoothstep(0.036,0.171,r)*smoothstep(-0.031,0.013,end);
    float tail=bell((local-0.076)/(0.06+u_p.z*0.48));
    float shine=bell(end*7.42);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 tint=mix(a,b,0.49+0.47*cos(index*sector*2.0+u_seed.y));
    vec3 c=velvet(p,fn,0.81,0.71);
    c+=tint*visible*(0.086+0.23*tail)*(0.37+0.75*shine);
    c+=tint*visible*hairline(x,0.00161+0.0067*u_complexity)*0.47;
    c+=key*spot(vec2(x,end)*36.81)*0.69;
    c+=stars(p+0.041*orbit(t),14.74,6.8,t,0.31+u_complexity*0.49,0.88,key);
    return exposeLight(c,fn);
  }
`;

export const CHEVRON_HALL = INSTRUMENT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=p-vec2(0.079*cos(t+u_seed.z),u_p.z+0.041*sin(t));
    float stepZ=1.22/u_p.y;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=velvet(p,fn,1.16,0.76)+b*0.118*spot(q*7.3);
    for(int i=0;i<16;i++){
      float k=float(i);
      float z=(k-3.0+fract(0.156-u_phase*u_osc))*stepZ;
      float r=0.68*exp2(-z);
      float mask=smoothstep(-0.496,0.19,z)*(1.0-smoothstep(2.26,3.17,z));
      float d=max(abs(q.x)-r,max(q.y+u_p.x*abs(q.x)-r,-q.y-0.61*r));
      float edge=hairline(d,0.0091*r);
      float inner=hairline(d+0.043*r,0.0031*r);
      float focus=0.37+0.49*bell((q.x/r+0.71*sin(t-z))*2.91);
      vec3 tint=mix(a,b,0.52+0.45*cos(3.67*z+t));
      c+=mask*tint*(0.114*exp(-abs(d)*42.81)+0.64*edge+0.24*inner);
      c+=mask*key*edge*focus*u_p.w*0.69;
    }
    c+=stars(p+0.057*orbit(t),21.7,4.37,t,0.34+0.37*u_complexity,0.71,key);
    return exposeLight(c,fn);
  }
`;

export const RING_BRAID = INSTRUMENT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(0.051*sin(u_seed.x)+0.037*sin(t+1.78))*(p+0.019*orbit(t+0.61));
    vec2 v=q/vec2(u_p.x,u_p.w);
    float r=length(v);
    float a=atan(v.y,v.x+0.00001);
    vec3 dark=gel(u_pal[1]),rose=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=velvet(p,fn,0.71,0.64);
    float cycles=3.0+floor(4.0*u_complexity);
    for(int i=0;i<5;i++){
      float k=float(i);
      float w=cycles*a+TAU*k/5.0+t+0.37;
      float d=(r-0.752-u_p.y*sin(w))*u_p.w;
      float width=u_p.z*(0.74+0.23*cos(w));
      float key=bell((sin(a*3.0+t+1.67*k)-0.74)*3.39);
      vec3 metal=mix(dark,rose,0.25*k);
      float edge=abs(d)-width;
      float face=hairline(d,width);
      c*=1.0-0.47*bell(edge*54.21);
      c=mix(c,metal*(0.043+0.19*key+0.17*bell(d/width)),face);
      c+=light*hairline(edge,0.00173)*(0.121+0.32*key);
    }
    return exposeLight(c,fn);
  }
`;

export const BASILICA = INSTRUMENT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),day=gel(u_pal[3]);
    float dust=billow(p*vec2(2.16,3.77)+u_seed.xw+0.41*orbit(t));
    float grain=brush(p*vec2(62.3,3.91)+u_seed.yz);
    vec3 c=a*(0.041+0.046*exp2(1.76*dust));
    float pitch=u_p.z;
    float col=fract((p.x+0.26*p.y)/pitch)-0.5;
    float aa=opticalPixel();
    vec2 local=vec2(abs(col)*pitch,p.y-0.281);
    float arch=max(length(vec2(local.x+0.071,max(0.0,local.y)))-0.31*pitch-0.071,-0.105-local.y);
    float windows=1.0-smoothstep(-aa,aa,arch);
    float trace=hairline(local.x,0.0032)+hairline(local.y,0.0031);
    c+=b*0.083*bell((arch-0.016)*71.4);
    c+=windows*max(0.0,1.0-trace)*(b*0.143+day*0.11)*exp2(dust*1.41);
    float pier=bell((abs(col)-0.41)*14.61);
    c+=b*0.043*pier*(0.91+0.36*grain);
    float h=0.41-p.y;
    float sum=0.0;
    for(int i=0;i<7;i++){
      float k=float(i);
      float x=-0.61+pitch*k;
      float phase=0.19*k+t+u_seed.x;
      float u=p.x-x-h*(u_p.x+0.13*cos(phase));
      float w=u_p.y*(0.51+1.71*max(h,0.0));
      float ray=bell(u/w)+0.26*bell(u/(0.31*w));
      float lamp=spot(vec2((p.x-x)/(0.76*u_p.y),h/0.116));
      float cut=1.0-smoothstep(-0.051,0.013,-h);
      float intensity=(0.66+0.29*sin(phase))*smoothstep(k-1.0,k,2.37+3.71*u_complexity);
      float beam=ray*intensity*cut*exp(-1.39*h);
      sum+=beam;
      c+=mix(a,b,k/6.0)*beam*exp2(1.69*dust)*0.59;
      c+=day*(0.41*lamp+0.17*beam)*intensity;
    }
    c+=stars(p+0.051*orbit(t),25.1,1.69,t,0.61,0.86,day)*(sum+0.176)*u_p.w;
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

export const LIGHT_PILLARS = INSTRUMENT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float aa=opticalPixel();
    vec2 q=p-vec2(0.047*sin(t+u_seed.y),-0.186);
    float mist=billow(p*vec2(2.84,3.26)+u_seed.yw+0.38*orbit(t));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=a*0.017+b*0.139*spot(q*3.17);
    for(int i=8;i>=0;i--){
      float k=float(i);
      float r=exp(-k*0.241);
      float x=abs(q.x)/r-u_p.x+0.046*sin(t);
      float foot=q.y/r+0.34;
      float width=u_p.y*1.81;
      float d=(abs(x)-width)*r;
      float pillar=(1.0-smoothstep(-aa,aa,d))*smoothstep(-0.009,0.014,foot);
      float light=bell((q.y-0.28*cos(t+0.46*k))*4.61);
      float rib=0.49+0.46*cos(6.27*x/u_p.z);
      float bar=bell((foot-0.026)*48.2);
      vec3 stone=a*(0.016+0.047*rib)+b*(0.086*light+0.084*bar);
      c=mix(c,stone,pillar);
      c+=b*0.21*exp(-abs(d)*37.1)*light*exp2(mist);
      c+=lamp*hairline(d,0.0026*r)*(0.096+u_p.w*light)*smoothstep(-0.07,0.11,foot);
    }
    c+=stars(p+0.043*orbit(t),19.7,1.7,t,0.21+0.67*u_complexity,0.81,lamp);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const MOONBEAM_LAKE = TERRAIN + STAR_LAYER + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float h=fn.y-u_p.x;
    float aa=opticalPixel();
    float lake=1.0-smoothstep(-aa,aa,h);
    float wave=brush(vec2(11.7*p.x,-h*8.3*u_p.y)+u_seed.yz+0.86*orbit(t));
    wave+=0.44*brush(vec2(31.1*p.x,h*12.5*u_p.y)+u_seed.wx+0.41*orbit(2.0*t));
    float x=p.x+0.081*lake*wave;
    float sky=abs(h)+0.041*lake*wave;
    float moon=-0.249*u_resolution.x/u_resolution.y+0.41*u_p.w*sin(t);
    vec2 q=vec2(x-moon,sky-0.316);
    vec3 night=gel(u_pal[1]),mist=gel(u_pal[2]),silver=gel(u_pal[3]);
    float fog=billow(vec2(x*2.91,sky*7.41)+u_seed.yz+0.51*orbit(t));
    vec3 c=night*(0.019+0.031*exp2(2.67*fog));
    c+=mist*0.147*exp(-sky*4.31)*exp2(1.17*fog);
    c+=stars(p+0.024*orbit(t),24.1,0.82,t,0.22+0.56*u_complexity,0.91,silver)*(1.0-lake);
    c+=silver*0.129*bell(length(q)/u_p.z*2.48);
    for(int i=0;i<3;i++){
      float k=float(i);
      float height=0.103-0.051*k+0.184*ridge(x*1.7,k)+0.106*abs(x);
      float edge=1.0-smoothstep(-aa,aa,sky-height);
      c=mix(c,night*(0.082-0.031*k)+mist*(0.076-0.031*k),edge);
    }
    float ripple=smoothstep(0.12,0.89,wave);
    c*=1.0-0.41*lake;
    c+=silver*0.48*lake*ripple*bell(q.x*5.37);
    c+=mist*(0.11*lake+0.037)*bell(h*12.37)+silver*0.041*ripple*lake;
    return u_pal[0]+exposeLight(c,fn)+silver*(1.0-lake)*sunGlow(q,silver,0.024)*0.67;
  }
`;
