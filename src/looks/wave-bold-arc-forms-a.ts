// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { TRACERY } from './tracery.js';
import { FILIGREE } from './metalwork.js';
import { GLASS, STUDIO_LIGHT } from './glass.js';
import { LIGHT_RESPONSE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// All metal contours share a rounded profile, a grazing edge and a
// contact shadow. Distances and bevels are measured in frame heights.
const INLAY = FILIGREE + glsl`
  vec3 gild(vec3 c,float d,float w,vec3 dye,float key,float gloss){
    float aa=0.81/u_resolution.y;
    float mask=wire(d,w,aa);
    float v=d/max(0.001,w);
    float body=bell((v+0.29)*1.61);
    float edge=bell((d-0.79*w)/(0.0011+aa))*0.0016/(0.0016+aa);
    float satin=bell((v+0.49)*4.18)*min(1.0,w/aa);
    c*=1.0-0.72*bell((d+0.94*w)/(w+0.008));
    vec3 metal=dye*(0.051+0.33*body)*(0.44+0.83*key);
    metal+=u_pal[3]*(0.061+0.46*key)*satin*gloss;
    c=mix(c,metal,mask);
    c+=gel(u_pal[3])*key*gloss*edge*1.04;
    return c+dye*key*exp(-abs(d)/(0.021+w))*0.19;
  }
  float grazing(float s,float phase){
    return 0.056+0.94*bell(3.24*(s-0.71*sin(phase)));
  }
`;

const VAULT_CHOIR_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 c=litSilk(p,1.21)*0.66;
    float aspect=u_resolution.x/u_resolution.y;
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float span=0.26+0.124*k;
      vec2 q=vec2(p.x-0.047*m.x,p.y+0.12+0.036*k);
      q.x*=mix(1.0,1.83/max(aspect,0.97),0.49);
      float side=0.5+0.5*tanh(q.x*11.4);
      float shift=0.45*span;
      float sweep=0.031*sin(t+0.81*k)+0.019*u_p.z*cos(q.y*5.07+t);
      vec2 v=vec2(abs(q.x)+shift,max(0.0,q.y));
      float d=length(v)-span-shift+sweep;
      float angle=atan(q.x,max(0.0,q.y)+0.014);
      float pulse=grazing(angle*0.79,t+0.53*k);
      vec3 metal=mix(a,b,side);
      c+=metal*exp(-abs(d+0.047)*19.6)*0.11;
      c=gild(c,d,u_p.y*(0.67+0.081*k),metal,pulse,u_p.w);
      c+=metal*wire(d+0.89*u_p.y,0.002,0.79/u_resolution.y)*(0.43+pulse)*u_p.w;
      c=gild(c,d+0.048,0.0026+0.002*u_complexity,mix(b,a,side),0.32+pulse*0.291,u_p.w);
      float halo=exp(-87.1*abs(d-0.03))*bell(q.x*2.41);
      c+=u_pal[3]*halo*u_p.w*0.193;
    }
    return burnish(c,fn);
  }
`;

const ORBIT_BRAID_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 c=litSilk(p,0.67)*0.52;
    c+=gel(u_pal[1])*0.031;
    vec2 q=turn(0.27+0.13*sin(t))*(p-0.041*m);
    vec2 v=q*vec2(0.51,1.0);
    float a=atan(v.y,v.x+0.000013);
    float r=length(v);
    float aa=1.0/u_resolution.y;
    float wires=floor(u_p.x+0.5);
    for(int i=0;i<5;i++){
      float k=float(i);
      if(k>=wires)break;
      float phase=TAU*k/wires;
      float angle=3.0*a+phase+t;
      float depth=0.5+0.5*cos(angle);
      float radius=0.365+0.094*u_p.z*sin(angle)+0.049*cos(a+phase-t);
      float d=r-radius;
      vec3 dye=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.5*sin(phase+1.6));
      float light=grazing(sin(a),t+0.67*k);
      c=gild(c,d,u_p.y*(0.3+0.76*depth),dye,light+0.31*depth,0.86);
      c+=dye*bell(d*54.19)*0.19*depth;
      c+=dye*wire(d+0.006,0.0018,aa)*(0.13+0.98*depth);
      float ticks=13.0+floor(28.0*u_complexity);
      float dotAngle=(fract((a+phase+t)*ticks/TAU)-0.5)*TAU*radius/ticks;
      float bead=spot(vec2(d-0.019,dotAngle)/(0.0037+aa))*0.0041/(aa+0.0041);
      c+=u_pal[3]*bead*u_p.w*(0.23+1.42*depth);
    }
    return burnish(c,fn);
  }
`;

