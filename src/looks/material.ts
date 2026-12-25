// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { RADIANCE } from './radiance.js';

// Pigment has a lower diffuse white than an emissive surface. Compress
// the highlights of the paper and fabric where white type needs contrast.
const MATTE = RADIANCE + glsl`
  vec3 matte(vec3 c,vec2 fn){
    float y=luma709(c);
    float excess=max(0.0,y-0.112);
    float span=0.077+0.51*smoothstep(0.26,0.5,abs(fn.y-0.5));
    return c*(1.0-excess*excess/((span+excess)*max(y,0.0001)));
  }
`;

// A swaying olive branch used as a gobo. Each leaf joins the curved stem
// at a seeded distance and twists by a different amount as the wind passes.
const OLIVE = MATTE + glsl`
  float olive(vec2 p,float t,float blur,float seed){
    float flex=0.182+0.086*sin(t+seed);
    float stem=p.x-0.19*p.y+flex*p.y*p.y;
    float mask=(1.0-smoothstep(0.62,0.71,p.y))*bell(stem/(0.006+blur))*0.76;
    for(int i=0;i<13;i++){
      float k=float(i);
      float side=i%2==0?-1.0:1.0;
      float y=k*0.061-0.12;
      float r=hash12(vec2(seed,k));
      vec2 v=p-vec2(0.19*y-flex*y*y,y);
      v=turn(side*(0.39+0.75*r+0.162*sin(t+2.95*r+1.65*y)))*v;
      float size=0.18+0.16*r-0.136*y;
      float a=v.y/size;
      float width=(0.023+0.029*r)*(0.87+0.12*sin(2.0*t+4.3*k));
      float edge=abs(v.x-0.024*side*a*(1.0-a))-width*(1.0-abs(2.0*a-1.0)*abs(2.0*a-1.0));
      mask=max(mask,1.0-smoothstep(-blur,blur,max(edge,abs(v.y-size*0.5)-0.5*size)));
    }
    return mask;
  }
`;

const LINEN_SOURCE = OLIVE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    float aspect=u_resolution.x/u_resolution.y;
    vec2 m=orbit(t)*u_p.x;
    vec2 q=turn(-0.38)*(p-0.117*m);
    float pool=spot(q*vec2(0.82,0.94)/u_p.w);
    float jamb=abs(q.x-0.23+0.08*sin(t));
    float light=0.16+0.84*smoothstep(0.002,0.078,min(jamb,abs(q.y-0.175)));
    float shadow=olive(turn(0.69)*(p+vec2(0.51*aspect,0.17)-0.063*m),t,0.032,u_seed.w);
    shadow=max(shadow,olive(turn(-0.46)*(p-vec2(0.43*aspect,-0.51)+0.042*m),t,0.016,u_seed.z));
    vec2 st=p*vec2(5.4,4.3)*(0.64+0.72*u_complexity)+u_seed.xy;
    float fold=brush(st+0.34*brush(1.6*st));
    float crinkle=brush(st*vec2(1.91,12.3)+fold)*0.18;
    // Two interwoven thread directions at a fixed pitch in output space.
    float safe=u_cameraSafe;
    float pitch=max(u_p.y*min(u_outputRes.x,u_outputRes.y)/wfDensity(),mix(8.0,12.0,safe));
    float resolve=smoothstep(2.8,6.0,pitch/u_pxScale);
    vec2 weave=fn*u_outputRes/pitch+0.26*fold;
    vec2 warp=cos(TAU*weave+0.32*brush(weave*0.77));
    float crossWeave=sin(PI*weave.x)*sin(PI*weave.y);
    float threads=mix(warp.x,warp.y,0.5+0.5*crossWeave)+0.26*min(warp.x,warp.y);
    float fleck=brush(st*54.0);
    float tooth=(0.19*threads*resolve+0.15*fleck)*(1.0-0.44*safe);
    vec3 base=mix(gel(u_pal[1]),gel(u_pal[2]),0.42+0.24*fold);
    vec3 c=base*(0.066+0.13*pool);
    c+=(0.15*gel(u_pal[2])+0.24*u_pal[3])*light*(0.34+0.71*pool);
    c*=1.0-0.74*shadow;
    c*=exp2(0.87*fold+crinkle+tooth*u_p.z);
    return matte(u_pal[0]+balanceGel(c,base,fn)*diffuseKey(fn),fn);
  }
