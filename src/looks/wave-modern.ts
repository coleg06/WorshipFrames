// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { LENS } from './lens.js';
import { GLASS, STUDIO_LIGHT } from './glass.js';
import { STARS } from './cosmos.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { ATMOSPHERE } from './atmosphere.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const HORIZON_PLANES_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  float summit(float x,float k) {
    vec2 h=hash22(vec2(x+u_seed.z,3.5*k));
    return 0.14*(h.x-0.5)+0.082*cos(1.78*x+k+u_seed.w);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 cool=gel(u_pal[1]),coral=gel(u_pal[2]),lamp=gel(u_pal[3]);
    float haze=stream(p*vec2(3.1,12.7)+u_seed.xy,vec2(2.23,0.14),drift()+0.24);
    float x=p.x+0.39+0.17*cos(t);
    float side=bell(2.63*x);
    vec3 c=cool*(0.059+0.057*exp2(2.21*haze));
    c+=coral*u_p.y*(0.067+0.16*exp2(1.45*haze))*bell((p.y-0.13)*4.21);
    c+=lamp*side*0.38*u_p.y*exp(-3.72*abs(p.y-0.12));
    float aa=1.23/u_resolution.y;
    for(int i=0;i<7;i++){
      float k=float(i);
      float span=u_p.x*(0.078+0.026*k)/(0.76+0.48*u_complexity);
      float u=(p.x+0.031*k*sin(t)+0.031*cos(t+0.77*k))/span+u_seed.x+k*6.77;
      float id=floor(u),f=fract(u);
      float a=summit(id,k),b=summit(id+1.0,k);
      float h=0.106-0.093*k+mix(a,b,f);
      float z=h-p.y;
      float density=bell(8.21*(z-0.086-0.062*haze));
      float tone=(0.93-0.12*k);
      vec3 face=mix(cool,coral,0.18+0.74*tone);
      // Use the ridge slope along a receding facet, so the light
      // breaks diagonally across the hillside instead of in columns.
      float faceU=u+z*(0.29+0.36*cos(2.43*k))/span;
      float v0=floor(faceU);
      float slope=summit(v0+1.0,k)-summit(v0,k);
      float light=smoothstep(-0.051,0.096,slope);
      face*=tone*(0.069+0.197*light);
      face+=mix(coral,lamp,0.32)*density*tone*0.22*u_p.z*exp2(1.71*haze);
      face+=lamp*side*bell(z*81.4)*u_p.y*0.24*tone;
      c=mix(c,face,smoothstep(-aa,aa,z));
    }
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const LIGHT_BARS_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float pitch=u_p.x/(0.74+0.52*u_complexity);
    float mist=stream(p*vec2(3.1,4.81)+u_seed.xy,vec2(1.63,-0.39),drift()+0.26);
    vec3 cool=gel(u_pal[1]),hot=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=cool*(0.006+0.014*exp2(2.43*mist));
    vec3 filament=vec3(0);
    float aa=0.68*opticalPixel();
    for(int i=0;i<3;i++){
      float k=float(i);
      float side=i==1?-1.0:1.0;
      float space=pitch*(1.0+0.55*k);
      float angle=0.013+0.013*k;
      vec2 q=turn(angle*side)*p;
      float x=q.x/space+u_seed.z+0.17*sin(t+2.34*k);
      float lane=floor(x);
      vec2 h=hash22(vec2(lane,k)+u_seed.yw);
      float anglePhase=t+1.73*h.x+0.79*lane;
      float y=side*q.y-0.51+0.35*h.x+0.21*sin(anglePhase);
      float d=(fract(x)-0.5)*space;
      float width=0.26*space*u_p.y*(0.44+0.71*h.y);
      float end=abs(y)-(0.152+0.21*h.y);
      float edge=max(abs(d)-width,end);
      float focus=aa+0.0016*k*k;
      float rod=1.0-smoothstep(-focus,focus,edge);
      float core=bell(d/(0.0019+focus))*(1.0-smoothstep(-focus,focus,end))*0.0019/(0.0019+focus);
      float glow=exp(-max(0.0,edge)*39.0)*bell(d/(0.25*space));
      float flare=bell((y+0.08*cos(2.0*t+h.y))*11.22);
      float value=(0.53+0.46*cos(anglePhase))*(0.26+1.82*flare);
      vec3 light=mix(cool,hot,0.22+0.78*h.y);
      c+=light*(0.43*rod+glow*u_p.z*exp2(mist*1.28))*value/(1.0+2.35*k);
      float lip=bell(end/(0.0021+focus))*bell(d/(0.72*width+focus));
      // A thin live emitter stays sharp inside the luminous acrylic.
      // Normalize by the pixel footprint to avoid a flicker as it moves.
      filament+=mix(hot,tip,0.78*flare)*value*core*(1.61-0.52*k);
      filament+=tip*(0.009+0.64*flare)*lip*0.0021/(0.0021+focus);
      c+=hot*glow*glow*u_p.z*value*0.21;
    }
    // Keep the crisp ends of the lamps outside the central lyric area.
    float shoulder=1.0-smoothstep(0.26,0.48,abs(p.y));
    float mono=smoothstep(0.39,0.79,luma709(hot));
    float crowding=1.0-smoothstep(0.58,1.61,u_resolution.x/u_resolution.y);
    filament*=1.0-0.16*mono-0.27*crowding;
    c*=diffuseKey(fn);
    return u_pal[0]+0.84*exposeLight(c/(1.0+0.86*shoulder*luma709(c)),fn)+filament;
  }
