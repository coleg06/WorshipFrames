// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LENS } from './lens.js';

// Pools of light within a shallow focal plane. Diffusion is strongest in
// the distance. A few nearby lights drift across the edges of the frame.
const LANTERN_SOURCE = LENS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 camera=orbit(t)*reach();
    float aspect=u_resolution.x/u_resolution.y;
    vec2 fog=p*vec2(2.3,3.7)+u_seed.yz;
    float haze=stream(fog,vec2(1.18,0.53),u_phase*u_osc+0.22);
    float light=exp2(2.23*u_p.z*haze);
    vec3 ochre=gel(u_pal[1]),amber=gel(u_pal[2]);
    vec3 white=mix(u_pal[3],vec3(peak3(u_pal[3])),0.68);
    vec3 lamp=mix(white,amber,u_p.x*0.92);
    vec3 c=u_pal[0]+ochre*(0.021+0.061*light);
    for(int i=0;i<2;i++){
      float k=float(i);
      float side=i==0?-1.0:1.0;
      vec2 center=vec2(0.376*aspect*side,u_p.y+0.071*k);
      vec2 v=p-center-0.037*orbit(t+2.34*k);
      float pool=spot(v*vec2(1.26,0.94)/u_p.w);
      float streak=bell(v.x*13.8)*bell(v.y*1.87);
      c+=amber*pool*(0.093+0.17*light);
      c+=lamp*streak*pool*0.163;
      c+=white*spot(v*vec2(15.6,8.41))*0.13;
    }
    float angle=0.72+0.38*sin(p.x*3.9+0.54*p.y+0.73*haze+0.49*sin(t));
    for(int i=0;i<8;i++){
      float k=float(i),z=k/7.0;
      float pitch=12.8*exp(-2.54*z);
      vec2 q=(p+0.05*camera*(0.41+z))*pitch+u_seed.xy+6.73*k;
      q+=vec2(sin(t+2.38*k),cos(t+1.89*k))*0.158;
      q.y+=hash12(vec2(floor(q.x),u_seed.z));
      vec2 cell=floor(q);
      vec2 h=hash22(cell+u_seed.wy);
      vec2 d=fract(q)-0.5-0.45*(hash22(cell.yx+0.82)-0.5);
      float radius=0.047+h.x*0.13;
      float aa=pitch/u_resolution.y;
      float blur=0.046+0.39*abs(0.71-z)+aa/radius;
      float lens=pupil(d/radius,fn-0.5,min(0.62,blur));
      float glow=0.22*spot(d/(0.067+radius));
      float pick=smoothstep(0.67,0.89,h.y+0.27*u_complexity);
      float gate=1.0-smoothstep(0.212,0.271,length(d));
      float level=pick*gate*angle*(0.75+0.25*cos(2.0*t+9.31*h.y));
      c+=mix(lamp,white,h.x*h.x)*(lens+glow)*level*(0.64-0.43*z);
    }
    c+=stars(p+0.061*camera,19.4,2.9,t,0.39+0.34*u_complexity,0.84,white);
    return balanceGel(c*0.63,lamp,fn);
  }
`;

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

const DAWN_LINE_SOURCE = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 m=orbit(t)*reach();
    float y=p.y-u_p.x;
    float x=p.x+(0.19+0.045*sin(t+u_seed.y))*u_resolution.x/u_resolution.y;
    float light=bell((x-0.08*m.x)*1.97);
    vec2 q=p*vec2(2.14,13.6)+u_seed.yz;
    float mist=stream(q,vec2(2.6,-0.27),u_osc*u_phase+0.19);
    float veil=stream(q*vec2(1.77,2.06)+mist,vec2(1.78,0.14),u_osc*u_phase);
    vec3 cool=gel(u_pal[1]),blush=gel(u_pal[2]),lamp=gel(u_pal[3]);
    float pulse=u_p.y*(1.0+2.16*u_p.w*sin(t));
    float corona=exp(-abs(y)*4.92);
    float haze=exp2(u_p.z*(1.8*mist+1.74*veil));
    float horizon=exp(-abs(y)*3.76);
    float cloud=smoothstep(0.05,0.46,0.81*mist+0.57*veil+0.059);
    vec3 c=cool*(0.009+0.051*haze)*(0.31+0.85*horizon);
    c+=blush*pulse*(0.006+0.29*corona*light+0.215*haze*corona);
    c*=1.0-0.56*cloud*smoothstep(0.0,0.28,y);
    c+=lamp*light*pulse*0.37*exp(-abs(y)*11.3);
    vec2 disc=vec2(x-0.012*m.x,y-0.024-0.008*sin(t));
    c+=lamp*spot(disc*14.0)*pulse*0.86;
    c+=lamp*(1.0-smoothstep(0.016,0.018+0.8/u_resolution.y,length(disc)))*pulse*3.74;
    // The air gap is interrupted by narrow ripples on the near side.
    float water=brush(p*vec2(9.35,231.0)+1.56*m+u_seed.xy);
    float reflection=bell((x+0.127*water)*6.1);
    vec3 lake=cool*0.016+blush*0.054*corona;
    lake+=lamp*reflection*corona*exp2(water*4.21)*pulse*0.246;
    c=mix(c,lake,1.0-smoothstep(-0.013,0.001,y));
    c+=lamp*bell(y*214.0)*0.81*light*pulse;
    c+=lamp*pulse*0.43*bell(y*54.2)*(0.24+light);
    // In portrait the same sun occupies a larger fraction of the horizon.
    float sky=0.54+0.46*smoothstep(0.55,1.69,u_resolution.x/u_resolution.y);
    c*=diffuseKey(fn)*sky;
    return u_pal[0]+balanceGel(c,blush,fn);
  }
`;

export const HAZE_LOOKS: readonly LookManifest[] = [
  {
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
    fragmentSource: LANTERN_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['warm', 'christmas', 'quiet', 'light-pools', 'lyric-friendly'],
  },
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
  {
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
    fragmentSource: DAWN_LINE_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['easter', 'morning', 'horizon', 'ultrawide'],
  },
];