`;

// Separate spot-colour plates move by a few output pixels. The printed
// halftone disappears into its mean ink coverage when a dot is subpixel.
const RISO_SOURCE = MATTE + glsl`
  float ink(vec2 p,float tone,float angle,float pitch) {
    float cover=sqrt(tone/PI);
    vec2 dots=fract(turn(angle)*p/pitch)-0.5;
    float aa=u_pxScale/pitch;
    float mask=1.0-smoothstep(cover-aa,cover+aa,length(dots));
    return mix(tone,mask,smoothstep(2.4,5.8,pitch/u_pxScale));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float aa=1.2/u_resolution.y;
    vec2 printPos=fn*u_outputRes;
    float paper=brush(p*137.0+u_seed.yz);
    float grain=grainField(p,883.0);
    float pitch=mix(8.0,12.0,u_cameraSafe)*(1.58-0.55*u_complexity);
    vec2 registerShift=u_p.y*vec2(1.0,-0.55)/u_outputRes.y;
    vec2 q=(p-vec2(0.248*u_resolution.x/u_resolution.y,0.183))/u_p.x;
    q-=vec2(0.081*sin(t),0.047*cos(t))+0.031*m;
    float rough=0.0024*paper;
    float disc=length(q)+rough;
    float body=1.0-smoothstep(0.193-aa,0.193+aa,disc);
    float rim=bell((length(q+registerShift)-0.198)/(0.002+aa));
    float screen=ink(printPos,0.37,0.261,pitch);
    vec3 dark=gel(u_pal[1]),rust=gel(u_pal[2]),gold=gel(u_pal[3]);
    float cloud=brush(p*vec2(2.1,31.0)+0.12*m+u_seed.zy);
    vec3 c=mix(dark*0.112,rust*0.419,smoothstep(-0.14,0.46,p.y+0.137*cloud));
    c*=0.99+0.17*screen+0.103*paper;
    c+=rust*(0.21*rim+0.081*bell((disc-0.212)*24.0));
    c=mix(c,gold*(0.58-0.17*screen),body);
    for(int i=0;i<6;i++){
      float k=float(i);
      float h=0.031-0.091*k;
      float a=sin(1.48*k+u_seed.y);
      float x=(p.x+0.022*(1.0+k)*sin(t+k))/u_p.x;
      h+=0.132*sin(3.3*x+1.16*k)+0.09*a+0.042*brush(vec2(6.4*x,k+0.32));
      h+=rough+0.103*(u_p.w-0.28);
      float fill=1.0-smoothstep(h-aa,h+aa,p.y);
      float second=1.0-smoothstep(h-aa,h+aa,p.y+registerShift.y+registerShift.x*a);
      float stipple=ink(printPos+vec2(4.3,k),0.24+0.21*u_p.w,0.51*k,pitch);
      vec3 pigment=mix(rust,dark,0.18+0.146*k);
      pigment*=0.31-0.048*k;
      c=mix(c,pigment*(0.78+0.38*stipple),fill);
      c+=rust*max(0.0,second-fill)*0.196;
    }
    float speck=grainField(p+0.023*orbit(t),612.0);
    c*=1.0+(0.175*paper+0.21*mix(grain,speck,u_p.z))*(1.0-0.53*u_cameraSafe);
    return matte(u_pal[0]+balanceGel(c,rust,fn)*diffuseKey(fn),fn);
  }
