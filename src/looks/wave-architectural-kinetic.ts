// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { ODEON } from './odeon.js';
import { MIURA } from './miura.js';
import { FLYTOWER } from './house-silk.js';
import { STELAE } from './stelae.js';
import { ARC_MOBILE } from './balance.js';
import { BASIN } from './cymatic.js';
import { RANGEFINDER } from './viewfinder.js';
import { RELAY } from './relay.js';
import { PORTAL } from './portal.js';
import { HOUSE_AIR } from './house-lights.js';
import { RISERS } from './risers.js';
import { MERCURY } from './mercury.js';
import { LIGHT_STRINGS } from './strings.js';
import { CORBEL_SKY, FAN_VAULT } from './fan-vault.js';
import { HALO_BOX, LENTICULAR } from './lenticular.js';
import { stillLife } from './still-life.js';
import { CRYSTAL_CLEAVAGE } from './fluorite.js';
import { OUTRIGGER } from './outrigger.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], palette: number, control: string,
  label: string, tags: string[], body: string, lightSource?: string, version = 2,
): LookManifest {
  return {
    id, slug, name, family, version, composition, channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: palette, defaultFinishId: 0,
    params: [
      param(control, label, 0, 1, 0.5, true),
      param('light', 'Key light', 0, 1, 0.6, true),
    ],
    ...(lightSource ? { lightSource } : {}),
    fragmentSource: body,
    provenance: BEAM_SHADER_PROVENANCE, tags,
  };
}

export const WAVE_ARCHITECTURAL_KINETIC_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(stage(53, 'chevron-relay', 'Chevron Relay', 'form', 'columns', 127,
    'rake', 'Chevron rake', ['chevron', 'kinetic', 'stage'], RELAY, undefined, 3), 'hairline', 'metal'),
  stillLife(stage(54, 'processional-portal', 'Processional Portal', 'form', 'columns', 116,
    'depth', 'Hall depth', ['perspective', 'colonnade', 'architecture', 'limestone', 'vault'], PORTAL, HOUSE_AIR, 3), 'romanesque', 'architecture'),
  stillLife(stage(55, 'mercury-blades', 'Mercury Blades', 'material', 'columns', 116,
    'warp', 'Reflection bend', ['liquid', 'chrome', 'prism'], MERCURY, undefined, 3), 'loft', 'metal'),
  stillLife(stage(56, 'cymatic-basin', 'Cymatic Basin', 'form', 'field', 47,
    'resonance', 'Resonance', ['cymatics', 'resonance', 'rings', 'water', 'reflections'], BASIN), 'loft', 'water'),
  stillLife(stage(57, 'hinged-paper', 'Hinged Paper', 'material', 'field', 31,
    'fold', 'Fold relief', ['origami', 'panels', 'folds'], MIURA), 'hanji', 'paper'),
  stillLife(stage(58, 'silk-flytower', 'Silk Flytower', 'current', 'columns', 39,
    'draw', 'Curtain sweep', ['curtain', 'sweep', 'led'], FLYTOWER), 'figured', 'textile'),
  stillLife(stage(59, 'counterpoint-ribbons', 'Counterpoint Ribbons', 'current', 'horizon', 114,
    'span', 'Ribbon span', ['harmonic', 'ribbon', 'lattice', 'fiber-optic', 'light'], LIGHT_STRINGS, undefined, 3), 'lightguide', 'light'),
  stillLife(stage(60, 'fan-vault', 'Fan Vault', 'form', 'columns', 32,
    'rise', 'Vault rise', ['cathedral', 'stone', 'vault', 'church', 'gothic'], FAN_VAULT, CORBEL_SKY), 'corbel', 'architecture'),
  stillLife(stage(61, 'suspended-stelae', 'Suspended Stelae', 'form', 'columns', 38,
    'lift', 'Suspension travel', ['monolith', 'floating', 'pillars'], STELAE), 'porphyry', 'stone'),
  stillLife(stage(62, 'lenticular-gallery', 'Lenticular Gallery', 'pane', 'columns', 30,
    'lens', 'Lens curvature', ['optical', 'fluted', 'lens', 'prism', 'glass'], LENTICULAR, HALO_BOX, 3), 'causticfield', 'glass'),
  stillLife(stage(63, 'rangefinder-halos', 'Rangefinder Halos', 'form', 'field', 41,
    'aperture', 'Sweep aperture', ['radar', 'halos', 'pulse', 'iris', 'optics'], RANGEFINDER), 'retaining', 'instrument'),
  stillLife(stage(64, 'crossfade-gantry', 'Crossfade Gantry', 'haze', 'horizon', 40,
    'tilt', 'Beam tilt', ['diagonal', 'wash', 'beams', 'stage', 'fresnel'], OUTRIGGER, HOUSE_AIR), 'outrigger', 'stage'),
  stillLife(stage(65, 'contour-amphitheatre', 'Contour Amphitheatre', 'form', 'horizon', 27,
    'bowl', 'Terrace curve', ['terraces', 'contours', 'steps'], ODEON), 'odeon', 'architecture'),
  stillLife(stage(66, 'crystal-cleavage', 'Crystal Cleavage', 'pane', 'field', 48,
    'cut', 'Facet cut', ['crystal', 'facets', 'refraction'], CRYSTAL_CLEAVAGE), 'cleave', 'glass'),
  stillLife(stage(67, 'arc-mobile', 'Arc Mobile', 'form', 'field', 44,
    'opening', 'Arc opening', ['bauhaus', 'arcs', 'mobile', 'brass', 'hanging', 'sculpture'], ARC_MOBILE), 'hairline', 'metal'),
  stillLife(stage(68, 'vertical-cadence', 'Vertical Cadence', 'form', 'columns', 114,
    'throw', 'Fader travel', ['equalizer', 'vertical', 'kinetic'], RISERS, HOUSE_AIR, 3), 'dichroism', 'glass'),
]);
