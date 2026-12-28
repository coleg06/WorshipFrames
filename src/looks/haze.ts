// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';
import { MIST_BANKS, VESPERS } from './campanile.js';
import { DAYBREAK_WATER, MORNING_AIR } from './morning-tide.js';
import { WATCH_LIGHT } from './watchlight.js';
import { stillLife } from './still-life.js';

export const HAZE_LOOKS: readonly LookManifest[] = [
  stillLife({
    id: 1,
    slug: 'lantern',
    name: 'Lantern',
    family: 'haze',
    version: 3,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.16,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.35,
    boilThreshold: 2.0,
    bitrateBoost: 1.2,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('warmth', 'Warmth of air', 0, 1, 0.55, true),
      param('poolHeight', 'Pool height', -0.5, -0.1, -0.34, true),
      param('density', 'Haze density', 0, 1, 0.5, false),
      param('spread', 'Pool spread', 0.3, 0.6, 0.4, false),
    ],
    fragmentSource: WATCH_LIGHT,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['warm', 'christmas', 'quiet', 'light-pools', 'lyric-friendly', 'lantern', 'brass'],
  }, 'watchlight'),
  stillLife({
    id: 2,
    slug: 'vesper-veil',
    name: 'Vesper Veil',
    family: 'haze',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.14,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.35,
    boilThreshold: 2.0,
    bitrateBoost: 1.2,
    defaultPaletteId: 3,
    defaultFinishId: 0,
    params: [
      param('veilHeight', 'Veil height', -0.38, 0.12, -0.16, true),
      param('softness', 'Softness', 0.6, 2.0, 1.0, true),
      param('undulation', 'Undulation', 0, 1, 0.6, false),
      param('glow', 'Sky glow', 0, 1, 0.5, false),
    ],
    fragmentSource: VESPERS, lightSource: MIST_BANKS,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['evening', 'horizon', 'ultrawide', 'dusk', 'chapel', 'mist', 'prayer', 'vespers'],
  }, 'vesperbank', 'landscape'),
  stillLife({
    id: 3,
    slug: 'dawn-line',
    name: 'Dawn Line',
    family: 'haze',
    version: 3,
    composition: 'horizon',
    channels: ['E', 'O'],
    nativeRate: 0.12,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.2,
    defaultPaletteId: 5,
    defaultFinishId: 0,
    params: [
      param('horizon', 'Horizon height', -0.38, 0.1, -0.2, true),
      param('glow', 'Glow', 0.2, 1, 0.55, true),
      param('haze', 'Haze', 0, 1, 0.6, false),
      param('breath', 'Breath', 0, 0.08, 0.05, false),
    ],
    lightSource: MORNING_AIR, fragmentSource: DAYBREAK_WATER,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['easter', 'morning', 'horizon', 'ultrawide', 'sunrise', 'sea', 'water'],
  }, 'shallow', 'landscape'),
];
