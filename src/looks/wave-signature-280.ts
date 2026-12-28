// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks

import { VELVET_AURORA } from './signature-studies.js';
import { GLISSANDO, SATIN_RELIEF } from './glissando.js';
import { PRAIRIE } from './prairie.js';
import { CHEVRON_HALL } from './hammerbeam.js';
import { HOUSE_AIR } from './house-lights.js';
import { CLOCKWORK } from './sidereal-clock.js';
import { TRI_WAVE } from './triaxial.js';
import { PRISM_SPOKES } from './nautilus.js';
import { RING_BRAID } from './filigree.js';
import { COLONNADE_AIR, LIGHT_PILLARS } from './fluted.js';
import { BASILICA, BASILICA_AIR } from './basilica.js';
import { STARLIT_ALPINE } from './borealis.js';
import { LANTERN_DRIFT } from './khom.js';
import { CATHEDRAL_DAWN, VALE } from './vespers.js';
import { LAKE_WEATHER, MOONLIT_LOCH } from './lakes.js';
import { stillLife } from './still-life.js';
import { HALO_MESH, PRISM_BLOOM } from './prismatic-gradient.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';
import { WAVE_REBUILD_CHRISTMAS_LOOKS } from './wave-rebuild-christmas.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

type SignatureLook = Pick<LookManifest, 'id' | 'slug' | 'name' | 'family' | 'composition' |
  'defaultPaletteId' | 'params' | 'tags'> & { version?: number };

function look(
  spec: SignatureLook, source: Pick<LookManifest, 'fragmentSource' | 'lightSource' | 'lightProfileRows'>,
): LookManifest {
  return {
    ...spec, version: spec.version ?? 2, channels: ['O'], nativeOsc: 1, nativeRate: 0, nativeWinding: 0,
    breatheThreshold: 0, boilThreshold: 1, bitrateBoost: spec.tags.includes('gradient') ? 1.2 : 1,
    defaultFinishId: 0, provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    ...source,
  };
}