const PRISM_FAN_SOURCE = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 origin=vec2(0.354*u_resolution.x/u_resolution.y,-0.62-0.13*u_p.z);
    vec2 v=p-origin-0.037*m;
    float angle=atan(v.x,v.y)+0.23*sin(t)+u_seed.x*0.0073;
    float span=(1.39+1.87*u_p.z)/u_p.x;
    float id=floor(angle/span);
    float edge=(fract(angle/span)-0.5)*span;
    float radius=length(v);
    float face=(0.5*span-abs(edge))*radius;
    float x=edge/span;
    vec2 n=vec2(cos(angle-edge),-sin(angle-edge));
    float phase=t+0.66*id;
    float aa=0.71/u_resolution.y;
    vec2 lens=n*(x+0.31*sin(phase))*u_p.y*4.37;
    vec3 c=splitRay(p+lens,lens*0.194);
    vec3 dye=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.5*cos(1.09*id));
    c+=dye*(0.036+0.073*bell(x*1.46));
    float shoulder=bell((x+0.12*sin(phase))*3.21);
    float glint=bell((radius-0.86-0.38*sin(phase))*5.76);
    c*=0.38+0.99*shoulder;
    float rim=bell(face/(0.0031+aa))*0.004/(0.004+aa);
    float bevel=bell((face-0.06*u_p.y)/(0.002+aa));
    c+=gel(u_pal[3])*u_p.w*(rim+0.56*bevel+0.49*shoulder*u_complexity)*(0.11+0.94*glint);
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

const SPIROGRAPH_HALO_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float t=TAU*drift();
    vec2 q=p+vec2(0,0.17)-0.031*m;
    q.x*=0.73;
    float r=length(q);
    float a=atan(q.y,q.x+0.000017);
    float px=0.84/u_resolution.y;
    float count=floor(u_p.x+0.5);
    float n=5.0+floor(5.0*u_complexity);
    vec3 c=litSilk(p,1.13)*0.63;
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=count)break;
      float twist=TAU*k/count+t+0.229*m.x;
      float wave=cos(a*n+twist);
      float base=0.427+0.024*cos(a*3.0-t)+0.181*u_p.z*wave;
      float d=r-base;
      vec3 color=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.5*cos(twist));
      float w=u_p.y*(0.91+0.32*wave);
      float shine=grazing(sin(2.0*a+twist),t+0.61*k);
      float roll=0.5+0.5*sin(a*n+twist);
      c+=color*exp(-abs(d)*27.9)*(0.039+0.31*roll);
      float stride=0.0062+u_p.y*0.28;
      float h=d/stride;
      float fine=bell((fract(h+0.5)-0.5)/(0.083+px/stride))*stride/(stride+6.0*px);
      c+=u_p.w*color*fine*bell(d*27.69)*(0.41+0.61*roll);
      c=gild(c,d,w*0.46,color,shine*roll+0.21,u_p.w);
    }
    return burnish(c,fn);
  }