`;

const CONTOUR_LINES_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 m=orbit(TAU*drift())*reach();
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.41)*p*u_p.x+u_seed.xy;
    float river=brush(q*1.81-0.26*m);
    float range=brush(q*1.12+0.49*m+0.27*river);
    float ridges=brush(q*2.48+0.16*m+0.21*range);
    float elevation=0.63*range+0.17*river+0.08*ridges+0.39*p.y;
    float h=elevation*u_p.y*(1.19+0.84*u_complexity);
    float aa=max(0.0001,fwidth(h));
    float w=clamp(0.112*u_p.z*aa/u_pxScale,0.014,0.1);
    float line=bell((fract(h+0.5)-0.5)/(0.47*aa+w))*w/(w+0.36*aa);
    float major=bell((fract(h*0.2+0.5)-0.5)/(0.15*aa+0.24*w))*w/(w+0.29*aa);
    float glint=bell((p.x-0.61*sin(TAU*drift()+0.44)-0.3*p.y)*2.1);
    vec3 green=gel(u_pal[1]),ink=gel(u_pal[2]),foil=gel(u_pal[3]);
    vec3 c=mix(green,ink,smoothstep(-0.43,0.62,elevation))*(0.051+0.047*river);
    c*=exp2(elevation*1.49);
    c+=ink*line*u_p.w*(1.11+2.22*glint);
    c+=foil*major*u_p.w*(2.3+5.1*glint);
    c*=0.91+0.12*brush(p*254.2+u_seed.xz);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const BRUSHED_BRONZE_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float px=1.0/u_resolution.y;
    vec2 q=turn(0.49+0.76*u_p.z)*p;
    float scale=0.71+0.63*u_complexity;
    vec2 grain=q*vec2(2.4,0.88*u_outputRes.y/u_p.x)*scale;
    float brushwork=brush(grain+u_seed.zw)+0.52*brush(vec2(0.31*grain.x,6.2*grain.y));
    vec3 steel=gel(u_pal[1]),copper=gel(u_pal[2]),light=gel(u_pal[3]);
    float y=q.y+0.13*sin(1.83*q.x+u_seed.z)+brushwork*0.00067;
    float cell=floor(y*3.3);
    float v=fract(y*3.3);
    float tilt=0.063*cell+0.092*sin(cell+u_seed.y);
    float flag=q.x+tilt+0.6*sin(t+0.874)+0.31*v+0.023*brushwork;
    float spec=bell(flag*3.87/u_p.y);
    float bevel=exp(-abs(v-0.014)/(0.011+2.8*px));
    float rim=bell((flag-0.17)*19.32);
    vec3 metal=mix(steel,copper,0.29+0.47*v);
    vec3 c=metal*(0.064+0.16*bell(flag*1.76)+0.088*cos(v*2.34));
    c+=mix(copper,light,0.54+0.29*u_p.z)*(0.43*spec+0.38*bevel*rim+0.09*rim);
    c*=0.22+0.78*smoothstep(0.0,0.19+px,1.0-v);
    c+=light*bevel*(0.033+0.47*spec);
    c*=exp2(brushwork*(0.53-0.27*u_p.z)*(1.0-0.42*u_cameraSafe));
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const FOLDED_PAPER_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    float pitch=u_p.x/(0.75+0.5*u_complexity);
    vec2 q=turn(0.29)*p;
    float r=sin(1.83*q.y+u_seed.z);
    float x=q.x/pitch+0.27*r+u_seed.x;
    float y=abs(q.y+0.14*sin(x*0.71+t)*u_p.z);
    x+=y*0.42*u_p.y;
    float side=fract(x);
    float ridge=1.0-abs(2.0*side-1.0);
    float fuzz=brush(p*vec2(82.1,187.0)+u_seed.zw);
    float spec=bell((q.x+0.1*r+u_p.z*1.43*sin(t)+0.17*floor(x))*2.81);
    float tint=0.41+0.57*hash12(vec2(floor(x),u_seed.w));
    vec3 dark=gel(u_pal[1]),paper=gel(u_pal[2]),edge=gel(u_pal[3]);
    vec3 stock=mix(dark,paper,tint);
    float light=0.77+0.37*sin(t+0.53*floor(x));
    float face=1.0-smoothstep(0.49,0.51,side);
    float occlusion=0.12+0.88*pow(max(0.0,ridge),0.26*u_p.y);
    vec3 c=stock*occlusion*(0.034+0.091*ridge+0.21*face*light);
    c+=edge*spec*(0.15*face+0.12*ridge)*light;
    c+=edge*bell((side-0.5)*94.16)*(0.12+0.32*spec);
    c*=1.0+0.29*fuzz*(1.0-0.57*u_cameraSafe);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const SPECTRAL_CURTAIN_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    vec2 m=reach()*orbit(t);
    float pitch=u_p.x/(0.83+0.34*u_complexity);
    float arc=p.y+0.12*sin(t+2.51*p.x);
    float b=brush(p*vec2(1.7,1.31)+u_seed.wy+0.49*m);
    float x=p.x+0.21*u_p.y*b+0.06*m.x;
    float u=TAU*x/pitch+u_seed.z+0.67*arc*arc;
    float v=u+0.48*sin(1.82*u-0.18*p.y);
    float fold=0.5-0.5*cos(v);
    float slope=sin(v)*(1.0+0.74*cos(1.82*u-0.18*p.y));
    float key=bell((p.x+0.49*sin(t)-0.17*p.y)*1.94);
    float sheen=bell((slope-0.64*cos(t))*1.93);
    float nap=brush(vec2(x*351.0,p.y*77.3)+u_seed.xw);
    float spec=sheen*fold*key;
    vec3 deep=gel(u_pal[1]),silk=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=deep*(0.017+0.038*fold)+silk*fold*(0.074+0.189*key);
    c+=mix(silk,tip,0.42)*spec*u_p.z*0.31;
    c+=tip*bell((slope-0.12)*6.43)*key*fold*u_p.z*0.061;
    c*=exp2(1.76*b*u_p.y+0.28*nap);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const AURORA_RIBBON_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float signY=u_p.z>0.5?-1.0:1.0;
    p.y*=signY;
    float air=stream(p*vec2(2.6,4.1)+u_seed.zy,vec2(2.02,0.39),u_phase*u_osc+0.23);
    vec3 dark=gel(u_pal[1]),color=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=u_pal[0]+dark*(0.029+0.086*exp2(1.77*air));
    for(int i=0;i<7;i++){
      float k=float(i);
      float key=sin(3.63*p.x+t+0.36*k);
      float bend=0.073*sin(p.x*2.44+u_seed.y+t)+0.063*cos(4.12*p.x-0.198*k-t);
      float y=p.y+0.38-0.039*k-bend-0.094*key;
      float width=u_p.x*(0.7+1.2*abs(key));
      float aa=0.72/u_resolution.y;
      float rim=bell(y/(0.002+aa))*0.002/(0.002+aa);
      float ribbon=bell((y-0.17*width)/width)*smoothstep(-aa-0.009,0.018,y);
      float sparkle=bell((p.x-0.67*sin(t+2.18*k))*3.21);
      vec3 dye=mix(color,light,sparkle*0.76);
      float darkening=0.21*ribbon+0.26*exp(-abs(y+0.008)*37.0);
      c*=1.0-darkening;
      c+=dye*u_p.y*(0.23+0.64*sparkle)*(0.61*ribbon+0.58*rim);
    }
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

const ECLIPSE_RIM_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(t);
    float aa=0.86/u_resolution.y;
    vec2 center=vec2(u_p.z*u_resolution.x/u_resolution.y,-0.317)+0.028*m;
    vec2 v=p-center;
    float radius=u_p.x*0.91;
    float d=length(v)-radius;
    vec2 n=v/max(length(v),0.001);
    vec2 sun=vec2(-sin(0.034+0.43*sin(t)),cos(0.034+0.43*sin(t)));
    float side=dot(n,sun);
    float arc=smoothstep(-0.13,1.0,side);
    float scatter=billow(n*12.6+u_seed.zy+0.68*m);
    float dust=stream(p*vec2(4.71,6.31)+u_seed.yw,vec2(1.18,0.27),drift()+0.174);
    vec3 night=gel(u_pal[1]),air=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 sky=u_pal[0]+night*(0.013+0.053*exp2(2.34*dust));
    sky+=stars(p+0.069*m,47.32,11.7,t,0.34*u_complexity,0.62,key);
    float limb=exp(-abs(d)*0.31/u_p.y)*arc;
    sky+=air*limb*exp2(1.33*scatter)*0.52;
    float crater=billow(v*6.32+u_seed.zw+0.16*m);
    vec3 planet=u_pal[0]+night*(0.008+0.029*exp2(1.87*crater))*arc;
    planet+=air*bell(d*4.94)*exp2(1.42*crater)*arc*0.092;
    vec3 c=mix(planet,sky,smoothstep(-aa,aa,d));
    c+=mix(air,key,arc)*(0.031+0.75*arc)*bell(d/(u_p.y*0.41+aa));
    c+=key*bell(d/(aa+0.0023))*0.0031/(aa+0.0031)*arc;
    vec2 q=v-radius*sun;
    c+=key*spot(q*11.3)*0.73;
    float margin=smoothstep(0.24,0.49,abs(p.y));
    c/=1.0+0.86*(1.0-margin)*luma709(c);
    float star=starburst(q,0.247,0.21);
    return exposeLight(c,fn)+key*(0.33*star+0.28*star*star);
  }
`;

