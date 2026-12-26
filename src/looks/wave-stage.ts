// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { CONVECTION, HEARTH } from './hearth.js';
import { GARDEN, QUARRIES } from './quarries.js';
import { GLASS, STUDIO_LIGHT } from './glass.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { HOUSE_AIR, SANCTUARY } from './house-lights.js';
import { DUSK_SKY, SONORA } from './sonora.js';
import { HEMLOCK, VAPOUR } from './hemlock.js';
import { RUBY_VIGIL } from './votive.js';
import { SNOW_FIELD, SNOW_AIR } from './bluehour.js';
import { STARS } from './cosmos.js';
import { LAKE_WEATHER, REED_BANK } from './lakes.js';
import { stillLife } from './still-life.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// 19 - Ribbon Fold. Analytic satin normals and a grazing, directional rim.
const RIBBON_FOLD_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(t)*reach();
    float seed=sin(u_seed.z);
    vec2 q=turn(0.47+0.081*seed)*(p+0.061*m);
    float shape=0.31*sin(q.x*1.98+0.83*m.x)+0.108*sin(5.08*q.x-0.53*m.y);
    vec3 base=gel(u_pal[1]),weft=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 c=base*0.026;
    float aa=1.0/u_resolution.y;
    for(int i=0;i<5;i++){
      float k=float(i);
      float y=q.y-0.61*u_p.x*(k-2.0)-shape;
      y+=0.13*u_p.z*sin(2.51*q.x+0.89*k+t);
      float d=y/(u_p.x*0.36);
      float curve=d+0.71*sin(1.78*q.x+t+1.23*k);
      float lobe=sin(4.26*q.x+1.74*k+u_p.w+0.46*m.x);
      float arc=bell((curve+0.42*lobe)*2.15);
      float shimmer=bell((d-0.91)/(0.043+aa))*0.68;
      float thread=brush(vec2(q.x*3.1,y*(164.0+241.0*u_complexity))+u_seed.xw);
      float edge=1.0-smoothstep(0.84,1.01+aa,abs(d));
      vec3 silk=mix(base,weft,0.43+0.43*lobe)*(0.071+0.43*arc);
      silk+=white*u_p.y*(0.46*pow(arc,4.0)+shimmer)*(0.47+0.42*lobe);
      silk*=1.0+0.153*thread;
      c*=1.0-0.83*bell((d+1.02)*2.73);
      c=mix(c,silk,edge);
    }
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 21 - Glass Block. Individual pillow lenses meet softly at opaque mortar.
const GLASS_BLOCK_SOURCE = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    vec2 q=p/u_p.x+0.5;
    vec2 h=hash22(floor(q)+u_seed.wy);
    vec2 v=fract(q)-0.5;
    float px=0.9/u_resolution.y/u_p.x;
    vec2 corner=abs(v)-0.407;
    float dist=length(max(corner,0.0))+min(max(corner.x,corner.y),0.0)-0.071;
    float ripple=brush(3.7*v+12.41*h);
    vec2 n=vec2(v.x*abs(v.x),v.y*abs(v.y))*3.1;
    n+=vec2(ripple,brush(v*4.97+ripple))*0.19;
    vec2 lens=(n+v*exp(-abs(dist)*16.0))*u_p.y;
    vec3 transmitted=splitRay(p+0.31*lens,0.029*lens);
    vec3 reflection=lamp(p*vec2(-1,1)-0.43*lens+0.086*ripple);
    float shine=bell((dist+0.036)/(0.014+px))*0.023/(0.023+px);
    float caustic=bell((v.x+v.y-0.39*sin(t+h.y*5.2)+0.072*ripple)*6.1);
    vec3 c=transmitted+0.021*gel(u_pal[1]);
    c=mix(c,reflection+gel(u_pal[2])*0.19,0.72*exp(-abs(dist)*14.0));
    c+=gel(u_pal[3])*u_p.z*(shine*(0.46+0.42*sin(6.1*v.x+t))+0.23*caustic);
    c*=1.0+0.23*ripple*(0.58+u_complexity);
    c*=0.063+0.937*(1.0-smoothstep(-px,px,dist));
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 22 - Warm Louvers. Angled timber shadows, softly lit through frosted gaps.
const STAINED_VEIL_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 q=turn(u_p.z)*(p+0.04*m);
    float h=0.83+0.27*fn.y;
    float x=q.y/u_p.x/h+0.21*sin(t)+u_seed.y;
    float rib=fract(x);
    float air=stream(p*vec2(4.42,3.91)+u_seed.xw,vec2(-0.97,0.46),drift()+0.19);
    float width=0.34+0.12*cos(t);
    float lit=smoothstep(0.002,0.061,rib)*(1.0-smoothstep(width-0.042,width,rib));
    float key=bell((q.x-0.26*m.x)*1.39);
    float sheen=bell((rib-width-0.014)*23.18);
    vec3 amber=gel(u_pal[2]),timber=gel(u_pal[1]),warm=gel(u_pal[3]);
    float wood=brush(vec2(q.x*5.31,x*21.9)+u_seed.zy);
    vec3 c=timber*(0.051+0.074*key)*exp2(0.77*wood);
    c+=amber*(0.041+0.094*key)*exp2(air*2.37);
    c+=warm*(lit+0.39*sheen)*key*u_p.y*0.71*exp2(0.96*air);
    c+=stars(p+0.051*m,24.81,14.9,t,0.43*u_complexity,1.4,warm)*(0.23+lit);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 23 - Warm Plaster Sweep. Stationary trowel relief under wrapped raking light.
