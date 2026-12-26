// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { stillLife } from './still-life.js';
import { CLOISTER, WINDOW_AIR } from './architecture.js';
import { BADLANDS, BADLANDS_AIR } from './badlands.js';
import { FILAMENTS, HANGING_HAZE } from './filaments.js';
import { WINDOW_RAIN } from './window-rain.js';
import { GRAZING_LIGHT } from './regolith.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { ATMOSPHERE } from './atmosphere.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const LIGHT_BARS_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float pitch=u_p.x/(0.74+0.52*u_complexity);
    float mist=stream(p*vec2(3.1,4.81)+u_seed.xy,vec2(1.63,-0.39),drift()+0.26);
    vec3 cool=gel(u_pal[1]),hot=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=cool*(0.006+0.014*exp2(2.43*mist));
    vec3 filament=vec3(0);
    float aa=0.68*opticalPixel();
    for(int i=0;i<3;i++){
      float k=float(i);
      float side=i==1?-1.0:1.0;
      float space=pitch*(1.0+0.55*k);
      float angle=0.013+0.013*k;
      vec2 q=turn(angle*side)*p;
      float x=q.x/space+u_seed.z+0.17*sin(t+2.34*k);
      float lane=floor(x);
      vec2 h=hash22(vec2(lane,k)+u_seed.yw);
      float anglePhase=t+1.73*h.x+0.79*lane;
      float y=side*q.y-0.51+0.35*h.x+0.21*sin(anglePhase);
      float d=(fract(x)-0.5)*space;
      float width=0.26*space*u_p.y*(0.44+0.71*h.y);
      float end=abs(y)-(0.152+0.21*h.y);
      float edge=max(abs(d)-width,end);
      float focus=aa+0.0016*k*k;
      float rod=1.0-smoothstep(-focus,focus,edge);
      float core=bell(d/(0.0019+focus))*(1.0-smoothstep(-focus,focus,end))*0.0019/(0.0019+focus);
      float glow=exp(-max(0.0,edge)*39.0)*bell(d/(0.25*space));
      float flare=bell((y+0.08*cos(2.0*t+h.y))*11.22);
      float value=(0.53+0.46*cos(anglePhase))*(0.26+1.82*flare);
      vec3 light=mix(cool,hot,0.22+0.78*h.y);
      c+=light*(0.43*rod+glow*u_p.z*exp2(mist*1.28))*value/(1.0+2.35*k);
      float lip=bell(end/(0.0021+focus))*bell(d/(0.72*width+focus));
      // A thin live emitter stays sharp inside the luminous acrylic.
      // Normalize by the pixel footprint to avoid a flicker as it moves.
      filament+=mix(hot,tip,0.78*flare)*value*core*(1.61-0.52*k);
      filament+=tip*(0.009+0.64*flare)*lip*0.0021/(0.0021+focus);
      c+=hot*glow*glow*u_p.z*value*0.21;
    }
    // Keep the crisp ends of the lamps outside the central lyric area.
    float shoulder=1.0-smoothstep(0.26,0.48,abs(p.y));
    float mono=smoothstep(0.39,0.79,luma709(hot));
    float crowding=1.0-smoothstep(0.58,1.61,u_resolution.x/u_resolution.y);
    filament*=1.0-0.16*mono-0.27*crowding;
    c*=diffuseKey(fn);
    return u_pal[0]+0.84*exposeLight(c/(1.0+0.86*shoulder*luma709(c)),fn)+filament;
  }
