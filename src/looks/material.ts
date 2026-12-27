// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { TABLE_LINEN, HIGH_ARCH, OLIVE_AIR, WINDOW_SHADE } from './daylight.js';
import { stillLife } from './still-life.js';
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

export const MATERIAL_LOOKS: readonly LookManifest[] = [
  stillLife({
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
    lightSource: OLIVE_AIR, fragmentSource: TABLE_LINEN,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['olive', 'shadow', 'fabric', 'texture', 'quiet', 'handmade', 'any'],
  }, 'batiste', 'textile'),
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
  stillLife({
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
    lightSource: WINDOW_SHADE, fragmentSource: HIGH_ARCH,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['plaster', 'arched', 'window', 'shadow', 'quiet', 'prayer', 'communion', 'sermon', 'lent'],
  }, 'intonaco', 'architecture'),
];
