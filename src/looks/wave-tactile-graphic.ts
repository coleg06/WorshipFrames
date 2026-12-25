// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { INLAY } from './inlay.js';
import { GOLD_KINTSUGI_SOURCE } from './kintsugi.js';
import { STARS } from './cosmos.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import type { LookManifest } from '../types.js';

/* ------------------------------------------------------------------ 85 */
const WOVEN_TAPESTRY_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 v=turn(0.32)*p;
    float fold=sin(v.x*6.4+v.y*1.1+t)+0.24*cos(9.46*v.y-t);
    v.x+=0.042*fold;
    float pitch=u_p.x*(1.17-0.39*u_complexity);
    vec2 q=v/pitch+u_seed.xy+0.41*orbit(t);
    vec2 tile=floor(q);
    vec2 d=2.0*fract(q)-1.0;
    float under=mod(tile.x+tile.y,2.0);
    vec2 local=mix(d,d.yx,under);
    float aa=opticalPixel()/pitch;
    float visible=1.0-smoothstep(0.26,1.0,aa);
    float gap=1.0-smoothstep(0.67-aa,0.98+aa,abs(local.x));
    float twist=0.63+0.37*bell((local.x+0.28)*2.6);
    float yarn=brush(vec2(local.x*2.41+tile.x+u_seed.x,local.y*0.28+tile.y));
    float nap=0.71+0.23*cos(2.63*local.y)+0.19*yarn;
    float motif=sin(13.41*v.x-2.81*v.y+u_seed.w)+0.76*cos(14.71*v.y+2.41*v.x);
    float key=bell((v.x+0.47*cos(t+0.84*v.y))*3.18);
    float dyeMix=0.36+0.34*u_p.z*motif+0.29*under*visible;
    vec3 fibre=dye(gel(u_pal[1]),gel(u_pal[2]),dyeMix);
    vec3 c=fibre*(0.082+0.12*key)*(1.0+0.33*fold);
    c*=mix(0.81,0.27+1.24*gap*nap*twist,u_p.y*visible);
    c+=gel(u_pal[3])*key*visible*0.081*bell(local.x*3.4)*gap;
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 86 */
const WOODBLOCK_WAVES_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p/u_p.x+u_seed.xy;
    float swell=sin(3.1*p.x+t)+0.32*sin(7.21*p.x-t);
    q.y+=u_p.y*0.52*swell;
    q.x+=0.43*cos(t+1.23*p.y);
    vec3 ink=gel(u_pal[1]),ocean=gel(u_pal[2]),paper=gel(u_pal[3]);
    vec3 c=ink*0.041;
    float px=aa/u_p.x;
    float n=3.0+floor(u_complexity*4.0);
    for(int i=1;i>=-1;i--){
      float row=floor(q.y)+float(i);
      float x=q.x+mod(row,2.0)*0.91;
      float h=hash12(vec2(floor(x*0.5),row));
      vec2 d=vec2(mod(x,2.0)-1.0,q.y-row);
      float r=length(d*vec2(1.0,0.67));
      float visible=(1.0-smoothstep(1.0-px,1.0+px,r))*smoothstep(-0.26,0.0,d.y);
      float ring=abs(fract(r*n+0.082*swell)-0.5)/n;
      float cut=1.0-smoothstep(u_p.z*0.47-px,u_p.z*0.47+px,ring);
      cut=mix(cut,u_p.z*n, smoothstep(0.09,0.69,px*n));
      float rim=1.0-smoothstep(0.0,0.071+px,1.0-r);
      vec3 pigment=mix(ink,ocean,0.32+0.59*h)*(0.024+0.138*r);
      c=mix(c,pigment+paper*(0.086*cut+0.23*rim),visible);
    }
    float pulp=grainField(p,381.42)+brush(vec2(237.1*p.x,18.31*p.y));
    return u_pal[0]+exposeLight(c*(0.89+0.22*pulp),fn);
  }