`;

const HARMONIC_BANDS_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 c=litSilk(p,0.5)*0.39;
    c+=gel(u_pal[1])*0.016;
    float n=floor(u_p.x+0.5);
    for(int i=0;i<5;i++){
      float k=float(i);
      if(k>=n)break;
      float f=(k+0.5)/n;
      float phase=TAU*f+t;
      float x=2.71*p.x+phase+0.34*m.x;
      float wave=sin(x)+0.61*cos(1.83*p.x-phase);
      float d=p.y+0.36-0.76*f+0.069*sin(t+0.47*k)+u_p.y*wave;
      d+=u_p.z*0.113*sin(4.91*p.x+t+0.41*k);
      float thickness=(0.036+0.031*cos(x))*(0.74+0.54*u_complexity);
      float roll=0.57+0.42*sin(x-0.47);
      float factor=clamp(0.5+0.43*cos(2.1*p.x+1.92*k),0.0,1.0);
      vec3 color=dye(gel(u_pal[1]),gel(u_pal[2]),factor);
      float pulse=grazing(p.x,phase)+0.28*roll;
      c=gild(c,d,thickness,color,pulse,u_p.w);
      float line=d-thickness*1.43;
      c+=color*bell((d+thickness)*139.4)*u_p.w*(0.13+0.69*pulse);
      c+=color*exp(-abs(line)*146.0)*u_p.w*(0.31+roll);
      c+=gel(u_pal[3])*wire(line,0.0017,0.81/u_resolution.y)*pulse*0.51;
    }
    return burnish(c,fn);
  }
`;

const ROSETTE_GLASS_SOURCE = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=p-0.019*sgWind();
    float r=length(q);
    float a=atan(q.y,q.x+0.000017);
    float petals=floor(u_p.x+0.5);
    float sector=TAU/petals;
    float theta=fract(a/sector+0.5)-0.5;
    float tile=mod(floor(a/sector+0.5),petals);
    vec2 ray=r*vec2(cos(theta*sector),sin(theta*sector));
    float petal=length((ray-vec2(0.29,0))*vec2(0.54,1.0))-0.264*sin(0.5*sector);
    float spoke=abs(theta)*sector*r;
    float rim=abs(r-0.442);
    float halo=abs(r-0.482);
    float border=min(abs(petal),abs(petal-0.021));
    float heart=abs(r-0.117);
    float lead=min(min(rim,halo),heart);
    float tracery=u_p.w;
    if(r>0.117&&r<0.442){
      lead=min(lead,border);
      if(petal>0.021)lead=min(lead,spoke);
    }else if(r>0.482){
      vec2 diamond=fract(turn(0.785)*p*(5.4+1.4*u_complexity))-0.5;
      lead=min(lead,0.155*(0.5-max(abs(diamond.x),abs(diamond.y))));
    }else if(r<0.117){
      lead=min(lead,abs(r-0.059-0.019*cos(petals*a)));
    }else{
      lead=min(lead,r*sector*(0.25-abs(abs(theta)-0.25)));
    }
    float id=tile*3.16+step(0.021,petal)*2.0+step(0.0,petal);
    if(r<0.117)id=4.0;
    if(r>0.482)id=dot(floor(turn(0.785)*p*(5.4+1.4*u_complexity)),vec2(4.29,2.49));
    vec3 c=sgGlass(q,lead,u_p.y,id,0.38+0.46*tracery);
    c*=0.52+0.81*u_p.z;
    float w=bell((q.x+0.6*q.y+0.55*sin(t))*3.92);
    c+=gel(u_pal[3])*w*exp(-abs(lead)*109.3)*u_p.z*0.26;
    c+=sgAir(p)+sgDust(p,0.39*u_p.z);
    float shade=0.61+0.38*w;
    return exposeLight(c*shade,fn);
  }
