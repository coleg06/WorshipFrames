// SPDX-License-Identifier: Apache-2.0
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { LENS } from './lens.js';
import { TRACERY } from './tracery.js';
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

export const BIAS_CUT = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.46-u_p.x)*(p+0.043*orbit(t));
    float aa=opticalPixel();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),rim=gel(u_pal[3]);
    vec3 c=a*(0.026+0.083*bell((p.y+0.49)*3.71));
    for(int i=0;i<10;i++){
      float k=float(i),z=k/9.0;
      float base=(z-0.51)*1.44;
      float phase=2.21*q.x+0.54*k+t+u_seed.x;
      float v=q.y-base+u_p.y*(sin(phase)+0.61*cos(1.26*k-t+2.63*q.x));
      float w=u_p.z*(0.94+0.26*cos(phase));
      float d=abs(v)-w;
      float gate=smoothstep(k-1.0,k,4.16+4.96*u_complexity);
      float face=(1.0-smoothstep(-aa,aa,d))*gate;
      float gloss=bell((v/w+0.51*cos(t+k))*2.4);
      float shine=bell((q.x+0.57*cos(t+0.31*k))*3.41);
      vec3 satin=mix(a,b,0.51+0.46*cos(0.68*k+u_seed.w));
      c*=1.0-0.76*exp(-abs(d)*26.41)*gate;
      c=mix(c,satin*(0.041+0.171*gloss+0.076*shine),face);
      c+=rim*bell((d+0.0031)/(0.0014+aa))*u_p.w*gate*(0.039+0.31*shine);
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const SATELLITES = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(-0.431+0.113*cos(t+u_seed.x))*p;
    float aa=opticalPixel();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=velvet(p,fn,1.04,0.71);
    c+=stars(p+0.019*orbit(t),26.8,9.1,t,0.43+0.51*u_complexity,0.52,key);
    vec2 previous=vec2(0);
    float count=6.0+floor(u_complexity*9.0);
    for(int i=0;i<16;i++){
      float k=float(i);
      if(k>count)break;
      float angle=t+u_seed.z+TAU*k/count;
      float depth=0.51+0.47*sin(angle);
      vec2 center=vec2(u_p.x*0.89*cos(angle),0.74*u_p.w*sin(angle)+0.063*cos(3.0*angle-t));
      vec2 delta=q-center;
      if(i>0){
        vec2 segment=previous-center;
        float along=clamp(dot(delta,segment)/max(0.0001,dot(segment,segment)),0.0,1.0);
        float d=length(delta-along*segment);
        c+=b*bell(d/(aa+0.00161))*u_p.z*smoothstep(0.0,0.27,1.0-along);
      }
      previous=center;
      float radius=u_p.y*(0.53+0.68*depth);
      vec2 v=delta/radius;
      float dist=length(delta)-radius;
      vec3 normal=vec3(v,sqrt(max(0.0,1.0-dot(v,v))));
      float reflected=pow(1.0-normal.z,3.0);
      float shade=max(0.0,dot(normal,vec3(-0.48,0.74,0.46)));
      float spec=spot((v-vec2(-0.37,0.51))*5.73);
      vec3 marble=mix(a,b,depth)*(0.021+0.37*shade*shade+0.49*reflected);
      c+=b*0.081*exp(-abs(dist)*31.7);
      c=mix(c,marble+key*spec,1.0-smoothstep(-aa,aa,dist));
      c+=key*bell(dist/(0.00141+aa))*(0.071+0.24*shade);
    }
    return exposeLight(c,fn);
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

export const SHOT_SILK = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(-0.57)*(p+0.036*orbit(t));
    float dust=billow(2.14*q+0.29*orbit(t)+u_seed.yw);
    float driftX=0.71*sin(u_p.z*q.x+t+u_seed.x)+0.37*cos(3.21*q.x-t+0.91*q.y);
    float h=q.y+u_p.x*(driftX+0.11*dust+0.29*brush(q*2.6+u_seed.zw));
    float turnY=h*2.12/u_p.y;
    float sheen=pow(0.5+0.49*sin(turnY),2.0);
    float light=bell((h+0.24*cos(t+q.x))*4.42);
    float yarn=brush(vec2(q.x*5.2,h*246.11)+u_seed.yz);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),rim=gel(u_pal[3]);
    vec3 silk=dye(a,b,0.5+0.48*sin(h*4.27+0.74*dust));
    vec3 c=silk*(0.031+0.091*light+0.116*sheen)*(1.0+0.119*yarn);
    c+=rim*sheen*light*u_p.w*0.189;
    c*=exp2(dust);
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

