// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { stillLife } from './still-life.js';
import { MORNING_NAVE, WINDOW_AIR } from './architecture.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';
import { ARC_SOURCE } from './brass-arc.js';

export const FORM_LOOKS: readonly LookManifest[] = [
  stillLife({
    id: 11,
    slug: 'arc',
    name: 'Arc',
    family: 'form',
    version: 3,
    composition: 'field',
    channels: ['W', 'E'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 2,
    defaultFinishId: 0,
    params: [
      param('arcCount', 'Arc count', 3, 5, 4, true, { integer: true }),
      param('thickness', 'Thickness', 0.02, 0.08, 0.04, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('glow', 'Glow', 0, 1, 0.5, false),
    ],
    fragmentSource: ARC_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['geometry', 'architectural', 'christmas', 'ultrawide', 'brass', 'reflection'],
  }, 'planished', 'metal'),
  stillLife({
    id: 12,
    slug: 'nave',
    name: 'Nave',
    family: 'form',
    version: 2,
    composition: 'columns',
    channels: ['W'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('spacing', 'Column spacing', 0.3, 0.8, 0.5, true),
      param('sweepWidth', 'Sweep width', 0.25, 1.0, 0.5, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('backLight', 'Back light', 0, 1, 0.5, false),
    ],
    fragmentSource: MORNING_NAVE, lightSource: WINDOW_AIR,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['architectural', 'columns', 'ultrawide', 'warm'],
  }, 'abbey', 'architecture', 4),
];
