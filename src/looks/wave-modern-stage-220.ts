// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import {
  CINEMATIC_HALOS, FLARE_HORIZON,
} from './stage-light.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';
import { SCULPTED_WAVES } from './isobaths.js';
import { BROADCAST_SILK } from './grosgrain.js';
import { DIAMOND_TUNNEL } from './channels.js';
import { LASER_GRID } from './laser-stage.js';
import { PULSE_ARCS } from './pulse-track.js';
import { PRISM_GRID } from './loupe-grid.js';
import { HAZE_BEAMS } from './tour.js';
import { HOUSE_AIR } from './house-lights.js';
import { stillLife } from './still-life.js';
import { LINEN_FOLD } from './linen.js';
import { VESPER_AIR, AFTER_VESPERS } from './campbank-light.js';
import { FRANKINCENSE, RESIN_AIR } from './incense.js';
import { CANDLELIGHT } from './candle.js';
import { ARCH_FRAMES, OBSIDIAN } from './bindery.js';
import { EDGE_LEAK } from './film-leak.js';
import { FLARE_SWEEP } from './loading-bay.js';
import { GLASS_SLATS } from './flutes.js';
import { EQUALIZER } from './spectrum.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

type Controls = readonly [string, string, string, string];

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number, controls: Controls,
  tags: string[], fragment: { source: string; lightSource?: string },
  nativeWinding: number, version = 2,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, defaultFinishId: 0,
    version,
    channels: ['W'], nativeRate: 0, nativeOsc: 0, nativeWinding,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.15, tier: 'supporter',
    provenance: BEAM_SHADER_PROVENANCE, tags,
    params: controls.map((label, i) => param(label.toLowerCase().replace(/ /g, '-'), label, 0, 1, 0.5, i < 2)),
    fragmentSource: fragment.source, lightSource: fragment.lightSource,
  };
}

