// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

/**
 * Liquid light, with no masks, edges, rings, outlines, or black background.
 * Radius means the broad Gaussian falloff radius in short-side units (not a
 * geometric disc). Every cloud has infinite support; normalized OKLab weights
 * keep even distant corners colored. Complexity changes spatial arrangement,
 * never loop frequency. All evolution uses integer harmonics of loop phase.
 * The engine grade supplies output-space, triangular ±0.5/255 micro-dither;
 * do not add a second dither here, which would exceed that amplitude budget.
 */
const LIQUID_LIBRARY = /* glsl */ `
vec2 meshRotate(vec2 p, float a) {
  float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
}
// Preserve the exact neutral axis (including Silver). Only chromatic palettes
// get a fourth complementary color from their lifted ground. Native ground
// stops are nearly black, so their tiny hue is not a usable luminous cloud.
vec3 meshStop(int k) {
  vec3 lab=linearToOklab(u_pal[k]);
  float chroma=length(lab.yz);
  float colorful=smoothstep(0.015,0.065,length(linearToOklab(u_pal[1]).yz));
  if(k==0) {
    vec3 mid=linearToOklab(u_pal[1]);
    vec2 companion=meshRotate(mid.yz,GROUND_HUE*colorful);
    float nativeGround=mix(0.12,0.80,smoothstep(0.04,0.12,chroma));
    lab.yz=mix(companion,lab.yz,nativeGround);
    chroma=length(lab.yz);
  }
  lab.x=mix(0.43,0.58,float(k)/3.0);
  float target=mix(chroma,min(0.205,max(chroma,0.145)),colorful);
  lab.yz*=target/max(chroma,0.00001)*u_p.w;
  return lab;
}
vec3 meshGamut(vec3 lab) {
  // Continuous neutral-axis gamut compression: the smooth positive-part
  // keeps every channel positive without quantized chroma steps or contours.
  vec3 rgb=oklabToLinear(lab);
  float gray=lab.x*lab.x*lab.x;
  float low=min(rgb.r,min(rgb.g,rgb.b));
  float excess=0.5*(sqrt(low*low+0.000016)-low);
  rgb=mix(vec3(gray),rgb,gray/(gray+excess));
  // Smooth high-luminance shoulder, never a dark spatial lyric-zone mask.
  float y=luma709(rgb);
  rgb*=0.148/(0.148+max(0.0,y-0.115));
  return rgb;
}
vec3 renderLook(vec2 uv, vec2 fragNorm) {
  // Explicit endpoint canonicalization also handles a direct phase=1 probe.
  float t=(u_speed==0.0 || u_phase==1.0) ? 0.0 : u_theta;
  float wind=max(1.0,abs(u_wind));
  float osc=max(1.0,abs(u_osc));
  float seed=u_seed.x*0.071+u_seed.y*0.037+PHASE_BIAS;
  float depth=u_complexity;
  float reach=u_p.y*(0.60+0.65*depth);
  vec2 p=uv;
  // Broad, analytic liquid displacement, never fine fractal texture.
  p+=WARP*vec2(sin(2.1*uv.y+t*wind+seed),sin(1.6*uv.x-t*osc-seed));
  vec3 colors[4];
  for(int k=0;k<4;k++) colors[k]=meshStop(k);
  // A tiny colored prior is normalized with ALL clouds, never composited black.
  vec3 sum=0.002*(colors[0]+colors[1]+colors[2]+colors[3]);
  float total=0.008;
  for(int i=0;i<CLOUD_COUNT;i++) {
    int k=i%4;
    float f=float(i), a=float(k)*1.57079632679+LAYOUT;
    float layer=floor(f/4.0);
    float phi=seed+f*1.713;
    vec2 anchor;
    ANCHOR_BODY
    vec2 orbit=vec2(sin(t*wind+phi),cos(t*osc+phi*1.17));
    orbit+=0.30*vec2(cos(2.0*t*wind+phi),sin(2.0*t*osc-phi));
    vec2 center=anchor+reach*orbit*(0.68+0.18*layer);
    float breathe=0.5+0.5*sin(t*osc+phi+0.45);
    float radius=clamp(u_p.x*(RADIUS+0.10*layer)*(1.0+0.30*u_p.z*(breathe-0.5)),0.45,1.35);
    vec2 d=meshRotate(p-center,TILT+0.13*sin(t*wind+phi));
    d*=vec2(1.0,ELONGATION);
    float weight=exp(-2.8*dot(d,d)/(radius*radius));
    weight*=0.68+0.32*(0.5+0.5*cos(t*osc+phi*0.83));
    weight*=mix(1.0,0.58+0.48*depth,step(0.5,layer));
    WEIGHT_BODY
    sum+=weight*colors[k]; total+=weight;
  }
  vec3 lab=sum/total;
  // Retain the jewel chroma lost when several huge clouds overlap, with no
  // discontinuous hue selection and no saturation added to neutral palettes.
  lab.yz*=1.20;
  FINISH_BODY
  return meshGamut(lab);
}
`;

