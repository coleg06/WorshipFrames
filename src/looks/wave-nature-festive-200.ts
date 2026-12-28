// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { stillLife } from './still-life.js';
import { SOLAR_CROWN, SOLAR_FIELD } from './heliograph.js';
import { GALAXY, CRESCENT } from './night-watch.js';
import { DRY_AIR, METEOR_SHOWER } from './meteors.js';
import { WAVE_REBUILD_CHRISTMAS_LOOKS } from './wave-rebuild-christmas.js';
import { WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS } from './wave-rebuild-nature-mountains.js';
import { NEBULA, STAR_NURSERY } from './skies.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

function look(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number, tags: string[],
  params: LookManifest['params'], scene: string, version: number,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, params, tags, version,
    channels: ['W'], nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0, boilThreshold: 1, bitrateBoost: 1.15, defaultFinishId: 0,
    provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    fragmentSource: scene,
  };
}

export const WAVE_NATURE_FESTIVE_LOOKS: readonly LookManifest[] = Object.freeze([
  ...WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS.filter(look => look.id >= 186 && look.id <= 190),
  stillLife(look(191, 'milky-way-ribbon', 'Milky Way Ribbon', 'haze', 'field', 53,
    ['cosmic', 'nebula', 'stars'], [
      param('band', 'Galactic width', 0.045, 0.20, 0.106, true),
      param('dust', 'Dust lanes', 0.15, 1, 0.72, true),
      param('tilt', 'Ribbon tilt', -0.55, 0.55, 0.23, false),
      param('stars', 'Starfield', 0.15, 1, 0.67, false),
    ], GALAXY, 2), 'galaxy', 'landscape', 4),
  stillLife({ ...look(192, 'solar-flare-crown', 'Solar Flare Crown', 'form', 'field', 40,
    ['cosmic', 'eclipse', 'corona', 'sun'], [
      param('radius', 'Disc radius', 0.11, 0.32, 0.23, true),
      param('loops', 'Prominence height', 0.12, 0.60, 0.39, true),
      param('corona', 'Corona reach', 0.025, 0.13, 0.076, false),
      param('rim', 'Limb glow', 0.2, 1, 0.70, false),
    ], SOLAR_CROWN, 2), lightSource: SOLAR_FIELD }, 'heliograph', 'celestial'),
  stillLife({ ...look(193, 'nebula-cloud-drift', 'Nebula Cloud Drift', 'haze', 'field', 25,
    ['cosmic', 'nebula', 'clouds', 'space', 'stars'], [
      param('scale', 'Cloud scale', 1.4, 4.4, 2.6, true),
      param('light', 'Internal light', 0.25, 1, 0.75, true),
      param('cavities', 'Dust cavities', 0.1, 1, 0.58, false),
      param('depth', 'Layer spacing', 0.14, 0.80, 0.46, false),
    ], NEBULA, 3), lightSource: STAR_NURSERY }, 'pillar', 'celestial'),
  stillLife({ ...look(194, 'shooting-star-arcs', 'Shooting Star Arcs', 'current', 'field', 51,
    ['cosmic', 'meteors', 'constellation', 'savanna', 'tree'], [
      param('trail', 'Tail length', 0.20, 0.85, 0.58, true),
      param('arc', 'Arc height', 0.045, 0.24, 0.13, true),
      param('glints', 'Constellation glints', 0.12, 1, 0.62, false),
      param('heads', 'Meteor nuclei', 0.25, 1, 0.78, false),
    ], METEOR_SHOWER, 2), lightSource: DRY_AIR }, 'baobab', 'landscape'),
  stillLife(look(195, 'crescent-halo-mist', 'Crescent Halo Mist', 'haze', 'field', 55,
    ['cosmic', 'moonlight', 'cirrus'], [
      param('size', 'Moon radius', 0.05, 0.17, 0.10, true),
      param('halo', 'Halo radius', 0.17, 0.45, 0.29, true),
      param('crescent', 'Crescent width', 0.14, 0.76, 0.38, false),
      param('mist', 'Cirrus mist', 0.15, 1, 0.62, false),
    ], CRESCENT, 2), 'vesper', 'landscape', 4),
  ...WAVE_REBUILD_CHRISTMAS_LOOKS.filter(look => look.id >= 196 && look.id <= 200),
]);