`;

const KINETIC_RINGS_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float a=u_resolution.x/u_resolution.y;
    vec2 q=p-vec2(-0.383*a,-0.307)-0.047*m;
    float angle=atan(q.y,q.x+0.000017);
    float r=length(q);
    float aa=0.86/u_resolution.y;
    vec3 c=litSilk(p,0.93);
    float count=floor(u_p.x+0.5);
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=count)break;
      float radius=0.113+0.154*k;
      float d=r-radius;
      float travel=angle+(i%2==0?t:-t)+u_seed.z+1.92*k;
      float marker=0.5+0.5*cos((2.0+k)*travel+0.31*k);
      float glint=bell(3.68*sin(travel-0.43*k));
      float lengthScale=0.003+0.013*u_p.z;
      float n=18.0+floor((33.26+17.0*k)*u_p.z);
      float tick=(fract(n*travel/TAU+0.5)-0.5)*TAU*radius/n;
      float tickMask=wire(tick,0.0016,aa)*wire(d-0.043,lengthScale,aa);
      float lit=smoothstep(0.24,0.43,marker);
      vec3 tint=gel(u_pal[1+i%2]);
      c=gild(c,d,u_p.y,tint,0.16+0.74*lit,0.76);
      c+=tint*wire(d-0.016,u_p.y*0.27,aa)*marker;
      c+=gel(u_pal[3])*tickMask*(0.18+0.71*glint)*u_p.w;
      c+=gel(u_pal[3])*spot(vec2(d,0.37*sin(travel))*93.0)*u_p.w;
    }
    return burnish(c,fn);
  }
`;

const LIGHT_RIBS_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 c=litSilk(p,0.77);
    float n=floor(u_p.z+0.5);
    float width=u_p.x/(0.86+0.28*u_complexity);
    vec3 tint=gel(u_pal[2]),glow=gel(u_pal[3]);
    for(int row=0;row<2;row++){
      float k=float(row);
      vec2 q=p+vec2(0.062*m.x+0.5*k*width,0.241+0.29*k);
      float tile=floor(q.x/width+0.5);
      float x=q.x-tile*width;
      float r=width*0.417;
      float a=atan(x,max(0.0,q.y)+0.003);
      float gate=1.0-smoothstep(0.43,0.5,abs(x)/width);
      float light=grazing(a*0.71,t+1.69*tile+k)*gate;
      float rib=length(vec2(abs(x)+0.53*r,max(0.0,q.y)))-1.53*r;
      c+=mix(tint,glow,0.43)*exp(-abs(rib)*12.7)*light*0.16;
      for(int i=0;i<4;i++){
        float j=float(i);
        if(j>=n)break;
        float d=rib+0.052*j;
        vec3 metal=dye(gel(u_pal[1]),tint,0.29+0.66*k);
        c=gild(c,d,u_p.y,metal,0.21+light,0.61+u_p.w*0.33);
        c+=glow*wire(d-0.014,0.0019,0.82/u_resolution.y)*light*u_p.w;
      }
    }
    return burnish(c,fn);
  }
`;

const WAVE_ARCHES_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 q=turn(-0.39)*(p-0.037*m);
    q.y+=0.57;
    float angle=atan(q.y,q.x+0.000013);
    float r=length(q);
    float bend=sin(4.0*angle+t)+0.46*cos(6.0*angle-t);
    float fold=brush(q*1.84+0.31*m+u_seed.yz);
    float path=r+0.117*u_p.y*bend+0.197*u_p.z*fold;
    float stride=u_p.x/(0.83+0.41*u_complexity);
    float offset=path/stride-0.081*sin(t);
    float band=fract(offset);
    float light=bell((q.x+0.52*sin(t)+0.27*fold)*2.26);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),tip=gel(u_pal[3]);
    float mixRatio=0.5+0.49*cos(floor(offset)*0.73+angle+0.16*m.y);
    vec3 tint=dye(a,b,mixRatio);
    vec3 c=tint*(0.031+0.163*band*band);
    c*=1.0-0.76*bell(band*6.37);
    float d=abs(fract(offset+0.5)-0.5)*stride;
    c+=tint*exp(-d*64.0)*(0.091+0.32*light);
    c+=tip*wire(d,0.0012+0.0023*u_p.w,0.84/u_resolution.y)*u_p.w*(0.19+light);
    c+=tint*wire(d-0.008,0.0016,0.87/u_resolution.y)*u_p.w;
    return burnish(u_pal[0]+c+litSilk(p,0.68)*0.18,fn);
  }
`;

