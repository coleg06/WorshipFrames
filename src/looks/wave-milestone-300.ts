// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks

import { AURORA_BRAID } from './ice-beach.js';
import { CORNERS } from './evening-loggia.js';
import { LED_RAILS } from './milestone-studies.js';
import { BEAM_MATRIX } from './antiphon.js';
import { HOUSE_AIR } from './house-lights.js';
import { SHOT_SILK } from './taffetas.js';
import { BIAS_CUT } from './fan-pleat.js';
import { SATELLITES } from './star-crystal.js';
import { TRANSEPT, SOUTH_GLASS } from './transept.js';
import { MOSAIC_DIADEM, SOLDER_SKY } from './diadem.js';
import { ALTAR_LINEN, THREAD_LIGHT } from './altar-linen.js';
import { SHEERS, SHEER_LIGHT } from './sheers.js';
import { PROSCENIUM, FOOTLIGHTS } from './proscenium.js';
import { FOLLOWSPOT_SNOW, WINTER_AIR } from './followspot.js';
import { STARLIT_SWELL } from './ocean.js';
import { GLORIA, GLORIA_CLOUDS } from './first-light.js';
import { MIDNIGHT_PASS } from './borealis.js';
import { stillLife } from './still-life.js';
import { COMMUNION_RINGS } from './communion.js';
import { WAVE_REBUILD_MILESTONE_F_LOOKS } from './wave-rebuild-milestone-f.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

type Setting = readonly [key: string, label: string, min: number, max: number, initial: number];
type Sliders = readonly [Setting, Setting, Setting, Setting];

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number,
  tags: readonly string[], sliders: Sliders,
  geometry: Pick<LookManifest, 'fragmentSource' | 'lightSource' | 'lightProfileRows'>,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, version: 2,
    tags: [family, ...tags], channels: ['O'], nativeRate: 0, nativeOsc: 1,
    nativeWinding: 0, breatheThreshold: 0, boilThreshold: 1, defaultFinishId: 0,
    bitrateBoost: tags.includes('gradient') || tags.includes('velvet') || family === 'haze' ? 1.2 : 1,
    provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    params: sliders.map(([key, label, min, max, initial], i) => param(key, label, min, max, initial, i < 2)),
    ...geometry,
  };
}

