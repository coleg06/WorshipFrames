// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { RADIANCE } from './radiance.js';
import { STARS } from './cosmos.js';

// A low-angle key skims the fold, then slowly rolls onto the next face.
const SILK_SOURCE = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=turn(0.53)*framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(t)*reach();
    vec2 q=(p+0.074*m)/u_p.x;
    float roll=sin(2.61*q.x+0.72*q.y+t+u_seed.y);
    float wrinkle=brush(q*vec2(1.31,2.7)+u_seed.wz+0.31*orbit(t+u_seed.w));
    float wave=15.6*(q.y+u_p.z*(0.29*roll+0.16*wrinkle));
    float bias=0.46*sin(0.67*wave+q.x*3.7);
    float a=wave+bias+0.56*sin(1.68*wave+0.49*roll);
    float key=0.61+0.42*cos(0.43*wave+q.x*2.84+u_p.w+t);
    float fold=0.51+0.49*cos(a);
    float skirt=bell((sin(a+u_p.w-1.35)-0.14)*2.71);
    float crease=bell((sin(a+u_p.w-1.91)-0.41)*9.2)*fold;
    vec3 low=gel(u_pal[1]),hot=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=low*(0.022+0.068*fold);
    c+=hot*key*fold*(0.151+0.31*skirt*u_p.y);
    c+=gold*key*fold*(0.032+0.19*crease+0.102*skirt)*u_p.y;
    float fiber=brush(q*vec2(13.6,272.0)+u_seed.xy+wave*0.81);
    c*=exp2(0.61*wrinkle+0.35*roll+0.36*u_complexity*fiber);
    c*=diffuseKey(fn);
    return u_pal[0]+balanceGel(c,hot,fn);
  }
`;

// A rolling curl of suspended sediment. The two sides of the current
// travel at different depths. The surface throws small flecks of light.
const UNDERTOW_SOURCE = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 m=orbit(t)*reach();
    vec2 q=turn(0.32)*(p-vec2(0.36,0.13)+0.047*m)*u_p.z;
    float r=length(q);
    vec2 v=turn(u_p.y*(3.16*bell(r*1.54)+0.23*sin(t+u_seed.y)))*q;
    vec2 field=v*vec2(3.7,5.3)+u_seed.xy;
    float front=stream(field,vec2(1.52,-0.19),drift()+0.18);
    float turbulence=stream(field*2.07+front,vec2(2.17,0.86),drift());
    float sediment=billow(4.73*field+1.52*front+0.46*m);
    float shell=v.y-0.086+0.107*front+0.035*turbulence;
    float rim=bell(shell*13.72);
    float tide=bell((shell+0.076)*4.41);
    float scattering=tide*exp2(2.4*front+1.29*turbulence+1.56*sediment);
    float air=exp(-abs(p.y-0.43)*3.42);
    vec3 ink=gel(u_pal[1]),slate=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=ink*(0.022+0.034*air)+slate*0.11*air*exp2(front*1.9);
    c+=slate*(0.039+0.15*scattering)+light*0.19*rim*scattering;
    c*=1.13-0.56*u_p.x;
    c+=stars(p+0.073*orbit(t+u_seed.x),13.7,3.28,t,0.49*u_complexity,0.41,light);
    c*=diffuseKey(fn);
    c=balanceGel(c,slate,fn);
    // Retain texture as the silver crest crosses a narrow frame.
    float lightLevel=luma709(c);
    return u_pal[0]+c/(1.0+0.89*lightLevel);
  }
`;

export const CURRENT_LOOKS: readonly LookManifest[] = [
  {
    id: 4,
    slug: 'silk',
    name: 'Silk',
    family: 'current',
    version: 2,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.13,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.15,
    defaultPaletteId: 11,
    defaultFinishId: 0,
    params: [
      param('foldScale', 'Fold scale', 0.6, 1.6, 1.0, true),
      param('sheen', 'Sheen', 0, 1, 0.6, true),
      param('depth', 'Fold depth', 0.2, 0.9, 0.5, false),
      param('lightAngle', 'Light angle', 0.6, 2.6, 1.9, false, { unit: 'rad' }),
    ],
    fragmentSource: SILK_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['fabric', 'warm', 'sheen', 'quiet'],
  },
  {
    id: 5,
    slug: 'undertow',
    name: 'Undertow',
    family: 'current',
    version: 2,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.12,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.15,
    defaultPaletteId: 9,
    defaultFinishId: 0,
    params: [
      param('depth', 'Depth', 0, 1, 0.5, true),
      param('swirl', 'Swirl', 0.4, 1.5, 1.0, true),
      param('scale', 'Scale', 0.7, 1.5, 1.0, false),
    ],
    fragmentSource: UNDERTOW_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['water', 'baptism', 'deep', 'cool'],
  },
];