`;

const CONTOUR_LINES_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 m=orbit(TAU*drift())*reach();
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.41)*p*u_p.x+u_seed.xy;
    float river=brush(q*1.81-0.26*m);
    float range=brush(q*1.12+0.49*m+0.27*river);
    float ridges=brush(q*2.48+0.16*m+0.21*range);
    float elevation=0.63*range+0.17*river+0.08*ridges+0.39*p.y;
    float h=elevation*u_p.y*(1.19+0.84*u_complexity);
    float aa=max(0.0001,fwidth(h));
    float w=clamp(0.112*u_p.z*aa/u_pxScale,0.014,0.1);
    float line=bell((fract(h+0.5)-0.5)/(0.47*aa+w))*w/(w+0.36*aa);
    float major=bell((fract(h*0.2+0.5)-0.5)/(0.15*aa+0.24*w))*w/(w+0.29*aa);
    float glint=bell((p.x-0.61*sin(TAU*drift()+0.44)-0.3*p.y)*2.1);
    vec3 green=gel(u_pal[1]),ink=gel(u_pal[2]),foil=gel(u_pal[3]);
    vec3 c=mix(green,ink,smoothstep(-0.43,0.62,elevation))*(0.051+0.047*river);
    c*=exp2(elevation*1.49);
    c+=ink*line*u_p.w*(1.11+2.22*glint);
    c+=foil*major*u_p.w*(2.3+5.1*glint);
    c*=0.91+0.12*brush(p*254.2+u_seed.xz);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const BRUSHED_BRONZE_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float px=1.0/u_resolution.y;
    vec2 q=turn(0.49+0.76*u_p.z)*p;
    float scale=0.71+0.63*u_complexity;
    vec2 grain=q*vec2(2.4,0.88*u_outputRes.y/u_p.x)*scale;
    float brushwork=brush(grain+u_seed.zw)+0.52*brush(vec2(0.31*grain.x,6.2*grain.y));
    vec3 steel=gel(u_pal[1]),copper=gel(u_pal[2]),light=gel(u_pal[3]);
    float y=q.y+0.13*sin(1.83*q.x+u_seed.z)+brushwork*0.00067;
    float cell=floor(y*3.3);
    float v=fract(y*3.3);
    float tilt=0.063*cell+0.092*sin(cell+u_seed.y);
    float flag=q.x+tilt+0.6*sin(t+0.874)+0.31*v+0.023*brushwork;
    float spec=bell(flag*3.87/u_p.y);
    float bevel=exp(-abs(v-0.014)/(0.011+2.8*px));
    float rim=bell((flag-0.17)*19.32);
    vec3 metal=mix(steel,copper,0.29+0.47*v);
    vec3 c=metal*(0.064+0.16*bell(flag*1.76)+0.088*cos(v*2.34));
    c+=mix(copper,light,0.54+0.29*u_p.z)*(0.43*spec+0.38*bevel*rim+0.09*rim);
    c*=0.22+0.78*smoothstep(0.0,0.19+px,1.0-v);
    c+=light*bevel*(0.033+0.47*spec);
    c*=exp2(brushwork*(0.53-0.27*u_p.z)*(1.0-0.42*u_cameraSafe));
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const FOLDED_PAPER_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    float pitch=u_p.x/(0.75+0.5*u_complexity);
    vec2 q=turn(0.29)*p;
    float r=sin(1.83*q.y+u_seed.z);
    float x=q.x/pitch+0.27*r+u_seed.x;
    float y=abs(q.y+0.14*sin(x*0.71+t)*u_p.z);
    x+=y*0.42*u_p.y;
    float side=fract(x);
    float ridge=1.0-abs(2.0*side-1.0);
    float fuzz=brush(p*vec2(82.1,187.0)+u_seed.zw);
    float spec=bell((q.x+0.1*r+u_p.z*1.43*sin(t)+0.17*floor(x))*2.81);
    float tint=0.41+0.57*hash12(vec2(floor(x),u_seed.w));
    vec3 dark=gel(u_pal[1]),paper=gel(u_pal[2]),edge=gel(u_pal[3]);
    vec3 stock=mix(dark,paper,tint);
    float light=0.77+0.37*sin(t+0.53*floor(x));
    float face=1.0-smoothstep(0.49,0.51,side);
    float occlusion=0.12+0.88*pow(max(0.0,ridge),0.26*u_p.y);
    vec3 c=stock*occlusion*(0.034+0.091*ridge+0.21*face*light);
    c+=edge*spec*(0.15*face+0.12*ridge)*light;
    c+=edge*bell((side-0.5)*94.16)*(0.12+0.32*spec);
    c*=1.0+0.29*fuzz*(1.0-0.57*u_cameraSafe);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const SPECTRAL_CURTAIN_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    vec2 m=reach()*orbit(t);
    float pitch=u_p.x/(0.83+0.34*u_complexity);
    float arc=p.y+0.12*sin(t+2.51*p.x);
    float b=brush(p*vec2(1.7,1.31)+u_seed.wy+0.49*m);
    float x=p.x+0.21*u_p.y*b+0.06*m.x;
    float u=TAU*x/pitch+u_seed.z+0.67*arc*arc;
    float v=u+0.48*sin(1.82*u-0.18*p.y);
    float fold=0.5-0.5*cos(v);
    float slope=sin(v)*(1.0+0.74*cos(1.82*u-0.18*p.y));
    float key=bell((p.x+0.49*sin(t)-0.17*p.y)*1.94);
    float sheen=bell((slope-0.64*cos(t))*1.93);
    float nap=brush(vec2(x*351.0,p.y*77.3)+u_seed.xw);
    float spec=sheen*fold*key;
    vec3 deep=gel(u_pal[1]),silk=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=deep*(0.017+0.038*fold)+silk*fold*(0.074+0.189*key);
    c+=mix(silk,tip,0.42)*spec*u_p.z*0.31;
    c+=tip*bell((slope-0.12)*6.43)*key*fold*u_p.z*0.061;
    c*=exp2(1.76*b*u_p.y+0.28*nap);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const AURORA_RIBBON_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float signY=u_p.z>0.5?-1.0:1.0;
    p.y*=signY;
    float air=stream(p*vec2(2.6,4.1)+u_seed.zy,vec2(2.02,0.39),u_phase*u_osc+0.23);
    vec3 dark=gel(u_pal[1]),color=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=u_pal[0]+dark*(0.029+0.086*exp2(1.77*air));
    for(int i=0;i<7;i++){
      float k=float(i);
      float key=sin(3.63*p.x+t+0.36*k);
      float bend=0.073*sin(p.x*2.44+u_seed.y+t)+0.063*cos(4.12*p.x-0.198*k-t);
      float y=p.y+0.38-0.039*k-bend-0.094*key;
      float width=u_p.x*(0.7+1.2*abs(key));
      float aa=0.72/u_resolution.y;
      float rim=bell(y/(0.002+aa))*0.002/(0.002+aa);
      float ribbon=bell((y-0.17*width)/width)*smoothstep(-aa-0.009,0.018,y);
      float sparkle=bell((p.x-0.67*sin(t+2.18*k))*3.21);
      vec3 dye=mix(color,light,sparkle*0.76);
      float darkening=0.21*ribbon+0.26*exp(-abs(y+0.008)*37.0);
      c*=1.0-darkening;
      c+=dye*u_p.y*(0.23+0.64*sparkle)*(0.61*ribbon+0.58*rim);
    }
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

const PRISM_FLUTES_SOURCE = ATMOSPHERE + glsl`
  // A long studio softbox seen through polished, bevel-ground glass.
  // The grooves stay registered to the seed while the illumination travels.
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec4 seed = u_seed / 64.0;
    float t = u_theta*u_osc;
    float angle = 0.44*(seed.z-0.5);
    vec2 across = vec2(cos(angle),sin(angle));
    float pitch = max(u_p.x/wfDensity(),mix(40.0,56.0,u_cameraSafe)/u_outputRes.y);
    float coord = dot(p,across)/pitch + seed.x;
    float panel = floor(coord);
    float face = fract(coord)-0.5;
    vec2 h = hash22(vec2(panel,u_seed.w));
    float bevel = 0.075 + 0.080*h.x;
    float edge = 0.5-abs(face);
    float aa = min(0.1,0.9/(pitch*u_resolution.y));
    float cut = 1.0-smoothstep(bevel-aa,bevel+aa,edge);
    // Air-to-glass refraction. Polish rounds the shoulder and produces a
    // narrow moving reflection where the bevel meets the broad face.
    float curve = 1.0-smoothstep(0.0,bevel+aa,edge);
    float tilt = sign(face)*(0.49*cut+0.26*curve) + 0.22*face + 0.13*(h.y-0.5);
    vec3 normal = vec3(across*sin(tilt),cos(tilt));
    vec3 ray = refract(vec3(0.0,0.0,-1.0),normal,1.0/1.51);
    vec2 q = p + ray.xy * (1.34*u_p.y);
    float key = 0.72*sin(t+u_seed.y)+0.32*(seed.w-0.5);
    float d = q.x - key - 0.46*q.y;
    float beam = exp(-19.0*d*d);
    float fill = exp(-9.0*pow(abs(q.x+0.72*key+0.52*q.y),2.0));
    float cloud = airCloud(3.2*q+u_seed.xz+0.36*airWind(t));
    vec3 tint = airTint(u_pal[1]);
    vec3 light = mix(airTint(u_pal[2]),airTint(u_pal[3]),0.48);
    vec3 col = u_pal[0]+tint*(0.016+0.085*fill);
    col += light*beam*exp2(2.7*cloud)*(0.15+0.19*cut)*(0.73+0.60*q.y);
    float gleam = exp(-48.0*pow(abs(tilt-0.43*key+0.08*p.y),2.0));
    float lip = exp(-abs(edge-bevel)/max(0.009,aa));
    float source = exp(-4.0*pow(abs(p.x-key-0.46*p.y),2.0));
    col *= 0.54+0.46*smoothstep(0.0,0.012+aa,edge);
    col += light*u_p.z*(gleam*0.12+lip*(0.053+0.74*source));
    return airExpose(col,fn);
  }