export const WAVE_SIGNATURE_280_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(look({
    id: 261, slug: 'cathedral-dawn-wash', name: 'Cathedral Dawn Wash',
    family: 'haze', composition: 'horizon', defaultPaletteId: 67,
    tags: ['haze', 'gradient', 'dawn'],
    params: [
      param('horizon', 'Horizon height', 0.06, 0.24, 0.135, true),
      param('bloom', 'Dawn spread', 0.58, 1.42, 1, true),
      param('shimmer', 'Mist shimmer', 0.12, 0.86, 0.5, false),
      param('arch', 'Horizon curve', 0, 0.33, 0.16, false),
    ],
  }, { fragmentSource: CATHEDRAL_DAWN, lightSource: VALE }), 'matins', 'architecture'),
  stillLife(look({
    id: 262, slug: 'velvet-aurora-curves', name: 'Velvet Aurora Curves',
    family: 'current', composition: 'field', defaultPaletteId: 68,
    tags: ['current', 'gradient', 'aurora', 'velvet', 'folds'],
    params: [
      param('bend', 'Ribbon curvature', 0.025, 0.15, 0.085, true),
      param('velvet', 'Ribbon softness', 0.012, 0.06, 0.031, true),
      param('fold', 'Fold depth', 0.01, 0.085, 0.045, false),
      param('light', 'Silk glint', 0.18, 1.18, 0.76, false),
    ],
  }, { fragmentSource: VELVET_AURORA }), 'mohair', 'textile'),
  look({
    id: 263, version: 3, slug: 'prism-corner-bloom', name: 'Prism Corner Bloom',
    family: 'haze', composition: 'field', defaultPaletteId: 61,
    tags: ['haze', 'gradient', 'modern'],
    params: [
      param('reach', 'Corner reach', 0.7, 1.42, 1, true),
      param('angle', 'Prism angle', 0.32, 1.18, 0.71, true),
      param('split', 'Refraction width', 0.038, 0.15, 0.086, false),
      param('breath', 'Bloom motion', 0.04, 0.27, 0.17, false),
    ],
  }, { fragmentSource: PRISM_BLOOM }),
  stillLife(look({
    id: 264, slug: 'liquid-satin-bands', name: 'Liquid Satin Bands',
    family: 'current', composition: 'horizon', defaultPaletteId: 72,
    tags: ['current', 'gradient', 'stage'],
    params: [
      param('tilt', 'Satin tilt', -0.34, 0.34, 0.21, true),
      param('swell', 'Silk swell', 0.035, 0.19, 0.12, true),
      param('width', 'Band width', 0.018, 0.064, 0.038, false),
      param('spacing', 'Band spacing', 0.09, 0.33, 0.21, false),
    ],
  }, { fragmentSource: GLISSANDO, lightSource: SATIN_RELIEF }), 'sateen', 'textile'),
  look({
    id: 265, version: 3, slug: 'halo-mesh-field', name: 'Halo Mesh Field',
    family: 'haze', composition: 'field', defaultPaletteId: 61,
    tags: ['haze', 'gradient', 'worship'],
    params: [
      param('aperture', 'Lyric aperture', 0.35, 0.72, 0.55, true),
      param('mesh', 'Mesh diffusion', 0.65, 1.32, 1, true),
      param('drift', 'Node drift', 0.04, 0.31, 0.19, false),
      param('skew', 'Mesh skew', -0.3, 0.3, 0.16, false),
    ],
  }, { fragmentSource: HALO_MESH }),
  stillLife(look({
    id: 266, slug: 'chronometer-arcs', name: 'Chronometer Arcs',
    family: 'form', composition: 'field', defaultPaletteId: 69,
    tags: ['form', 'bold', 'kinetic', 'clock', 'stars'],
    params: [
      param('dial', 'Dial radius', 0.32, 0.57, 0.46, true),
      param('gauge', 'Arc thickness', 0.007, 0.022, 0.012, true),
      param('ticks', 'Tick count', 8, 28, 16, false, { integer: true }),
      param('nodes', 'Node glow', 0.2, 1.6, 0.9, false),
    ],
  }, { fragmentSource: CLOCKWORK }), 'sidereal', 'dial'),
  stillLife(look({
    id: 267, slug: 'tri-wave-lattice', name: 'Tri-Wave Lattice',
    family: 'form', composition: 'field', defaultPaletteId: 72,
    tags: ['form', 'bold', 'geometric', 'silk', 'weave'],
    params: [
      param('pitch', 'Triangle pitch', 0.18, 0.46, 0.29, true),
      param('wave', 'Lattice shear', 0.035, 0.25, 0.105, true),
      param('thread', 'Lattice width', 0.012, 0.05, 0.029, false),
      param('angle', 'Lattice angle', -0.54, 0.54, 0.14, false),
    ],
  }, { fragmentSource: TRI_WAVE }), 'galloon', 'textile'),
  stillLife(look({
    id: 268, slug: 'orbital-prism-spokes', name: 'Orbital Prism Spokes',
    family: 'form', composition: 'field', defaultPaletteId: 61,
    tags: ['form', 'bold', 'stage', 'curved', 'crystal'],
    params: [
      param('spokes', 'Spoke count', 6, 18, 10, true, { integer: true }),
      param('radius', 'Halo radius', 0.33, 0.59, 0.45, true),
      param('trail', 'Trail separation', 0.08, 0.37, 0.23, false),
      param('warp', 'Spoke curvature', 0.0, 2.5, 1.4, false),
    ],
  }, { fragmentSource: PRISM_SPOKES }), 'causticfield', 'glass'),
  stillLife(look({
    id: 269, slug: 'chevron-cathedral-tunnel', name: 'Chevron Cathedral Tunnel',
    family: 'form', composition: 'field', defaultPaletteId: 69,
    tags: ['form', 'bold', 'architectural', 'cathedral', 'stone', 'light'],
    params: [
      param('rise', 'Arch rise', 0.42, 1.15, 0.73, true),
      param('depth', 'Arch spacing', 1.8, 4.5, 2.83, true),
      param('height', 'Vanishing point height', -0.24, 0.20, -0.05, false),
      param('gold', 'Edge glints', 0.18, 1.22, 0.83, false),
    ],
  }, { fragmentSource: CHEVRON_HALL, lightSource: HOUSE_AIR }), 'ashlar', 'architecture'),
  stillLife(look({
    id: 270, slug: 'harmonic-ring-braid', name: 'Harmonic Ring Braid',
    family: 'form', composition: 'horizon', defaultPaletteId: 72,
    tags: ['form', 'bold', 'kinetic', 'jewel', 'gold'],
    params: [
      param('span', 'Ring span', 0.48, 0.91, 0.75, true),
      param('braid', 'Braid amplitude', 0.08, 0.34, 0.19, true),
      param('ribbon', 'Ribbon width', 0.011, 0.032, 0.019, false),
      param('height', 'Ring height', 0.29, 0.68, 0.47, false),
    ],
  }, { fragmentSource: RING_BRAID }), 'enamel', 'metal'),
  stillLife(look({
    id: 271, slug: 'basilica-sun-shafts', name: 'Basilica Sun Shafts',
    family: 'pane', composition: 'columns', defaultPaletteId: 69,
    tags: ['pane', 'stained-glass', 'sacred', 'cathedral', 'church'],
    params: [
      param('rake', 'Sunbeam rake', 0.36, 1.25, 0.73, true),
      param('width', 'Shaft width', 0.023, 0.09, 0.049, true),
      param('mullions', 'Mullion spacing', 0.13, 0.38, 0.24, false),
      param('dust', 'Dust brilliance', 0.18, 1.2, 0.73, false),
    ],
  }, { fragmentSource: BASILICA, lightSource: BASILICA_AIR }), 'lucerna', 'architecture'),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 272),
  stillLife(look({
    id: 273, slug: 'vesper-lantern-drift', name: 'Vesper Lantern Drift',
    family: 'haze', composition: 'field', defaultPaletteId: 67,
    tags: ['haze', 'prayer', 'worship'],
    params: [
      param('rise', 'Lantern rise', 0.09, 0.29, 0.20, true),
      param('radius', 'Lantern size', 0.62, 1.4, 1.02, true),
      param('halo', 'Halo diffusion', 0.15, 1.0, 0.55, false),
      param('sway', 'Lantern sway', 0.0, 0.14, 0.047, false),
    ],
  }, { fragmentSource: LANTERN_DRIFT }), 'loy', 'landscape', 4),
  stillLife(look({
    id: 274, slug: 'stained-chevron-glass', name: 'Stained Chevron Glass',
    family: 'pane', composition: 'columns', defaultPaletteId: 72,
    tags: ['pane', 'stained-glass', 'modern'],
    params: [
      param('width', 'Panel width', 0.19, 0.48, 0.31, true),
      param('rise', 'Chevron slope', 0.32, 1.54, 0.95, true),
      param('lead', 'Lead joint width', 0.022, 0.14, 0.071, false),
      param('wash', 'Backlight sweep', 0.2, 1.0, 0.76, false),
    ],
  }, { fragmentSource: PRAIRIE }), 'opalescent', 'glass'),
  stillLife(look({
    id: 275, slug: 'sanctuary-light-pillars', name: 'Sanctuary Light Pillars',
    family: 'pane', composition: 'columns', defaultPaletteId: 69,
    tags: ['pane', 'sacred', 'stage', 'reflection', 'columns'],
    params: [
      param('aisle', 'Aisle width', 0.42, 0.70, 0.54, true),
      param('column', 'Pillar width', 0.014, 0.067, 0.034, true),
      param('fluting', 'Fluting depth', 0.045, 0.18, 0.108, false),
      param('shimmer', 'Pillar shimmer', 0.15, 0.9, 0.61, false),
    ],
  }, { fragmentSource: LIGHT_PILLARS, lightSource: COLONNADE_AIR }), 'fluting', 'architecture'),
  stillLife(look({
    id: 276, slug: 'starlit-alpine-peaks', name: 'Starlit Alpine Peaks',
    family: 'haze', composition: 'horizon', defaultPaletteId: 68,
    tags: ['haze', 'mountain', 'nature'],
    params: [
      param('ridge', 'Summit height', 0.09, 0.30, 0.19, true),
      param('aurora', 'Aurora altitude', 0.49, 0.78, 0.64, true),
      param('sweep', 'Aurora sweep', 0.04, 0.21, 0.13, false),
      param('stars', 'Starlight', 0.2, 1.4, 0.81, false),
    ],
  }, STARLIT_ALPINE), 'bivouac', 'landscape', 4),
  stillLife(look({
    id: 277, slug: 'moonbeam-lake-ripples', name: 'Moonbeam Lake Ripples',
    family: 'current', composition: 'horizon', defaultPaletteId: 65,
    tags: ['current', 'water', 'nature'],
    params: [
      param('shore', 'Shoreline height', 0.27, 0.51, 0.39, true),
      param('pitch', 'Ripple pitch', 6.0, 19.0, 12.0, true),
      param('spread', 'Moonbeam spread', 0.15, 0.64, 0.40, false),
      param('drift', 'Water drift', 0.04, 0.31, 0.18, false),
    ],
  }, { fragmentSource: MOONLIT_LOCH, lightSource: LAKE_WEATHER }), 'loch', 'landscape', 4),
  ...WAVE_REBUILD_CHRISTMAS_LOOKS.filter(look => look.id === 278),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 279),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 280),
]);
