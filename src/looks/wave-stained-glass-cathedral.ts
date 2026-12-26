// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { MATERIAL_PROVENANCE, param } from './shared.js';
import { AMBER_APSE_RAYS, APSE_AIR } from './alabaster.js';
import { SANCTUARY_OCULUS, OCULUS_AIR } from './rotunda.js';
import { DIAMOND_QUARRY_GLASS } from './flint.js';
import { CATHEDRAL_KALEIDOSCOPE } from './kaleidoscope.js';
import { WAVE_REBUILD_STAINED_GLASS_LOOKS } from './wave-rebuild-stained-glass.js';

type WaveSpec = Pick<LookManifest, 'id' | 'slug' | 'name' | 'family' | 'channels'
  | 'nativeRate' | 'nativeWinding' | 'nativeOsc' | 'defaultPaletteId' | 'params'> & {
  readonly material: string;
  readonly source: string;
  readonly lightSource?: string;
  readonly tags: readonly string[];
};

function glassLook(spec: WaveSpec): LookManifest {
  return Object.freeze({
    id: spec.id,
    slug: spec.slug,
    name: spec.name,
    family: spec.family,
    version: 3,
    composition: 'field',
    channels: spec.channels,
    nativeRate: spec.nativeRate,
    nativeWinding: spec.nativeWinding,
    nativeOsc: spec.nativeOsc,
    breatheThreshold: 0.15,
    boilThreshold: 2.2,
    bitrateBoost: 1.15,
    defaultPaletteId: spec.defaultPaletteId,
    defaultFinishId: 0,
    tier: 'supporter',
    params: spec.params,
    material: spec.material,
    fragmentSource: spec.source,
    ...(spec.lightSource ? { lightSource: spec.lightSource } : {}),
    provenance: MATERIAL_PROVENANCE,
    tags: ['stained-glass', 'cathedral', 'multicolor', 'sacred-light', ...spec.tags, 'photographic', 'architecture'],
  });
}

export const WAVE_STAINED_GLASS_LOOKS: readonly LookManifest[] = Object.freeze([
  ...WAVE_REBUILD_STAINED_GLASS_LOOKS.filter(look => look.id >= 141 && look.id <= 151),
  glassLook({
    id: 152, slug: 'amber-apse-rays', name: 'Amber Apse Rays', family: 'haze',
    channels: ['E', 'W', 'O'], nativeRate: 0.08, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 54,
    params: [
      param('light', 'Ray light', 0.5, 1.5, 1.0, true),
      param('softness', 'Ray softness', 0, 1, 0.5, true),
      param('glass', 'Apse glass', 0.5, 1.3, 1.0, false),
      param('columns', 'Column weight', 0.6, 1.5, 1.0, false),
    ],
    material: 'apse', source: AMBER_APSE_RAYS, lightSource: APSE_AIR, tags: ['apse', 'colonnade', 'sun-rays'],
  }),
  glassLook({
    id: 153, slug: 'diamond-quarry-glass', name: 'Diamond Quarry Glass', family: 'pane',
    channels: ['E', 'O'], nativeRate: 0.1, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 55,
    params: [
      param('light', 'Wash light', 0.5, 1.5, 1.0, true),
      param('size', 'Quarry size', 0.75, 1.35, 1.0, true),
      param('bevel', 'Bevel width', 0.3, 1.5, 1.0, false),
      param('twinkle', 'Crossing twinkle', 0, 1, 0.5, false),
    ],
    material: 'flint', source: DIAMOND_QUARRY_GLASS, tags: ['diamond-quarry', 'bevel', 'leaded'],
  }),
  glassLook({
    id: 154, slug: 'sanctuary-oculus', name: 'Sanctuary Oculus', family: 'haze',
    channels: ['E', 'W', 'O'], nativeRate: 0.08, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 38,
    params: [
      param('light', 'Beam light', 0.5, 1.5, 1.0, true),
      param('size', 'Oculus size', 0.7, 1.4, 1.0, true),
      param('spokes', 'Spoke light', 0, 1, 0.5, false),
      param('motes', 'Motes', 0, 1, 0.5, false),
    ],
    material: 'oculus', source: SANCTUARY_OCULUS, lightSource: OCULUS_AIR, tags: ['oculus', 'dome', 'concentric'],
  }),
  glassLook({
    id: 155, slug: 'cathedral-kaleidoscope', name: 'Cathedral Kaleidoscope', family: 'form',
    channels: ['W', 'O'], nativeRate: 0, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 48,
    params: [
      param('light', 'Glass light', 0.5, 1.5, 1.0, true),
      param('rings', 'Ring width', 0.75, 1.35, 1.0, true),
      param('sparkle', 'Sparkle', 0, 1, 0.5, false),
      param('vignette', 'Outer fade', 0, 1, 0.4, false),
    ],
    material: 'prismfold', source: CATHEDRAL_KALEIDOSCOPE, tags: ['kaleidoscope', 'mandala', 'symmetry'],
  }),
]);