`;

// Limewashed plaster with a moving arch of afternoon light. Relief is a
// finite difference of the same height field that breaks up the paint.
const PLASTER_SOURCE = OLIVE + glsl`
  float plaster(vec2 p){
    return billow(p)*0.65+0.31*brush(p*9.4)+0.16*brush(p*32.6);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 m=orbit(t);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 q=p-vec2(0.196*aspect+0.25*m.x,0.09+0.044*m.y);
    q.x-=q.y*(0.78-0.61*u_p.x);
    float arch=length(vec2(q.x,max(0.0,q.y)))-0.67*u_p.z;
    float softness=0.014+0.026*smoothstep(-0.22,0.47,q.x);
    float shadow=olive(turn(-0.56)*(p-vec2(0.43*aspect,-0.44)-0.063*m),t,0.029,u_seed.z);
    float light=1.0-smoothstep(-softness,softness,arch);
    light*=smoothstep(0.006,0.049,min(abs(q.x-0.115),abs(q.y+0.09)));
    light*=1.0-0.87*shadow;
    vec2 st=p*(3.67+2.36*u_complexity)+u_seed.zw;
    float h=plaster(st);
    float relief=h-plaster(st+vec2(0.018,0.007+0.013*u_p.x));
    float tooth=brush(st*66.0);
    vec3 body=gel(u_pal[1]),wall=gel(u_pal[2]),cream=gel(u_pal[3]);
    vec3 paint=mix(body,wall,clamp(0.54+0.58*h*u_p.y,0.0,1.0));
    vec3 c=paint*(0.061+0.13*bell(1.6*arch));
    c+=mix(wall,cream,0.68)*light*(0.352+0.21*u_p.x);
    c*=exp2(h*0.83*u_p.y+(1.72*relief+0.27*tooth)*u_p.w*(1.0-0.36*u_cameraSafe));
    c*=diffuseKey(fn)+0.39*smoothstep(0.24,0.50,abs(p.y));
    return matte(u_pal[0]+balanceGel(c,paint,fn),fn);
  }
`;

export const MATERIAL_LOOKS: readonly LookManifest[] = [
  {
    id: 8,
    slug: 'linen',
    name: 'Linen',
    family: 'material',
    version: 2,
    composition: 'field',
    channels: ['O'],
    nativeRate: 0,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0,
    boilThreshold: 99,
    bitrateBoost: 1.15,
    defaultPaletteId: 10,
    defaultFinishId: 0,
    params: [
      param('lightPath', 'Light path', 0, 1, 0.6, true),
      param('weave', 'Weave', 0.006, 0.02, 0.009, true, { unit: '× short side' }),
      param('weaveStrength', 'Weave strength', 0, 1, 0.8, false),
      param('lightSize', 'Light size', 0.35, 0.9, 0.52, false),
    ],
    fragmentSource: LINEN_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['texture', 'quiet', 'handmade', 'any'],
  },
  {
    id: 9,
    slug: 'riso',
    name: 'Riso',
    family: 'material',
    version: 2,
    composition: 'field',
    channels: ['E', 'W', 'G'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.6,
    bitrateBoost: 1.15,
    defaultPaletteId: 11,
    defaultFinishId: 0,
    params: [
      param('shapeScale', 'Shape scale', 0.6, 1.6, 1.0, true),
      param('misregister', 'Misregister', 2, 4, 3, true, { unit: 'px' }),
      param('livingGrain', 'Living grain', 0, 1, 0, false),
      param('coverage', 'Ink coverage', 0, 1, 0.28, false),
    ],
    fragmentSource: RISO_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['print', 'handmade', 'two-ink', 'youth'],
  },
  {
    id: 10,
    slug: 'plaster',
    name: 'Plaster',
    family: 'material',
    version: 3,
    composition: 'field',
    channels: ['W'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0,
    boilThreshold: 99,
    bitrateBoost: 1.1,
    defaultPaletteId: 7,
    defaultFinishId: 0,
    params: [
      param('lightAngle', 'Light angle', 0, 1, 0.25, true),
      param('mottle', 'Mottle', 0, 1, 0.5, true),
      param('lightWidth', 'Light width', 0.3, 0.9, 0.46, false),
      param('relief', 'Relief', 0, 1, 0.6, false),
    ],
    fragmentSource: PLASTER_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['quiet', 'prayer', 'communion', 'sermon', 'lent'],
  },
];
