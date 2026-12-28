// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';
import { SILK, SWELLS } from './bias.js';
import { stillLife } from './still-life.js';
import { UNDERTOW, UNDERTOW_FIELD } from './backwash.js';

export const CURRENT_LOOKS: readonly LookManifest[] = [
  stillLife({
    id: 4,
    slug: 'silk',
    name: 'Silk',
    family: 'current',
    version: 3,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.13,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.15,
    defaultPaletteId: 11,
    defaultFinishId: 0,
    params: [
      param('foldScale', 'Fold scale', 0.6, 1.6, 1.0, true),
      param('sheen', 'Sheen', 0, 1, 0.6, true),
      param('depth', 'Fold depth', 0.2, 0.9, 0.5, false),
      param('lightAngle', 'Light angle', 0.6, 2.6, 1.9, false, { unit: 'rad' }),
    ],
    fragmentSource: SILK, lightSource: SWELLS,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['fabric', 'warm', 'sheen', 'quiet', 'satin', 'drape'],
  }, 'charmeuse', 'textile'),
  stillLife({
    id: 5,
    slug: 'undertow',
    name: 'Undertow',
    family: 'current',
    version: 3,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.12,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.15,
    defaultPaletteId: 9,
    defaultFinishId: 0,
    params: [
      param('depth', 'Depth', 0, 1, 0.5, true),
      param('swirl', 'Swirl', 0.4, 1.5, 1.0, true),
      param('scale', 'Scale', 0.7, 1.5, 1.0, false),
    ],
    fragmentSource: UNDERTOW, lightSource: UNDERTOW_FIELD,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['water', 'baptism', 'deep', 'cool', 'ocean', 'underwater', 'shafts'],
  }, 'pelagic', 'water'),
];
