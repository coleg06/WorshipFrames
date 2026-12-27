// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { LIGHT_RESPONSE, RADIANCE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

import {
  TRI_COLOUR_SILK as triColorSilk,
  LIQUID_PRISM as liquidPrism,
  VELVET_CORNERS as velvetCorners,
} from './colour-threads.js';
import {
  CHROMATIC_RIBBON as chromaticRibbon,
  IRIDESCENT_CURTAIN as iridescentCurtain,
  AURORA_SILK as auroraSilk,
} from './curtain-glass.js';
import {
  LIQUID_POOL as liquidPool,
  SATIN_WAVE as satinWave,
} from './opal-satin.js';

// Each field is expressed in fractions of the stage aperture so its negative
// space survives a change from a portrait display to a panoramic LED wall.
const optics = RADIANCE + LIGHT_RESPONSE + glsl`
  float vgTime() { return u_theta * u_wind + 0.04 * u_seed.x; }
  float vgTravel() {
    // The torus displacement vanishes at the loop anchor at every speed.
    float travel = reach() * (1.0 - cos(u_theta*u_wind));
    return 0.68 + 0.32 * travel / (0.30 + travel);
  }
  float vgBell(float x) { return exp(-x * x); }
  float vgSpot(vec2 d, vec2 radii) {
    vec2 q = d / radii;
    return exp(-dot(q, q));
  }
  vec3 vgGel(vec3 stop){return gel(stop);}
  vec3 vgExpose(vec3 light,vec2 p){
    // Keep the corners chromatic even when the key leaves the frame.
    // A low-frequency moving fill links the different lamps together.
    vec2 q=p*vec2(1.13,1.62)+u_seed.yz;
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float air=brush(q+0.33*m)+0.38*brush(2.18*q-0.21*m);
    float edge=smoothstep(-0.84,0.87,0.50*p.x-0.38*p.y+0.53*air);
    float phase=0.44+0.42*sin(2.21*p.x+1.61*p.y+vgTime()+0.51*air);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),phase);
    vec3 c=tint*(0.037+0.046*edge)*exp2(1.79*air)+u_pal[0];
    c+=max(light,vec3(0))*(0.62+0.31*edge)*u_p.w;
    return exposeLight(balanceGel(c,tint,0.5*p+0.5),0.5*p+0.5);
  }
  vec3 vgLight(vec3 lobes, vec2 p) {
    vec3 w=max(lobes,vec3(0.0));
    w=w*(0.42+0.63*w);
    return vgExpose(w.x*gel(u_pal[1])+w.y*gel(u_pal[2])+w.z*gel(u_pal[3]),p);
  }
`;

const neonHorizon = optics + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn*2.0-1.0;
    float t = vgTime();
    float h = u_p.x + vgTravel()*u_p.z*sin(2.2*p.x+t);
    float y = p.y-h, f = 2.3 + 2.7*u_complexity;
    float upper = vgBell((y-0.08)/u_p.y) * (0.62+0.38*sin(f*p.x-t));
    float lower = vgBell((y+0.09)/(1.2*u_p.y)) * (0.60+0.40*cos(f*p.x+t));
    float glint = vgBell(y/0.025) * (0.53+0.47*cos(3.0*p.x-t+0.6));
    return vgLight(vec3(upper, lower, glint), p);
  }
`;

const twilightDrift = optics + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn*2.0-1.0;
    float t=vgTime(), f=1.4+1.5*u_complexity;
    vec3 strata;
    for (int i=0; i<3; ++i) {
      float k=float(i);
      float a=f*p.x + t + 2.0*k;
      float skyline = u_p.x + 0.24*k + u_p.z*p.x + vgTravel()*0.075*sin(a);
      float y=p.y-skyline;
      // A sharp underside rolls into a broad atmospheric shelf above it.
      float width=u_p.y*mix(0.27,1.35,smoothstep(-0.045,0.060,y));
      strata[i]=vgBell(y/width)*(0.55+0.45*cos(a+0.8));
    }
    return vgLight(strata,p);
  }
`;

const splitWash = optics + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    float axis=p.x+u_p.x*p.y-0.10*vgTravel()*sin(t+1.8*p.y);
    float lift=0.24+0.76*pow(abs(p.y),2.0);
    float f=2.1+2.4*u_complexity;
    // Give the opposing rails a quarter-turn between their sweeps. As one
    // changes direction the other still carries light across the stage.
    float swing=0.18*vgTravel();
    float left=vgBell((axis+u_p.y+swing*sin(t-p.y))/u_p.z)*(0.65+0.35*cos(f*p.y+t));
    float right=vgBell((axis-u_p.y+swing*cos(t+p.y))/u_p.z)*(0.65+0.35*sin(f*p.y-t));
    float seam=vgBell(axis/0.075)*(0.53+0.47*cos(f*p.y-t-0.7));
    return vgLight(vec3(left,right,seam)*lift,p);
  }
