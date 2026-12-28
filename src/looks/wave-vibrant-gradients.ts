// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { NEON_HORIZON as neonHorizon } from './neon-horizon.js';
import { EVENTIDE as twilightDrift } from './eventide.js';
import { DIVIDED_WASH as splitWash } from './divided-wash.js';
import { OPAL_SWEEP as opalineMist, OPAL_CLOUD } from './opal-sweep.js';
import { PERIMETER as dualPerimeter } from './perimeter.js';
import { CAUSTIC_HALO as arcHalo } from './caustic-halo.js';
import { REEDED_LIGHT as edgeWash } from './reeded-light.js';
import { stillLife } from './still-life.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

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

type Control = readonly [key: string, label: string, min: number, max: number, initial: number];
type Controls = readonly [Control, Control, Control];

function gradient(
  id: number, version: number, slug: string, name: string, family: 'current' | 'haze',
  composition: LookManifest['composition'], defaultPaletteId: number,
  tags: string[], shader: string, controls: Controls, lightSource?: string,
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
    fragmentSource: shader, ...(lightSource ? { lightSource } : {}), provenance: BEAM_SHADER_PROVENANCE,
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
  gradient(158, 3, 'neon-horizon-bleed', 'Neon Horizon Bleed', 'haze', 'horizon', 58,
    ['neon', 'indigo', 'amber', 'horizon', 'glass', 'refraction'], neonHorizon, [
      ['horizon','Horizon height',-0.78,0.78,-0.52], ['bleed','Light bleed',0.06,0.25,0.16],
      ['bow','Horizon bow',0.02,0.16,0.085],
    ]),
  gradient(159, 3, 'velvet-corner-glows', 'Velvet Corner Glows', 'haze', 'field', 42,
    ['velvet', 'coral', 'warm'], velvetCorners, [
      ['reach','Wash reach',0.30,0.84,0.49], ['height','Wash height',0.25,0.70,0.42],
      ['breath','Breath depth',0.04,0.24,0.17],
    ]),
  stillLife(gradient(160, 3, 'chromatic-ribbon-fold', 'Chromatic Ribbon Fold', 'current', 'horizon', 48,
    ['bright', 'ribbon', 'prism'], chromaticRibbon, [
      ['width','Ribbon width',0.07,0.23,0.112], ['spacing','Fold spacing',0.09,0.33,0.21],
      ['sweep','Curtain sweep',0.12,0.45,0.33],
    ]), 'dichroism', 'foil'),
  stillLife(gradient(161, 2, 'twilight-gradient-drift', 'Twilight Gradient Drift', 'haze', 'horizon', 58,
    ['twilight', 'indigo', 'atmospheric', 'ridge', 'mountains', 'mist'], twilightDrift, [
      ['height','Strata height',-0.93,-0.47,-0.80], ['depth','Haze depth',0.11,0.31,0.17],
      ['incline','Strata incline',-0.30,0.30,0.17],
    ]), 'eventide', 'landscape'),
  gradient(162, 3, 'iridescent-curtain', 'Iridescent Curtain', 'current', 'columns', 37,
    ['cobalt', 'iridescent', 'veil'], iridescentCurtain, [
      ['opening','Curtain opening',0.46,1.02,0.83], ['sway','Veil sway',0.06,0.32,0.21],
      ['veil','Veil width',0.08,0.25,0.15],
    ]),
  gradient(163, 3, 'stage-wash-split', 'Stage Wash Split', 'haze', 'field', 58,
    ['dramatic', 'indigo', 'amber', 'profile', 'stage', 'lighting'], splitWash, [
      ['tilt','Split diagonal',0.28,1.20,0.74], ['split','Gel separation',0.22,0.81,0.57],
      ['spread','Beam spread',0.22,0.62,0.43],
    ]),
  gradient(164, 3, 'aurora-silk-fold', 'Aurora Silk Fold', 'current', 'field', 53,
    ['aurora', 'orchid', 'silk'], auroraSilk, [
      ['bend','Arc curvature',0.18,0.95,0.63], ['sweep','Crest sweep',0.10,0.44,0.30],
      ['skirt','Silk skirt',0.08,0.27,0.15],
    ]),
  gradient(165, 3, 'opaline-mist-sweep', 'Opaline Mist Sweep', 'haze', 'field', 53,
    ['opal', 'orchid', 'cloud', 'ink', 'smoke', 'pearl'], opalineMist, [
      ['body','Cloud depth',0.11,0.31,0.21], ['billow','Billow height',0.06,0.28,0.19],
      ['drift','Mist travel',0.08,0.40,0.27],
    ], OPAL_CLOUD),
  gradient(166, 3, 'dual-color-perimeter', 'Dual-Color Perimeter', 'haze', 'field', 58,
    ['framing', 'amber', 'indigo', 'crystal', 'bevel'], dualPerimeter, [
      ['edge','Frame depth',0.045,0.16,0.108], ['lean','Color diagonal',-0.9,1.1,0.53],
      ['glint','Corner lights',0.13,0.85,0.58],
    ]),
  gradient(167, 3, 'gradient-arc-halo', 'Gradient Arc Halo', 'current', 'field', 48,
    ['halo', 'radiant', 'gold', 'optics', 'prismatic'], arcHalo, [
      ['radius','Halo radius',0.62,1.38,0.97], ['width','Halo width',0.045,0.20,0.12],
      ['offset','Halo offset',-0.64,0.64,-0.26],
    ]),
  gradient(168, 3, 'liquid-opal-pool', 'Liquid Opal Pool', 'current', 'field', 46,
    ['liquid', 'opal', 'violet'], liquidPool, [
      ['depth','Pool depth',0.12,0.29,0.20], ['curl','Swirl angle',0.25,2.30,1.54],
      ['ripples','Ripple strength',0.04,0.50,0.29],
    ]),
  gradient(169, 3, 'luminous-edge-wash', 'Luminous Edge Wash', 'haze', 'horizon', 58,
    ['luminous', 'edge', 'amber', 'prism', 'diffuser'], edgeWash, [
      ['top','Upper throw',0.075,0.34,0.22], ['bottom','Lower throw',0.075,0.34,0.19],
      ['pulse','Traveling pulse',0.16,0.90,0.65],
    ]),
  stillLife(gradient(170, 3, 'prism-satin-wave', 'Prism Satin Wave', 'current', 'field', 48,
    ['satin', 'prism', 'celebration'], satinWave, [
      ['bias','Satin diagonal',0.26,1.05,0.67], ['wave','Wave height',0.08,0.39,0.26],
      ['width','Peak width',0.09,0.26,0.17],
    ]), 'sateen', 'textile'),
]);
