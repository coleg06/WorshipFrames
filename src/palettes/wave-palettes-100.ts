// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks
// Curated palette data is dedicated to the public domain under CC0-1.0.

import type { PaletteManifest, ProvenanceRecord } from '../types.js';

const provenance: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
});

function palette(
  id: number, slug: string, name: string, stops: PaletteManifest['stops'],
  ...seasonalTags: string[]
): PaletteManifest {
  return {
    id, slug, name, stops, seasonalTags, tags: [...seasonalTags, 'vibrant', 'multicolor'],
    tier: 'supporter', provenance,
  };
}

export const WAVE_PALETTES_100: readonly PaletteManifest[] = Object.freeze([
  palette(97, 'jubilee-gold-and-cobalt', 'Jubilee Gold & Cobalt',
    ['#020305', '#1E3EB0', '#D64528', '#E7D63A'], 'easter', 'celebration'),
  palette(98, 'nocturne-violet-and-cyan', 'Nocturne Violet & Cyan',
    ['#030105', '#842AD1', '#04B6CD', '#B7E773'], 'evening', 'worship'),
  palette(99, 'crimson-rose-and-emerald', 'Crimson Rose & Emerald',
    ['#040102', '#B92457', '#099766', '#E7BE55'], 'christmas', 'worship'),
  palette(100, 'centennial-prism', 'Centennial Prism',
    ['#020203', '#294ED7', '#CC269B', '#E7B937'], 'celebration', 'worship'),
]);
