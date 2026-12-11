// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks
// Curated palette data is dedicated to the public domain under CC0-1.0.

import type { PaletteManifest, ProvenanceRecord } from '../types.js';

const provenance: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
});

function stagePalette(
  id: number, slug: string, name: string, stops: PaletteManifest['stops'],
  occasion: string,
): PaletteManifest {
  const tags = ['multicolor', 'vibrant', occasion];
  return { id, slug, name, stops, seasonalTags: tags, tags, tier: 'supporter', provenance };
}

/** Three independent stage gels over a near-black ground. IDs are append-only. */
export const WAVE_MULTIHUE_PALETTES: readonly PaletteManifest[] = Object.freeze([
  stagePalette(61, 'cobalt-and-magenta', 'Cobalt & Magenta',
    ['#010310', '#2055DA', '#DA27AC', '#E7B638'], 'celebration'),
  stagePalette(62, 'teal-and-ember', 'Teal & Ember',
    ['#010509', '#028B94', '#DE531E', '#E7C84E'], 'praise'),
  stagePalette(63, 'ultraviolet-and-cyan', 'Ultraviolet & Cyan',
    ['#050210', '#852DDA', '#19B9D7', '#E7B6CE'], 'evening'),
  stagePalette(64, 'crimson-and-gold', 'Crimson & Gold',
    ['#060304', '#BD1354', '#DD920B', '#E7E3BD'], 'christmas'),
  stagePalette(65, 'emerald-and-cobalt', 'Emerald & Cobalt',
    ['#010504', '#07824B', '#426BE6', '#81E1D8'], 'ordinary-time'),
  stagePalette(66, 'sunset-prism', 'Sunset Prism',
    ['#090207', '#C42685', '#E56B44', '#E7D24D'], 'easter'),
  stagePalette(67, 'indigo-and-coral', 'Indigo & Coral',
    ['#02030E', '#4547D9', '#DE5268', '#E7B885'], 'evening'),
  stagePalette(68, 'northern-aurora', 'Northern Aurora',
    ['#01040A', '#008C62', '#AD57E3', '#83DCE7'], 'winter'),
  stagePalette(69, 'stained-cathedral', 'Stained Cathedral',
    ['#050405', '#194FC2', '#D33657', '#E7B844'], 'worship'),
  stagePalette(70, 'amethyst-and-copper', 'Amethyst & Copper',
    ['#070209', '#9543CB', '#CC6A49', '#E2CE8B'], 'autumn'),
  stagePalette(71, 'cyan-and-rose', 'Cyan & Rose',
    ['#01040B', '#008CAC', '#D94A8B', '#D1C6E7'], 'baptism'),
  stagePalette(72, 'festival-spectrum', 'Festival Spectrum',
    ['#040405', '#008E89', '#D83CBC', '#E7B02C'], 'celebration'),
]);
