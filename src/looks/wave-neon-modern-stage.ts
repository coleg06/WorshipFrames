// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { stillLife } from './still-life.js';
import { LOUVERS } from './louver-set.js';
import { CONTOURS } from './contours.js';
import { VELVET } from './silk.js';
import { RIBBONS } from './organdy.js';
import { HOUSE_AIR } from './house-lights.js';
import { ARENA_HAZE } from './concert.js';
import { LED_CURTAINS, PRISM_CORRIDOR } from './stage-depth.js';
import { DAWN, DAWN_BANKS } from './clouds.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

type ParamDef = readonly [
  key: string,
  label: string,
  min: number,
  max: number,
  def: number,
  primary: boolean,
];

function neonLook(
  id: number,
  slug: string,
  name: string,
  family: LookManifest['family'],
  composition: LookManifest['composition'],
  defaultPaletteId: number,
  tags: readonly string[],
  channels: LookManifest['channels'],
  nativeRate: number,
  nativeOsc: number,
  nativeWinding: number,
  params: readonly [ParamDef, ParamDef, ParamDef, ParamDef],
  body: string,
  version: number,
  lightSource?: string,
): LookManifest {
  return {
    id,
    slug,
    name,
    family,
    version,
    composition,
    channels,
    nativeRate,
    nativeWinding,
    nativeOsc,
    breatheThreshold: channels.includes('E') ? 0.25 : 0,
    boilThreshold: channels.includes('E') ? 3.5 : 0,
    bitrateBoost: family === 'haze' || tags.includes('gradient') ? 1.2 : 1.1,
    defaultPaletteId,
    defaultFinishId: 0,
    params: params.map(([key, label, min, max, def, primary]) =>
      param(key, label, min, max, def, primary),
    ),
    ...(lightSource && { lightSource }),
    fragmentSource: body,
    provenance: BEAM_SHADER_PROVENANCE,
    tags,
    tier: 'supporter',
  };
}

