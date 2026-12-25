// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { GLASS, STUDIO_LIGHT } from './glass.js';

// A clear fluted panel looking through to a second, much broader cylinder.
// Trace the transmitting ray and the rim reflection independently so the
// strips of light change width as they run over a flute.
const REEDED_SOURCE = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    vec2 m=orbit(t)*reach();
    float aa=1.0/u_resolution.y;
    float scale=(0.72+0.53*u_complexity)/u_p.x;
    float shift=0.19*m.x+u_seed.y;
    float offset=(p.x+0.042*p.y)*scale+shift;
    float x=2.0*fract(offset)-1.0;
    float falloff=max(0.006,1.0-x*x);
    vec3 n=normalize(vec3(x,0.032,sqrt(falloff)));
    vec3 ray=refract(vec3(0,0,-1),n,0.657);
    vec2 v=ray.xy/min(-0.23,ray.z);
    vec2 q=p+vec2(-0.062*m.x,0.18*sin(2.82*p.x+0.52+t));
    q+=v*vec2(-0.202,-0.083)*u_p.y;
    vec3 c=splitRay(q,0.011*v*u_p.y);
    vec3 spill=lamp(p*vec2(-1.23,0.81)+vec2(0.61*x,-0.051-m.y*0.057));
    float edge=pow(max(0.0,1.0-n.z),2.6);
    c=mix(c,spill,0.04+edge*0.94);
    float shimmer=(0.096+0.92*bell(3.6*(q.y+0.28*sin(3.56*p.x+t))));
    float width=0.064+1.34*aa*scale;
    float stripe=bell((x+0.76)/width)*0.078/width;
    float key=bell((x-0.24-0.21*sin(3.74*p.y-t))*7.16);
    c*=0.39+0.71*smoothstep(0.013,0.29,falloff);
    c+=u_pal[3]*shimmer*u_p.w*(0.26+2.8*spill)*(9.1*stripe+3.4*key);
    c+=mix(gel(u_pal[1]),gel(u_pal[2]),n.z)*0.029;
    float keyLevel=0.66+0.34*smoothstep(0.24,0.5,abs(p.y));
    return glassLight(c*u_p.z*keyLevel,fn);
  }
`;

// Frosted, gilt-edged disks pass in front of one another. The scattered
// light has the same source as the thin polished rim revealed at grazing angles.
const FROSTED_SOURCE = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    float w=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 m=orbit(t);
    float aspect=u_resolution.x/u_resolution.y;
    float aa=1.0/u_resolution.y;
    vec2 tex=p*min(548.0,0.43*u_resolution.y)+u_seed.yw;
    float grain=brush(tex);
    float etch=u_p.w*(1.0-0.61*u_cameraSafe);
    vec2 scatter=vec2(grain,brush(tex+47.2))*u_p.x*0.28*etch;
    vec3 c=lamp(p+scatter)*0.55+gel(u_pal[1])*0.082;
    for(int i=0;i<5;i++){
      float k=float(i);
      float side=i%2==0?-1.0:1.0;
      float sweep=t+2.4*k+u_seed.z;
      vec2 centre=vec2(side*aspect*(0.26+0.054*k),0.47*cos(k*2.21+0.7));
      centre+=vec2(0.146*cos(sweep),0.175*sin(sweep))+0.07*m;
      vec2 v=p-centre;
      float radius=u_p.y*(1.39+0.31*sin(4.3*k+w)+0.24*u_complexity);
      float d=length(v)-radius;
      vec2 n=v/max(length(v),0.63*radius);
      float bevel=exp(-abs(d)*61.0);
      vec2 q=p+scatter-v*0.31-n*(bevel*0.197+0.081);
      vec3 blur=lamp(q)*0.28;
      for(int j=0;j<6;j++){
        float a=2.4*float(j)+k;
        blur+=lamp(q+vec2(cos(a),sin(a))*sqrt(0.18+float(j))*u_p.x*0.56)*0.12;
      }
      float light=dot(n,vec2(cos(w+0.31*k),sin(w+0.31*k)));
      vec3 hue=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.5*light);
      vec3 opal=blur+0.066*hue*(1.0+0.47*grain*etch);
      opal+=hue*exp(-abs(d)*9.42)*(0.12+0.1*light);
      float shadow=exp(-abs(d-0.026)*19.0);
      c*=1.0-0.58*shadow;
      c=mix(c,opal,0.81*(1.0-smoothstep(-aa,aa,d)));
      float rim=bell(d/(0.002+aa))*0.0026/(0.002+aa);
      c+=u_pal[3]*(0.13+0.69*light*light)*(0.77*rim+0.25*bevel)*max(0.3,1.0+grain*etch);
    }
    c*=1.0+0.32*grain*etch;
    return glassLight(c*u_p.z*3.8,fn);
  }
`;

export const PANE_LOOKS: readonly LookManifest[] = [
  {
    id: 6,
    slug: 'reeded',
    name: 'Reeded',
    family: 'pane',
    version: 3,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.14,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.3,
    boilThreshold: 2.0,
    bitrateBoost: 1.15,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('fluteWidth', 'Flute width', 0.022, 0.1, 0.06, true, { unit: '× short side' }),
      param('refraction', 'Refraction', 0, 2.2, 0.9, true),
      param('brightness', 'Light behind', 0.5, 1.3, 1.0, false),
      param('sheen', 'Glass sheen', 0, 0.2, 0.08, false),
    ],
    lightSource: STUDIO_LIGHT,
    fragmentSource: REEDED_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'architectural', 'warm', 'ultrawide'],
  },
  {
    id: 7,
    slug: 'frosted',
    name: 'Frosted',
    family: 'pane',
    version: 3,
    composition: 'field',
    channels: ['W', 'O'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 1,
    breatheThreshold: 0,
    boilThreshold: 99,
    bitrateBoost: 1.2,
    defaultPaletteId: 3,
    defaultFinishId: 0,
    params: [
      param('frost', 'Frost', 0.04, 0.16, 0.1, true),
      param('shapeSize', 'Shape size', 0.16, 0.4, 0.26, true),
      param('brightness', 'Brightness', 0.12, 0.5, 0.23, false),
      param('etch', 'Etch', 0, 1, 0.5, false),
    ],
    lightSource: STUDIO_LIGHT,
    fragmentSource: FROSTED_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'soft', 'lyric-friendly', 'any'],
  },
];