`;

/* ------------------------------------------------------------------ 87 */
const IMPASTO_DRIFT_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.54)*(p+0.041*m)*u_p.x;
    vec2 st=q+u_seed.wz;
    float wave=brush(1.63*st+0.34*m)+0.21*brush(3.72*st-0.46*m);
    float wet=brush(3.34*st+0.72*wave+0.13*orbit(t));
    float h=q.y+0.33*wave+0.053*wet;
    float tooth=brush(vec2(st.x*4.63,h*61.7)+u_seed.zy);
    float fibre=brush(vec2(st.x*2.1,h*213.7))*(1.0-0.6*u_cameraSafe);
    float peak=sin(h*34.1+2.4*wet+0.54*tooth);
    float crest=1.0-abs(peak);
    float thick=u_p.y*(0.29*wave+0.047*crest+0.026*wet+0.005*tooth+0.0012*fibre);
    vec3 n=normalize(vec3(-u_resolution.y*dFdx(thick),-u_resolution.y*dFdy(thick),2.34));
    vec3 l=normalize(vec3(0.68*cos(t),0.94,0.62+0.21*sin(t)));
    float diffuse=0.53+0.46*dot(n,l);
    float spec=pow(max(0.0,dot(n,normalize(l+vec3(0,0,1)))),12.0);
    vec3 cold=gel(u_pal[1]),warm=gel(u_pal[2]),tip=gel(u_pal[3]);
    float pigment=smoothstep(-0.38,0.36,0.72*wave+0.36*wet+0.23*peak);
    vec3 c=mix(cold,warm,pigment)*(0.022+0.15*diffuse);
    c*=exp2(0.76*wet+0.24*tooth+0.33*crest);
    c+=tip*spec*u_p.z*(0.09+0.42*crest)*(0.67+u_complexity);
    c+=warm*0.052*crest*u_p.y;
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

/* ------------------------------------------------------------------ 88 */
const HAMMERED_BRASS_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float scale=(1.52+1.32*u_complexity)/u_p.x;
    vec2 q=p*scale+u_seed.xw;
    vec4 tile=tessera(q+0.09*brush(1.33*q),0.81);
    float shoulder=smoothstep(0.0,0.114,tile.z);
    float dent=0.73+0.36*tile.w;
    float grain=grainField(p,318.0);
    vec2 normal=tile.xy*dent*shoulder*u_p.y+0.023*grain;
    float sweep=sin(t+1.67*p.y+u_seed.x);
    float strip=p.x+0.57*sweep+0.21*p.y;
    float lamp=bell(3.46*(strip-0.23*normal.x-0.41*normal.y));
    float key=spot((normal+vec2(-0.14,0.21+0.19*cos(t+2.11*p.x)))*8.37);
    float rim=bell((tile.z-0.046)*21.4);
    vec3 copper=gel(u_pal[1]),gold=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=copper*(0.038+0.043*(tile.w+normal.y));
    c+=gold*(0.029*rim+0.174*lamp)*(1.0+0.18*grain);
    c+=light*u_p.z*(0.67*key+0.124*lamp*shoulder);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 90 */
const CHIAROSCURO_SPOTS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 ink=gel(u_pal[1]),light=gel(u_pal[2]),sun=gel(u_pal[3]);
    float fleck=grainField(p,279.6);
    float dust=stream(p*vec2(3.19,4.11)+u_seed.yx,vec2(1.2,0.83),drift()+0.34);
    float wall=exp2(1.51*billow(p*4.61+u_seed.xy)+0.16*fleck);
    vec3 c=ink*(0.028+0.021*wall);
    for(int i=0;i<4;i++){
      float k=float(i);
      float x=(-1.0+0.67*k)*0.72;
      float dx=0.22+0.74*u_p.y*sin(t+1.67*k+u_seed.z);
      float depth=0.59-p.y;
      float d=p.x-x+depth*dx;
      float width=u_p.x*(0.51+0.76*depth);
      float beam=bell(d/width)+0.51*bell(d/width*3.87);
      float pool=spot(vec2((p.x-x+dx)/width,(p.y+0.377)*21.57));
      float energy=0.48+0.38*cos(1.98*k+t);
      c+=light*(0.19*beam*energy*exp2(1.46*dust)+0.079*beam*wall);
      c+=sun*pool*u_p.z*(0.41+0.12*fleck)*energy;
    }
    c+=stars(p+0.053*orbit(t),19.71,7.47,t,0.14+0.49*u_complexity,0.74,sun);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 91 */
const TOPO_RIDGE_LIGHT_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  float heightAt(vec2 q){
    float fold=brush(q*0.57+u_seed.xy);
    return brush(q+fold*0.42+u_seed.wz)+0.18*brush(3.14*q+u_seed.xw)+0.077*u_complexity*brush(q*6.14);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=p*u_p.x*2.11+0.18*reach()*orbit(u_theta*max(u_wind,u_osc));
    float h=heightAt(q);
    float dx=heightAt(q+vec2(0.007,0.0))-h;
    float dy=heightAt(q+vec2(0.0,0.007))-h;
    float g=length(vec2(dx,dy))/0.007*u_p.x*2.11;
    float w=u_p.z/2160.0;
    float aa=opticalPixel();
    float stepSize=u_p.y*0.43;
    float d=abs(fract(h*stepSize)-0.5)/(stepSize*max(0.074,g));
    float stroke=(1.0-smoothstep(w-aa,w+aa,d))*min(1.0,1.78*w/aa);
    float key=dot(normalize(vec3(dx,dy,0.009)),normalize(vec3(cos(t),sin(t),1.0)));
    float spotLight=bell((p.x-0.36*p.y+0.61*cos(t+u_seed.z))*3.17);
    vec3 bed=gel(u_pal[1]),top=gel(u_pal[2]),edge=gel(u_pal[3]);
    vec3 c=mix(bed,top,smoothstep(-0.53,0.47,h))*(0.061+0.15*max(0.0,key)*u_p.w);
    c+=top*0.068*spotLight;
    c+=edge*stroke*(0.13+0.51*spotLight);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 92 */
const SILK_PLEAT_DRAPE_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(0.64)*(p+0.036*orbit(t));
    float dyeFlow=brush(q*vec2(1.72,3.48)+0.36*orbit(t)+u_seed.zy);
    float bias=sin(2.81*q.x+t+u_seed.x);
    float drape=q.y+u_p.y*(0.29*bias+0.057*dyeFlow);
    float scale=0.81+0.39*u_complexity;
    float u=drape*TAU*scale/u_p.x+0.54*sin(3.18*q.y-t);
    float slope=sin(u+0.46*sin(0.49*u+0.71*q.x));
    float rim=bell((slope-0.74)*4.72);
    float nap=brush(vec2(q.x*8.19,drape*271.0)+u_seed.wy);
    float width=bell((0.71*slope-0.24*bias-0.33)*1.27);
    float sheen=bell((q.x-0.61*cos(t)+0.13*q.y)*1.67);
    vec3 dark=gel(u_pal[1]),rose=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=mix(dark,rose,0.49+0.39*dyeFlow)*(0.024+0.27*width*width);
    c+=key*(0.51*rim+0.33*width*width)*sheen*u_p.z;
    c*=exp2(0.12*nap+0.61*dyeFlow);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

/* ------------------------------------------------------------------ 93 */
const FROSTED_TERRAZZO_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float light=bell((p.y-0.54*p.x+0.52*cos(t+u_seed.x))*4.17);
    float v=billow(p*vec2(4.11,6.29)+u_seed.xy);
    vec3 stone=gel(u_pal[1]),quartz=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=stone*(0.043+0.079*light)*exp2(2.73*u_p.z*v);
    float scale=(0.67+0.72*u_complexity)/u_p.x;
    for(int i=0;i<3;i++){
      float k=float(i);
      float pitch=scale*(1.0+2.34*k);
      vec2 q=turn(2.71*k)*(p+0.014*orbit(t+k))*pitch+u_seed.wz;
      vec4 cell=tessera(q+0.051*v,0.84);
      float aa=opticalPixel()*pitch*0.51;
      float gap=0.087+0.27*cell.w+0.026*k;
      float d=gap-cell.z;
      float chip=1.0-smoothstep(-aa,aa,d);
      float shine=bell((cell.x-0.2*cos(t+6.2*cell.w))*5.43);
      vec3 mineral=mix(stone,quartz,cell.w)*(0.043+0.19*cell.w+0.16*light);
      mineral+=tip*u_p.y*shine*light*0.33;
      c*=1.0-0.39*bell(d/(0.031+aa));
      c=mix(c,mineral,chip);
      c+=tip*(0.039+0.081*shine)*bell(d/(0.019+aa))*0.031/(0.031+aa);
    }
    c*=1.0+0.18*grainField(p,366.0);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 94 */
const HALFTONE_SWEEP_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 ink=gel(u_pal[1]),blue=gel(u_pal[2]),paper=gel(u_pal[3]);
    float pitch=u_p.x*(1.23-0.63*u_complexity);
    float aa=opticalPixel()/pitch;
    vec3 c=ink*(0.018+0.051*bell((p.y-0.49*p.x+0.27*sin(t))*3.2));
    for(int i=0;i<2;i++){
      float k=float(i);
      vec2 q=turn(0.31+0.65*k)*p/pitch+u_seed.yw+4.24*k;
      vec2 cell=floor(q);
      vec2 d=fract(q)-0.5;
      vec2 v=cell*pitch;
      float z=v.y+0.29*sin(v.x*3.21+t+1.72*k)+0.31*cos(1.89*v.x-t);
      float inkLevel=0.51+0.47*cos(z*8.91*u_p.y+t);
      float r=0.041+u_p.z*0.443*inkLevel;
      float spotInk=1.0-smoothstep(r-aa*0.5,r+aa*0.5,length(d));
      spotInk=mix(spotInk,PI*r*r,smoothstep(0.39,0.91,aa));
      float key=bell(z*5.12);
      c+=mix(blue,ink,k)*spotInk*(0.129+0.184*inkLevel);
      c+=paper*spotInk*key*0.14;
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 95 */
const MARBLED_INK_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=orbit(TAU*drift())*reach();
    vec2 q=turn(0.41)*p*u_p.x;
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 seed=hash22(vec2(u_seed.x,k));
      vec2 center=(seed-0.5)*vec2(1.8,1.17)+0.19*m;
      vec2 v=q-center;
      float pulse=0.74*cos(TAU*drift()+1.53*k);
      float angle=(i%2==0?1.0:-1.0)*u_p.y*(3.91+pulse)*spot(v*2.63);
      q=center+turn(angle)*v;
    }
    float tide=brush(q*vec2(1.76,2.32)+u_seed.wy+0.36*m);
    float bloom=billow(q*vec2(2.64,4.12)+u_seed.xy+0.64*tide-0.27*m);
    float h=(q.y+0.25*tide+0.067*bloom)*(4.19+4.33*u_complexity);
    float line=fract(h);
    float aa=min(1.0,fwidth(h));
    float spread=0.016+0.06*u_p.z;
    float rim=bell((line-0.63)/(spread+aa))*spread/(spread+aa);
    float hair=bell((line-0.72)/(0.014+aa))*0.014/(0.014+aa);
    vec3 navy=gel(u_pal[1]),ink=gel(u_pal[2]),silver=gel(u_pal[3]);
    float wash=0.51+0.49*cos(TAU*h+0.39*bloom);
    float color=smoothstep(0.09,0.84,0.44+0.61*tide+0.41*bloom);
    vec3 c=mix(navy,ink,color)*(0.031+0.21*wash);
    c*=exp2(1.43*tide+0.57*bloom);
    c+=mix(ink,silver,0.41+0.34*color)*(0.53*rim+0.46*hair);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

/* ------------------------------------------------------------------ 96 */
const TITANIUM_HORIZON_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float y=fn.y-u_p.y;
    float bend=0.067*p.x*p.x+0.019*sin(2.9*p.x+t);
    float h=y+bend;
    float grain=brush(vec2(p.x*1.86,h*u_p.x)+u_seed.xy);
    float polish=brush(vec2(p.x*4.3,h*(153.2+248.71*u_complexity))+u_seed.wz);
    polish*=1.0-smoothstep(0.46,1.63,341.3*opticalPixel());
    float light=bell((p.x+0.69*cos(t+u_seed.z)+0.43*h)*2.44);
    float line=bell(h/(0.0021+opticalPixel()));
    float bevel=exp(-abs(h)*17.2);
    vec3 steel=gel(u_pal[1]),blue=gel(u_pal[2]),day=gel(u_pal[3]);
    float sharp=smoothstep(-0.002,0.002,h);
    vec3 c=steel*(0.036+0.047*light)+blue*bevel*(0.062+0.154*sharp);
    c+=blue*bell((abs(h)-0.32)*9.71)*(0.046+0.073*light);
    c+=steel*0.087*bell((h+0.18)*14.31);
    c*=1.0+0.19*grain+0.24*polish+0.11*u_complexity*grain;
    c+=day*(0.043*bevel+line*(0.074+0.69*light))*u_p.z;
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 97 */
const THEATRE_VELVET_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  // Velvet is dark when viewed straight on. A ribbon of short pile catches
  // light along the grazing side of each fold, just before the deep return.
  vec3 pile(float phase,float bend,float warmth,float key){
    vec3 body=gel(u_pal[1]),satin=gel(u_pal[2]),edge=gel(u_pal[3]);
    float fold=phase+0.71*sin(0.41*phase+bend)+0.17*sin(1.62*phase-bend)
               +0.16*sin(2.49*phase+2.37*bend);
    float bias=sin(fold+0.41*sin(fold)-1.36);
    float crown=0.5+0.5*cos(fold+0.54*sin(fold-0.47));
    float glint=bell(3.4*bias)*smoothstep(-0.62,0.87,sin(fold));
    float rim=bell(5.83*(bias+0.21))*smoothstep(0.46,0.99,sin(fold));
    float light=0.55+0.45*cos(0.48*phase+bend);
    float reflected=bell(6.4*(cos(fold-0.48)-0.23))*smoothstep(-0.03,0.74,-sin(fold));
    vec3 dye=body*body;
    vec3 cloth=mix(dye,body,0.29)*vec3(1.02,0.83,0.91);
    cloth*=0.003+key*(0.019+0.195*crown)*(0.54+0.67*light);
    cloth+=mix(body,satin,0.32)*key*(0.051*reflected+glint*(0.076+0.23*u_p.z));
    cloth+=mix(satin,edge,0.36)*key*rim*(0.029+0.115*warmth)*u_p.z;
    return cloth;
  }

  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 m=orbit(t)*reach();
    float aspect=u_resolution.x/u_resolution.y;
    float x=p.x+0.024*m.x;
    float side=smoothstep(-0.14,0.14,x)*2.0-1.0;
    float range=abs(x)/aspect;
    float wind=u_p.y*brush(p*vec2(2.7,1.8)+0.34*m+u_seed.yw);
    float pitch=TAU*(0.91+0.48*u_complexity)/u_p.x;
    float sweep=0.11*sin(t+2.96*p.y+side);
    float phase=pitch*(x+0.137*p.y*x+0.106*wind+sweep*u_p.y);
    float bend=2.46*wind+2.18*p.y+0.54*sin(t+2.58*x);
    // A spotlight skims an upstage drop, disappearing into a cast shadow
    // between the heavy drape and the fabric behind it.
    float key=0.16+0.83*smoothstep(-0.39,0.59,fn.y-0.68*fn.x+0.13*m.y)
             +0.38*spot((fn-vec2(0.85,0.21))*vec2(3,5));
    vec3 c=pile(phase,bend,0.37,key);
    float opening=0.026+0.367*pow(max(0.012,0.6-p.y),0.695);
    opening+=0.025*side+0.037*wind+0.029*u_p.y*sin(t+side+3.75*p.y);
    float hem=(range-opening)*min(1.96,aspect);
    float tension=1.12-0.28*p.y;
    float fold=hem*pitch*1.33*tension+0.41*sin(p.y*4.3+t)+1.21*side;
    float bounce=0.61+0.32*cos(3.84*p.y+0.29*side+0.38*sin(t));
    float theatre=0.41+1.52*spot((fn-vec2(0.18+0.10*m.x,0.81))*vec2(3.7,2.86));
    theatre+=1.23*spot((fn-vec2(0.89,0.47+0.082*m.x))*vec2(4.2,2.96));
    vec3 wing=pile(fold-1.8,2.18*bend+side,bounce,theatre);
    wing*=vec3(1.17,0.98,0.87);
    float aa=opticalPixel();
    c*=1.0-0.91*bell((hem+0.021)*8.14);
    c=mix(c,wing,smoothstep(-aa,aa,hem));
    vec3 braid=mix(gel(u_pal[2]),gel(u_pal[3]),0.61);
    float thread=0.71+0.19*sin((x+1.26*p.y)*463.0+3.72*wind);
    float trim=bell((hem-0.004)/(0.0014+aa))+0.41*bell((hem-0.012)/(0.00084+aa));
    c+=braid*(0.056*bell((hem-0.009)*77.6)+trim*thread*u_p.z*0.38)*theatre*bounce;
    // The outer panel hangs forward. Its pleats converge towards a tie
    // below the lower edge and cast a narrow shadow onto the first swag.
    float outer=hem-0.126-0.054*(p.y+0.5)+0.012*sin(t+2.7*p.y+side);
    float pull=1.0/(1.21+0.66*p.y);
    vec3 front=pile(pitch*outer*pull*1.87+3.23,0.48*bend,0.92,1.46*theatre);
    c*=1.0-0.83*bell((outer+0.004)*17.1);
    c=mix(c,front,smoothstep(-aa,aa,outer));
    c+=braid*(0.083+0.114*thread)*theatre*bell((outer-0.003)/(0.0013+aa));
    float nap=grainField(p,371.0)+0.36*brush(p*vec2(530.0,72.0)+u_seed.zw);
    c*=exp2(0.77*nap*u_p.z*(1.0-0.52*u_cameraSafe));
    float shafts=brush(vec2((p.x-0.62*p.y)*6.81+u_seed.z,0.27*cos(t)));
    float glow=0.5+0.4*shafts;
    c+=braid*0.087*glow*spot((fn-vec2(0.16,1.12))*vec2(3.31,3.74));
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 98 */
const MOSAIC_TESSERAE_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float scale=(0.74+0.58*u_complexity)/u_p.x;
    vec2 q=turn(0.32)*(p*scale+0.27*orbit(t));
    q.y+=0.76*sin(q.x*0.31+u_seed.w);
    vec4 tile=tessera(q,0.57*u_p.y);
    float aa=opticalPixel()*scale;
    float seam=smoothstep(0.024-aa,0.047+aa,tile.z);
    float key=bell((p.x+0.7*cos(t+0.19*tile.w))*2.9);
    float shape=sin(6.1*p.x+2.4*p.y+u_seed.z)+0.94*cos(7.91*p.y+t);
    float colourField=smoothstep(-0.51,0.61,shape+0.51*(tile.w-0.5));
    float shine=bell((tile.x+0.41*tile.y+0.32*sin(t+6.2*tile.w))*6.34);
    vec3 glaze=dye(gel(u_pal[1]),gel(u_pal[2]),0.74*colourField+0.26*tile.w);
    vec3 c=glaze*(0.034+0.107*tile.w+0.041*key)*(0.14+0.86*seam);
    c+=gel(u_pal[3])*u_p.z*(0.28*shine*key*seam+0.12*bell((tile.z-0.071)*19.1));
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/* ------------------------------------------------------------------ 99 */
const MARBLE_RELIEF_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  float quarry(vec2 q) {
    float bank=brush(q*0.84+u_seed.xw)+0.17*brush(q*2.17+u_seed.zy);
    return brush(q*1.71+1.09*bank+u_seed.zy)+0.61*bank+0.16*billow(q*3.12+bank);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=turn(0.67)*p;
    float sweep=sin(3.71*q.x+t);
    q.y+=u_p.z*0.21*sweep;
    q*=vec2(1.63,3.44);
    float body=quarry(q);
    float vein=abs(body-0.61);
    vec2 gradient=vec2(quarry(q+vec2(0.008,0)),quarry(q+vec2(0,0.008)))-body;
    vec3 n=normalize(vec3(gradient*u_p.x,0.108));
    vec3 sun=normalize(vec3(cos(t+u_seed.x),sin(t+u_seed.x),0.57));
    float key=max(0.0,dot(n,sun));
    float glint=pow(key,11.0);
    vec3 stone=gel(u_pal[1]),veins=gel(u_pal[2]),day=gel(u_pal[3]);
    vec3 c=stone*(0.039+0.112*key+0.068*bell(body*2.44));
    c+=veins*(0.17*exp(-vein*8.7)+0.51*bell(vein*27.64))*u_p.y;
    c+=day*(0.43*glint+0.124*bell((body+0.54)*4.13))*key;
    return u_pal[0]+exposeLight(c*(0.81+0.43*bell(q.y*1.79)),fn);
  }
`;