export const WAVE_NEON_MODERN_STAGE: readonly LookManifest[] = Object.freeze([
  stillLife(neonLook(
    329,
    'arena-haze-sweep',
    'Arena Haze Sweep',
    'haze',
    'columns',
    61,
    ['haze', 'stage', 'kinetic', 'bold'],
    ['E', 'O'],
    0.18,
    1,
    0,
    [
      ['sweep', 'Sweep arc', 0.14, 0.72, 0.42, true],
      ['beamWidth', 'Beam spread', 0.025, 0.14, 0.068, true],
      ['hazeDensity', 'Haze thickness', 0.0, 1.0, 0.68, true],
      ['washGlow', 'Ambient wash', 0.15, 1.0, 0.62, false],
    ],
    ARENA_HAZE, 4, HOUSE_AIR,
  ), 'tiered', 'stage'),

  stillLife(neonLook(
    330,
    'kinetic-glass-louvers',
    'Kinetic Glass Louvers',
    'pane',
    'columns',
    63,
    ['pane', 'stage', 'modern', 'architectural'],
    ['E', 'O'],
    0.14,
    4,
    0,
    [
      ['bladeCount', 'Louver count', 6.0, 22.0, 12.0, true],
      ['tiltWave', 'Rotation wave', 0.15, 1.0, 0.70, true],
      ['refraction', 'Glass refraction', 0.1, 1.0, 0.74, false],
      ['edgeSheen', 'Bevel specular', 0.05, 1.0, 0.76, false],
    ],
    LOUVERS, 2,
  ), 'stillroom', 'stage'),

  stillLife(neonLook(
    331,
    'luminous-ribbon-horizon',
    'Luminous Ribbon Horizon',
    'current',
    'horizon',
    72,
    ['current', 'gradient', 'bold', 'stage'],
    ['E', 'O'],
    0.15,
    4,
    0,
    [
      ['flowHeight', 'Ribbon sweep', 0.14, 0.52, 0.32, true],
      ['ribbonWidth', 'Silk breadth', 0.06, 0.26, 0.14, true],
      ['twist', 'Silk twist', 0.1, 1.0, 0.68, false],
      ['horizonGlow', 'Bed radiance', 0.15, 1.0, 0.68, false],
    ],
    RIBBONS, 2,
  ), 'organdy', 'textile'),

  neonLook(
    332,
    'velvet-topography',
    'Velvet Topography',
    'material',
    'field',
    62,
    ['material', 'modern', 'worship', 'gradient'],
    ['E', 'O'],
    0.16,
    4,
    0,
    [
      ['relief', 'Terrain relief', 0.35, 1.45, 0.92, true],
      ['foldScale', 'Fold scale', 1.8, 4.6, 3.10, true],
      ['sheen', 'Velvet sheen', 0.15, 1.0, 0.80, false],
      ['lightSplit', 'Key light angle', 0.0, 3.14159, 0.72, false],
    ],
    VELVET, 4,
  ),

  neonLook(
    333,
    'chromatic-contour-drift',
    'Chromatic Contour Drift',
    'form',
    'field',
    102,
    ['form', 'bold', 'modern', 'gradient'],
    ['E', 'O'],
    0.16,
    4,
    0,
    [
      ['contourDensity', 'Contour count', 4.0, 14.0, 8.0, true],
      ['warpFlow', 'Mesh drift', 0.2, 1.0, 0.64, true],
      ['lineGlow', 'Line luminance', 0.2, 1.0, 0.82, false],
      ['meshRichness', 'Gradient depth', 0.25, 1.0, 0.80, false],
    ],
    CONTOURS, 4,
  ),

  stillLife(neonLook(
    334,
    'prism-mist-corridor',
    'Prism Mist Corridor',
    'form',
    'field',
    68,
    ['form', 'stage', 'kinetic', 'bold'],
    ['E', 'O'],
    0.15,
    1,
    0,
    [
      ['portalDepth', 'Corridor depth', 2.4, 4.8, 3.6, true],
      ['mistSoftness', 'Haze thickness', 0.2, 1.0, 0.54, true],
      ['prismSpread', 'Chromatic halo', 0.15, 1.0, 0.72, false],
      ['sway', 'Camera drift', 0.0, 0.28, 0.11, false],
    ],
    PRISM_CORRIDOR, 4,
  ), 'backline', 'stage'),

  neonLook(
    335,
    'harmonic-led-curtains',
    'Harmonic LED Curtains',
    'pane',
    'columns',
    90,
    ['pane', 'stage', 'youth', 'kinetic'],
    ['E', 'O'],
    0.15,
    1,
    0,
    [
      ['curtainColumns', 'Column cadence', 7.0, 22.0, 14.0, true],
      ['waveHarmonics', 'Wave interference', 0.2, 1.0, 0.70, true],
      ['hazeBleed', 'Curtain bloom', 0.15, 1.0, 0.64, false],
      ['crestGlow', 'Crest brilliance', 0.15, 1.0, 0.78, false],
    ],
    LED_CURTAINS, 4,
  ),

  stillLife(neonLook(
    336,
    'sanctuary-dawn-horizon',
    'Sanctuary Dawn Horizon',
    'haze',
    'horizon',
    75,
    ['haze', 'easter', 'dawn', 'gradient'],
    ['E', 'O'],
    0.16,
    1,
    0,
    [
      ['horizonLevel', 'Dawn horizon', -0.48, 0.14, -0.22, true],
      ['mistLayers', 'Mist billows', 0.15, 1.0, 0.72, true],
      ['dawnRays', 'Light shafts', 0.05, 1.0, 0.74, false],
      ['warmGlow', 'Golden radiance', 0.2, 1.0, 0.78, false],
    ],
    DAWN, 4, DAWN_BANKS,
  ), 'parish', 'landscape'),
]);