export const SHEERS = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 c=a*(0.021+0.041*bell(p.y*3.14));
    for(int i=0;i<8;i++){
      float k=float(i);
      float phase=t+1.07*k+u_seed.x;
      float offset=(k-3.5)*0.246;
      float h=p.x-offset+u_p.z*p.y+u_p.x*sin(3.46*p.y+phase);
      float d=h+0.071*cos(2.79*p.y+phase);
      float cloth=bell(d/(u_p.y*2.81));
      float fold=0.51+0.48*sin(44.1*d+phase);
      float key=bell((p.y-0.38*cos(t+k))*3.91);
      float grain=grainField(vec2(d,p.y*0.078),92.0);
      vec3 tint=mix(a,b,k/7.0);
      c+=tint*cloth*(0.046+0.111*fold)*(1.0+0.45*u_complexity*grain);
      c+=pearl*bell(d/(0.14*u_p.y))*u_p.w*(0.042+0.161*key);
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const PROSCENIUM = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),tip=gel(u_pal[3]);
    float hem=p.y-u_p.x+0.27+u_p.y*p.x*p.x;
    float sway=0.094*sin(t+u_seed.w+2.41*p.x);
    vec3 c=velvet(p,fn,1.19,0.89);
    float aa=opticalPixel();
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0;
      float v=hem+sway+0.231*u_p.w*k+0.043*sin(t+4.61*p.x+0.87*k);
      float d=abs(v)-u_p.z;
      float width=0.26+u_p.z*2.21;
      float light=bell((p.x+0.62*cos(t+z*3.51))/width);
      float sheen=bell((v-0.23*u_p.z)/(0.47*u_p.z));
      float visible=smoothstep(k-1.0,k,2.01+4.03*u_complexity);
      vec3 cloth=mix(a,b,z)*(0.034+0.091*light+0.114*sheen);
      float mask=1.0-smoothstep(-aa,aa,d);
      c*=1.0-0.56*visible*exp(-abs(d)*23.4);
      c=mix(c,cloth,mask*visible);
      c+=tip*visible*(0.039+0.26*light)*bell((d+0.002)/(0.002+aa));
    }
    return exposeLight(c,fn);
  }
`;

export const TRANSEPT = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=sgTime();
    vec2 q=p+0.043*orbit(t+u_seed.x);
    float pitch=1.0/u_p.y;
    float id=floor(q.x/pitch);
    vec2 v=vec2(mod(q.x,pitch)-0.5*pitch,q.y-0.137);
    float d=max(sgArch(v,pitch*0.36,0.71),-v.y-0.223);
    float aa=opticalPixel();
    float window=1.0-smoothstep(-aa,aa,d);
    float light=0.56+0.43*cos(2.31*p.x+t+u_seed.w);
    float fog=billow(3.64*p+u_seed.xy+0.38*orbit(t));
    vec3 c=sgAir(p);
    vec3 pane=sgDiamonds(p,1.0/u_p.z,id,u_p.w*0.031);
    c+=pane*window*(0.44+light*0.62);
    c+=gel(u_pal[2])*0.18*bell((d-0.016)*81.11)*light;
    float h=0.146-q.y;
    float across=q.x-u_p.x*h-0.1*sin(t+u_seed.z)*h;
    float local=mod(across,pitch)-0.5*pitch;
    float ray=bell(local/(pitch*0.31))+0.3*bell((local+pitch*0.23)/(pitch*0.094));
    float visible=smoothstep(-0.096,0.14,h);
    vec3 gelTint=sgTint(floor(across/pitch)+u_seed.y);
    c+=gelTint*ray*visible*(0.011+0.26*light)*exp2(1.93*fog);
    c+=sgDust(p,0.19+ray*light*1.36);
    return exposeLight(c,fn);
  }
`;

