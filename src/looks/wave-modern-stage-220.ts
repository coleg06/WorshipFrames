// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import {
  BROADCAST_SILK, CINEMATIC_HALOS, DIAMOND_TUNNEL, EDGE_LEAK, FLARE_HORIZON, HAZE_BEAMS,
  LASER_GRID, PRISM_GRID, PULSE_ARCS, SCULPTED_WAVES,
} from './stage-light.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';
import { STUDIO_LIGHT } from './glass.js';
import { stillLife } from './still-life.js';
import { LINEN_FOLD } from './linen.js';
import { VESPER_AIR, AFTER_VESPERS } from './campbank-light.js';
import { FRANKINCENSE, RESIN_AIR } from './incense.js';
import { CANDLELIGHT } from './candle.js';
import { ARCH_FRAMES, EQUALIZER, FLARE_SWEEP, GLASS_SLATS } from './stage-optics.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Distances use short-side units unless the composition is pinned to the frame.
// Convolve narrow light filaments with a pixel footprint to retain them on LEDs.
const OPTICS = glsl`
  float msBell(float x) { return exp(-x*x); }
  float msLine(float d, float width) {
    float pixel = 0.65/min(u_resolution.x,u_resolution.y);
    float sigma = sqrt(width*width+pixel*pixel);
    return width/sigma*msBell(d/sigma);
  }
  mat2 msTurn(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c,s,-s,c);
  }
  vec3 msLamp(int index) {
    return index == 0 ? vec3(1,0,0) : (index == 1 ? vec3(0,1,0) : vec3(0,0,1));
  }
  float msPhase() { return TAU*fract(u_phase*u_wind); }
`;

const DEVELOP = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float t = msPhase();
    vec3 light = stageLight(uv, fn, t, u_complexity);
    vec3 mid = u_pal[1]/max(0.09,max(u_pal[1].r,max(u_pal[1].g,u_pal[1].b)));
    vec3 accent = u_pal[2]/max(0.12,max(u_pal[2].r,max(u_pal[2].g,u_pal[2].b)));
    vec3 tip = u_pal[3]/max(0.18,max(u_pal[3].r,max(u_pal[3].g,u_pal[3].b)));
    // A low-amplitude moving reflection keeps the unlit glass from reading as a flat fill.
    float reflection = 0.5+0.5*sin(5.0*uv.x+3.2*uv.y+t+u_seed.z*0.1);
    vec3 ground = 0.55*u_pal[0]+mid*(0.0007+0.0015*reflection);
    vec3 rgb = ground+mid*light.x+accent*light.y+tip*light.z;
    float luminance = luma709(rgb);
    float excess = max(0.0,luminance-0.063);
    return rgb*((min(luminance,0.063)+excess/(1.0+14.0*excess))/max(1e-7,luminance));
  }