`;

/** IDs 25..36 are permanent; array position is never serialized. */
export const WAVE_MODERN_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife({
    id: 25, slug: 'horizon-planes', name: 'Horizon Planes', family: 'form',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('period', 'Ridge span', 1.2, 3.6, 2.4, true),
      param('dusk', 'Dusk light', 0, 1, 0.65, true),
      param('mist', 'Valley mist', 0, 1, 0.4, false),
    ],
    lightSource: BADLANDS_AIR, fragmentSource: BADLANDS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['modern', 'landscape', 'parallax', 'prayer', 'mountains', 'ridges'],
  }, 'badlands', 'landscape'),
  {
    id: 26, slug: 'light-bars', name: 'Kinetic Lightbars', family: 'form',
    version: 2, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 25, defaultFinishId: 0,
    params: [
      param('pitch', 'Bar spacing', 0.08, 0.3, 0.16, true),
      param('width', 'Bar width', 0.12, 0.4, 0.24, true),
      param('glow', 'Stage glow', 0, 1, 0.45, false),
    ],
    fragmentSource: LIGHT_BARS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['praise', 'kinetic', 'led', 'modern'],
  },
  {
    id: 27, slug: 'contour-lines', name: 'Topographic Drift', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.045, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.5, bitrateBoost: 1.15,
    defaultPaletteId: 28, defaultFinishId: 0,
    params: [
      param('scale', 'Terrain scale', 0.6, 2.2, 1.2, true),
      param('bands', 'Contour count', 5, 14, 9, true),
      param('lineWidth', 'Line width', 3, 8, 4, false, { unit: 'px' }),
      param('contrast', 'Contour contrast', 0.04, 0.25, 0.18, false),
    ],
    fragmentSource: CONTOUR_LINES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['topographic', 'architectural', 'sermon', 'quiet'],
  },
  {
    id: 28, slug: 'brushed-bronze', name: 'Brushed Metal', family: 'material',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 27, defaultFinishId: 0,
    params: [
      param('pitch', 'Brush pitch', 8, 20, 11, false, { unit: 'px' }),
      param('keyWidth', 'Key light width', 0.35, 1.2, 0.7, true),
      param('satin', 'Satin relief', 0, 1, 0.6, true),
    ],
    fragmentSource: BRUSHED_BRONZE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['metal', 'satin', 'modern', 'warm'],
  },
  {
    id: 29, slug: 'folded-paper', name: 'Paper Folds', family: 'material',
    version: 2, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 33, defaultFinishId: 0,
    params: [
      param('pitch', 'Pleat width', 0.16, 0.55, 0.3, true),
      param('relief', 'Fold depth', 0.3, 1.6, 0.9, true),
      param('swing', 'Light travel', 0.1, 0.7, 0.4, false),
    ],
    fragmentSource: FOLDED_PAPER_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['paper', 'architectural', 'acoustic', 'sermon'],
  },
  {
    id: 30, slug: 'spectral-curtain', name: 'Velvet Curtain', family: 'current',
    version: 2, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.035, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 29, defaultFinishId: 0,
    params: [
      param('pitch', 'Curtain folds', 0.18, 0.6, 0.32, true),
      param('billow', 'Billow', 0.1, 0.9, 0.4, true),
      param('light', 'Velvet light', 0.4, 1, 0.8, false),
    ],
    fragmentSource: SPECTRAL_CURTAIN_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['velvet', 'sanctuary', 'worship', 'evening'],
  },
  {
    id: 31, slug: 'aurora-ribbon', name: 'Soft Ribbon', family: 'current',
    version: 2, composition: 'horizon', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 30, defaultFinishId: 0,
    params: [
      param('width', 'Silk width', 0.018, 0.07, 0.035, true),
      param('light', 'Ribbon light', 0.3, 1, 0.7, true),
      param('placement', 'Upper third', 0, 1, 0, false, { integer: true }),
    ],
    fragmentSource: AURORA_RIBBON_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['silk', 'ribbon', 'prayer', 'calm'],
  },
  stillLife({
    id: 32, slug: 'eclipse-rim', name: 'Soft Rim', family: 'form',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('radius', 'Celestial scale', 0.42, 0.9, 0.64, true),
      param('width', 'Limb glow width', 0.012, 0.055, 0.025, true),
      param('offset', 'Horizontal framing', -0.45, 0.45, 0.28, false),
    ],
    fragmentSource: GRAZING_LIGHT, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['celestial', 'rim', 'conference', 'modern', 'moon', 'lunar', 'crescent'],
  }, 'regolith', 'celestial'),
  stillLife({
    id: 33, slug: 'arch-colonnade', name: 'Cloister Arches', family: 'form',
    version: 2, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('pitch', 'Arch spacing', 0.38, 0.95, 0.62, true),
      param('height', 'Camera height', 0.12, 0.38, 0.26, true),
      param('light', 'Grazing light', 0.3, 1, 0.75, false),
    ],
    fragmentSource: CLOISTER, lightSource: WINDOW_AIR, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['cloister', 'architectural', 'sanctuary', 'warm'],
  }, 'loggia', 'architecture', 4),
  {
    id: 34, slug: 'prism-flutes', name: 'Beveled Glass', family: 'pane',
    version: 2, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('pitch', 'Panel width', 0.12, 0.4, 0.24, true),
      param('refraction', 'Glass depth', 0.2, 1.5, 0.8, true),
      param('sheen', 'Bevel sheen', 0, 1, 0.5, false),
    ],
    fragmentSource: PRISM_FLUTES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'beveled', 'architectural', 'modern'],
  },
  stillLife({
    id: 35, slug: 'rain-glass', name: 'Quiet Rain', family: 'pane',
    version: 2, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('pitch', 'Trail spacing', 0.035, 0.12, 0.065, true),
      param('period', 'Condensation length', 0.6, 1.6, 1.1, true),
      param('glass', 'Glass relief', 0.2, 1, 0.65, false),
    ],
    fragmentSource: WINDOW_RAIN, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['rain', 'window', 'prayer', 'evening', 'lake', 'water'],
  }, 'rainpane', 'landscape'),
  stillLife({
    id: 36, slug: 'starfield-drift', name: 'Soft Constellation', family: 'haze',
    version: 2, composition: 'field', channels: ['W', 'E'],
    nativeRate: 0.025, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.06, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 25, defaultFinishId: 0,
    params: [
      param('radius', 'Bokeh radius', 0.006, 0.024, 0.011, true),
      param('light', 'Dust light', 0.2, 0.8, 0.5, true),
      param('haze', 'Stage haze', 0, 1, 0.4, false),
    ],
    lightSource: HANGING_HAZE, fragmentSource: FILAMENTS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['haze', 'bokeh', 'parallax', 'minimal', 'lamps', 'string-lights', 'bulbs'],
  }, 'twinklelamp', 'stage'),
] satisfies LookManifest[]);