export const WAVE_MILESTONE_300_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife(stage(281, 'arena-beam-matrix', 'Antiphon at Full Tilt', 'form', 'columns', 61,
    ['stage','kinetic','bold'], [
      ['spread','Head spacing',0.08,0.20,0.14], ['pan','Pan travel',0.10,0.54,0.34],
      ['aperture','Beam aperture',0.009,0.046,0.021], ['haze','Air scatter',0.04,0.38,0.15],
    ], { fragmentSource: BEAM_MATRIX, lightSource: HOUSE_AIR }), 'soundstage', 'concert'),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 282),
  stillLife(stage(283, 'prisma-ribbon-cascade', 'Downstage, Cut on the Bias', 'current', 'columns', 72,
    ['gradient','bold'], [
      ['bias','Ribbon bias',0.09,0.44,0.25], ['fold','Satin fold',0.04,0.23,0.14],
      ['width','Ribbon breadth',0.035,0.13,0.083], ['selvedge','Edge catchlight',0.25,1.45,0.90],
    ], { fragmentSource: BIAS_CUT }), 'organdy', 'textile'),
  stillLife(stage(284, 'kinetic-orb-constellation', 'The Choir of Satellites', 'form', 'field', 63,
    ['modern','kinetic','constellation','opals'], [
      ['orbit','Orbital reach',0.54,0.94,0.76], ['radius','Sphere radius',0.033,0.099,0.067],
      ['wire','Filament light',0.05,0.48,0.22], ['incline','Orbital tilt',0.16,0.64,0.43],
    ], { fragmentSource: SATELLITES }), 'orion', 'glass'),
  stillLife(stage(285, 'stage-led-horizon', 'Rails for the Refrain', 'form', 'horizon', 71,
    ['stage','youth','modern','led','rails','lights'], [
      ['rail','Rail separation',0.44,0.87,0.66], ['pitch','Bar pitch',7,19,12],
      ['rise','Meter travel',0.06,0.28,0.16], ['gap','Bar spacing',0.15,0.70,0.36],
    ], { fragmentSource: LED_RAILS, lightSource: HOUSE_AIR }), 'soundstage', 'concert'),
  stillLife(stage(286, 'iridescent-silk-sweep', 'Selah in Shot Silk', 'haze', 'field', 68,
    ['gradient','worship'], [
      ['drape','Silk drape',0.07,0.34,0.19], ['loom','Band breadth',0.032,0.13,0.064],
      ['twist','Warp twist',0.8,3.7,2.3], ['lustre','Silk lustre',0.2,1.3,0.82],
    ], { fragmentSource: SHOT_SILK }), 'changeant', 'textile'),
  stillLife(stage(287, 'twilight-prism-wash', 'Four Corners after Vespers', 'haze', 'field', 67,
    ['gradient','modern','cloister','twilight','sky','church'], [
      ['reach','Corner reach',0.15,0.47,0.225], ['orbit','Pool travel',0.04,0.23,0.14],
      ['aspect','Pool elongation',0.56,1.55,1.1], ['glaze','Velvet glaze',0.12,0.70,0.43],
    ], { fragmentSource: CORNERS }), 'quadrangle', 'architecture'),
  stillLife(stage(288, 'aurora-ribbon-mesh', 'Braid of the Northern Lights', 'current', 'horizon', 68,
    ['gradient','aurora','ice','night','sky','ocean','borealis'], [
      ['lift','Braid lift',0.10,0.37,0.22], ['weave','Weave frequency',2.5,6.0,4.1],
      ['silk','Strand breadth',0.019,0.085,0.052], ['knots','Crossing glints',0.15,1.5,0.90],
    ], AURORA_BRAID), 'jokul', 'landscape'),
  stillLife(stage(289, 'opaline-veil-drift', 'The Organ Loft Sheers', 'haze', 'columns', 71,
    ['prayer','church','organ','curtain'], [
      ['wind','Pleat sway',0.018,0.15,0.077], ['gauze','Gauze width',0.018,0.075,0.038],
      ['hang','Hem slope',0.05,0.39,0.24], ['pearl','Pearl facing',0.18,1.15,0.74],
    ], { fragmentSource: SHEERS, lightSource: SHEER_LIGHT }), 'tulle', 'textile'),
  stillLife(stage(290, 'velvet-spectrum-arc', 'Velour Proscenium', 'current', 'horizon', 66,
    ['stage','theatre','velvet','curtain'], [
      ['rise','Crown rise',0.27,0.79,0.53], ['bow','Arch curvature',0.43,1.17,0.79],
      ['width','Halo width',0.032,0.13,0.078], ['echo','Inner reflection',0.11,0.72,0.43],
    ], { fragmentSource: PROSCENIUM, lightSource: FOOTLIGHTS }), 'velour', 'textile'),
  stillLife(stage(291, 'nave-stained-beams', 'The South Transept at Three', 'pane', 'columns', 69,
    ['stained-glass','sacred','rose-window','church','reflection'], [
      ['slant','Shaft angle',0.12,0.65,0.39], ['pitch','Lancet pitch',2.5,6.5,4.2],
      ['pane','Glazing width',0.040,0.18,0.103], ['lead','Mullion width',0.012,0.11,0.050],
    ], { fragmentSource: TRANSEPT, lightSource: SOUTH_GLASS }), 'pavement', 'architecture'),
  stillLife(stage(292, 'chalice-light-rings', 'Rings on the Communion Cup', 'form', 'horizon', 62,
    ['sacred','prayer'], [
      ['bowl','Cup size',0.43,0.91,0.71], ['rim','Rim light',0.14,0.46,0.28],
      ['stack','Light spread',0.06,0.21,0.14], ['polish','Brass polish',0.2,1.25,0.82],
    ], { fragmentSource: COMMUNION_RINGS }), 'patina', 'still-life', 4),
  stillLife(stage(293, 'mosaic-crown-halo', 'A Diadem Cut in Cames', 'pane', 'horizon', 69,
    ['stained-glass','sacred','crown','mosaic'], [
      ['tiles','Crown facets',8,22,14], ['spires','Finial height',0.055,0.24,0.15],
      ['camber','Diadem camber',0.23,0.78,0.50], ['silver','Glass reflection',0.18,1.15,0.80],
    ], { fragmentSource: MOSAIC_DIADEM, lightSource: SOLDER_SKY }), 'argent', 'stained-glass'),
  stillLife(stage(294, 'vesper-star-lattice', 'Stars in the Altar Linen', 'pane', 'field', 64,
    ['sacred','christmas','embroidery','fabric'], [
      ['weft','Lattice spacing',2.0,5.0,3.2], ['point','Star length',0.08,0.24,0.16],
      ['weave','Woven thread',0.05,0.36,0.19], ['tilt','Loom tilt',0.08,0.47,0.30],
    ], { fragmentSource: ALTAR_LINEN, lightSource: THREAD_LIGHT }), 'orfray', 'textile'),
  stillLife(stage(295, 'gloria-sunburst-veil', 'First Light through the Cloudbank', 'haze', 'horizon', 66,
    ['easter','dawn','sacred'], [
      ['source','Sun elevation',0.40,0.85,0.61], ['rays','Ray count',12,35,23],
      ['veil','Cloud relief',0.06,0.25,0.15], ['glory','Ray spread',0.045,0.18,0.11],
    ], { fragmentSource: GLORIA, lightSource: GLORIA_CLOUDS }), 'halflight', 'landscape', 4),
  stillLife(stage(296, 'midnight-ridge-aurora', 'The Pass above Timberline', 'haze', 'horizon', 68,
    ['mountain','nature'], [
      ['ridge','Ridge relief',0.09,0.31,0.20], ['curtain','Aurora height',0.12,0.43,0.28],
      ['width','Curtain spread',0.03,0.14,0.086], ['ice','Snowline light',0.16,1.17,0.72],
    ], MIDNIGHT_PASS), 'tundra', 'landscape', 4),
  stillLife(stage(297, 'starlit-sea-swell', 'Soundings under Starlight', 'current', 'horizon', 65,
    ['water','nature'], [
      ['swell','Swell height',0.035,0.15,0.090], ['fetch','Wave length',2.8,7.2,4.9],
      ['trails','Reflection reach',0.09,0.40,0.24], ['foam','Silver crests',0.25,1.2,0.85],
    ], { fragmentSource: STARLIT_SWELL }), 'soundings', 'landscape', 4),
  stillLife(stage(298, 'winter-sparkle-drift', 'Snow in the Followspot', 'haze', 'field', 64,
    ['christmas','festive','snow','winter','forest','spotlight'], [
      ['pitch','Crystal spacing',1.7,4.4,2.9], ['flake','Crystal size',0.06,0.19,0.13],
      ['drift','Crosswind',0.03,0.28,0.16], ['bokeh','Defocus',0.06,0.23,0.14],
    ], { fragmentSource: FOLLOWSPOT_SNOW, lightSource: WINTER_AIR }), 'pageant', 'stage', 4),
  ...WAVE_REBUILD_MILESTONE_F_LOOKS.filter(look => look.id === 299 || look.id === 300),
]);
