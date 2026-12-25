// SPDX-License-Identifier: Apache-2.0
import { GLASS } from './glass.js';
import { LENS } from './lens.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

export const FRESNEL = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=p-vec2(u_p.z,0.071)+0.091*orbit(t+u_seed.x);
    q.y*=1.21;
    float r=length(q);
    vec2 normal=q/max(0.0001,r);
    float pitch=u_p.x*(1.16-0.38*u_complexity);
    float u=fract(r/pitch)-0.5;
    vec2 bend=normal*(0.44*u+0.093*sin(8.2*r-t));
    vec2 ray=p+bend;
    vec3 c=splitRay(ray,normal*0.019);
    float bevel=bell((abs(u)-0.424)/u_p.w);
    float glint=bell((normal.y+0.47*cos(t+1.28*r))/u_p.y);
    float ridge=0.5+0.43*sin(6.15*u);
    c*=0.21+0.34*ridge+0.33*glint;
    c+=gel(u_pal[1])*(0.018+0.044*ridge);
    c+=gel(u_pal[2])*bevel*(0.041+0.28*glint);
    c+=gel(u_pal[3])*bell((u-0.384)*37.13)*glint*0.17;
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const REFRACT_ARCH = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc,aa=opticalPixel();
    vec2 q=p+0.061*orbit(t+u_seed.z);
    float bay=u_p.x;
    float id=floor(q.x/bay+0.5);
    float x=q.x-bay*id;
    float y=q.y-u_p.y+0.24+0.051*abs(id);
    float d=length(vec2(x,max(0.0,y)))-0.46*bay;
    float window=1.0-smoothstep(-aa,aa,d);
    float count=floor(u_p.z+0.5);
    float u=2.0*fract(x*count/bay)-1.0;
    float arc=sqrt(max(0.0,1.0-u*u));
    vec2 ray=p+vec2(0.17*u+0.081*sin(3.11*q.y+t),0.29*arc-0.14);
    vec3 glass=splitRay(ray,vec2(0.017,0.005));
    float rim=bell((d+u_p.w)/(0.004+aa));
    float light=bell((p.y+0.27*cos(t+id))*3.41);
    float rough=brush(21.81*p+u_seed.zw);
    vec3 stone=gel(u_pal[1])*(0.026+0.081*exp(-29.31*abs(d)))*(1.0+0.23*rough);
    glass+=gel(u_pal[2])*(0.026+0.071*light+0.14*bell(u*3.67));
    glass*=0.19+0.49*arc;
    vec3 c=mix(stone,glass,window);
    c+=gel(u_pal[3])*rim*(0.061+0.31*light);
    c*=1.0+0.26*billow(p*2.61+u_seed.xy+0.21*orbit(t));
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const MERCURY = GLASS + LIGHT_RESPONSE + glsl`
  vec2 melt(vec2 p,float t){
    vec2 q=turn(u_p.w)*p*u_p.x+u_seed.xy;
    float a=brush(q*0.47+0.27*orbit(t));
    float b=brush(q*0.81+u_p.y*a-0.36*orbit(t));
    float c=brush(q+u_p.y*vec2(a,b)+0.21*orbit(t+u_seed.z));
    return vec2(a+0.47*c,b+0.37*c);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 n=melt(p,t);
    vec2 ray=turn(0.32*u_p.w)*p+n*(0.29+0.24*u_complexity);
    vec3 c=splitRay(ray,0.012*n);
    float stripe=ray.y-0.17*cos(4.61*ray.x+t);
    float spec=bell((stripe-0.19)/u_p.z)+0.61*bell((stripe+0.34)/(0.47*u_p.z));
    float edge=bell((n.x-0.17)*4.74);
    c*=0.28+0.59*edge;
    c+=gel(u_pal[1])*(0.026+0.091*edge);
    c+=gel(u_pal[2])*0.16*bell((n.y+0.16)*4.31);
    c+=gel(u_pal[3])*0.48*spec;
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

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

export const SPIRAL_BEAMS = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 v=turn(0.36+0.091*cos(t+u_seed.y))*p;
    float phase=v.x*u_p.x+t+u_seed.z;
    float rise=u_p.y*sin(phase);
    float z=cos(phase);
    float y=v.y-0.053*cos(3.71*p.x-t);
    vec3 c=velvet(p,fn,1.21,0.71);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    float pitch=0.086-0.061*u_complexity;
    float x=fract(v.x/pitch)-0.5;
    float valid=smoothstep(0.009,0.033,abs(rise)-abs(y));
    float bridge=traceWire(x*pitch,0.00144)*valid;
    c+=mix(a,b,0.51+0.43*z)*bridge*0.34*u_p.w;
    c+=fibre(a,y-rise,u_p.z*(0.71+0.29*z),0.51+0.44*z);
    c+=fibre(b,y+rise,u_p.z*(0.71-0.29*z),0.51-0.44*z);
    c+=stars(p+0.067*orbit(t),19.31,8.63,t,0.18+0.41*u_complexity,0.67,u_pal[3]);
    return exposeLight(c,fn);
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

export const RIBBON_SLING = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=p+0.063*orbit(t+u_seed.x);
    vec3 c=velvet(p,fn,1.26,0.93);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    for(int i=0;i<8;i++){
      float k=float(i),z=k/7.0;
      vec2 v=turn(-0.41+0.17*cos(t)+z*0.86)*q;
      vec2 d=v/vec2(u_p.x,u_p.y);
      float angle=atan(d.y,d.x+0.00001);
      float wave=sin(2.0*angle+t+2.91*z);
      float path=(length(d)-0.79-u_p.z*0.42*wave)*u_p.y;
      float shine=0.51+0.46*cos(3.0*angle-t+4.62*z);
      float gate=smoothstep(k-1.0,k,2.41+4.71*u_complexity);
      c+=gate*fibre(mix(a,b,z),path,u_p.w*(0.43+0.28*wave),shine)*0.67;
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

export const KNOT_WORK = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 v=turn(0.147+0.091*sin(t+u_seed.x))*p;
    float phase=TAU*v.x/u_p.x+u_seed.y+0.84*sin(t);
    float height=u_p.y*(1.0+0.21*cos(t+v.x*1.73));
    float aa=opticalPixel();
    vec3 c=velvet(p,fn,1.17,0.91);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    float width=u_p.z;
    for(int i=0;i<4;i++){
      float k=float(i);
      // Paint the two far strands before the two near strands. Change
      // order only where the paths separate, between the crossings.
      float side=(mod(k,2.0)-0.5)*2.0;
      float depth=floor(k*0.5)*2.0-1.0;
      float winding=depth*sign(cos(phase));
      float path=height*(winding*sin(phase)+side*0.24);
      float slope=height*TAU/u_p.x*cos(phase);
      float d=(v.y-path)/sqrt(1.0+slope*slope);
      float edge=abs(d)-width;
      float light=bell((v.x+0.61*cos(t+0.41*side))*3.71);
      float carved=0.141+0.26*bell((d/width-0.33)*2.74);
      vec3 metal=mix(a,b,0.5+0.44*winding);
      float form=1.0-smoothstep(-aa,aa,edge);
      c*=1.0-0.73*exp(-abs(edge)*61.7);
      c=mix(c,metal*carved*(0.72+0.39*light),form);
      c+=key*traceWire(edge,0.00177)*(0.13+0.77*light)*u_p.w;
    }
    c+=stars(p+0.051*orbit(t),18.3,4.63,t,0.21+0.54*u_complexity,0.71,key);
    return exposeLight(c,fn);
  }
`;