type LiquidSpec = {
  id: number; name: string; slug: string; palette: number;
  clouds: number; radius: number; elongation: number; tilt: number;
  layout: number; warp: number; groundHue: number; anchor: string;
  finish?: string; weight?: string; rate?: number; flow?: number; breath?: number; phaseBias?: number;
  tags: readonly string[];
};

const CORNERS = `anchor=vec2(0.69*cos(a),0.39*sin(a));
    anchor+=0.12*layer*vec2(cos(phi),sin(phi));`;

function liquid(spec: LiquidSpec): LookManifest {
  const number = (n: number): string => Number.isInteger(n) ? `${n}.0` : String(n);
  const source = LIQUID_LIBRARY
    .replaceAll('GROUND_HUE', number(spec.groundHue))
    .replaceAll('PHASE_BIAS', number(spec.phaseBias ?? 0))
    .replaceAll('WARP', number(spec.warp))
    .replaceAll('CLOUD_COUNT', String(spec.clouds))
    .replaceAll('LAYOUT', number(spec.layout))
    .replaceAll('ANCHOR_BODY', spec.anchor)
    .replaceAll('RADIUS', number(spec.radius))
    .replaceAll('ELONGATION', number(spec.elongation))
    .replaceAll('TILT', number(spec.tilt))
    .replaceAll('FINISH_BODY', spec.finish ?? '')
    .replaceAll('WEIGHT_BODY', spec.weight ?? '');
  return Object.freeze({
    id: spec.id, slug: spec.slug, name: spec.name, family: 'haze', version: 1,
    composition: 'field', channels: ['E', 'W', 'O'],
    nativeRate: spec.rate ?? 0.035, nativeWinding: 1, nativeOsc: 1,
    breatheThreshold: 0.02, boilThreshold: 1.3, bitrateBoost: 1.35,
    defaultPaletteId: spec.palette, defaultFinishId: 0, tier: 'supporter', featured: true,
    params: [
      param('cloud-size', 'Cloud size', 0.75, 1.35, 1.0, true),
      param('liquid-flow', 'Liquid flow', 0.05, 0.45, spec.flow ?? 0.23, true),
      param('breathing', 'Breathing', 0.1, 0.95, spec.breath ?? 0.60, false),
      param('color-richness', 'Color richness', 0.70, 1.50, 1.12, false),
    ], fragmentSource: source, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['gradient', 'mesh', 'ultra-blurry', 'multicolor', 'liquid', ...spec.tags],
  } satisfies LookManifest);
}