export const WAVE_MODERN_STAGE_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(stage(201, 'anamorphic-flare-sweep', 'Anamorphic Flare Sweep', 'pane', 'field', 116,
    ['Lens stretch', 'Sweep span', 'Ghost spacing', 'Core brilliance'], ['cinema', 'flare', 'stage'], { source: FLARE_SWEEP }, 2), 'underpass', 'stage'),

  stillLife(stage(202, 'prism-edge-leak', 'Prism Edge Leak', 'pane', 'columns', 95,
    ['Leak depth', 'Refraction', 'Fringe spread', 'Edge bloom'], ['optical', 'light-leak', 'lyrics'], { source: EDGE_LEAK }, 1), 'emulsion', 'film'),

  stillLife(stage(203, 'cinematic-halos', 'Cinematic Halos', 'pane', 'field', 58,
    ['Aperture', 'Orbit spread', 'Chromatic split', 'Defocus'], ['lens', 'bokeh', 'optical', 'dew', 'olive'], { source: CINEMATIC_HALOS }, 1), 'vesperdew', 'botanical'),

  stillLife(stage(204, 'stage-haze-beams', 'Stage Haze Beams', 'haze', 'horizon', 128,
    ['Beam angle', 'Fan width', 'Haze texture', 'Lamp intensity'], ['stage', 'moving-head', 'haze'], { source: HAZE_BEAMS, lightSource: HOUSE_AIR }, 2), 'upstage', 'stage'),

  stillLife(stage(205, 'velvet-flare-horizon', 'Velvet Flare Horizon', 'haze', 'horizon', 42,
    ['Horizon height', 'Flare length', 'Ember lift', 'Afterglow'], ['ember', 'cinema', 'horizon', 'velvet', 'theatre'], { source: FLARE_HORIZON }, 1), 'granddrape', 'stage'),

  stillLife(stage(206, 'laser-ribbon-grid', 'Laser Ribbon Grid', 'form', 'horizon', 58,
    ['Vanishing point', 'Grid pitch', 'Pulse length', 'Laser width'], ['youth', 'perspective', 'laser', 'club'], { source: LASER_GRID, lightSource: HOUSE_AIR }, 2), 'backline', 'stage'),

  stillLife(stage(207, 'neon-equalizer-wave', 'Neon Equalizer Wave', 'current', 'field', 48,
    ['Wave height', 'Harmonics', 'Trace width', 'Echo spread'], ['youth', 'frequency', 'praise'], { source: EQUALIZER, lightSource: HOUSE_AIR }, 2, 3), 'aurifer', 'light'),

  stillLife(stage(208, 'kinetic-diamond-tunnel', 'Kinetic Diamond Tunnel', 'form', 'field', 114,
    ['Tunnel scale', 'Twist', 'Bevel width', 'Depth fade'], ['youth', 'tunnel', 'diamond', 'titanium'], { source: DIAMOND_TUNNEL, lightSource: HOUSE_AIR }, 2, 3), 'hairline', 'metal'),

  stillLife(stage(209, 'pulse-arc-rings', 'Pulse Arc Rings', 'form', 'field', 42,
    ['Radial spread', 'Arc length', 'Stroke width', 'Tip light'], ['youth', 'orbit', 'arc', 'chase'], { source: PULSE_ARCS }, 2), 'trackbed', 'stage'),

  stillLife(stage(210, 'chromatic-prism-grid', 'Chromatic Prism Grid', 'pane', 'field', 48,
    ['Cell scale', 'Grid tilt', 'Wave spread', 'Facet light'], ['youth', 'prism', 'geometry', 'crystal'], { source: PRISM_GRID }, 2), 'dichroism', 'glass'),

  stillLife(stage(211, 'candlelight-halo-drift', 'Candlelight Halo Drift', 'haze', 'field', 48,
    ['Halo radius', 'Lift', 'Wick focus', 'Lantern bloom'], ['prayer', 'candlelight', 'acoustic'], { source: CANDLELIGHT }, 1), 'solace', 'still-life', 5),

  stillLife(stage(212, 'incense-ribbon-plume', 'Incense Ribbon Plume', 'current', 'columns', 58,
    ['Plume curl', 'Ribbon width', 'Separation', 'Silver lining'], ['prayer', 'smoke', 'incense', 'resin', 'bowl'],
    { source: FRANKINCENSE, lightSource: RESIN_AIR }, 1), 'resin', 'still-life'),

  stillLife(stage(213, 'linen-light-fold', 'Linen Light Fold', 'material', 'field', 60,
    ['Drape', 'Pleat scale', 'Hem sheen', 'Weave'], ['prayer', 'linen', 'fabric', 'cloth'], { source: LINEN_FOLD }, 1), 'flax', 'textile', 4),

  stillLife(stage(214, 'vesper-ember-rise', 'Vesper Ember Rise', 'haze', 'field', 40,
    ['Ember size', 'Crosswind', 'Trailing ash', 'Twilight depth'], ['vespers', 'ember', 'prayer', 'lake', 'fire', 'dusk', 'sparks'],
    { source: AFTER_VESPERS, lightSource: VESPER_AIR }, 1), 'campbank', 'landscape'),

  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 215),
  stillLife(stage(216, 'broadcast-silk-ribbons', 'Broadcast Silk Ribbons', 'current', 'horizon', 48,
    ['Ribbon span', 'Silk width', 'Curl', 'Foil edge'], ['broadcast', 'welcome', 'silk'], { source: BROADCAST_SILK }, 1), 'grosgrain', 'textile'),

  stillLife(stage(217, 'editorial-arch-frames', 'Editorial Arch Frames', 'form', 'columns', 116,
    ['Arch span', 'Frame spacing', 'Reveal depth', 'Rim travel'], ['broadcast', 'architecture', 'arch'], { source: ARCH_FRAMES }, 1), 'vellum', 'paper'),

  stillLife(stage(218, 'minimal-glass-slats', 'Minimal Glass Slats', 'pane', 'columns', 123,
    ['Slat width', 'Refraction', 'Band angle', 'Frost'], ['broadcast', 'glass', 'louver'], { source: GLASS_SLATS }, 1, 3), 'dichroism', 'glass'),

  stillLife(stage(219, 'sculpted-contour-waves', 'Sculpted Contour Waves', 'material', 'field', 58,
    ['Strata spacing', 'Relief', 'Contour weight', 'Stratum shadow'], ['broadcast', 'contour', 'acoustic'], { source: SCULPTED_WAVES }, 1), 'vellum', 'paper'),

  stillLife(stage(220, 'obsidian-prism-bevel', 'Obsidian Prism Bevel', 'material', 'field', 127,
    ['Plane scale', 'Cut angle', 'Bevel width', 'Edge polish'], ['broadcast', 'obsidian', 'prism', 'pattern'], { source: OBSIDIAN }, 1), 'volcanic', 'stone'),
]);
