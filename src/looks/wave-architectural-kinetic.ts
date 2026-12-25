// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { GLASS, STUDIO_LIGHT } from './glass.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const STAGE_LIGHT = RADIANCE + LIGHT_RESPONSE + glsl`
  float stripLine(float d,float w){
    float width=0.78*opticalPixel()+w;
    return bell(d/width)*w/width;
  }
  vec3 stagePrint(vec3 c,vec2 fn){
    float light=0.21+1.36*u_p.y;
    return u_pal[0]+exposeLight(c*diffuseKey(fn)*light,fn);
  }
`;

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], palette: number, control: string,
  label: string, tags: string[], body: string, lightSource?: string,
): LookManifest {
  return {
    id, slug, name, family, version: 2, composition, channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: palette, defaultFinishId: 0,
    params: [
      param(control, label, 0, 1, 0.5, true),
      param('light', 'Key light', 0, 1, 0.6, true),
    ],
    ...(lightSource ? { lightSource } : {}),
    fragmentSource: body,
    provenance: BEAM_SHADER_PROVENANCE, tags,
  };
}

export const WAVE_ARCHITECTURAL_KINETIC_LOOKS: readonly LookManifest[] = Object.freeze([
  stage(53, 'chevron-relay', 'Chevron Relay', 'form', 'columns', 37,
    'rake', 'Chevron rake', ['chevron', 'kinetic', 'stage'], RADIANCE + LIGHT_RESPONSE + glsl`
    vec3 renderLook(vec2 uv,vec2 fn) {
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float pitch=mix(0.56,0.124,u_complexity);
      float aa=1.06/u_resolution.y;
      float h=sqrt(p.y*p.y+0.000071);
      float x=p.x-h*(0.48+0.91*u_p.x)+0.22*sin(t);
      float q=x/pitch+u_seed.x;
      float u=fract(q)*pitch;
      float z=floor(q);
      float relay=0.5+0.5*sin(2.21*z-t);
      float lead=bell((u-0.026*pitch)/(0.002+aa))*0.003/(0.003+aa);
      float back=bell((u-0.771*pitch)/(0.001+aa))*0.003/(0.003+aa);
      float face=1.0-smoothstep(0.82*pitch-aa,0.82*pitch+aa,u);
      float light=bell((h+0.27*sin(t+0.62*z))*5.41);
      float reflection=bell((u/pitch-0.24+0.39*cos(t-z))*6.38);
      float grain=brush(p*vec2(271.0,8.4)+u_seed.zw);
      vec3 ink=gel(u_pal[1]),teal=gel(u_pal[2]),key=gel(u_pal[3]);
      vec3 c=ink*(0.024+0.054*relay);
      c+=ink*face*(0.057+0.121*reflection)*(1.0+0.21*grain);
      float pulse=(0.16+0.79*relay)*(0.37+0.71*light);
      c+=teal*exp(-u*26.71)*pulse*u_p.y;
      c+=key*(lead+0.24*back)*pulse*u_p.y*1.9;
      c+=teal*bell((u-0.69*pitch)*39.17)*relay*0.16;
      return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
    }
  `),
  stage(54, 'processional-portal', 'Processional Portal', 'form', 'columns', 26,
    'depth', 'Hall depth', ['perspective', 'colonnade', 'architecture'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn) {
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float sway=0.093*min(1.0,0.67*u_resolution.x/u_resolution.y);
      vec2 q=p-vec2(sway*sin(t+u_seed.z),-0.054+0.028*cos(t));
      float ratio=max(0.71,1.18*u_resolution.y/u_resolution.x);
      q.x*=ratio;
      float foot=-0.179;
      float flood=1.0-smoothstep(foot-0.003,foot+0.003,q.y);
      float grit=brush(p*vec2(9.71,244.0)+u_seed.yx);
      float wave=brush(p*vec2(1.75,40.2)+0.37*orbit(t));
      vec2 f=vec2(q.x,q.y+2.0*max(0.0,foot-q.y));
      f+=flood*vec2(grit*0.023,wave*0.034);
      vec3 gelA=gel(u_pal[1]),gelB=gel(u_pal[2]);
      float haze=billow(4.6*p+u_seed.yw+0.41*orbit(t));
      vec3 c=gelA*0.006+gelB*(0.046+0.029*sin(t+u_seed.w))*spot(f*6.8);
      vec3 emit=vec3(0.0);
      float pace=mix(0.64,0.33,u_p.x);
      for(int i=0;i<14;i++){
        float k=float(i);
        float z=(k-2.0+fract(0.286-u_phase*u_osc))*pace;
        float size=exp2(-z);
        vec2 d=abs(f/size)-vec2(0.435,0.315);
        float arch=(length(max(d+0.072,0.0))+min(max(d.x,d.y)+0.072,0.0)-0.072)*size;
        float scatter=exp(-abs(arch)*57.0);
        float bulb=0.22+0.78*bell((f.y/size-0.16+0.16*cos(t+z))*6.71);
        float focus=smoothstep(-0.31,0.57,z)*(1.0-smoothstep(2.4,3.4,z));
        float edge=stripLine(arch,0.0031*size);
        vec3 rim=mix(gelA,gelB,smoothstep(-0.36,0.36,f.x/size+0.21*cos(t-z)));
        c+=focus*bulb*rim*(scatter*0.31+edge);
        emit+=mix(rim,u_pal[3],0.65)*focus*edge*(0.26+1.09*bulb);
        c+=rim*0.052*focus*bell((arch+0.023*size)/(0.009*size));
      }
      c*=exp2(haze*(0.63+1.12*u_complexity))*(1.0-flood*(0.63+0.23*grit));
      return 0.89*stagePrint(c,fn)+emit*(0.12+1.33*u_p.y)*(1.0-0.84*flood);
    }
  `),
  stage(55, 'mercury-blades', 'Mercury Blades', 'material', 'columns', 36,
    'warp', 'Reflection bend', ['liquid', 'chrome', 'prism'], GLASS + LIGHT_RESPONSE + glsl`
    vec3 renderLook(vec2 uv,vec2 fn) {
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      vec2 q=turn(-0.39+0.14*sin(t+u_seed.x))*p;
      float flow=sin(4.4*q.y+1.43*q.x+t)+0.36*cos(6.1*q.x-3.8*q.y-t);
      q.x+=flow*(0.016+0.13*u_p.x);
      float pitch=0.33-0.259*u_complexity;
      float col=q.x/pitch+0.28*cos(t+u_seed.w)+fract(u_seed.z);
      float id=floor(col);
      float u=fract(col)-0.5;
      float arc=sin(2.81*u);
      float bend=0.043*sin(2.57*id+t)+0.018*flow;
      vec2 ray=p+vec2(arc*0.253+bend,0.29*arc+bend);
      vec3 silver=splitRay(ray,vec2(0.004+0.011*abs(arc)))*(0.64+0.27*arc);
      float rim=bell((u+0.448)*33.0);
      float shine=bell((u-0.26+bend+0.19*sin(t+p.y*2.1))*13.6);
      silver+=gel(u_pal[1])*(0.025+0.088*arc*arc+0.19*shine);
      silver+=gel(u_pal[2])*(rim*0.32+0.037*bell(flow));
      silver*=0.26+0.74*smoothstep(-0.51,-0.34,u);
      return u_pal[0]+exposeLight(silver*diffuseKey(fn)*(0.18+1.12*u_p.y),fn);
    }
  `, STUDIO_LIGHT),
  stage(56, 'cymatic-basin', 'Cymatic Basin', 'form', 'field', 47,
    'resonance', 'Resonance', ['cymatics', 'resonance', 'rings'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      vec2 q=turn(0.14*sin(t+u_seed.x))*p*vec2(1.0,1.42);
      q+=0.017*orbit(t+u_seed.y);
      float freq=mix(23.0,74.0,u_complexity);
      float span=mix(0.086,0.39,u_p.x);
      vec2 n=vec2(0);
      float r=0.0;
      for(int i=0;i<5;i++){
        float a=float(i)*TAU/5.0+u_seed.z;
        vec2 ray=q-vec2(cos(a),sin(a))*span;
        float d=sqrt(dot(ray,ray)+0.0025);
        float phase=freq*d-t*(2.0+mod(float(i),2.0))+0.4*sin(t+a);
        n+=ray*cos(phase)/d;
        r+=sin(phase);
      }
      float l=dot(n,vec2(0.56,0.29));
      float crest=bell(2.9*(r-1.21+0.5*cos(t)))*bell(0.9*l);
      float top=bell((l-1.2)*3.3);
      vec3 c=gel(u_pal[1])*(0.022+0.16*bell(l-0.85));
      c+=gel(u_pal[2])*(0.14*top+0.31*crest);
      c+=u_pal[3]*bell(4.1*(l-1.41))*bell(n.y*2.27+0.43);
      return stagePrint(c*(0.38+0.62*exp(-dot(q,q)*2.82)),fn);
    }
  `),
  stage(57, 'hinged-paper', 'Hinged Paper', 'material', 'field', 31,
    'fold', 'Fold relief', ['origami', 'panels', 'folds'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      vec2 q=turn(0.54+0.027*sin(t+u_seed.w))*p;
      float side=mix(0.39,0.092,u_complexity);
      vec2 g=q/side+0.24*orbit(t)+u_seed.xy;
      vec2 id=floor(g);
      vec2 v=fract(g);
      float h=hash12(id);
      float fold=0.6*sin(t+id.x*0.39+0.71*id.y)+0.37*cos(h*4.5+t);
      float crease=v.y-mix(v.x,1.0-v.x,step(0.48,h));
      float aa=0.78*opticalPixel()/side;
      float halfTile=smoothstep(-aa,aa,crease);
      float r=0.5+0.48*sin(2.5*p.y-1.2*p.x+0.6*cos(t)+u_seed.x);
      vec3 paper=dye(gel(u_pal[1]),gel(u_pal[2]),0.83*r+0.17*h);
      float lamp=0.14+0.16*fold*(halfTile-0.42)*(0.25+2.1*u_p.x);
      float occlusion=exp(-7.25*min(v.y,1.0-v.x));
      vec3 c=paper*max(0.024,lamp)*(1.0-0.63*occlusion)*(0.68+0.39*v.x);
      c+=gel(u_pal[3])*stripLine(crease*side,0.00084)*(0.11+0.19*h);
      c*=1.0+0.22*grainField(q,366.0)+0.05*brush(78.0*q);
      return stagePrint(c,fn);
    }
  `),
  stage(58, 'silk-flytower', 'Silk Flytower', 'current', 'columns', 39,
    'draw', 'Curtain sweep', ['curtain', 'sweep', 'led'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float sweep=(0.24+u_p.x)*(0.32+0.13*cos(t+u_seed.z));
      float hem=sweep*(0.58-p.y);
      float x=p.x+hem*sin(0.66+2.65*p.x+t)+0.082*sin(2.7*p.y+u_seed.x+t);
      float fold=(24.7+28.83*u_complexity)*(x+0.047*sin(6.2*x+u_seed.w));
      float r=0.54-0.45*cos(fold);
      float thread=sin(2.3*fold-p.y*4.12);
      float nap=brush(vec2(x*213.0,p.y*4.6)+u_seed.wz);
      float spotY=0.32+0.16*cos(t+1.89*p.x);
      float key=0.13+0.97*bell((p.y-spotY+0.18*sin(fold))*2.3);
      vec3 silk=mix(gel(u_pal[1]),gel(u_pal[2]),smoothstep(-0.8,0.81,p.x+0.49*cos(t)));
      vec3 c=silk*(0.029+key*r*r*0.25)*(0.97+0.13*thread+0.086*nap);
      c+=gel(u_pal[3])*bell((sin(fold+0.43)-0.96)*7.21)*key*0.051;
      c+=silk*0.12*bell((p.y+0.54+0.13*sin(fold+t))*5.18);
      return stagePrint(c,fn);
    }
  `),
  stage(59, 'counterpoint-ribbons', 'Counterpoint Ribbons', 'current', 'horizon', 43,
    'span', 'Ribbon span', ['harmonic', 'ribbon', 'lattice'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
      vec3 c=a*(0.022+0.058*spot((p+vec2(0.38,0.23))*2.58));
      float aa=opticalPixel();
      for(int i=0;i<8;i++){
        float k=float(i);
        float z=k/7.0;
        float activeBand=smoothstep(k-1.0,k,2.12+4.88*u_complexity);
        float angle=3.85*p.x+0.31*k+1.24*sin(t+z*3.21)+u_seed.w;
        float span=(0.074+u_p.x*0.27)*sin(angle);
        float y=p.y-span+0.39*(z-0.45)-0.048*cos(t-5.0*p.x);
        float w=0.004+0.054*abs(cos(2.67*p.x+z*3.94+t));
        float edge=abs(y)-w;
        float face=1.0-smoothstep(-aa,aa,edge);
        float key=bell((p.x+0.58*cos(t+2.84*z))*3.41);
        vec3 satin=mix(a,b,z);
        c*=1.0-0.48*exp(-abs(edge+0.006)*33.6)*activeBand;
        c=mix(c,satin*(0.091+0.14*key)*(0.85+0.55*y/max(w,abs(y))),face*activeBand);
        c+=activeBand*(satin*(0.031+0.094*key)*exp(-abs(edge)*54.0)
            +gel(u_pal[3])*stripLine(edge,0.0012)*(0.19+0.76*key));
      }
      return stagePrint(c,fn);
    }
  `),
  stage(60, 'fan-vault', 'Fan Vault', 'form', 'columns', 32,
    'rise', 'Vault rise', ['cathedral', 'stone', 'vault'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;

      float key=0.48+0.23*sin(t+u_seed.y);
      float slant=p.x+0.32*p.y+0.09*cos(t);
      float ray=bell((slant-0.54)*6.4)+0.7*bell((slant+0.61)*4.28);
      float plaster=0.83+0.16*billow(p*9.3+u_seed.xy)+0.12*grainField(p,210.0);
      vec3 stone=gel(u_pal[1]),light=gel(u_pal[2]),gilt=gel(u_pal[3]);
      vec3 c=stone*(0.041+0.13*ray)*plaster;
      // Paired corbels with concentric stone ribs opening out above them.
      vec2 q=vec2(abs(p.x-0.028*orbit(t+u_seed.y).x)-0.614,p.y+0.26);
      float pier=q.x-0.058;
      float vault=mix(0.24,0.83,u_p.x);
      for(int i=0;i<10;i++){
        float z=float(i)/9.0;
        float reach=1.0-smoothstep(0.48+0.5*u_complexity,0.52+0.5*u_complexity,z);
        float angular=0.91*(z-0.65);
        float radius=0.61+z*0.56;
        vec2 d=vec2(q.x-angular*q.y+radius,q.y/vault);
        float arc=length(vec2(max(0.0,d.x),d.y))-radius;
        float join=smoothstep(0.0,0.117,q.y);
        float path=mix(pier+0.117*z,arc,join);
        float bevel=bell((path-0.008)*92.0);
        float occlusion=bell((path+0.013)*31.5);
        float spec=stripLine(path-0.013,0.0018);
        float bounce=bell((p.y+0.12-0.21*cos(t+2.4*z))*4.84);
        c*=1.0-0.72*occlusion*reach;
        c+=reach*(light*bevel*plaster*(0.09+0.23*ray)+gilt*spec*(0.12+0.39*bounce));
      }
      float vapour=billow(vec2(slant*3.21,p.y*2.1)+u_seed.xw+0.34*orbit(t));
      c+=light*(0.087*ray+0.043*key)*exp2(vapour*2.4);
      return stagePrint(c,fn);
    }
  `),
  stage(61, 'suspended-stelae', 'Suspended Stelae', 'form', 'columns', 38,
    'lift', 'Suspension travel', ['monolith', 'floating', 'pillars'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float aa=opticalPixel();
      vec3 stone=gel(u_pal[1]),bronze=gel(u_pal[2]),tip=gel(u_pal[3]);
      vec3 c=stone*(0.03+0.23*spot((p+vec2(-0.234,0.32))*vec2(1.41,3.34)));
      for(int j=0;j<3;j++){
        float z=float(j)*0.5;
        float spacing=(0.389-0.21*u_complexity)*(0.84+0.5*z);
        float x=(p.x+0.058*cos(t+z)+0.23*z)/spacing+u_seed.w;
        float id=floor(x);
        float h=hash12(vec2(id,z+u_seed.x));
        float u=fract(x)-0.5;
        float lift=(0.046+u_p.x*0.176)*cos(t+id*1.3+z*5.7);
        float v=p.y-0.62*(h-0.5)+lift;
        float cap=abs(v+0.087*u)-mix(0.11,0.327,h);
        float w=mix(0.13,0.364,h);
        float side=spacing*(abs(u)-w);
        float edge=max(side,cap);
        float mask=1.0-smoothstep(-aa,aa,edge);
        float wire=stripLine(spacing*u,0.00076)*smoothstep(0.0,0.08,v);
        float narrow=smoothstep(w-0.125-aa/spacing,w-0.125+aa/spacing,u);
        float light=bell((v+0.21*cos(t-h*4.3))*8.16);
        vec3 core=mix(stone,bronze,0.5+0.48*u)*(0.032+0.072*light);
        core+=bronze*narrow*(0.069+0.14*light);
        c+=tip*wire*0.18;
        c*=1.0-0.41*bell(edge*24.66);
        c=mix(c,core,mask);
        c+=tip*stripLine(edge,0.00125)*(0.069+0.59*narrow+0.27*light);
        c+=bronze*0.16*exp(-abs(cap)*69.4)*mask;
      }
      return stagePrint(c,fn);
    }
  `),
  stage(62, 'lenticular-gallery', 'Lenticular Gallery', 'pane', 'columns', 30,
    'lens', 'Lens curvature', ['optical', 'fluted', 'glass'], GLASS + LIGHT_RESPONSE + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float pitch=mix(0.21,0.043,u_complexity);
      vec2 q=turn(-0.092+0.04*cos(t+u_seed.y))*p;
      float x=q.x/pitch+fract(u_seed.x)+0.37*sin(t);
      float u=2.0*fract(x)-1.0;
      float r=sqrt(max(0.0,1.0-u*u));
      float bend=0.044+0.179*u_p.x;
      vec2 incident=p+vec2(bend*u,-0.017*u+0.136*cos(t+q.x*1.42));
      vec2 delta=vec2((0.002+0.014*u*u)*(0.7+u_p.x),0);
      vec3 caustic=splitRay(incident,delta);
      vec3 image=mix(caustic,lamp(incident+vec2(0.172*r,0.25*u)),0.24);
      float light=0.31+0.69*bell((q.y+0.31*cos(t+q.x*2.11))*4.6);
      image*=0.32+0.68*r;
      image+=gel(u_pal[2])*(0.026+0.26*bell((u-0.89)*16.4))*light;
      image+=gel(u_pal[1])*0.24*bell((u+0.72)*7.1);
      return u_pal[0]+exposeLight(image*(0.26+u_p.y)*diffuseKey(fn),fn);
    }
  `, STUDIO_LIGHT),
  stage(63, 'rangefinder-halos', 'Rangefinder Halos', 'form', 'field', 41,
    'aperture', 'Sweep aperture', ['radar', 'halos', 'pulse'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      float t=u_theta*u_osc;
      vec2 p=framePoint(fn);
      vec2 q=p-vec2(0.18*u_resolution.x/u_resolution.y,0.135)+0.043*orbit(t+u_seed.x);
      float r=length(q);
      vec2 axis=q/max(r,0.0001);
      vec3 back=gel(u_pal[1]),rim=gel(u_pal[2]),hot=gel(u_pal[3]);
      float cloud=billow(2.65*p+u_seed.zx+0.32*orbit(t));
      vec3 c=back*(0.022+0.085*bell((r-0.31)*5.18))*exp2(2.76*cloud);
      for(int i=0;i<9;i++){
        float k=float(i);
        float ring=0.087+0.061*k+0.006*k*cos(t+u_seed.w+0.78*k);
        float d=r-ring;
        float z=k/8.0;
        float width=1.0-smoothstep(0.27+u_p.x*0.71,0.31+u_p.x*0.71,z);
        vec2 a=turn(1.21*k+u_seed.y+t*(1.0+mod(k,2.0)))*axis;
        float edge=smoothstep(-0.96+1.63*z,-0.71+1.64*z,a.x);
        float trace=0.072+0.928*edge;
        float notch=cos((atan(a.y,abs(a.x)+0.000001)+PI)*(38.0+4.0*k));
        float ticks=smoothstep(0.23,0.68,notch)*stripLine(d+0.019,0.0031);
        ticks*=smoothstep(0.016,0.068,r*TAU/(38.0+4.0*k));
        float activeRing=smoothstep(k-1.0,k,2.11+5.92*u_complexity);
        float wire=stripLine(d,0.0013+0.0023*width)+0.32*stripLine(d+0.009,0.00073);
        float pin=spot((a-vec2(1,0))*ring*86.0);
        c+=activeRing*(rim*(wire*trace+0.31*ticks+0.066*edge*bell(d*38.2))
            +hot*(pin*bell(d*115.6)+0.26*width*wire));
      }
      return stagePrint(c,fn);
    }
  `),
  stage(64, 'crossfade-gantry', 'Crossfade Gantry', 'haze', 'horizon', 40,
    'tilt', 'Beam tilt', ['diagonal', 'wash', 'beams'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn) {
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),hot=gel(u_pal[3]);
      vec3 c=a*(0.018+0.056*bell((p.y+0.49)*4.2));
      float fog=billow(p*vec2(2.24,3.73)+0.51*orbit(t)+u_seed.wx);
      float mist=brush(p*13.14+0.26*orbit(t+0.51)+u_seed.zw);
      for(int i=0;i<8;i++){
        float k=float(i);
        float signX=mod(k,2.0)*2.0-1.0;
        float z=floor(k*0.5);
        float gain=smoothstep(z-0.91,z+0.12,0.63+2.71*u_complexity);
        float source=0.318+z*0.118;
        float h=0.433-p.y;
        float x=signX*p.x-source;
        float angle=0.33+0.64*u_p.x+0.34*sin(t+signX*0.31+z*0.46+u_seed.x);
        float v=x+angle*h;
        float w=0.015+max(h,0.0)*(0.054+0.012*z);
        float beam=bell(v/w)+0.37*bell(v/(w*2.87));
        float lamp=spot(vec2(x,h)*63.71);
        float halo=spot(vec2(x,h)*12.21);
        vec3 color=mix(a,b,0.5+0.47*signX*cos(t*2.0+z*0.4));
        float visible=smoothstep(-0.025,0.016,h);
        c+=gain*(color*(0.27*halo+0.232*beam*visible*exp(-1.7*h))*exp2(fog*1.61+mist*0.31)
              +hot*lamp*2.86);
      }
      return stagePrint(c,fn);
    }
  `),
  stage(65, 'contour-amphitheatre', 'Contour Amphitheatre', 'form', 'horizon', 27,
    'bowl', 'Terrace curve', ['terraces', 'contours', 'steps'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn) {
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float offset=0.22*cos(t+u_seed.z);
      float span=(0.19+u_p.x*0.62)*(p.x-offset)*(p.x-offset);
      float y=p.y-span+0.046*sin(t-2.41*p.x);
      float a=0.58-y;
      float scale=5.32+8.21*u_complexity;
      float q=log2(1.0+max(0.0,a))*scale+fract(u_seed.w)+u_phase*u_osc;
      float v=fract(q);
      float rib=abs(v-0.53);
      float face=smoothstep(0.03,0.11,v)*(1.0-smoothstep(0.61,0.63,v));
      float light=bell((p.x-0.62*cos(1.86*y+t))*3.26);
      float key=0.11+0.34*light+0.23*(0.5+0.5*cos(2.71*y+u_seed.x));
      vec3 c=mix(gel(u_pal[1]),gel(u_pal[2]),smoothstep(-1.43,0.26,y))*
              (0.039+0.14*face+0.16*bell(rib*17.0))*key;
      c+=gel(u_pal[2])*0.051*light;
      c+=gel(u_pal[3])*stripLine((v-0.61)/scale,0.0012)*(0.047+0.56*light);
      return stagePrint(c,fn);
    }
  `),
  stage(66, 'crystal-cleavage', 'Crystal Cleavage', 'pane', 'field', 48,
    'cut', 'Facet cut', ['crystal', 'facets', 'refraction'], GLASS + LIGHT_RESPONSE + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float density=2.24+4.81*u_complexity;
      vec2 q=turn(-0.49+0.053*sin(t+u_seed.x))*p*vec2(1.0,0.81);
      q+=0.052*orbit(t);
      vec2 grid=q*density+u_seed.zw;
      vec2 id=floor(grid);
      vec2 g=fract(grid);
      vec2 h=hash22(id);
      if(h.x<0.52)g.x=1.0-g.x;
      float cut=g.y-g.x;
      float aa=opticalPixel()*density;
      float halfPlane=smoothstep(-aa,aa,cut);
      vec2 normal=vec2(h.x-0.42,h.y-0.67)+vec2(0.64,0.36)*(halfPlane-0.5);
      float bend=0.15+0.52*u_p.x;
      vec2 ray=p+normal*bend;
      vec3 crystal=splitRay(ray,normal*(0.013+0.026*u_p.x));
      float facet=min(abs(cut),min(min(g.x,g.y),min(1.0-g.x,1.0-g.y)));
      float edge=bell(facet/(aa+0.008))*0.011/(0.011+aa);
      float shaft=bell((cut-0.074)*12.1);
      float light=bell((p.x+0.41*p.y+0.59*cos(t+u_seed.w))*3.72);
      vec3 c=crystal*(0.39+0.64*h.x)+gel(u_pal[1])*(0.023+0.047*h.y);
      c+=gel(u_pal[2])*(0.14*shaft*light+0.087*bell(facet*10.17));
      c+=gel(u_pal[3])*edge*(0.12+0.39*light);
      return u_pal[0]+exposeLight(c*diffuseKey(fn)*(0.193+1.32*u_p.y),fn);
    }
  `, STUDIO_LIGHT),
  stage(67, 'arc-mobile', 'Arc Mobile', 'form', 'field', 44,
    'opening', 'Arc opening', ['bauhaus', 'arcs', 'mobile'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      vec3 ink=gel(u_pal[1]),glaze=gel(u_pal[2]),metal=gel(u_pal[3]);
      float aa=opticalPixel();
      float grain=0.156*grainField(p,348.0)+0.063*brush(83.7*p+u_seed.zw);
      vec3 c=ink*(0.019+0.076*spot((p-vec2(0.57,0.62))*1.78));
      for(int i=0;i<6;i++){
        float k=float(i);
        float h=hash12(vec2(k,u_seed.x));
        float swing=0.17*sin(t+1.87*k+u_seed.z);
        vec2 center=vec2(0.83*cos(2.75*k+0.31),0.41-0.143*k);
        center.x*=min(1.0,0.57*u_resolution.x/u_resolution.y);
        vec2 q=p-center;
        q.x+=swing*(0.5-p.y);
        float radius=0.079+h*0.191;
        float wire=stripLine(q.x,0.0013)*smoothstep(0.0,0.062,q.y);
        vec2 a=turn(3.63*k+swing*2.4)*q;
        float d=length(q)-radius;
        float bar=max(abs(d)-0.39*radius,a.y+radius*(1.4*u_p.x-0.68));
        float dotDisc=length(q)-0.34*radius;
        float shape=min(bar,dotDisc);
        float mask=1.0-smoothstep(-aa,aa,shape);
        float visible=smoothstep(k-1.0,k,1.37+3.67*u_complexity);
        float light=bell((a.x/radius+0.091+0.94*sin(t+k))*1.87);
        vec3 paint=mix(ink,glaze,h)*(0.12+0.18*light);
        paint=mix(paint,metal*(0.143+0.29*light),1.0-smoothstep(-aa,aa,dotDisc));
        c+=visible*metal*wire*0.29;
        c*=1.0-0.63*visible*bell((shape+0.007)*29.91);
        c=mix(c,paint,mask*visible);
        c+=visible*metal*stripLine(shape,0.00174)*(0.082+0.253*light);
      }
      return stagePrint(c*(1.0+grain),fn);
    }
  `),
  stage(68, 'vertical-cadence', 'Vertical Cadence', 'form', 'columns', 45,
    'throw', 'Fader travel', ['equalizer', 'vertical', 'kinetic'], STAGE_LIGHT + glsl`
    vec3 renderLook(vec2 uv,vec2 fn){
      vec2 p=framePoint(fn);
      float t=u_theta*u_osc;
      float count=9.3+21.3*u_complexity;
      float q=p.x*count+u_seed.y;
      float id=floor(q);
      float col=fract(q)-0.5;
      float h=hash12(vec2(id,u_seed.x));
      float flutter=0.26*cos(1.41*id-t*2.0)+0.39*sin(0.34*id+t);
      float top=0.023+(0.096+0.46*u_p.x)*(flutter+0.61*(h-0.5));
      float d=p.y-top;
      float aa=opticalPixel();
      float gate=1.0-smoothstep(-aa,aa,d);
      float blade=1.0-smoothstep(0.18-0.5*aa*count,0.18+0.5*aa*count,abs(col));
      float grid=abs(fract((p.y+0.5)*69.0)-0.5);
      float cut=mix(0.76,1.0-smoothstep(0.31,0.45,grid),1.0-smoothstep(0.11,0.46,aa*69.0));
      float flare=exp(-abs(d)*23.54);
      float flow=0.5+0.5*sin(4.35*p.x+t+u_seed.w);
      vec3 gelA=gel(u_pal[1]),gelB=gel(u_pal[2]);
      vec3 ink=mix(gelA,gelB,flow);
      vec3 c=gelA*(0.012+0.034*gate)+ink*flare*0.19;
      c+=ink*blade*gate*cut*(0.23+0.72*flare)*exp(-abs(d)*4.14);
      c+=gel(u_pal[3])*blade*stripLine(d,0.00271)*(0.71+1.23*h);
      c+=ink*bell((d+0.46)*12.7)*(0.021+0.15*blade);
      return stagePrint(c,fn);
    }
  `),
]);