export const WAVE_BLURRY_MESH_GRADIENTS: readonly LookManifest[] = Object.freeze([
  liquid({ id: 301, name: 'Liquid Cloud Drift', slug: 'liquid-cloud-drift', palette: 100,
    clouds: 8, radius: 0.66, elongation: 1, tilt: 0, layout: 0.76, warp: 0.11,
    groundHue: -1.5, anchor: CORNERS, tags: ['worship', 'jewel'] }),
  liquid({ id: 302, name: 'Velvet Aurora Mesh', slug: 'velvet-aurora-mesh', palette: 98,
    clouds: 6, radius: 0.73, elongation: 1.65, tilt: -0.65, layout: 0.2, warp: 0.15,
    groundHue: 0.7, anchor: `anchor=vec2((float(k)-1.5)*0.55,(float(k)-1.5)*0.10);
    anchor.y+=0.20*(layer-0.5);`, tags: ['aurora', 'silk'] }),
  liquid({ id: 303, name: 'Sanctuary Color Tide', slug: 'sanctuary-color-tide', palette: 87,
    clouds: 8, radius: 0.76, elongation: 1.5, tilt: 0.16, layout: 0, warp: 0.18,
    groundHue: -0.9, anchor: `anchor=vec2((float(k)-1.5)*0.57,0.28*sin(float(k)*2.2+layer*2.1));`,
    tags: ['ocean', 'rolling'] }),
  liquid({ id: 304, name: 'Prism Silk Bloom', slug: 'prism-silk-bloom', palette: 61,
    clouds: 8, radius: 0.63, elongation: 0.86, tilt: 0.5, layout: 0.8, warp: 0.13,
    groundHue: -1.4, anchor: `anchor=vec2(0.73*cos(a),0.41*sin(a));
    anchor*=1.0-0.20*layer;
    if(k==3) anchor=vec2(0.08,-0.04);`,
    finish: `vec2 warmCore=vec2(0.22*sin(t*wind+seed),0.15*cos(t*osc+seed));
  float warmth=0.38*exp(-2.0*dot(p-warmCore,p-warmCore));
  lab=mix(lab,colors[3],warmth);`, tags: ['prism', 'warm-core'] }),
  liquid({ id: 305, name: 'Horizon Glow Melt', slug: 'horizon-glow-melt', palette: 67,
    clouds: 8, radius: 0.77, elongation: 1.3, tilt: 0, layout: 0, warp: 0.12,
    groundHue: -1.4, phaseBias: 0.5, anchor: `anchor=vec2((float(k%2)-0.5)*1.22,(float(k/2)-0.5)*0.82);
    anchor.y+=0.12*sin(t*osc+phi);`, tags: ['atmosphere', 'horizon'] }),
  liquid({ id: 306, name: 'Twilight Orb Flow', slug: 'twilight-orb-flow', palette: 63,
    clouds: 10, radius: 0.60, elongation: 0.9, tilt: 0.4, layout: 0.8, warp: 0.11,
    groundHue: 0.6, anchor: `anchor=vec2(0.72*cos(a),0.40*sin(a));
    anchor+=0.15*layer*vec2(cos(phi),sin(phi));`, breath: 0.9,
    tags: ['twilight', 'defocused'] }),
  liquid({ id: 307, name: 'Cathedral Glass Glow', slug: 'cathedral-glass-glow', palette: 69,
    clouds: 8, radius: 0.65, elongation: 0.87, tilt: -0.2, layout: -0.8, warp: 0.10,
    groundHue: -1.5, anchor: CORNERS, tags: ['cathedral', 'jewel', 'stained-glass'] }),
  liquid({ id: 308, name: 'Christmas Velvet Bokeh', slug: 'christmas-velvet-bokeh', palette: 99,
    clouds: 10, radius: 0.64, elongation: 1.1, tilt: -0.3, layout: 0.83, warp: 0.10,
    groundHue: -0.7, weight: 'if(k==2) weight*=2.0; if(k==0) weight*=0.8;', anchor: `anchor=vec2(0.74*cos(a),0.42*sin(a));
    anchor+=0.13*layer*vec2(cos(phi),sin(phi));`,
    finish: `// Broad sub-perceptual defocused shimmer, never points or star glyphs.
  float shimmer=sin(p.x*9.0+t*wind+seed)*sin(p.y*8.0-t*osc);
  lab.x+=0.0025*shimmer*(0.4+0.6*depth);`,
    tags: ['christmas', 'crimson', 'emerald', 'gold'] }),
  liquid({ id: 309, name: 'Easter Dawn Glow', slug: 'easter-dawn-glow', palette: 75,
    clouds: 8, radius: 0.66, elongation: 1.1, tilt: 0.10, layout: 0, warp: 0.12,
    groundHue: -0.55, phaseBias: 0.5, anchor: `// GL y points upward: violet below, gold/rose above.
    anchor=vec2((float(k%2)-0.5)*1.14,mix(-0.43,0.43,float(k)/3.0));
    anchor.x+=0.11*layer;`,
    tags: ['easter', 'dawn', 'rose', 'violet'] }),
  liquid({ id: 310, name: 'Youth Neon Haze', slug: 'youth-neon-haze', palette: 98,
    clouds: 8, radius: 0.57, elongation: 1.1, tilt: 0.2, layout: 0.7, warp: 0.18,
    groundHue: 0.7, anchor: CORNERS, flow: 0.30, rate: 0.06,
    tags: ['youth', 'electric', 'neon'] }),
  liquid({ id: 311, name: 'Prayer Cloud Wash', slug: 'prayer-cloud-wash', palette: 78,
    clouds: 6, radius: 0.90, elongation: 1, tilt: -0.3, layout: 0, warp: 0.08,
    groundHue: -1.2, weight: 'if(k==2) weight*=2.2;', anchor: `anchor=vec2((float(k)-1.5)*0.64,0.32*cos(float(k)*2.1));`,
    flow: 0.10, breath: 0.32, rate: 0.015, tags: ['prayer', 'communion', 'calm'] }),
  liquid({ id: 312, name: 'Spectrum Melt', slug: 'spectrum-melt', palette: 72,
    clouds: 9, radius: 0.66, elongation: 1, tilt: 0, layout: 0.8, warp: 0.16,
    groundHue: 1.7, anchor: `anchor=vec2(0.75*cos(a),0.43*sin(a));
    if(i==8) anchor=vec2(0.14*sin(t*wind+seed),0.12*cos(t*osc+seed));`,
    tags: ['spectrum', 'four-corner', 'modern'] }),
]);
