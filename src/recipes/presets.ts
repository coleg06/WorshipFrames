// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { DesignConfig } from '../types.js';
import { createDefaultDesign } from '../loop/index.js';
import { getLookById } from '../looks/index.js';
import { getFinishById } from '../finishes/index.js';
import { getPaletteById } from '../palettes/index.js';

export type ThemeCategory = 'worship' | 'advent-christmas' | 'easter-good-friday' | 'prayer-communion' | 'teaching-sermon' | 'youth-modern' | 'minimal';
export interface CuratedPreset {
  readonly recipeId: string;
  readonly revision: number;
  readonly title: string;
  readonly category: ThemeCategory;
  readonly tags: readonly string[];
  readonly lookId: number;
  readonly lookVersion: number;
  readonly paletteId: number;
  readonly finishId: number;
  readonly finishVersion: number;
  readonly recommendedDurationSec: number;
  /** Authored quantized state, copied before editing; output screen stays local. */
  readonly design: Readonly<DesignConfig>;
  readonly provenance: { readonly author: 'Beam Networks'; readonly license: 'CC0-1.0'; readonly origin: 'original' };
}

// Revision 1 component values are pinned; manifest default edits cannot alter recipes.
const LOOK_PARAMS: Readonly<Record<number, readonly number[]>> = {
  "1":[140,102,128,85],"2":[112,73,153,128],"3":[96,112,153,159],"4":[102,153,109,166],"5":[128,139,96],"6":[124,104,159,102],"7":[128,106,74,128],"8":[153,55,204,79],"9":[102,128,0,71],"10":[64,128,68,153],"11":[128,85,128,128],"12":[102,85,128,128],"13":[104,137,170],"14":[91,102,139],"15":[78,159,127],"16":[102,142],"17":[149,127,116],"18":[164,106,170],"19":[105,159,119,92],"20":[127,112,96],"21":[102,143,109],"22":[104,159,106],"23":[128,143,102],"24":[109,109,170],"25":[127,166,102],"26":[93,109,115],"27":[96,113,51,170],"28":[64,105,153],"29":[92,118,128],"30":[85,96,170],"31":[83,146,0],"32":[117,77,207],"33":[107,137,164],"34":[109,118,128],"35":[90,128,143],"36":[71,127,102],
  38: [164, 112, 128],
  45: [146, 140, 91],
  101: [154, 110, 138, 112],
  102: [143, 87, 173, 162],
  103: [168, 111, 78, 138],
  108: [109, 85, 104, 209],
  109: [199, 179, 101, 195],
  111: [128, 229, 173, 186],
  114: [89, 185, 168, 188],
  117: [116, 161, 82, 160],
  118: [100, 98, 166, 140],
  119: [115, 86, 198, 150],
  121: [85, 109, 128, 179],
  124: [85, 99, 140, 153],
  126: [85, 85, 128, 153],
  128: [116, 91, 85, 179],
  129: [128, 128, 140, 179],
  130: [102, 113, 128, 179],
  131: [113, 212],
  132: [113, 212],
  134: [113, 212],
  136: [113, 212],
  137: [113, 212],
  139: [113, 212],
};
const FINISH_PARAMS: Readonly<Record<number, readonly number[]>> = {"0":[],"1":[75,137,106],"2":[85,128],"3":[94,136],"4":[128,77,48],"5":[51,217,64],"6":[102,92,89],"7":[102,57,128],"8":[117],"9":[64,128]};

const LOOK_VERSIONS: Readonly<Record<number, number>> = { 3: 2, 6: 2, 7: 2, 10: 2 };