`;

type Controls = readonly [string, string, string, string];

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number, controls: Controls,
  tags: string[], fragment: string | { source: string; lightSource?: string },
  nativeWinding: number, version = 1,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, defaultFinishId: 0,
    version: typeof fragment === 'string' ? version : 2,
    channels: ['W'], nativeRate: 0, nativeOsc: 0, nativeWinding,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.15, tier: 'supporter',
    provenance: BEAM_SHADER_PROVENANCE, tags,
    params: controls.map((label, i) => param(label.toLowerCase().replace(/ /g, '-'), label, 0, 1, 0.5, i < 2)),
    ...(typeof fragment === 'string'
      ? { fragmentSource: OPTICS + fragment + DEVELOP }
      : { fragmentSource: fragment.source, lightSource: fragment.lightSource }),
  };
}

export const WAVE_MODERN_STAGE_LOOKS: readonly LookManifest[] = Object.freeze([
  stage(201, 'anamorphic-flare-sweep', 'Anamorphic Flare Sweep', 'pane', 'field', 58,
    ['Lens stretch', 'Sweep span', 'Ghost spacing', 'Core brilliance'], ['cinema', 'flare', 'stage'], { source: FLARE_SWEEP }, 2),

  stage(202, 'prism-edge-leak', 'Prism Edge Leak', 'pane', 'columns', 48,
    ['Leak depth', 'Refraction', 'Fringe spread', 'Edge bloom'], ['optical', 'light-leak', 'lyrics'], { source: EDGE_LEAK, lightSource: STUDIO_LIGHT }, 1),

  stage(203, 'cinematic-halos', 'Cinematic Halos', 'pane', 'field', 58,
    ['Aperture', 'Orbit spread', 'Chromatic split', 'Defocus'], ['lens', 'bokeh', 'optical'], { source: CINEMATIC_HALOS }, 1),

  stage(204, 'stage-haze-beams', 'Stage Haze Beams', 'haze', 'horizon', 58,
    ['Beam angle', 'Fan width', 'Haze texture', 'Lamp intensity'], ['stage', 'moving-head', 'haze'], { source: HAZE_BEAMS }, 2),

  stage(205, 'velvet-flare-horizon', 'Velvet Flare Horizon', 'haze', 'horizon', 42,
    ['Horizon height', 'Flare length', 'Ember lift', 'Afterglow'], ['ember', 'cinema', 'horizon'], { source: FLARE_HORIZON }, 1),

  stage(206, 'laser-ribbon-grid', 'Laser Ribbon Grid', 'form', 'horizon', 58,
    ['Vanishing point', 'Grid pitch', 'Pulse length', 'Laser width'], ['youth', 'perspective', 'laser'], { source: LASER_GRID }, 2),

  stage(207, 'neon-equalizer-wave', 'Neon Equalizer Wave', 'current', 'field', 48,
    ['Wave height', 'Harmonics', 'Trace width', 'Echo spread'], ['youth', 'frequency', 'praise'], { source: EQUALIZER }, 2),

  stage(208, 'kinetic-diamond-tunnel', 'Kinetic Diamond Tunnel', 'form', 'field', 48,
    ['Tunnel scale', 'Twist', 'Bevel width', 'Depth fade'], ['youth', 'tunnel', 'diamond'], { source: DIAMOND_TUNNEL }, 2),

  stage(209, 'pulse-arc-rings', 'Pulse Arc Rings', 'form', 'field', 42,
    ['Radial spread', 'Arc length', 'Stroke width', 'Tip light'], ['youth', 'orbit', 'arc'], { source: PULSE_ARCS }, 2),

  stage(210, 'chromatic-prism-grid', 'Chromatic Prism Grid', 'pane', 'field', 48,
    ['Cell scale', 'Grid tilt', 'Wave spread', 'Facet light'], ['youth', 'prism', 'geometry'], { source: PRISM_GRID, lightSource: STUDIO_LIGHT }, 2),

  stillLife(stage(211, 'candlelight-halo-drift', 'Candlelight Halo Drift', 'haze', 'field', 48,
    ['Halo radius', 'Lift', 'Wick focus', 'Lantern bloom'], ['prayer', 'candlelight', 'acoustic'], { source: CANDLELIGHT }, 1), 'solace', 'still-life', 4),

  stillLife(stage(212, 'incense-ribbon-plume', 'Incense Ribbon Plume', 'current', 'columns', 58,
    ['Plume curl', 'Ribbon width', 'Separation', 'Silver lining'], ['prayer', 'smoke', 'incense', 'resin', 'bowl'],
    { source: FRANKINCENSE, lightSource: RESIN_AIR }, 1), 'resin', 'still-life'),

  stillLife(stage(213, 'linen-light-fold', 'Linen Light Fold', 'material', 'field', 60,
    ['Drape', 'Pleat scale', 'Hem sheen', 'Weave'], ['prayer', 'linen', 'fabric', 'cloth'], { source: LINEN_FOLD }, 1), 'flax', 'textile'),

  stillLife(stage(214, 'vesper-ember-rise', 'Vesper Ember Rise', 'haze', 'field', 40,
    ['Ember size', 'Crosswind', 'Trailing ash', 'Twilight depth'], ['vespers', 'ember', 'prayer', 'lake', 'fire', 'dusk', 'sparks'],
    { source: AFTER_VESPERS, lightSource: VESPER_AIR }, 1), 'campbank', 'landscape'),

  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 215),
  stage(216, 'broadcast-silk-ribbons', 'Broadcast Silk Ribbons', 'current', 'horizon', 48,
    ['Ribbon span', 'Silk width', 'Curl', 'Foil edge'], ['broadcast', 'welcome', 'silk'], { source: BROADCAST_SILK }, 1),

  stage(217, 'editorial-arch-frames', 'Editorial Arch Frames', 'form', 'columns', 58,
    ['Arch span', 'Frame spacing', 'Reveal depth', 'Rim travel'], ['broadcast', 'architecture', 'arch'], { source: ARCH_FRAMES }, 1),

  stage(218, 'minimal-glass-slats', 'Minimal Glass Slats', 'pane', 'columns', 48,
    ['Slat width', 'Refraction', 'Band angle', 'Frost'], ['broadcast', 'glass', 'louver'], { source: GLASS_SLATS, lightSource: STUDIO_LIGHT }, 1),

  stage(219, 'sculpted-contour-waves', 'Sculpted Contour Waves', 'material', 'field', 58,
    ['Strata spacing', 'Relief', 'Contour weight', 'Stratum shadow'], ['broadcast', 'contour', 'acoustic'], { source: SCULPTED_WAVES }, 1),

  stage(220, 'obsidian-prism-bevel', 'Obsidian Prism Bevel', 'material', 'field', 34,
    ['Plane scale', 'Cut angle', 'Bevel width', 'Edge polish'], ['broadcast', 'obsidian', 'prism', 'pattern'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      // Staggered cut glass. Two families of oblique cuts share one
      // moving softbox, with the reflection offset by each facet normal.
      vec2 p = msTurn(0.18+0.95*u_p.y)*uv;
      vec2 q = vec2(p.x+0.39*p.y, p.y-0.15*p.x)/(0.18+0.34*u_p.x)*(0.83+0.53*c);
      q += 0.045*u_seed.xy;
      q.y += 0.5*floor(q.x);
      vec2 cell = floor(q);
      vec2 f = fract(q);
      vec2 tilt = hash22(cell+u_seed.zw)-0.5;
      float angle = 2.6*p.x-1.4*p.y+0.72*tilt.x+0.43*tilt.y+0.65*sin(t+u_seed.x);
      float softbox = msBell((angle-0.85)/0.74)+0.51*msBell((angle+1.6)/0.58);
      float width = 0.016+0.13*u_p.z;
      float edge = msLine(f.x,width)+0.36*msLine(1.0-f.y,width);
      float polish = (0.15+u_p.w)*msLine(f.x-0.26*width,0.009);
      float falloff = 0.42+0.58*f.x*f.y;
      return vec3(0.022+0.068*falloff+0.042*tilt.x,
        (0.21*softbox+0.04*edge)*falloff,
        (edge*0.20+polish*0.43)*(0.08+softbox));
    }`, 1, 2),
]);
