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
  return { id, slug, name, stops, seasonalTags, tags: [...seasonalTags, 'vibrant', 'multicolor'],
    tier: 'supporter', provenance };
}

export const WAVE_STAGE_VIBRANT_PALETTES: readonly PaletteManifest[] = Object.freeze([
  palette(73, 'christmas-eve-gold-and-crimson', 'Christmas Eve Gold & Crimson',
    ['#060201', '#AD1642', '#C57B12', '#DFE7BA'], 'christmas-eve', 'christmas'),
  palette(74, 'silent-night-ice-and-silver', 'Silent Night Ice & Silver',
    ['#01040A', '#534385', '#359FAE', '#D3DCE7'], 'christmas', 'winter'),
  palette(75, 'easter-sunrise-gold-and-violet', 'Easter Sunrise Gold & Violet',
    ['#040209', '#7540B7', '#D76060', '#E7CD66'], 'easter', 'morning'),
  palette(76, 'youth-night-neon-lime-and-cyan', 'Youth Night Neon Lime & Cyan',
    ['#010503', '#2857B4', '#00CDD2', '#BCE744'], 'youth', 'evening'),
  palette(77, 'cathedral-ruby-and-sapphire', 'Cathedral Ruby & Sapphire',
    ['#040106', '#2546B0', '#C82D55', '#E7BF82'], 'worship', 'evening'),
  palette(78, 'glacier-teal-and-aurora', 'Glacier Teal & Aurora',
    ['#010407', '#087F85', '#A265DA', '#A9E7B9'], 'winter', 'baptism'),
  palette(79, 'desert-copper-and-indigo', 'Desert Copper & Indigo',
    ['#060301', '#53458F', '#CA7748', '#E4D196'], 'harvest', 'evening'),
  palette(80, 'velvet-plum-and-peach', 'Velvet Plum & Peach',
    ['#050206', '#81346F', '#BA7059', '#E7C590'], 'advent', 'evening'),
  palette(81, 'electric-turquoise-and-coral', 'Electric Turquoise & Coral',
    ['#010405', '#008C8F', '#DF6658', '#D2DF80'], 'youth', 'celebration'),
  palette(82, 'harvest-amber-and-pine', 'Harvest Amber & Pine',
    ['#040402', '#226946', '#C88313', '#E7BEA9'], 'harvest', 'ordinary-time'),
  palette(83, 'royal-sapphire-and-rose', 'Royal Sapphire & Rose',
    ['#020209', '#314CC5', '#CD5589', '#E7CFA2'], 'advent', 'worship'),
  palette(84, 'prism-white-gold-and-cobalt', 'Prism White-Gold & Cobalt',
    ['#020306', '#284EC0', '#B5844C', '#E7E3C8'], 'celebration', 'worship'),
]);
