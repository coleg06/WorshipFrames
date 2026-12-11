// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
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

export const WAVE_PALETTES_96: readonly PaletteManifest[] = Object.freeze([
  palette(85, 'advent-violet-and-rose', 'Advent Violet & Rose',
    ['#030107', '#7941CF', '#DB5796', '#E7C982'], 'advent', 'worship'),
  palette(86, 'pentecost-flame-and-sapphire', 'Pentecost Flame & Sapphire',
    ['#040103', '#2342BE', '#D83B2A', '#E7AB36'], 'pentecost', 'praise'),
  palette(87, 'ocean-cyan-and-coral', 'Ocean Cyan & Coral',
    ['#000304', '#1879C7', '#E75F75', '#61E7CD'], 'baptism', 'summer'),
  palette(88, 'emerald-and-champagne', 'Emerald & Champagne',
    ['#010402', '#057A49', '#AF57B4', '#E7D5A0'], 'ordinary-time', 'celebration'),
  palette(89, 'midnight-teal-and-tangerine', 'Midnight Teal & Tangerine',
    ['#010204', '#027A82', '#DF670E', '#B2A8E7'], 'evening', 'harvest'),
  palette(90, 'plum-and-electric-mint', 'Plum & Electric Mint',
    ['#040106', '#942D79', '#3DC7B1', '#D4E755'], 'youth', 'celebration'),
  palette(91, 'cobalt-and-warm-peach', 'Cobalt & Warm Peach',
    ['#010205', '#2849D3', '#2AB2A3', '#E7A27B'], 'morning', 'easter'),
  palette(92, 'crimson-and-ice-blue', 'Crimson & Ice Blue',
    ['#050102', '#B4204A', '#7880D2', '#9ADDE7'], 'winter', 'christmas'),
  palette(93, 'obsidian-and-prism-gold', 'Obsidian & Prism Gold',
    ['#020202', '#246DB7', '#C63BA5', '#E7BD4F'], 'epiphany', 'worship'),
  palette(94, 'indigo-and-lime-pulse', 'Indigo & Lime Pulse',
    ['#020106', '#5339C3', '#D34D66', '#BEE747'], 'youth', 'praise'),
  palette(95, 'burgundy-and-turquoise', 'Burgundy & Turquoise',
    ['#050102', '#961F56', '#0FA6B0', '#E7C86F'], 'lent', 'evening'),
  palette(96, 'sanctuary-slate-and-amber', 'Sanctuary Slate & Amber',
    ['#020304', '#4F6D93', '#6AB987', '#E7A849'], 'worship', 'evening'),
]);
