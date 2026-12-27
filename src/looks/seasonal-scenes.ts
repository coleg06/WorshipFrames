// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { MATERIAL_PROVENANCE, param } from './shared.js';
import { THREE_CROSSES, PASSING_STORM } from './calvary.js';
import { SUPPER_TABLE } from './supper-table.js';
import { BOOK_LIGHT, ASH_DISH } from './lenten-still-life.js';
import { OLIVE_GROVE, WILDERNESS } from './lenten-hills.js';
import { MANGER_ROOM } from './manger-room.js';
import { GARDEN_ROOM } from './garden-room.js';

function tableau(
  id: number, slug: string, name: string, family: LookManifest['family'],
  material: string, fragmentSource: string, defaultPaletteId: number,
  labels: readonly [string, string, string, string], tags: string[],
): LookManifest {
  return {
    id, slug, name, family, material, fragmentSource, defaultPaletteId,
    composition: 'field', defaultFinishId: 0, version: 1,
    channels: ['W'], nativeRate: 0, nativeWinding: 2, nativeOsc: 0,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.19, tier: 'supporter',
    params: labels.map((label,i) => param(label.toLowerCase().replace(/ /g,'-'),
      label,0,1,0.5,i<2)),
    provenance: MATERIAL_PROVENANCE,
    tags: [...tags,'photographic'],
  };
}

export const SEASONAL_SCENES: readonly LookManifest[] = Object.freeze([
  tableau(387,'manger-at-blue-hour','Manger at Blue Hour','material','manger',MANGER_ROOM,13,
    ['Manger scale','Oil lamp','Twilight','Flicker'],
    ['still-life','christmas','nativity','advent','bethlehem','manger','linen','night']),
  tableau(388,'garden-tomb-at-dawn','Garden Tomb at Dawn','haze','garden',GARDEN_ROOM,5,
    ['Doorway scale','Dawn light','Olive shadows','Sunbeams'],
    ['easter','resurrection','empty-tomb','garden','olive','daybreak','linen']),
  { ...tableau(389,'crosses-on-the-ridge','Crosses on the Ridge','form','calvary',THREE_CROSSES,17,
    ['Hill scale','Storm light','Valley mist','Last light'],
    ['easter','good-friday','cross','calvary','crucifixion','landscape','lent','clouds']),
    lightSource: PASSING_STORM, composition: 'horizon' },
  tableau(390,'bread-and-cup-by-window-light','Bread and Cup','material','emmaus',SUPPER_TABLE,20,
    ['Table scale','Window light','Branch shadow','Wine glint'],
    ['still-life','communion','eucharist','last-supper','maundy-thursday','bread','wine','cup','clay']),
  tableau(391,'open-bible-in-sunlight','The Open Bible','material','lectionary',BOOK_LIGHT,28,
    ['Page scale','Reading light','Gilt edges','Light shaft'],
    ['still-life','bible','word','scripture','sermon','teaching','oak','lectern']),
  tableau(392,'ashes-on-slate','Ashes on Slate','material','ashstone',ASH_DISH,7,
    ['Dish scale','Window shadow','Ash motes','Linen light'],
    ['still-life','ash-wednesday','ashes','lent','prayer','confession','purple','linen']),
  tableau(393,'gethsemane-before-dawn','Gethsemane Before Dawn','haze','watchnight',OLIVE_GROVE,16,
    ['Grove scale','Valley mist','Silver leaves','First light'],
    ['easter','good-friday','gethsemane','prayer','olive','garden','dawn','landscape','lent']),
  { ...tableau(394,'path-through-the-wilderness','Path through the Wilderness','form','wadis',WILDERNESS,23,
    ['Valley scale','Dawn warmth','Dust haze','Limestone light'],
    ['wilderness','landscape','desert','lent','teaching','trail','sunrise']),
    composition: 'horizon' },
]);