const ARCH_COLONNADE_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float aa=1.02/u_resolution.y;
    float pitch=u_p.x/(0.85+0.3*u_complexity);
    float walk=0.15*sin(t+0.31);
    float seed=sin(u_seed.w);
    float x=(p.x+0.043*seed)/pitch+0.5;
    float u=(fract(x)-0.5)*pitch;
    float z=0.125;
    float r=pitch*0.405;
    float arch=length(vec2(u/r,max(0.0,p.y-z)/u_p.y))-1.0;
    float d=arch*r;
    vec2 st=p*vec2(3.1,8.33)+u_seed.yz;
    float sky=stream(st,vec2(1.37,0.33),drift()+0.15);
    vec3 stone=gel(u_pal[1]),dusk=gel(u_pal[2]),key=gel(u_pal[3]);
    float sun=bell((p.x+0.48-walk)*2.11);
    vec3 view=stone*(0.174+0.043*sky)+dusk*exp2(2.03*sky)*(0.16+0.18*sun);
    view+=key*bell((p.y-0.082)*5.41)*(0.16+0.39*sun);
    for(int i=0;i<4;i++){
      float k=float(i);
      float h=0.031-0.071*k+0.073*brush(vec2(3.8*p.x+u_seed.z+k,0.35*k));
      view=mix(stone*(0.039+0.039*(3.0-k)),view,smoothstep(h-aa,h+aa,p.y));
    }
    float light=0.35+0.49*sun+0.12*sin(t+1.93*floor(x));
    float grain=brush(p*83.3+u_seed.xy);
    vec3 wall=stone*(0.018+0.051*light)*(1.0+0.21*grain);
    float bevel=bell((d-0.012)*149.0)+0.32*bell((d-0.03)*217.0);
    float cornice=bell((p.y-z)*122.0);
    wall+=dusk*exp(-abs(d)*26.2)*0.096*light;
    wall+=key*light*0.27*(bevel+0.21*cornice)*u_p.z;
    vec3 c=mix(view*u_p.z,wall,smoothstep(-aa,aa,d+0.013*cornice));
    float floorY=p.y+0.286;
    float q=(p.x+floorY*(0.63+walk))/pitch;
    float shadow=abs(fract(q+0.5)-0.5);
    vec3 floorColor=stone*0.037+dusk*0.064;
    floorColor+=key*(1.0-smoothstep(0.29,0.44,shadow))*0.51*sun*u_p.z;
    floorColor*=1.0+0.27*grain;
    floorColor*=0.36+0.64*smoothstep(0.0,0.063,-floorY);
    c=mix(floorColor,c,smoothstep(-aa,aa,floorY));
    float shaft=bell((p.x-0.41*p.y+0.48-walk)*4.4);
    c+=key*shaft*exp2(1.67*sky)*u_p.z*0.076;
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const PRISM_FLUTES_SOURCE = ATMOSPHERE + glsl`
  // A long studio softbox seen through polished, bevel-ground glass.
  // The grooves stay registered to the seed while the illumination travels.
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec4 seed = u_seed / 64.0;
    float t = u_theta*u_osc;
    float angle = 0.44*(seed.z-0.5);
    vec2 across = vec2(cos(angle),sin(angle));
    float pitch = max(u_p.x/wfDensity(),mix(40.0,56.0,u_cameraSafe)/u_outputRes.y);
    float coord = dot(p,across)/pitch + seed.x;
    float panel = floor(coord);
    float face = fract(coord)-0.5;
    vec2 h = hash22(vec2(panel,u_seed.w));
    float bevel = 0.075 + 0.080*h.x;
    float edge = 0.5-abs(face);
    float aa = min(0.1,0.9/(pitch*u_resolution.y));
    float cut = 1.0-smoothstep(bevel-aa,bevel+aa,edge);
    // Air-to-glass refraction. Polish rounds the shoulder and produces a
    // narrow moving reflection where the bevel meets the broad face.
    float curve = 1.0-smoothstep(0.0,bevel+aa,edge);
    float tilt = sign(face)*(0.49*cut+0.26*curve) + 0.22*face + 0.13*(h.y-0.5);
    vec3 normal = vec3(across*sin(tilt),cos(tilt));
    vec3 ray = refract(vec3(0.0,0.0,-1.0),normal,1.0/1.51);
    vec2 q = p + ray.xy * (1.34*u_p.y);
    float key = 0.72*sin(t+u_seed.y)+0.32*(seed.w-0.5);
    float d = q.x - key - 0.46*q.y;
    float beam = exp(-19.0*d*d);
    float fill = exp(-9.0*pow(abs(q.x+0.72*key+0.52*q.y),2.0));
    float cloud = airCloud(3.2*q+u_seed.xz+0.36*airWind(t));
    vec3 tint = airTint(u_pal[1]);
    vec3 light = mix(airTint(u_pal[2]),airTint(u_pal[3]),0.48);
    vec3 col = u_pal[0]+tint*(0.016+0.085*fill);
    col += light*beam*exp2(2.7*cloud)*(0.15+0.19*cut)*(0.73+0.60*q.y);
    float gleam = exp(-48.0*pow(abs(tilt-0.43*key+0.08*p.y),2.0));
    float lip = exp(-abs(edge-bevel)/max(0.009,aa));
    float source = exp(-4.0*pow(abs(p.x-key-0.46*p.y),2.0));
    col *= 0.54+0.46*smoothstep(0.0,0.012+aa,edge);
    col += light*u_p.z*(gleam*0.12+lip*(0.053+0.74*source));
    return airExpose(col,fn);
  }
`;