const VESICA_LATTICE_SOURCE = INLAY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 q=turn(0.18+0.035*sin(t))*(p+0.062*m);
    float span=u_p.x*(1.19-0.39*u_complexity);
    float radius=(0.43+0.034*u_p.z*cos(t))*span;
    vec3 metal=gel(u_pal[2]),purple=gel(u_pal[1]),key=gel(u_pal[3]);
    vec3 c=litSilk(p,1.16)*0.87;
    float first=1.0;
    for(int i=0;i<2;i++){
      vec2 v=fract(q/span+0.5*float(i))-0.5;
      vec2 dist=abs(v*span);
      float d=length(dist)-radius;
      float a=0.5+0.5*dot(v,vec2(cos(t),sin(t)));
      float pulse=bell((q.x+q.y*0.64-0.59*sin(t))*3.46);
      vec3 dye=mix(purple,metal,a);
      c=gild(c,d,u_p.y,dye,pulse+0.11,u_p.w);
      c+=metal*(0.031+0.067*pulse)*exp(-abs(d)*21.3);
      c+=key*spot(vec2(first,d)*64.0)*u_p.w*(0.29+0.61*pulse);
      first=d;
    }
    return burnish(c,fn);
  }
`;

const MOTION = {
  version: 2,
  channels: ['W', 'E'],
  nativeRate: 0.1,
  nativeWinding: 1,
  nativeOsc: 0,
  breatheThreshold: 0.25,
  boilThreshold: 1.8,
  bitrateBoost: 1.2,
  defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
} as const;

export const WAVE_BOLD_ARC_A_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    ...MOTION,
    id: 121,
    slug: 'vault-choir',
    name: 'Vault Choir',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 63,
    params: [
      param('tiers', 'Tiers', 3, 6, 4, true, { integer: true }),
      param('thickness', 'Thickness', 0.012, 0.04, 0.024, true),
      param('weave', 'Weave', 0, 1, 0.5, false),
      param('glint', 'Glint', 0, 1, 0.7, false),
    ],
    fragmentSource: VAULT_CHOIR_SOURCE,
    tags: ['geometry', 'architectural', 'bold', 'multicolor', 'arc', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 122,
    slug: 'orbit-braid',
    name: 'Orbit Braid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 61,
    params: [
      param('braids', 'Braids', 2, 5, 3, true, { integer: true }),
      param('strandWidth', 'Strand width', 0.006, 0.024, 0.014, true),
      param('amplitude', 'Braid amplitude', 0, 1, 0.5, false),
      param('beads', 'Beads', 0, 1, 0.6, false),
    ],
    fragmentSource: ORBIT_BRAID_SOURCE,
    tags: ['geometry', 'orbital', 'braid', 'bold', 'multicolor', 'arc'],
  },
  {
    ...MOTION,
    id: 123,
    slug: 'prism-fan',
    name: 'Prism Fan',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 66,
    params: [
      param('wedges', 'Wedges', 4, 10, 6, true, { integer: true }),
      param('facetDepth', 'Facet depth', 0.08, 0.22, 0.13, true),
      param('spread', 'Spread', 0, 1, 0.45, false),
      param('edgeFire', 'Edge fire', 0, 1, 0.6, false),
    ],
    lightSource: STUDIO_LIGHT, fragmentSource: PRISM_FAN_SOURCE,
    tags: ['geometry', 'prism', 'faceted', 'bold', 'multicolor', 'rays'],
  },
  {
    ...MOTION,
    id: 124,
    slug: 'spirograph-halo',
    name: 'Spirograph Halo',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 71,
    params: [
      param('ribbons', 'Ribbons', 3, 6, 4, true, { integer: true }),
      param('ribbonWidth', 'Ribbon width', 0.006, 0.024, 0.013, true),
      param('petalDepth', 'Petal depth', 0, 1, 0.55, false),
      param('filament', 'Filament', 0, 1, 0.6, false),
    ],
    fragmentSource: SPIROGRAPH_HALO_SOURCE,
    tags: ['geometry', 'spirograph', 'rosette', 'bold', 'multicolor', 'halo'],
  },
  {
    ...MOTION,
    id: 125,
    slug: 'harmonic-bands',
    name: 'Harmonic Bands',
    family: 'current',
    composition: 'field',
    defaultPaletteId: 68,
    params: [
      param('bands', 'Bands', 2, 5, 3, true, { integer: true }),
      param('amplitude', 'Amplitude', 0.03, 0.16, 0.08, true),
      param('twist', 'Twist', 0, 1, 0.6, false),
      param('crest', 'Crest', 0, 1, 0.6, false),
    ],
    fragmentSource: HARMONIC_BANDS_SOURCE,
    tags: ['ribbons', 'harmonic', 'bold', 'multicolor', 'sweeping', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 126,
    slug: 'rosette-glass',
    name: 'Rosette Glass',
    family: 'pane',
    composition: 'field',
    defaultPaletteId: 69,
    params: [
      param('petals', 'Petals', 6, 12, 8, true, { integer: true }),
      param('leadWidth', 'Lead width', 0.004, 0.016, 0.008, true),
      param('sunlight', 'Sunlight', 0, 1, 0.5, false),
      param('tracery', 'Tracery', 0, 1, 0.6, false),
    ],
    fragmentSource: ROSETTE_GLASS_SOURCE,
    tags: ['stained-glass', 'rosette', 'rose-window', 'bold', 'multicolor', 'pane'],
  },
  {
    ...MOTION,
    id: 127,
    slug: 'kinetic-rings',
    name: 'Kinetic Rings',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 72,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('dashWeight', 'Dash weight', 0.008, 0.026, 0.012, true),
      param('tickDensity', 'Tick density', 0, 1, 0.5, false),
      param('spark', 'Spark', 0, 1, 0.7, false),
    ],
    fragmentSource: KINETIC_RINGS_SOURCE,
    tags: ['geometry', 'kinetic', 'rings', 'bold', 'multicolor', 'arc'],
  },
  {
    ...MOTION,
    id: 128,
    slug: 'light-ribs',
    name: 'Light Ribs',
    family: 'form',
    composition: 'columns',
    defaultPaletteId: 64,
    params: [
      param('bayWidth', 'Bay width', 0.45, 1.0, 0.7, true),
      param('ribWidth', 'Rib width', 0.006, 0.02, 0.011, true),
      param('nested', 'Nested ribs', 1, 4, 2, false, { integer: true }),
      param('pulse', 'Pulse', 0, 1, 0.7, false),
    ],
    fragmentSource: LIGHT_RIBS_SOURCE,
    tags: ['geometry', 'architectural', 'gothic', 'vault', 'bold', 'multicolor'],
  },
  {
    ...MOTION,
    id: 129,
    slug: 'wave-arches',
    name: 'Wave Arches',
    family: 'current',
    composition: 'field',
    defaultPaletteId: 62,
    params: [
      param('spacing', 'Spacing', 0.1, 0.24, 0.17, true),
      param('waveDepth', 'Wave depth', 0, 1, 0.5, true),
      param('interference', 'Interference', 0, 1, 0.55, false),
      param('filament', 'Filament', 0, 1, 0.7, false),
    ],
    fragmentSource: WAVE_ARCHES_SOURCE,
    tags: ['arches', 'ripples', 'interference', 'bold', 'multicolor', 'arc'],
  },
  {
    ...MOTION,
    id: 130,
    slug: 'vesica-lattice',
    name: 'Vesica Lattice',
    family: 'pane',
    composition: 'field',
    defaultPaletteId: 70,
    params: [
      param('cellSize', 'Cell size', 0.3, 0.6, 0.42, true),
      param('lineWidth', 'Line width', 0.003, 0.012, 0.007, true),
      param('breathing', 'Breathing', 0, 1, 0.5, false),
      param('nodeFire', 'Node fire', 0, 1, 0.7, false),
    ],
    fragmentSource: VESICA_LATTICE_SOURCE,
    tags: ['lattice', 'sacred-geometry', 'interlace', 'bold', 'multicolor', 'pane'],
  },
] satisfies LookManifest[]);
