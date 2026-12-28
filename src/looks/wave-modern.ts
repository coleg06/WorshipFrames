// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { MARQUETRY, SOUNDINGS } from './marquetry.js';
import { BRONZE } from './satin.js';
import { CONCERTINA } from './concertina.js';
import { ORGANZA } from './organza.js';
import { PORTIERE } from './pile.js';
import { stillLife } from './still-life.js';
import { CLOISTER, WINDOW_AIR } from './architecture.js';
import { BADLANDS, BADLANDS_AIR } from './badlands.js';
import { FILAMENTS, HANGING_HAZE } from './filaments.js';
import { WINDOW_RAIN } from './window-rain.js';
import { GRAZING_LIGHT } from './regolith.js';
import { LIGHT_BARS } from './gantry.js';
import { HOUSE_AIR } from './house-lights.js';
import { CABINET_LIGHT, POLISHED } from './polished.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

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
  stillLife({
    id: 26, slug: 'light-bars', name: 'Kinetic Lightbars', family: 'form',
    version: 3, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 128, defaultFinishId: 0,
    params: [
      param('pitch', 'Bar spacing', 0.08, 0.3, 0.16, true),
      param('width', 'Bar width', 0.12, 0.4, 0.24, true),
      param('glow', 'Stage glow', 0, 1, 0.45, false),
    ],
    lightSource: HOUSE_AIR, fragmentSource: LIGHT_BARS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['praise', 'kinetic', 'led', 'modern'],
  }, 'soundstage', 'stage'),
  stillLife({
    id: 27, slug: 'contour-lines', name: 'Topographic Drift', family: 'material',
    version: 3, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.045, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.5, bitrateBoost: 1.15,
    defaultPaletteId: 126, defaultFinishId: 0,
    params: [
      param('scale', 'Terrain scale', 0.6, 2.2, 1.2, true),
      param('bands', 'Contour count', 5, 14, 9, true),
      param('lineWidth', 'Line width', 3, 8, 4, false, { unit: 'px' }),
      param('contrast', 'Contour contrast', 0.04, 0.25, 0.18, false),
    ],
    fragmentSource: MARQUETRY, lightSource: SOUNDINGS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['topographic', 'architectural', 'sermon', 'quiet', 'paper', 'foil', 'contour'],
  }, 'hanji', 'texture'),
  stillLife({
    id: 28, slug: 'brushed-bronze', name: 'Brushed Metal', family: 'material',
    version: 3, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 27, defaultFinishId: 0,
    params: [
      param('pitch', 'Brush pitch', 8, 20, 11, false, { unit: 'px at 1080p' }),
      param('keyWidth', 'Key light width', 0.35, 1.2, 0.7, true),
      param('satin', 'Satin relief', 0, 1, 0.6, true),
    ],
    fragmentSource: BRONZE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['metal', 'satin', 'modern', 'warm', 'bronze', 'brushed', 'alloy'],
  }, 'sateen', 'texture'),
  stillLife({
    id: 29, slug: 'folded-paper', name: 'Paper Folds', family: 'material',
    version: 3, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 33, defaultFinishId: 0,
    params: [
      param('pitch', 'Pleat width', 0.16, 0.55, 0.3, true),
      param('relief', 'Fold depth', 0.3, 1.6, 0.9, true),
      param('swing', 'Light travel', 0.1, 0.7, 0.4, false),
    ],
    fragmentSource: CONCERTINA, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['folded', 'fan', 'handmade', 'paper', 'architectural', 'acoustic', 'sermon'],
  }, 'deckle', 'texture'),
  stillLife({
    id: 30, slug: 'spectral-curtain', name: 'Velvet Curtain', family: 'current',
    version: 3, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.035, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 29, defaultFinishId: 0,
    params: [
      param('pitch', 'Curtain folds', 0.18, 0.6, 0.32, true),
      param('billow', 'Billow', 0.1, 0.9, 0.4, true),
      param('light', 'Velvet light', 0.4, 1, 0.8, false),
    ],
    fragmentSource: PORTIERE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['curtain', 'fabric', 'velvet', 'sanctuary', 'worship', 'evening'],
  }, 'mohair', 'textile'),
  stillLife({
    id: 31, slug: 'aurora-ribbon', name: 'Soft Ribbon', family: 'current',
    version: 3, composition: 'horizon', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 124, defaultFinishId: 0,
    params: [
      param('width', 'Silk width', 0.018, 0.07, 0.035, true),
      param('light', 'Ribbon light', 0.3, 1, 0.7, true),
      param('placement', 'Upper third', 0, 1, 0, false, { integer: true }),
    ],
    fragmentSource: ORGANZA, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['silk', 'ribbon', 'prayer', 'calm', 'organza'],
  }, 'plisse', 'textile'),
  stillLife({
    id: 32, slug: 'eclipse-rim', name: 'Soft Rim', family: 'form',
    version: 3, composition: 'field', channels: ['W'],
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
  stillLife({
    id: 34, slug: 'prism-flutes', name: 'Beveled Glass', family: 'pane',
    version: 3, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('pitch', 'Panel width', 0.12, 0.4, 0.24, true),
      param('refraction', 'Glass depth', 0.2, 1.5, 0.8, true),
      param('sheen', 'Bevel sheen', 0, 1, 0.5, false),
    ],
    lightSource: CABINET_LIGHT, fragmentSource: POLISHED, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'beveled', 'architectural', 'modern'],
  }, 'dichroism', 'glass'),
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
