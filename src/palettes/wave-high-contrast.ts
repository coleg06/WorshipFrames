// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import type { PaletteManifest, ProvenanceRecord } from '../types.js';

const HIGH_CONTRAST_PROVENANCE: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
});

/**
 * Immutable, append-only palette IDs 49 through 60.
 *
 * Ultra-high-contrast stage palettes: every ground is pitch-black obsidian
 * (OKLCH L <= 0.085, white lyrics >= 10:1), while the mid / accent / light
 * stops climb in lightness with bold, jewel-toned separation. No channel
 * exceeds 0xE7 (linear 0.80), so stops stay under the renderer's tone-mapping
 * knee and a church's hex code comes out as that hex code.
 */
export const WAVE_HIGH_CONTRAST_PALETTES: readonly PaletteManifest[] = Object.freeze(([
  {
    id: 49,
    slug: 'obsidian-gold',
    name: 'Obsidian Gold',
    stops: ['#030100', '#7C4B00', '#D6A204', '#E7D7A6'],
    seasonalTags: ['high-contrast', 'worship', 'celebration'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 50,
    slug: 'midnight-crimson',
    name: 'Midnight Crimson',
    stops: ['#040000', '#93001E', '#E72A2B', '#E7C3C8'],
    seasonalTags: ['high-contrast', 'good-friday', 'pentecost'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 51,
    slug: 'electric-ultramarine',
    name: 'Electric Ultramarine',
    stops: ['#000004', '#002CCE', '#227FE7', '#B8D6E7'],
    seasonalTags: ['high-contrast', 'youth', 'modern'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 52,
    slug: 'noir-emerald',
    name: 'Noir Emerald',
    stops: ['#000200', '#006943', '#04BC73', '#AEE7C7'],
    seasonalTags: ['high-contrast', 'ordinary-time', 'fresh'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 53,
    slug: 'ultraviolet-pulse',
    name: 'Ultraviolet Pulse',
    stops: ['#010004', '#5B01BC', '#C13DE4', '#E7C6DB'],
    seasonalTags: ['high-contrast', 'advent', 'youth'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 54,
    slug: 'copper-flame',
    name: 'Copper Flame',
    stops: ['#040100', '#A63D02', '#E78A44', '#E7D9C2'],
    seasonalTags: ['high-contrast', 'pentecost', 'autumn'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 55,
    slug: 'arctic-cyan-noir',
    name: 'Arctic Cyan Noir',
    stops: ['#000202', '#047689', '#31C7D5', '#C4E6E7'],
    seasonalTags: ['high-contrast', 'epiphany', 'modern'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 56,
    slug: 'velvet-ruby',
    name: 'Velvet Ruby',
    stops: ['#030001', '#870037', '#E02876', '#E7C4C7'],
    seasonalTags: ['high-contrast', 'valentine', 'evening'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 57,
    slug: 'pure-monochrome-contrast',
    name: 'Pure Monochrome Contrast',
    stops: ['#000000', '#585858', '#A4A4A4', '#E4E4E4'],
    seasonalTags: ['high-contrast', 'good-friday', 'minimal'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 58,
    slug: 'deep-indigo-amber',
    name: 'Deep Indigo Amber',
    stops: ['#010103', '#3520A8', '#E39A01', '#E7DAB4'],
    seasonalTags: ['high-contrast', 'advent', 'christmas'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 59,
    slug: 'sanctuary-magenta-noir',
    name: 'Sanctuary Magenta Noir',
    stops: ['#040002', '#A10181', '#E7529F', '#E7C2CD'],
    seasonalTags: ['high-contrast', 'praise', 'modern'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
  {
    id: 60,
    slug: 'citrine-slate',
    name: 'Citrine Slate',
    stops: ['#000104', '#475A6E', '#CFC205', '#E3DF98'],
    seasonalTags: ['high-contrast', 'easter', 'celebration'],
    provenance: HIGH_CONTRAST_PROVENANCE,
  },
] satisfies PaletteManifest[]).map((palette): PaletteManifest => ({
  ...palette,
  tags: [...palette.seasonalTags],
  tier: 'supporter',
})));
