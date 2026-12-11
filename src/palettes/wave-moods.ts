// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import type { PaletteManifest, ProvenanceRecord } from '../types.js';

/** Original color data dedicated to the public domain; code is Apache-2.0. */
const WAVE_MOOD_PROVENANCE: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
  notes: 'Original four-stop stage mood studies; CC0-1.0 public domain dedication. Dark grounds and restrained LED chroma.',
});

/** Permanent IDs 25..36. Stops progress from stage black to a soft key light. */
export const WAVE_MOOD_PALETTES: readonly PaletteManifest[] = Object.freeze([
  {
    id: 25, slug: 'cobalt-praise', name: 'Cobalt Praise',
    stops: ['#03060D', '#172D60', '#557FAE', '#C5DDED'],
    seasonalTags: ['praise', 'energetic', 'modern'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 26, slug: 'amber-stage', name: 'Amber Stage',
    stops: ['#090603', '#4B301B', '#B28A50', '#EFE0C5'],
    seasonalTags: ['praise', 'stage', 'warm'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 27, slug: 'copper-haze', name: 'Copper Haze',
    stops: ['#090605', '#50352B', '#AA7768', '#E4CFB4'],
    seasonalTags: ['worship', 'warm', 'modern'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 28, slug: 'nordic-pine', name: 'Nordic Pine',
    stops: ['#040907', '#19382E', '#5C8D79', '#D5DFD2'],
    seasonalTags: ['sermon', 'calm', 'modern'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 29, slug: 'plum-velvet', name: 'Plum Velvet',
    stops: ['#09040A', '#3C233F', '#937698', '#E4DAD7'],
    seasonalTags: ['evening', 'worship', 'advent'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 30, slug: 'oceanic-deep', name: 'Deep Ocean',
    stops: ['#03080A', '#16323E', '#537E83', '#C6DED7'],
    seasonalTags: ['baptism', 'worship', 'calm'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 31, slug: 'rose-quartz', name: 'Rose Dawn',
    stops: ['#0A0505', '#4B2D37', '#B3848B', '#EFE0CE'],
    seasonalTags: ['womens', 'easter', 'morning'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 32, slug: 'graphite-gold', name: 'Graphite & Gold',
    stops: ['#060708', '#30343A', '#A39058', '#E8E3D7'],
    seasonalTags: ['conference', 'modern', 'christmas'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 33, slug: 'cedar-smoke', name: 'Cedar & Smoke',
    stops: ['#080605', '#42342B', '#AA9477', '#E4DDCB'],
    seasonalTags: ['sermon', 'quiet', 'acoustic'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 34, slug: 'twilight-blue', name: 'Twilight',
    stops: ['#05060C', '#283653', '#7D88AA', '#D6DCE7'],
    seasonalTags: ['evening', 'prayer', 'youth'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 35, slug: 'crimson-stage', name: 'Crimson Stage',
    stops: ['#0B0306', '#571F30', '#B56F72', '#E9C7C1'],
    seasonalTags: ['youth', 'praise', 'pentecost'], provenance: WAVE_MOOD_PROVENANCE,
  },
  {
    id: 36, slug: 'monochrome-warm', name: 'Warm Mono',
    stops: ['#070706', '#33322F', '#8E8C85', '#E5DFD1'],
    seasonalTags: ['sermon', 'minimal', 'brand-neutral'], provenance: WAVE_MOOD_PROVENANCE,
  },
] satisfies PaletteManifest[]);
