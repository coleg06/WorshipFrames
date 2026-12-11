// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import type { PaletteManifest, ProvenanceRecord } from '../types.js';

const VIBRANT_PROVENANCE: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
});

/** Immutable, append-only palette IDs 37 through 48. Grounds have OKLCH L <= 0.14. */
export const WAVE_VIBRANT_PALETTES: readonly PaletteManifest[] = Object.freeze(([
  {
    id: 37,
    slug: 'electric-cobalt',
    name: 'Electric Cobalt',
    stops: ['#050615', '#222CCB', '#115DE7', '#30ABE7'],
    seasonalTags: ['vibrant', 'worship', 'modern'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 38,
    slug: 'royal-violet',
    name: 'Royal Violet',
    stops: ['#0D0511', '#690C9F', '#9F27E7', '#CD61E7'],
    seasonalTags: ['vibrant', 'worship', 'youth'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 39,
    slug: 'sanctuary-magenta',
    name: 'Sanctuary Magenta',
    stops: ['#10050D', '#A1086A', '#D619A1', '#E75C9E'],
    seasonalTags: ['vibrant', 'praise', 'modern'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 40,
    slug: 'radiant-amber',
    name: 'Radiant Amber',
    stops: ['#0E0704', '#AC4303', '#E78308', '#E7BA27'],
    seasonalTags: ['vibrant', 'praise', 'warm'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 41,
    slug: 'emerald-pulse',
    name: 'Emerald Pulse',
    stops: ['#030B07', '#00754A', '#00B766', '#36E7A6'],
    seasonalTags: ['vibrant', 'modern', 'fresh'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 42,
    slug: 'coral-sunrise',
    name: 'Coral Sunrise',
    stops: ['#0D060D', '#B82A45', '#E75137', '#E7975B'],
    seasonalTags: ['vibrant', 'easter', 'praise'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 43,
    slug: 'cyan-stage',
    name: 'Cyan Stage',
    stops: ['#040714', '#0061A6', '#00ABD7', '#61E7E7'],
    seasonalTags: ['vibrant', 'youth', 'modern'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 44,
    slug: 'solar-gold',
    name: 'Solar Gold',
    stops: ['#0D0803', '#966000', '#DCAF00', '#E7D46B'],
    seasonalTags: ['vibrant', 'easter', 'celebration'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 45,
    slug: 'crimson-fire',
    name: 'Crimson Fire',
    stops: ['#100507', '#AB0B31', '#E72337', '#E77622'],
    seasonalTags: ['vibrant', 'pentecost', 'praise'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 46,
    slug: 'ultraviolet-dusk',
    name: 'Ultraviolet Dusk',
    stops: ['#080513', '#4A16A8', '#6B22E7', '#567EE7'],
    seasonalTags: ['vibrant', 'youth', 'evening'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 47,
    slug: 'peacock-teal',
    name: 'Peacock Teal',
    stops: ['#03090B', '#009297', '#00BCB3', '#4BE7C2'],
    seasonalTags: ['vibrant', 'worship', 'modern'],
    provenance: VIBRANT_PROVENANCE,
  },
  {
    id: 48,
    slug: 'prism-dawn',
    name: 'Prism Dawn',
    stops: ['#080811', '#B71960', '#E76C25', '#E7C847'],
    seasonalTags: ['vibrant', 'celebration', 'worship'],
    provenance: VIBRANT_PROVENANCE,
  },
] satisfies PaletteManifest[]).map((palette): PaletteManifest => ({
  ...palette,
  tags: [...palette.seasonalTags],
  tier: 'supporter',
})));
