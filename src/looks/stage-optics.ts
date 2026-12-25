// SPDX-License-Identifier: Apache-2.0
import { LENS } from './lens.js';
import { GLASS } from './glass.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

export const FLARE_SWEEP = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift()+u_seed.x;
    vec2 p=framePoint(fn);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),white=gel(u_pal[3]);
    float span=0.13+0.31*u_p.y;
    vec2 source=vec2(span*sin(t)*u_resolution.x/u_resolution.y,0.26+0.064*cos(t));
    vec2 q=p-source;
    float dust=stream(p*vec2(1.71,4.34)+u_seed.yz,vec2(1.54,0.21),drift()+0.21);
    float width=0.0017+0.67/u_resolution.y;
    float x=q.x/(0.34+1.52*u_p.x);
    float streak=bell(q.y/width)*exp(-2.53*abs(x))*0.0042/width;
    float fringe=bell((q.y-0.008)/(width*0.53))*bell((x+0.14)*5.7);
    float corona=exp(-13.82*length(q));
    vec3 c=u_pal[0]+a*(0.012+0.13*spot(q*vec2(1.15,3.39)));
    c+=b*0.137*spot((p+0.69*source)*vec2(1.38,2.91));
    c*=exp2(2.1*dust);
    float pulse=0.65+0.38*u_p.w+0.28*sin(2.0*t+u_seed.w);
    c+=a*(0.54*streak+0.46*corona+0.12*fringe);
    c+=b*0.24*bell((q.y+0.04)*41.8)*bell((x-0.41)*4.6);
    c+=white*pulse*(0.43*streak+0.86*corona+7.2*spot(q*vec2(24.5,112.3)));
    c+=white*1.85*pulse*starburst(q,0.177,0.0);
    // Reflections lie along the line through the light and optical centre.
    for(int i=0;i<11;i++){
      float k=float(i);
      vec2 seed=hash22(u_seed.yz+k);
      float spacing=(0.53+u_p.z)*(-1.41+2.17*seed.x);
      float radius=0.012+0.18*seed.y*seed.y;
      vec2 f=(p-spacing*source)*vec2(0.89,1.23)/radius;
      float haze=0.066+0.31*seed.y;
      float disc=pupil(f,vec2(0),haze);
      float red=pupil(f-0.36*source,vec2(0),haze);
      float green=pupil(f+0.46*source,vec2(0),haze);
      float value=(0.051+0.25*(1.0-seed.y))*(0.31+u_complexity);
      c+=value*(b*red+a*green+white*0.27*disc)*pulse;
    }
    c+=stars(p+0.033*orbit(t),16.2,1.38,t,0.67*u_complexity,0.29,white);
    return exposeLight(c,fn);
  }
`;

export const EQUALIZER = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 c=u_pal[0];
    float fog=brush(p*vec2(2.33,3.4)+u_seed.xz+0.27*orbit(t));
    for(int i=0;i<2;i++){
      float k=float(i);
      float pitch=23.6+27.0*u_complexity+11.7*k;
      vec2 q=p;
      q.y+=0.213+0.125*u_p.w*k;
      float col=floor(q.x*pitch);
      float x=(col+0.5)/pitch;
      float d=fract(q.x*pitch)-0.5;
      float lane=5.86*x+t+u_seed.y;
      float a1=sin(lane+0.72*k)+0.67*sin(2.11*x-2.0*t);
      float a2=sin(18.1*x-t+0.18)+0.63*cos(41.9*x+3.0*t+k);
      float energy=0.16*abs(a1+0.84*a2*u_p.y)+0.031;
      float rise=(0.24+0.89*u_p.x)*energy;
      float height=abs(q.y)*(1.0+0.45*step(q.y,0.0));
      float line=1.0-smoothstep(rise-0.006,rise+0.006,height);
      float lamps=smoothstep(-0.96,0.04,cos(466.0*q.y));
      float cells=mix(0.47+0.53*lamps,0.82,smoothstep(0.16,0.51,74.17*opticalPixel()));
      float width=0.088+0.24*u_p.z;
      float aa=0.64*pitch*opticalPixel();
      float led=(1.0-smoothstep(width-aa,width+aa,abs(d)))*width/max(width,aa);
      float peak=bell((height-rise-0.019)/0.0027);
      float tail=exp(-height*4.4)*(0.25+0.75*smoothstep(-0.14,0.0,q.y));
      float lift=spot(vec2(d*1.69,height/(0.117+rise)));
      vec3 hue=dye(a,b,0.53+0.49*cos(3.41*x+t+1.81*k));
      vec3 body=mix(hue,white,0.37*smoothstep(0.048,0.28,height));
      float gain=(i==0?1.0:0.29)*(1.08+0.37*sin(lane));
      c+=gain*(1.42*body*line*led*tail*cells+white*peak*led*0.46+hue*0.21*lift*tail);
      c+=hue*(0.007+0.061*bell(4.4*q.y))*exp2(1.62*fog);
    }
    return exposeLight(balanceGel(c,mix(a,b,0.5),fn),fn);
  }
`;

