// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { stillLife } from './still-life.js';
import { CLOUD_GRADIENT, MARBLING, MARBLE_FIELD } from './marbling.js';
import { SATIN } from './bias-cut.js';
import { CANOPY } from './suspended-silk.js';
import { HEARTHSIDE } from './aperture.js';
import { BOREAL_FIELD, BOREAL_VEIL } from './polar.js';
import { REEF, REEF_WAVES } from './reef.js';
import { CLOUD_SEA, CLOUD_BANKS } from './clouds.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

type Control = readonly [key: string, label: string, min: number, max: number, initial: number];
type Controls = readonly [Control, Control, Control, Control];

function fluidLook(
  id: number,
  slug: string,
  name: string,
  family: 'haze' | 'current',
  composition: LookManifest['composition'],
  defaultPaletteId: number,
  tags: readonly string[],
  nativeRate: number,
  controls: Controls,
  shader: string,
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
    channels: ['W', 'E'],
    nativeRate,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.05,
    boilThreshold: 3.2,
    bitrateBoost: 1.25,
    defaultPaletteId,
    defaultFinishId: 0,
    params: controls.map(([key, label, min, max, initial], i) =>
      param(key, label, min, max, initial, i < 2),
    ),
    ...(lightSource && { lightSource }),
    fragmentSource: shader,
    provenance: BEAM_SHADER_PROVENANCE,
    tags,
    tier: 'supporter',
  };
}

export const WAVE_NEON_FLUID_SILK: readonly LookManifest[] = Object.freeze([
  fluidLook(
    321,
    'velvet-cloud-gradient',
    'Velvet Cloud Gradient',
    'haze',
    'field',
    61,
    ['haze', 'gradient', 'worship', 'modern', 'multicolor'],
    0.24,
    [
      ['softness', 'Cloud softness', 0.58, 1.38, 0.96],
      ['drift', 'Drift sweep', 0.08, 0.48, 0.28],
      ['billow', 'Organic billow', 0.06, 0.52, 0.26],
      ['glow', 'Color depth', 0.55, 1.45, 1.05],
    ],
    CLOUD_GRADIENT, 3,
  ),
  fluidLook(
    322,
    'macro-alcohol-ink',
    'Macro Alcohol Ink',
    'current',
    'field',
    95,
    ['current', 'fluid', 'gradient', 'bold', 'multicolor'],
    0.26,
    [
      ['swirl', 'Ink curl', 0.16, 0.92, 0.54],
      ['veins', 'Gold veins', 0.0, 1.4, 0.92],
      ['scale', 'Bloom scale', 0.65, 1.75, 1.08],
      ['richness', 'Pigment depth', 0.55, 1.4, 1.05],
    ],
    MARBLING, 3, MARBLE_FIELD,
  ),
  stillLife(fluidLook(
    323,
    'liquid-silk-canopy',
    'Liquid Silk Canopy',
    'current',
    'field',
    62,
    ['current', 'silk', 'gradient', 'worship', 'multicolor'],
    0.24,
    [
      ['folds', 'Silk folds', 1.4, 4.2, 2.45],
      ['billow', 'Wind billow', 0.1, 0.64, 0.36],
      ['sheen', 'Backlight sheen', 0.3, 1.4, 0.95],
      ['softness', 'Optical blur', 0.45, 1.3, 0.88],
    ],
    CANOPY, 2,
  ), 'charmeuse', 'textile'),
  stillLife(fluidLook(
    324,
    'boreal-curtain-veil',
    'Boreal Curtain Veil',
    'haze',
    'horizon',
    68,
    ['haze', 'aurora', 'nature', 'gradient', 'multicolor', 'northern-lights', 'ice', 'cave'],
    0.25,
    [
      ['height', 'Curtain height', 0.38, 1.15, 0.76],
      ['ripple', 'Curtain ripple', 0.1, 0.58, 0.34],
      ['shimmer', 'Ray shimmer', 0.28, 1.3, 0.88],
      ['veil', 'Sky luminance', 0.55, 1.35, 1.0],
    ],
    BOREAL_VEIL, 2, BOREAL_FIELD,
  ), 'fissure', 'landscape'),
  stillLife(fluidLook(
    325,
    'twilight-cloud-sea',
    'Twilight Cloud Sea',
    'haze',
    'horizon',
    3,
    ['haze', 'sky', 'gradient', 'worship', 'multicolor'],
    0.24,
    [
      ['horizon', 'Horizon glow', -0.45, 0.35, -0.1],
      ['billow', 'Cloud billow', 0.15, 0.72, 0.44],
      ['warmth', 'Sky warmth', 0.35, 1.45, 0.98],
      ['mist', 'Atmospheric mist', 0.4, 1.3, 0.88],
    ],
    CLOUD_SEA, 5, CLOUD_BANKS,
  ), 'stratus', 'landscape'),
  stillLife(fluidLook(
    326,
    'sunlit-reef-drift',
    'Sunlit Reef Drift',
    'current',
    'columns',
    55,
    ['current', 'water', 'nature', 'haze', 'multicolor'],
    0.26,
    [
      ['rays', 'Light curtains', 0.25, 1.4, 0.96],
      ['current', 'Water current', 0.1, 0.65, 0.36],
      ['caustics', 'Caustic shimmer', 0.15, 1.2, 0.82],
      ['coral', 'Shelf highlights', 0.2, 1.35, 0.92],
    ],
    REEF, 4, REEF_WAVES,
  ), 'reef', 'landscape'),
  stillLife(fluidLook(
    327,
    'hearthside-christmas-bokeh',
    'Hearthside Christmas Bokeh',
    'haze',
    'field',
    99,
    ['haze', 'christmas', 'glitter', 'festive', 'multicolor'],
    0.22,
    [
      ['bokehSize', 'Lens bokeh size', 0.6, 1.55, 1.05],
      ['glow', 'Fairy light glow', 0.35, 1.45, 1.02],
      ['drift', 'Firelight flicker', 0.06, 0.38, 0.2],
      ['warmth', 'Velvet backdrop', 0.45, 1.4, 0.98],
    ],
    HEARTHSIDE, 3,
  ), 'garland', 'still-life'),
  stillLife(fluidLook(
    328,
    'satin-prism-swell',
    'Satin Prism Swell',
    'current',
    'field',
    63,
    ['current', 'gradient', 'stage', 'modern', 'multicolor'],
    0.24,
    [
      ['spread', 'Swell width', 0.55, 1.45, 0.96],
      ['sweep', 'Prism sweep', 0.12, 0.6, 0.34],
      ['angle', 'Diagonal tilt', -0.85, 0.85, 0.42],
      ['sheen', 'Satin sheen', 0.35, 1.4, 1.0],
    ],
    SATIN, 2,
  ), 'changeant', 'textile'),
]);