`;

const opalineMist = optics + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    vec2 q=p;
    float f=2.8+2.8*u_complexity;
    q.y+=u_p.y*(0.62*sin(f*p.x+t)+0.38*sin(1.7*f*p.x-t+1.5*p.y));
    vec3 mist;
    for (int i=0; i<3; ++i) {
      float k=float(i), a=t+2.1*k;
      vec2 center=vec2(-0.79+0.76*k,0.68+0.13*cos(a));
      center.x+=vgTravel()*u_p.z*sin(a);
      vec2 d=q-center;
      float body=vgSpot(d,vec2(0.51,u_p.x));
      mist[i]=body*(0.71+0.16*cos(3.6*d.x+a))
             +0.15*vgSpot(d-vec2(0.08,0.06),vec2(0.21,0.048));
    }
    return vgLight(mist,p);
  }
`;

const dualPerimeter = optics + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    // Distances to pairs of rails stay well-defined at the corners.
    vec2 inset=1.0-abs(p);
    vec2 r=exp(-inset*inset/(u_p.x*u_p.x));
    float perimeter=max(r.x,r.y);
    float split=smoothstep(-0.36,0.36,p.x+u_p.y*p.y + 0.16*sin(t));
    float a=atan(p.y,p.x+1.e-6);
    float beat=0.69+0.31*cos(2.0*a-t+0.84*u_complexity*sin(a));
    float glint=pow(0.5+0.5*cos(3.0*a+t),3.0+4.0*u_complexity);
    vec3 weights=vec3((1.0-split)*beat,split*(1.38-beat),vgTravel()*u_p.z*glint);
    return vgLight(perimeter*weights,p);
  }
`;

const arcHalo = optics + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    // A circular halo uses physical screen units and crops naturally on a wall.
    vec2 q=2.0*uv-vec2(u_p.z+0.13*vgTravel()*sin(t),-0.20+0.09*cos(t));
    float r=length(q), a=atan(q.y,q.x+1.e-6);
    float halo=vgBell((r-u_p.x)/u_p.y);
    vec3 wheel=0.5+0.5*cos(vec3(a-t)+vec3(0.0,-2.0944,2.0944));
    wheel=pow(wheel,vec3(1.8+3.2*u_complexity));
    return vgLight(halo*wheel,p);
  }
`;

const edgeWash = optics + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime(), f=2.2+2.4*u_complexity;
    float up=(1.0-p.y)/u_p.x, down=(1.0+p.y)/u_p.y;
    float top=exp(-up)*(0.68+0.32*cos(f*p.x-t));
    float base=exp(-down)*(0.66+0.34*sin(f*p.x+t));
    float pulse=vgBell(up*2.3)*pow(0.5+0.5*cos(PI*p.x-t),4.0)
               +vgBell(down*2.3)*pow(0.5+0.5*cos(PI*p.x-t+PI),4.0);
    return vgLight(vec3(top,base,u_p.z*vgTravel()*pulse),p);
  }