// Authored Sunday combinations, not a Cartesian product. IDs and revisions persist.
const themes: readonly (readonly [string, string, ThemeCategory, number, number, number, number, number, string])[] = [
  ['gathered-light', 'Gathered Light', 'worship', 13, 24, 7, 96, 128, 'warm,gathering,gentle'],
  ['living-current', 'Living Current', 'worship', 5, 30, 0, 128, 128, 'water,flowing,calm'],
  ['velvet-praise', 'Velvet Praise', 'worship', 15, 29, 3, 112, 160, 'evening,flowing,plum'],
  ['sanctuary-gold', 'Sanctuary Gold', 'worship', 12, 32, 6, 96, 128, 'architecture,warm,steady'],
  ['rising-hope', 'Rising Hope', 'worship', 17, 19, 7, 128, 160, 'water,hope,flowing'],
  ['candlelit-eve', 'Candlelit Eve', 'advent-christmas', 1, 1, 3, 80, 96, 'christmas-eve,warm,quiet'],
  ['bethlehem-night', 'Bethlehem Night', 'advent-christmas', 14, 13, 6, 96, 128, 'christmas,night,gentle'],
  ['advent-watch', 'Advent Watch', 'advent-christmas', 2, 4, 0, 64, 80, 'advent,violet,waiting'],
  ['evergreen-peace', 'Evergreen Peace', 'advent-christmas', 19, 14, 7, 80, 96, 'christmas,winter,peace'],
  ['north-star-night', 'North Star Night', 'advent-christmas', 16, 22, 3, 64, 128, 'christmas,advent,night'],
  ['resurrection-morning', 'Resurrection Morning', 'easter-good-friday', 3, 15, 7, 96, 128, 'easter,morning,hope'],
  ['empty-tomb', 'Empty Tomb', 'easter-good-friday', 32, 5, 6, 96, 128, 'easter,hope,gentle'],
  ['garden-prayer', 'Garden Prayer', 'easter-good-friday', 18, 16, 0, 64, 64, 'good-friday,lent,quiet'],
  ['cross-and-silence', 'Cross and Silence', 'easter-good-friday', 10, 17, 8, 64, 48, 'good-friday,lent,solemn'],
  ['easter-ribbon', 'Easter Ribbon', 'easter-good-friday', 31, 31, 7, 112, 160, 'easter,joy,morning'],
  ['at-the-table', 'At the Table', 'prayer-communion', 8, 20, 9, 64, 64, 'communion,warm,quiet'],
  ['upper-room-prayer', 'Upper Room Prayer', 'prayer-communion', 23, 18, 8, 64, 80, 'prayer,warm,reflective'],
  ['still-water-prayer', 'Still Water Prayer', 'prayer-communion', 18, 30, 0, 64, 64, 'prayer,water,calm'],
  ['vespers', 'Evening Vespers', 'prayer-communion', 2, 34, 7, 64, 80, 'prayer,evening,blue'],
  ['quiet-ashes', 'Quiet Ashes', 'prayer-communion', 24, 7, 0, 64, 48, 'communion,lent,reflective'],
  ['word-and-light', 'Word and Light', 'teaching-sermon', 25, 28, 0, 64, 64, 'sermon,calm,green'],
  ['cedar-study', 'Cedar Study', 'teaching-sermon', 28, 33, 9, 80, 96, 'sermon,acoustic,warm'],
  ['cloister-teaching', 'Cloister Teaching', 'teaching-sermon', 33, 36, 8, 64, 80, 'teaching,architecture,neutral'],
  ['wilderness-word', 'Wilderness Word', 'teaching-sermon', 23, 23, 0, 64, 64, 'sermon,lent,quiet'],
  ['folded-notes', 'Folded Notes', 'teaching-sermon', 29, 10, 9, 64, 80, 'teaching,paper,calm'],
  ['cobalt-youth', 'Cobalt Youth', 'youth-modern', 26, 25, 6, 160, 208, 'youth,praise,blue'],
  ['crimson-praise', 'Crimson Praise', 'youth-modern', 30, 35, 3, 160, 192, 'youth,pentecost,warm'],
  ['contour-night', 'Contour Night', 'youth-modern', 27, 34, 0, 144, 192, 'youth,modern,evening'],
  ['prismatic-worship', 'Prismatic Worship', 'youth-modern', 34, 27, 7, 144, 176, 'youth,glass,warm'],
  ['printed-praise', 'Printed Praise', 'youth-modern', 9, 26, 5, 144, 176, 'youth,print,amber'],
  ['constellation-gathering', 'Constellation Gathering', 'youth-modern', 36, 25, 3, 128, 192, 'youth,night,blue'],
  ['quiet-arc', 'Quiet Arc', 'minimal', 11, 12, 0, 64, 32, 'minimal,architecture,neutral'],
  ['soft-glass', 'Soft Glass', 'minimal', 7, 9, 0, 64, 48, 'minimal,glass,calm'],
  ['linen-silence', 'Linen Silence', 'minimal', 8, 36, 0, 64, 32, 'minimal,texture,quiet'],
  ['rain-and-rest', 'Rain and Rest', 'minimal', 35, 22, 0, 64, 48, 'minimal,rain,quiet'],
  ['silver-field', 'Silver Field', 'minimal', 4, 12, 0, 64, 32, 'minimal,silver,calm'],
  ['ruby-rose-window', 'Ruby Rose Window', 'easter-good-friday', 38, 56, 7, 80, 112, 'stained-glass,easter,ruby'],
  ['prism-of-praise', 'Prism of Praise', 'worship', 45, 59, 0, 96, 128, 'stained-glass,magenta,worship'],
  ['monochrome-drift', 'Monochrome Drift', 'teaching-sermon', 101, 57, 0, 64, 64, 'gradient,monochrome,teaching'],
  ['ultramarine-flow', 'Ultramarine Flow', 'youth-modern', 102, 51, 0, 144, 160, 'gradient,mesh,blue'],
  ['violet-halo', 'Violet Halo', 'prayer-communion', 103, 53, 0, 64, 80, 'gradient,halo,prayer'],
  ['citrine-waves', 'Citrine Waves', 'youth-modern', 108, 60, 0, 144, 160, 'gradient,waves,citrine'],
  ['christmas-in-gold', 'Christmas in Gold', 'advent-christmas', 109, 49, 0, 96, 144, 'christmas,glitter,gold'],
  ['bethlehem-in-crimson', 'Bethlehem in Crimson', 'advent-christmas', 111, 50, 0, 80, 112, 'christmas,star,crimson'],
  ['christmas-frost', 'Christmas Frost', 'advent-christmas', 114, 55, 0, 80, 112, 'christmas,glitter,ice'],
  ['emerald-ridges', 'Emerald Ridges', 'worship', 117, 52, 0, 80, 128, 'mountains,fog,emerald'],
  ['copper-lake', 'Copper Lake', 'minimal', 118, 54, 0, 64, 80, 'mountains,lake,reflection'],
  ['indigo-aurora', 'Indigo Aurora', 'worship', 119, 58, 0, 96, 144, 'mountains,aurora,indigo'],
  ['chorus-under-the-vault', 'Chorus Under the Vault', 'worship', 121, 63, 0, 96, 112, 'architecture,ultraviolet,cyan'],
  ['baptism-in-bloom', 'Baptism in Bloom', 'worship', 124, 71, 0, 80, 104, 'baptism,cyan,rose'],
  ['cathedral-of-color', 'Cathedral of Color', 'worship', 126, 69, 0, 80, 112, 'stained-glass,cobalt,crimson'],
  ['christmas-vault', 'Christmas Vault', 'advent-christmas', 128, 64, 0, 80, 112, 'christmas,crimson,gold'],
  ['praise-in-waves', 'Praise in Waves', 'worship', 129, 62, 0, 112, 120, 'arches,teal,ember'],
  ['amethyst-vespers', 'Amethyst Vespers', 'prayer-communion', 130, 70, 0, 64, 88, 'lattice,amethyst,copper'],
  ['color-in-counterpoint', 'Color in Counterpoint', 'youth-modern', 131, 61, 0, 144, 144, 'ribbon,cobalt,magenta'],
  ['risen-in-color', 'Risen in Color', 'easter-good-friday', 132, 66, 0, 112, 112, 'easter,prism,coral'],
  ['emerald-diamonds', 'Emerald Diamonds', 'teaching-sermon', 134, 65, 0, 72, 88, 'lattice,emerald,cobalt'],
  ['festival-curves', 'Festival Curves', 'youth-modern', 136, 72, 0, 136, 144, 'curves,teal,magenta'],
  ['aurora-procession', 'Aurora Procession', 'advent-christmas', 137, 68, 0, 88, 112, 'winter,spiral,aurora'],
  ['coral-wave', 'Coral Wave', 'youth-modern', 139, 67, 0, 128, 120, 'chevron,indigo,coral'],
];