export const RIB_VAULT = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=p-vec2(0.051*sin(t+u_seed.z),-0.258+0.023*cos(t));
    float aa=opticalPixel();
    float fog=billow(vec2(2.2,4.17)*p+u_seed.xy+0.41*orbit(t));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=a*0.026*exp2(1.21*fog)+b*0.131*spot(q*8.7);
    for(int i=0;i<9;i++){
      float k=float(i);
      float size=pow(u_p.z,k)*(1.0+0.037*sin(t));
      float width=u_p.x*size;
      vec2 v=q/vec2(width,size*u_p.y);
      float d=(length(vec2(abs(v.x)+0.27,max(0.0,v.y-0.41)))-1.27)*width;
      float depth=0.73*u_p.w*size;
      float stone=bell(d/(depth+aa));
      float edge=traceWire(d-depth,0.0014+0.14*depth);
      float light=0.49+0.46*cos(t+u_seed.y+0.74*k+1.71*q.x);
      float foot=smoothstep(-0.39,-0.28,v.y);
      float focus=1.0-smoothstep(5.71+2.07*u_complexity,8.74,k);
      c*=1.0-0.63*bell((d+0.021*size)*41.21)*focus*foot;
      c+=focus*foot*(a*0.21*stone+b*exp(-abs(d)*26.9)*0.19*light+lamp*0.38*edge*light);
    }
    float ground=1.0-smoothstep(-0.044,-0.013,q.y);
    float tread=fract(0.71/(0.063+abs(q.y)));
    float reflected=bell((abs(q.x)+1.81*q.y)*12.61);
    c+=ground*(a*0.077*tread+b*reflected*0.146)*(1.0+0.31*brush(p*vec2(13,82)));
    float shaft=bell((q.x-0.67*q.y+0.43+0.17*cos(t))*6.41);
    c+=b*(0.053+0.19*shaft)*exp2(1.71*fog)*fn.y;
    c+=stars(p+0.063*orbit(t),19.1,6.71,t,0.32+0.47*u_complexity,0.69,lamp);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const GOLDEN_SPIRALS = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=p-vec2(-0.164*u_resolution.x/u_resolution.y,0.034)+0.054*orbit(t+u_seed.x);
    float r=max(0.0001,length(q));
    float a=atan(q.y,q.x+0.00001);
    float growth=log(1.618034)*2.0/PI*u_p.y;
    float winding=log(r/u_p.x)/growth;
    vec3 c=velvet(p,fn,1.19,0.83);
    vec3 blue=gel(u_pal[1]),gold=gel(u_pal[2]),spark=gel(u_pal[3]);
    for(int i=0;i<5;i++){
      float k=float(i);
      float theta=winding-a+0.297*u_seed.w+t+1.257*k;
      float angle=TAU*(fract(0.5+theta/TAU)-0.5);
      float distanceToArc=r*angle*growth;
      float light=bell((sin(a+1.7*k-t)-0.55)*3.17);
      float visible=smoothstep(k-1.0,k,1.51+2.53*u_complexity);
      float size=0.71*u_p.z+0.19*r*u_p.z;
      vec3 ink=mix(blue,gold,k*0.25);
      float gate=smoothstep(0.019,0.091,r)*(1.0-smoothstep(0.54,1.42,r/u_p.x));
      float stationAngle=TAU*(fract(a*4.0/TAU)-0.5)/4.0;
      vec2 pin=vec2(r*stationAngle,distanceToArc);
      c+=gate*visible*(1.27*fibre(ink,distanceToArc,size,light)
         +spark*0.41*spot(pin/u_p.w));
    }
    c+=stars(p+0.037*orbit(t),24.71,3.68,t,0.53,0.71,spark);
    c+=spark*starburst(q,0.18,-0.13)*0.38;
    return exposeLight(c,fn);
  }
`;

export const VELVET_SPOTS = STRAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=velvet(p,fn,1.71,1.07);
    float smoke=billow(p*vec2(3.12,4.21)+u_seed.zx+0.41*orbit(t))+0.21*brush(17.21*p+0.47*orbit(t));
    float particles=0.0;
    for(int i=0;i<2;i++){
      float side=float(i)*2.0-1.0;
      float aim=u_p.x+u_p.z*sin(t+side*0.41+u_seed.w);
      float depth=0.56-p.y;
      float d=p.x*side-0.526+aim*depth;
      float width=0.026+depth*u_p.y;
      float cone=bell(d/width)+0.49*bell(d/(2.36*width))+0.21*bell((d+1.4*width)/(0.28*width));
      float apron=exp(-1.27*depth);
      float dart=0.64+0.36*bell((d-0.31*width)/(0.17*width));
      c+=mix(a,b,float(i))*cone*apron*dart*exp2(1.77*smoke)*0.51;
      c+=key*bell(d/(0.34*width))*apron*0.061;
      particles+=cone;
    }
    c+=stars(p+0.061*orbit(t),23.9,6.73,t,0.37+0.57*u_complexity,1.17,key)*u_p.w*(0.16+particles);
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