`;

type Control = readonly [key: string, label: string, min: number, max: number, initial: number];
type Controls = readonly [Control, Control, Control];

function gradient(
  id: number, version: number, slug: string, name: string, family: 'current' | 'haze',
  composition: LookManifest['composition'], defaultPaletteId: number,
  tags: string[], shader: string, controls: Controls,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, tier: 'supporter',
    version, channels: ['W', 'E'], nativeRate: 0.18, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.05, boilThreshold: 3.2, bitrateBoost: 1.25, defaultFinishId: 0,
    params: [
      ...controls.map(([key,label,min,max,value], i) => param(key,label,min,max,value,i < 2)),
      param('brilliance', 'Brilliance', 0.38, 1.20, 0.82, false),
    ],
    tags: ['gradient', 'multicolor', ...tags],
    fragmentSource: shader, provenance: BEAM_SHADER_PROVENANCE,
  };
}

export const WAVE_VIBRANT_GRADIENTS_LOOKS: readonly LookManifest[] = Object.freeze([
  gradient(156, 3, 'tri-color-silk-wash', 'Tri-Color Silk Wash', 'current', 'field', 48,
    ['radiant', 'prism', 'silk'], triColorSilk, [
      ['orbit','Orbit radius',0.68,1.08,0.92], ['silk','Silk width',0.09,0.29,0.145],
      ['bend','Silk bend',-0.30,0.62,0.24],
    ]),
  gradient(157, 3, 'liquid-prism-mesh', 'Liquid Prism Mesh', 'current', 'field', 58,
    ['liquid', 'indigo', 'amber'], liquidPrism, [
      ['spread','Anchor spread',0.15,0.38,0.22], ['curl','Boundary curl',0.04,0.31,0.18],
      ['wander','Anchor wander',0.03,0.24,0.16],
    ]),
  gradient(158, 2, 'neon-horizon-bleed', 'Neon Horizon Bleed', 'haze', 'horizon', 58,
    ['neon', 'indigo', 'amber', 'horizon'], neonHorizon, [
      ['horizon','Horizon height',-0.78,0.78,-0.52], ['bleed','Light bleed',0.06,0.25,0.16],
      ['bow','Horizon bow',0.02,0.16,0.085],
    ]),
  gradient(159, 3, 'velvet-corner-glows', 'Velvet Corner Glows', 'haze', 'field', 42,
    ['velvet', 'coral', 'warm'], velvetCorners, [
      ['reach','Wash reach',0.30,0.84,0.49], ['height','Wash height',0.25,0.70,0.42],
      ['breath','Breath depth',0.04,0.24,0.17],
    ]),
  gradient(160, 3, 'chromatic-ribbon-fold', 'Chromatic Ribbon Fold', 'current', 'horizon', 48,
    ['bright', 'ribbon', 'prism'], chromaticRibbon, [
      ['width','Ribbon width',0.07,0.23,0.112], ['spacing','Fold spacing',0.09,0.33,0.21],
      ['sweep','Curtain sweep',0.12,0.45,0.33],
    ]),
  gradient(161, 2, 'twilight-gradient-drift', 'Twilight Gradient Drift', 'haze', 'horizon', 58,
    ['twilight', 'indigo', 'atmospheric'], twilightDrift, [
      ['height','Strata height',-0.93,-0.47,-0.80], ['depth','Haze depth',0.11,0.31,0.17],
      ['incline','Strata incline',-0.30,0.30,0.17],
    ]),
  gradient(162, 3, 'iridescent-curtain', 'Iridescent Curtain', 'current', 'columns', 37,
    ['cobalt', 'iridescent', 'veil'], iridescentCurtain, [
      ['opening','Curtain opening',0.46,1.02,0.83], ['sway','Veil sway',0.06,0.32,0.21],
      ['veil','Veil width',0.08,0.25,0.15],
    ]),
  gradient(163, 2, 'stage-wash-split', 'Stage Wash Split', 'haze', 'field', 58,
    ['dramatic', 'indigo', 'amber'], splitWash, [
      ['tilt','Split diagonal',0.28,1.20,0.74], ['split','Gel separation',0.22,0.81,0.57],
      ['spread','Beam spread',0.22,0.62,0.43],
    ]),
  gradient(164, 3, 'aurora-silk-fold', 'Aurora Silk Fold', 'current', 'field', 53,
    ['aurora', 'orchid', 'silk'], auroraSilk, [
      ['bend','Arc curvature',0.18,0.95,0.63], ['sweep','Crest sweep',0.10,0.44,0.30],
      ['skirt','Silk skirt',0.08,0.27,0.15],
    ]),
  gradient(165, 2, 'opaline-mist-sweep', 'Opaline Mist Sweep', 'haze', 'field', 53,
    ['opal', 'orchid', 'cloud'], opalineMist, [
      ['body','Cloud depth',0.11,0.31,0.21], ['billow','Billow height',0.06,0.28,0.19],
      ['drift','Mist travel',0.08,0.40,0.27],
    ]),
  gradient(166, 2, 'dual-color-perimeter', 'Dual-Color Perimeter', 'haze', 'field', 58,
    ['framing', 'amber', 'indigo'], dualPerimeter, [
      ['edge','Frame depth',0.045,0.16,0.108], ['lean','Color diagonal',-0.9,1.1,0.53],
      ['glint','Corner lights',0.13,0.85,0.58],
    ]),
  gradient(167, 2, 'gradient-arc-halo', 'Gradient Arc Halo', 'current', 'field', 48,
    ['halo', 'radiant', 'gold'], arcHalo, [
      ['radius','Halo radius',0.62,1.38,0.97], ['width','Halo width',0.045,0.20,0.12],
      ['offset','Halo offset',-0.64,0.64,-0.26],
    ]),
  gradient(168, 3, 'liquid-opal-pool', 'Liquid Opal Pool', 'current', 'field', 46,
    ['liquid', 'opal', 'violet'], liquidPool, [
      ['depth','Pool depth',0.12,0.29,0.20], ['curl','Swirl angle',0.25,2.30,1.54],
      ['ripples','Ripple strength',0.04,0.50,0.29],
    ]),
  gradient(169, 2, 'luminous-edge-wash', 'Luminous Edge Wash', 'haze', 'horizon', 58,
    ['luminous', 'edge', 'amber'], edgeWash, [
      ['top','Upper throw',0.075,0.34,0.22], ['bottom','Lower throw',0.075,0.34,0.19],
      ['pulse','Traveling pulse',0.16,0.90,0.65],
    ]),
  gradient(170, 3, 'prism-satin-wave', 'Prism Satin Wave', 'current', 'field', 48,
    ['satin', 'prism', 'celebration'], satinWave, [
      ['bias','Satin diagonal',0.26,1.05,0.67], ['wave','Wave height',0.08,0.39,0.26],
      ['width','Peak width',0.09,0.26,0.17],
    ]),
]);