export const MOSAIC_DIADEM = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=sgTime();
    vec2 p=framePoint(fn);
    float aa=opticalPixel();
    float count=floor(u_p.x+0.5);
    vec2 q=p-vec2(0.0,-u_p.z*0.88);
    q.x+=0.047*cos(t+u_seed.z);
    float radius=u_p.z*0.94+0.144;
    float d=length(q)-radius;
    float a=atan(q.x,q.y+0.00001);
    float sector=PI/count;
    float tile=floor(a/sector+0.5);
    float u=a/sector-tile;
    float peak=u_p.y*(1.0-1.32*abs(u));
    float edge=max(d-peak,-d-0.062);
    float jewel=length(vec2(u*sector*radius,d-peak*0.31))-0.024;
    float rib=(0.5-abs(u))*radius*sector;
    float seam=min(min(abs(edge),rib),abs(jewel));
    vec3 c=sgAir(p);
    vec3 inset=sgGlass(p,seam,0.0027,tile+step(jewel,0.0)*3.26,0.61);
    float point=bell(u*8.67)*bell((d-u_p.y)*64.1);
    float mask=1.0-smoothstep(-aa,aa,edge);
    float light=0.54+0.43*sin(6.1*p.x+t);
    c=mix(c,inset,mask);
    c+=gel(u_pal[2])*0.091*exp(-abs(edge)*21.46);
    c+=gel(u_pal[3])*u_p.w*(0.084+0.38*light)*(sgEdge(edge,0.0026)+point);
    c+=sgDust(p,0.19+0.46*u_complexity);
    return exposeLight(c,fn);
  }
`;

export const ALTAR_LINEN = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=sgTime();
    vec2 p=framePoint(fn);
    vec2 q=turn(u_p.w+0.046*cos(t))*(p+0.087*orbit(t+u_seed.z));
    float pitch=1.0/(u_p.x*(0.78+0.46*u_complexity));
    q.x+=u_p.z*0.36*sin(3.41*q.y+t);
    vec2 grid=q/pitch+u_seed.xy;
    vec2 id=floor(grid);
    vec2 v=fract(grid)-0.5;
    float r=length(v);
    float a=atan(v.y,v.x+0.0001);
    float petals=0.5+0.5*cos(8.0*a);
    float star=r-0.194-u_p.y*petals*petals;
    float rim=0.5-max(abs(v.x),abs(v.y));
    float d=min(rim,min(abs(star),abs(r-0.093)));
    float tile=hash12(id+u_seed.zy)*4.71+2.06*step(star,0.0)+1.31*step(r,0.093);
    vec3 c=sgGlass(q,d*pitch,0.00243,tile,0.47);
    float stitch=0.023*grainField(q,181.4)+0.071*brush(q*vec2(143.2,4.61));
    c*=0.41+stitch+0.26*bell((q.x+0.57*cos(t))*3.47);
    c+=gel(u_pal[3])*sgEdge(star*pitch,0.00173)*0.107;
    c+=sgAir(p);
    return exposeLight(c,fn);
  }
`;

export const FOLLOWSPOT_SNOW = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec3 ice=gel(u_pal[1]),blue=gel(u_pal[2]),day=gel(u_pal[3]);
    float angle=0.49*cos(t+u_seed.y);
    float glow=bell((p.x-angle*(0.61-p.y))/(0.041+0.31*(0.63-p.y)));
    vec3 c=velvet(p,fn,1.37,1.13);
    c+=blue*0.19*glow*exp2(1.63*billow(2.67*p+u_seed.xy+0.26*orbit(t)));
    c+=bulbs(p,fn,7.17*u_p.w,0.39,0.47,0.18,0.66,true)*0.36;
    for(int i=0;i<6;i++){
      float k=float(i);
      float pitch=u_p.x*(1.11+1.24*k);
      float rows=3.0+k;
      vec2 q=p*pitch+u_seed.xw+2.43*k;
      q.x+=u_p.z*pitch*sin(t+1.67*k+2.31*p.y);
      q.y+=u_phase*u_osc*rows+hash12(vec2(floor(q.x),k));
      vec2 id=vec2(floor(q.x),mod(floor(q.y),rows));
      vec2 h=hash22(id+u_seed.wz);
      vec2 d=fract(q)-0.5-0.46*(h-0.5);
      float radius=u_p.y*(0.16+0.51*h.x);
      float aa=0.49*opticalPixel()*pitch;
      float flake=spot(d/(aa+radius))*radius/(aa+radius);
      float edge=1.0-smoothstep(0.186,0.26,length(d));
      float visible=smoothstep(0.94,1.03,h.y+0.16+0.51*u_complexity);
      c+=mix(ice,day,h.x)*edge*visible*flake*(0.14+0.91*glow);
    }
    return exposeLight(c,fn);
  }
`;