export const ARCH_FRAMES = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=p-vec2(-0.19*u_resolution.x/u_resolution.y,-0.082);
    float r=length(vec2(q.x,max(q.y,0.0)));
    float angle=atan(max(q.y,0.0),q.x+0.00001);
    float radius=0.21+0.38*u_p.x;
    float pitch=(0.059+0.104*u_p.y)*(1.39-0.78*u_complexity);
    float grain=grainField(p,829.0);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),white=gel(u_pal[3]);
    float back=brush(p*vec2(2.48,2.13)+u_seed.yz+0.19*orbit(t));
    vec3 c=u_pal[0]+dye(a,b,smoothstep(0.14,1.02,fn.y+0.29*back))*(0.024+0.13*spot(q*3.7));
    for(int i=0;i<8;i++){
      float k=float(i);
      float x=radius+k*pitch+0.029*sin(t+0.59*k);
      float d=r-x;
      float aa=0.71/u_resolution.y;
      float shadow=exp(-abs(d)*(17.9+24.7*u_p.z));
      float bevel=bell(d/(aa+0.0019));
      float key=0.44+0.41*cos(angle+0.39*k+u_seed.x+t);
      float hot=bell(4.93*(angle+q.y-1.76-1.06*sin(t+0.53*k)));
      vec3 hue=mix(a,b,0.53+0.45*cos(0.86*k-u_seed.z));
      vec3 board=hue*(0.063+0.34*key)*(0.53+0.47*smoothstep(0.0,pitch,d));
      board+=0.029*white*hot;
      c*=1.0-shadow*0.83;
      c=mix(c,board,smoothstep(-aa,aa,d));
      c+=white*(0.63*bevel+0.14*bell((d+0.011)/(aa+0.0011)))*u_p.w*(0.14+hot+key);
    }
    c*=1.0+grain*(0.16+0.27*u_complexity);
    return exposeLight(c,fn);
  }
`;
export const GLASS_SLATS = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float angle=0.73*(u_p.z-0.5)+0.064*sin(t);
    vec2 q=turn(angle)*p;
    float width=0.068+0.277*u_p.x;
    float index=q.x/width+0.16*sin(t+u_seed.x);
    float local=fract(index)-0.5;
    float shift=(0.031+0.31*u_p.y)*sin(1.51*floor(index)+t+u_seed.w);
    vec2 axis=vec2(cos(angle),-sin(angle));
    float rim=0.5-abs(local);
    float aa=0.61/(u_resolution.y*width);
    vec2 pos=p+axis*(shift+width*local*0.62)+vec2(0,shift*0.53);
    vec3 c=splitRay(pos,axis*(0.014+0.043*u_complexity));
    vec2 offset=axis*0.056;
    vec3 blur=0.5*(lamp(pos+offset)+lamp(pos-offset));
    c=mix(c,blur+0.035*gel(u_pal[2]),0.68*u_p.w);
    float reflection=0.5+0.48*sin(3.86*pos.y+t+shift);
    c+=gel(u_pal[1])*(0.031+0.18*bell(rim*11.8))*reflection;
    c+=gel(u_pal[3])*0.37*bell(rim/(0.0083+aa))*reflection;
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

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
