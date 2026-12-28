// SPDX-License-Identifier: Apache-2.0
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';
import { SPECTRAL_FOLD } from './stage-optics.js';
import { FILAMENT_TIDE, INK_FIELD, PIGMENT } from './tides.js';
import { PAPER_SHORES, PRINTED_DAWN } from './paper.js';
import { INTERSTELLAR, DUST_FIELD } from './dustlane.js';
import { DAYBREAK } from './cascades.js';
import { stillLife } from './still-life.js';
import { FOOTLIGHTS, AUDITORIUM } from './footlights.js';
import { LIGHT_VAULT, ORBITAL, SIGNAL_RAIN } from './stage-installations.js';
import { LAST_LIGHT } from './ocean.js';
import { LIGHT_LEAK } from './film.js';
import { SUNLIT_GROVE, CEDARS } from './redwood.js';
import { ORBITAL_DAWN } from './orbit.js';
import { SILK_CANOPY } from './canopy.js';

const motion = {
  version: 1, channels: ['E','W'], nativeRate: 0.165, nativeWinding: 1, nativeOsc: 0,
  breatheThreshold: 0.05, boilThreshold: 2, bitrateBoost: 1.2, defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
} as const;

// Reserve the unshipped IDs used by the experimental atmospheric collections.
export const MOTION_STUDIES: readonly LookManifest[] = Object.freeze([
  {
    ...motion, id: 371, slug: 'filament-tide', name: 'Filament Tide',
    family: 'current', composition: 'field', defaultPaletteId: 113,
    tags: ['ocean', 'particles', 'waves', 'mesh', 'digital'],
    params: [
      param('swell', 'Swell', 0.15, 1.45, 0.86, true),
      param('threads', 'Threads', 24, 110, 64, true),
      param('softness', 'Focus falloff', 0.05, 1.8, 0.72, false),
      param('brilliance', 'Brilliance', 0.2, 1.65, 1, false),
    ],
    fragmentSource: FILAMENT_TIDE,
  },
  {
    ...motion, id: 372, slug: 'pigment-in-water', name: 'Pigment in Water',
    family: 'haze', composition: 'field', defaultPaletteId: 114,
    tags: ['smoke', 'ink', 'cloud', 'fluid', 'colour'],
    params: [
      param('opening', 'Clear space', 0.28, 1.15, 0.70, true),
      param('folds', 'Turbulence', 0.12, 1.9, 1.08, true),
      param('rim', 'Rim light', 0.0, 1.5, 0.86, false),
      param('light', 'Backlight', 0.1, 1.8, 1, false),
    ],
    lightSource: INK_FIELD, fragmentSource: PIGMENT,
  },
  stillLife({
    ...motion, id: 373, slug: 'spectral-fold', name: 'Spectral Fold',
    defaultFinishId: 7, defaultFinishParams: Object.freeze([48, 45, 128]),
    family: 'pane', composition: 'field', defaultPaletteId: 124,
    tags: ['prism', 'crystal', 'refraction', 'glass', 'modern', 'optical', 'dichroic'],
    params: [
      param('angle', 'Cut angle', -1.4, 1.4, 0.53, true),
      param('bevel', 'Bevel', 0.004, 0.084, 0.032, true),
      param('refraction', 'Refraction', 0.1, 1.4, 0.83, false),
      param('split', 'Dispersion', 0, 1, 0.36, false),
    ],
    fragmentSource: SPECTRAL_FOLD,
  }, 'causticfield', 'glass'),
  {
    ...motion, id: 374, slug: 'gilded-shores', name: 'Gilded Shores',
    family: 'material', composition: 'field', defaultPaletteId: 116,
    tags: ['cut paper', 'gold', 'foil', 'waves', 'graphic'],
    params: [
      param('angle', 'Layer angle', -1.1, 1.1, -0.31, true),
      param('curl', 'Paper curl', 0.2, 1.5, 0.94, true),
      param('shadow', 'Relief', 0.05, 1.3, 0.78, false),
      param('foil', 'Gold leaf', 0, 2, 1.1, false),
    ],
    fragmentSource: PAPER_SHORES,
  },
  stillLife({
    ...motion, id: 375, slug: 'interstellar-dust', name: 'Interstellar Dust',
    defaultFinishId: 3, defaultFinishParams: Object.freeze([82, 118]),
    family: 'haze', composition: 'field', defaultPaletteId: 121,
    tags: ['stars', 'galaxy', 'night', 'space', 'nebula', 'milky-way'],
    params: [
      param('angle', 'Galaxy angle', -1.3, 1.3, 0.56, true),
      param('cloud', 'Nebula', 0.1, 2, 1.05, true),
      param('stars', 'Stars', 0, 1.6, 1.1, false),
      param('beacon', 'North star', 0, 1.8, 0.84, false),
    ],
    lightSource: DUST_FIELD, fragmentSource: INTERSTELLAR,
  }, 'dustlane', 'celestial'),
  stillLife({
    ...motion, id: 376, slug: 'daybreak-pass', name: 'Daybreak Pass',
    family: 'form', composition: 'horizon', defaultPaletteId: 115,
    tags: ['dawn', 'forest', 'sunrise', 'mountains', 'fog', 'nature'],
    params: [
      param('sun', 'Sun position', -0.44, 0.44, 0.215, true),
      param('summit', 'Summits', 0.09, 0.49, 0.28, true),
      param('mist', 'Valley fog', 0, 1.45, 0.89, false),
      param('shafts', 'Light shafts', 0, 1.4, 0.85, false),
    ],
    ...DAYBREAK,
  }, 'cascades', 'landscape', 3),
  {
    ...motion, version: 3, id: 377, slug: 'footlight-mist', name: 'Footlight Mist',
    defaultFinishId: 6, defaultFinishParams: Object.freeze([64, 81, 72]),
    family: 'haze', composition: 'horizon', defaultPaletteId: 114,
    tags: ['stage', 'lights', 'beams', 'haze', 'reflection', 'concert'],
    params: [
      param('sweep', 'Pan range', 0.1, 1.45, 0.71, true),
      param('cone', 'Beam width', 0.39, 2.35, 1, true),
      param('smoke', 'Haze', 0.08, 1.42, 0.89, false),
      param('floor', 'Reflection', 0, 1.39, 0.92, false),
    ],
    lightSource: AUDITORIUM, fragmentSource: FOOTLIGHTS,
  },
  {
    ...motion, version: 2, id: 378, slug: 'signal-rain', name: 'Signal Rain',
    defaultFinishId: 3, defaultFinishParams: Object.freeze([103, 121]),
    family: 'pane', composition: 'columns', defaultPaletteId: 63,
    tags: ['stage', 'led', 'lights', 'digital', 'neon', 'youth'],
    params: [
      param('pitch', 'Light columns', 8, 29, 18, true),
      param('length', 'Trail length', 0.18, 2.32, 1.42, true),
      param('tilt', 'Camera angle', -0.64, 0.64, -0.11, false),
      param('blur', 'Lens blur', 0, 2, 0.93, false),
    ],
    fragmentSource: SIGNAL_RAIN,
  },
  {
    ...motion, version: 2, id: 379, slug: 'orbital-choir', name: 'Orbital Choir',
    defaultFinishId: 6, defaultFinishParams: Object.freeze([82, 88, 114]),
    family: 'form', composition: 'field', defaultPaletteId: 114,
    tags: ['concert', 'rings', 'stage', 'lights', 'halo', 'youth'],
    params: [
      param('radius', 'Radius', 0.68, 1.52, 1.19, true),
      param('pitch', 'Inclination', 0.15, 1.49, 1.15, true),
      param('width', 'Light tube', 0.22, 2.45, 1.13, false),
      param('power', 'Radiance', 0.23, 1.63, 0.95, false),
    ],
    fragmentSource: ORBITAL,
  },
  stillLife({
    ...motion, id: 380, slug: 'last-light-at-sea', name: 'Last Light at Sea',
    family: 'current', composition: 'horizon', defaultPaletteId: 124,
    tags: ['nature', 'sunset', 'ocean', 'water', 'reflection', 'worship'],
    params: [
      param('sun', 'Sun position', -0.42, 0.42, 0.246, true),
      param('horizon', 'Horizon', -0.34, 0.136, -0.143, true),
      param('wave', 'Wind', 0.31, 1.7, 0.85, false),
      param('gold', 'Gold light', 0.1, 1.8, 0.96, false),
    ],
    fragmentSource: LAST_LIGHT,
  }, 'embersea', 'landscape', 3),
  {
    ...motion, version: 2, id: 381, slug: 'daylight-leak', name: 'Daylight Leak',
    family: 'haze', composition: 'field', defaultPaletteId: 125,
    tags: ['film', 'prism', 'light leak', 'gradient', 'soft'],
    params: [
      param('angle', 'Tilt', -1.45, 1.45, -0.22, true),
      param('focus', 'Defocus', 0.48, 2.12, 1.27, true),
      param('split', 'Dispersion', 0.035, 1.91, 1.22, false),
      param('exposure', 'Spill', 0.2, 1.96, 1.17, false),
    ],
    fragmentSource: LIGHT_LEAK,
  },
  stillLife({
    ...motion, id: 382, slug: 'sunlit-grove', name: 'Sunlit Grove',
    family: 'haze', composition: 'horizon', defaultPaletteId: 126,
    tags: ['nature', 'forest', 'light rays', 'prayer', 'evergreen'],
    params: [
      param('sun', 'Sun position', -0.38, 0.38, 0.216, true),
      param('density', 'Tree density', 0.55, 1.51, 0.91, true),
      param('camera', 'Parallax', 0.1, 1.75, 0.72, false),
      param('shafts', 'Shafts', 0.12, 2.3, 1.18, false),
    ],
    lightSource: CEDARS, fragmentSource: SUNLIT_GROVE,
  }, 'redwood', 'landscape', 3),
  stillLife({
    ...motion, id: 383, slug: 'orbital-dawn', name: 'Orbital Dawn',
    defaultFinishId: 6, defaultFinishParams: Object.freeze([47, 102, 76]),
    family: 'current', composition: 'horizon', defaultPaletteId: 127,
    tags: ['planet', 'stars', 'space', 'sky', 'sunrise', 'cinema', 'earth', 'orbit'],
    params: [
      param('tilt', 'Horizon tilt', -0.71, 0.72, -0.32, true),
      param('radius', 'Planet radius', 0.83, 3.6, 1.89, true),
      param('sun', 'Sun position', -0.41, 0.41, 0.261, false),
      param('flare', 'Sun flare', 0.16, 1.9, 1.07, false),
    ],
    fragmentSource: ORBITAL_DAWN,
  }, 'pelagic', 'celestial'),
  stillLife({
    ...motion, id: 384, slug: 'paper-sunrise', name: 'Paper Sunrise',
    family: 'material', composition: 'horizon', defaultPaletteId: 115,
    tags: ['sunrise', 'paper', 'print', 'mountains', 'teaching', 'easter', 'cut paper', 'copper', 'handmade'],
    params: [
      param('sun', 'Sun position', -0.36, 0.36, 0.23, true),
      param('disc', 'Sun radius', 0.094, 0.37, 0.206, true),
      param('ridge', 'Peak height', 0.26, 1.73, 1.1, false),
      param('grain', 'Paper grain', 0.01, 2.43, 1.17, false),
    ],
    fragmentSource: PRINTED_DAWN,
  }, 'kozo', 'paper'),
  stillLife({
    ...motion, id: 385, slug: 'silk-canopy', name: 'Silk Canopy',
    family: 'current', composition: 'field', defaultPaletteId: 121,
    tags: ['fabric', 'satin', 'flow', 'folds', 'velvet', 'abstract', 'silk', 'weave'],
    params: [
      param('tilt', 'Inclination', -1.31, 1.32, -0.45, true),
      param('depth', 'Drape', 0.014, 0.42, 0.178, true),
      param('lustre', 'Lustre', 0.01, 1, 0.69, false),
      param('selvedge', 'Edge light', 0.024, 1.47, 0.57, false),
    ],
    fragmentSource: SILK_CANOPY,
  }, 'charmeuse', 'textile'),
  stillLife({
    ...motion, id: 386, slug: 'light-vault', name: 'Light Vault',
    family: 'form', composition: 'field', defaultPaletteId: 128,
    tags: ['stage', 'laser', 'concert', 'tunnel', 'neon', 'youth', 'brushed', 'arch', 'titanium'],
    params: [
      param('zoom', 'Opening', 0.58, 1.68, 1.02, true),
      param('twist', 'Twist', -2.69, 2.68, 1.13, true),
      param('core', 'Tube width', 0.27, 2.23, 1.34, false),
      param('power', 'Output', 0.14, 1.44, 0.89, false),
    ],
    fragmentSource: LIGHT_VAULT,
  }, 'hairline', 'metal'),
] satisfies LookManifest[]);