export const CURATED_PRESETS: readonly CuratedPreset[] = Object.freeze(themes.map(([recipeId,title,category,lookId,paletteId,finishId,speed,complexity,tags]) => {
  const look = getLookById(lookId), finish = getFinishById(finishId);
  if (!look || !finish || !getPaletteById(paletteId)) throw new Error(`Invalid curated recipe ${recipeId}`);
  const lookVersion = LOOK_VERSIONS[lookId] ?? 1, finishVersion = 1;
  if (look.version !== lookVersion || finish.version !== finishVersion) throw new Error(`Unsupported component version in curated recipe ${recipeId}; revise the recipe explicitly`);
  const design = createDefaultDesign(look);
  Object.assign(design, { seed: 3141592653, paletteId, finishId, speed, complexity, lookParams: [...LOOK_PARAMS[lookId]!], finishParams: [...FINISH_PARAMS[finishId]!] });
  design.grade = { exposure:128, contrast:128, saturation:128, warmth:128, lyricRoom:192, lyricZone:'center', grain:0, vignette:0, cameraSafe:true };
  Object.freeze(design.lookParams); Object.freeze(design.finishParams); Object.freeze(design.grade);
  return Object.freeze({ recipeId, revision: 1, title, category, tags: Object.freeze([category,...tags.split(',')]),
    lookId, lookVersion, paletteId, finishId, finishVersion,
    recommendedDurationSec: 20, design: Object.freeze(design),
    provenance: Object.freeze({ author: 'Beam Networks', license: 'CC0-1.0', origin: 'original' } as const) });
}));
