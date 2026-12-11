// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

/**
 * Original seasonal stage palettes. Stops are [ground, mid, accent, light].
 * Grounds have OKLab L <= 0.16; every stop has OKLCH C < 0.17.
 * Light stops stay below 0.80 linear sRGB in every channel. Palette data is CC0.
 */

import type { PaletteManifest, ProvenanceRecord } from '../types.js';

const SEASONAL_PROVENANCE: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
});

/** Immutable, append-only palette IDs 13 through 24. */
export const WAVE_SEASONAL_PALETTES: readonly PaletteManifest[] = Object.freeze([
  {
    id: 13,
    slug: 'bethlehem',
    name: 'Bethlehem',
    stops: ['#070911', '#393126', '#AC8950', '#E5DAC1'],
    seasonalTags: ['christmas', 'advent', 'eve'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 14,
    slug: 'evergreen-eve',
    name: 'Evergreen Eve',
    stops: ['#060C09', '#20382D', '#9D814A', '#E1D8BF'],
    seasonalTags: ['christmas', 'winter'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 15,
    slug: 'resurrection-dawn',
    name: 'Resurrection Dawn',
    stops: ['#0C080D', '#3C2D40', '#BC8D83', '#E5D9CE'],
    seasonalTags: ['easter', 'morning'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 16,
    slug: 'olive-garden',
    name: 'Gethsemane',
    stops: ['#090C07', '#2A3424', '#839278', '#DCD8C2'],
    seasonalTags: ['lent', 'good-friday', 'prayer'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 17,
    slug: 'crimson-cross',
    name: 'Good Friday',
    stops: ['#0B0807', '#38212A', '#895354', '#CBC2B9'],
    seasonalTags: ['lent', 'good-friday', 'communion'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 18,
    slug: 'upper-room',
    name: 'Upper Room',
    stops: ['#0C0806', '#442B23', '#AD7850', '#E1C5A0'],
    seasonalTags: ['pentecost', 'praise'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 19,
    slug: 'jordan-water',
    name: 'Living Water',
    stops: ['#050C0D', '#1C3440', '#668EAA', '#CBDDDF'],
    seasonalTags: ['baptism', 'water'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 20,
    slug: 'bread-and-cup',
    name: 'Table',
    stops: ['#0C0807', '#3C2630', '#AA9465', '#DDD5C4'],
    seasonalTags: ['communion', 'evening'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 21,
    slug: 'autumn-harvest',
    name: 'Harvest',
    stops: ['#0C0907', '#452F28', '#AE8753', '#DFD2BA'],
    seasonalTags: ['autumn', 'thanksgiving'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 22,
    slug: 'winter-frost',
    name: 'Winter Quiet',
    stops: ['#080A0E', '#233243', '#91A6B8', '#DFE5E7'],
    seasonalTags: ['winter', 'advent'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 23,
    slug: 'desert-still',
    name: 'Wilderness',
    stops: ['#0A0908', '#39332E', '#AB967D', '#DFD7C7'],
    seasonalTags: ['lent', 'sermon', 'quiet'],
    provenance: SEASONAL_PROVENANCE,
  },
  {
    id: 24,
    slug: 'morning-glory',
    name: 'Sunday Morning',
    stops: ['#080A12', '#2A384C', '#B19A65', '#E4DCC7'],
    seasonalTags: ['sunday', 'morning', 'praise'],
    provenance: SEASONAL_PROVENANCE,
  },
] satisfies PaletteManifest[]);