/* ----------------------------------------------------------------- 100 */
const EDITORIAL_DUOTONE_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float aa=opticalPixel();
    vec2 sun=p-vec2(0.177*u_resolution.x/u_resolution.y,0.103)+0.053*orbit(t+u_seed.z);
    float disc=1.0-smoothstep(u_p.x-aa,u_p.x+aa,length(sun));
    float grain=grainField(p,381.71)+0.42*brush(p*71.2+u_seed.xy);
    vec3 shade=gel(u_pal[1]),ink=gel(u_pal[2]),paper=gel(u_pal[3]);
    float cloud=billow(p*vec2(1.91,6.4)+u_seed.xy+0.37*orbit(t));
    vec3 c=shade*(0.041+0.118*bell((p.y+0.28)*3.64));
    c+=ink*u_p.y*0.057*exp2(1.63*cloud);
    c=mix(c,ink*(0.41+0.071*cloud)+paper*0.091,disc);
    for(int i=0;i<5;i++){
      float k=float(i);
      float z=k*0.25;
      float x=p.x+0.081*z*cos(t+1.34*k);
      float wave=sin(2.61*x+1.76*k+u_seed.x)+0.31*cos(5.64*x+u_seed.w+k);
      float face=0.062-0.51*z+0.119*wave;
      float h=p.y-face;
      float ridge=1.0-smoothstep(-aa,aa,h);
      vec3 cut=shade*(0.074-0.051*z)+ink*(0.146-0.11*z);
      c=mix(c,cut,ridge);
      c+=paper*exp(-abs(h)*57.61)*(0.021+0.071*u_complexity);
    }
    c*=1.0+0.361*grain*u_p.z;
    return u_pal[0]+exposeLight(c,fn);
  }