const PARCHMENT_LIGHT_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  float grain(vec2 q){
    float trough=billow(q);
    vec2 u=turn(-0.69)*(q+0.53*trough);
    float score=brush(u*vec2(9.72,43.7));
    return 0.6*trough+0.16*score+0.26*brush(q*19.1);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=p*1.75/u_p.z+u_seed.yz;
    vec2 axis=vec2(0.44*cos(t),0.58*sin(t));
    float height=grain(q);
    float delta=height-grain(q+axis*0.041);
    float rake=exp2((1.21*height+2.11*delta)*u_p.y);
    float x=p.x+0.54*p.y+0.37*sin(t);
    float beam=bell(x*1.73/u_p.x);
    float slit=bell((x-0.293)*9.6);
    float post=1.0-0.79*bell((x+0.21)*13.1);
    vec3 clay=mix(gel(u_pal[1]),gel(u_pal[2]),0.49+0.36*height);
    vec3 c=clay*(0.045+0.26*beam*post);
    c+=gel(u_pal[3])*(0.16*slit+0.106*beam)*post;
    return u_pal[0]+exposeLight(c*rake*diffuseKey(fn),fn);
  }
`;

export const WAVE_STAGE_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife({
    id: 13,
    slug: 'sanctuary-beams',
    name: 'Sanctuary Beams',
    family: 'haze',
    version: 2,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.085,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.25,
    boilThreshold: 1.6,
    bitrateBoost: 1.2,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('beamWidth', 'Beam width', 0.7, 1.8, 1.15, true),
      param('hazeLight', 'Haze light', 0.35, 1.0, 0.7, true),
      param('sway', 'Beam sway', 0, 3, 2, false, { unit: 'deg' }),
    ],
    lightSource: HOUSE_AIR, fragmentSource: SANCTUARY,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stage', 'volumetric', 'overhead', 'lyric-friendly'],
  }, 'cedarstage', 'architecture'),
  stillLife({
    id: 14,
    slug: 'candlelight-motes',
    name: 'Candlelight Motes',
    family: 'haze',
    version: 2,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.065,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.22,
    boilThreshold: 1.5,
    bitrateBoost: 1.2,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('motes', 'Mote density', 0.3, 1.0, 0.55, true),
      param('defocus', 'Defocus', 0.8, 1.8, 1.2, true),
      param('glow', 'Ember glow', 0.25, 0.8, 0.55, false),
    ],
    fragmentSource: RUBY_VIGIL,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['christmas', 'eve', 'communion', 'bokeh', 'warm', 'votive', 'chapel'],
  }, 'rubyvigil'),
  stillLife({
    id: 15,
    slug: 'velvet-dusk',
    name: 'Velvet Dusk',
    family: 'haze',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.075,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.24,
    boilThreshold: 1.6,
    bitrateBoost: 1.25,
    defaultPaletteId: 15,
    defaultFinishId: 0,
    params: [
      param('floorHeight', 'Horizon height', 0.03, 0.16, 0.07, true),
      param('twilight', 'Twilight', 0.5, 1.3, 1.0, true),
      param('cloudVeils', 'Cloud veils', 0.2, 1.0, 0.6, false),
    ],
    lightSource: DUSK_SKY, fragmentSource: SONORA,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['twilight', 'sky', 'ultrawide', 'quiet', 'sunset', 'desert', 'cactus'],
  }, 'saguaro', 'landscape'),
  stillLife({
    id: 16,
    slug: 'north-star',
    name: 'Silent Sky',
    family: 'haze',
    version: 2,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.035,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.12,
    boilThreshold: 1.2,
    bitrateBoost: 1.25,
    defaultPaletteId: 22,
    defaultFinishId: 0,
    params: [
      param('starDensity', 'Star density', 0.25, 1.0, 0.55, true),
      param('starlight', 'Starlight', 0.2, 0.65, 0.45, true),
    ],
    lightSource: SNOW_AIR, fragmentSource: SNOW_FIELD,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['advent', 'christmas', 'night', 'stars', 'quiet', 'birch', 'snow', 'winter'],
  }, 'bluehour', 'landscape'),
  stillLife({
    id: 17,
    slug: 'rising-mist',
    name: 'Rising Mist',
    family: 'current',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.065,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.22,
    boilThreshold: 1.4,
    bitrateBoost: 1.2,
    defaultPaletteId: 22,
    defaultFinishId: 0,
    params: [
      param('mistLight', 'Mist light', 0.35, 0.95, 0.7, true),
      param('curl', 'Curl', 0.1, 0.8, 0.45, true),
      param('plumeScale', 'Plume scale', 0.45, 1.0, 0.7, false),
    ],
    lightSource: VAPOUR, fragmentSource: HEMLOCK,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['fog', 'stage', 'horizon', 'lyric-friendly', 'woodland', 'forest'],
  }, 'hemlock', 'landscape'),
  stillLife({
    id: 18,
    slug: 'still-waters',
    name: 'Still Waters',
    family: 'current',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.035,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.12,
    boilThreshold: 1.2,
    bitrateBoost: 1.2,
    defaultPaletteId: 19,
    defaultFinishId: 0,
    params: [
      param('reflection', 'Reflection', 0.3, 1.0, 0.75, true),
      param('swellScale', 'Swell scale', 0.06, 0.18, 0.11, true),
      param('horizon', 'Horizon height', 0.12, 0.24, 0.2, false),
    ],
    lightSource: LAKE_WEATHER,
    fragmentSource: REED_BANK,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['baptism', 'water', 'lake', 'contemplative', 'twilight'],
  }, 'reedbank', 'landscape'),
  {
    id: 19,
    slug: 'ribbon-fold',
    name: 'Ribbon Fold',
    family: 'current',
    version: 2,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.07,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.23,
    boilThreshold: 1.5,
    bitrateBoost: 1.15,
    defaultPaletteId: 20,
    defaultFinishId: 0,
    params: [
      param('foldPitch', 'Fold scale', 0.35, 1.2, 0.7, true),
      param('rimLight', 'Rim light', 0.2, 1.0, 0.7, true),
      param('foldDepth', 'Fold depth', 0.5, 2.0, 1.2, false),
      param('lightAngle', 'Light angle', 0.15, 1.4, 0.6, false, { unit: 'rad' }),
    ],
    fragmentSource: RIBBON_FOLD_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['satin', 'drapery', 'warm', 'quiet'],
  },
  stillLife({
    id: 20,
    slug: 'cathedral-glass',
    name: 'Cathedral Glass',
    family: 'pane',
    version: 2,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.045,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.15,
    boilThreshold: 1.3,
    bitrateBoost: 1.15,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('refraction', 'Refraction', 0.2, 1.1, 0.65, true),
      param('glassSheen', 'Glass sheen', 0.1, 0.9, 0.45, true),
      param('hammerScale', 'Hammer scale', 0.25, 0.65, 0.4, false),
    ],
    lightSource: GARDEN, fragmentSource: QUARRIES,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'architectural', 'antique', 'warm'],
  }, 'quarries', 'architecture'),
  {
    id: 21,
    slug: 'glass-block',
    name: 'Glass Block',
    family: 'pane',
    version: 2,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.04,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.14,
    boilThreshold: 1.3,
    bitrateBoost: 1.1,
    defaultPaletteId: 24,
    defaultFinishId: 0,
    params: [
      param('blockPitch', 'Block size', 0.10, 0.3, 0.18, true),
      param('lensDepth', 'Lens depth', 0.2, 1.0, 0.65, true),
      param('bevelLight', 'Bevel light', 0.1, 0.8, 0.4, false),
    ],
    lightSource: STUDIO_LIGHT, fragmentSource: GLASS_BLOCK_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'mid-century', 'architecture', 'columns'],
  },
  {
    id: 22,
    slug: 'stained-veil',
    name: 'Warm Louvers',
    family: 'pane',
    version: 2,
    composition: 'columns',
    channels: ['E', 'W'],
    nativeRate: 0.04,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.14,
    boilThreshold: 1.3,
    bitrateBoost: 1.15,
    defaultPaletteId: 21,
    defaultFinishId: 0,
    params: [
      param('louverPitch', 'Louver spacing', 0.10, 0.32, 0.19, true),
      param('shaftLight', 'Shaft light', 0.3, 1.1, 0.8, true),
      param('angle', 'Louver angle', 0.3, 0.9, 0.55, false, { unit: 'rad' }),
    ],
    fragmentSource: STAINED_VEIL_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['timber', 'frosted', 'architecture', 'warm'],
  },
  {
    id: 23,
    slug: 'parchment-light',
    name: 'Warm Plaster Sweep',
    family: 'material',
    version: 2,
    composition: 'field',
    channels: ['W'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0,
    boilThreshold: 0,
    bitrateBoost: 1.2,
    defaultPaletteId: 23,
    defaultFinishId: 0,
    params: [
      param('sunWidth', 'Sunbeam width', 0.35, 0.85, 0.6, true),
      param('trowelDepth', 'Trowel depth', 0.2, 1.0, 0.65, true),
      param('plasterScale', 'Plaster scale', 0.3, 0.8, 0.5, false),
    ],
    fragmentSource: PARCHMENT_LIGHT_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['plaster', 'handmade', 'sunlight', 'sermon'],
  },
  stillLife({
    id: 24,
    slug: 'ember-ash',
    name: 'Pentecost Glow',
    family: 'haze',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.055,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.18,
    boilThreshold: 1.4,
    bitrateBoost: 1.25,
    defaultPaletteId: 18,
    defaultFinishId: 0,
    params: [
      param('glowHeight', 'Glow height', 0.08, 0.22, 0.14, true),
      param('warmAir', 'Warm air', 0.1, 0.8, 0.4, true),
      param('coalLight', 'Coal light', 0.4, 1.0, 0.8, false),
    ],
    lightSource: CONVECTION,
    fragmentSource: HEARTH,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['pentecost', 'charcoal', 'warm', 'horizon', 'led-safe', 'embers', 'fire', 'coals'],
  }, 'charbed', 'fire'),
] satisfies LookManifest[]);
