// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { RADIANCE } from './radiance.js';
import { DAYBREAK_WATER, MORNING_AIR } from './morning-tide.js';
import { WATCH_LIGHT } from './watchlight.js';
import { stillLife } from './still-life.js';

const VESPER_VEIL_SOURCE = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(t)*reach();
    float n=stream(p*vec2(1.96,5.31)+u_seed.wz,vec2(1.74,0.29),drift()+0.19);
    float height=p.y-u_p.x;
    float veil=height+0.074*n+u_p.z*(0.097*sin(2.31*p.x+t)+0.034*cos(4.93*p.x-2.0*t));
    vec3 night=gel(u_pal[1]),rose=gel(u_pal[2]),light=gel(u_pal[3]);
    float under=bell((veil+0.043)*4.37/u_p.y);
    float blue=bell((veil-0.23)*3.91);
    float glow=bell((p.x-0.493-0.251*m.x)*2.41);
    vec3 c=u_pal[0]+night*(0.017+0.22*blue)*exp2(1.73*n);
    c+=rose*under*(0.018+0.265*u_p.w);
    for(int i=0;i<4;i++){
      float k=float(i);
      float x=p.x+0.25*k+0.132*m.x;
      float y=veil-0.082*k+0.118*sin(x*(2.21+0.21*k)+1.91*k+t);
      float fold=y-0.036*n;
      float rim=exp(-abs(fold)*(26.0+22.0*k)/u_p.y);
      float d=bell(y/((0.027+0.019*k)*u_p.y));
      float pool=bell((x-0.14+0.64*sin(t+1.61*k))*2.82);
      float body=bell((fold-0.071-0.027*k)*7.13/u_p.y)*smoothstep(-0.003,0.04*u_p.y,fold);
      c*=1.0-0.49*body;
      c+=mix(rose,light,0.08+0.46*pool)*d*(0.071+0.27*pool)*u_p.w;
      c+=mix(rose,light,0.48+0.48*pool)*rim*(0.035+0.38*pool)*u_p.w;
    }
    c+=light*(0.163*under+0.41*bell(veil*22.4/u_p.y))*glow*u_p.w;
    c*=diffuseKey(fn);
    // A tall frame crops away the dark edges and leaves the warm
    // horizon in the lyric area. Meter the sky and lamp as well as the veil.
    float crop=1.0-smoothstep(0.58,1.56,u_resolution.x/u_resolution.y);
    float key=luma709(0.32*night+0.20*rose+0.48*light)+0.056*crop;
    vec3 sky=balanceGel(c,vec3(max(luma709(rose),key)),fn);
    return sky*(1.0-0.118*crop*smoothstep(0.055,0.204,luma709(sky)));
  }
`;

export const HAZE_LOOKS: readonly LookManifest[] = [
  stillLife({
    id: 1,
    slug: 'lantern',
    name: 'Lantern',
    family: 'haze',
    version: 2,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.16,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.35,
    boilThreshold: 2.0,
    bitrateBoost: 1.2,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('warmth', 'Warmth of air', 0, 1, 0.55, true),
      param('poolHeight', 'Pool height', -0.5, -0.1, -0.34, true),
      param('density', 'Haze density', 0, 1, 0.5, false),
      param('spread', 'Pool spread', 0.3, 0.6, 0.4, false),
    ],
    fragmentSource: WATCH_LIGHT,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['warm', 'christmas', 'quiet', 'light-pools', 'lyric-friendly', 'lantern', 'brass'],
  }, 'watchlight'),
  {
    id: 2,
    slug: 'vesper-veil',
    name: 'Vesper Veil',
    family: 'haze',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.14,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.35,
    boilThreshold: 2.0,
    bitrateBoost: 1.2,
    defaultPaletteId: 3,
    defaultFinishId: 0,
    params: [
      param('veilHeight', 'Veil height', -0.38, 0.12, -0.16, true),
      param('softness', 'Softness', 0.6, 2.0, 1.0, true),
      param('undulation', 'Undulation', 0, 1, 0.6, false),
      param('glow', 'Sky glow', 0, 1, 0.5, false),
    ],
    fragmentSource: VESPER_VEIL_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['evening', 'horizon', 'ultrawide', 'dusk'],
  },
  stillLife({
    id: 3,
    slug: 'dawn-line',
    name: 'Dawn Line',
    family: 'haze',
    version: 3,
    composition: 'horizon',
    channels: ['E', 'O'],
    nativeRate: 0.12,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.2,
    defaultPaletteId: 5,
    defaultFinishId: 0,
    params: [
      param('horizon', 'Horizon height', -0.38, 0.1, -0.2, true),
      param('glow', 'Glow', 0.2, 1, 0.55, true),
      param('haze', 'Haze', 0, 1, 0.6, false),
      param('breath', 'Breath', 0, 0.08, 0.05, false),
    ],
    lightSource: MORNING_AIR, fragmentSource: DAYBREAK_WATER,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['easter', 'morning', 'horizon', 'ultrawide', 'sunrise', 'sea', 'water'],
  }, 'shallow', 'landscape'),
];
