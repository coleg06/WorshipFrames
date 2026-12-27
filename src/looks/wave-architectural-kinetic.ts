// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { RELAY } from './relay.js';
import { PORTAL } from './portal.js';
import { HOUSE_AIR } from './house-lights.js';
import { RISERS } from './risers.js';
import { MERCURY } from './mercury.js';
import { LIGHT_STRINGS } from './strings.js';
import { CORBEL_SKY, FAN_VAULT } from './fan-vault.js';
import { HALO_BOX, LENTICULAR } from './lenticular.js';
import { stillLife } from './still-life.js';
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
  label: string, tags: string[], body: string, lightSource?: string, version = 2,
): LookManifest {
  return {
    id, slug, name, family, version, composition, channels: ['O'],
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
  stage(53, 'chevron-relay', 'Chevron Relay', 'form', 'columns', 127,
    'rake', 'Chevron rake', ['chevron', 'kinetic', 'stage'], RELAY, undefined, 3),
  stage(54, 'processional-portal', 'Processional Portal', 'form', 'columns', 116,
    'depth', 'Hall depth', ['perspective', 'colonnade', 'architecture'], PORTAL, HOUSE_AIR, 3),
  stage(55, 'mercury-blades', 'Mercury Blades', 'material', 'columns', 116,
    'warp', 'Reflection bend', ['liquid', 'chrome', 'prism'], MERCURY, undefined, 3),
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
  stage(59, 'counterpoint-ribbons', 'Counterpoint Ribbons', 'current', 'horizon', 114,
    'span', 'Ribbon span', ['harmonic', 'ribbon', 'lattice', 'fiber-optic', 'light'], LIGHT_STRINGS, undefined, 3),
  stillLife(stage(60, 'fan-vault', 'Fan Vault', 'form', 'columns', 32,
    'rise', 'Vault rise', ['cathedral', 'stone', 'vault', 'church', 'gothic'], FAN_VAULT, CORBEL_SKY), 'corbel', 'architecture'),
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
    'lens', 'Lens curvature', ['optical', 'fluted', 'lens', 'prism', 'glass'], LENTICULAR, HALO_BOX, 3),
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
  stage(68, 'vertical-cadence', 'Vertical Cadence', 'form', 'columns', 114,
    'throw', 'Fader travel', ['equalizer', 'vertical', 'kinetic'], RISERS, HOUSE_AIR, 3),
]);