const RAIN_GLASS_SOURCE = GLASS + LIGHT_RESPONSE + glsl`
  // Each lane repeats after an integer number of drops. Their centres
  // can wobble freely within a lane without changing the looping period.
  vec3 droplets(vec2 p,float pitch,float seed,float fall){
    vec2 q=p/vec2(pitch,pitch*2.06*u_p.y)+seed;
    float lane=floor(q.x);
    vec2 laneHash=hash22(vec2(lane,seed)+u_seed.xw);
    float period=fall+floor(5.0*laneHash.y);
    float cycle=drift()*period;
    q.y+=cycle+laneHash.x*2.17+0.041*sin(TAU*cycle+9.72*laneHash.y);
    vec2 cell=vec2(lane,mod(floor(q.y),period));
    vec2 h=hash22(cell+u_seed.zy+seed);
    vec2 v=fract(q)-0.5;
    v.x+=0.31*(h.x-0.5)+0.037*sin(11.0*v.y+3.6*laneHash.y);
    v.y*=1.62;
    v.y+=0.21*(h.y-0.5);
    float cover=smoothstep(0.39,0.68,h.y+0.17*u_complexity);
    float radius=0.046+0.174*h.x;
    float width=0.79/(u_resolution.y*pitch);
    vec2 u=v*vec2(1.0+0.78*v.y,0.91);
    float d=length(u);
    float body=1.0-smoothstep(radius-width,radius+width,d);
    float rim=bell((d-radius)/(0.019+width));
    float tail=bell(v.x/(0.024+0.18*radius))*smoothstep(0.0,0.22,v.y)*(1.0-smoothstep(0.21,0.68,v.y));
    float shine=spot((v-vec2(0.39,-0.47)*radius)/(0.034+width))*0.032/(width+0.032);
    float inside=1.0-smoothstep(0.222,0.272,abs(v.x));
    return vec3(body*v/radius,0.52*rim+0.18*tail+1.71*shine)*cover*inside;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec3 drops=droplets(p,u_p.x,4.96,3.0);
    drops+=0.46*droplets(p,u_p.x*0.438,1.54,3.0);
    vec3 blurred=lamp(p)*0.26;
    for(int i=0;i<8;i++){
      float a=float(i)*2.4;
      blurred+=lamp(p+0.057*vec2(cos(a),sin(a))*sqrt(0.3+float(i)))*0.0925;
    }
    vec3 light=lamp(p-0.24*drops.xy);
    float mist=billow(p*vec2(5.7,3.6)+u_seed.xw+0.16*orbit(t));
    vec3 c=blurred*0.39+gel(u_pal[1])*(0.018+0.028*exp2(1.72*mist));
    c+=gel(u_pal[2])*0.24*spot((p+vec2(0.48,0.19)-0.115*orbit(t))*vec2(2.7,4.2));
    c=mix(c,light,clamp(length(drops.xy)*1.39,0.0,1.0)*u_p.z);
    c+=(gel(u_pal[3])+1.67*light)*drops.z*u_p.z*0.57;
    c*=diffuseKey(fn);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

const STARFIELD_DRIFT_SOURCE = LENS + LIGHT_RESPONSE + glsl`
  vec2 beacon(vec2 cell,float t,float seed){
    vec2 h=hash22(cell+u_seed.xy+seed);
    return 0.5+(h-0.5)*0.68+0.082*vec2(sin(t+5.29*h.x),cos(t+4.23*h.y));
  }
  float segment(vec2 p,vec2 v){
    return length(p-v*clamp(dot(p,v)/max(0.0001,dot(v,v)),0.0,1.0));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float px=0.72/u_resolution.y;
    vec3 deep=gel(u_pal[1]),blue=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=velvet(p,fn,1.91*u_p.z,1.04)+deep*0.029;
    c+=stars(p+0.051*m,38.0,17.9,t,0.31+0.46*u_complexity,u_p.y*0.94,key);
    c+=stars(p-0.029*m,87.0,11.8,t,0.18+0.39*u_complexity,u_p.y*0.42,blue);
    float pitch=0.37/(0.76+0.48*u_complexity);
    vec2 grid=(p+0.034*m)/pitch+u_seed.xw;
    vec2 cell=floor(grid);
    // A link can enter a cell only through one of its four neighbours.
    // Evaluate it from both sides using the same owner and fade.
    vec2 a=beacon(cell,t,8.14);
    vec2 v=(fract(grid)-a)*pitch;
    vec2 h=hash22(cell+u_seed.zy);
    for(int i=0;i<4;i++){
      vec2 axis=i<2?vec2(1,0):vec2(0,1);
      vec2 stepCell=i%2==0?axis:-axis;
      vec2 b=stepCell+beacon(cell+stepCell,t,8.14)-a;
      float fade=1.0-smoothstep(0.59,1.21,length(b));
      float d=segment(v,b*pitch);
      float fil=bell(d/(0.00092+px))*0.0014/(0.001+px);
      vec2 origin=min(cell,cell+stepCell);
      vec3 tint=mix(blue,key,0.17+0.83*hash12(origin+u_seed.zy));
      c+=tint*fil*fade*u_p.y*0.54;
    }
    float r=(0.25+0.63*h.y)*u_p.x;
    float light=0.71+0.29*sin(t+8.12*h.y);
    vec2 edge=0.5-abs(fract(grid)-0.5);
    float clip=smoothstep(0.0,0.076,min(edge.x,edge.y));
    c+=mix(blue,key,h.x)*light*u_p.y*clip*(spot(v/(r+px))*1.36+0.13*spot(v/(r*4.2)));
    c+=bulbs(p+0.039*m,fn,1.16,0.64,0.39,0.37,0.13,false)*0.41*u_p.y;
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

/** IDs 25..36 are permanent; array position is never serialized. */
export const WAVE_MODERN_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 25, slug: 'horizon-planes', name: 'Horizon Planes', family: 'form',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('period', 'Ridge span', 1.2, 3.6, 2.4, true),
      param('dusk', 'Dusk light', 0, 1, 0.65, true),
      param('mist', 'Valley mist', 0, 1, 0.4, false),
    ],
    fragmentSource: HORIZON_PLANES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['modern', 'landscape', 'parallax', 'prayer'],
  },
  {
    id: 26, slug: 'light-bars', name: 'Kinetic Lightbars', family: 'form',
    version: 2, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 25, defaultFinishId: 0,
    params: [
      param('pitch', 'Bar spacing', 0.08, 0.3, 0.16, true),
      param('width', 'Bar width', 0.12, 0.4, 0.24, true),
      param('glow', 'Stage glow', 0, 1, 0.45, false),
    ],
    fragmentSource: LIGHT_BARS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['praise', 'kinetic', 'led', 'modern'],
  },
  {
    id: 27, slug: 'contour-lines', name: 'Topographic Drift', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.045, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.5, bitrateBoost: 1.15,
    defaultPaletteId: 28, defaultFinishId: 0,
    params: [
      param('scale', 'Terrain scale', 0.6, 2.2, 1.2, true),
      param('bands', 'Contour count', 5, 14, 9, true),
      param('lineWidth', 'Line width', 3, 8, 4, false, { unit: 'px' }),
      param('contrast', 'Contour contrast', 0.04, 0.25, 0.18, false),
    ],
    fragmentSource: CONTOUR_LINES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['topographic', 'architectural', 'sermon', 'quiet'],
  },
  {
    id: 28, slug: 'brushed-bronze', name: 'Brushed Metal', family: 'material',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 27, defaultFinishId: 0,
    params: [
      param('pitch', 'Brush pitch', 8, 20, 11, false, { unit: 'px' }),
      param('keyWidth', 'Key light width', 0.35, 1.2, 0.7, true),
      param('satin', 'Satin relief', 0, 1, 0.6, true),
    ],
    fragmentSource: BRUSHED_BRONZE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['metal', 'satin', 'modern', 'warm'],
  },
  {
    id: 29, slug: 'folded-paper', name: 'Paper Folds', family: 'material',
    version: 2, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 33, defaultFinishId: 0,
    params: [
      param('pitch', 'Pleat width', 0.16, 0.55, 0.3, true),
      param('relief', 'Fold depth', 0.3, 1.6, 0.9, true),
      param('swing', 'Light travel', 0.1, 0.7, 0.4, false),
    ],
    fragmentSource: FOLDED_PAPER_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['paper', 'architectural', 'acoustic', 'sermon'],
  },
  {
    id: 30, slug: 'spectral-curtain', name: 'Velvet Curtain', family: 'current',
    version: 2, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.035, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 29, defaultFinishId: 0,
    params: [
      param('pitch', 'Curtain folds', 0.18, 0.6, 0.32, true),
      param('billow', 'Billow', 0.1, 0.9, 0.4, true),
      param('light', 'Velvet light', 0.4, 1, 0.8, false),
    ],
    fragmentSource: SPECTRAL_CURTAIN_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['velvet', 'sanctuary', 'worship', 'evening'],
  },
  {
    id: 31, slug: 'aurora-ribbon', name: 'Soft Ribbon', family: 'current',
    version: 2, composition: 'horizon', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 30, defaultFinishId: 0,
    params: [
      param('width', 'Silk width', 0.018, 0.07, 0.035, true),
      param('light', 'Ribbon light', 0.3, 1, 0.7, true),
      param('placement', 'Upper third', 0, 1, 0, false, { integer: true }),
    ],
    fragmentSource: AURORA_RIBBON_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['silk', 'ribbon', 'prayer', 'calm'],
  },
  {
    id: 32, slug: 'eclipse-rim', name: 'Soft Rim', family: 'form',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('radius', 'Celestial scale', 0.42, 0.9, 0.64, true),
      param('width', 'Atmosphere width', 0.012, 0.055, 0.025, true),
      param('offset', 'Horizontal framing', -0.45, 0.45, 0.28, false),
    ],
    fragmentSource: ECLIPSE_RIM_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['celestial', 'rim', 'conference', 'modern'],
  },
  {
    id: 33, slug: 'arch-colonnade', name: 'Cloister Arches', family: 'form',
    version: 2, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('pitch', 'Arch spacing', 0.38, 0.95, 0.62, true),
      param('height', 'Vault rise', 0.12, 0.38, 0.26, true),
      param('light', 'Grazing light', 0.3, 1, 0.75, false),
    ],
    fragmentSource: ARCH_COLONNADE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['cloister', 'architectural', 'sanctuary', 'warm'],
  },
  {
    id: 34, slug: 'prism-flutes', name: 'Beveled Glass', family: 'pane',
    version: 2, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('pitch', 'Panel width', 0.12, 0.4, 0.24, true),
      param('refraction', 'Glass depth', 0.2, 1.5, 0.8, true),
      param('sheen', 'Bevel sheen', 0, 1, 0.5, false),
    ],
    fragmentSource: PRISM_FLUTES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'beveled', 'architectural', 'modern'],
  },
  {
    id: 35, slug: 'rain-glass', name: 'Quiet Rain', family: 'pane',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('pitch', 'Trail spacing', 0.035, 0.12, 0.065, true),
      param('period', 'Condensation length', 0.6, 1.6, 1.1, true),
      param('glass', 'Glass relief', 0.2, 1, 0.65, false),
    ],
    lightSource: STUDIO_LIGHT, fragmentSource: RAIN_GLASS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['rain', 'window', 'prayer', 'evening'],
  },
  {
    id: 36, slug: 'starfield-drift', name: 'Soft Constellation', family: 'haze',
    version: 2, composition: 'field', channels: ['W', 'E'],
    nativeRate: 0.025, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.06, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 25, defaultFinishId: 0,
    params: [
      param('radius', 'Bokeh radius', 0.006, 0.024, 0.011, true),
      param('light', 'Dust light', 0.2, 0.8, 0.5, true),
      param('haze', 'Stage haze', 0, 1, 0.4, false),
    ],
    fragmentSource: STARFIELD_DRIFT_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['haze', 'bokeh', 'parallax', 'minimal'],
  },
] satisfies LookManifest[]);
