// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
// Curated palette data is dedicated to the public domain under CC0-1.0.

import type { PaletteManifest, ProvenanceRecord } from '../types.js';

const provenance: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
});

function fullColorPalette(
  id: number,
  slug: string,
  name: string,
  stops: PaletteManifest['stops'],
  occasion: string,
): PaletteManifest {
  const tags = ['full-color', 'multicolor', 'vibrant', occasion];
  return { id, slug, name, stops, seasonalTags: tags, tags, tier: 'supporter', provenance };
}

/**
 * Full-color jewel & mesh palettes (IDs 101–112).
 * Unlike near-black grounds, Stop 0 is a rich jewel-tone base color (Oklab L <= 0.30)
 * that still guarantees >= 6.5:1 white-lyric contrast while keeping 100% of the canvas vibrant.
 */
export const WAVE_FULLCOLOR_MESH_PALETTES: readonly PaletteManifest[] = Object.freeze([
  fullColorPalette(
    101,
    'royal-indigo-rose',
    'Royal Indigo & Rose',
    ['#12154A', '#2B44C4', '#D62E8E', '#F0AA56'],
    'worship',
  ),
  fullColorPalette(
    102,
    'midnight-teal-coral',
    'Midnight Teal & Coral',
    ['#0A2636', '#0E8296', '#DE4E5C', '#F2BE68'],
    'praise',
  ),
  fullColorPalette(
    103,
    'deep-violet-cyan',
    'Deep Violet & Cyan',
    ['#1B0E44', '#7228D4', '#18A0C8', '#E882CC'],
    'evening',
  ),
  fullColorPalette(
    104,
    'cathedral-sapphire-gold',
    'Cathedral Sapphire & Gold',
    ['#0C1846', '#1E58C8', '#C42E68', '#EBB844'],
    'worship',
  ),
  fullColorPalette(
    105,
    'velvet-plum-amber',
    'Velvet Plum & Amber',
    ['#280C32', '#94206E', '#DC5C36', '#F2CB6E'],
    'autumn',
  ),
  fullColorPalette(
    106,
    'northern-emerald-violet',
    'Northern Emerald & Violet',
    ['#082926', '#0F8A6B', '#7C3ED8', '#5ED4E6'],
    'winter',
  ),
  fullColorPalette(
    107,
    'crimson-velvet-champagne',
    'Crimson Velvet & Champagne',
    ['#2E0916', '#A41846', '#D87E26', '#F4DFA6'],
    'christmas',
  ),
  fullColorPalette(
    108,
    'pacific-cobalt-orchid',
    'Pacific Cobalt & Orchid',
    ['#0B1F48', '#1C6AD8', '#BC38C8', '#6CE2DA'],
    'celebration',
  ),
  fullColorPalette(
    109,
    'easter-dawn-wash',
    'Easter Dawn Wash',
    ['#241140', '#8E2E8E', '#E26058', '#F5CA6C'],
    'easter',
  ),
  fullColorPalette(
    110,
    'christmas-pine-hearth',
    'Christmas Pine & Hearth',
    ['#08241C', '#146A4D', '#BE2A3A', '#EEBA54'],
    'christmas-eve',
  ),
  fullColorPalette(
    111,
    'twilight-berry-aqua',
    'Twilight Berry & Aqua',
    ['#1E0E3A', '#AC2476', '#1A90BC', '#8AE4D4'],
    'baptism',
  ),
  fullColorPalette(
    112,
    'sanctuary-prism-full',
    'Sanctuary Prism Full',
    ['#14123E', '#1E66D0', '#D8327E', '#EEB63E'],
    'celebration',
  ),
]);
