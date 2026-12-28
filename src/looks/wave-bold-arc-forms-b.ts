// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { BRAID, VORTEX } from './silk-ribbon.js';
import { CASCADE } from './scallops.js';
import { SHARDS, PLANES } from './light-box.js';
import { LATTICE } from './lapidary.js';
import { BAUHAUS, CHEVRONS } from './presswork.js';
import { stillLife } from './still-life.js';
import { ARCADE } from './arcade.js';
import { HOUSE_AIR } from './house-lights.js';
import { ROADHOUSE } from './roadhouse.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

function stageLook(
  id: number, slug: string, name: string, motif: string, defaultPaletteId: number, scale: number,
  tags: readonly string[], version = 3,
): LookManifest {
  return {
    id, slug, name, family: 'form', version, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1, breatheThreshold: 0.25, boilThreshold: 1.8,
    bitrateBoost: 1.1, defaultPaletteId, defaultFinishId: 0, tier: 'supporter',
    params: [
      param('scale', 'Repeats per short side', scale * 0.8, scale * 1.25, scale, true),
      param('weight', 'Stroke weight', 0.85, 1.03, 1, true),
    ],
    fragmentSource: motif, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['geometry', 'multicolor', 'ultrawide', ...tags],
  };
}

export const WAVE_BOLD_ARC_B_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(stageLook(131, 'braided-helix-ribbons', 'Braided Helix Ribbons', BRAID, 61, 2.7, ['ribbon', 'braid']), 'changeant', 'textile'),
  stageLook(132, 'prism-shard-cascade', 'Prism Shard Cascade', SHARDS, 66, 3.6, ['facets', 'prism'], 4),
  stillLife(stageLook(133, 'kinetic-arc-cascade', 'Kinetic Arc Cascade', CASCADE, 63, 3.2, ['arc', 'fan']), 'plisse', 'sculpture'),
  stillLife(stageLook(134, 'diamond-lattice-pulse', 'Diamond Lattice Pulse', LATTICE, 65, 2.9, ['lattice', 'diamond']), 'vellum', 'glass', 3),
  stillLife({
    ...stageLook(135, 'dual-hue-stage-trusses', 'Dual-Hue Stage Trusses', ROADHOUSE, 62, 2.8, ['truss', 'architectural'], 2),
    lightSource: HOUSE_AIR,
    params: [
      param('scale', 'Lens zoom', 2.8 * 0.8, 2.8 * 1.25, 2.8, true),
      param('weight', 'Iris width', 0.85, 1.03, 1, true),
    ],
  }, 'roadhouse', 'concert'),
  stillLife(stageLook(136, 'interlocking-bauhaus-curves', 'Interlocking Bauhaus Curves', BAUHAUS, 72, 3.0, ['curve', 'tile']), 'deckle', 'paper', 3),
  stillLife(stageLook(137, 'chromatic-ribbon-vortex', 'Chromatic Ribbon Vortex', VORTEX, 68, 3.9, ['ribbon', 'spiral']), 'opalescent', 'glass'),
  stillLife(stageLook(138, 'vaulted-stained-arcs', 'Vaulted Stained Arcs', ARCADE, 69, 3.4, ['vault', 'stained-glass'], 2), 'arcade', 'glass'),
  stillLife(stageLook(139, 'chevron-wave-interference', 'Chevron Wave Interference', CHEVRONS, 67, 2.8, ['chevron', 'wave']), 'hanji', 'paper', 3),
  stillLife(stageLook(140, 'parallax-light-planes', 'Parallax Light Planes', PLANES, 70, 3.0, ['parallax', 'planes']), 'dichroism', 'optics'),
]);