`;

/** IDs 85..100 are permanent; array position is never serialized. */
export const WAVE_TACTILE_GRAPHIC_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 85, slug: 'woven-tapestry', name: 'Woven Tapestry', family: 'material',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 21, defaultFinishId: 0,
    params: [
      param('thread', 'Thread width', 0.012, 0.045, 0.024, true),
      param('relief', 'Weave relief', 0, 1, 0.65, true),
      param('motif', 'Dyed motif', 0, 1, 0.6, false),
    ],
    fragmentSource: WOVEN_TAPESTRY_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['tapestry', 'textile', 'woven', 'tactile'],
  },
  {
    id: 86, slug: 'woodblock-waves', name: 'Woodblock Waves', family: 'current',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 30, defaultFinishId: 0,
    params: [
      param('scale', 'Wave scale', 0.10, 0.34, 0.20, true),
      param('swell', 'Tidal swell', 0, 1, 0.65, true),
      param('keyline', 'Ink keyline', 0.015, 0.09, 0.04, false),
    ],
    fragmentSource: WOODBLOCK_WAVES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['woodblock', 'printmaking', 'waves', 'water'],
  },
  {
    id: 87, slug: 'impasto-drift', name: 'Impasto Light', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 27, defaultFinishId: 0,
    params: [
      param('scale', 'Stroke scale', 0.6, 2.4, 1.2, true),
      param('thickness', 'Paint thickness', 0.2, 1.4, 0.8, true),
      param('gloss', 'Wet gloss', 0, 1, 0.45, false),
    ],
    fragmentSource: IMPASTO_DRIFT_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['oil-paint', 'impasto', 'painterly', 'warm'],
  },
  {
    id: 88, slug: 'hammered-brass', name: 'Hammered Brass', family: 'material',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('dimple', 'Hammer size', 0.06, 0.22, 0.11, true),
      param('depth', 'Dent depth', 0.2, 1.4, 0.8, true),
      param('sheen', 'Antique sheen', 0, 1, 0.55, false),
    ],
    fragmentSource: HAMMERED_BRASS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['brass', 'metal', 'hammered', 'antique'],
  },
  {
    id: 89, slug: 'gold-kintsugi', name: 'Gold Kintsugi', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.02, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.06, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('scale', 'Fracture scale', 0.7, 2.2, 1.3, true),
      param('veinWidth', 'Gold vein width', 2.5, 8, 4, true, { unit: 'px' }),
      param('gold', 'Gold fill', 0.3, 1, 0.8, false),
    ],
    fragmentSource: GOLD_KINTSUGI_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['kintsugi', 'obsidian', 'gold', 'luxury'],
  },
  {
    id: 90, slug: 'chiaroscuro-spots', name: 'Chiaroscuro Spots', family: 'form',
    version: 2, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 40, defaultFinishId: 0,
    params: [
      param('beam', 'Beam width', 0.05, 0.22, 0.10, true),
      param('sweep', 'Sweep travel', 0.1, 1, 0.55, true),
      param('pool', 'Floor pool', 0, 1, 0.55, false),
    ],
    fragmentSource: CHIAROSCURO_SPOTS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['theatrical', 'spotlight', 'chiaroscuro', 'drama'],
  },
  {
    id: 91, slug: 'topo-ridge-light', name: 'Topographic Ridge Light', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.035, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 28, defaultFinishId: 0,
    params: [
      param('scale', 'Terrain scale', 0.6, 2.0, 1.1, true),
      param('levels', 'Elevation steps', 6, 16, 10, true),
      param('ridgeWidth', 'Ridge light width', 2.5, 8, 3.5, false, { unit: 'px' }),
      param('relief', 'Hillshade relief', 0, 1.6, 0.9, false),
    ],
    fragmentSource: TOPO_RIDGE_LIGHT_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['topographic', 'terrain', 'map', 'hillshade'],
  },
  {
    id: 92, slug: 'silk-pleat-drape', name: 'Silk Pleat Drape', family: 'material',
    version: 2, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 31, defaultFinishId: 0,
    params: [
      param('pleat', 'Pleat width', 0.10, 0.40, 0.22, true),
      param('sag', 'Cloth sag', 0, 1, 0.6, true),
      param('sheen', 'Satin sheen', 0, 1, 0.6, false),
    ],
    fragmentSource: SILK_PLEAT_DRAPE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['silk', 'satin', 'drape', 'soft'],
  },
  {
    id: 93, slug: 'frosted-terrazzo', name: 'Frosted Terrazzo', family: 'pane',
    version: 2, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 23, defaultFinishId: 0,
    params: [
      param('chip', 'Chip scale', 0.12, 0.45, 0.24, true),
      param('shimmer', 'Frost shimmer', 0, 1, 0.55, true),
      param('mottle', 'Matrix mottle', 0, 1, 0.4, false),
    ],
    fragmentSource: FROSTED_TERRAZZO_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['terrazzo', 'stone', 'frosted', 'modern'],
  },
  {
    id: 94, slug: 'halftone-sweep', name: 'Halftone Praise Sweep', family: 'form',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 43, defaultFinishId: 0,
    params: [
      param('dot', 'Dot pitch', 0.02, 0.07, 0.036, true),
      param('bands', 'Sweep bands', 0.4, 2.4, 1.0, true),
      param('ink', 'Ink load', 0.4, 1, 0.8, false),
    ],
    fragmentSource: HALFTONE_SWEEP_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['halftone', 'print', 'praise', 'graphic'],
  },
  {
    id: 95, slug: 'marbled-ink', name: 'Marbled Ink', family: 'haze',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.25,
    defaultPaletteId: 37, defaultFinishId: 0,
    params: [
      param('scale', 'Marble scale', 0.5, 1.8, 0.9, true),
      param('swirl', 'Ink swirl', 0.2, 1.4, 0.8, true),
      param('diffusion', 'Ink diffusion', 0, 1, 0.3, false),
    ],
    fragmentSource: MARBLED_INK_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['marbling', 'ink', 'ebru', 'printmaking'],
  },
  {
    id: 96, slug: 'titanium-horizon', name: 'Titanium Horizon', family: 'material',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('brush', 'Brush density', 40, 130, 80, true),
      param('horizon', 'Horizon height', 0.3, 0.6, 0.45, true),
      param('glint', 'Glint strength', 0, 1, 0.6, false),
    ],
    fragmentSource: TITANIUM_HORIZON_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['titanium', 'metal', 'brushed', 'horizon'],
  },
  {
    id: 97, slug: 'theatre-velvet', name: 'Theatre Velvet', family: 'current',
    version: 2, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 29, defaultFinishId: 0,
    params: [
      param('fold', 'Fold width', 0.18, 0.60, 0.34, true),
      param('billow', 'Billow', 0.1, 0.9, 0.45, true),
      param('nap', 'Velvet nap', 0.2, 1, 0.7, false),
    ],
    fragmentSource: THEATRE_VELVET_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['velvet', 'curtain', 'theatre', 'luxury'],
  },
  {
    id: 98, slug: 'mosaic-tesserae', name: 'Mosaic Tesserae', family: 'pane',
    version: 2, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 44, defaultFinishId: 0,
    params: [
      param('tile', 'Tile size', 0.03, 0.10, 0.055, true),
      param('hand', 'Hand-set irregularity', 0, 1, 0.6, true),
      param('glint', 'Gold glint', 0, 1, 0.55, false),
    ],
    fragmentSource: MOSAIC_TESSERAE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['mosaic', 'tesserae', 'byzantine', 'gold'],
  },
  {
    id: 99, slug: 'marble-relief', name: 'Marble Relief', family: 'form',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 36, defaultFinishId: 0,
    params: [
      param('relief', 'Relief depth', 0.4, 2.2, 1.2, true),
      param('vein', 'Marble veining', 0, 1, 0.5, true),
      param('drape', 'Drapery ripple', 0, 1, 0.5, false),
    ],
    fragmentSource: MARBLE_RELIEF_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['marble', 'sculpture', 'relief', 'raking-light'],
  },
  {
    id: 100, slug: 'editorial-duotone', name: 'Editorial Duotone', family: 'form',
    version: 2, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 45, defaultFinishId: 0,
    params: [
      param('sun', 'Disc size', 0.16, 0.46, 0.30, true),
      param('wash', 'Wash strength', 0, 1, 0.7, true),
      param('grain', 'Riso grain', 0, 1, 0.5, false),
    ],
    fragmentSource: EDITORIAL_DUOTONE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['duotone', 'editorial', 'poster', 'graphic'],
  },
] satisfies LookManifest[]);
